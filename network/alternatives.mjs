import { makeNetwork, planTrip } from './planner.mjs';

// Screened water approaches. In particular, the Hotel Yacht Club does not
// share the marina's approach even though the names are similar.
const atlantis = ['Atlantis The Palm Jetty', 55.1185849, 25.1294525];
const harbour = ['Dubai Harbour Cruise Terminal', 55.1287982, 25.093639];
const world = ['The World Islands', 55.1803885, 25.2298762];
const venice = ['The Floating Venice', 55.1600191, 25.2257281];
const canal = ['Dubai Canal Marine Transport Station 1', 55.2329521, 25.1979917];
const hotel = ['Bulgari Hotel Yacht Club', 55.2326866, 25.2110724];
const west = 'West Crescent bridge · clearance unverified';

function unique(routes, id) {
  const rows = routes.filter(r => r?.id === id);
  return rows.length === 1 ? rows[0] : null;
}

function matches(r, from, to) {
  return r?.alternativeSource === true && r.coastal_review === true &&
    r.a === 'dubai-uae' && r.b === r.a && r.scope === 'local' &&
    r.from === from[0] && r.to === to[0] && !r.location_review &&
    !r.terminal_review && !r.schematic && !r.render_hidden && r.enabled !== false;
}

const point = xy => Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite);
const same = (a, b) => point(a) && point(b) && a[0] === b[0] && a[1] === b[1];

function screened(routes, id, from, to, warning = null) {
  const r = unique(routes, id);
  if (!matches(r, from, to) || r.review || !r.remodelled || (r.bridge_review ?? null) !== warning ||
      !(Number.isFinite(r.distance) && r.distance > 0) || !Array.isArray(r.path) ||
      r.path.length < 2 || !r.path.every(point) || !same(r.path[0], from.slice(1)) ||
      !same(r.path.at(-1), to.slice(1))) return null;
  return r;
}

function serviceAlternative({ hub, routes }) {
  const palm = screened(routes, 'rn-c6db0ce8b6a6', harbour, atlantis, west);
  const islands = screened(routes, 'rn-f4c2f161324c', harbour, world);
  if (!palm || !islands) return null;

  // Only the existing planner can authorize a change of line or the return
  // direction on a service. Candidate lines are evidence, never graph edges.
  let network;
  try { network = makeNetwork(hub); } catch { return null; }
  const trip = planTrip(network, 'atlantis', 'world-islands', { continuousOnly: true });
  if (trip?.transfers !== 1 || trip.legs.length !== 2 || trip.schematic) return null;
  const stops = new Map(network.stops.map(s => [s.key, s]));
  for (const [key, [name, lng, lat]] of [
    ['atlantis', atlantis], ['harbour', harbour], ['world-islands', world],
  ]) {
    const s = stops.get(key);
    if (s?.name !== name || s.lng !== lng || s.lat !== lat || s.terminal_review) return null;
  }
  const [a, b] = trip.legs;
  if (a.from !== 'atlantis' || a.to !== 'harbour' || b.from !== 'harbour' || b.to !== 'world-islands') return null;
  for (const [leg, lineId, id, evidence] of [
    [a, 'PLM-1', 'dubai/PLM-1/0', palm], [b, 'ISL-1', 'dubai/ISL-1/1', islands],
  ]) {
    if (leg.lineId !== lineId || leg.segmentIds.length !== 1 || leg.segmentIds[0] !== id) return null;
    const line = unique(hub.lines, lineId);
    const seg = line && unique(line.segments, id);
    if (!seg || seg.from !== leg.to || seg.to !== leg.from || seg.schematic || seg.water_parts ||
        seg.terminal_review || !seg.distance_review || (seg.bridge_review ?? null) !== (evidence.bridge_review ?? null) ||
        [hub, line, seg].some(x => x.oneway || x.one_way || x.oneWay || x.bidirectional === false)) return null;
    // The ISL record is oriented World → Harbour in the service source.
    if (seg.water_path.length !== evidence.path.length ||
        !seg.water_path.every((p, i) => same(p, evidence.path.at(leg === a ? i : -1 - i)))) return null;
  }
  return { kind: 'service', from: 'atlantis', to: 'world-islands', via: 'Dubai Harbour' };
}

/** Return only reviewed references from this exact bundle. Never modify the
 * held proposal, join polylines, quote a fare or infer a new transfer. */
export function alternativeFor(city, route) {
  if (city?.hub?.id !== 'dubai' || !Array.isArray(city.routes) || !route ||
      route.path || route.bridge_review || route.remodelled ||
      unique(city.routes, route.id) !== route) return null;
  if (route.id === 'rn-842804312dbf' && route.review === 'Unresolved Palm bridge passage' &&
      matches(route, atlantis, world)) return serviceAlternative(city);
  if (route.id === 'rn-6f36bd0bce18' && route.review === 'Revised distance needs review' &&
      matches(route, venice, hotel)) {
    const first = screened(city.routes, 'rn-b18d1de8318e', venice, canal);
    const second = screened(city.routes, 'rn-d2220802b7d1', canal, hotel);
    if (first && second) return { kind: 'study', legs: [first, second], via: 'Canal 1' };
  }
  return null;
}
