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

// These Dubai boarding points were assigned to another emirate. Match the
// reviewed position and source city as well as the ID so a future move or
// upstream correction automatically retires the override.
const DUBAI_DOCKS = new Map([
  ['bp-16c51d47bf', ['ras-al-khaimah-uae', 55.33237, 25.245706]],
  ['bp-51b88d9d1b', ['ras-al-khaimah-uae', 55.295195, 25.264891]],
  ['bp-57c8f6289a', ['ras-al-khaimah-uae', 55.311584, 25.262519]],
  ['bp-6cd42c3347', ['ras-al-khaimah-uae', 55.311085, 25.258253]],
  ['bp-7f6041734a', ['ras-al-khaimah-uae', 55.286587, 25.276522]],
  ['bp-9d1a155de0', ['ras-al-khaimah-uae', 55.287437, 25.187832]],
  ['bp-a8ca9aa242', ['ras-al-khaimah-uae', 55.290621, 25.290138]],
  ['bp-c2df19f089', ['ras-al-khaimah-uae', 55.340975, 25.216224]],
  ['bp-cce0a072c3', ['ras-al-khaimah-uae', 55.291035, 25.265419]],
  ['bp-f419adfd15', ['ras-al-khaimah-uae', 55.270827, 25.182616]],
  ['bp-f99d518921', ['ras-al-khaimah-uae', 55.303425, 25.267191]],
  ['bp-03e91b92ac', ['sharjah-uae', 55.293095, 25.264649]],
  ['bp-3c3b273a9d', ['sharjah-uae', 55.188671, 25.145805]],
  ['bp-42a15eb6e1', ['sharjah-uae', 55.260143, 25.183423]],
  ['bp-4597769809', ['sharjah-uae', 55.275742, 25.258772]],
  ['bp-49a2c36d6f', ['sharjah-uae', 55.139785, 25.077878]],
  ['bp-61326c42fd', ['sharjah-uae', 55.279942, 25.271932]],
  ['bp-71e78b78d1', ['sharjah-uae', 55.148746, 25.09291]],
  ['bp-9a0bd3985d', ['sharjah-uae', 55.178987, 25.101285]],
  ['bp-bc4a291057', ['sharjah-uae', 55.279937, 25.259187]],
  ['bp-e347305e22', ['sharjah-uae', 55.343197, 25.205333]],
  ['bp-ef7241fc40', ['sharjah-uae', 55.306071, 25.248976]],
]);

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
    const source = p.parent_city_id || p.city_id;
    const dock = DUBAI_DOCKS.get(p.id);
    const cityId = dock && source === dock[0] && pt[0] === dock[1] && pt[1] === dock[2] && cities.has('dubai-uae')
      ? 'dubai-uae' : resolve(source);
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

// Group the exact plotted approaches. Similar names or nearby coordinates
// alone cannot establish that two routes share one boarding point.
export function candidatePorts(routes) {
  const ports=new Map();
  for(const route of routes) {
    if(!route.path)continue;
    for(const [end,index] of [['from',0],['to',-1]]) {
      const xy=route.path.at(index), title=route[end];
      const id=xy.join(',');
      const port=ports.get(id) || {id,xy,title,routes:new Set()};
      port.routes.add(route.id);
      ports.set(id,port);
    }
  }
  return ports;
}
