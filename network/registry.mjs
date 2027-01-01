// Geography is independent of editorial coverage. IDs, position and a short
// public label are the only data copied from a source feature to this index.
const REGION_NAMES = {
  SEA: 'Southeast Asia', 'Latin-America': 'Latin America', 'LatAm-Caribbean': 'Latin America',
  'LatAm-Pacific': 'Latin America', 'Europe-Med': 'Europe', 'Europe-Baltic': 'Europe',
  'Europe-Atlantic': 'Europe', 'Europe-Mediterranean': 'Europe', Asia: 'East Asia',
  Caucasus: 'Caspian', 'Central Asia': 'Caspian', 'Middle East': 'MENA',
  'Middle East & Africa': 'MENA', GCC: 'MENA',
};

// Duplicate cities in Solent, the Rhine and Wörthersee have matching locations
// and different route stamps. Keep both IDs routable without conflating towns
// that merely share a name or a dock.
const LEGACY = {
  'portsmouth-united-kingdom': 'portsmouth-uk', 'southampton-united-kingdom': 'southampton-uk',
  'bristol-united-kingdom': 'bristol-uk', 'isle-of-wight-united-kingdom': 'isle-of-wight-solent-uk',
  'berlin-waterways-germany': 'berlin-germany', 'basel-rhine-switzerland': 'basel-switzerland',
  'cologne-rhine-germany': 'cologne-germany', 'dusseldorf-rhine-germany': 'dusseldorf-germany',
  'velden-at': 'velden-austria', 'khasab-musandam-oman': 'khasab-oman',
  'baku-caspian-azerbaijan': 'baku-azerbaijan', 'aktau-caspian-kazakhstan': 'aktau-kazakhstan',
  'kolkata-wbtc': 'kolkata-india', 'seoul-hangang-bus': 'seoul-incheon-korea',
  'porto-douro-portugal': 'porto-portugal', porto: 'porto-portugal', algarve: 'algarve-portugal',
  'lisbon-tagus': 'lisbon-tagus-portugal', 'al-wakrah': 'al-wakrah-qatar',
  'callao-lima-peru': 'lima-peru', abidjan: 'abidjan-cote-divoire', casablanca: 'casablanca-morocco',
  tangier: 'tangier-morocco', 'al-hoceima': 'al-hoceima-morocco',
};

// Named port groups in the boarding-point data with incomplete CLUSTERS rows.
// Only instantiate a group when a referenced, publicly visible point exists.
const PORT_GROUPS = {
  'accra-tema-ghana': ['ghana', 'Ghana', 'Africa', 'Accra–Tema'],
  'luanda-angola': ['angola', 'Angola', 'Africa', 'Luanda'],
  'lobito-benguela-angola': ['angola', 'Angola', 'Africa', 'Lobito–Benguela'],
  'douala-cameroon': ['cameroon', 'Cameroon', 'Africa', 'Douala'],
  'walvis-bay-namibia': ['namibia', 'Namibia', 'Africa', 'Walvis Bay'],
  'pointe-noire-congo': ['congo-brazzaville', 'Republic of the Congo', 'Africa', 'Pointe-Noire'],
  'la-guaira-venezuela': ['venezuela', 'Venezuela', 'Latin America', 'La Guaira'],
  'maracaibo-venezuela': ['venezuela', 'Venezuela', 'Latin America', 'Maracaibo'],
  'victoria-canada': ['salish-sea', null, null, 'Victoria'],
  'nanaimo-canada': ['salish-sea', null, null, 'Nanaimo'],
  'sunshine-coast-canada': ['salish-sea', null, null, 'Sunshine Coast'],
  'muharraq-bahrain': ['bahrain', null, null, 'Muharraq'],
  'al-khor-qatar': ['qatar', null, null, 'Al Khor'],
  'san-pedro-cote-divoire': ['cote-divoire', null, null, 'San-Pédro'],
  'sohar-oman': ['oman', null, null, 'Sohar'],
  'flam-norway': ['norway', null, null, 'Flåm'],
  'balestrand-norway': ['norway', null, null, 'Balestrand'],
  'gudvangen-norway': ['norway', null, null, 'Gudvangen'],
  'lysebotn-norway': ['norway', null, null, 'Lysebotn'],
  'hellesylt-norway': ['norway', null, null, 'Hellesylt'],
};
const PORT_NAMES = {
  'bar-harbor-mdi-maine-usa': 'Bar Harbor', 'gulf-islands-canada': 'Gulf Islands',
  'halifax-atlantic-canada': 'Halifax', 'nosy-be-madagascar': 'Nosy Be',
  'san-juan-islands-usa': 'San Juan Islands', 'gwadar-pakistan': 'Gwadar', 'haifa-israel': 'Haifa',
  'the-red-sea-archipelago-ksa': 'Red Sea Archipelago', calmac: 'Hebrides & Western Scotland',
};

