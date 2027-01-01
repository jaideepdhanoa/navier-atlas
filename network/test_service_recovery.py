"""Verify terminal evidence, rounded linework, service assumptions and replay."""
import copy
import json
import os
from pathlib import Path
import unittest

import shapely as sh

if __package__:
    from . import refine, service_recovery as recovery, water
else:
    import refine
    import service_recovery as recovery
    import water


class ServiceRecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = json.loads(recovery.FILE.read_text())
        cls.groups, cls.records = data['groups'], data['records']
        cls.published = json.loads(recovery.FILE.with_name('water.json').read_text())

    def test_named_references_and_complete_geometry(self):
        self.assertEqual(self.groups.keys(), recovery.TERMINALS.keys())
        self.assertEqual(len(self.records), 13)
        self.assertEqual({key for key, row in self.published.items()
                          if row.get('terminal_review') == recovery.REVIEW}, self.records.keys())
        for name, group in self.groups.items():
            hub = water.read_hub(name)
            proj = water.Projection(hub)
            recovery.check_points(hub, group, proj)
            land = refine.unpack(group['land'])
            structures = refine.unpack(group['structures'])
            segments = {f"{name}/{line['id']}/{i}": s for line in hub['lines']
                        for i, s in enumerate(line['segments'])}
            for ident, old in group['input'].items():
                with self.subTest(leg=ident):
                    row, segment = self.records[ident], segments[ident]
                    self.assertEqual(old['status'], 'hold')
                    self.assertEqual(old['path'], [])
                    self.assertEqual(row, self.published[ident])
                    self.assertEqual(row['status'], 'pass')
                    self.assertEqual(row['terminal_review'], recovery.REVIEW)
                    self.assertEqual(row['path_sha256'], water.path_hash(row['path']))
                    self.assertEqual(row['barriers_sha256'], refine.sha(group))
                    for field in ['source', 'zoom', 'hub_sha256', 'tiles_sha256']:
                        self.assertEqual(row[field], old[field])
                    self.assertEqual(row['distance_nm'], water.length_nm(row['path']))
                    self.assertEqual(row['assumed_nm'], segment['distance_nm'])
                    self.assertLessEqual(max(row['snap_m']), water.MAX_SNAP)
                    for i, n in enumerate([segment['from'], segment['to']]):
                        if n in group['corrections']:
                            fix = group['corrections'][n]
                            self.assertEqual(fix, row['correction'][n])
                            origin = sh.Point(proj.xy(*fix['point']))
                            approach = sh.Point(proj.xy(*row['path'][-i]))
                            self.assertAlmostEqual(origin.distance(approach), row['snap_m'][i], delta=.07)
                            self.assertLessEqual(origin.distance(approach), 40)
                    line = refine.project(sh.LineString(row['path']), proj)
                    self.assertTrue(line.is_simple)
                    self.assertTrue(land.disjoint(line))
                    self.assertTrue(structures.disjoint(line))
                    self.assertEqual(row['shore_clearance_m'],
                                     round(min(line.distance(land), line.distance(structures)), 2))

    def test_durations_unconfirmed_and_major_detours_identified(self):
        # BH-1/3 is exactly 25% shorter. Do not let binary rounding flag it.
        self.assertEqual({k for k, r in self.records.items() if r['distance_review']},
                         {'bahrain/BH-1/4', 'bahrain/BH-3/0', 'boston/BOS-2/0',
                          'boston/BOS-4/0', 'seattle/SND-2/1'})
        self.assertTrue(all('duration unconfirmed' in r['reason'] for r in self.records.values()))

    def test_reject_changed_evidence_or_input(self):
        hub = water.read_hub('bahrain')
        proj = water.Projection(hub)
        group = copy.deepcopy(self.groups['bahrain'])
        group['features']['four-seasons']['position'][0] += .0001
        with self.assertRaisesRegex(ValueError, 'Stale terminal reference'):
            recovery.check_points(hub, group, proj)
        before = copy.deepcopy(group['input'])
        before['bahrain/BH-1/3']['status'] = 'pass'
        with self.assertRaisesRegex(ValueError, 'Review changed service input'):
            recovery.apply(hub, before, None, proj, None)

    @unittest.skipUnless(os.environ.get('NAV_COAST_SHP'), 'Provide the global OSM coastline for direct checks')
    def test_global_coast_without_inland_exceptions(self):
        if __package__:
            from . import coastal
        else:
            import coastal
        path = Path(os.environ['NAV_COAST_SHP'])
        lines = [sh.LineString(row['path']) for row in self.records.values()]
        self.assertEqual(coastal.audit(path, lines), {})

    @unittest.skipUnless(os.environ.get('NAV_WATER_TEST_TILES'), 'Enable pinned offline tile replay')
    def test_recover_from_original_holds(self):
        for name, group in self.groups.items():
            hub = water.read_hub(name)
            proj = water.Projection(hub)
            wet, digest = water.get_water(hub, proj, offline=True)
            sh.prepare(wet)
            records = {**self.published, **group['input']}
            recovery.apply(hub, records, wet, proj, digest)
            for ident in group['input']:
                self.assertEqual(records[ident], self.records[ident])


if __name__ == '__main__':
    unittest.main()
