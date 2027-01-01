"""Recheck the entire Dubai coastal area, including wrongly grouped routes.

No new boarding point, price, or service is created. A path may be reused
only for identical control positions. Otherwise a new candidate is tested
against the combined water and obstacle mask with tight approach bounds.
"""
from pathlib import Path
import argparse
import hashlib
import json

import shapely as sh
import coastal
import dubai
import water

OUT=Path(__file__).with_name('dubai-links.json')

def solve(row,context):
    projection,points,original,router,built,direct=context
    k=row['id']
    ends=[sh.Point(projection.xy(*pt)) for pt in (row['path'][0],row['path'][-1])]
    keys=[next((n for n,p in original.items() if p.distance(pt)<1.0),None) for pt in ends]
    a,b=keys
    if (a,b) in direct:
        key,reverse=direct[a,b]
        record=built[key]
        if record['status']!='pass':
            return dict(hold='Service path needs review')
        path=record['path'][::-1] if reverse else record['path']
        snaps=record['snap_m'][::-1] if reverse else record['snap_m']
        return dict(path=path,path_sha256=water.path_hash(path),distance_nm=record['distance_nm'],
            snap_m=snaps,service=key,bridge_review=record.get('bridge_review'),
            shore_clearance_m=record['shore_clearance_m'])
    for i,p in enumerate(ends):
        if keys[i]:
            ends[i]=points[keys[i]]
        else:
            near,d=router.pin(p)
            if d>100:
                return dict(hold='No nearby checked water approach')
            if d>.025:
                approach=sh.LineString([p,near])
                wet=router.water.intersection(approach)
                if wet.geom_type!='LineString' or not wet.covers(near):
                    return dict(hold='Ambiguous water approach')
    # Select the seaward corridor when one end lies south of the Palm.
    x,y=row['path'][0]
    X,Y=row['path'][-1]
    offshore=min(y,Y)<25.1 and max(y,Y)>25.135
    guides=[]
    if offshore:
        guides=list(dubai.OFFSHORE)
        if max(y,Y)>25.27:
            guides+=dubai.EAST_OF_WORLD
        elif max(y,Y)>25.2 and (X if Y>y else x)<55.2:
            guides+=dubai.SOUTH_ENTRY
        if y>Y:
            guides.reverse()
    # No automatic substitution of passages through private Palm marinas.
    result=router.route(water.segment,a,b,*ends,guides=guides,offshore=offshore)
    if result['status']!='pass' or result.get('bridge_review'):
        return dict(hold='Needs a checked channel')
    if result['distance_nm']>max(.5,1.75*water.length_nm(row['path'])):
        return dict(hold='Revised distance needs review')
    return {k:result[k] for k in ['path','distance_nm','snap_m','shore_clearance_m']}|dict(
        path_sha256=water.path_hash(result['path']))

def build(offline=False):
    h=water.read_hub('dubai')
    projection=water.Projection(h)
    area,tiles=water.get_water(h,projection,offline)
    sh.prepare(area)
    g=water.WaterGraph(area,dubai.CLEARANCE)
    router=dubai.Corridors(g,projection)
    points,_=water.anchors(h,projection,offline)
    original={s['key']:sh.Point(projection.xy(s['lng'],s['lat'])) for s in h['stops']}
    built=json.loads(Path(__file__).with_name('water.json').read_bytes())
    direct={}
    for line in h['lines']:
        for i,seg in enumerate(line['segments']):
            name='dubai/'+line['id']+'/'+str(i)
            direct[seg['from'],seg['to']]=(name,False)
            direct[seg['to'],seg['from']]=(name,True)
            rec=built[name]
            if rec.get('barriers_sha256')!=dubai.barrier_hash() or rec['tiles_sha256']!=tiles:
                raise ValueError('Refresh Dubai service evidence before candidates')
    context=projection,points,original,router,built,direct
    raw=coastal.inputs()
    bounds=sh.box(*dubai.raw.BOUNDS)
    links={}
    for row in json.loads(raw):
        if not bounds.intersects(sh.LineString(row['path'])):
            continue
        try:
            result=solve(row,context)
        except ValueError as e:
            result=dict(hold=str(e))
        print(row['id'],result.get('hold',result.get('distance_nm')),flush=True)
        links[row['id']]=result
    return dict(input_sha256=hashlib.sha256(raw).hexdigest(),barriers_sha256=dubai.barrier_hash(),
                tiles_sha256=tiles,source='OpenFreeMap/'+water.RELEASE,links=links)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--offline',action='store_true')
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    d=build(args.offline)
    print(sum('path' in r for r in d['links'].values()),'of',len(d['links']),'paths')
    if args.check:
        if d!=json.loads(OUT.read_bytes()):raise SystemExit('Dubai candidate evidence changed')
    else:
        OUT.write_text(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n')
