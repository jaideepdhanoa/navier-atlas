/** Build-only bridge between source services and the independently checked paths. */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const sha256 = data => createHash('sha256').update(data).digest('hex');
const waterFile = new URL('./water.json', import.meta.url);

export function validPath(row, maxSnap = 250) {
  if (!row || !/^[0-9a-f]{64}$/.test(row.tiles_sha256) || !row.source
      || !Array.isArray(row.snap_m) || row.snap_m.length !== 2
      || !row.snap_m.every(m => Number.isFinite(m) && m >= 0 && m <= maxSnap)
      || !Array.isArray(row.path) || row.path.length < 2) return false;
  // Match water.py's exact seven-place output. A hash on rounded points must
  // not let an unrounded or malformed coordinate reach the renderer.
  const scaled = [];
  for (const p of row.path) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)
        || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) return false;
    const xy = p.map(value => Math.round(value * 1e7));
    if (xy[0] / 1e7 !== p[0] || xy[1] / 1e7 !== p[1]) return false;
    scaled.push(xy);
  }
  return sha256(JSON.stringify(scaled)) === row.path_sha256;
}

/**
 * Keep the modelled service, but never ship a legacy route or fill a gap.
 * Optional gateway overlays have no geography until independently checked.
 */
export function checkedHub(hub) {
  if (!/^[a-z0-9-]+$/.test(hub.id)) throw new Error('Invalid hub ID');
  const raw = readFileSync(new URL(`../employer-hub/hubs/${hub.id}/hub.json`, import.meta.url));
  const hash = sha256(raw);
  const baseline = JSON.parse(raw);
  const water = existsSync(waterFile) ? JSON.parse(readFileSync(waterFile, 'utf8')) : {};
  const barriers=hub.id==='dubai' ? sha256(readFileSync(new URL('./dubai-barriers.json',import.meta.url))) : null;
  const refined=JSON.parse(readFileSync(new URL('./refined.json',import.meta.url))).records;
  Object.assign(refined,JSON.parse(readFileSync(new URL('./uae-approaches.json',import.meta.url))).records);
  const out = structuredClone(hub);
  const stops = new Map(out.stops.map(s => [s.key, s]));
  const pins = new Map();
  for (const line of out.lines) {
    delete line.water_path;
    const original = baseline.lines.find(l => l.id === line.id);
    for (const [index, segment] of line.segments.entries()) {
      const id = `${hub.id}/${line.id}/${index}`;
      const row = water[id];
      const source = original?.segments[index];
      const pass = source && segment.from === source.from && segment.to === source.to
        && stops.has(segment.from) && stops.has(segment.to) && row?.status === 'pass' && row.hub_sha256 === hash && validPath(row)
        && (!barriers || row.barriers_sha256===barriers && row.zoom===14 && row.shore_clearance_m>=28)
        && (!refined[id] || row.path_sha256===refined[id].path_sha256 && row.barriers_sha256===refined[id].barriers_sha256
            && row.terminal_review===refined[id].terminal_review);
      segment.id ??= id;
      segment.water_path = pass ? row.path : [];
      segment.schematic = !pass;
      segment.water_checked = !!pass;
      delete segment.mapped_nm;
      delete segment.terminal_review;
      delete segment.bridge_review;
      if (!pass) continue;
      if (row.terminal_review) segment.terminal_review=row.terminal_review;
      if (row.bridge_review) segment.bridge_review=row.bridge_review;
      if (Number.isFinite(row.distance_nm) && row.distance_nm > 0) segment.mapped_nm = row.distance_nm;
      for (const [end, key] of [segment.from, segment.to].entries()) {
        const [lng, lat] = end ? row.path.at(-1) : row.path[0];
        const prior = pins.get(key);
        if (prior && (prior.lng !== lng || prior.lat !== lat)) {
          throw new Error(`Conflicting water approaches for ${hub.id}/${key}`);
        }
        pins.set(key, { lng, lat, approach_m: row.snap_m[end], corrected: !!row.correction?.[key], terminal_review: row.correction?.[key]?.terminal_review, pier_offset_m: row.correction?.[key]?.displacement_m });
      }
    }
  }
  for (const [key, point] of pins) Object.assign(stops.get(key), point);
  return out;
}
