// Inspect the actual page payloads independently of the builder. The source
// supplies the exclusions. A client cannot erase them to pass the check.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function read(root, name) {
  return JSON.parse(readFileSync(join(root, name), 'utf8'));
}

export function verifyPage(js, denied, parents, label) {
  const header = name => 'window.' + name + '=';
  function get(name) {
    const prefix = header(name);
    const rows = js.split('\n').filter(line => line.startsWith(prefix));
    assert.equal(rows.length, 1, label + ' ' + name);
    return JSON.parse(rows[0].slice(prefix.length).replace(/;$/, ''));
  }
  function check(id) {
    if (!id) return;
    for (const key of [id, String(id).split('__')[0], parents.get(id)]) {
      assert(!denied.has(key), label + ' contains excluded geography ' + key);
    }
  }
  const groups = get('FEATURES_BY_TYPE');
  for (const rows of Object.values(groups)) for (const {properties:p} of rows) {
    check(p.id);
    check(p.parent_city_id);
  }
  const routeIds = new Set();
  for (const {properties:p} of get('ROUTES')) {
    routeIds.add(p.id);
    check(p.cluster_id);
    for (const side of ['from', 'to']) {
      for (const suffix of ['', '_node', '_node_id', '_city_id']) check(p[side + suffix]);
    }
  }
  for (const id of Object.keys(get('CITY_BRIEFS'))) check(id);
  for (const c of get('CLUSTERS').clusters) {
    check(c.cluster_id);
    for (const id of c.member_city_ids || []) check(id);
  }
  for (const partner of Object.values(get('PARTNERS'))) {
    const scope = partner._map_scope ?? {};
    for (const row of partner.network_footprint || []) {
      if (typeof row === 'string') check(row);
      else { check(row.id); check(row.registry_key); }
    }
    for (const id of partner.end_state?.end_state_cities || []) check(id);
    assert(!partner.end_state?._scrubbed_stale_end_state, label + ' contains retired city metadata');
    const inspect = object => {
      if (!object || typeof object !== 'object') return;
      for (const [key, value] of Object.entries(object)) {
        if (['cluster_id','from_city_id','to_city_id'].includes(key)) check(value);
        if (key === '_operation_caveats') assert.fail(label + ' contains private operating notes');
        if (denied.has('monaco') && typeof value === 'string')
          assert(!/\bMonaco\b/i.test(value), label + ' advertises a held destination');
        inspect(value);
      }
    };
    inspect(partner.markets);
    assert(!('_held' in scope || '_uk_decompose' in scope), label + ' contains internal scope notes');
    for (const key of ['cluster_city_ids','registry_keys','cross_border_city_ids']) {
      for (const id of scope[key] || []) check(id);
    }
  }
  for (const id of Object.keys(get('ROUTE_ECONOMICS'))) assert(routeIds.has(id), label + ' orphan estimate ' + id);
}

export function verifyBoundaries(source, dist) {
  const cityGroups = read(source, 'CLUSTERS.json').clusters;
  const parents = new Map();
  for (const group of Object.values(read(source, 'FEATURES_BY_TYPE.json'))) {
    for (const {properties:p} of group) if (p.parent_city_id) parents.set(p.id, p.parent_city_id);
  }
  let partners = 0, pages = 0;
  for (const name of readdirSync(join(source, 'partners')).filter(n=>n.endsWith('.json'))) {
    const data = read(source, 'partners/' + name);
    const scope = data._map_scope ?? {};
    const keys = new Set([...Object.keys(scope._held ?? {}), ...(scope._uk_decompose?.excludes ?? [])]);
    if (!keys.size) continue;
    const denied = new Set(keys);
    for (const c of cityGroups) if (keys.has(c.cluster_id)) {
      for (const id of c.member_city_ids || []) denied.add(id);
    }
    if (keys.has('el-gouna-component')) {
      const egypt = cityGroups.find(c => c.cluster_id === 'egypt');
      assert(egypt?.member_city_ids?.includes('cairo-egypt'), 'Check the Egypt source before release');
      for (const city of egypt.member_city_ids) if (city !== 'cairo-egypt') denied.add(city);
    }
    const slug = data.partner_id || name.slice(0,-5);
    assert(/^[a-z0-9_-]+$/.test(slug));
    const root = join(dist, slug);
    const files = readdirSync(root, {recursive:true});
    assert(files.includes('atlas-data.js'), slug + ' missing partner page');
    if (['hub','network'].includes(data.layout)) {
      for (const m of data.markets || []) assert(files.includes(join(m.slug, 'atlas-data.js')), slug + ' missing ' + m.slug);
    }
    partners++;
    for (const file of files) {
      const path = file.split(/[\\/]/);
      if (path.at(-1) === 'atlas-data.js') {
        verifyPage(readFileSync(join(root,file),'utf8'), denied, parents, slug + '/' + file);
        pages++;
      } else if (path.at(-3) === 'city' && path.at(-1) === 'index.html') {
        assert(!denied.has(path.at(-2)), slug + ' excluded city share ' + file);
      }
    }
  }
  return {partners,pages};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('Verified exclusions', verifyBoundaries(resolve('data-clean'), resolve(process.argv[2] || '_dist')));
}
