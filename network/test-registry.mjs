import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { makeRegistry, searchPlaces } from './registry.mjs';

const source = new URL('../data-clean/', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, source), 'utf8'));
const features = read('FEATURES_BY_TYPE.json'), clusters = read('CLUSTERS.json');
const briefs = {};
for (const file of readdirSync(new URL('city_briefs/', source))) {
  if (!file.endsWith('.json')) continue;
  const b = read('city_briefs/' + file);
  if (b.city_id) briefs[b.city_id] = b;
}
const registry = makeRegistry(features, clusters, briefs, read('ROUTES.json'));
const { cities, stops, cityByNode, aliases, regions } = registry;
const first = q => searchPlaces(registry, q, 1)[0];

test('exact places and aliases beat every pier, even in dense markets', () => {
  for (const [q, id] of Object.entries({
    Dubai: 'dubai-uae', ' UAE Dubai ': 'dubai-uae', DXB: 'dubai-uae', 'دبي': 'dubai-uae',
    Singapore: 'singapore', Jeddah: 'jeddah-ksa', Doha: 'doha-qatar', 'Abu Dhabi': 'abu-dhabi-uae',
    RAK: 'ras-al-khaimah-uae', 'San Francisco': 'san-francisco-bay-area-usa', 'Dusseldorf': 'dusseldorf-germany',
    'nice-france': 'nice-france', 'bristol-united-kingdom': 'bristol-uk',
  })) {
    assert.equal(first(q).type, 'city', q);
    assert.equal(first(q).id, id, q);
  }
  for (const q of ['U.A.E.', 'uae', 'United Arab Emirates']) {
    assert.equal(first(q).type, 'cluster');
    assert.equal(first(q).id, 'uae');
    assert.deepEqual(first(q).cityIds, ['abu-dhabi-uae', 'dubai-uae', 'fujairah-uae', 'ras-al-khaimah-uae', 'sharjah-uae']);
  }
  assert.equal(first('MENA').type, 'region');
  assert.equal(first('Dubai Harbour Cruise Terminal').type, 'stop');
  assert.deepEqual(searchPlaces(registry, '  '), []);
  assert.deepEqual(searchPlaces(registry, 'Dubai', 0), []);
});

test('only the 22 reviewed Sharjah and Ras Al Khaimah dock records move to Dubai', () => {
  const expected = new Set([
    'bp-49a2c36d6f', 'bp-cce0a072c3', 'bp-c2df19f089', 'bp-f99d518921', 'bp-57c8f6289a',
    'bp-03e91b92ac', 'bp-42a15eb6e1', 'bp-e347305e22', 'bp-61326c42fd', 'bp-7f6041734a',
    'bp-6cd42c3347', 'bp-9d1a155de0', 'bp-3c3b273a9d', 'bp-9a0bd3985d', 'bp-4597769809',
    'bp-16c51d47bf', 'bp-a8ca9aa242', 'bp-51b88d9d1b', 'bp-f419adfd15', 'bp-ef7241fc40',
    'bp-bc4a291057', 'bp-71e78b78d1',
  ]);
  const sourceById = new Map(features.poi.map(f => [f.properties.id, f]));
  const changed = stops.filter(s => {
    const p = sourceById.get(s.id).properties;
    return ['sharjah-uae', 'ras-al-khaimah-uae'].includes(p.parent_city_id) && s.cityId !== p.parent_city_id;
  });
  assert.deepEqual(new Set(changed.map(s => s.id)), expected);
  for (const stop of changed) {
    assert.equal(stop.cityId, 'dubai-uae', stop.id);
    assert.equal(cityByNode[stop.id], 'dubai-uae', stop.id);
    assert.deepEqual([stop.lng, stop.lat], sourceById.get(stop.id).geometry.coordinates);
  }
  assert.equal(first('Al Jaddaf Marine Transport Station 1').cityId, 'dubai-uae');
  assert.equal(first('Business Bay Marine Transport Station').cityId, 'dubai-uae');
});

test('a new location, city, ID or visibility state retires a Dubai dock override', () => {
  const original = features.poi.find(f => f.properties.id === 'bp-42a15eb6e1');
  function lookup(props = {}, coordinates = original.geometry.coordinates) {
    const properties = { ...original.properties, ...props };
    const poi = [{ properties, geometry: { type: 'Point', coordinates } }];
    return makeRegistry({ city: features.city, priority_city: features.priority_city, poi }, clusters)
      .cityByNode[properties.id];
  }
  assert.equal(lookup(), 'dubai-uae');
  assert.equal(lookup({}, [55.38, 25.35]), 'sharjah-uae');
  assert.equal(lookup({ parent_city_id: 'ras-al-khaimah-uae' }), 'ras-al-khaimah-uae');
  assert.equal(lookup({ id: 'another-dock' }), 'sharjah-uae');
  assert.equal(lookup({ render_hidden: true }), undefined);
});

