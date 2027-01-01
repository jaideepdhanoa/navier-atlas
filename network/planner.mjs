/**
 * Passenger service model, shared by the browser and the build. Segments are
 * bidirectional. Neither the stop list nor a pair of coordinates creates an
 * edge: only a published service segment can carry a passenger.
 */

function available(item, phase, seasonal) {
  return !item.exec_only && !item._quarantine && item.relevance !== 'hide'
    && !item.render_hidden && item.enabled !== false
    && (seasonal || !(item.seasonal || item.type === 'seasonal'))
    && (item.phase ?? 1) <= phase && phase <= (item.phase_max ?? Infinity);
}

function isPosition(point) {
  return Array.isArray(point) && Number.isFinite(point[0]) && Math.abs(point[0]) <= 180
    && Number.isFinite(point[1]) && Math.abs(point[1]) <= 90;
}

function register(ids, value, kind) {
  if (typeof value !== 'string' || !value || ids.has(value)) {
    throw new Error(`Missing or duplicate ${kind}: ${String(value)}`);
  }
  ids.add(value);
}

function dubaiDesign(stops, lines, design) {
  for (const stop of stops) {
    if (stop.key === 'al-seef' || (design === 'transfer' && stop.key === 'business-bay')) {
      stop.hub = true;
    }
  }
  if (design !== 'through') return;
  const marina = lines.find(l => l.id === 'MAR-1');
  const connector = lines.find(l => l.id === 'XFR-1');
  // Do not merge across a gap if a phase or an exclusion hides the interchange.
  if (!marina || !connector || marina.stops.at(-1) !== 'business-bay'
      || connector.stops[0] !== 'business-bay') return;
  marina.name = 'Marina–Creek';
  marina.stops.push(...connector.stops.slice(1));
  marina.segments.push(...connector.segments);
  lines.splice(lines.indexOf(connector), 1);
}

/**
 * Produce a serializable public network without mutating the input or
 * copying commercial data. A schematic segment is routable for modelling
 * only. Presence of coordinates alone is never proof of geographic QA.
 */
export function makeNetwork(hub, {
  design = 'current', phase = 3, seasonal = hub.network?.show_seasonal_default ?? false,
} = {}) {
  if (!['current', 'transfer', 'through'].includes(design)
      || (design !== 'current' && hub.id !== 'dubai')) {
    throw new RangeError(`Unsupported design for ${hub.id}: ${design}`);
  }
  const config = hub.trip_planner ?? {};
  const maxTransfers = config.max_transfers ?? 2;
  const transferMinutes = config.transfer_min ?? 8;
  if (!Number.isSafeInteger(phase) || phase < 1
      || !Number.isSafeInteger(maxTransfers) || maxTransfers < 0
      || !Number.isFinite(transferMinutes) || transferMinutes < 0) {
    throw new RangeError('Invalid service phase or transfer policy');
  }

  const keys = new Set(), lineIds = new Set(), segmentIds = new Set();
  const stops = [];
  for (const stop of hub.stops) {
    if (!available(stop, phase, seasonal)) continue;
    register(keys, stop.key, 'stop key');
    stops.push({
      key: stop.key, name: stop.label ?? stop.name ?? stop.key, lng: stop.lng, lat: stop.lat,
      phase: stop.phase ?? 1, cluster: stop.cluster, seasonal: !!stop.seasonal,
      approach_m: stop.approach_m, corrected: stop.corrected, pier_offset_m: stop.pier_offset_m, terminal_review: stop.terminal_review,
      hub: stop.hub === true || (stop.hub_rank > 0 && stop.hub_rank <= 2)
        || !!stop.role?.includes('interchange'),
    });
  }
  const lines = [];
  for (const line of hub.lines) {
    if (!available(line, phase, seasonal)) continue;
    register(lineIds, line.id, 'line ID');
    const served = new Set(), segments = [];
    for (const [index, seg] of line.segments.entries()) {
      const { from, to, water_min } = seg;
      if (!available(seg, phase, seasonal) || !keys.has(from) || !keys.has(to)) continue;
      const id = seg.id ?? `${hub.id}/${line.id}/${index}`;
      register(segmentIds, id, 'segment ID');
      if (from === to || !Number.isFinite(water_min) || water_min <= 0) {
        throw new Error(`Invalid service segment or missing duration: ${id}`);
      }
      const path = seg.water_path ?? [];
      const parts=seg.water_parts;
      const valid=p=>Array.isArray(p)&&p.length>=2&&p.every(isPosition);
      const split=parts?.length===2&&parts.every(valid)&&isPosition(seg.gap_pin)&&!path.length&&!!seg.bridge_review;
      const schematic = !!seg.schematic || (parts ? !split : !valid(path)) || (seg.water_checked !== true && seg.routing?.land_qa?.qa_pass === false);
      segments.push({ id, from, to, water_min, water_path: path, water_parts: split?parts:undefined, gap_pin: split?seg.gap_pin:undefined, schematic, bridge_review: seg.bridge_review, terminal_review: seg.terminal_review,
        distance_review: seg.distance_review, distance_nm: seg.distance_nm, mapped_nm: seg.mapped_nm, phase: seg.phase ?? line.phase ?? 1 });
      served.add(from);
      served.add(to);
    }
    if (!segments.length) continue;
    // Some lines branch. Keep the authored order for display, never for routing.
    const listed = [...new Set([...(line.stops ?? []), ...served])];
    lines.push({
      id: line.id, name: line.name ?? line.id, color: line.color, type: line.type,
      phase: line.phase ?? 1, cluster: line.cluster, stops: listed.filter(k => served.has(k)), segments,
    });
  }
  if (design !== 'current') dubaiDesign(stops, lines, design);
  return { id: hub.id, design, phase, seasonal, stops, lines, maxTransfers, transferMinutes,
    plannerEnabled: config.enabled !== false };
}

