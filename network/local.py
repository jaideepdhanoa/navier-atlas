"""Screen selected short city links against pinned, locally cached water polygons.

Uses water.py's dependencies, Node.js and pyproj. Run with --offline for a
cache-only build. This pass models physical paths between existing names only.
It cannot confer service availability, a fare, a transfer or terminal access.
"""
import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
import unicodedata

import mercantile
import shapely as sh

import audit
import recover
import water

OUT = Path(__file__).with_name('local.json')
FEATURES = audit.ROUTES.with_name('FEATURES_BY_TYPE.json')
HIGH = ('bangkok-thailand', 'brisbane-australia', 'sydney-australia', 'abu-dhabi-uae',
        'dubai-uae', 'london-thames-uk', 'hamburg-germany', 'kochi-india', 'venice-italy')
STANDARD = ('new-york-harbor-usa', 'san-francisco-bay-area-usa', 'istanbul-turkey',
            'jeddah-ksa', 'boston-new-england-usa', 'seattle-puget-sound-usa',
            'manama-bahrain', 'dammam-khobar-ksa', 'ras-al-khaimah-uae')
KINDS = {'core_live_station', 'ferry_terminal', 'ferry-terminal', 'public_pier',
         'hotel_jetty', 'marina', 'cruise_terminal', 'jetty', 'pier', 'dock', 'water_taxi_stop'}
MAX_DOWNLOADS = 50
MAX_SHIFT = 100
MAX_ANCHOR_GAP = 200
MIN_SEPARATION = 100


def normalize(text):
    # Some stamps omit a parenthetical descriptor. The base name must agree.
    name = unicodedata.normalize('NFKC', (text or '').split('(')[0]).casefold()
    return ' '.join(re.findall(r'\w+', name))


def eligible(f, nodes, hidden):
    p = f['properties']
    if (audit.withheld(p) or p.get('exec_only') or p.get('internal') or p.get('enabled') is False
            or p['from'] == p['to'] or p['from'] in hidden or p['to'] in hidden):
        return None
    city = p.get('from_city_id')
    if city not in HIGH + STANDARD or p.get('to_city_id') != city:
        return None
    path = f['geometry']['coordinates']
    points = []
    labels = []
    for side, end in [('from', path[0]), ('to', path[-1])]:
        stop = nodes.get(p[side])
        if not stop:
            return None
        props = stop['properties']
        parent = (props.get('parent_city_id') or props.get('city_id') or '').split('__')[0]
        name = props.get('name') or ''
        if (parent != city or props.get('bp_type') not in KINDS
                or props.get('status') not in ('operational', 'open', 'active')
                or re.search(r'\b(future|proposed|extension|planned|restricted)\b', name, re.I)
                or not normalize(name) or normalize(name) != normalize(p.get(side + '_label'))):
            return None
        xy = stop['geometry']['coordinates']
        if recover.GEOD.inv(*xy, *end)[2] > MAX_ANCHOR_GAP:
            return None
        points.append(xy)
        labels.append(normalize(name))
    if labels[0] == labels[1] or recover.GEOD.inv(*points[0], *points[1])[2] < MIN_SEPARATION:
        return None
    line = sh.LineString(path)
    left, bottom, right, top = line.bounds
    if right-left > 1 or top-bottom > 1:
        return None
    return city, (p['id'], line, *points, labels)


def select():
    raw = audit.ROUTES.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    coast = json.loads(audit.OUT.read_text())
    trims = json.loads(recover.OUT.read_text())
    if digest != coast['sha256'] or digest != trims['sha256']:
        raise ValueError('Rebuild coast.json and recovered.json before modelling local routes')
    rows = json.loads(raw)
    if isinstance(rows, dict):
        rows = rows['features']
    nodes = {f['properties']['id']: f for f in json.loads(FEATURES.read_text())['poi']}
    hidden = recover.hidden_nodes()
    groups = defaultdict(list)
    for row, flag in zip(rows, coast['flags'], strict=True):
        if flag != 'L' or row['properties']['id'] in trims['trimmed']:
            continue
        pair = eligible(row, nodes, hidden)
        if pair:
            city, record = pair
            groups[city].append(record)
    return digest, groups


