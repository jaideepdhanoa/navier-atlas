// A negative scope entry wins over cluster inheritance and the opposite
// endpoint. Resolve it from the source partner, never from a client payload.
export function partnerBoundary(partner, clusters, {display = true} = {}) {
  const scope = partner?._map_scope;
  const held = new Set([
    ...Object.keys(scope?._held ?? {}),
    ...(scope?._uk_decompose?.excludes ?? []),
  ]);
  const blocked = new Set(held);
  for (const key of held) {
    for (const id of clusters.get(key)?.member_city_ids || []) blocked.add(id);
  }
  // The combined coastal records contain both in-scope and held locations.
  // Limit the registry to the recorded footprint. For presentation, keep
  // only Cairo until the overlapping coastal records can be split at source.
  const coastHold = held.has('el-gouna-component');
  if (coastHold) {
    const footprint = new Set((partner.network_footprint || [])
      .filter(row => row?.covered === true).map(row => row.registry_key || row.id));
    for (const id of clusters.get('egypt')?.member_city_ids || []) {
      if (!footprint.has(id) || (display && id !== 'cairo-egypt')) blocked.add(id);
    }
  }
  const allows = id => !blocked.has(id) && !blocked.has(String(id ?? '').split('__')[0]);
  // A stamped city may differ from the node or from the raw parent of a POI.
  // Check all representations even when a city feature is missing.
  function allowsRoute(p, cityIdOf, parentOf) {
    if (!blocked.size) return true;
    if (held.has(p.cluster_id)) return false;
    for (const side of ['from', 'to']) {
      if (!allows(p[side + '_city_id'])) return false;
      for (const id of [p[side], p[side + '_node'], p[side + '_node_id']]) {
        if (id && (!allows(id) || !allows(cityIdOf(id)) || !allows(parentOf(id)))) return false;
      }
    }
    return true;
  }
  function clientPartner() {
    if (!blocked.size) return partner;
    const output = structuredClone(partner);
    // No source notes, retired coverage or held destinations in the client.
    output._map_scope = Object.fromEntries(Object.entries(scope).filter(([key]) => !key.startsWith('_')));
    for (const key of ['cluster_city_ids','registry_keys','cross_border_city_ids']) {
      const ids = scope[key];
      if (Array.isArray(ids)) output._map_scope[key] = ids.filter(allows);
    }
    if (output.network_footprint) {
      output.network_footprint = output.network_footprint.filter(row =>
        typeof row === 'string' ? allows(row) : allows(row.id) && allows(row.registry_key));
    }
    if (output.end_state?.end_state_cities) output.end_state.end_state_cities = output.end_state.end_state_cities.filter(allows);
    for (const market of output.markets || []) {
      if (coastHold && market.id === 'egypt') {
        market.label = 'Egypt · Cairo';
        market.summary = 'Cairo river links under study. Coastal service requires separate terminal review.';
      }
    }
    const monaco = held.has('monaco');
    // Remove only affected claims. A POI with a similar business name in a
    // different city is not a Monaco journey. Do not rewrite the source deck.
    const mentions = value => monaco && /\bMonaco\b/i.test(JSON.stringify(value));
    const omit = new Set(['_operation_caveats','_scrubbed_stale_end_state','_didi_operation_status_gate']);
    function clean(object) {
      if (object == null || typeof object !== 'object') return;
      for (const [key,value] of Object.entries(object)) {
        if (omit.has(key)) { delete object[key]; continue; }
        if (Array.isArray(value) && ['journeys_unlocked','featured_routes','wow_corridors','proof_points','objections','use_cases'].includes(key)) {
          object[key] = value.filter(row => !mentions(row) && allows(row?.from_city_id) && allows(row?.to_city_id));
        }
        // A legacy highlight may carry a retired group even when both
        // terminals are valid. Keep its route ID, never the obsolete group.
        if (key === 'cluster_id' && !allows(value)) { delete object[key]; continue; }
        if (typeof value === 'string' && mentions(value)) {
          if (key === 'label' && object.n) object[key] = 'Phase ' + object.n + ' · French Riviera';
          else if (key === 'summary' || key === 'subtitle') object[key] = 'Proposed links around Cannes, Antibes and Nice.';
          else delete object[key];
        } else clean(object[key]);
      }
    }
    clean(output);
    return output;
  }
  return { active: blocked.size > 0, allows, allowsRoute, clientPartner };
}
