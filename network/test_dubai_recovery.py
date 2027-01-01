"""Run python -m unittest network.test_dubai_recovery. Set NAV_WATER_TEST_TILES=1 for full offline replay."""
import hashlib
import json
import os
import unittest

import shapely as sh

if __package__:
    from . import coastal, dubai, dubai_recovery as recovery, water
else:
    import coastal
    import dubai
    import dubai_recovery as recovery
    import water


class DubaiRecovery(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.projection = water.Projection(water.read_hub('dubai'))
        cls.regional, cls.fixes, cls.base = recovery.evidence(cls.projection)
        cls.land, cls.obstacles = dubai.raw.land_and_structures(cls.projection)
        cls.area = dubai.raw.extent(cls.projection).difference(sh.union_all([cls.land, cls.obstacles]))
        cls.palm = dubai.raw.palm_bridges(cls.projection)
        cls.result = json.loads(recovery.OUT.read_bytes())
        cls.baseline = json.loads(recovery.BASE.read_bytes())
        cls.links = cls.result['links']
        raw = coastal.inputs()
        cls.input_hash = hashlib.sha256(raw).hexdigest()
        cls.rows = {r['id']: r for r in json.loads(raw) if r['id'] in cls.links}
        inventory = json.loads((recovery.ROOT.parent / 'data-clean' / 'ROUTES.json').read_bytes())
        cls.inventory = {f['properties']['id']: f for f in inventory if f['properties']['id'] in cls.links}

    def test_only_previously_held_records(self):
        self.assertEqual(set(self.links), {'rn-05934d277a25', 'rn-136f9b2ba292', 'rn-af9d261fd724'})
        self.assertEqual(self.result['held'], {
            'rn-122e1872dd04': 'Revised distance needs review',
            'rn-342ac0379f02': 'Unresolved regional bridge passage',
            'rn-95437958ddd3': 'No nearby checked water approach',
        })
        for key in self.links.keys() | self.result['held'].keys():
            self.assertEqual(set(self.baseline['links'][key]), {'hold'})
        self.assertEqual(self.result['dubai_links_sha256'], coastal.digest(recovery.BASE))
        self.assertEqual(self.result['evidence_sha256'], coastal.digest(recovery.EVIDENCE))
        self.assertEqual(self.result['input_sha256'], self.input_hash)
        self.assertEqual(self.result['barriers_sha256'], dubai.barrier_hash())
        for k in ('input_sha256', 'barriers_sha256', 'tiles_sha256', 'source'):
            self.assertEqual(self.result[k], self.baseline[k])

    def test_rounded_paths_and_offsets(self):
        self.assertTrue(self.land.covers(self.base))
        self.assertGreater(self.land.distance(self.fixes[recovery.COTE]), 60)
        self.assertEqual(self.links['rn-05934d277a25']['path'][-1], self.links['rn-136f9b2ba292']['path'][0])
        self.assertEqual(self.links['rn-05934d277a25']['path'][0],
                         self.baseline['links']['rn-b24d86f72f94']['path'][-1])
        for key, record in self.links.items():
            with self.subTest(route=key):
                self.assertIs(record['terminal_review'], True)
                self.assertFalse(record.get('bridge_review'))
                self.assertEqual(record['path_sha256'], water.path_hash(record['path']))
                self.assertEqual(record['distance_nm'], water.length_nm(record['path']))
                self.assertLessEqual(record['distance_nm'], max(.5, 1.75 * water.length_nm(self.rows[key]['path'])))
                line = sh.LineString([self.projection.xy(*v) for v in record['path']])
                clearance, span = dubai.check_path(self.projection, line, self.area, self.palm, offshore=True)
                self.assertFalse(span)
                self.assertGreaterEqual(clearance, record['shore_clearance_m'])
                self.assertGreaterEqual(record['shore_clearance_m'], dubai.MIN_CLEARANCE)
                self.assertEqual(record['bridge_clearance_m'], recovery.bridge_clearance(
                    line, self.projection, self.regional))
                feature = self.inventory[key]
                for side, i in [('from', 0), ('to', -1)]:
                    raw = sh.Point(self.projection.xy(*feature['geometry']['coordinates'][i]))
                    proposal = sh.Point(self.projection.xy(*self.rows[key]['path'][i]))
                    node = feature['properties'][side]
                    anchor = self.fixes.get(node, proposal)
                    self.assertEqual(record['pier_way_ids'][i], recovery.PIERS.get(node))
                    endpoint = sh.Point(line.coords[i])
                    for field, source in [('source_offset_m', raw), ('proposal_offset_m', proposal), ('snap_m', anchor)]:
                        self.assertLessEqual(source.distance(endpoint), 100)
                        self.assertEqual(round(source.distance(endpoint), 1), record[field][i])

    def test_infinity_bridge_cannot_be_approved_as_open_water(self):
        crossing = sh.LineString([self.projection.xy(*v) for v in
                                  [(55.29428, 25.27460), (55.29440, 25.27548)]])
        self.assertTrue(self.area.contains_properly(crossing))
        self.assertTrue(self.palm.disjoint(crossing))
        self.assertTrue(self.regional.intersects(crossing))
        with self.assertRaisesRegex(ValueError, 'regional bridge'):
            recovery.bridge_clearance(crossing, self.projection, self.regional)
        outside = sh.LineString([self.projection.xy(55.09, 25.23), self.projection.xy(55.15, 25.23)])
        with self.assertRaisesRegex(ValueError, 'coverage'):
            recovery.bridge_clearance(outside, self.projection, self.regional)

    def test_regional_bridge_disclosures(self):
        records = recovery.bridge_inventory(self.projection, self.baseline['links'] | self.links)
        for name, mapping in records.items():
            self.assertEqual(self.result[name], mapping)
        regional = records['bridge_review']
        self.assertEqual({key: len(row['way_ids']) for key, row in regional.items()},
                         {'dubai/CRK-1/1': 16, 'dubai/MAR-1/1': 25, 'dubai/XFR-1/0': 41,
                          'dubai/XFR-1/1': 5, 'rn-faac84ea1206': 4})
        self.assertEqual({k for k, r in regional.items() if r['floating']}, {'dubai/CRK-1/1', 'dubai/XFR-1/0'})
        self.assertTrue(regional['dubai/XFR-1/1']['construction'])
        self.assertEqual(set(records['west_crescent']),
                         {'dubai/PLM-1/0', 'dubai/PLM-1/1', 'dubai/SIG-1/0', 'rn-c6db0ce8b6a6'})
        for row in records['west_crescent'].values():
            self.assertEqual(row['way_ids'], [87202045])
        self.assertFalse(self.links.keys() & (regional.keys() | records['west_crescent'].keys()))

    def test_floating_bridge_gap_on_both_rendered_directions(self):
        data, ways = recovery.bridge_ways(self.projection)
        floating = sh.union_all([ways[k] for k in data['bridges']['floating']])
        inventory = json.loads((recovery.ROOT / 'water.json').read_bytes())
        gaps = []
        for key, review in self.result['bridge_review'].items():
            if not review['floating']:
                self.assertFalse(set(review) & {'parts', 'parts_sha256', 'pin'})
                continue
            start, end = review['parts']
            source = inventory[key]['path']
            self.assertEqual(review['path_sha256'], water.path_hash(source))
            self.assertEqual([start[0], end[-1]], [source[0], source[-1]])
            self.assertEqual(start[:-1], source[:len(start)-1])
            self.assertEqual(end[1:], source[1-len(end):])
            self.assertEqual(review['parts_sha256'], [water.path_hash(p) for p in (start, end)])
            lines = [sh.LineString([self.projection.xy(*v) for v in p]) for p in (start, end)]
            self.assertGreater(lines[0].distance(lines[1]), 295)
            for line in lines:
                self.assertGreaterEqual(line.distance(floating), 100)
                self.assertLessEqual(line.distance(floating), 150)
                dubai.check_path(self.projection, line, self.area, self.palm, offshore=True)
            pin = sh.Point(self.projection.xy(*review['pin']))
            gap = sh.LineString([lines[0].coords[-1], lines[1].coords[0]])
            self.assertLess(pin.distance(gap.centroid), .02)
            # Joining the two display parts, even if all vertices pass, would cross the bridge.
            self.assertTrue(gap.intersects(floating))
            gaps.append([start[-1], review['pin'], end[0]])
        self.assertEqual(len(gaps), 2)
        self.assertEqual(gaps[0], gaps[1][::-1])

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable cached water tile replay')
    def test_complete_replay(self):
        self.assertEqual(recovery.build(offline=True), self.result)


if __name__ == '__main__':
    unittest.main()
