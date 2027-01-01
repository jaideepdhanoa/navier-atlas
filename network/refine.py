"""Reconcile service paths with full-detail coastlines and inland water.

Each of 27 reviewed records has an original path tied to its pinned hub and
water tiles. A coastline file marks inland lakes and rivers as land. Carve
out only the corresponding explicit OSM water footprint, including islands,
then require the independent pinned water surface as well. An unreviewed
hit never becomes a general exception for a city or a river system.

Run python network/refine.py --check --offline to replay recorded evidence.
The snapshot stores E7 path coordinates and little-endian WGS84 WKB (zlib,
base64). Shore clips use the original polylines buffered by 0.004 degrees
(quad_segs=2). Inland masks use the listed OSM ways/relations, clipped to
the same envelope plus 0.0002 degrees. Raw source URLs, timestamps, archive
digest and element IDs are in refined.json. OSM way and relation IDs have
'w' and 'r' prefixes. Refresh by reviewing source geometry, never just
updating the digest. See --help for the independent data checks.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import zlib
import numpy as np
import shapely as sh

FILE = Path(__file__).with_name('refined.json')


def sha(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def unpack(value):
    geom = sh.from_wkb(zlib.decompress(base64.b64decode(value, validate=True)))
    if not geom.is_valid:
        raise ValueError('Invalid local shoreline evidence')
    return geom


def envelope(group):
    return sh.union_all([sh.LineString(row['path']) for row in group['input'].values()]).buffer(.004, quad_segs=2)


def obstacles(group):
    # Subtract water in the raw source CRS before converting to the map
    # projection. Do not suppress short crossings or terminal conflicts.
    return unpack(group['shore']).difference(unpack(group['inland']))


def project(g, proj):
    return sh.transform(g, lambda xy: np.asarray([proj.xy(a, b) for a, b in xy], dtype=float).reshape(-1, 2))


def verify_replacement(key, before, row, mask, bounds, proof):
    if __package__:
        from . import water
    else:
        import water
    if before['status'] != 'pass' or row['status'] != 'pass' or row['barriers_sha256'] != proof:
        raise ValueError('Unverified shoreline evidence '+key)
    path = row['path']
    line = sh.LineString(path)
    if (path[0] != before['path'][0] or path[-1] != before['path'][-1]
            or row['path_sha256'] != water.path_hash(path)
            or row['distance_nm'] != water.length_nm(path)
            or not line.is_simple or mask.intersects(line) or not bounds.contains_properly(line)):
        raise ValueError('Reviewed path does not clear the shoreline '+key)
    for field in ['hub_sha256', 'tiles_sha256', 'snap_m', 'source', 'zoom', 'correction']:
        if before.get(field) != row.get(field):
            raise ValueError('Source evidence changed '+key)


def reroute(key, before, raw, mask, wet, proj, proof):
    if __package__:
        from . import water
    else:
        import water
    original = sh.LineString(before['path'])
    path = project(original, proj)
    if before['path_sha256'] != water.path_hash(before['path']):
        raise ValueError('Changed input path '+key)
    out = dict(before)
    needs_work = raw.intersects(original) or mask.intersects(path)
    if needs_work:
        # Only adjust the transit leg. Never move its shared stop, even if a
        # nearer point would allow a much wider channel.
        start, end = sh.Point(path.coords[0]), sh.Point(path.coords[-1])
        domain = path.buffer(190, quad_segs=2).intersection(wet).difference(mask)
        for inset in [22, 16, 12, 10, 8, 7, 6, 5, 4, 3]:
            if not domain.contains(start) or not domain.contains(end):
                break
            if min(start.distance(domain.boundary), end.distance(domain.boundary)) < inset:
                continue
            try:
                graph = water.WaterGraph(domain, inset)
                row = water.segment(graph, proj, start, end)
            except ValueError:
                continue
            if row['status'] != 'pass' or row['path'][0] != before['path'][0] or row['path'][-1] != before['path'][-1]:
                continue
            candidate = sh.LineString(row['path'])
            if raw.intersects(candidate) or mask.intersects(project(candidate, proj)):
                continue
            out.update(path=row['path'], path_sha256=water.path_hash(row['path']), distance_nm=row['distance_nm'])
            out['review_inset_m'] = inset
            break
        else:
            raise ValueError('No corroborated replacement for '+key)
        if out['path'] == before['path']:
            raise ValueError('No shared terminal approach for '+key)
    actual = project(sh.LineString(out['path']), proj)
    if not wet.contains_properly(actual) or actual.intersects(mask):
        raise ValueError('The rounded displayed shape did not clear both sources '+key)
    out['reason'] += (' Replanned between fixed approaches.' if needs_work else ' Confirmed against inland water boundaries.')
    out.update(barriers_sha256=proof, shoreline_m=round(actual.distance(mask), 2))
    return out


def rebuild(data, offline):
    if __package__:
        from . import water
    else:
        import water
    result = {}
    for name, group in data['evidence'].items():
        hub = water.read_hub(name)
        digest = hashlib.sha256((water.HUBS / name / 'hub.json').read_bytes()).hexdigest()
        proj = water.Projection(hub)
        wet, tile_hash = water.get_water(hub, proj, offline)
        sh.prepare(wet)
        raw = obstacles(group)
        mask = project(raw, proj)
        bounds = envelope(group)
        proof = sha(group)
        for key, before in group['input'].items():
            if before['hub_sha256'] != digest or before['tiles_sha256'] != tile_hash:
                raise ValueError('Stale water or hub source '+key)
            row = reroute(key, before, raw, mask, wet, proj, proof)
            verify_replacement(key, before, row, raw, bounds, proof)
            result[key] = row
            print(key, row['distance_nm'], 'nmi', 'replanned' if 'review_inset_m' in row else 'corroborated', flush=True)
    return result


def validated(data, name=None, original=None):
    result = {}
    for hub, group in data['evidence'].items():
        if name is not None and name != hub:
            continue
        raw, bounds, proof = obstacles(group), envelope(group), sha(group)
        for key, before in group['input'].items():
            if not key.startswith(hub+'/') or key in result:
                raise ValueError('Unexpected review key '+key)
            if original is not None and original.get(key) != before:
                raise ValueError('Original shape or source changed. Review '+key)
            row = data['records'][key]
            verify_replacement(key, before, row, raw, bounds, proof)
            result[key] = row
    if name is None and (len(result) != 27 or result.keys() != data['records'].keys()):
        raise ValueError('Incomplete inland water review')
    return result


def replacements():
    """Read the 27 independently reviewed service paths without downloading data."""
    return validated(json.loads(FILE.read_text()))


def apply(name, out):
    """Only replace a matching original path from the matching hub revision."""
    data = json.loads(FILE.read_text())
    out.update(validated(data, name, out))
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true', help='Only use the pinned local tile cache')
    parser.add_argument('--check', action='store_true', help='Require exact agreement with the original evidence')
    parser.add_argument('--file', type=Path, default=FILE)
    args = parser.parse_args()
    data = json.loads(args.file.read_text())
    records = rebuild(data, args.offline)
    if args.check:
        if records != validated(data):
            raise SystemExit('Reviewed service paths changed')
    else:
        data['records'] = records
        validated(data)
        temp = args.file.with_suffix('.json.tmp')
        temp.write_text(json.dumps(data, sort_keys=True, separators=(',', ':'), ensure_ascii=False)+'\n')
        temp.replace(args.file)
