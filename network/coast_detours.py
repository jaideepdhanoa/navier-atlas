"""Bounded modelled corridors for selected non-Dubai OSM land conflicts.

Run python network/coast_detours.py /path/to/land_polygons.shp [--check].
No web access. Uses the pinned split OSM polygons and full GSHHS. A path
indicates a coastal planning alternative, never a berth or navigable route.
"""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path

import numpy as np
import shapefile
import shapely as sh

import audit
import coastal
import recover
import refine
import shore_trim
import water

OUT = Path(__file__).with_name('coast-detours.json')
# Fixed review inventory. Reassess new geography explicitly. The IDs alone
# confer no eligibility, and failed candidates never receive a fallback line.
REVIEW = """
e__kood__0987ae6d8dd5 ics-0216f2c9e3 ics-0577179778 ics-05ddfe0187 ics-0be4a53a49
ics-15fa0fb6ba ics-1ce41762cb ics-210667c970 ics-27aaf303cf ics-2fcf17436a
ics-3f2718fea9 ics-45fddb6807 ics-5264ac666d ics-5593d8c54b ics-571e719a99
ics-695af86c3b ics-6d4840c8bc ics-700e812cd4 ics-748e4ff724 ics-7bfc2303d2
ics-895a79401f ics-89988e0a56 ics-92bb809534 ics-a99698befe ics-aa6ff40d2d
ics-ab9b439aa7 ics-ac74a1cf73 ics-b59955b4d0 ics-cd6554dac6 ics-cffe66b701
ics-d92b3c7d54 ics-e92201a466 ics-f66f90c650 rn-00dbff1f2c45 rn-0222e2399b44
rn-07c08eab4284 rn-0be332153f57 rn-10bb99fc9fd4 rn-1ac139f7489e rn-1b08cb44d90e
rn-1fb03bf0c863 rn-204d7989eee4 rn-25dc82ed1101 rn-35f5dac3c6c9 rn-3810b956aa51
rn-38d097ab8503 rn-3ca956aea112 rn-3e39c8056aec rn-42bf8c54fd60 rn-46db30617f83
rn-4872011d0cc6 rn-4b14e0ae5702 rn-5224c9b813e0 rn-55b63e976bb7 rn-57a52fc9a80a
rn-5ebea3447c3a rn-5f143c4f9ca6 rn-61d2fbdd3f2d rn-64f4b4293a52 rn-6ee19b6883b7
rn-7a0cd8350cf8 rn-7c7b1619a954 rn-7d9eecc9cd42 rn-7e5f594e5196 rn-7ea41ef0725f
rn-80a24aab2499 rn-8601a5bee06c rn-88dfd66ee2e2 rn-89bc355b0a6d rn-8d6fd673018c
rn-9118c2932ba6 rn-a8098752c532 rn-a8db1556c411 rn-aa439fa75f13 rn-aae0186a9668
rn-abbbb4e7955e rn-b687519cfdf2 rn-b8b59a52bd03 rn-bcf610f91bdf rn-be042737dda3
rn-c309837688ca rn-c4e14dbc8b72 rn-c761f95c619e rn-c90887d8aece rn-ce06d3f71333
rn-cf224be8d787 rn-d128d9b4c5c8 rn-d2d15c18480a rn-d6a00b152299 rn-dc692001489f
rn-df92ded61365 rn-dfe4c1ed940a rn-e60c5b750e57 rn-ed5d6c0609fe rn-edbb5d0bbf5a
rn-ee82f3feb69f rn-f587a35914f1 rn-f6d2eee38e08 rn-fa231ce52b52 rn-fa9f5672aa22
rn-fee8abe09b3a
""".split()


def clips(path, lines):
    """Clip only for search. Recheck rounded output on the complete source."""
    src = np.memmap(path, dtype=np.uint8, mode='r')
    idx = np.memmap(path.with_suffix('.shx'), dtype='>i4', mode='r', offset=100)
    offsets = idx.reshape(-1, 2)[:, 0].astype(np.int64) * 2
    windows = [g.envelope.buffer(.008).envelope for g in lines]
    tree = sh.STRtree(windows)
    parts = defaultdict(list)
    with shapefile.Reader(str(path)) as sf:
        for start in range(0, len(offsets), 25000):
            addresses = offsets[start:start+25000, None] + 12 + np.arange(32)
            bounds = src[addresses].view('<f8').reshape(-1, 4)
            rows, routes = tree.query(sh.box(*bounds.T))
            groups = defaultdict(list)
            for j, i in zip(rows, routes):
                groups[start+int(j)].append(int(i))
            for j, indices in groups.items():
                g = sh.geometry.shape(sf.shape(j).__geo_interface__)
                if not g.is_valid:
                    g = sh.make_valid(g)
                for i in indices:
                    part = sh.clip_by_rect(g, *windows[i].bounds)
                    if not part.is_empty:
                        parts[i].append(part if part.is_valid else sh.make_valid(part))
    return [sh.union_all(parts[i]) for i in range(len(lines))]


