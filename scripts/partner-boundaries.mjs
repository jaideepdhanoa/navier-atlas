// A negative scope entry wins over cluster inheritance and the opposite
// endpoint. Resolve it from the source partner, never from a client payload.
export function partnerBoundary(partner, clusters) {
  const scope = partner?._map_scope;
  const held = new Set([
    ...Object.keys(scope?._held ?? {}),
    ...(scope?._uk_decompose?.excludes ?? []),
  ]);
  const blocked = new Set(held);
  for (const key of held) {
    for (const id of clusters.get(key)?.member_city_ids || []) blocked.add(id);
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
    if (!scope) return partner;
    const { _held, _uk_decompose, ...rest } = scope;
    for (const key of ['cluster_city_ids','registry_keys','cross_border_city_ids']) {
      if (Array.isArray(rest[key])) rest[key] = rest[key].filter(allows);
    }
    return { ...partner, _map_scope: rest };
  }
  return { active: blocked.size > 0, allows, allowsRoute, clientPartner };
}
