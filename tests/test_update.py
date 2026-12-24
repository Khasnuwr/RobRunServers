"""Exercise GitHub's update step without external calls."""
import json
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

from tools.update import META, WIKI, WEEK, refresh, wiki, metaforge

N = 1_800_000_000


def primary(url):
    query = parse_qs(urlsplit(url).query)
    assert url.startswith(META+'?') and query['region'][0] in ('na','eu')
    pool, index = query['type'][0], int(query['page'][0])
    assert pool in ('first-timers','veterans')
    number = (1000 if pool == 'first-timers' else 2000) + index
    return {'region': {'id': query['region'][0], 'fetchedAt': (N-60)*1000, 'unavailable': False,
                       'nextScheduledTs': (N+3600)*1000},
            'servers': [{'name': 'Test State', 'id': number, 'startTs': (N-180*index)*1000,
                         'occupancy': 0, 'scheduled': index==1}], 'type': pool,
            'total': 3, 'page': index, 'pages': 3, 'pageSize': 1}


def secondary(url):
    assert url == WIKI
    return {'at': N-600, 'rows': [
        ['EU-0 2222', 'EU', N-300], ['XX-0 1234', 'Other', N-90], ['US-0 2424','Wiped',N-WEEK],
        ['US-0 2222', 'Older', N-50], ['US-0 2222', 'Latest', N-30, 0, None, None, 'veterans'],
        ['US-0 0001', 'Fresh', N-60], ['US-0 2424', 'Future', N+1]
    ]}


class UpdateTests(unittest.TestCase):
    def test_complete_feed_and_pagination(self):
        result = metaforge(N,primary)
        self.assertEqual(result['source'],'MetaForge')
        self.assertEqual(result['updated'],N-60)
        self.assertEqual(len(result['servers']),12)
        self.assertEqual([s['type'] for s in result['servers'][:2]],['first-timers','veterans'])
        self.assertEqual(result['servers'][0]['occupancy'],0)
        self.assertTrue(all(s['reported']==N-60 for s in result['servers']))
        self.assertIs(result['servers'][0]['scheduled'], True)
        self.assertIs(result['servers'][-1]['scheduled'], False)
        self.assertEqual(result['openings'], {region: {'first-timers':N+3600,'veterans':N+3600}
                                              for region in ('na','eu')})
        self.assertEqual(len({s['id'] for s in result['servers']}), 12)
        self.assertEqual({s['region'] for s in result['servers']},{'na', 'eu'})
        self.assertEqual(result['servers'][-1]['id'],'US-0 2003')

    def test_fallback_drops_wrong_region_and_wiped(self):
        rows = wiki(N,secondary)['servers']
        self.assertEqual([s['name'] for s in rows], ['Latest','Fresh','EU'])
        self.assertEqual(rows[1]['type'],'unknown')
        self.assertEqual(rows[1]['id'],'US-0 0001')
        self.assertIsNone(rows[0]['occupancy'])
        self.assertEqual(rows[0]['reported'],N-600)
        self.assertNotIn('scheduled',rows[0])

    def test_missing_page_uses_full_fallback(self):
        def fetch(url):
            if url==WIKI:
                return secondary(url)
            reply=primary(url)
            if reply['page']==2:
                reply['servers']=[]
            return reply
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / 'test.json'
            result=refresh(N,fetch,out)
            self.assertEqual(result,json.loads(out.read_text()))
            self.assertEqual(result['source'],'ROB RUN Wiki')
            self.assertEqual(len(result['servers']),3)

    def test_unavailable_or_stale_pool_rejected(self):
        for extra in [{'unavailable':True},{'id':'na'},{'fetchedAt':(N-3600)*1000}]:
            def fetch(url):
                data=primary(url)
                data['region'].update(extra)
                return data
            with self.assertRaises(ValueError):
                metaforge(N,fetch)

    def test_fallback_rejects_missing_region(self):
        d=secondary(WIKI)
        d['rows']=[row for row in d['rows'] if row[0].startswith('US-0')]
        with self.assertRaises(ValueError):
            wiki(N, lambda url: d)

    def test_total_failure_never_replaces_good_file(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / 'test.json'
            out.write_text('untouched')
            with self.assertRaises(RuntimeError):
                refresh(N, lambda url: {}, out)
            self.assertEqual(out.read_text(),'untouched')
