"""Fetch both NA and EU listings for GitHub Pages. Python 3.10+, standard library only."""
import json
import math
import os
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist' / 'servers.json'
META = 'https://metaforge.app/api/rob-run/servers'
WIKI = 'https://robrunwiki.net/api/servers'
REGIONS = {'eu': 'EU-0', 'na': 'US-0'}
TYPES = ('first-timers', 'veterans')
WEEK = 7 * 24 * 3600
REPO = os.getenv("GITHUB_REPOSITORY")
AGENT = "RobRun-Server-Radar/3.0 (" + (f"https://github.com/{REPO}" if REPO else "GitHub Pages tracker") + ")"


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=20) as res:
        buf = res.read(2_000_001)
        if len(buf) > 2_000_000:
            raise ValueError('Unexpected response size')
        return json.loads(buf)


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def valid_time(stamp, now, tolerance):
    require(type(stamp) is int and now - tolerance <= stamp <= now + 300,
            'Invalid or stale feed timestamp')
    return stamp


def add(items, region, raw_id, name, start, pool, level, now, *, reported=None, scheduled=None):
    number = str(raw_id)
    require(re.fullmatch(r'[0-9]{1,8}', number), 'Invalid server ID')
    require(isinstance(name, str) and 0 < len(name.strip()) <= 90, 'Invalid server name')
    require(type(start) is int and 0 < start <= now + 300, 'Invalid server start')
    if now - start >= WEEK or start > now:
        return
    if type(level) is not int or not 0 <= level <= 3:
        level = None
    full_id = REGIONS[region] + ' ' + number
    row = dict(id=full_id, region=region, name=name.strip(), opened=start, type=pool, occupancy=level)
    row['reported'] = reported or now
    if isinstance(scheduled, bool):
        row['scheduled'] = scheduled
    if full_id not in items or items[full_id]['opened'] < start:
        items[full_id] = row


def snapshot(source, at, now, items):
    require({x['region'] for x in items.values()} == set(REGIONS), 'Missing an active region')
    return dict(source=source, updated=at, fetched=now,
                servers=sorted(items.values(), key=lambda s: (-s['opened'], s['id'])))


def metaforge(now, get=fetch):
    items, times, openings = {}, [], {}
    call_count = 0
    first_call = time.monotonic()
    # Fetch both pools in each region, respecting the 20 requests/minute free tier.
    for region, pool in [(reg, kind) for reg in REGIONS for kind in TYPES]:
        seen = set()
        page = 1
        total, pages = None, None
        while True:
            if call_count and call_count % 18 == 0:
                time.sleep(max(0, 62 - (time.monotonic() - first_call)))
                first_call = time.monotonic()
            params = urllib.parse.urlencode(dict(region=region, type=pool, sort='id', desc=0, page=page))
            data = get(META + '?' + params)
            call_count += 1
            reg = data['region']
            require(data['type'] == pool and reg['id'] == region and reg.get('unavailable') is False,
                    'Wrong pool or region unavailable')
            require(data['page'] == page and isinstance(data['servers'], list), 'Invalid results page')
            if page == 1:
                total, pages = data['total'], data['pages']
                require(type(total) is int and 0 <= total and type(pages) is int and 0 <= pages <= 50
                        and data['pageSize'] > 0 and max(pages, 1) == max(1, math.ceil(total / data['pageSize'])),
                        'Invalid page count')
            require(total == data['total'] and pages == data['pages'], 'List changed during pagination')
            reported = valid_time(reg['fetchedAt'] // 1000, now, 40 * 60)
            times.append(reported)
            upcoming = reg.get('nextScheduledTs')
            if type(upcoming) is int and now < upcoming // 1000 <= now + WEEK:
                openings.setdefault(region, {})[pool] = upcoming // 1000
            for entry in data['servers']:
                require(entry['id'] not in seen, 'Duplicate result during pagination')
                seen.add(entry['id'])
                add(items, region, entry['id'], entry['name'], entry['startTs'] // 1000, pool,
                    entry.get('occupancy'), now, reported=reported, scheduled=entry.get('scheduled'))
            if page >= pages:
                break
            page += 1
        require(len(seen) == total, 'Incomplete pool')
    result = snapshot('MetaForge', min(times), now, items)
    result['openings'] = openings
    return result


def wiki(now, get=fetch):
    data = get(WIKI)
    at = valid_time(data['at'], now, 75 * 60)
    items = {}
    aliases = {prefix: region for region, prefix in REGIONS.items()}
    for row in data['rows']:
        prefix, _, number = row[0].partition(' ')
        if prefix not in aliases:
            continue
        pool = row[6] if len(row) > 6 and row[6] in TYPES else 'unknown'
        add(items, aliases[prefix], number, row[1], row[2], pool, None, now, reported=at)
    return snapshot('ROB RUN Wiki', at, now, items)


def refresh(now=None, get=fetch, target=OUTPUT):
    realtime = now is None
    now = int(time.time()) if realtime else now
    for provider in (metaforge, wiki):
        try:
            result = provider(now, get)
            break
        except Exception as e:
            print(f'{provider.__name__} skipped: {e}', flush=True)
    else:
        raise RuntimeError('Neither feed returned a fresh list. Keeping previous deployment.')
    if realtime:
        result['fetched'] = int(time.time())
    temp = target.with_suffix('.tmp')
    temp.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    temp.replace(target)
    print(f"{result['source']} · {len(result['servers'])} active NA and EU servers · " +
          f"source timestamp {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime(result['updated']))}")
    return result


if __name__ == '__main__':
    refresh()
