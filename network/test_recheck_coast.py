import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import shapefile
import shapely as sh

if __package__:
    from . import recheck_coast as rc
else:
    import recheck_coast as rc


class SnapshotTest(unittest.TestCase):
    def test_river_mouth_and_island(self):
        with TemporaryDirectory() as folder:
            shore = Path(folder)/'land.shp'
            with shapefile.Writer(str(shore), shapeType=shapefile.POLYGON) as writer:
                writer.field('v', 'N')
                writer.poly([[(0, 0), (0, 5), (5, 5), (5, 0), (0, 0)]])
                writer.record(1)
            # Only row zero can use the channel. One line hits an island,
            # one grazes it and another touches the bank at its endpoint.
            water = sh.box(0, 2, 5, 4).difference(sh.box(2, 3, 3, 3.5))
            lines = [sh.LineString([(-1,y),(4,y)]) for y in [2.5,2.5,3.2,3]]
            lines.append(sh.LineString([(-1,1),(0,1)]))
            self.assertEqual(set(rc.coastal.audit(shore,lines)), set(range(5)))
            self.assertEqual(set(rc.coastal.audit(shore,lines,inland={i:water for i in [0,2,3,4]})),
                             {1,2,3,4})

    def test_split_is_not_interpolated(self):
        with TemporaryDirectory() as folder:
            path = Path(folder)/'test.json'
            s = dict(id='leg', water_parts=[[[1,2],[2,2]],[[5,2],[6,2]]])
            data = dict(routes=[], hub=dict(lines=[dict(segments=[s])]))
            path.write_text(json.dumps(data))
            line = rc.paths(path.parent)['service','leg']
            self.assertTrue(line.disjoint(sh.box(3,1,4,3)))
            s['water_path'] = [[1,2],[6,2]]
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError,'Ambiguous'):
                rc.paths(path.parent)
