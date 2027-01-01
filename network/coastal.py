"""Recheck every drawable candidate against full-resolution OSM land.
Input: https://osmdata.openstreetmap.de/download/land-polygons-split-4326.zip
The ODbL data in the recorded replay are dated 2026-12-30T13:00:00Z.
Run with the unzipped .shp and its adjacent .shx/.dbf.
"""
import numpy as np, shapely as sh, shapefile, json, hashlib
from pathlib import Path
from collections import defaultdict
import argparse,subprocess
def audit(path,lines,*,inland=None):
 # Use the record index and WGS84 envelopes to avoid decoding 880k
 # polygons into memory. Test every intersecting candidate against the
 # actual polygon including its interior rings, never a sample of points.
 shape=path.with_suffix('.shp')
 idx=path.with_suffix('.shx')
 src=np.memmap(shape,dtype=np.uint8,mode='r')
 rec=np.memmap(idx,dtype='>i4',mode='r',offset=100).reshape(-1,2).astype(np.int64)
 offsets=rec[:,0]*2
 if offsets[-1]+rec[-1,1]*2+8!=len(src):raise ValueError('Incomplete shapefile')
 coords=(offsets[:,None]+12+np.arange(32)[None,:])
 bbox=src[coords].view('<f8').reshape(-1,4)
 tree=sh.STRtree(lines)
 hits=defaultdict(list)
 sf=shapefile.Reader(str(shape))
 for start in range(0,len(rec),25000):
  x,y=tree.query(sh.box(*bbox[start:start+25000].T))
  candidates=defaultdict(list)
  for j,i in zip(x,y):candidates[int(j)+start].append(int(i))
  for j,c in candidates.items():
   land=sh.geometry.shape(sf.shape(j).__geo_interface__)
   if not land.is_valid:land=sh.make_valid(land)
   sh.prepare(land)
   for i in c:
    if land.intersects(lines[i]):
     # Cut only the reviewed water polygon for this precise record.
     # A river mouth can be an edge of both polygons. Intersecting
     # the line first would turn that shared edge into a false contact.
     obstacle=land if inland is None or i not in inland else land.difference(inland[i])
     contact=obstacle.intersection(lines[i])
     if not contact.is_empty:
      hits[i].append(contact)
 return {i:sh.union_all(pieces) for i,pieces in hits.items()}

ROOT = Path(__file__).resolve().parent
OUT = ROOT/'coastal.json'

def inputs():
    script="import {proposals} from './preliminary.mjs';process.stdout.write(JSON.stringify(proposals()))"
    return subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT)

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def rebuild(path):
    buf=inputs()
    rows=json.loads(buf)
    lines=[sh.LineString(r['path']) for r in rows]
    hits=audit(path,lines)
    # Inland water bodies are filled as land by this coastline product.
    # Keep only locally solved paths completely enclosed in the mapped
    # inland region. Mixed results outside an approved port are withheld.
    inland=[]
    rejected=[]
    for i,hit in hits.items():
        if rows[i]['local'] and lines[i].difference(hit).length<1e-10:
            inland.append(rows[i]['id'])
        else:
            rejected.append(rows[i]['id'])
    return dict(source='OpenStreetMap contributors / ODbL / land-polygons-split-4326',
        osm_sha256=digest(path),index_sha256=digest(path.with_suffix('.shx')),
        input_sha256=hashlib.sha256(buf).hexdigest(),count=len(rows),
        inland=sorted(inland),rejected=sorted(rejected))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('path',type=Path)
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    result=rebuild(args.path)
    print(result['count'],'paths;',len(result['rejected']),'conflicts;',len(result['inland']),'locally mapped inland paths')
    if args.check:
        if result!=json.loads(OUT.read_text()):
            raise SystemExit('Coastal evidence has changed')
    else:
        OUT.write_text(json.dumps(result,sort_keys=True,separators=(',',':'))+'\n')
