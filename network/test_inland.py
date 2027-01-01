"""Verify independent OSM multipolygons for the 42 inland local links.

inland.json stores exact Overpass queries, source IDs, dates and compressed
WGS84 WKB. The clipped review area is the union of each city's original paths
buffered by 0.001°, quad_segs=3. Closed water ways are filled. For water
relations, polygonize the outer rings and subtract every inner ring before
taking the union. This keeps islands and bridge pier holes in the test.
Set NAV_WATER_TEST_TILES=1 and run from network/ to replay the four changed
paths against the pinned local.py source tiles as well.
"""
import hashlib
import json
import os
import sys
from pathlib import Path
import unittest
from unittest.mock import patch

import shapely as sh

if __package__:
    from . import refine, water
else:
    import refine, water


ROOT = Path(__file__).resolve().parent


class InlandCandidates(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.evidence = json.loads((ROOT / 'inland.json').read_text())
        cls.local = json.loads((ROOT / 'local.json').read_text())['links']

    def test_exact_coverage_and_final_coordinates(self):
        data = self.evidence
        self.assertEqual(data['local_sha256'], hashlib.sha256((ROOT / 'local.json').read_bytes()).hexdigest())
        ids = [rid for group in data['groups'].values() for rid in group['ids']]
        self.assertEqual(len(set(ids)), 42)
        self.assertEqual(sorted(ids), sorted(json.loads((ROOT / 'coastal.json').read_text())['inland']))
        changed = set()
        for city, group in data['groups'].items():
            mask = refine.unpack(group['water'])
            for rid in group['ids']:
                with self.subTest(city=city, route=rid):
                    old = self.local[rid]
                    row = data['links'].get(rid, old)
                    if not mask.contains_properly(sh.LineString(old['path'])):
                        changed.add(rid)
                    self.assertTrue(mask.contains_properly(sh.LineString(row['path'])))
                    self.assertEqual(row['path_sha256'], water.path_hash(row['path']))
                    self.assertEqual(row['distance_nm'], water.length_nm(row['path']))
                    self.assertEqual(row['path'][0], old['path'][0])
                    self.assertEqual(row['path'][-1], old['path'][-1])
                    for field in ['snap_m', 'source', 'tiles_sha256', 'city', 'zoom', 'correction']:
                        self.assertEqual(row.get(field), old.get(field))
        self.assertEqual(set(data['links']), changed)
        self.assertEqual(len(changed), 4)

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable to replay cached water tiles')
    def test_rebuild_thames_inside_both_sources(self):
        # local.py also supports direct invocation from the network directory.
        with patch.object(sys, 'path', [str(ROOT), *sys.path]):
            import local
        city = 'london-thames-uk'
        links = local.select()[1][city]
        proj, wet, boundary, digest, _ = local.tile_area(links, local.tiles_for(city, links))
        mask = refine.unpack(self.evidence['groups']['london']['water'])
        combined = refine.project(mask, proj).intersection(wet)
        for rid, row in self.evidence['links'].items():
            self.assertEqual(row['tiles_sha256'], digest)
            line = refine.project(sh.LineString(self.local[rid]['path']), proj)
            a, b = sh.Point(line.coords[0]), sh.Point(line.coords[-1])
            graph = water.WaterGraph(combined, row['review_inset_m'])
            trial = water.segment(graph, proj, a, b)
            self.assertEqual(trial['path'], row['path'])
            final = refine.project(sh.LineString(row['path']), proj)
            self.assertTrue(local.consistent(final.coords, line, a, b, wet, boundary))


if __name__ == '__main__':
    unittest.main()
