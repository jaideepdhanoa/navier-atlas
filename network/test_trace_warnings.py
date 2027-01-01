"""Small fixtures for comparing rendered paths with the source audit."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if __package__:
    from . import trace_warnings as review
else:
    import trace_warnings as review


class WarningReview(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.shore = self.root/'shore.shp'
        self.shore.touch()
        self.shore.with_suffix('.shx').touch()
        self.source = [[0,1],[1,1]]
        self.revised = [[0,1],[0.5,1.1],[1,1]]
        self.out = self.root/'dist'
        self.page = self.out/'network/data/test.json'
        self.page.parent.mkdir(parents=True)
        (self.out/'network/places.json').write_text('{"cities":[{"id":"test"}]}')
        (self.out/'network/links.json').write_text('[]')
        (self.out/'market').mkdir()
        for directory in [self.out,self.out/'market']:
            (directory/'atlas-data.js').write_text('window.ROUTES=[];')
        (self.root/'data-clean').mkdir()
        (self.root/'data-clean/ROUTES.json').write_text(json.dumps([self.feature(self.source)]))
        fake = patch.multiple(review, ROOT=self.root, load_coarse_mask=lambda: True,
                             load_uae_overlay=lambda: True, collect_story_registry=lambda: {'test'},
                             evaluate_feature=lambda f: dict(qa_pass=False,interior_land_km=1,detour_ratio=2))
        fake.start()
        self.addCleanup(fake.stop)

    @staticmethod
    def feature(path):
        return dict(properties=dict(id='test'),geometry=dict(coordinates=path))

    def trace(self,path):
        self.page.write_text(json.dumps(dict(routes=[dict(id='test',path=path)])))
        return review.trace(self.out,self.shore)

    def test_story_path_cannot_return_reversed(self):
        with self.assertRaisesRegex(ValueError,'Original flagged'):
            self.trace(self.source[::-1])

    def test_audience_must_match_the_city(self):
        rows = json.dumps([self.feature(self.source)])
        (self.out/'market/atlas-data.js').write_text('window.ROUTES='+rows+';')
        with self.assertRaisesRegex(ValueError,'Conflicting output'):
            self.trace(self.revised)

    def test_projected_contact_is_rejected(self):
        with patch.object(review.recheck_coast.coastal,'audit',side_effect=[{},{0:True}]):
            with self.assertRaisesRegex(ValueError,'land contacts'):
                self.trace(self.revised)

    def test_separate_held_from_revised(self):
        with patch.object(review.recheck_coast.coastal,'audit',return_value={}) as audit:
            self.assertEqual(self.trace(None)['summary']['story'],{'withheld':1})
            self.assertEqual(self.trace(self.revised)['summary']['story'],{'changed':1})
            self.assertEqual(audit.call_count,2)


if __name__=='__main__':
    unittest.main()
