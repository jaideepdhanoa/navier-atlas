"""Offline Dubai route checks. Run python -m unittest network.test_dubai.

The default checks use committed shoreline and structure ways. Set
NAV_WATER_TEST_TILES=1 to also replay the pinned OpenFreeMap tiles offline.
"""
import hashlib
import json
import os
from pathlib import Path
import unittest

import shapely as sh

if __package__:
    from . import coastal, dubai, water
else:
    import coastal
    import dubai
    import water


ROOT = Path(__file__).resolve().parent
WEST_SPANS = {'dubai/PLM-1/0', 'dubai/PLM-1/1', 'dubai/SIG-1/0', 'rn-c6db0ce8b6a6'}


class DubaiRoutes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.hub = water.read_hub('dubai')
        cls.projection = water.Projection(cls.hub)
        cls.land, cls.structures = dubai.raw.land_and_structures(cls.projection)
        cls.bridges = dubai.raw.palm_bridges(cls.projection)
        cls.extent = dubai.raw.extent(cls.projection)
        for shape in (cls.land, cls.structures, cls.bridges):
            sh.prepare(shape)
        services = json.loads((ROOT / 'water.json').read_bytes())
        cls.services = {k: v for k, v in services.items() if k.startswith('dubai/')}
        cls.evidence = json.loads((ROOT / 'dubai-links.json').read_bytes())
        cls.links = cls.evidence['links']
        cls.accepted = {k: v for k, v in cls.links.items() if v.get('path')}
        cls.records = cls.services | cls.accepted
        # Reconstruct the browser's rounded vertices in local Web Mercator.
        # Every test below uses continuous segments between those vertices.
        cls.lines = {k: sh.LineString([cls.projection.xy(*p) for p in r['path']])
                     for k, r in cls.records.items()}

    def test_complete_service_and_candidate_inventory(self):
        segments = {f"dubai/{line['id']}/{i}" for line in self.hub['lines']
                    for i in range(len(line['segments']))}
        self.assertEqual(len(segments), 11)
        self.assertEqual(set(self.services), segments)
        self.assertEqual(self.evidence['barriers_sha256'], dubai.barrier_hash())
        self.assertEqual(self.evidence['source'], 'OpenFreeMap/' + water.RELEASE)
        for key, row in self.services.items():
            self.assertEqual(row['status'], 'pass', key)
            self.assertEqual(row['zoom'], 14, key)
            for field in ('source', 'tiles_sha256', 'barriers_sha256'):
                self.assertEqual(row[field], self.evidence[field], key)
        # Check spatial coverage regardless of the city attributed to a route.
        raw = coastal.inputs()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), self.evidence['input_sha256'])
        box = sh.box(*dubai.raw.BOUNDS)
        expected = {r['id'] for r in json.loads(raw) if box.intersects(sh.LineString(r['path']))}
        self.assertEqual(set(self.links), expected)
        self.assertEqual(len(self.links), 55)
        self.assertEqual(len(self.accepted), 13)
        for key, row in self.links.items():
            if key not in self.accepted:
                self.assertEqual(set(row), {'hold'}, key)
                self.assertTrue(row['hold'], key)
                continue
            self.assertNotIn('hold', row, key)
            if row.get('service'):
                original = self.services[row['service']]['path']
                self.assertIn(row['path'], (original, original[::-1]), key)

    def test_projected_paths_avoid_land_and_coastal_structures(self):
        for key, line in self.lines.items():
            with self.subTest(route=key):
                row = self.records[key]
                self.assertEqual(row['path_sha256'], water.path_hash(row['path']))
                self.assertEqual(row['distance_nm'], water.length_nm(row['path']))
                self.assertTrue(line.is_simple)
                self.assertTrue(self.extent.contains_properly(line))
                self.assertTrue(self.land.disjoint(line))
                self.assertTrue(self.structures.disjoint(line))
                self.assertGreaterEqual(row['shore_clearance_m'], 28)
                # The tile mask may be stricter than either raw obstacle layer.
                for obstacle in (self.land, self.structures):
                    self.assertGreaterEqual(line.distance(obstacle) + .05, row['shore_clearance_m'])

    def test_palm_trunk_and_through_routes(self):
        trunk = dubai.polygon(self.projection, (55.127, 25.097, 55.155, 25.123))
        palm = dubai.polygon(self.projection, (55.108, 25.099, 55.16, 25.142))
        world = dubai.polygon(self.projection, (55.135, 25.196, 55.207, 25.253))
        for key, line in self.lines.items():
            self.assertTrue(trunk.disjoint(line), key)
            if key not in WEST_SPANS:
                self.assertTrue(palm.disjoint(line), key)
            if key in {'dubai/SIG-1/0', 'rn-7617fc7640c4', 'rn-a50e709072a9'}:
                self.assertTrue(world.disjoint(line), key)

    def test_only_flagged_atlantis_approaches_use_the_west_bridge(self):
        west = dubai.polygon(self.projection, (55.11345, 25.101, 55.1146, 25.1028))
        spans = {k for k, line in self.lines.items() if self.bridges.intersects(line)}
        flagged = {k for k, row in self.records.items() if row.get('bridge_review')}
        self.assertEqual(spans, WEST_SPANS)
        self.assertEqual(flagged, spans)
        for key in spans:
            line = self.lines[key]
            self.assertTrue(west.covers(line.intersection(self.bridges)), key)
            self.assertEqual(self.records[key]['bridge_review'], 'West Crescent bridge · clearance unverified')
            # The same western crossing is forbidden for a through service.
            with self.assertRaisesRegex(ValueError, 'bridge'):
                dubai.check_path(self.projection, line, line.buffer(100), self.bridges)
        # Isolate the bridge rule from the shoreline rule. Even an Atlantis
        # service is rejected if its path crosses a different Palm bridge.
        p = self.bridges.difference(west).representative_point()
        crossing = sh.LineString([(p.x - 50, p.y), (p.x + 50, p.y)])
        with self.assertRaisesRegex(ValueError, 'bridge'):
            dubai.check_path(self.projection, crossing, crossing.buffer(100), self.bridges, atlantis=True)

    def test_clear_endpoints_do_not_authorize_shortcuts(self):
        # Both chords start and finish on water. The first crosses Palm land.
        # The second crosses a Creek structure missed by a land-only check.
        for key, obstacle in [('dubai/MAR-1/0', self.land), ('rn-b24d86f72f94', self.structures)]:
            line = self.lines[key]
            chord = sh.LineString([line.coords[0], line.coords[-1]])
            self.assertTrue(obstacle.disjoint(chord.boundary), key)
            self.assertGreater(chord.intersection(obstacle).length, 10, key)
            if key == 'rn-b24d86f72f94':
                self.assertTrue(self.land.disjoint(chord))
            with self.assertRaisesRegex(ValueError, 'crosses'):
                dubai.check_path(self.projection, chord, self.extent.difference(obstacle), self.bridges)

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable cached water tile replay')
    def test_full_tile_containment_and_reported_clearance(self):
        area, digest = water.get_water(self.hub, self.projection, offline=True)
        self.assertEqual(digest, self.evidence['tiles_sha256'])
        sh.prepare(area)
        for key, line in self.lines.items():
            with self.subTest(route=key):
                clearance, span = dubai.check_path(self.projection, line, area, self.bridges,
                                                    atlantis=key in WEST_SPANS)
                self.assertEqual(span, key in WEST_SPANS)
                self.assertEqual(clearance, self.records[key]['shore_clearance_m'])


if __name__ == '__main__':
    unittest.main()