test('all featured cities resolve to one canonical, searchable market', () => {
  const canonical = new Set(cities.map(c => c.id));
  assert.equal(canonical.size, cities.length);
  for (const {properties: p} of [...features.city, ...features.priority_city, ...features.locale]) {
    assert.ok(canonical.has(cityByNode[p.id]), p.id);
  }
  const grouped = registry.clusters.flatMap(c => c.cityIds);
  assert.equal(grouped.length, canonical.size);
  assert.deepEqual(new Set(grouped), canonical);
  for (const city of cities) {
    assert.ok(Number.isFinite(city.lng) && Number.isFinite(city.lat));
    assert.ok(searchPlaces(registry, city.name).some(hit => hit.id === city.id && hit.type === 'city'), city.name);
  }
  for (const cluster of registry.clusters) {
    assert.ok(regions.some(r => r.name === cluster.region && r.clusterIds.includes(cluster.id)));
    assert.ok(cluster.cityIds.length);
    assert.ok(searchPlaces(registry, cluster.name).some(hit => hit.id === cluster.id && hit.type === 'cluster'));
  }
  for (const c of clusters.clusters.filter(c => !c.nav_hidden && !c.parent_cluster_id && !c._deprecated)) {
    assert.ok(registry.clusters.some(g => g.id === c.cluster_id), c.cluster_id);
  }
  for (const r of regions) assert.equal(first(r.name).id, r.id);
  assert.equal(first('Nice').clusterId, 'france');
  assert.equal(first('Monaco').clusterId, 'monaco');
  assert.equal(first('Bregenz').clusterId, 'austria');
  assert.equal(first('Baku').region, 'Caspian');
  assert.equal(first('Dahab').region, 'MENA');
  assert.equal(aliases['dubai-uae__dubai-harbour-jbr'], 'dubai-uae');
  assert.equal(first('Halifax').anchorSource, 'stop');
});

test('hidden and invalid boarding points never enter the lookup or search', () => {
  assert.equal(stops.length, new Set(stops.map(s => s.id)).size);
  for (const {properties: p} of features.poi) {
    if (p._quarantine || p.relevance === 'hide' || /pitch[- ]trap|marketing office/i.test(p.name)) {
      assert.ok(!Object.hasOwn(cityByNode, p.id), p.id);
    }
  }
  for (const s of stops) {
    assert.deepEqual(Object.keys(s).sort(), ['cityId', 'id', 'lat', 'lng', 'name']);
    assert.ok(s.lat || s.lng);
    assert.equal(cityByNode[s.id], s.cityId);
  }
  assert.deepEqual(searchPlaces(registry, 'Marketing Office - Desert Harbour Tourism Dubai'), []);
});

test('no editorial dependency, no private properties, no fabricated geography', () => {
  const feature = (id, props = {}) => ({ properties: { id, name: id, notes: 'private notes', ...props },
    geometry: { type: 'Point', coordinates: [45, 23] } });
  const city = [feature('parent'), feature('child', { parent_city_id: 'parent' })];
  const groups = { clusters: [{cluster_id: 'test', cluster_label: 'Test', region: 'Europe',
    member_city_ids: ['parent', 'other']}] };
  const route = { properties: { from: 'other__terminal', from_city_id: 'other', to: 'parent' },
    geometry: {type: 'LineString', coordinates: [[11, 22], [45, 23]]} };
  const withBrief = { other: { display: 'Other', summary: 'private brief' } };
  const data = { city, poi: [feature('jetty', {parent_city_id: 'child'}), feature('redacted', {exec_only:true, parent_city_id:'parent'})] };
  const r = makeRegistry(data, groups);
  assert.equal(r.cities.length, 1);
  assert.equal(r.cityByNode.jetty, 'parent');
  assert.equal(r.cityByNode.child, 'parent');
  assert.doesNotMatch(JSON.stringify(r), /private|redacted/);
  assert.equal(makeRegistry(data, groups, withBrief, [route]).cities.find(c=>c.id==='other').anchorSource, 'endpoint');
  route.properties._quarantine = true;
  assert.equal(makeRegistry(data, groups, withBrief, [route]).cities.length, 1);
});

test('shared approach pins combine repeated routes and retain distinct nearby berths',async()=>{
  const {candidatePorts}=await import('./registry.mjs');
  const route={id:'a',from:'Pier',to:'Marina',path:[[55,25],[55,25.1]]};
  const ports=candidatePorts([route,{id:'b',from:'Marina',to:'Pier',path:[[55,25.1],[55,25.00001]]},{id:'held'}]);
  assert.equal(ports.size,3);
  assert.deepEqual([...ports.get('55,25.1').routes],['a','b']);
  assert.equal(ports.get('55,25').routes.size,1);
});
