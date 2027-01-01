/** Build-only bridge between source services and the independently checked paths. */
import { readFileSync, existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';

const sha256 = data => createHash('sha256').update(data).digest('hex');
const waterFile = new URL('./water.json', import.meta.url);

export const bridgeReviews=JSON.parse(readFileSync(new URL('./dubai_recovery.json',import.meta.url))).bridge_review||{};
export function bridgeNotice(id){
  const review=bridgeReviews[id];
  if(review)return review.floating?'Floating Bridge · passage unverified. The gap marks the unconfirmed crossing.':
    review.label+' · bridge clearance unverified';
}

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
  const reviewed={};
  for(const file of ['refined','uae-approaches','service_recovery','service_structures']){
    const data=JSON.parse(readFileSync(new URL('./'+file+'.json',import.meta.url)));
    Object.assign(reviewed,data.records);
  }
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
        && (!reviewed[id] || isDeepStrictEqual(row,reviewed[id]));
      segment.id ??= id;
      // Split at the floating span in every published copy. Never send
      // the unsplit centre line to a client that could join the banks.
      delete segment.water_parts;
      delete segment.gap_pin;
      const crossing=bridgeReviews[id];
      if(pass&&crossing&&crossing.path_sha256!==row.path_sha256)throw Error('Stale bridge check '+id);
      if(pass&&crossing?.floating){
        const {parts,pin}=crossing;
        if(parts?.length!==2||parts.some((path,i)=>!validPath({...row,path,path_sha256:crossing.parts_sha256?.[i]}))||
          pin?.length!==2||!pin.every(Number.isFinite)||
          JSON.stringify(parts[0][0])!==JSON.stringify(row.path[0])||
          JSON.stringify(parts[1].at(-1))!==JSON.stringify(row.path.at(-1))||
          Math.hypot(...parts[0].at(-1).map((v,i)=>v-parts[1][0][i]))<.0018)
          throw Error('Floating span needs fresh split geometry '+id);
        segment.water_parts=parts;
        segment.gap_pin=pin;
      }
      segment.water_path = pass&&!crossing?.floating ? row.path : [];
      segment.schematic = !pass;
      segment.water_checked = !!pass;
      delete segment.distance_review;
      delete segment.mapped_nm;
      delete segment.terminal_review;
      delete segment.bridge_review;
      if (!pass) continue;
      // Apply the same materiality threshold to both shorter and longer paths.
      // Original planning minutes stay in the solver but are suppressed in the UI.
      const planned=Math.round(source.distance_nm*100);
      if(planned>0&&Math.abs(Math.round(row.distance_nm*100)-planned)*4>planned)segment.distance_review=true;
      if (row.terminal_review) segment.terminal_review=row.terminal_review;
      const bridge=row.bridge_review||bridgeNotice(id);
      if (bridge) segment.bridge_review=bridge;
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
    // A line-wide preset also feeds stop selection and calculator buttons.
    // Withdraw it once at the shared output boundary, including hidden phases.
    if(line.segments.some(s=>s.schematic||s.terminal_review||s.water_parts||s.distance_review))
      delete line.calculator_preset;
  }
  for (const [key, point] of pins) Object.assign(stops.get(key), point);
  return out;
}
