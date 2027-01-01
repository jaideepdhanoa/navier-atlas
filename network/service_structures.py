"""Reroute previously published segments intersecting OSM harbour structures.

The input to this stage is the exact output of refine and service_recovery.
No new terminals. Each recorded path is checked against the complete water
surface, the global land mask and raw pier, groyne, breakwater and quay
footprints. Boston uses only the explicit inland areas already in refined.json.
Masks are projected WKB (refine.unpack). The source geometry was clipped
to 560 m around the old lines before routing within a narrower 440 m band.
Replay with python network/service_structures.py --check --offline.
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
HUBS = {'bahrain', 'boston', 'san-diego', 'seattle'}
REVIEW = 'structure adjustment · terminal unconfirmed'


def domain(name, group, proj, wet):
    source = json.loads(FILE.with_name('coastal.json').read_text())
    if group['scale'] != proj.scale or group['survey']['osm_sha256'] != source['osm_sha256']:
        raise ValueError('Stale harbour projection or land data')
    if name == 'boston':
        prior = json.loads(refine.FILE.read_text())['evidence'][name]
        if group['survey']['inland_sha256'] != refine.sha(prior['inland']):
            raise ValueError('Stale Boston inland water')
    paths = [refine.project(sh.LineString(row['path']), proj) for row in group['input'].values()]
    band = sh.union_all(paths).buffer(440, quad_segs=3)
    south, west, north, east = group['bounds']
    if not sh.box(*proj.xy(west, south), *proj.xy(east, north)).contains_properly(band):
        raise ValueError('Outside structure survey')
    land = refine.unpack(group['land'])
    structures = refine.unpack(group['structures'])
    if any(path.disjoint(structures) for path in paths):
        raise ValueError('Original conflict not corroborated')
    return band.intersection(wet).difference(land).difference(structures), land, structures


def approaches(hub, group, records, proj, graph):
    segments, prior, fixed = {}, {}, {}
    stops = {s['key']: s for s in hub['stops']}
    for line in hub['lines']:
        for i, seg in enumerate(line['segments']):
            ident = f"{hub['id']}/{line['id']}/{i}"
            pair = [seg['from'], seg['to']]
            if ident in group['input']:
                segments[ident] = (pair, seg['distance_nm'])
                row = group['input'][ident]
                for j, n in enumerate(pair):
                    loc = row['path'][-j], row['snap_m'][j]
                    if prior.setdefault(n, loc) != loc:
                        raise ValueError('Conflicting prior terminal '+n)
            elif records[ident]['status'] == 'pass':
                for j, n in enumerate(pair):
                    fixed[n] = records[ident]['path'][-j]
    if segments.keys() != group['input'].keys():
        raise ValueError('Stale service network')
    inner, pins, fixes = {}, {}, {}
    for n, (pos, offset) in prior.items():
        old = sh.Point(proj.xy(*pos))
        target, gap = graph.pin(old)
        inner[n] = target
        stop = stops[n]
        original = [stop['lng'], stop['lat']]
        origin = sh.Point(proj.xy(*original))
        if abs(old.distance(origin)-offset) > .07:
            raise ValueError('Changed original water approach '+n)
        if gap == 0 or (gap <= 10 and graph.water.contains_properly(sh.LineString([old, target]))):
            pins[n] = pos, offset
        else:
            new = proj.lnglat(*target.coords[0])
            point = sh.Point(proj.xy(*new))
            displacement = origin.distance(point)
            if n in fixed or old.distance(point) > 30 or displacement > water.MAX_SNAP:
                raise ValueError('Cannot retain adjacent approach '+n)
            pins[n] = new, round(displacement, 1)
            fixes[n] = dict(label=stop['label'], original=original, point=new,
                            prior_approach=pos, shift_m=round(point.distance(old), 1),
                            displacement_m=round(displacement, 1), terminal_review=REVIEW,
                            source='OSM structure and shoreline review')
        if n in fixed and pins[n][0] != fixed[n]:
            raise ValueError('Shared stop moved '+n)
    return segments, inner, pins, fixes


def calculate(hub, group, records, wet, proj, tile_hash):
    name = hub['id']
    area, land, structures = domain(name, group, proj, wet)
    graph = water.WaterGraph(area, 10)
    segments, inner, pins, fixes = approaches(hub, group, records, proj, graph)
    hub_hash = hashlib.sha256((water.HUBS / name / 'hub.json').read_bytes()).hexdigest()
    proof = refine.sha(group)
    result = {}
    for ident, ((a, b), assumed) in segments.items():
        old = group['input'][ident]
        if (old['status'] != 'pass' or old['tiles_sha256'] != tile_hash or old['hub_sha256'] != hub_hash
                or old['path_sha256'] != water.path_hash(old['path']) or old.get('correction')):
            raise ValueError('Unreviewed harbour geometry '+ident)
        # Solve between the 10 m inset points, including short shared
        # approaches to the original terminal. Check the actual displayed
        # stop-to-stop separation and the entire rounded line afterwards.
        path = [proj.lnglat(*p) for p in graph.line(inner[a], inner[b])]
        if pins[a][0] != path[0]:
            path.insert(0, pins[a][0])
        if pins[b][0] != path[-1]:
            path.append(pins[b][0])
        line = refine.project(sh.LineString(path), proj)
        offsets = [pins[a][1], pins[b][1]]
        if (not line.is_simple or sh.Point(line.coords[0]).distance(sh.Point(line.coords[-1])) < 20
                or max(offsets) > water.MAX_SNAP or not wet.contains_properly(line)
                or not area.contains_properly(line) or line.intersects(land) or line.intersects(structures)):
            raise ValueError('Rounded route failed structure review '+ident)
        distance = water.length_nm(path)
        previous = refine.project(sh.LineString(old['path']), proj)
        row = {**old, 'path': path, 'snap_m': offsets, 'path_sha256': water.path_hash(path),
               'distance_nm': distance, 'review_inset_m': 10, 'barriers_sha256': proof,
               'assumed_nm': assumed, 'distance_review': abs(round(distance*100)-round(assumed*100))*4 > round(assumed*100),
               'prior_structure_m': round(previous.intersection(structures).length, 2),
               'shoreline_m': round(line.distance(land), 2),
               'shore_clearance_m': round(min(line.distance(land), line.distance(structures)), 2),
               'reason': 'Mapped water, land and harbour structure checks passed.'}
        corrections = {n: fixes[n] for n in [a, b] if n in fixes}
        if corrections:
            row.update(correction=corrections, terminal_review=REVIEW)
            row['reason'] += ' Revised approach. Boarding location unconfirmed.'
        result[ident] = row
    return result


def apply(hub, records, wet, proj, tile_hash):
    if hub['id'] not in HUBS:
        return
    data = json.loads(FILE.read_text())
    group = data['groups'][hub['id']]
    for ident, original in group['input'].items():
        if records.get(ident) != original:
            raise ValueError('Changed original service '+ident)
    rows = calculate(hub, group, records, wet, proj, tile_hash)
    if any(r != data['records'][k] for k, r in rows.items()):
        raise ValueError('Changed structure review')
    records.update(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    snapshot = json.loads(FILE.read_text())
    published = json.loads(FILE.with_name('water.json').read_text())
    rows = {}
    for name, group in snapshot['groups'].items():
        hub = water.read_hub(name)
        proj = water.Projection(hub)
        wet, digest = water.get_water(hub, proj, args.offline)
        rows.update(calculate(hub, group, published, wet, proj, digest))
    if snapshot['records'] != rows or (args.check and any(published[k] != r for k, r in rows.items())):
        raise SystemExit('Changed harbour review')
    for k, r in rows.items():
        print(k, r['prior_structure_m'], 'm prior intersection,', r['shore_clearance_m'], 'm model gap')


if __name__ == '__main__':
    main()
