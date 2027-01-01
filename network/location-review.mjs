import {readFileSync} from 'node:fs';

// Keep the reviewed pair until its own water path is approved. Correcting
// city metadata alone must never enable a line or an economic estimate.
export const heldPairs = JSON.parse(readFileSync(new URL('./held-endpoints.json',import.meta.url),'utf8'));

// Build only. Show recorded public locations without drawing an inferred route.
export function locationReview(reg, clusters, excluded) {
  const members = new Set(clusters.clusters.flatMap(c=>c.member_city_ids||[]));
  const docks = new Map();
  for (const s of reg.stops) docks.set(s.id, docks.has(s.id) ? null : s);
  return p => {
    const held = Object.hasOwn(heldPairs,p.id) && heldPairs[p.id];
    const assigned = members.has(p.from_city_id) || members.has(p.to_city_id);
    if (assigned && !held) return;
    function invalid() {
      if (held) throw Error('Reconcile the recorded endpoints for '+p.id);
    }
    const ids = [], stops = [];
    let alias = true;
    for (const k of ['from','to']) {
      const keys = new Set([p[k],p[k+'_node'],p[k+'_node_id']].filter(Boolean));
      if (keys.size !== 1) return invalid();
      const [id] = keys, stop = docks.get(id), city = p[k+'_city_id'];
      if (!stop || excluded.has(id) || reg.cityByNode[id] !== stop.cityId ||
          (city && reg.cityByNode[city] !== stop.cityId)) return invalid();
      if (!members.has(stop.cityId)) alias = false;
      ids.push(id);
      stops.push(stop);
    }
    if (ids[0] === ids[1] || (held && ids.some((id,i)=>id!==held[i]))) return invalid();
    const reason = assigned ? 'water' : !p.from_city_id || !p.to_city_id ? 'missing' : alias ? 'alias' : 'membership';
    return {ids, stops, reason};
  };
}
