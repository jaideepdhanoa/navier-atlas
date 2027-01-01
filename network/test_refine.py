"""Recheck service shorelines and inland polygons without network access."""
import json
import os
from pathlib import Path
import unittest

import shapely as sh

if __package__:
    from . import refine
else:
    import refine


class ServiceShorelineTests(unittest.TestCase):
    def test_reviewed_service_geometry_and_approaches(self):
        published = json.loads(refine.FILE.with_name('water.json').read_text())
        data = json.loads(refine.FILE.read_text())
        structures = json.loads(refine.FILE.with_name('service_structures.json').read_text())
        reviewed = {key: row for group in structures['groups'].values() for key,row in group['input'].items()}
        checked = refine.replacements()
        self.assertEqual(len(checked), 27)
        changed = 0
        for hub, group in data['evidence'].items():
            coast = refine.unpack(group['shore'])
            water = refine.unpack(group['inland'])
            solid = coast.difference(water)
            for key, source in group['input'].items():
                with self.subTest(hub=hub, key=key):
                    row = checked[key]
                    self.assertEqual(row, reviewed.get(key,published[key]))
                    old, new = map(sh.LineString, (source['path'], row['path']))
                    self.assertTrue(coast.intersects(old))
                    self.assertTrue(solid.disjoint(new))
                    self.assertEqual(old.coords[0], new.coords[0])
                    self.assertEqual(old.coords[-1], new.coords[-1])
                    if old.equals_exact(new, 0):
                        self.assertTrue(water.intersects(new))
                    else:
                        changed += 1
                        self.assertTrue(solid.intersects(old))
                        self.assertGreater(row['review_inset_m'], 0)
        self.assertEqual(changed, 10)

    @unittest.skipUnless(os.environ.get('NAV_COAST_SHP'), 'Enable to recheck original coast shapefile')
    def test_all_services_against_global_coast(self):
        # Use NAV_COAST_SHP=/path/to/land_polygons.shp. Recreate the reviewed
        # clips directly from the global coast. Subtract inland water before
        # testing each line to avoid adding a sliver at the coast/river seam.
        if __package__:
            from . import coastal
        else:
            import coastal
        path = Path(os.environ['NAV_COAST_SHP'])
        source = json.loads(refine.FILE.with_name('coastal.json').read_text())
        self.assertEqual(coastal.digest(path), source['osm_sha256'])
        self.assertEqual(coastal.digest(path.with_suffix('.shx')), source['index_sha256'])
        data = json.loads(refine.FILE.read_text())
        published = json.loads(refine.FILE.with_name('water.json').read_text())
        keys = [k for k, row in published.items() if row['status'] == 'pass']
        lines = [sh.LineString(published[k]['path']) for k in keys]
        groups = data['evidence']
        bounds = [refine.envelope(group) for group in groups.values()]
        hits = coastal.audit(path, lines + bounds)
        masks = {city: hits[i].difference(refine.unpack(groups[city]['inland']))
                 for i, city in enumerate(groups, start=len(lines))}
        for i, key in enumerate(keys):
            if i in hits:
                self.assertIn(key, data['records'])
                self.assertTrue(masks[key.split('/')[0]].disjoint(lines[i]), key)

    def test_changed_original_requires_fresh_evidence(self):
        group = json.loads(refine.FILE.read_text())['evidence']['bay-area']
        original = group['input']
        next(iter(original.values()))['path'][0][0] += 0.00001
        with self.assertRaisesRegex(ValueError, 'Original shape or source changed'):
            refine.apply('bay-area', original)


if __name__ == '__main__':
    unittest.main()