def tiles_for(city, links):
    z = 12 if city in HIGH else 11
    tiles = set()
    for _, line, *_ in links:
        area = line.buffer(.015)
        tiles.update(tile for tile in mercantile.tiles(*area.bounds, z)
                     if area.intersects(sh.box(*mercantile.bounds(tile))))
    return sorted(tiles)


def cached(tile):
    return (water.CACHE/f'{tile.z}_{tile.x}_{tile.y}.pbf').exists()


def prepare_tiles(coverage, offline):
    """Check the budget up front. Never retry a denial or load partial coverage."""
    missing = sorted({t for group in coverage.values() for t in group if not cached(t)})
    print('New tiles required:', len(missing), flush=True)
    if not missing:
        return
    if offline:
        raise ValueError('Missing source tile in offline mode')
    if len(missing) > MAX_DOWNLOADS:
        raise ValueError('Over budget. Populate the regular hub cache with water.py first.')
    water.CACHE.mkdir(exist_ok=True, parents=True)
    # Sequential requests avoid throttling the shared source. A denied request
    # terminates the run without further calls or changes to the approved file.
    with water.requests.Session() as session:
        for tile in missing:
            x, y, z = tile
            response = session.get(f'{water.BASE}/{z}/{x}/{y}.pbf', timeout=20,
                                   headers={'User-Agent': 'NavierAtlas/1 (water geometry build)'})
            response.raise_for_status()
            if not response.content:
                raise ValueError('Empty source tile')
            water.decode(tile, response.content, 40075016.68557849)
            file = water.CACHE/f'{z}_{x}_{y}.pbf'
            temp = file.with_suffix('.pbf.partial')
            temp.write_bytes(response.content)
            temp.replace(file)


def station_key(name):
    # Match exact places, allowing only generic suffixes on ferry signs.
    return re.sub(r'(?: ferry)? (?:pier|wharf)$', '', normalize(name))


def named_ferries(tile, raw):
    """Read the ferry POIs only, excluding overscan from neighbouring tiles."""
    data = water.vector_tile_pb2.tile()
    data.ParseFromString(raw)
    for layer in data.layers:
        if layer.name != 'poi' or 'class' not in layer.keys:
            continue
        class_tag = list(layer.keys).index('class')
        for feature in layer.features:
            if feature.type != 1 or len(feature.geometry) != 3:
                continue
            tags = dict(zip(feature.tags[::2], feature.tags[1::2]))
            if class_tag not in tags or layer.values[tags[class_tag]].string_value != 'ferry_terminal':
                continue
            props = {layer.keys[k]: layer.values[v].string_value for k, v in tags.items()}
            name = props.get('name:en') or props.get('name')
            # MoveTo(1), signed tile coordinates encoded as zigzag deltas.
            cmd, x, y = feature.geometry
            x, y = (x >> 1) ^ -(x & 1), (y >> 1) ^ -(y & 1)
            if cmd != 9 or not name or not (0 <= x < layer.extent and 0 <= y < layer.extent):
                continue
            lon = ((tile.x+x/layer.extent) / 2**tile.z - .5) * 360
            lat = math.degrees(math.atan(math.sinh(math.pi * (1-2*(tile.y+y/layer.extent)/2**tile.z))))
            yield name, {'point': [lon, lat], 'feature': feature.id, 'tile': f'{tile.z}/{tile.x}/{tile.y}'}


def match_ferry(name, point, ferries):
    # Exact, unique feature only. A different terminal across the same
    # river is not a substitute for an unresolved name.
    matches = {}
    for text, record in ferries:
        if not ({name, station_key(name)} & {normalize(text), station_key(text)}):
            continue
        dist = recover.GEOD.inv(*point, *record['point'])[2]
        if dist <= 750:
            matches[record['feature']] = {**record, 'adjustment_m': round(dist, 1)}
    if len(matches) == 1:
        fix = next(iter(matches.values()))
        if fix['adjustment_m'] > 60:
            return fix
    return None


