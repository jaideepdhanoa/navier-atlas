import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { approvedAlternativeSource } from './alternative-source.mjs';
import { alternativeFor } from './alternatives.mjs';
import { checkedHub } from './attach.mjs';
import { checked, inventory } from './screen.mjs';

const palm = 'rn-842804312dbf';
const venice = 'rn-6f36bd0bce18';
const reviewed = inventory.filter(f => approvedAlternativeSource(f.properties, f.geometry));
const hub = checkedHub(JSON.parse(readFileSync(
  new URL('../employer-hub/hubs/dubai/hub.json', import.meta.url)
)));
const routes = reviewed.map(({ properties: p }) => {
  const r = checked.get(p.id);
  return { id: p.id, a: 'dubai-uae', b: 'dubai-uae', scope: 'local',
    from: p.from_label, to: p.to_label, coastal_review: r.dubai, alternativeSource: true,
    path: r.path, review: r.review, distance: r.mapped, remodelled: !!r.mapped,
    bridge_review: r.bridge_review, terminal_review: r.terminal_review };
});
const fixture = () => structuredClone({ hub, routes });
const get = (d, id) => d.routes.find(r => r.id === id);

test('exact source controls survive the build without fuzzy name or coordinate matching', () => {
  assert.equal(reviewed.length, 6);
  for (const { properties: p, geometry: g } of reviewed) {
    for (const side of ['from', 'to']) {
      assert.equal(approvedAlternativeSource({ ...p, [side]: 'other-dock' }, g), false);
      assert.equal(approvedAlternativeSource({ ...p, [side + '_node']: 'other-dock' }, g), false);
    }
    const moved = structuredClone(g);
    moved.coordinates[0][0] += 1e-7;
    assert.equal(approvedAlternativeSource(p, moved), false);
    assert.equal(approvedAlternativeSource(p, { ...g, coordinates: [...g.coordinates].reverse() }), false);
    assert.equal(approvedAlternativeSource(p, undefined), false);
  }
});

test('Atlantis to the World uses the existing planner with warnings and one change', () => {
  const d = fixture();
  const before = structuredClone(d);
  assert.deepEqual(alternativeFor(d, get(d, palm)),
    { kind: 'service', from: 'atlantis', to: 'world-islands', via: 'Dubai Harbour' });
  assert.deepEqual(d, before);
  assert.ok(!get(d, palm).path);
});

test('no service substitute after a change to access, operator direction, timing, bridge or stop', () => {
  for (const change of [
    d => { d.hub.trip_planner.enabled = false; },
    d => { d.hub.trip_planner.max_transfers = 0; },
    d => { d.hub.stops.find(s => s.key === 'harbour').lng += 1e-7; },
    d => { d.hub.lines.find(l => l.id === 'PLM-1').enabled = false; },
    d => { d.hub.lines.find(l => l.id === 'PLM-1').segments[0].one_way = true; },
    d => { d.hub.lines.find(l => l.id === 'PLM-1').segments[0].bridge_review = null; },
    d => { d.hub.lines.find(l => l.id === 'ISL-1').segments[1].distance_review = false; },
    d => { d.hub.lines.find(l => l.id === 'ISL-1').segments[1].schematic = true; },
    d => { get(d, 'rn-f4c2f161324c').path[1][0] += 1e-7; },
  ]) {
    const d = fixture();
    change(d);
    assert.equal(alternativeFor(d, get(d, palm)), null);
  }
});

test('Canal 1 shows two directed study records with one exact approach, no itinerary', () => {
  const d = fixture();
  const before = structuredClone(d);
  const alternative = alternativeFor(d, get(d, venice));
  const first = get(d, 'rn-b18d1de8318e'), second = get(d, 'rn-d2220802b7d1');
  assert.deepEqual(alternative, { kind: 'study', legs: [first, second], via: 'Canal 1' });
  assert.equal(alternative.legs[0], first);
  assert.equal(alternative.legs[1], second);
  assert.deepEqual(first.path.at(-1), second.path[0]);
  assert.deepEqual(d, before);
  assert.ok(!get(d, venice).path);
});

test('no substitution, reversal or rounding tolerance for the Canal 1 pair', () => {
  for (const change of [
    (a, b) => { b.to = 'Bulgari Yacht Club & Marina'; },
    (a, b) => { b.path.reverse(); },
    (a, b) => { b.path[0][0] += 1e-7; },
    (a, b) => { a.path.at(-1)[1] += 1e-7; b.path[0][1] += 1e-7; },
    a => { a.bridge_review = 'Unverified'; },
    a => { a.terminal_review = true; },
    a => { a.review = 'Approach unavailable'; },
    a => { a.path = null; },
  ]) {
    const d = fixture();
    change(get(d, 'rn-b18d1de8318e'), get(d, 'rn-d2220802b7d1'));
    assert.equal(alternativeFor(d, get(d, venice)), null);
  }
});

test('only the active, unique, held proposal and both approved supporting records qualify', () => {
  for (const [id, ...ids] of [
    [palm, 'rn-f4c2f161324c', 'rn-c6db0ce8b6a6'],
    [venice, 'rn-b18d1de8318e', 'rn-d2220802b7d1'],
  ]) {
    for (const key of [id, ...ids]) {
      for (const mutate of [
        (d, r) => { d.routes = d.routes.filter(x => x !== r); },
        (d, r) => d.routes.push({ ...r }),
        (d, r) => { delete r.alternativeSource; },
        (d, r) => { r.scope = 'regional'; },
        (d, r) => { r.a = 'sharjah-uae'; },
        (d, r) => { r.enabled = false; },
      ]) {
        const d = fixture(), direct = get(d, id);
        mutate(d, get(d, key));
        assert.equal(alternativeFor(d, direct), null);
      }
    }
    const d = fixture(), selected = get(d, id);
    assert.equal(alternativeFor(d, { ...selected }), null);
    selected.path = [[55, 25], [56, 26]];
    assert.equal(alternativeFor(d, selected), null);
  }
});
