"""Trim a terminal only where its existing leg exits land into water.

Run python network/recover.py [--check]. In addition to audit.py dependencies,
requires pyproj and Node.js. Distances along the supplied vertices use WGS84. The screen
never adds an approach leg, a berth, an island exemption or a service.
"""
import argparse
import hashlib
import json
import subprocess
from itertools import pairwise
from pathlib import Path

import numpy as np
import shapely as geo
from pyproj import Geod
import audit

OUT = Path(__file__).with_name('recovered.json')
GEOD = Geod(ellps='WGS84')
MAX_END = 200
FRACTION = .10
MIN_LENGTH = 100
CLEARANCE = .25  # metres beyond the first boundary, still on the original segment


def length(path):
    return sum(GEOD.inv(*a, *b)[2] for a, b in pairwise(path))


def shoreline():
    """Index short runs of the same full-resolution boundaries as audit.py."""
    source = next(Path(p) for p in audit.basemap_data.__path__ if (Path(p) / 'gshhs_f.dat').exists())
    points = np.memmap(source/'gshhs_f.dat', dtype='<f4', mode='r').reshape(-1, 2)
    lines = []
    for row in (source/'gshhsmeta_f.dat').read_text().splitlines():
        level, _, count, _, _, offset, size, _ = row.split()
        if level != '1' or int(count) < 3:
            continue
        vertices = points[int(offset)//8:(int(offset)+int(size))//8]
        if len(vertices) != int(count):
            raise ValueError('Incomplete coastline')
        for i in range(0, len(vertices)-1, 128):
            lines.append(geo.LineString(vertices[i:i+129]))
        if not np.array_equal(vertices[0], vertices[-1]):
            lines.append(geo.LineString([vertices[-1], vertices[0]]))
    return geo.STRtree(lines)


def terminal(path, shore, budget):
    """First cut station, inner slice start index and original end for the audit.

    Walking in from one end, stop on the very first shore contact. A second
    island or bank is deliberately left in place to fail the whole-line check.
    """
    walked = 0.
    for i, (a, b) in enumerate(pairwise(path)):
        dist = GEOD.inv(*a, *b)[2]
        if walked >= budget:
            break
        if not dist:
            continue
        leg = geo.LineString([a, b])
        intersections = []
        for idx in shore.query(leg, predicate='intersects'):
            hit = shore.geometries[idx].intersection(leg)
            for part in geo.get_parts(hit):
                if part.geom_type != 'Point':
                    return None  # ambiguous boundary overlap
                intersections.append(leg.project(part, normalized=True))
        if intersections:
            t = min(intersections)
            # A long segment may touch land only at its opposite end. Leave
            # this end unchanged, so the opposite end can be tested normally.
            if walked + dist*t > budget:
                break
            # Cut directly on the source segment, never bridge a bend.
            cut = t + CLEARANCE / dist
            if cut >= 1 or any(t + 1e-12 < other <= cut for other in intersections):
                return None
            point = [x + (y-x)*cut for x, y in zip(a, b)]
            removed = walked + GEOD.inv(*a, *point)[2]
            if removed > budget:
                return None
            return i+1, point, removed
        walked += dist
    return 1, path[0], 0.


def reconstruct(path, record):
    first, last, start, end = record
    return [start, *path[first:last+1], end]


def candidate(path, shore):
    total = length(path)
    budget = min(MAX_END, total * FRACTION, total - MIN_LENGTH)
    if budget <= 0:
        return None
    start = terminal(path, shore, budget)
    end = terminal(path[::-1], shore, budget)
    if not start or not end or not 0 < start[2] + end[2] <= total * FRACTION:
        return None
    record = [start[0], len(path)-1-end[0], start[1], end[1]]
    trimmed = reconstruct(path, record)
    if length(trimmed) < max(MIN_LENGTH, total*(1-FRACTION)) or not audit.valid_path(trimmed):
        return None
    return record


def verify(candidates):
    """Use original land polygons for both endpoint classification and full re-test."""
    if not candidates:
        return {}
    checks = []
    for path, record in candidates.values():
        checks.extend([geo.Point(path[0]), geo.Point(path[-1]), geo.LineString(reconstruct(path, record))])
    results = audit.audit(np.asarray(checks)).reshape(-1, 3)
    accepted = {}
    for (rid, (path, record)), (start, end, hit) in zip(candidates.items(), results, strict=True):
        # A terminal may be shortened only if the ORIGINAL endpoint is on
        # land. A water-to-water crossing near an end is still a crossing.
        if not hit and start == (path[0] != record[2]) and end == (path[-1] != record[3]):
            accepted[rid] = record
    return accepted


def hidden_nodes():
    # Import the actual browser/build rule. A station that is ineligible
    # for the registry must never return through a shortened geography.
    source = """
      import fs from 'node:fs';
      import { excludedNodeIds } from './registry.mjs';
      const features = JSON.parse(fs.readFileSync('../data-clean/FEATURES_BY_TYPE.json', 'utf8'));
      process.stdout.write(JSON.stringify(excludedNodeIds(features)));
    """
    result = subprocess.run(['node', '--input-type=module', '-e', source],
                            cwd=OUT.parent, check=True, capture_output=True, text=True)
    return set(json.loads(result.stdout))


def rebuild():
    source = audit.ROUTES.read_bytes()
    digest = hashlib.sha256(source).hexdigest()
    coast = json.loads(audit.OUT.read_text())
    if coast['sha256'] != digest:
        raise ValueError('Rebuild the coast audit before recovery')
    rows = json.loads(source)
    if isinstance(rows, dict):
        rows = rows['features']
    blocked = hidden_nodes()
    shore = shoreline()
    candidates = {}
    for f, flag in zip(rows, coast['flags'], strict=True):
        p = f['properties']
        if (flag != 'L' or audit.withheld(p) or p.get('from') in blocked or p.get('to') in blocked
                or p.get('exec_only') or p.get('internal') or p.get('enabled') is False):
            continue
        path = f['geometry']['coordinates']
        record = candidate(path, shore)
        if record:
            candidates[p['id']] = (path, record)
    print('Candidates', len(candidates), flush=True)
    trimmed = verify(candidates)
    print('Passed full-line recheck', len(trimmed), flush=True)
    return {'sha256': digest, 'trimmed': trimmed}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    payload = rebuild()
    if args.check:
        if payload != json.loads(OUT.read_text()):
            raise SystemExit('Rebuild terminal recovery and inspect changes')
    else:
        OUT.write_text(json.dumps(payload, separators=(',', ':')) + '\n')
