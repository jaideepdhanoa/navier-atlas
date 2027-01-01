"""Recover held Dubai proposals at two mapped pier vertices. No schedule or berth is inferred.

Rebuild: python network/dubai_recovery.py --offline
Replay:  python network/dubai_recovery.py --offline --check [--land land_polygons.shp]

The two Overpass queries and timestamps are in dubai_recovery.osm.json.
The bridge layer preserves all qualifying way geometries in the study box,
including the Creek and Canal outside the existing Palm review. Keep the
three specified terminal features only when refreshing the POI query.
"""
import argparse
import hashlib
import json
from pathlib import Path

import shapely as sh
from shapely.ops import substring

if __package__:
    from . import coastal, dubai, water
else:
    import coastal
    import dubai
    import water

ROOT = Path(__file__).resolve().parent
BASE = ROOT / 'dubai-links.json'
EVIDENCE = ROOT / 'dubai_recovery.osm.json'
OUT = ROOT / 'dubai_recovery.json'
EVIDENCE_HASH = '4ecb9fbc4480fdb3b1533d07827ecbbf3818364bfb0af4e4ca79e10e55d77b31'
BRIDGE_BOUNDS = (55.095, 25.070, 55.355, 25.294)
GHUBAIBA = 'bp-01beccf900'
COTE = 'bp-2e74b28e12'
PIERS = {GHUBAIBA: 933825881, COTE: 1581149917}
MAX_OFFSET = 100


def bridge_ways(projection):
    if coastal.digest(EVIDENCE) != EVIDENCE_HASH:
        raise ValueError('Review the changed terminal and bridge snapshot')
    data = json.loads(EVIDENCE.read_bytes())
    obstacles = {}
    for key, filled, points in data['bridges']['ways']:
        xy = [projection.xy(*v) for v in points]
        obstacles[key] = dubai.raw.structure(xy, 'bridge', filled)
    return data, obstacles


def split_floating(projection, line, shape, area=None):
    """Keep two independent paths with 125 m of approach removed beyond each bridge edge."""
    positions = [line.project(sh.Point(p)) for p in sh.get_coordinates(line.intersection(shape))]
    first, last = min(positions), max(positions)
    if first <= 125 or last + 125 >= line.length or last - first > 150:
        raise ValueError('Floating bridge no longer forms a single internal crossing')
    pin = projection.lnglat(*line.interpolate((first + last) / 2).coords[0])
    pieces = [substring(line, 0, first - 125), substring(line, last + 125, line.length)]
    parts = [[projection.lnglat(*p) for p in piece.coords] for piece in pieces]
    # Reconstruct the exact rounded map geometry using the local Web Mercator scale.
    rebuilt = [sh.LineString([projection.xy(*p) for p in part]) for part in parts]
    if rebuilt[0].distance(rebuilt[1]) < 200:
        raise ValueError('Floating bridge display pieces must remain separate')
    for piece, rounded in zip(pieces, rebuilt, strict=True):
        if (not rounded.is_simple or rounded.hausdorff_distance(piece) > .01
                or rounded.distance(shape) < 100):
            raise ValueError('Unsafe floating bridge display cut')
        if area is not None:
            dubai.check_path(projection, rounded, area, dubai.raw.palm_bridges(projection), offshore=True)
    return dict(parts=parts, parts_sha256=[water.path_hash(part) for part in parts], pin=pin)


