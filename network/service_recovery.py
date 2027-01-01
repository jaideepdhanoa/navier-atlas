"""Rebuild a closed list of provisional service approaches from mapped terminals.

Only named OSM ferry nodes and the three named marina footprints matching
the hub landing descriptions are used. Marina centres are area references,
not berths. Each snapshot contains the OSM IDs, query, data timestamp and
response digest. Land comes from the same global OSM polygons as coastal.py.
Projected WKB masks use refine.unpack and dubai_barriers.structure widths.
A 480 m clip around exploratory water routes covers the 350 m search area.
For an offline geometry replay use python network/service_recovery.py --offline.
"""
import argparse
import hashlib
import json
from pathlib import Path

import shapely as sh

if __package__:
    from . import refine, water
else:
    import refine, water


FILE = Path(__file__).with_suffix('.json')
REVIEW = 'mapped approach · terminal unconfirmed'
# Scope corrections by hub, original pin, landing identity and OSM object.
TERMINALS = {
    'bahrain': {'four-seasons': ('node/11423401913', 'Four Seasons Hotel'),
                'east-coast': ('node/14302846138', 'East Coast')},
    'boston': {'weymouth': ('way/275480417', 'Tern Harbor Marina'),
               'winthrop': ('node/1902332719', 'Winthrop Landing')},
    'istanbul': {'bakirkoy': ('node/1914280970', 'İDO Bakırköy Terminali')},
    'san-diego': {'chula-vista': ('node/13897911647', 'Chula Vista Ferry Landing')},
    'seattle': {'seacrest': ('node/118375220', 'King County Water Taxi Seacrest Dock'),
                'des-moines': ('way/40141768', 'Des Moines Marina'),
                'edmonds': ('way/42789875', 'Port of Edmonds Marina')},
}


def check_points(hub, group, proj):
    expected = TERMINALS[hub['id']]
    if group['features'].keys() != expected.keys() or group['corrections'].keys() != expected.keys():
        raise ValueError('Unreviewed terminal inventory')
    stops = {s['key']: s for s in hub['stops']}
    for key, (osm, name) in expected.items():
        feat, fix, stop = group['features'][key], group['corrections'][key], stops[key]
        if osm.startswith('node/'):
            if feat.get('amenity') != 'ferry_terminal':
                raise ValueError('Missing ferry terminal '+key)
            position = feat['position']
        else:
            if feat.get('leisure') != 'marina':
                raise ValueError('Missing marina '+key)
            shape = sh.Polygon(feat['outline'])
            if not shape.is_valid or shape.area <= 0:
                raise ValueError('Bad marina footprint '+key)
            west, south, east, north = shape.bounds
            position = [(west+east)/2, (south+north)/2]
        original = [stop['lng'], stop['lat']]
        delta = sh.Point(proj.xy(*original)).distance(sh.Point(proj.xy(*fix['point'])))
        if (feat['osm'] != osm or feat['name'] != name or fix['original'] != original
                or fix['label'] != stop['label'] or fix['source'] != 'OpenStreetMap · '+name
                or fix['sources'] != ['https://www.openstreetmap.org/'+osm]
                or fix['terminal_review'] != REVIEW or delta > 1100
                or fix['displacement_m'] != round(delta, 1)
                or sh.Point(position).distance(sh.Point(fix['point'])) > 1e-7):
            raise ValueError('Stale terminal reference '+key)


def domain(group, wet, proj):
    coast = json.loads(FILE.with_name('coastal.json').read_text())
    if group['scale'] != proj.scale or group['survey']['osm_sha256'] != coast['osm_sha256']:
        raise ValueError('Stale service projection or coastline')
    if group['guides'].keys() != group['input'].keys():
        raise ValueError('Missing route guide')
    guides = [refine.project(sh.LineString(p), proj) for p in group['guides'].values()]
    south, west, north, east = group['bounds']
    bounds = sh.box(*proj.xy(west, south), *proj.xy(east, north))
    band = sh.union_all(guides).buffer(350, quad_segs=3)
    if not bounds.contains_properly(band):
        raise ValueError('Route outside the surveyed region')
    land = refine.unpack(group['land'])
    structures = refine.unpack(group['structures'])
    return wet.intersection(band).difference(land).difference(structures), land.union(structures)


