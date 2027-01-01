import { strict as assert } from 'node:assert';
import test from 'node:test';
import { inventoryView, screenedGroups } from './explore.mjs';

const approach = 'No nearby checked water approach';
const bridge = 'Unresolved Palm bridge passage';
const a = [55.1287982, 25.093639];
const b = [55.1185849, 25.1294525];
const stops = [
  { id: 'marina', name: 'Marina' },
  { id: 'pier', name: 'Ferry station' },
  { id: 'private', name: 'Other berth' },
];
const routes = [
  { id: 'screened', coastal_review: true, path: [a, b] },
  { id: 'two', coastal_review: true, review: bridge, endpoints: ['marina', 'pier'] },
  { id: 'one', coastal_review: true, review: approach, endpoints: ['pier'] },
  { id: 'none', coastal_review: true, review: approach, endpoints: [] },
  { id: 'inland', review: approach, endpoints: ['private'] },
  { id: 'outside', location_review: 'membership', endpoints: ['marina', 'remote'] },
];
const ids = list => list.map(r => r.id);

test('exact water approaches group records without erasing direction, order or different tracks', () => {
  const forward = { id: 'one', from: 'A', to: 'B', path: [a, b] };
  const reverse = { id: 'two', from: 'B', to: 'A', path: [b, a] };
  const detour = { id: 'three', from: 'Alias', to: 'B', path: [a, [55.11, 25.1], b] };
  const nearby = { ...forward, id: 'nearby', path: [[a[0] + 1e-7, a[1]], b] };
  const other = { ...forward, id: 'elsewhere', path: [a, [b[0], b[1] + 1e-7]] };
  const input = [forward, nearby, reverse, { id: 'held' }, detour, other];
  const original = structuredClone(input);
  const groups = screenedGroups(input);
  assert.deepEqual(groups.map(ids), [['one', 'two', 'three'], ['nearby'], ['elsewhere']]);
  assert.equal(groups[0][1], reverse);
  assert.equal(groups[0][2], detour);
  assert.deepEqual(input, original);
  assert.deepEqual(screenedGroups([{ path: null }, {}, { path: [] }]), []);
});

test('empty and one-point geometries remain held in both inventory and expansion', () => {
  const truncated = [{ id: 'empty', path: [] }, { id: 'point', path: [a] }];
  const input = [routes[0], ...truncated];
  assert.deepEqual(screenedGroups(input), [[routes[0]]]);
  const view = inventoryView(input, stops, 'held');
  assert.deepEqual(view.rows, truncated);
  assert.equal(view.absent, 2);
});

test('coastal review counts only held coastal records, even when another record has the same reason', () => {
  const view = inventoryView(routes, stops, 'coast');
  assert.deepEqual(view.filters.map(([key, , records]) => [key, records.length]), [
    ['', 6], ['held', 5], ['locations', 1], ['coast', 3], [approach, 2], [bridge, 1],
  ]);
  assert.equal(view.absent, 1);
  assert.deepEqual(ids(view.records), ['two', 'one', 'none']);
  assert.deepEqual(ids(view.listed), ['marina', 'pier']);
  assert.deepEqual(view.counts, new Map([['marina', 1], ['pier', 2]]));
  const subset = inventoryView(routes, stops, approach, 'private');
  assert.equal(subset.dock, undefined);
  assert.deepEqual(ids(subset.rows), ['one', 'none']);
  assert.deepEqual(ids(subset.listed), ['pier']);
});

test('dock drill-down preserves group totals, retains both directions and counts a repeated dock once', () => {
  const data = [...routes,
    { id: 'return', endpoints: ['pier', 'marina'] },
    { id: 'loop', endpoints: ['marina', 'marina'] },
  ];
  const original = structuredClone(data);
  const view = inventoryView(data, stops, 'held', 'marina');
  assert.equal(view.dock, stops[0]);
  assert.equal(view.records.length, 7);
  assert.equal(view.absent, 1);
  assert.equal(view.counts.get('marina'), 4);
  assert.deepEqual(ids(view.rows), ['two', 'outside', 'return', 'loop']);
  assert.deepEqual(data, original);
});

test('an intercity endpoint stays attached to the link without inserting an unrelated local marker', () => {
  const view = inventoryView(routes, stops, 'locations', 'remote');
  assert.deepEqual(ids(view.listed), ['marina']);
  assert.equal(view.dock, undefined);
  assert.equal(view.counts.get('remote'), 1);
  assert.deepEqual(ids(view.rows), ['outside']);
  const missing = inventoryView([routes[3], { id: 'unregistered' }], stops, 'held');
  assert.equal(missing.absent, 2);
  assert.deepEqual(missing.listed, []);
  assert.deepEqual(ids(missing.rows), ['none', 'unregistered']);
});

test('unknown and empty filters fall back to All links with no empty review categories', () => {
  const current = inventoryView([routes[0]], stops, 'coast');
  assert.deepEqual(current.filters.map(([k]) => k), ['']);
  assert.deepEqual(ids(current.rows), ['screened']);
  assert.deepEqual(current.listed, stops);
  const stale = inventoryView(routes, stops, 'outdated-filter', 'missing');
  assert.equal(stale.key, '');
  assert.deepEqual(stale.rows, routes);
  assert.equal(stale.absent, 1);
  assert.deepEqual(inventoryView([], [], null).rows, []);
});
