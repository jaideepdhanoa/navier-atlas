"""Local links. Unit checks need no source tiles. Use local.py --offline --check
to additionally replay full water containment against the pinned release.
"""
import hashlib
import json
import unittest
from unittest.mock import patch

import mercantile
import shapely as sh

import local
import water


class LocalChecks(unittest.TestCase):
    def test_matching_requires_one_nearby_terminal_with_the_same_name(self):
        point = [0, 51]
        dock = {'point': [.006, 51], 'feature': 4}
        terminal = ('Canary Wharf', dock)
        self.assertEqual(local.match_ferry('canary wharf pier', point, [terminal])['feature'], 4)
        self.assertIsNone(local.match_ferry('other pier', point, [terminal]))
        self.assertIsNone(local.match_ferry('canary wharf pier', [1, 51], [terminal]))
        self.assertIsNone(local.match_ferry('canary wharf pier', point, [
            terminal, ('Canary Wharf', {**dock, 'feature': 5})]))

    def test_pin_cannot_move_across_land(self):
        # Pinning from outside the water to a nearby shore is allowed. A
        # detached channel, dry island, or excessive offset blocks the pin.
        origin, end = sh.Point(0, 0), sh.Point(60, 0)
        wet = sh.box(30, -30, 120, 30)
        self.assertTrue(local.same_approach(origin, end, wet))
        self.assertFalse(local.same_approach(origin, end, wet.union(sh.box(-10, -10, 10, 10))))
        self.assertFalse(local.same_approach(origin, end, wet.union(sh.box(5, -10, 10, 10))))
        self.assertFalse(local.same_approach(origin, sh.Point(101, 0), wet))

    def test_whole_path_and_tile_boundaries(self):
        origin, end = sh.Point(0, 0), sh.Point(500, 0)
        straight = sh.LineString([origin, end])
        area = sh.box(-500, -500, 1200, 500)
        island = sh.box(150, -1, 151, 1)
        self.assertFalse(local.consistent(straight.coords, straight, origin, end, area.difference(island), area))
        self.assertFalse(local.consistent(straight.coords, straight, origin, end, area, sh.box(0, -100, 510, 100)))
        self.assertTrue(local.consistent([(0, 0), (150, 40), (500, 0)], straight, origin, end,
                                         area.difference(island), area))
        self.assertFalse(local.consistent([(0, 0), (150, 490), (500, 0)], straight, origin, end, area, area))

    def test_offline_and_request_cap(self):
        tiles = {'fixture': [mercantile.Tile(i, 0, 12) for i in range(51)]}
        with patch.object(local, 'cached', return_value=False), patch.object(water.requests, 'Session') as network:
            with self.assertRaisesRegex(ValueError, 'offline'):
                local.prepare_tiles(tiles, True)
            with self.assertRaisesRegex(ValueError, 'budget'):
                local.prepare_tiles(tiles, False)
            network.assert_not_called()

    def test_public_release_links(self):
        doc = json.loads(local.OUT.read_text())
        digest, groups = local.select()
        self.assertEqual(doc['sha256'], digest)
        self.assertEqual(doc['features_sha256'], hashlib.sha256(local.FEATURES.read_bytes()).hexdigest())
        eligible = {rid: (city, a, b) for city, rows in groups.items() for rid, _, a, b, _ in rows}
        self.assertTrue(doc['links'])
        for rid, record in doc['links'].items():
            city, a, b = eligible[rid]
            self.assertEqual(city, record['city'])
            self.assertEqual(record['source'], 'OpenFreeMap/' + water.RELEASE)
            self.assertEqual(record['zoom'], 12 if city in local.HIGH else 11)
            self.assertRegex(record['tiles_sha256'], '^[0-9a-f]{64}$')
            path = record['path']
            self.assertTrue(local.audit.valid_path(path))
            self.assertEqual(record['path_sha256'], water.path_hash(path))
            self.assertEqual(record['distance_nm'], water.length_nm(path))
            self.assertLessEqual(max(record['snap_m']), local.MAX_SHIFT)
            # Local projection uses the region's central latitude. The exact
            # WGS84 offset should agree to within one metre for these markets.
            for i, (origin, point) in enumerate(((a, path[0]), (b, path[-1]))):
                fix = record.get('correction', {}).get(str(i))
                if fix:
                    self.assertLessEqual(local.recover.GEOD.inv(*origin, *fix['point'])[2], 750)
                    self.assertEqual(record['zoom'], 12)
                    self.assertTrue(fix['feature'])
                    origin = fix['point']
                self.assertLessEqual(local.recover.GEOD.inv(*origin, *point)[2], local.MAX_SHIFT+1)


if __name__ == '__main__':
    unittest.main()
