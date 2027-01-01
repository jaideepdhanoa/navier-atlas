"""Build indicative hub paths from vector water polygons, independently of the presentation."""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import math
import os
from pathlib import Path
import time

if __package__:
    from . import dubai, refine
else:
    import dubai, refine

import mapbox_vector_tile
from mapbox_vector_tile.Mapbox import vector_tile_pb2
import mercantile
import numpy as np
import requests
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
import shapely as sh
from shapely.geometry import shape
from shapely.ops import nearest_points

HUBS = Path(__file__).resolve().parents[1] / 'employer-hub' / 'hubs'
RELEASE = '20261227_080001_pt'
BASE = 'https://tiles.openfreemap.org/planet/' + RELEASE
CACHE = Path(os.getenv('NAV_WATER_CACHE', '/tmp/nav-water-tiles')) / RELEASE
MAX_SNAP = 250  # metres to a candidate berth on the main connected body of water
DEFAULT_ZOOM = 11


def read_hub(name):
    return json.loads((HUBS / name / 'hub.json').read_text())


def coverage(hub):
    if hub['id']=='dubai':
        return dubai.tiles()
    xs, ys = zip(*[(s['lng'], s['lat']) for s in hub['stops']])
    z = {'abu-dhabi': 12}.get(hub['id'], DEFAULT_ZOOM)
    padding = .045
    tiles = sorted(mercantile.tiles(min(xs)-padding, min(ys)-padding, max(xs)+padding, max(ys)+padding, z))
    if len(tiles) > 40:
        # For very long coastal systems, avoid requesting unused inland / offshore tiles.
        points = {s['key']: (s['lng'], s['lat']) for s in hub['stops']}
        footprint = sh.MultiLineString([[points[s['from']], points[s['to']]]
                                        for line in hub['lines'] for s in line['segments']])
        focus = footprint.buffer(.085)
        tiles = [tile for tile in tiles if focus.intersects(sh.box(*mercantile.bounds(tile)))]
    return tiles


def fetch(tile, offline=False):
    x, y, z = tile
    file = CACHE / f'{z}_{x}_{y}.pbf'
    if file.exists():
        return file.read_bytes()
    if offline:
        raise ValueError(f'Missing cached tile {tile}')
    CACHE.mkdir(exist_ok=True, parents=True)
    for n in range(3):
        try:
            r = requests.get(f'{BASE}/{z}/{x}/{y}.pbf', timeout=20,
                             headers={'User-Agent': 'NavierAtlas/1 (water geometry build)'})
            r.raise_for_status()
            if not r.content:
                raise ValueError(f'Empty tile {tile}')
            part = file.with_suffix(f'.{os.getpid()}.tmp')
            part.write_bytes(r.content)
            part.replace(file)
            return r.content
        except requests.RequestException as error:
            if n == 2 or getattr(error.response, 'status_code', 0) == 429:
                raise
            time.sleep(2 ** n)


def decode(tile, raw, scale):
    # Tile extent coordinates are exact integers. Clip the tile buffer before merging
    # so that a neighbour's lower-detail overscan cannot fill an island or quay.
    data = vector_tile_pb2.tile()
    data.ParseFromString(raw)
    for layer in data.layers:
        if layer.name != 'water':
            continue
        water = vector_tile_pb2.tile()
        water.layers.add().CopyFrom(layer)
        x, y, z = tile
        unit = scale / (layer.extent * 2 ** z)
        left, top = (x / 2 ** z - .5) * scale, (.5 - y / 2 ** z) * scale
        def transform(px, py):
            return (round(left + px * unit, 3), round(top - py * unit, 3))
        features = mapbox_vector_tile.decode(water.SerializeToString(), default_options={
            'transformer': transform, 'y_coord_down': True})['water']['features']
        polys = []
        for f in features:
            prop = f['properties']
            if prop.get('class') in ('pond', 'swimming_pool') or prop.get('intermittent'):
                continue
            g = shape(f['geometry'])
            if g.geom_type in ('Polygon', 'MultiPolygon'):
                polys.append(g if g.is_valid else sh.make_valid(g))
        right, bottom = transform(layer.extent, layer.extent)
        left, top = transform(0, 0)
        return sh.union_all(polys).intersection(sh.box(left, bottom, right, top))
    return sh.Polygon()