def calculate(hub, group, records, wet, proj, tile_hash):
    name = hub['id']
    check_points(hub, group, proj)
    segments, neighbors = {}, {}
    for line in hub['lines']:
        for i, segment in enumerate(line['segments']):
            ident = f"{name}/{line['id']}/{i}"
            pair = [segment['from'], segment['to']]
            if ident in group['input']:
                segments[ident] = (pair, segment['distance_nm'])
                continue
            row = records[ident]
            if row['status'] == 'pass':
                for j, n in enumerate(pair):
                    neighbors[n] = row['path'][-j], row['snap_m'][j]
    fixes = group['corrections']
    if segments.keys() != group['input'].keys() or neighbors.keys() & fixes.keys():
        raise ValueError('Changed service neighbors '+name)
    pts = {s['key']: [s['lng'], s['lat']] for s in hub['stops']}
    pts.update({key: fix['point'] for key, fix in fixes.items()})
    pts.update({key: pos for key, (pos, _) in neighbors.items()})
    area, obstacles = domain(group, wet, proj)
    graph = water.WaterGraph(area, 10)
    hub_hash = hashlib.sha256((water.HUBS / name / 'hub.json').read_bytes()).hexdigest()
    out, pins = {}, {}
    for ident, (ends, assumed_nm) in segments.items():
        old = group['input'][ident]
        if (old['status'] != 'hold' or old['path'] or old['hub_sha256'] != hub_hash
                or old['tiles_sha256'] != tile_hash or fixes.keys().isdisjoint(ends)):
            raise ValueError('Unreviewed source or geometry '+ident)
        row = water.segment(graph, proj, *(sh.Point(proj.xy(*pts[n])) for n in ends))
        if row['status'] != 'pass':
            raise ValueError('No connected route '+ident)
        path = row['path']
        for j, n in enumerate(ends):
            # Existing transfer pins must stay exact. Join to the 10 m
            # inset only at the terminal itself and retest the entire line.
            if n in neighbors:
                pos, offset = neighbors[n]
                if row['snap_m'][j] > 10:
                    raise ValueError('Neighbor outside approach '+ident)
                if path[-j] != pos:
                    path.insert(len(path) if j else 0, pos)
                row['snap_m'][j] = offset
            if pins.setdefault(n, path[-j]) != path[-j]:
                raise ValueError('Split terminal '+n)
            if n in fixes and 'outline' in group['features'][n]:
                if not sh.Polygon(group['features'][n]['outline']).covers(sh.Point(path[-j])):
                    raise ValueError('Outside named marina '+n)
        line = refine.project(sh.LineString(path), proj)
        if (not line.is_simple or not area.contains_properly(line) or not wet.contains_properly(line)
                or obstacles.intersects(line) or max(row['snap_m']) > water.MAX_SNAP):
            raise ValueError('Invalid rounded route '+ident)
        nm = water.length_nm(path)
        out[ident] = {
            **old, **row, 'distance_nm': nm, 'path_sha256': water.path_hash(path),
            'correction': {n: fixes[n] for n in ends if n in fixes}, 'terminal_review': REVIEW,
            'barriers_sha256': refine.sha(group), 'shore_clearance_m': round(line.distance(obstacles), 2),
            'assumed_nm': assumed_nm, 'distance_review': abs(round(nm*100)-round(assumed_nm*100))*4 > round(assumed_nm*100),
            'reason': 'Mapped water and shoreline checks passed. Boarding location and duration unconfirmed.'
        }
    return out


def apply(hub, records, wet, proj, tile_hash):
    if hub['id'] not in TERMINALS:
        return
    data = json.loads(FILE.read_text())
    group = data['groups'][hub['id']]
    for key, original in group['input'].items():
        if records.get(key) != original:
            raise ValueError('Review changed service input '+key)
    rows = calculate(hub, group, records, wet, proj, tile_hash)
    if any(row != data['records'][key] for key, row in rows.items()):
        raise ValueError('Service recovery changed')
    records.update(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--check', action='store_true', help='Also compare published water.json')
    args = parser.parse_args()
    data = json.loads(FILE.read_text())
    published = json.loads(FILE.with_name('water.json').read_text())
    result = {}
    for name in TERMINALS:
        hub = water.read_hub(name)
        proj = water.Projection(hub)
        wet, digest = water.get_water(hub, proj, args.offline)
        result.update(calculate(hub, data['groups'][name], published, wet, proj, digest))
    if result != data['records'] or (args.check and any(published[k] != r for k, r in result.items())):
        raise SystemExit('Service replay failed')
    for key, row in result.items():
        print(key, row['distance_nm'], 'nmi', row['shore_clearance_m'], 'm', row['terminal_review'])


if __name__ == '__main__':
    main()
