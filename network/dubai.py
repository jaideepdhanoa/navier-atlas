"""Indicative open-water corridors for the Dubai service model.

The geometry expresses a planning preference. It does not establish clearance,
terminal access, buoyage, operating restrictions or suitability for any vessel.
"""
from functools import lru_cache
import hashlib
import math
import mercantile
import shapely as sh

if __package__:
    from . import dubai_barriers as raw
else:
    import dubai_barriers as raw

# The high-resolution coastal strip includes the seaward side of Palm Jumeirah,
# the World breakwater, the harbour entrances and the full Creek/Canal loop.
STRIP = [(10699,7007,7012),(10700,7006,7012),(10701,7001,7012),(10702,7001,7012),
         (10703,7001,7010),(10704,7001,7008),(10705,7001,7007),(10706,7001,7007),
         (10707,7001,7007),(10708,7001,7007),(10709,7002,7007),(10710,7003,7006),(10711,7004,7005)]
# Mid-water control points, never substitutions for terminals. Every sub-leg
# goes through constrained search and every final line is checked continuously.
OFFSHORE = [(55.104,25.094),(55.101,25.105),(55.100,25.118),(55.101,25.132),(55.107,25.143),
            (55.117,25.147),(55.129,25.149),(55.137,25.148)]
WEST_GAP = [(55.114,25.100),(55.114,25.1045),(55.113,25.113),(55.114,25.122)]
SOUTH_ENTRY = [(55.178,25.18),(55.1868,25.1987),(55.1792,25.204)]
EAST_OF_WORLD = [(55.181,25.17),(55.209,25.194),(55.214,25.210),(55.215,25.242),
                 (55.221,25.258),(55.253,25.277)]
GUIDES = {
    ('bluewaters','canal-1'): OFFSHORE+[(55.193,25.175)],
    ('harbour','atlantis'): WEST_GAP,
    ('bluewaters','atlantis'): WEST_GAP,
    ('bluewaters','world-islands'): OFFSHORE+SOUTH_ENTRY,
    ('harbour','world-islands'): OFFSHORE+SOUTH_ENTRY,
    ('atlantis','mina-rashid'): WEST_GAP[::-1]+OFFSHORE+EAST_OF_WORLD,
}
CLEARANCE = 32
MIN_CLEARANCE = 28
BRIDGE_NOTE = 'West Crescent bridge · clearance unverified'
def tiles():
    return [mercantile.Tile(x,y,14) for x,lo,hi in STRIP for y in range(lo,hi+1)]

def barrier_hash():
    return hashlib.sha256(raw.SNAPSHOT.read_bytes()).hexdigest()

def subtract(water, projection):
    return water.intersection(raw.extent(projection)).difference(
        raw.barriers(projection).buffer(.25,quad_segs=2))

def polygon(projection, bounds):
    left, bottom, right, top = bounds
    return sh.box(*projection.xy(left,bottom), *projection.xy(right,top))

def check_path(projection, line, area, bridges, atlantis=False, offshore=False, bypass_world=False):
    if not line.is_simple or not area.contains_properly(line):
        raise ValueError('Path crosses land, a pier, a coastal structure or missing water coverage')
    minimum=line.distance(area.boundary)
    if minimum<MIN_CLEARANCE:
        raise ValueError('Too close to a mapped bank or structure')
    bridge=line.intersection(bridges)
    if not bridge.is_empty:
        west=polygon(projection,(55.11345,25.101,55.1146,25.1028))
        if not atlantis or not west.covers(bridge):
            raise ValueError('Unresolved Palm bridge passage')
    if offshore and line.intersects(polygon(projection,(55.108,25.099,55.16,25.142))):
        raise ValueError('Through traffic must stay outside Palm Jumeirah')
    if bypass_world and line.intersects(polygon(projection,(55.135,25.196,55.207,25.253))):
        raise ValueError('Through traffic cannot cut between the World Islands')
    return round(minimum,1),not bridge.is_empty

class Corridors:
    def __init__(self, graph, projection):
        self.graph=graph
        self.pr=projection
        self.bridges=raw.palm_bridges(projection)
        self.edge=lru_cache(maxsize=512)(graph.line)
        self.guides=[]
        self.boundary=graph.water.boundary

    def pin(self, point):
        return self.graph.pin(point)

    @property
    def water(self):
        return self.graph.water

    def line(self, start, end):
        pts=[start]
        for v in self.guides:
            mid=sh.Point(self.pr.xy(*v))
            if not self.graph.body.covers(mid):
                raise ValueError('Proposed open-water corridor needs review')
            pts.append(mid)
        pts.append(end)
        path=[]
        for a,b in zip(pts,pts[1:]):
            path.extend(self.edge(a,b)[:-1])
        return [*path,end.coords[0]]

    def route(self, solver, a, b, start, end, guides=None, offshore=None):
        self.guides=guides if guides is not None else GUIDES.get((a,b),GUIDES.get((b,a),[])[::-1])
        row=solver(self,self.pr,start,end)
        if row['status']=='pass':
            line=sh.LineString([self.pr.xy(*v) for v in row['path']])
            distance,span=check_path(self.pr,line,self.water,self.bridges,'atlantis' in (a,b),
                    offshore=offshore if offshore is not None else (a,b) in {
                        ('bluewaters','canal-1'),('bluewaters','world-islands'),('world-islands','harbour')},
                    bypass_world='mina-rashid' in (a,b) and 'world-islands' not in (a,b))
            row.update(shore_clearance_m=distance,barriers_sha256=barrier_hash())
            if span:
                row.update(bridge_review=BRIDGE_NOTE)
        return row