class Projection:
    """Use local metres at the hub's middle latitude while matching map tile lines."""
    def __init__(self, hub):
        lat = np.mean([s['lat'] for s in hub['stops']])
        self.scale = math.cos(math.radians(lat)) * 40075016.68557849

    def xy(self, lon, lat):
        y = math.asinh(math.tan(math.radians(lat))) / (2 * math.pi)
        return lon * self.scale / 360, y * self.scale

    def lnglat(self, x, y):
        lat = math.degrees(math.atan(math.sinh(y * 2 * math.pi / self.scale)))
        return [round(360 * x / self.scale, 7), round(lat, 7)]


def get_water(hub, proj, offline=False):
    tiles = coverage(hub)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        raws = list(pool.map(lambda tile: fetch(tile, offline), tiles))
    surfaces = [decode(tile, raw, proj.scale) for tile, raw in zip(tiles, raws)]
    area = sh.union_all(surfaces)
    if hub['id']=='dubai' and not area.is_empty:
        area=dubai.subtract(area,proj)
    if area.is_empty:
        raise ValueError('No water polygon available')
    return area, hashlib.sha256(b''.join(raws)).hexdigest()


# Coordinates from the named ferry_terminal feature in the pinned POI tile.
# Replacement keys include the original pin: a later hub correction wins automatically.
CORRECTIONS = {
    ('bay-area', 'treasure-island', -122.3725, 37.8245): {
        'label': 'Treasure Island Ferry Terminal',
        'point': [-122.37320065498, 37.81615787095],
        'tile': '14/2622/6330', 'feature': 93351721791,
    },
    ('new-york', 'edgewater', -73.9895, 40.8268): {
        'label': 'Edgewater Landing',
        'point': [-73.96967053413, 40.82791214695],
        'tile': '14/4825/6152', 'feature': 12625862051,
    },
    ('new-york', 'port-imperial', -74.0272, 40.7758): {
        'label': 'Port Imperial Ferry Terminal',
        'point': [-74.01066541672, 40.77667020626],
        'tile': '14/4823/6155', 'feature': 2320651642,
    },
    ('new-york', 'paulus', -74.0362, 40.7146): {
        'label': 'Paulus Hook Ferry Terminal',
        'point': [-74.03212308884, 40.71382164494],
        'tile': '14/4822/6159', 'feature': 28924096811,
    },
    ('dubai', 'al-seef', 55.3005, 25.2585): {
        'label': 'Al Seef Marine Transport Station',
        'point': [55.31020760536, 25.26001787676],
        'tile': '14/10709/7003', 'feature': 62896996551,
    },
}


def verify_terminal(fix, offline):
    """Fail if a correction loses its named ferry terminal in the source release."""
    z, x, y = map(int, fix['tile'].split('/'))
    raw = fetch(mercantile.Tile(x, y, z), offline)
    data = vector_tile_pb2.tile()
    data.ParseFromString(raw)
    for layer in data.layers:
        if layer.name != 'poi':
            continue
        pois = vector_tile_pb2.tile()
        pois.layers.add().CopyFrom(layer)
        features = mapbox_vector_tile.decode(pois.SerializeToString(),
            default_options={'y_coord_down': True})['poi']['features']
        for f in features:
            if f['id'] != fix['feature']:
                continue
            props = f['properties']
            if (props.get('class') != 'ferry_terminal' or f['geometry']['type'] != 'Point'
                    or props.get('name:en', props.get('name')) != fix['label']):
                break
            u, v = f['geometry']['coordinates']
            lon = ((x + u/layer.extent) / 2**z - .5) * 360
            lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2*(y + v/layer.extent) / 2**z))))
            if math.dist([lon, lat], fix['point']) < 1e-8:
                return
    raise ValueError('Terminal position could not be verified: ' + fix['label'])


def anchors(hub, projection, offline=False):
    points, corrections = {}, {}
    for s in hub['stops']:
        xy = (s['lng'], s['lat'])
        key = s['key']
        fix = CORRECTIONS.get((hub['id'], key, *xy))
        if fix:
            verify_terminal(fix, offline)
            corrections[key] = fix
            xy = fix['point']
        points[key] = sh.Point(projection.xy(*xy))
    return points, corrections


