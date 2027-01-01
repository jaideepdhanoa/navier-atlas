"""Audit the final explorer lines on an independent OSM coastline snapshot.

Read-only. Run network/verify.mjs first to check the build against the
release inputs. Split services stay split. Allow an inland contact only
inside that exact record's reviewed water polygon. Never refresh evidence.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import shapely as sh
from pyproj import Transformer

if __package__:
    from . import coastal, refine
else:
    import coastal, refine

ROOT = Path(__file__).parent


def load(path):
    return json.loads(path.read_bytes())


def paths(data):
    rows = {}
    for file in sorted(data.glob('*.json')):
        market = load(file)
        for r in market['routes']:
            if r.get('path'):
                key = ('candidate', r['id'])
                line = sh.LineString(r['path'])
                if key in rows and not rows[key].equals_exact(line, 0):
                    raise ValueError('Conflicting copies of ' + r['id'])
                rows[key] = line
        for line in (market.get('hub') or {}).get('lines', []):
            for s in line['segments']:
                if s.get('water_parts'):
                    if s.get('water_path') or len(s['water_parts']) != 2:
                        raise ValueError('Ambiguous split ' + s['id'])
                    path = sh.MultiLineString(s['water_parts'])
                elif s.get('water_path'):
                    path = sh.LineString(s['water_path'])
                elif s.get('schematic'):
                    continue
                else:
                    raise ValueError('Unexplained missing segment ' + s['id'])
                key = ('service', s['id'])
                if key in rows:
                    raise ValueError('Repeated service leg ' + s['id'])
                rows[key] = path
    return rows


def inland_masks():
    result = {}
    for name, source, ids, geom, kind in [
        ('inland.json', 'groups', 'ids', 'water', 'candidate'),
        ('refined.json', 'evidence', 'input', 'inland', 'service'),
    ]:
        for group in load(ROOT / name)[source].values():
            mask = refine.unpack(group[geom])
            for key in group[ids]:
                if (kind, key) in result:
                    raise ValueError('Duplicate inland key ' + key)
                result[kind, key] = mask
    return result


def contact_check(lines, keys, shore, masks):
    raw = coastal.audit(shore, lines)
    # Subtract each record's own water polygon before intersecting the
    # complete lines. No distance tolerance, buffer or terminal apron.
    subset = list(raw)
    scoped = {i: masks[keys[k]] for i, k in enumerate(subset) if keys[k] in masks}
    filtered = coastal.audit(shore, [lines[k] for k in subset], inland=scoped) if raw else {}
    conflicts = sorted(keys[subset[i]] for i in filtered)
    return dict(water_contacts=dict(Counter(keys[i][0] for i in raw if keys[i] not in conflicts)),
                conflicts=conflicts)


def plotted(lines):
    fwd = Transformer.from_crs(4326, 3857, always_xy=True)
    rev = Transformer.from_crs(3857, 4326, always_xy=True)
    for line in lines:
        projected = sh.transform(line, fwd.transform, interleaved=False)
        yield sh.transform(sh.segmentize(projected, 100), rev.transform, interleaved=False)


def run(data, shore, expected):
    records = paths(data)
    keys = list(records)
    counts = dict(Counter(kind for kind, key in keys))
    if counts != expected:
        raise ValueError(f'Expected {expected}, found {counts}. Reconcile coverage first.')
    masks = inland_masks()
    lines = list(records.values())
    return dict(source='OpenStreetMap contributors / ODbL',
                shape_sha256=coastal.digest(shore), index_sha256=coastal.digest(shore.with_suffix('.shx')),
                tested=counts, raw=contact_check(lines, keys, shore, masks),
                web_mercator=contact_check(list(plotted(lines)), keys, shore, masks))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('shore', type=Path)
    parser.add_argument('--dist', type=Path, default=Path('_dist'))
    parser.add_argument('--candidates', type=int, default=507)
    parser.add_argument('--services', type=int, default=166)
    args = parser.parse_args()
    report = run(args.dist / 'network/data', args.shore,
                 {'candidate': args.candidates, 'service': args.services})
    print(json.dumps(report, indent=2))
    if report['raw']['conflicts'] or report['web_mercator']['conflicts']:
        raise SystemExit(1)
