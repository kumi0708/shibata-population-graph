"""Build the dashboard's JSON from Shibata's official CC BY 4.0 CSV releases."""
import argparse
from calendar import monthrange
from collections import defaultdict
import csv
from datetime import date
import io
import json
from pathlib import Path
import re
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.city.shibata.lg.jp'
PAGE = BASE + '/machidukuri/opendata/1024525.html'
MERGER = BASE + '/machidukuri/seisaku/kouiki/gappei/1002198.html'
FILE = BASE + '/_res/projects/default_project/_page_/001/024/525/'
LICENSE = 'https://creativecommons.org/licenses/by/4.0/deed.ja'
CITY = ['h17.h24.6jinkou.setaisuu.csv', 'r8.12jinkou.setaisuu.csv']
AGES = dict(zip(range(2018, 2027), [
    '5saikaikyubetsu_h30.csv', '5saikaikyubetsu_h31.csv', '5saikaikyubetsu_r2.csv',
    '5saikaikyubetsu_r3.csv', '5saikaikyubetsu_r4.csv', '5saikaikyubetsu_r5.csv',
    'r7.1_5saikaikyuu.csv', 'r8.1_5saikaikyuu.csv', 'r8.12_5saikaikyuu.csv']))
DISTRICTS = {2018: 'tyoutyoumokubetsu_h30.csv', 2026: 'r8.12_tyoutyoumokubetujinkou.csv'}
DISTRICT_DATES = ['2018-11-30', '2026-11-30']
MERGER_NOTE = '2005年5月1日に紫雲寺町・加治川村と合併し、市域が変わりました。2005年1〜4月は合併前の新発田市です。'
REGISTER_NOTE = '2012年7月9日の住民基本台帳法改正で外国人住民を住民基本台帳に含める方式に変更されました。2012年6月以前は市が公表する外国人人口・世帯を含む総数を使用しています。'
DISTRICT_NOTE = '地方公共団体情報システムの標準化に伴い、2026年から町丁目字別の集計方法が変更されました。同一コード・同名で照合した公表値の参考比較であり、差を実際の人口増減とはみなせません。'
MASK_NOTE = '秘匿元（＊）および合算先（＠）を、どちらか一方の年に含む町丁目字は表示対象外です。数値を推計・復元していません。'


def require(cond, reason):
    if not cond:
        raise ValueError(reason)


def rows(cache, file):
    path = cache / file
    if not path.exists():
        with urlopen(FILE + file, timeout=60) as stream:
            content = stream.read()
        path.write_bytes(content)
    content = path.read_bytes()
    try:
        text = content.decode('utf-8-sig')
    except UnicodeDecodeError:
        text = content.decode('cp932')
    return csv.reader(io.StringIO(text))


def gregorian(label, month=None):
    value = label.strip() + (f'{month}月' if month is not None else '')
    era, year, month = re.fullmatch(r'(平成|令和)(元|\d+)年(\d+)月', value).groups()
    year = (1988 if era == '平成' else 2018) + (1 if year == '元' else int(year))
    month = int(month)
    return date(year, month, monthrange(year, month)[1]).isoformat()


def count(value):
    value = value.strip().replace(',', '')
    require(re.fullmatch(r'[0-9]+', value), f'Unexpected nonnumeric count: {value!r}')
    return int(value)


def load_trend(cache):
    result = []
    for i, file in enumerate(CITY):
        source = f'trend-{i+1}'
        for row in rows(cache, file):
            if not row or not re.fullmatch(r'(平成|令和)(元|\d+)年', row[0].strip()):
                continue
            d = gregorian(row[0], row[1])
            households, population, male, female = map(count, row[2:6])
            # The published male/female subtotal is inconsistent in this one CSV row.
            # The headline is independently corroborated by the detailed age release.
            if d == '2022-08-31':
                require(population == count(row[6]) + count(row[9]), 'Headline nationality subtotals do not match')
            else:
                require(male + female == population, f'Trend breakdown mismatch: {d}')
            entry = dict(date=d, population=population, households=households, source=source)
            if d == '2005-05-31':
                entry['break'] = 'merger'
            if d == '2012-07-31':
                entry['break'] = 'registry'
            result.append(entry)
    require([x['date'] for x in result] == sorted({x['date'] for x in result}), 'Unordered/duplicate trend dates')
    return result


