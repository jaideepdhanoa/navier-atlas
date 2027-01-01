"""Check each old harbour conflict, the repaired route and shared approaches."""
import json
import os
from pathlib import Path
import unittest

import shapely as sh

if __package__:
    from . import refine, service_structures as structures, water
else:
    import refine
    import service_structures as structures
    import water


class HarbourTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        evidence = json.loads(structures.FILE.read_text())
        cls.groups, cls.rows = evidence['groups'], evidence['records']
        cls.published = json.loads(structures.FILE.with_name('water.json').read_text())

    def test_every_conflict_is_reproduced_and_removed(self):
        self.assertEqual(self.groups.keys(), structures.HUBS)
        self.assertEqual({k for group in self.groups.values() for k in group['input']}, self.rows.keys())
        self.assertEqual(len(self.rows), 21)
        self.assertEqual(sum(r['distance_review'] for r in self.rows.values()), 13)
        refined = refine.replacements()
        moved = {}
        for name, group in self.groups.items():
            proj = water.Projection(water.read_hub(name))
            land, mask = refine.unpack(group['land']), refine.unpack(group['structures'])
            for ident, old in group['input'].items():
                with self.subTest(leg=ident):
                    row = self.rows[ident]
                    self.assertEqual(row, self.published[ident])
                    if ident in refined:
                        self.assertEqual(old, refined[ident])
                    self.assertEqual(row['barriers_sha256'], refine.sha(group))
                    self.assertEqual(row['path_sha256'], water.path_hash(row['path']))
                    self.assertEqual(row['distance_nm'], water.length_nm(row['path']))
                    for field in ['tiles_sha256', 'hub_sha256', 'source', 'zoom', 'status']:
                        self.assertEqual(row[field], old[field])
                    self.assertLessEqual(max(row['snap_m']), water.MAX_SNAP)
                    before = refine.project(sh.LineString(old['path']), proj)
                    after = refine.project(sh.LineString(row['path']), proj)
                    self.assertGreater(row['prior_structure_m'], 0)
                    self.assertEqual(round(before.intersection(mask).length, 2), row['prior_structure_m'])
                    self.assertTrue(after.is_simple)
                    self.assertGreaterEqual(sh.Point(after.coords[0]).distance(sh.Point(after.coords[-1])), 20)
                    self.assertTrue(mask.disjoint(after))
                    self.assertTrue(land.disjoint(after))
                    self.assertGreater(row['shore_clearance_m'], 0)
                    self.assertEqual(row['shore_clearance_m'], round(min(after.distance(mask), after.distance(land)), 2))
                    for n, fix in row.get('correction', {}).items():
                        self.assertEqual(moved.setdefault(n, fix), fix)
                        self.assertEqual(row['terminal_review'], structures.REVIEW)
                        self.assertEqual(fix['terminal_review'], structures.REVIEW)
                        self.assertLessEqual(fix['shift_m'], 30)
                        self.assertLessEqual(fix['displacement_m'], water.MAX_SNAP)
        self.assertEqual(set(moved), {'central-wharf', 'fan-pier', 'glorietta-bay', 'broadway-pier'})

    def test_station_joins_and_original_approach_offsets(self):
        for name in self.groups:
            hub = water.read_hub(name)
            proj = water.Projection(hub)
            source = {s['key']: sh.Point(proj.xy(s['lng'], s['lat'])) for s in hub['stops']}
            pins = {}
            for line in hub['lines']:
                for i, s in enumerate(line['segments']):
                    ident = f"{name}/{line['id']}/{i}"
                    row = self.published[ident]
                    if row['status'] != 'pass':
                        continue
                    for j, n in enumerate([s['from'], s['to']]):
                        pos = row['path'][-j]
                        self.assertEqual(pins.setdefault(n, pos), pos)
                        if ident not in self.rows:
                            continue
                        self.assertAlmostEqual(source[n].distance(sh.Point(proj.xy(*pos))),
                                               row['snap_m'][j], delta=.07)
                        prior = self.groups[name]['input'][ident]['path'][-j]
                        if prior != pos:
                            fix = row['correction'][n]
                            self.assertEqual(fix['prior_approach'], prior)
                            self.assertEqual(fix['point'], pos)
                            self.assertEqual(fix['displacement_m'], row['snap_m'][j])

    def test_reject_changed_input(self):
        records = dict(self.groups['seattle']['input'])
        records.pop('seattle/SND-2/0')
        with self.assertRaisesRegex(ValueError, 'Changed original service'):
            structures.apply(water.read_hub('seattle'), records, None, None, None)

    @unittest.skipUnless(os.environ.get('NAV_COAST_SHP'), 'Provide the global OSM coastline for direct checks')
    def test_boston_inland_exception_is_locally_bounded(self):
        if __package__:
            from . import coastal
        else:
            import coastal
        lines = [sh.LineString(r['path']) for r in self.rows.values()]
        hits = coastal.audit(Path(os.environ['NAV_COAST_SHP']), lines)
        self.assertEqual({list(self.rows)[i] for i in hits}, {'boston/BOS-5/0'})
        inland = refine.unpack(json.loads(refine.FILE.read_text())['evidence']['boston']['inland'])
        self.assertTrue(all(inland.covers(part) for part in hits.values()))

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable pinned offline tile replay')
    def test_independent_replay(self):
        for name, group in self.groups.items():
            hub = water.read_hub(name)
            proj = water.Projection(hub)
            wet, digest = water.get_water(hub, proj, offline=True)
            sh.prepare(wet)
            records = {**self.published, **group['input']}
            structures.apply(hub, records, wet, proj, digest)
            for ident in group['input']:
                self.assertEqual(records[ident], self.rows[ident])


if __name__ == '__main__':
    unittest.main()
