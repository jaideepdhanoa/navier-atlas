"""Regression tests for endpoint-only recovery. Run python network/test_recover.py."""
import json
import unittest
from unittest.mock import patch

import shapely as geo

import audit
import recover


def trim(path, *land):
    polygons = geo.union_all(land)
    shore = geo.STRtree([p.boundary for p in land])
    record = recover.candidate(path, shore)
    if record:
        with patch.object(audit, 'audit', lambda lines: geo.intersects(polygons, lines)):
            approved = recover.verify({'line': (path, record)})
        if approved:
            return recover.reconstruct(path, approved['line'])


class TestTerminal(unittest.TestCase):
    def test_trim_both_terminals_keeps_turns(self):
        path = [[0, 0], [.0001, 0], [.002, 0], [.010, .001], [.019, 0], [.02, 0]]
        left, right = geo.box(-.1, -.01, .0002, .01), geo.box(.0198, -.01, .1, .01)
        approved = trim(path, left, right)
        self.assertEqual(approved[1:-1], path[2:-1])
        self.assertFalse(geo.LineString(approved).intersects(left.union(right)))
        self.assertTrue(geo.LineString(path).covers(geo.LineString(approved)))

    def test_short_island_inside_terminal_budget_is_still_a_conflict(self):
        path = [[0, 0], [.03, 0]]
        left = geo.box(-.1, -.1, .0001, .1)
        island = geo.box(.0002, -.1, .0003, .1)
        self.assertIsNone(trim(path, island))
        self.assertIsNone(trim(path, left, island))
        self.assertIsNone(trim(path, left, geo.box(.018, -.1, .019, .1)))

    def test_limits(self):
        self.assertIsNone(trim([[0, 0], [.05, 0]], geo.box(-.1, -.1, .0019, .1)))
        self.assertIsNone(trim([[0, 0], [.01, 0]], geo.box(-.1, -.1, .0006, .1),
                               geo.box(.0094, -.1, .02, .1)))
        self.assertIsNone(trim([[0, 0], [.00091, 0]], geo.box(-.1, -.1, .00003, .1)))

    def test_generated_records(self):
        doc = json.loads(audit.ROUTES.read_text())
        rows = doc if isinstance(doc, list) else doc['features']
        coast = json.loads(audit.OUT.read_text())
        result = json.loads(recover.OUT.read_text())
        self.assertEqual(result['sha256'], coast['sha256'])
        self.assertEqual(result['sha256'], recover.hashlib.sha256(audit.ROUTES.read_bytes()).hexdigest())
        hidden = recover.hidden_nodes()
        remaining = dict(result['trimmed'])
        self.assertTrue(remaining)
        for f, flag in zip(rows, coast['flags'], strict=True):
            p = f['properties']
            if p['id'] not in remaining:
                continue
            self.assertEqual(flag, 'L')
            self.assertFalse(audit.withheld(p))
            self.assertTrue(hidden.isdisjoint([p['from'], p['to']]))
            path = f['geometry']['coordinates']
            record = remaining.pop(p['id'])
            first, last, start, end = record
            self.assertLessEqual(first, last+1)
            self.assertGreaterEqual(first, 1)
            self.assertLessEqual(last, len(path)-2)
            out = recover.reconstruct(path, record)
            self.assertTrue(audit.valid_path(out))
            self.assertEqual(out[1:-1], path[first:last+1])
            for a, b, cut in [(first-1, first, start), (last, last+1, end)]:
                self.assertLess(geo.LineString([path[a], path[b]]).distance(geo.Point(cut)), 1e-10)
            a, b = recover.length(path[:first]+[start]), recover.length([end]+path[last+1:])
            self.assertGreater(a+b, 0)
            self.assertLessEqual(max(a, b), 200)
            self.assertLessEqual(a+b, recover.length(path)*.10)
            self.assertGreaterEqual(recover.length(out), 100)
        self.assertFalse(remaining)


if __name__ == '__main__':
    unittest.main()
