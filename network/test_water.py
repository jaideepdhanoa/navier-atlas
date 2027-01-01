"""Run with python -m unittest network.test_water from the repository root."""
import hashlib
import json
import os
from pathlib import Path
import unittest
from unittest.mock import patch

import shapely as sh

if __package__:
    from . import water
else:
    import water


class SolverTests(unittest.TestCase):
    def setUp(self):
        self.proj = water.Projection({'stops': [{'lat': 0}]})

    def test_intervening_island_and_final_rounding(self):
        # Both endpoints and the midpoint could be water on a bridged straight line.
        outer = sh.box(0, 0, 4000, 1600)
        island = sh.box(1100, 400, 1450, 1200)
        coast = outer.difference(island)
        graph = water.WaterGraph(coast)
        start, end = sh.Point(40, 850), sh.Point(3950, 850)
        row = water.segment(graph, self.proj, start, end)
        self.assertEqual(row['status'], 'pass')
        line = sh.LineString([self.proj.xy(*x) for x in row['path']])
        self.assertFalse(line.intersects(island))
        self.assertTrue(coast.contains_properly(line))
        self.assertLess(line.length, 4400, 'Do not route via faraway triangle midpoints')
        self.assertGreater(len(row['path']), 2)

    def test_disconnected_water_has_no_fallback_line(self):
        area = sh.MultiPolygon([sh.box(0, 0, 1000, 1000), sh.box(1020, 0, 2020, 1000)])
        graph = water.WaterGraph(area)
        row = water.segment(graph, self.proj, sh.Point(500, 500), sh.Point(1700, 500))
        self.assertEqual(row['status'], 'hold')
        self.assertIn('No connected', row['reason'])
        self.assertEqual(row['path'], [])

    def test_approach_moves_pin_only_within_limit(self):
        graph = water.WaterGraph(sh.box(0, 0, 2000, 2000))
        start, end = sh.Point(-100, 1000), sh.Point(1000, 1000)
        row = water.segment(graph, self.proj, start, end)
        self.assertEqual(row['status'], 'pass')
        self.assertEqual(row['snap_m'], [110.0, 0.0])
        self.assertGreater(self.proj.xy(*row['path'][0])[0], 0)
        row = water.segment(graph, self.proj, sh.Point(-250, 1000), end)
        self.assertEqual(row['status'], 'hold')
        self.assertFalse(row['path'])

    def test_final_crossing_rejected_even_if_solver_reports_a_path(self):
        coast = sh.box(0, 0, 1000, 1000).difference(sh.box(500, 300, 501, 700))
        graph = water.WaterGraph(coast)
        a, b = sh.Point(100, 500), sh.Point(900, 500)
        with patch.object(graph, 'line', return_value=[(100, 500), (900, 500)]):
            row = water.segment(graph, self.proj, a, b)
        self.assertEqual(row['status'], 'hold')
        self.assertFalse(row['path'])

    def test_no_implicit_open_sea_on_missing_coverage(self):
        hub = water.read_hub('dubai')
        with patch.object(water, 'fetch', return_value=b''):
            with self.assertRaisesRegex(ValueError, 'No water polygon'):
                water.get_water(hub, water.Projection(hub))

    def test_correction_is_scoped_to_original_stop(self):
        hub = {'id': 'dubai', 'stops': [{'key': 'al-seef', 'lat': 25.27, 'lng': 55.31}]}
        points, fixes = water.anchors(hub, self.proj, offline=True)
        self.assertEqual(fixes, {})
        self.assertEqual(self.proj.lnglat(*points['al-seef'].coords[0]), [55.31, 25.27])


class ManifestTests(unittest.TestCase):
    def test_inventory_source_hash_and_endpoint_consistency(self):
        data = json.loads(Path(water.__file__).with_name('water.json').read_text())
        for file in water.HUBS.glob('*/hub.json'):
            raw = file.read_bytes()
            hub = json.loads(raw)
            pins = {}
            for line in hub['lines']:
                for i, s in enumerate(line['segments']):
                    key = f"{hub['id']}/{line['id']}/{i}"
                    row = data.pop(key)
                    self.assertEqual(row['hub_sha256'], hashlib.sha256(raw).hexdigest(), key)
                    self.assertEqual(row['source'], 'OpenFreeMap/' + water.RELEASE)
                    self.assertEqual(row['path_sha256'], water.path_hash(row['path']), key)
                    if row['status'] == 'hold':
                        self.assertEqual(row['path'], [], key)
                        self.assertTrue(row['reason'])
                        continue
                    self.assertEqual(row['status'], 'pass', key)
                    self.assertLessEqual(max(row['snap_m']), water.MAX_SNAP, key)
                    self.assertEqual(row['distance_nm'], water.length_nm(row['path']))
                    self.assertTrue(sh.LineString(row['path']).is_simple, key)
                    for node, xy in [(s['from'], row['path'][0]), (s['to'], row['path'][-1])]:
                        self.assertEqual(pins.setdefault(node, xy), xy, key)
            if hub['id'] == 'dubai':
                self.assertEqual(len(pins), len(hub['stops']))
                self.assertEqual(pins['al-seef'], [55.3101473, 25.2603346])
        self.assertEqual(data, {})

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable for an offline polygon replay')
    def test_every_published_path_against_tiles(self):
        data = json.loads(Path(water.__file__).with_name('water.json').read_text())
        for file in sorted(water.HUBS.glob('*/hub.json')):
            hub = json.loads(file.read_text())
            proj = water.Projection(hub)
            coast, digest = water.get_water(hub, proj, offline=True)
            sh.prepare(coast)
            for key, row in data.items():
                if key.split('/')[0] != hub['id']:
                    continue
                self.assertEqual(digest, row['tiles_sha256'])
                if row['status'] == 'pass':
                    line = sh.LineString([proj.xy(*x) for x in row['path']])
                    self.assertTrue(coast.contains_properly(line), key)


if __name__ == '__main__':
    unittest.main()