def bridge_inventory(projection, links, area=None):
    """Inspect all accepted paths. Ways include carriageways and sidewalks, not unique spans."""
    labels = {'dubai/CRK-1/1': 'Dubai Creek and Floating Bridge',
              'dubai/MAR-1/1': 'Dubai Water Canal',
              'dubai/XFR-1/0': 'Business Bay and Floating Bridge',
              'dubai/XFR-1/1': 'Infinity Bridge and Creek entrance',
              'rn-faac84ea1206': 'Jumeirah Bay Island'}
    data, ways = bridge_ways(projection)
    floating = set(data['bridges']['floating'])
    floating_shape = sh.union_all([ways[n] for n in sorted(floating)])
    building = set(data['bridges']['under_construction'])
    extent = dubai.polygon(projection, BRIDGE_BOUNDS)
    west = dubai.polygon(projection, (55.11345, 25.101, 55.1146, 25.1028))
    services = {k: v for k, v in json.loads((ROOT / 'water.json').read_bytes()).items()
                if k.startswith('dubai/')}
    reviews, palm = {}, {}
    for key, row in (services | links).items():
        if not row.get('path'):
            continue
        line = sh.LineString([projection.xy(*v) for v in row['path']])
        if not extent.contains_properly(line) or water.path_hash(row['path']) != row['path_sha256']:
            raise ValueError('Unchecked regional bridge geometry: ' + key)
        sh.prepare(line)
        hits = {n: line.intersection(shape) for n, shape in ways.items() if line.intersects(shape)}
        if not hits:
            continue
        item = dict(way_ids=list(hits), points=[projection.lnglat(*v.centroid.coords[0]) for v in hits.values()],
                    floating=bool(floating.intersection(hits)), construction=bool(building.intersection(hits)),
                    path_sha256=row['path_sha256'])
        if item['floating']:
            item.update(split_floating(projection, line, floating_shape, area))
            if item['parts'][0][0] != row['path'][0] or item['parts'][1][-1] != row['path'][-1]:
                raise ValueError('Floating bridge cut changed a terminal')
        if row.get('bridge_review') == dubai.BRIDGE_NOTE and all(west.covers(v) for v in hits.values()):
            palm[key] = dict(label='West Crescent', **item)
        elif key in labels:
            reviews[key] = dict(label=labels[key], **item)
        else:
            raise ValueError('New bridge intersection requires review: ' + key)
    return dict(bridge_review=reviews, west_crescent=palm)


def evidence(projection):
    data, obstacles = bridge_ways(projection)
    bridges = sh.union_all(list(obstacles.values()))
    terminal = {r['id']: r for r in data['terminals']['elements']}
    station = terminal[3556699356]
    if station['tags'].get('amenity') != 'ferry_terminal' or station['tags'].get('name:en') != 'Al Ghubaiba':
        raise ValueError('Al Ghubaiba terminal evidence changed')
    piers = {key: xy for key, _, kind, _, xy in dubai.raw.decoded('coast', projection)
             if kind == 'pier' and key in PIERS.values()}
    ghubaiba = projection.xy(station['lon'], station['lat'])
    if ghubaiba not in piers[PIERS[GHUBAIBA]]:
        raise ValueError('Ferry station no longer matches the mapped pier')
    # The second pier is unnamed. Its landward end must be right next to the
    # source pin. Use only its opposite tip, never the hotel or beach centroid.
    pier = piers[PIERS[COTE]]
    if pier != [projection.xy(pt['lon'], pt['lat']) for pt in terminal[PIERS[COTE]]['geometry']]:
        raise ValueError('Inconsistent resort pier snapshots')
    tip, base = map(sh.Point, pier)
    hotel = sh.Polygon([projection.xy(pt['lon'], pt['lat']) for pt in terminal[697313170]['geometry']])
    if base.distance(hotel) > 100 or tip.distance(hotel) <= base.distance(hotel):
        raise ValueError('Resort pier orientation needs review')
    return bridges, {GHUBAIBA: sh.Point(ghubaiba), COTE: tip}, base


def bridge_clearance(line, projection, bridges):
    if not dubai.polygon(projection, BRIDGE_BOUNDS).contains_properly(line):
        raise ValueError('Outside supplementary bridge coverage')
    distance = line.distance(bridges)
    if distance < dubai.MIN_CLEARANCE:
        raise ValueError('Unresolved regional bridge passage')
    return round(distance, 1)