const key = value => String(value ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
  .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/[ʻ'’.]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const slug = name => key(name).replaceAll(' ', '-');
const byName = (a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en');
const validId = id => typeof id === 'string' && /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(id)
  && !Object.hasOwn(Object.prototype, id);
const validPoint = pt => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])
  && Math.abs(pt[0]) <= 180 && Math.abs(pt[1]) <= 90 && (pt[0] !== 0 || pt[1] !== 0);
const visible = p => p && !p._quarantine && !p.render_hidden && !p.exec_only
  && p.relevance !== 'hide' && p.enabled !== false && !p.internal && !p.deck_only
  && !/pitch[-_ ]?trap/i.test([p.id, p.name, p._handoff_bp_id].join(' '));
function label(...choices) {
  return choices.find(s => typeof s === 'string' && s.trim() && s.length <= 100
    && !/[<>\x00-\x1f]|https?:|www\.|\S@\S|\b(internal|confidential|pitch[-_ ]?trap)\b/i.test(s))?.trim();
}
function stopName(p) {
  if (!visible(p) || !validId(p.id) || p.coords_resolved === false
    || /^(restricted|planned|candidate|aspirational|proposed|closed)$/i.test(p.status)
    || /^(shipyard_partner|sandbox_water|resort_origin|study_station)$/.test(p.bp_type)) return;
  const name = label(p.name, p.shortName);
  if (!name || /\b(offices?|headquarters|marketing|sales gallery|beauty|salon|mall|restaurants?|restaurante|bistro|cafe|apartments?|bedrooms?|motel|studio|suites?|workspace|wifi|review center|car rental|summary|pipeline|absence|handoff|pointer|seasonal.complementarity|mou|quanta|planned|placeholder)\b/i.test(key(name))) return;
  return name;
}

// The offline shoreline pass uses the same exclusions as place search.
export function excludedNodeIds(features) {
  const blocked = [];
  for (const [type, list] of Object.entries(features)) {
    for (const f of list) {
      const p = f.properties;
      if (!(type === 'poi' ? stopName(p) : visible(p)) || !validPoint(f.geometry?.coordinates)) {
        if (p?.id) blocked.push(p.id);
      }
    }
  }
  return blocked;
}

export function makeRegistry(features, clusters, briefs = {}, routeFeatures = []) {
  const groups = new Map(), members = new Map(), cities = new Map(), stops = new Map();
  const rows = (clusters.clusters ?? clusters).filter(c => validId(c.cluster_id) && !c._deprecated);
  const parentGroups = new Map(rows.map(c => [c.cluster_id, c.parent_cluster_id]));
  function root(id, links) {
    const seen = new Set();
    while (links.get(id)) {
      if (seen.has(id)) throw new Error('Circular place hierarchy: ' + id);
      seen.add(id);
      id = links.get(id);
    }
    return id;
  }
  function group(id, name, region) {
    if (!groups.has(id) && validId(id) && label(name) && label(region)) {
      groups.set(id, { id, name: label(name), region: REGION_NAMES[region] ?? region, cityIds: [] });
    }
    return groups.get(id);
  }
  for (const c of rows) {
    if (c.parent_cluster_id || c.nav_hidden) continue;
    group(c.cluster_id, label(c.cluster_label, c.display, c.label), c.region);
  }
  // A direct membership outranks an inherited one. A town in a cross-border
  // lake group also belongs to its home country, which owns its navigation.
  for (const c of rows.slice().sort((a, b) => Number(!!a.parent_cluster_id) - Number(!!b.parent_cluster_id))) {
    const id = root(c.cluster_id, parentGroups);
    if (!groups.has(id)) continue;
    for (const member of c.member_city_ids ?? []) {
      if (!members.has(member)) members.set(member, new Set());
      const set = members.get(member);
      if (!c.parent_cluster_id || !set.size) set.add(id);
    }
  }
  const links = new Map(), seenCities = new Map();
  for (const f of [...(features.city ?? []), ...(features.priority_city ?? [])]) {
    const p = f.properties;
    if (!visible(p) || !validId(p.id) || !validPoint(f.geometry?.coordinates)) continue;
    seenCities.set(p.id, f);
  }
  for (const [id, f] of seenCities) {
    const parent = f.properties.parent_city_id || id.split('__')[0];
    if (parent !== id && seenCities.has(parent)) links.set(id, parent);
  }
  for (const [oldId, id] of Object.entries(LEGACY)) if (seenCities.has(id)) links.set(oldId, id);
  const resolve = id => root(id?.split('__')[0], links);
  function addCity(id, name, position, source, p = {}) {
    if (!validId(id) || cities.has(id) || !name || !validPoint(position)) return;
    const [extra, groupName, region] = PORT_GROUPS[id] ?? [];
    const options = [...(members.get(id) ?? [])];
    const home = options.find(x => key(groups.get(x).name) === key(p.country));
    const clusterId = home ?? options[0] ?? extra ?? root(p.cluster_id, parentGroups);
    const g = group(clusterId, groupName ?? label(p.country), region ?? label(p.region));
    if (!g) return;
    const [lng, lat] = position;
    const city = { id, name, clusterId, region: g.region, lng, lat };
    if (source) city.anchorSource = source;
    cities.set(id, city);
    g.cityIds.push(id);
  }
  for (const [id, f] of seenCities) {
    if (resolve(id) !== id) continue;
    const p = f.properties;
    addCity(id, label(p.shortName, p.name, briefs[id]?.display, p.fullName), f.geometry.coordinates, null, p);
  }

  // A derived anchor is only a camera target. It does not certify a stop or
  // create any connection. Never infer a city from an unlabelled coordinate.
  function recover(id, position, source) {
    if (!members.has(id) && !Object.hasOwn(PORT_GROUPS, id)) return;
    addCity(id, label(PORT_NAMES[id], PORT_GROUPS[id]?.[3], briefs[id]?.display), position, source);
  }
  for (const f of features.poi ?? []) {
    const p = f.properties, name = stopName(p), pt = f.geometry?.coordinates;
    if (!name || !validPoint(pt)) continue;
    const cityId = resolve(p.parent_city_id || p.city_id);
    if (!cities.has(cityId)) recover(cityId, pt, 'stop');
    if (cities.has(cityId)) stops.set(p.id, { id: p.id, name, cityId, lng: pt[0], lat: pt[1] });
  }
  for (const f of routeFeatures.features ?? routeFeatures) {
    const p = f.properties, geom = f.geometry;
    if (!visible(p) || geom?.type !== 'LineString' || !geom.coordinates?.length) continue;
    for (const side of ['from', 'to']) {
      const city = resolve(p[side + '_city_id']);
      if (!cities.has(city) && p[side]?.startsWith(city + '__')) {
        recover(city, geom.coordinates.at(side === 'from' ? 0 : -1), 'endpoint');
      }
    }
  }
  for (const f of features.locale ?? []) {
    const p = f.properties;
    if (visible(p) && validId(p.id)) links.set(p.id, p.parent_city_id || p.id.split('__')[0]);
  }
  const aliases = Object.fromEntries([...links.keys()].map(id => [id, root(id, links)])
    .filter(([id, target]) => id !== target && cities.has(target)));
  const cityByNode = { ...aliases };
  for (const id of cities.keys()) cityByNode[id] = id;
  for (const stop of stops.values()) cityByNode[stop.id] = stop.cityId;
  const markets = [...groups.values()].filter(g => g.cityIds.length).sort(byName);
  const regions = new Map();
  for (const g of markets) {
    g.cityIds.sort((a, b) => byName(cities.get(a), cities.get(b)));
    const id = slug(g.region);
    if (!regions.has(id)) regions.set(id, { id, name: g.region, clusterIds: [] });
    regions.get(id).clusterIds.push(g.id);
  }
  return { cities: [...cities.values()].sort(byName), clusters: markets, regions: [...regions.values()].sort(byName),
    stops: [...stops.values()].sort(byName), cityByNode, aliases };
}

const TERMS = {
  uae: ['UAE', 'Emirates'], 'dubai-uae': ['DXB', 'دبي'], 'abu-dhabi-uae': ['AUH', 'أبوظبي'],
  'ras-al-khaimah-uae': ['RAK'], 'new-york-harbor-usa': ['New York', 'NYC'],
  'san-francisco-bay-area-usa': ['SF', 'San Francisco', 'Bay Area'], 'saudi-arabia': ['KSA'],
  mena: ['Middle East', 'Middle East and North Africa'], 'southeast-asia': ['SEA'],
  'hong-kong': ['HK'], singapore: ['SG'], 'doha-qatar': ['الدوحة'], 'jeddah-ksa': ['جدة'],
};
const indices = new WeakMap();
function buildIndex(registry) {
  const index = [], markets = new Map(registry.clusters.map(g => [g.id, g]));
  const cities = new Map(registry.cities.map(c => [c.id, c]));
  const aliases = new Map();
  for (const [id, target] of Object.entries(registry.aliases ?? {})) {
    if (!aliases.has(target)) aliases.set(target, []);
    aliases.get(target).push(id);
  }
  function add(place, type, context = '') {
    const name = key(place.name);
    const synonyms = type === 'stop' ? [] : [place.id, ...(TERMS[place.id] ?? []),
      ...(type === 'city' ? aliases.get(place.id) ?? [] : [])].map(key);
    index.push({ place, type, name, synonyms, context: key(context) });
  }
  for (const r of registry.regions ?? []) add(r, 'region');
  for (const g of markets.values()) add(g, 'cluster', g.region);
  for (const c of cities.values()) add(c, 'city', [markets.get(c.clusterId)?.name, c.clusterId, c.region].join(' '));
  for (const s of registry.stops ?? []) add(s, 'stop', cities.get(s.cityId)?.name);
  return index;
}

/** Rank before limiting so an exact city name always beats matching pier names. */
export function searchPlaces(registry, query, limit = 12) {
  const q = key(query);
  if (!q || limit <= 0) return [];
  const cached = indices.get(registry);
  if (!cached || cached.stops !== registry.stops || cached.count !== registry.stops?.length) {
    indices.set(registry, { stops: registry.stops, count: registry.stops?.length, rows: buildIndex(registry) });
  }
  const hits = [], words = q.split(' ');
  for (const { place, type, name, synonyms, context } of indices.get(registry).rows) {
    if (type === 'stop' && words.length === 1 && !name.includes(q)) continue;
    const rank = name === q ? 0 : synonyms.includes(q) ? 1 : name.startsWith(q) ? 2
      : name.includes(q) ? 3 : synonyms.some(a => a.includes(q)) ? 4
      : words.every(w => name.includes(w) || context.includes(w) || synonyms.some(a => a.includes(w))) ? 5 : -1;
    if (rank < 0 || (type === 'stop' && rank === 5 && !words.some(w => name.includes(w)))) continue;
    const priority = { city: 0, cluster: 1, region: 2, stop: 3 }[type];
    hits.push({ rank: rank * 4 + priority, place, type });
  }
  return hits.sort((a, b) => a.rank - b.rank || byName(a.place, b.place))
    .slice(0, limit).map(({ place, type }) => ({ ...place, type }));
}
