"""Offline checks for the provisional UAE approaches and their source limits."""
import json
import unittest

import shapely as sh

if __package__:
    from . import refine, uae_approaches as uae, water
else:
    import refine
    import uae_approaches as uae
    import water


class ProvisionalPierTests(unittest.TestCase):
    def test_review_limited_to_two_identified_piers(self):
        published = json.loads(uae.FILE.with_name('water.json').read_text())
        data = json.loads(uae.FILE.read_text())
        keys = {'abu-dhabi/COR-1/0', 'abu-dhabi/COR-1/1', 'ras-al-khaimah/SPN-1/2', 'ras-al-khaimah/NTH-1/0'}
        self.assertEqual(set(data['records']), keys)
        self.assertEqual({k for k, row in published.items() if row.get('terminal_review') == uae.TERMINAL_REVIEW}, keys)
        self.assertEqual(published['ras-al-khaimah/SPN-1/0']['status'], 'hold')
        for name, key, way in [('abu-dhabi', 'lulu', 1276783183), ('ras-al-khaimah', 'qawasim-1', 934153195)]:
            group = data['groups'][name]
            self.assertIn(way, group['way_ids'])
            proj = water.Projection(water.read_hub(name))
            land, structures = refine.unpack(group['land']), refine.unpack(group['structures'])
            fix = group['correction']
            self.assertIn(f'https://www.openstreetmap.org/way/{way}', fix['sources'])
            self.assertGreater(fix['displacement_m'], 1000)
            self.assertLess(sh.Point(proj.xy(*fix['point'])).distance(structures), 2)
            for ident, original in group['input'].items():
                row = data['records'][ident]
                self.assertEqual(published[ident], row)
                self.assertEqual(row['barriers_sha256'], refine.sha(group))
                self.assertEqual(original['status'], 'hold')
                self.assertEqual(row['status'], 'pass')
                self.assertEqual(row['terminal_review'], uae.TERMINAL_REVIEW)
                self.assertEqual(row['correction'], {key: fix})
                self.assertEqual(fix['terminal_review'], uae.TERMINAL_REVIEW)
                for field in ['source', 'zoom', 'hub_sha256', 'tiles_sha256']:
                    self.assertEqual(row[field], original[field])
                line = refine.project(sh.LineString(row['path']), proj)
                self.assertTrue(land.disjoint(line))
                self.assertTrue(structures.disjoint(line))
                self.assertEqual(round(min(land.distance(line), structures.distance(line)), 2),
                                 row['shore_clearance_m'])

    def test_changed_source_requires_fresh_review(self):
        group = json.loads(uae.FILE.read_text())['groups']['abu-dhabi']
        hub = water.read_hub('abu-dhabi')
        next(s for s in hub['stops'] if s['key'] == 'lulu')['lng'] += .0001
        with self.assertRaisesRegex(ValueError, 'Stale provisional pier'):
            uae.calculate(hub, group, {}, None, None, None)


if __name__ == '__main__':
    unittest.main()
