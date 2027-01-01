"""Provisional pier approaches for Lulu Island and Al Qawasim Corniche.

These are modelled locations only. The upstream hub definitions, service
assumptions and unconfirmed terminal status remain intact. Never generalize
a correction to another location, node, revision or neighboring route.

Masks are little-endian WKB in the hub's water.Projection, compressed via
zlib and base64. A 480 m clip around the original exploratory corridors
contains the entire 350 m search band. Land is the OSM land polygon product.
Structure ways use dubai_barriers.structure with the same line widths.
Rebuild with python network/uae_approaches.py --offline --check.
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


FILE = Path(__file__).with_name('uae-approaches.json')
TERMINAL_REVIEW = 'indicative pier · terminal unconfirmed'
KEYS = {'abu-dhabi': 'lulu', 'ras-al-khaimah': 'qawasim-1'}


def domain(group, proj, wet):
    if proj.scale != group['scale']:
        raise ValueError('Changed projection for provisional pier')
    land, structures = refine.unpack(group['land']), refine.unpack(group['structures'])
    routes = [refine.project(sh.LineString(path), proj) for path in group['guides'].values()]
    band = sh.union_all(routes).buffer(350, quad_segs=3)
    return wet.intersection(band).difference(land).difference(structures), land.union(structures)


def calculate(hub, group, records, wet, proj, tile_hash):
    name = hub['id']
    key = KEYS[name]
    stop = next(s for s in hub['stops'] if s['key'] == key)
    fix = group['correction']
    if (group['key'] != key or fix['original'] != [stop['lng'], stop['lat']]
            or fix['label'] != stop['label'] or fix['terminal_review'] != TERMINAL_REVIEW):
        raise ValueError('Stale provisional pier '+key)
    segments, neighbors = {}, {}
    for line in hub['lines']:
        for i, segment in enumerate(line['segments']):
            ident = f"{name}/{line['id']}/{i}"
            ends = [segment['from'], segment['to']]
            if key in ends:
                segments[ident] = ends
                continue
            row = records[ident]
            if row['status'] == 'pass':
                for side, node in enumerate(ends):
                    neighbors[node] = (row['path'][-side], row['snap_m'][side])
    if segments.keys() != group['input'].keys() or len(segments) != 2:
        raise ValueError('Unreviewed neighboring route '+key)
    area, obstacles = domain(group, proj, wet)
    target = sh.Point(proj.xy(*fix['point']))
    if target.distance(refine.unpack(group['structures'])) > 2:
        raise ValueError('No supporting pier '+key)
    other = {n: sh.Point(proj.xy(*neighbors[n][0])) for pair in segments.values() for n in pair if n != key}
    # Keep a wider setback away from the terminal channels. In the approach
    # zones only the regular inset applies, including near existing pins.
    approaches = sh.union_all([target, *other.values()]).buffer(1500 if name == 'ras-al-khaimah' else 740)
    area = area.difference(obstacles.buffer(21, quad_segs=2).difference(approaches))
    graph = water.WaterGraph(area, group['inset'])
    result = {}
    hub_hash = hashlib.sha256((water.HUBS / name / 'hub.json').read_bytes()).hexdigest()
    for ident, pair in segments.items():
        old = group['input'][ident]
        if old['status'] != 'hold' or old['tiles_sha256'] != tile_hash or old['hub_sha256'] != hub_hash:
            raise ValueError('Stale hub or source tiles '+ident)
        row = water.segment(graph, proj, *(target if n == key else other[n] for n in pair))
        idx = pair.index(key)
        neighbor, shift = neighbors[pair[1-idx]]
        if row['status'] != 'pass' or row['path'][idx-1] != neighbor:
            raise ValueError('Cannot preserve adjacent water approach '+ident)
        row['snap_m'][1-idx] = shift
        line = refine.project(sh.LineString(row['path']), proj)
        if not wet.contains_properly(line) or obstacles.intersects(line):
            raise ValueError('Revised path crossed shore or structure '+ident)
        result[ident] = {**old, **row, 'correction': {key: fix}, 'terminal_review': TERMINAL_REVIEW,
                         'path_sha256': water.path_hash(row['path']), 'barriers_sha256': refine.sha(group),
                         'shore_clearance_m': round(line.distance(obstacles), 2),
                         'reason': 'Mapped water and shoreline checks passed. Indicative pier, terminal unconfirmed.'}
    return result


def apply(hub, records, wet, proj, tile_hash):
    if hub['id'] not in KEYS:
        return
    data = json.loads(FILE.read_text())
    group = data['groups'][hub['id']]
    for key, original in group['input'].items():
        if records.get(key) != original:
            raise ValueError('Review changed original terminal '+key)
    rows = calculate(hub, group, records, wet, proj, tile_hash)
    if any(row != data['records'][key] for key, row in rows.items()):
        raise ValueError('Provisional approach changed')
    records.update(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--file', type=Path, default=FILE)
    args = parser.parse_args()
    data = json.loads(args.file.read_text())
    records = json.loads(FILE.with_name('water.json').read_text())
    results = {}
    for name in KEYS:
        hub = water.read_hub(name)
        proj = water.Projection(hub)
        wet, digest = water.get_water(hub, proj, args.offline)
        rows = calculate(hub, data['groups'][name], records, wet, proj, digest)
        for k, row in rows.items():
            print(k, row['distance_nm'], row['terminal_review'], flush=True)
        results.update(rows)
    if args.check:
        if results != data['records'] or any(records[k] != row for k, row in results.items()):
            raise SystemExit('Published provisional approach changed')
    else:
        data['records'] = results
        temp = args.file.with_suffix('.json.tmp')
        temp.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))+'\n')
        temp.replace(args.file)


if __name__ == '__main__':
    main()