def solve(old, original, land):
    if not land.intersects(old) or old.intersects(shore_trim.DUBAI):
        return None
    pr = water.Projection({'stops': [{'lat': old.centroid.y}]})
    raw, mask = refine.project(old, pr), refine.project(land, pr)
    ends = [sh.Point(raw.coords[i]) for i in (0, -1)]
    area = raw.buffer(300, quad_segs=3).difference(mask)
    for inset in (38, 30, 24):
        try:
            graph = water.WaterGraph(area, inset)
            for point in ends:
                pin, offset = graph.pin(point)
                if offset > 95:
                    raise ValueError('Excessive approach offset')
                if offset > .01:
                    contact = sh.LineString([point, pin]).intersection(mask)
                    if not contact.is_empty and (contact.geom_type != 'LineString'
                                                  or not contact.intersects(point)):
                        raise ValueError('Disconnected approach crosses a bank')
            result = water.segment(graph, pr, *ends)
        except ValueError:
            continue
        if result['status'] != 'pass':
            continue
        path = result['path']
        candidate = sh.LineString(path)
        projected = refine.project(candidate, pr)
        clearance = projected.distance(mask)
        if (not candidate.is_simple or not area.contains_properly(projected)
                or candidate.intersects(land) or candidate.intersects(shore_trim.DUBAI)
                or clearance < 18 or projected.hausdorff_distance(raw) > 300
                or not .90 * raw.length <= projected.length <= 1.20 * raw.length):
            continue
        # Include earlier GSHHS cuts in the approach test. Never stack budgets.
        snaps = [recover.GEOD.inv(*original[i], *path[i])[2] for i in (0, -1)]
        if max(snaps) > 100:
            continue
        return dict(path=path, path_sha256=water.path_hash(path), distance_nm=water.length_nm(path),
                    snap_m=[round(m, 1) for m in snaps], shore_clearance_m=round(clearance, 1))
    return None


def rebuild(path):
    if (coastal.digest(path) != shore_trim.OSM_SHA
            or coastal.digest(path.with_suffix('.shx')) != shore_trim.INDEX_SHA):
        raise ValueError('Unexpected OSM land file')
    raw = coastal.inputs()
    digest = hashlib.sha256(raw).hexdigest()
    coast = json.loads(coastal.OUT.read_bytes())
    excluded = set(json.loads(shore_trim.OUTPUT.read_bytes())['trimmed'])
    excluded.update(json.loads(OUT.with_name('dubai-links.json').read_bytes())['links'])
    active = set(coast['rejected']) - excluded
    rows = {r['id']: r['path'] for r in json.loads(raw) if not r['local'] and r['id'] in active}
    if digest != coast['input_sha256'] or set(REVIEW) - rows.keys() or len(set(REVIEW)) != len(REVIEW):
        raise ValueError('Coastal inventory changed')
    inventory = json.loads(audit.ROUTES.read_bytes())
    items = inventory['features'] if isinstance(inventory, dict) else inventory
    originals = {f['properties']['id']: f['geometry']['coordinates'] for f in items
                 if f['properties']['id'] in active}
    lines = [sh.LineString(rows[k]) for k in REVIEW]
    masks = clips(path, lines)
    proposed = {}
    for k, line, mask in zip(REVIEW, lines, masks, strict=True):
        row = solve(line, originals[k], mask)
        if row:
            proposed[k] = row
    print(len(proposed), 'proposed', flush=True)
    final = np.asarray([sh.LineString(v['path']) for v in proposed.values()])
    if not len(final):
        raise ValueError('No eligible detours')
    conflicts = coastal.audit(path, final)
    gshhs = audit.audit(final)
    links = {k: v for i, (k, v) in enumerate(proposed.items()) if i not in conflicts and not gshhs[i]}
    print(len(links), 'passed both exact coast screens', flush=True)
    return dict(input_sha256=digest, osm_sha256=shore_trim.OSM_SHA, index_sha256=shore_trim.INDEX_SHA,
                source='OpenStreetMap contributors / ODbL / land-polygons-split-4326 + GSHHS full',
                links=links)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('land', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = rebuild(args.land)
    if args.check:
        if result != json.loads(OUT.read_bytes()):
            raise SystemExit('Detour evidence changed')
    else:
        OUT.write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n')
