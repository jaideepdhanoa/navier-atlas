// Build a disposable copy so testing never overwrites a preview or _dist.
// The map spy records actual emitted GeoJSON, independent of any tile server.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeNetwork, planTrip } from './planner.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(file, 'utf8');

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-hub-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  symlinkSync(join(root, 'employer-hub'), join(dir, 'employer-hub'), 'dir');
  for (const sub of ['network', 'scripts']) mkdirSync(join(dir, sub));
  for (const file of ['network/dubai-barriers.json', 'network/dubai_recovery.json', 'network/service_recovery.json', 'network/service_structures.json', 'network/refined.json', 'network/uae-approaches.json', 'network/attach.mjs', 'network/planner.mjs', 'scripts/build-employer-hubs.mjs',
    'scripts/carto-basemap.mjs', 'scripts/validate_hub_page_consistency.py']) {
    copyFileSync(join(root, file), join(dir, file));
  }
  return dir;
}

class Element {
  children = [];
  handlers = {};
  dataset = {};
  style = {};
  classList = { add() {}, remove() {}, toggle() {} };
  value = '';
  addEventListener(event, fn) { this.handlers[event] = fn; }
  set innerHTML(val) { this.children = []; this.html = val; }
  get innerHTML() { return this.html; }
  appendChild(child) { this.children.push(child); }
  querySelectorAll() { return this.children; }
  querySelector() { return null; }
  scrollIntoView() {}
  setAttribute() {}
}

class MapSpy {
  sources = new Map();
  layers = new Map();
  events = {};
  addControl() {}
  resize() {}
  setMinZoom() {}
  setMaxBounds() {}
  easeTo() {}
  fitBounds() {}
  setPaintProperty() {}
  isStyleLoaded() { return true; }
  addSource(id, source) {
    assert.ok(!this.sources.has(id));
    this.sources.set(id, source);
  }
  getSource(id) { return this.sources.get(id); }
  removeSource(id) { this.sources.delete(id); }
  addLayer(layer) {
    assert.ok(!this.layers.has(layer.id));
    this.layers.set(layer.id, layer);
  }
  getLayer(id) { return this.layers.get(id); }
  removeLayer(id) { this.layers.delete(id); }
  on(event, fn) { this.events[event] = fn; }
  once() {}
}

function data(folder) {
  const raw = read(join(folder, 'hub-data.js'));
  assert.doesNotMatch(raw, /land-crossing QA|Paths are water-only|interior-land QA|"_geometry_receipt"/);
  return JSON.parse(raw.split('window.EMPLOYER_HUB_DATA = ')[1].trim().slice(0, -1));
}