def load_ages(cache):
    result = []
    for year, file in AGES.items():
        groups = defaultdict(list)
        for row in rows(cache, file):
            if not row or not re.match(r'^(平成|令和)', row[0]):
                continue
            d = gregorian(row[0])
            require(d.startswith(str(year)), f'Age file year mismatch: {file}, {d}')
            label = row[1]
            m = re.fullmatch(r'(\d+)(?:[〜～~](\d+)歳|歳以上)', label)
            require(m, f'Unexpected age group {label!r}')
            age_min, age_max = int(m[1]), int(m[2]) if m[2] else None
            total, male, female = map(count, [row[2], row[4], row[5]])
            require(male + female == total, f'Age breakdown mismatch: {d}, {label}')
            groups[d].append(dict(label=label, min=age_min, max=age_max, male=male, female=female, total=total))
        for d, entries in sorted(groups.items()):
            entries.sort(key=lambda x: x['min'])
            require([(x['min'], x['max']) for x in entries] == [(n, n+4) for n in range(0, 100, 5)]+[(100,None)], f'Age bins missing/duplicated: {d}')
            result.append(dict(date=d, groups=entries, source=f'ages-{year}'))
    return result


def load_districts(cache):
    by_date = []
    for year, d in zip(DISTRICTS, DISTRICT_DATES):
        table = {}
        for row in rows(cache, DISTRICTS[year]):
            if not row or not re.match(r'^(平成|令和)', row[0]) or gregorian(row[0]) != d:
                continue
            _, code, name, flag, households, male, female, total = row[:8]
            require(re.fullmatch(r'\d+', code) and name and code not in table, f'Invalid/duplicate district ID {code}')
            flag = flag.strip().replace('＊', '*').replace('＠', '@')
            require(not flag or re.fullmatch(r'[@*]\d*', flag), f'Unknown district suppression marker {flag!r}')
            record = dict(name=name, flag=flag)
            if not flag:
                hh, m, f, n = map(count, [households, male, female, total])
                require(m + f == n, f'District breakdown mismatch: {d}, {code}')
                record.update(population=n, households=hh)
            table[code] = record
        require(table, f'No districts in {d}')
        by_date.append(table)
    old, new = by_date
    matched, excluded = [], []
    for code in sorted(old.keys() | new.keys(), key=int):
        a, b = old.get(code), new.get(code)
        name = (b or a)['name']
        reason = None
        if a is None or b is None:
            reason = '片年の公表値なし'
        elif a['name'] != b['name']:
            reason = '町丁目字名が一致しない'
        elif a['flag'] or b['flag']:
            reason = '秘匿または合算の対象'
        if reason:
            excluded.append(dict(code=code, name=name, reason=reason))
        else:
            matched.append(dict(code=code, name=name, values=[a['population'], b['population']],
                                households=[a['households'], b['households']]))
    return dict(dates=DISTRICT_DATES, rows=matched, excluded=excluded, notes=[DISTRICT_NOTE, MASK_NOTE],
                sources=[f'districts-{y}' for y in DISTRICTS])


def build(cache):
    trend = load_trend(cache)
    ages = load_ages(cache)
    district = load_districts(cache)
    index = {x['date']: x['population'] for x in trend}
    for sample in ages:
        require(sum(group['total'] for group in sample['groups']) == index[sample['date']], f'Age does not reconcile with city trend: {sample["date"]}')
    sources = [
        dict(id='official', title='新発田市オープンデータ', url=PAGE),
        dict(id='merger', title='新発田市・紫雲寺町・加治川村合併', url=MERGER, asOf='2005-05-01'),
        dict(id='trend-1', title='人口、世帯数（2005年1月〜2012年6月）', url=FILE+CITY[0], asOf='2012-06-30'),
        dict(id='trend-2', title='人口、世帯数（2012年7月以降）', url=FILE+CITY[1], asOf=trend[-1]['date']),
    ]
    sources.extend(dict(id=f'ages-{y}', title=f'5歳階級別人口（{y}年）', url=FILE+f) for y, f in AGES.items())
    sources.extend(dict(id=f'districts-{y}', title=f'町丁目字別人口、世帯数（{y}年）', url=FILE+f, asOf=d) for (y, f), d in zip(DISTRICTS.items(), DISTRICT_DATES))
    return dict(sources=sources, cityTrend=trend, ages=ages, districts=district,
                notes=[MERGER_NOTE, REGISTER_NOTE, '2022年8月末は市の人口・世帯数CSVの男女内訳と総数が不一致のため、年齢階級・国籍別集計と一致する公表総数を使用しています。', 'すべて月末時点の住民登録等に基づく公表値です。国勢調査の値とは異なります。'],
                license={'name':'CC BY 4.0','url': LICENSE,'attribution': '新発田市オープンデータを加工して作成'})


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--cache', type=Path, default=Path('/tmp/shibata-population-source'))
    p.add_argument('--out', type=Path, default=ROOT/'data'/'population.json')
    args = p.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(build(args.cache), ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