def tile_area(links, tiles):
    """One shared polygon, independent of route count. Tile gaps remain holes."""
    proj = water.Projection({'stops': [{'lat': pt[1]} for _, _, a, b, _ in links for pt in (a, b)]})
    checksum = hashlib.sha256()
    polygons, bounds, ferries = [], [], []
    for tile in tiles:
        raw = water.fetch(tile, offline=True)
        checksum.update(f'{tile.z}/{tile.x}/{tile.y}:{len(raw)}:'.encode())
        checksum.update(raw)
        polygons.append(water.decode(tile, raw, proj.scale))
        if tile.z >= 12:
            ferries.extend(named_ferries(tile, raw))
        w, s, e, n = mercantile.bounds(tile)
        bounds.append(sh.box(*proj.xy(w, s), *proj.xy(e, n)))
    area = sh.union_all(polygons)
    if area.is_empty or not area.is_valid:
        raise ValueError('Missing or invalid water geometry')
    sh.prepare(area)
    boundary = sh.union_all(bounds).buffer(-30)
    sh.prepare(boundary)
    return proj, area, boundary, checksum.hexdigest(), ferries


def same_approach(origin, snapped, area):
    """An approach may enter water once. Never hop across a bank or island."""
    if origin.distance(snapped) > MAX_SHIFT:
        return False
    if origin.distance(snapped) < .02:
        return area.covers(snapped)
    leg = sh.LineString([origin, snapped])
    if area.covers(origin):
        return area.covers(leg)
    wet = area.intersection(leg)
    return wet.geom_type == 'LineString' and wet.covers(snapped)


def consistent(path, original, start, end, area, boundary):
    if len(path) < 2:
        return False
    line = sh.LineString(path)
    if (not line.is_simple or line.length < MIN_SEPARATION or not boundary.contains_properly(line)
            or not area.contains_properly(line)):
        return False
    a, b = sh.Point(path[0]), sh.Point(path[-1])
    if not same_approach(start, a, area) or not same_approach(end, b, area):
        return False
    # A different coast, an implausible shortcut, or a route that detours
    # around the edge of a clipped tile needs individual review.
    return (a.distance(b) >= MIN_SEPARATION
            and .65 * original.length <= line.length <= 1.5 * original.length
            and original.hausdorff_distance(line) <= min(2500, max(300, .2 * original.length)))


def build_city(city, links, tiles):
    projection, area, boundary, digest, ferries = tile_area(links, tiles)
    graph = water.WaterGraph(area)
    out = {}
    for rid, old, a, b, labels in links:
        fixes = {}
        for i, point in enumerate((a, b)):
            fix = match_ferry(labels[i], point, ferries)
            if fix:
                fixes[str(i)] = fix
        a = fixes.get('0', {}).get('point', a)
        b = fixes.get('1', {}).get('point', b)
        start, end = sh.Point(projection.xy(*a)), sh.Point(projection.xy(*b))
        route = water.segment(graph, projection, start, end)
        if route['status'] != 'pass':
            continue
        path = route['path']
        original = sh.LineString([projection.xy(*pt) for pt in [a, *old.coords[1:-1], b]])
        if not consistent([projection.xy(*pt) for pt in path], original, start, end, area, boundary):
            continue
        out[rid] = dict(path=path, source='OpenFreeMap/' + water.RELEASE, city=city,
                        tiles_sha256=digest, zoom=tiles[0].z, path_sha256=water.path_hash(path),
                        snap_m=route['snap_m'], distance_nm=water.length_nm(path))
        if fixes:
            out[rid]['correction'] = fixes
    return out


def build(offline):
    digest, groups = select()
    coverage = {city: tiles_for(city, links) for city, links in groups.items()}
    prepare_tiles(coverage, offline)
    out = {}
    for city, links in sorted(groups.items()):
        local = build_city(city, links, coverage[city])
        print(city, len(local), 'of', len(links), flush=True)
        out.update(local)
    print('Accepted', len(out), 'of', sum(map(len, groups.values())), flush=True)
    return dict(sha256=digest, features_sha256=hashlib.sha256(FEATURES.read_bytes()).hexdigest(), links=out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = build(args.offline)
    if args.check:
        if result != json.loads(OUT.read_text()):
            raise SystemExit('Rebuild and inspect local route changes')
    else:
        temp = OUT.with_suffix('.json.partial')
        temp.write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n')
        temp.replace(OUT)