def solve(row, feature, router, bridges, fixes, pier_base):
    pr = router.pr
    properties = feature['properties']
    points, original, proposed = [], [], []
    for side, i in [('from', 0), ('to', -1)]:
        key = properties[side]
        raw = sh.Point(pr.xy(*feature['geometry']['coordinates'][i]))
        trimmed = sh.Point(pr.xy(*row['path'][i]))
        anchor = fixes.get(key, trimmed)
        if key == COTE and (not properties[side + '_label'].startswith("Côte d'Azur Resort Marina")
                            or raw.distance(pier_base) > 20):
            raise ValueError('Source does not match the resort pier')
        if key == GHUBAIBA and ('Al Ghubaiba' not in properties[side + '_label']
                                or raw.distance(anchor) > 45):
            raise ValueError('Source does not match the ferry station')
        near, distance = router.pin(anchor)
        if max(distance, raw.distance(near), trimmed.distance(near)) > MAX_OFFSET:
            raise ValueError('No nearby checked water approach')
        if distance > .025:
            wet = router.water.intersection(sh.LineString([anchor, near]))
            if wet.geom_type != 'LineString' or not wet.covers(near):
                raise ValueError('Ambiguous water approach')
        points.append(anchor)
        original.append(raw)
        proposed.append(trimmed)
    result = router.route(water.segment, None, None, *points, guides=[], offshore=True)
    if result['status'] != 'pass' or result.get('bridge_review'):
        raise ValueError('No checked channel')
    path = result['path']
    line = sh.LineString([pr.xy(*v) for v in path])
    distance = bridge_clearance(line, pr, bridges)
    if result['distance_nm'] > max(.5, 1.75 * water.length_nm(row['path'])):
        raise ValueError('Revised distance needs review')
    # Enforce all three offset checks on the actual browser coordinates too.
    offsets = {}
    for name, ends in [('source_offset_m', original), ('proposal_offset_m', proposed), ('snap_m', points)]:
        metres = [ends[i].distance(sh.Point(line.coords[i])) for i in (0, -1)]
        if max(metres) > MAX_OFFSET:
            raise ValueError('Rounded endpoint exceeds maximum offset')
        offsets[name] = [round(v, 1) for v in metres]
    return dict(path=path, path_sha256=water.path_hash(path), distance_nm=result['distance_nm'],
                shore_clearance_m=result['shore_clearance_m'], bridge_clearance_m=distance,
                terminal_review=True, pier_way_ids=[PIERS.get(properties[k]) for k in ('from', 'to')],
                **offsets)


def build(offline=False):
    baseline = json.loads(BASE.read_bytes())
    raw = coastal.inputs()
    hub = water.read_hub('dubai')
    projection = water.Projection(hub)
    area, tiles = water.get_water(hub, projection, offline)
    meta = dict(input_sha256=hashlib.sha256(raw).hexdigest(), barriers_sha256=dubai.barrier_hash(),
                tiles_sha256=tiles, source='OpenFreeMap/' + water.RELEASE)
    if any(baseline.get(k) != v for k, v in meta.items()):
        raise ValueError('Refresh Dubai proposals before the pier review')
    sh.prepare(area)
    router = dubai.Corridors(water.WaterGraph(area, dubai.CLEARANCE), projection)
    bridges, fixes, pier_base = evidence(projection)
    proposals = {row['id']: row for row in json.loads(raw)}
    links, held = {}, {}
    for feature in json.loads((ROOT.parent / 'data-clean' / 'ROUTES.json').read_bytes()):
        p = feature['properties']
        key = p['id']
        if not baseline['links'].get(key, {}).get('hold'):
            continue
        if p['from'] not in fixes and p['to'] not in fixes:
            continue
        try:
            links[key] = solve(proposals[key], feature, router, bridges, fixes, pier_base)
        except ValueError as error:
            held[key] = str(error)
    return dict(**meta, dubai_links_sha256=coastal.digest(BASE), evidence_sha256=EVIDENCE_HASH,
                links=links, held=held, **bridge_inventory(projection, baseline['links'] | links, area))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--land', type=Path, help='Also reject continuous intersections with OSM land polygons')
    args = parser.parse_args()
    result = build(args.offline)
    print(len(result['links']), 'recovered, still held:', result['held'])
    if args.land:
        lines = [sh.LineString(v['path']) for v in result['links'].values()]
        if coastal.audit(args.land, lines):
            raise SystemExit('Recovered geometry intersects OSM land')
    if args.check:
        if result != json.loads(OUT.read_bytes()):
            raise SystemExit('Dubai recovery evidence changed')
    else:
        OUT.write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n')
