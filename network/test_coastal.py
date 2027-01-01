"""Check final screen output against the original coast, including map projection."""
from pathlib import Path
import json
import os
import subprocess
import unittest

from pyproj import Transformer
import shapely as sh

if __package__:
    from . import coastal, refine
else:
    import coastal, refine

ROOT = Path(__file__).resolve().parent


class DisplayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Use the same final gate that supplies all map layers.
        raw = subprocess.check_output(['node', '--input-type=module', '-e',
            "import {checked} from './screen.mjs';"
            "process.stdout.write(JSON.stringify(Object.fromEntries(checked)))"], cwd=ROOT)
        cls.checked = json.loads(raw)
        cls.visible = {k: v['path'] for k,v in cls.checked.items() if v.get('path')}
        cls.evidence = json.loads((ROOT / 'coastal.json').read_bytes())

    def test_rejected_paths_require_specific_replacements(self):
        def records(name, key):
            return json.loads((ROOT / name).read_bytes())[key]
        dubai = records('dubai-links.json', 'links') | records('dubai_recovery.json', 'links')
        trims = records('shore-trims.json', 'trimmed')
        detours = records('coast-detours.json', 'links')
        self.assertEqual(len(self.visible), 507)
        self.assertEqual(len(trims), 70)
        self.assertEqual(len(detours), 79)
        for key in self.evidence['rejected']:
            if key not in trims and key not in detours and key not in dubai:
                self.assertNotIn(key, self.visible)
                self.assertTrue(self.checked[key]['review'])
        for key, row in (detours | dubai).items():
            self.assertEqual(self.visible.get(key), row.get('path'), key)
            self.assertEqual(self.checked[key].get('mapped'), row.get('distance_nm'), key)
        for key in trims:
            self.assertIn(key, self.visible)
            self.assertTrue(self.checked[key]['trimmed'])

    @unittest.skipUnless(os.environ.get('NAV_COAST_SHP'), 'Enable for raw full-resolution polygons')
    def test_rendered_candidates_against_global_coast(self):
        source = Path(os.environ['NAV_COAST_SHP'])
        self.assertEqual(coastal.digest(source), self.evidence['osm_sha256'])
        self.assertEqual(coastal.digest(source.with_suffix('.shx')), self.evidence['index_sha256'])
        fwd = Transformer.from_crs(4326, 3857, always_xy=True)
        rev = Transformer.from_crs(3857, 4326, always_xy=True)
        def plotted(coords):
            # Densify projected line segments before inverse projection.
            # Intersections use complete polylines, including their endpoints.
            line = sh.transform(sh.LineString(coords), fwd.transform, interleaved=False)
            return sh.transform(sh.segmentize(line, 100), rev.transform, interleaved=False)
        keys = list(self.visible)
        lines = [plotted(self.visible[key]) for key in keys]
        groups = json.loads((ROOT/'inland.json').read_bytes())['groups']
        water = {key:refine.unpack(group['water']) for group in groups.values() for key in group['ids']}
        for i in coastal.audit(source, lines):
            key = keys[i]
            with self.subTest(route=key):
                self.assertIn(key, water)
                self.assertTrue(water[key].contains_properly(lines[i]), key)
