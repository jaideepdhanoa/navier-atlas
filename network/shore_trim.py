"""Further shorten eligible coastal approaches against an independent OSM mask.

Requires network/requirements.txt and pyshp 3.2.1. Run from the repository root:
python network/shore_trim.py /path/to/land_polygons.shp [--check]

OSM contributors, ODbL, WGS84 split polygons, 2026-12-30T13:00:00Z.
https://osmdata.openstreetmap.de/data/land-polygons.html

Only terminal-connected land can be removed. Trim indices refer to the ORIGINAL
coordinates, including where a GSHHS trim was already required. The two passes
share one 200 m per end / 10% total limit. No docking or access claim is made.
"""
import argparse
from itertools import pairwise
import json
from pathlib import Path

import numpy as np
import shapely as sh

import audit
from coastal import audit as land_hits, digest
import recover

OUTPUT = Path(__file__).with_name('shore-trims.json')
FEATURES = audit.ROUTES.with_name('FEATURES_BY_TYPE.json')
OSM_SHA = '6bc2ea6d44c37bdb9a405421ebf18937dab4833f673f89cdedffcb9100b12521'
INDEX_SHA = 'dab8f701a00f9a4da19ca076927cc612aaefb5ebdfbdf68b135c33597eb061c3'
DUBAI = sh.box(54.99, 24.96, 55.385, 25.355)
OFFSET_M = 8.0


def prefixes(line, hit):
    """Measure land runs along a simple source line, rejecting any inner run."""
    if not line.is_simple or hit.is_empty:
        return None
    runs = []
    for part in sh.get_parts(hit):
        if part.geom_type != 'LineString':
            return None  # even a single tangential touch remains held
        a, b = sorted(line.project(sh.Point(x)) for x in (part.coords[0], part.coords[-1]))
        if b <= a or abs(part.length-(b-a)) > 1e-10:
            return None
        runs.append((a, b))
    joined = []
    for a, b in sorted(runs):
        if joined and a <= joined[-1][1]:
            joined[-1][1] = max(joined[-1][1], b)
        else:
            joined.append([a, b])
    left = right = 0.
    for a, b in joined:
        if a == 0:
            left = b
        elif b == line.length:
            right = line.length-a
        else:
            return None
    if left+right >= line.length:
        return None
    return left, right


def terminal(points, run, previous):
    """Move along the original vertices, keeping the more conservative cut."""
    first, point = previous
    previous_m = recover.length(points[:first]+[point])
    if run == 0:
        return first, point, previous_m
    walked = 0.
    for a, b in pairwise(points):
        leg = sh.LineString([a, b])
        if not leg.length:
            continue
        length = recover.GEOD.inv(*a, *b)[2]
        if run <= leg.length:
            part = leg.interpolate(run)
            walked += recover.GEOD.inv(*a, *part.coords[0])[2]
            break
        run -= leg.length
        walked += length
    else:
        return None
    target = walked + OFFSET_M
    if previous_m >= target:
        return first, point, previous_m
    removed = 0.
    for i, (a, b) in enumerate(pairwise(points)):
        length = recover.GEOD.inv(*a, *b)[2]
        if length and removed + length > target:
            t = (target-removed) / length
            q = [x+(y-x)*t for x,y in zip(a,b)]
            return i+1, q, removed + recover.GEOD.inv(*a, *q)[2]
        removed += length
    return None


def shorten(points, prior, hit):
    old = sh.LineString(recover.reconstruct(points, prior))
    if not old.intersects(hit):
        return None
    runs = prefixes(sh.LineString(points), hit)
    if not runs:
        return None
    start = terminal(points, runs[0], (prior[0], prior[2]))
    end = terminal(points[::-1], runs[1], (len(points)-1-prior[1], prior[3]))
    if not start or not end or max(start[2], end[2]) > recover.MAX_END:
        return None
    length = recover.length(points)
    if not 0 < start[2] + end[2] <= length*recover.FRACTION:
        return None
    cut = [start[0], len(points)-1-end[0], start[1], end[1]]
    if cut[0] > cut[1]+1 or prior == cut:
        return None
    path = recover.reconstruct(points, cut)
    if not audit.valid_path(path) or not sh.LineString(path).is_simple:
        return None
    if recover.length(path) < max(recover.MIN_LENGTH, length*(1-recover.FRACTION)):
        return None
    return cut


def eligible(sha):
    coast = json.loads(audit.OUT.read_bytes())
    recovery = json.loads(recover.OUT.read_bytes())
    if sha != coast['sha256'] or sha != recovery['sha256']:
        raise ValueError('Stale coastline inputs')
    hidden = recover.hidden_nodes()
    data = json.loads(audit.ROUTES.read_bytes())
    items = data['features'] if isinstance(data, dict) else data
    for item, flag in zip(items, coast['flags'], strict=True):
        p = item['properties']
        old = recovery['trimmed'].get(p['id'])
        if flag != 'P' and not (flag == 'L' and old):
            continue
        if (audit.withheld(p) or p.get('exec_only') or p.get('internal') or p.get('enabled') is False
                or p.get('from') in hidden or p.get('to') in hidden
                or any('dubai' in str(p.get(k, '')).lower() for k in
                       ('from_city_id', 'to_city_id', 'from_label', 'to_label'))):
            continue
        points = item['geometry']['coordinates']
        if sh.LineString(points).intersects(DUBAI):
            continue
        yield p['id'], points, old or [1, len(points)-2, points[0], points[-1]]


def rebuild(path):
    if digest(path) != OSM_SHA or digest(path.with_suffix('.shx')) != INDEX_SHA:
        raise ValueError('Unexpected OSM source or index. Review both before refreshing.')
    sha = digest(audit.ROUTES)
    rows = list(eligible(sha))
    lines = [sh.LineString(points) for _, points, _ in rows]
    hits = land_hits(path, lines)
    proposed = {}
    for i, hit in hits.items():
        rid, points, prior = rows[i]
        record = shorten(points, prior, hit)
        if record:
            proposed[rid] = record, sh.LineString(recover.reconstruct(points, record))
    print('Terminal-only candidates', len(proposed), flush=True)
    if not proposed:
        raise ValueError('No candidates. Verify shoreline inputs.')
    # Recheck the exact emitted lines against BOTH sources, without exclusions.
    final = np.asarray([line for _, line in proposed.values()])
    conflicts = land_hits(path, final)
    gshhs = audit.audit(final)
    trimmed = {rid: record for i, (rid, (record, _)) in enumerate(proposed.items())
               if i not in conflicts and not gshhs[i]}
    print('Passed both screens', len(trimmed), flush=True)
    return dict(sha256=sha, features_sha256=digest(FEATURES), recovered_sha256=digest(recover.OUT),
                osm_sha256=OSM_SHA, index_sha256=INDEX_SHA, trimmed=trimmed)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('land', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    output = rebuild(args.land)
    if args.check:
        if output != json.loads(OUTPUT.read_bytes()):
            raise SystemExit('Stale terminal corrections')
    else:
        OUTPUT.write_text(json.dumps(output, sort_keys=True, separators=(',', ':'))+'\n')
