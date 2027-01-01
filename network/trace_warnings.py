"""Trace source geometry warnings to the paths the site actually ships."""
from collections import Counter, defaultdict
from pathlib import Path
import argparse
import json
if __package__:
    from . import recheck_coast
else:
    import recheck_coast
from shapely import LineString
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/grok-geometry'))
from route_land_qa import evaluate_feature, load_coarse_mask, load_uae_overlay
from story_registry import collect_story_registry


def require(condition, msg):
    if not condition:
        raise ValueError(msg)


def trace(root, shore):
    require(load_coarse_mask() is not None and load_uae_overlay() is not None, 'Land masks unavailable')
    routes = json.loads((ROOT/'data-clean/ROUTES.json').read_bytes())
    stories = collect_story_registry()
    warnings = {}
    require(len({r['properties']['id'] for r in routes})==len(routes)>0, 'Missing or duplicate route IDs')
    for f in routes:
        key = f['properties']['id']
        result = evaluate_feature(f)
        if not result['qa_pass']:
            require(key not in warnings, 'Duplicate geometry warning '+key)
            warnings[key] = (f['geometry']['coordinates'], key in stories, result)
    appearances = defaultdict(list)
    city_files = sorted((root/'network/data').glob('*.json'))
    markets = json.loads((root/'network/places.json').read_bytes())['cities']
    require({c['id'] for c in markets}=={p.stem for p in city_files} and city_files, 'Incomplete city build')
    def read(rows, surface):
        for r in rows:
            if r['id'] in warnings:
                appearances[r['id']].append((surface,r.get('path')))
    for file in city_files:
        read(json.loads(file.read_bytes())['routes'],'city')
    read(json.loads((root/'network/links.json').read_bytes()),'region')
    bundles = sorted(root.rglob('atlas-data.js'))
    require(len(bundles)>1, 'Full site required')
    for file in bundles:
        prefix = 'window.ROUTES='
        raw, = (l[len(prefix):] for l in file.read_text().splitlines() if l.startswith(prefix))
        for feature in json.loads(raw.removesuffix(';')):
            key = feature['properties']['id']
            if key in warnings:
                appearances[key].append(('audience',feature['geometry']['coordinates']))
    lines, keys = [], []
    totals, rows = defaultdict(Counter), []
    for key,(coords,story,qa) in warnings.items():
        shown = [(kind, path) for kind,path in appearances[key] if path]
        same = [kind for kind,path in shown if path==coords or path==coords[::-1]]
        state = 'source' if same else 'changed' if shown else 'withheld' if appearances[key] else 'excluded'
        if shown:
            path = shown[0][1]
            require('city' in {kind for kind,_ in shown}, 'Untracked audience path '+key)
            require(all(other==path for _,other in shown), 'Conflicting output paths '+key)
            require(not story or not same, 'Original flagged story line '+key)
            keys.append(key)
            lines.append(LineString(path))
        totals['story' if story else 'mesh'][state] += 1
        rows.append(dict(id=key,story=story,result=state,display=sorted({kind for kind,path in shown}),
                         land_km=qa['interior_land_km'],detour=qa['detour_ratio']))
    # This smaller set must clear the raw polygons without ANY water override.
    if lines:
        for projection in (lines,list(recheck_coast.plotted(lines))):
            hits = recheck_coast.coastal.audit(shore,projection)
            require(not hits, 'Review land contacts '+str([keys[i] for i in hits]))
    return dict(cities=len(city_files),bundles=len(bundles),routes=len(routes),
                source='OpenStreetMap contributors / ODbL',
                shape_sha256=recheck_coast.coastal.digest(shore),
                index_sha256=recheck_coast.coastal.digest(shore.with_suffix('.shx')),
                tested_in_both_projections=len(lines),summary=totals,rows=rows)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist',type=Path)
    parser.add_argument('shore',type=Path)
    parser.add_argument('--details',action='store_true',help='Include each warning for private review')
    args = parser.parse_args()
    result = trace(args.dist,args.shore)
    if not args.details:
        result.pop('rows')
    print(json.dumps(result,indent=2))
