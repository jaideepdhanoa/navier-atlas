"""Rebuild the fail-closed route index. Requires basemap-data-hires==2.0.0,
numpy and shapely>=2. No secrets, browser or external credentials required.
Full-resolution GSHHS screening tests whole lines, including terminal legs.
A pass is an indicative coastline screen, never a certificate of navigation.
"""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
import numpy as np
import shapely as geo
from mpl_toolkits import basemap_data

BASE = Path(__file__).resolve().parents[1]
ROUTES = BASE / 'data-clean/ROUTES.json'
OUT = BASE / 'network/coast.json'


def valid_path(path):
    if not isinstance(path, list) or len(path) < 2:
        return False
    try:
        a = np.asarray(path, dtype=float)
        return bool(a.shape == (len(path), 2) and np.all(np.isfinite(a))
                    and abs(a[:, 0]).max() <= 180 and abs(a[:, 1]).max() <= 85
                    and abs(np.diff(a[:, 0])).max() < 180 and np.any(np.diff(a, axis=0)))
    except (TypeError, ValueError):
        return False


def audit(lines):
    source = next(Path(p) for p in basemap_data.__path__ if (Path(p) / 'gshhs_f.dat').exists())
    points = np.memmap(source/'gshhs_f.dat', dtype='<f4', mode='r').reshape(-1, 2)
    tree = geo.STRtree(lines)
    conflicts = np.zeros(len(lines), dtype=bool)
    tested = 0
    for row in (source/'gshhsmeta_f.dat').read_text().splitlines():
        level, _, count, _, _, start, size, _ = row.split()
        # Conservative ocean test. Inland waters require a local water source.
        if level != '1' or int(count) < 3:
            continue
        vertices = points[int(start)//8:(int(start)+int(size))//8]
        if len(vertices) != int(count):
            raise ValueError("Incomplete coastline")
        candidates = tree.query(geo.box(*vertices.min(0), *vertices.max(0)))
        candidates = candidates[~conflicts[candidates]]
        if not len(candidates):
            continue
        polygon = geo.Polygon(vertices)
        if not geo.is_valid(polygon):
            polygon = geo.make_valid(polygon)
        geo.prepare(polygon)
        conflicts[candidates] |= geo.intersects(polygon, lines[candidates])
        tested += 1
    if not tested:
        raise RuntimeError("No land coverage")
    return conflicts


def withheld(p):
    return (p.get('_quarantine') or p.get('render_hidden') or p.get('relevance') == 'hide'
            or p.get('aspirational') or p.get('partner_overlay') or p.get('_qa_land_flag')
            or p.get('_link_status') == 'roadmap' or not p.get('from') or not p.get('to'))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    raw = ROUTES.read_bytes()
    routes = json.loads(raw)
    if isinstance(routes, dict):
        routes = routes['features']
    ids = [r['properties']['id'] for r in routes]
    assert len(set(ids)) == len(ids) and None not in ids
    valid = {}
    for i, item in enumerate(routes):
        geom = item.get('geometry') or {}
        xy = geom.get('coordinates')
        if geom.get('type') == 'LineString' and valid_path(xy):
            valid[i] = geo.LineString(xy)
    # Include known controls. No rectangle exemptions or clip-at-berth rules.
    land, sea = geo.LineString([(55.5,25.0),(55.49,25.01)]), geo.LineString([(-33,0),(-32.9,0)])
    results = audit(np.asarray([land, sea, *valid.values()]))
    if not results[0] or results[1]:
        raise RuntimeError('Coastline control failed')
    crossings = {i for i,hit in zip(valid, results[2:]) if hit}
    flags = ''.join('X' if i not in valid else 'L' if i in crossings else 'H'
                    if withheld(r['properties']) else 'P' for i,r in enumerate(routes))
    if 'rn-67e208120153' in ids:
        assert flags[ids.index('rn-67e208120153')] != 'P'
    payload = dict(source='GSHHS full / basemap-data-hires 2.0.0',
                   sha256=hashlib.sha256(raw).hexdigest(), flags=flags)
    print(len(routes), dict(Counter(flags)))
    if args.check:
        if payload != json.loads(OUT.read_text()):
            raise SystemExit('Rebuild coastline index and inspect changes')
    else:
        OUT.write_text(json.dumps(payload)+'\n')


if __name__ == '__main__':
    main()