function adjacency(network, continuousOnly=false) {
  const nodes = new Map(network.stops.map(stop => [stop.key, { hub: stop.hub, edges: [] }]));
  if (network.plannerEnabled === false) return nodes;
  for (const line of network.lines) {
    for (const segment of line.segments) {
      if(continuousOnly && (segment.schematic||segment.water_parts))continue;
      const { from, to } = segment;
      nodes.get(from).edges.push({ to, lineId: line.id, segment });
      nodes.get(to).edges.push({ to: from, lineId: line.id, segment });
    }
  }
  return nodes;
}

function compare(a, b) {
  return a.minutes - b.minutes || a.transfers - b.transfers;
}

// The transfer count is part of the state. A slower arrival on the same line
// may be the only way to save a transfer needed later in the trip.
function search(network, nodes, from, destination) {
  const queue = [{ key: from, lineId: null, minutes: 0, transfers: 0 }];
  const visited = new Set(), best = new Map();
  while (queue.length) {
    // City networks are small. The sorted frontier also gives deterministic ties.
    queue.sort(compare);
    const at = queue.shift();
    const state = JSON.stringify([at.key, at.lineId, at.transfers]);
    if (visited.has(state)) continue;
    visited.add(state);
    if (!best.has(at.key)) best.set(at.key, at);
    if (at.key === destination) break;
    const node = nodes.get(at.key);
    for (const { to, lineId, segment } of node.edges) {
      const change = at.lineId !== null && at.lineId !== lineId;
      if (change && (!node.hub || at.transfers >= network.maxTransfers)) continue;
      queue.push({
        key: to, lineId, segment, prev: at,
        transfers: at.transfers + Number(change),
        minutes: at.minutes + segment.water_min + (change ? network.transferMinutes : 0),
      });
    }
  }
  return best;
}

/**
 * Modelled minutes = recorded segment times + one penalty per change.
 * With continuousOnly, remove schematic and split segments before searching
 * so a slower continuous itinerary can still win. This is a map constraint,
 * not confirmation of bridge clearance or service availability.
 */
export function planTrip(network, from, to, { continuousOnly = false } = {}) {
  if (from === to) return null;
  const nodes = adjacency(network, continuousOnly);
  if (!nodes.has(from) || !nodes.has(to)) return null;
  const result = search(network, nodes, from, to).get(to);
  if (!result) return null;
  const chain = [], legs = [];
  for (let at = result; at.prev; at = at.prev) chain.push(at);
  for (const step of chain.reverse()) {
    if (legs.at(-1)?.lineId !== step.lineId) {
      legs.push({ from: step.prev.key, to: step.key, lineId: step.lineId,
        minutes: 0, segmentIds: [], schematic: false });
    }
    const leg = legs.at(-1);
    leg.to = step.key;
    leg.segmentIds.push(step.segment.id);
    leg.minutes += step.segment.water_min;
    leg.schematic ||= step.segment.schematic;
  }
  return { minutes: result.minutes, transfers: result.transfers, legs,
    transferMinutes: result.transfers * network.transferMinutes,
    schematic: legs.some(leg => leg.schematic) };
}

/** Count unordered pairs by the fastest allowed itinerary, preferring fewer changes on ties. */
export function coverage(network,{continuousOnly=false}={}) {
  const nodes = adjacency(network,continuousOnly), keys = [...nodes.keys()];
  const counts = { connected: 0, total: keys.length * (keys.length - 1) / 2, direct: 0, one: 0, two: 0 };
  for (let i = 0; i < keys.length - 1; i++) {
    const results = search(network, nodes, keys[i]);
    for (let j = i + 1; j < keys.length; j++) {
      const trip = results.get(keys[j]);
      if (!trip) continue;
      counts.connected++;
      if (trip.transfers === 0) counts.direct++;
      if (trip.transfers === 1) counts.one++;
      if (trip.transfers === 2) counts.two++;
    }
  }
  return counts;
}
