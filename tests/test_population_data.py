"""Verify the committed dashboard data without a network connection."""
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


class PopulationDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'data' / 'population.json').read_text(encoding='utf-8'))

    def test_city_trend_complete_and_verified_cutoffs(self):
        rows = self.data['cityTrend']
        months = [r['date'][:7] for r in rows]
        expected = [f'{y}-{m:02}' for y in range(2005, 2027) for m in range(1, 13) if (y, m) <= (2026, 11)]
        self.assertEqual(months, expected)
        indexed = {r['date']: r for r in rows}
        fixtures = {
            '2005-01-31': (91220, 29155),
            '2005-04-30': (91203, 29412),
            '2005-05-31': (106494, 33438),
            '2005-11-30': (106244, 33400),
            '2022-08-31': (94439, 37290),
            '2026-11-30': (89788, 38073),
        }
        for d, (population, households) in fixtures.items():
            self.assertEqual((indexed[d]['population'], indexed[d]['households']), (population, households))
        self.assertEqual({r['date']: r['break'] for r in rows if 'break' in r},
                         {'2005-05-31':'merger', '2012-07-31':'registry'})

    def test_age_bins_and_city_reconciliation(self):
        ages = self.data['ages']
        trend = {r['date']: r['population'] for r in self.data['cityTrend'] if r['date'] >= '2018-01-01'}
        self.assertEqual(len(ages), 107)
        self.assertEqual([r['date'] for r in ages], list(trend))
        for age in ages:
            self.assertEqual([(g['min'], g['max']) for g in age['groups']],
                             [(i,i+4) for i in range(0,100,5)]+[(100,None)])
            self.assertTrue(all(g['male']+g['female']==g['total'] for g in age['groups']))
            self.assertEqual(sum(g['total'] for g in age['groups']), trend[age['date']])

    def test_district_pairs_exclude_suppressed_and_aggregated(self):
        d = self.data['districts']
        self.assertEqual(d['dates'], ['2018-11-30','2026-11-30'])
        self.assertEqual((len(d['rows']),len(d['excluded'])), (272,16))
        excluded = {x['code']: x for x in d['excluded']}
        included = {x['code']: x for x in d['rows']}
        self.assertTrue(excluded.keys().isdisjoint(included))
        self.assertEqual(len(excluded.keys()|included.keys()), 288)
        self.assertEqual(included['101']['name'], '本町１丁目')
        self.assertEqual(included['101']['values'], [438, 415])
        self.assertEqual(excluded['127']['name'], '緑町２丁目')  # aggregation recipient, 2026
        self.assertEqual(excluded['157']['name'], '中田町３丁目')  # suppressed in 2026
        self.assertEqual(excluded['182']['name'], '富塚')  # suppressed at both endpoints
        self.assertTrue(all(set(x) == {'code','name','reason'} for x in excluded.values()))
        for row in included.values():
            for field in ('values','households'):
                self.assertEqual(len(row[field]), 2)
                self.assertTrue(all(type(v) is int and v >= 0 for v in row[field]))

    def test_source_references_and_license(self):
        sources = {source['id']: source for source in self.data['sources']}
        self.assertEqual(len(sources), len(self.data['sources']))
        self.assertEqual(self.data['license']['name'], 'CC BY 4.0')
        self.assertTrue(all(re.match(r'https://www\.city\.shibata\.lg\.jp/', s['url']) for s in sources.values()))
        refs = [i['source'] for key in ('cityTrend','ages') for i in self.data[key]]
        refs += self.data['districts']['sources']
        self.assertTrue(set(refs) <= sources.keys())


if __name__ == '__main__':
    unittest.main()