def side(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def funnel(a, b, edges):
    """Shortest path through the selected sequence of triangle edges.

    Track the leftmost and rightmost visible vertices. Commit a corner once
    the next edge would close that opening. Large open-water triangles then
    require no detours to their centroids or midpoints.
    """
    apex = left = right = a
    li = ri = i = 0
    route = [a]
    gates = [(a, a), *edges, (b, b)]
    while i < len(gates)-1:
        i += 1
        l, r = gates[i]
        if side(apex, right, r) >= 0:
            if right == apex or side(apex, left, r) < 0:
                right, ri = r, i
            else:
                route.append(left)
                apex = right = left
                i = ri = li
                continue
        if side(apex, left, l) <= 0:
            if left == apex or side(apex, right, l) > 0:
                left, li = l, i
            else:
                route.append(right)
                apex = left = right
                i = li = ri
    if route[-1] != b:
        route.append(b)
    return route


class WaterGraph:
    """Constrained triangulation with one edge for each adjacent triangle pair."""
    def __init__(self, water, inset=10):
        self.water = water
        components = sh.get_parts(water.buffer(-inset, quad_segs=2, join_style='bevel'))
        # Some networks contain independent services on separate bodies of water.
        # Keep major waterways separate; never bridge a point contact or missing tile.
        if not len(components):
            raise ValueError('No connected water at this resolution')
        largest = max(components, key=lambda poly: poly.area)
        self.body = sh.MultiPolygon([p for p in components if p.area >= min(500000, largest.area)])
        if self.body.is_empty:
            raise ValueError('No connected water at this resolution')
        sh.prepare(self.body)
        self.visibility = self.body.buffer(.05)
        sh.prepare(self.visibility)
        self.tree = None

    def build(self):
        # Never simplify land before triangulating. Small islands are obstacles too.
        triangles = sh.get_parts(sh.constrained_delaunay_triangles(self.body))
        self.tree = sh.STRtree(triangles)
        vertices = sh.get_coordinates(triangles).reshape(-1, 4, 2)
        centers = vertices[:, :3, :].mean(axis=1)
        free = {}
        self.portals = {}
        rows, cols, weights = [], [], []
        for i, verts in enumerate(vertices.tolist()):
            a = tuple(verts[0])
            for v in verts[1:]:
                b = tuple(v)
                pair = (a, b) if a < b else (b, a)
                j = free.pop(pair, None)
                if j is None:
                    free[pair] = i
                else:
                    mid = ((a[0]+b[0])/2, (a[1]+b[1])/2)
                    self.portals[i, j] = (b, a) if side(a, b, centers[i]) > 0 else (a, b)
                    cost = math.dist(centers[i], mid) + math.dist(centers[j], mid)
                    rows.append(i)
                    cols.append(j)
                    weights.append(cost)
                a = b
        self.graph = csr_matrix((weights, (rows, cols)), shape=(len(vertices), len(vertices)))

    def pin(self, point):
        # Shift only to the retained water bodies. A disconnected stop is held
        # by graph search, and the map never draws a straight line from the pin.
        position = point if self.body.covers(point) else nearest_points(self.body, point)[0]
        return position, point.distance(position)

    def line(self, start, end):
        a, b = start.coords[0], end.coords[0]
        if self.body.covers(sh.LineString([a, b])):
            return [a, b]
        if self.tree is None:
            self.build()
        src = int(self.tree.nearest(start))
        dst = int(self.tree.nearest(end))
        _, prev = dijkstra(self.graph, directed=False, indices=src, return_predecessors=True)
        mid = []
        while dst != src:
            nxt = int(prev[dst])
            if nxt < 0:
                raise ValueError('No connected channel')
            gate = self.portals[max(nxt, dst), min(nxt, dst)]
            mid.append(gate if nxt > dst else gate[::-1])
            dst = nxt
        # Pull the polyline taut while retaining a shoreline setback. Each shortcut
        # is tested as a whole line, never just at sampled points.
        route = funnel(a, b, reversed(mid))
        return simplify_on_water(route, self.visibility)


def simplify_on_water(path, area):
    sh.prepare(area)
    result = [path[0]]
    i = 0
    while i < len(path)-1:
        # Exponential search bounds visibility work on convoluted rivers.
        low, high = i + 1, i + 2
        while high < len(path) and area.covers(sh.LineString([path[i], path[high]])):
            low, high = high, i + 2*(high-i)
        high = min(len(path), high)
        while high > low+1:
            j = (low+high)//2
            if area.covers(sh.LineString([path[i], path[j]])):
                low = j
            else:
                high = j
        result.append(path[low])
        i = low
    if not area.covers(sh.LineString(result)):
        raise ValueError('Shortcut intersects the shoreline')
    return result


def path_hash(path):
    xy = [[round(lon*1e7), round(lat*1e7)] for lon, lat in path]
    return hashlib.sha256(json.dumps(xy, separators=(',', ':')).encode()).hexdigest()


def length_nm(path):
    """Haversine length of the exact display path, independent of service assumptions."""
    total = 0
    for a, b in zip(path, path[1:]):
        x0, y0, x1, y1 = map(math.radians, [*a, *b])
        h = math.sin((y1-y0)/2)**2 + math.cos(y0)*math.cos(y1)*math.sin((x1-x0)/2)**2
        total += 2*6371008.8*math.asin(min(1, math.sqrt(h)))
    return round(total/1852, 2)


def segment(graph, projection, a, b):
    start, d0 = graph.pin(a)
    end, d1 = graph.pin(b)
    snaps = [round(d0, 1), round(d1, 1)]
    def hold(reason):
        return {'status': 'hold', 'path': [], 'snap_m': snaps, 'reason': reason}
    if max(d0, d1) > MAX_SNAP:
        return hold(f'Nearest connected water approach is {max(d0, d1):.0f} m away (limit {MAX_SNAP} m).')
    if start.distance(end) < 20:
        return hold('Distinct water approaches could not be resolved.')
    try:
        xy = graph.line(start, end)
    except ValueError as e:
        return hold(str(e))
    path = [projection.lnglat(*p) for p in xy]
    line = sh.LineString([projection.xy(*p) for p in path])
    # Re-test what the browser receives after simplifying AND rounding.
    if not line.is_simple or not graph.water.contains_properly(line):
        return hold('Final rounded path did not pass the water containment test.')
    note = 'Line contained in mapped water.'
    if max(snaps):
        note += f' Water approach offsets {snaps[0]:g} m and {snaps[1]:g} m.'
    return {'status': 'pass', 'path': path, 'snap_m': snaps, 'reason': note,
            'distance_nm': length_nm(path)}


def build_hub(name, offline=False):
    hub = read_hub(name)
    projection = Projection(hub)
    water, tile_hash = get_water(hub, projection, offline)
    sh.prepare(water)
    points, fixes = anchors(hub, projection, offline)
    graph = WaterGraph(water,dubai.CLEARANCE if name=='dubai' else 10)
    if name=='dubai':
        corridors=dubai.Corridors(graph,projection)
    info = {'source': 'OpenFreeMap/' + RELEASE, 'zoom': coverage(hub)[0].z,
            'tiles_sha256': tile_hash,
            'hub_sha256': hashlib.sha256((HUBS / name / 'hub.json').read_bytes()).hexdigest()}
    out = {}
    for line in hub['lines']:
        for i, s in enumerate(line['segments']):
            key = f"{name}/{line['id']}/{i}"
            a, b = s['from'], s['to']
            if name=='dubai':
                row=corridors.route(segment,a,b,points[a],points[b])
            else:
                row=segment(graph, projection, points[a], points[b])
            used = {k: fixes[k] for k in (a, b) if k in fixes}
            if used:
                row['correction'] = used
                row['reason'] += ' Named terminal position from the map POI layer.'
            out[key] = {**row, **info, 'path_sha256': path_hash(row['path'])}
    refine.apply(name, out)
    if name in ('abu-dhabi', 'ras-al-khaimah'):
        if __package__:
            from . import uae_approaches
        else:
            import uae_approaches
        uae_approaches.apply(hub, out, water, projection, tile_hash)
    if __package__:
        from . import service_recovery, service_structures
    else:
        import service_recovery, service_structures
    service_recovery.apply(hub, out, water, projection, tile_hash)
    service_structures.apply(hub, out, water, projection, tile_hash)
    for key, row in out.items():
        print(key, row['status'], len(row['path']), row['reason'], flush=True)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    known = sorted(p.parent.name for p in HUBS.glob('*/hub.json'))
    parser.add_argument('--hubs', nargs='+', choices=known, default=known)
    parser.add_argument('--out', type=Path, default=Path(__file__).with_name('water.json'))
    parser.add_argument('--offline', action='store_true', help='Use the local tile cache only')
    parser.add_argument('--check', action='store_true', help='Rebuild and compare without changing output')
    args = parser.parse_args()
    out = {}
    for name in args.hubs:
        out.update(build_hub(name, args.offline))
    if args.check:
        expected = json.loads(args.out.read_text())
        expected = {k: v for k, v in expected.items() if k.split('/')[0] in args.hubs}
        if out != expected:
            raise SystemExit('Checked geometry differs from the rebuilt paths')
        return
    # Preserve all other hubs on a targeted refresh, and never replace the prior
    # file until all requested tiles, stops and segments have been processed.
    if args.out.exists() and set(args.hubs) != set(known):
        old = json.loads(args.out.read_text())
        out.update({k: v for k, v in old.items() if k.split('/')[0] not in args.hubs})
    temp = args.out.with_suffix('.json.tmp')
    temp.write_text(json.dumps(out, separators=(',', ':'), sort_keys=True) + '\n')
    temp.replace(args.out)


if __name__ == '__main__':
    main()