async function exercise(folder, hub) {
  const html = read(join(folder, 'index.html'));
  assert.match(html, /<script type="module" src="[^"]+\/hub\.js">/);
  const el = Object.fromEntries(Array.from(html.matchAll(/\bid="([^"]+)"/g), m => [m[1], new Element()]));
  globalThis.window = { EMPLOYER_HUB_MAP_ONLY: true, EMPLOYER_HUB_DATA: hub, addEventListener() {} };
  globalThis.document = { getElementById: k => el[k] ?? null, createElement: () => new Element(),
    querySelectorAll: () => [], querySelector: () => null };
  await import(pathToFileURL(join(folder, 'hub.js')).href);
  const map = window.__HUB_MAP;
  map.events.load();
  let checks = 0;
  const clusters = el['cluster-toggle'].children;
  for (const cluster of clusters.length ? clusters : [null]) {
    cluster?.handlers.click();
    const current = item => !cluster || !item.cluster || item.cluster === cluster.dataset.cluster;
    for (const [i, button] of el['phase-toggle'].children.entries()) {
      button.handlers.click();
      const service = makeNetwork({ ...hub, stops: hub.stops.filter(current), lines: hub.lines.filter(current) },
        { phase: i + 1 });
      const origin = el['trip-from'], destination = el['trip-to'];
      const keys = origin.children.map(option => option.value).filter(Boolean);
      assert.deepEqual(new Set(keys), new Set(service.stops.map(s => s.key)));
      for (const line of hub.lines) {
        const source = map.getSource('line-' + line.id);
        const geom = source?.data.geometry;
        const parts = !geom ? [] : geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
        const model = service.lines.find(l => l.id === line.id);
        assert.deepEqual(parts, (model?.segments ?? []).filter(s => !s.schematic).flatMap(s => s.water_parts || [s.water_path]));
        if (source) assert.equal(source.tolerance, 0);
        checks++;
      }
      const segments = new Map(service.lines.flatMap(l => l.segments.map(s => [s.id, s])));
      for (const from of keys) for (const to of keys) {
        if (from === to) continue;
        const trip = planTrip(service, from, to, { continuousOnly:true }) || planTrip(service, from, to);
        origin.value = from;
        destination.value = to;
        destination.handlers.change();
        const overlay = map.getSource('trip-path')?.data.geometry;
        checks++;
        if (!trip) {
          assert.ok(!overlay, 'Disconnected terminals must clear the previous track');
          continue;
        }
        const used = trip.legs.flatMap(l => l.segmentIds.map(id => segments.get(id)));
        const checked = used.filter(s => !s.schematic).flatMap(s => s.water_parts || [s.water_path]);
        assert.deepEqual(overlay?.coordinates ?? [], checked);
        if (overlay) assert.equal(overlay.type, 'MultiLineString');
        assert.equal(el['trip-result'].innerHTML.includes('Schematic itinerary'), trip.schematic);
        assert.ok(!el['trip-result'].innerHTML.includes('Use destination in LOI'));
        if (used.some(s=>s.terminal_review||s.bridge_review||s.water_parts||s.distance_review||s.schematic)) {
          assert.match(el['trip-result'].innerHTML,/Timing under review/);
          assert.doesNotMatch(el['trip-result'].innerHTML,/Save ~|Water ~|min vs driving| min at hub|class="mins">~[0-9]+ min/);
        }
      }
    }
  }
  return checks;
}

test('City-only bundles and real emitted layers use the same checked paths in every phase', async t => {
  const dir = fixture(t);
  const file = join(root, 'network/water.json');
  if (existsSync(file)) copyFileSync(file, join(dir, 'network/water.json'));
  execFileSync(process.execPath, ['scripts/build-employer-hubs.mjs'], {
    cwd: dir, env: { ...process.env, CARTO_BASEMAP_KEY: '' }, stdio: 'pipe',
  });
  t.mock.method(console, 'info', () => {});
  const globals = ['window', 'document', 'location', 'maplibregl', 'requestAnimationFrame'];
  const original = new Map(globals.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  t.after(() => {
    for (const [key, desc] of original) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else delete globalThis[key];
    }
  });
  globalThis.location = { search: '', hash: '' };
  globalThis.requestAnimationFrame = fn => fn();
  globalThis.maplibregl = { Map: MapSpy, NavigationControl: class {}, Popup: class {},
    LngLatBounds: class { extend() {} isEmpty() { return false; } } };
  const sites = readdirSync(join(dir, '_dist/public-partners'));
  assert.ok(sites.length >= 15);
  let checks = 0;
  for (const id of sites) {
    const folder = join(dir, '_dist/public-partners', id);
    const hub = data(folder);
    assert.equal(hub.id, id);
    const alternates = [join(dir, '_dist/fleet-investors', id)];
    const employer = join(dir, '_dist/employers', id);
    if (existsSync(employer)) alternates.push(employer);
    for (const alternate of alternates) {
      const other = data(alternate);
      assert.deepEqual(other.lines, hub.lines);
      assert.deepEqual(other.stops, hub.stops);
      for (const source of ['planner.mjs', 'hub.js']) {
        assert.equal(read(join(alternate, source)), read(join(folder, source)));
      }
    }
    for (const line of hub.lines) {
      assert.ok(!line.water_path);
      if(line.segments.some(s=>s.schematic||s.water_parts||s.distance_review||s.terminal_review))
        assert.equal(line.calculator_preset,undefined,line.id);
      for (const s of line.segments) {
        assert.ok(!s.routing);
        assert.equal(s.water_checked, !s.schematic);
        if (s.schematic) assert.deepEqual(s.water_path, []);
        if (line.id.startsWith('GLF-') || line.id === 'GTW-1') assert.ok(s.schematic);
      }
    }
    checks += await exercise(folder, hub);
  }
  t.diagnostic(`${sites.length} cities, ${checks} layer and ordered journey checks`);
});

test('Absent evidence, a stale hub or a changed path never re-enable old coordinates', async t => {
  const dir = fixture(t);
  const { checkedHub } = await import(pathToFileURL(join(dir, 'network/attach.mjs')).href);
  const hub = JSON.parse(read(join(root, 'employer-hub/hubs/dubai/hub.json')));
  const allHeld = () => {
    const out = checkedHub(hub);
    assert.equal(out.lines.length, 6);
    for (const seg of out.lines.flatMap(l => l.segments)) {
      assert.deepEqual(seg.water_path, []);
      assert.ok(seg.schematic);
    }
  };
  allHeld();
  const source = join(root, 'network/water.json');
  if (!existsSync(source)) return;
  const water = JSON.parse(read(source));
  const [key, row] = Object.entries(water).find(([id, r]) => id.startsWith('dubai/') && r.status === 'pass');
  const write = r => writeFileSync(join(dir, 'network/water.json'), JSON.stringify({ [key]: r }));
  write(row);
  const segment = checkedHub(hub).lines.flatMap(l => l.segments).find(s => s.id === key);
  assert.equal(segment.water_checked, true);
  assert.deepEqual(segment.water_path, row.path);
  write({ ...row, hub_sha256: 'stale' });
  allHeld();
  write({ ...row, path: [[0, 0], [1, 1]] });
  allHeld();
  write({ ...row, status: 'hold' });
  allHeld();
});
