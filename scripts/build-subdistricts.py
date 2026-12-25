#!/usr/bin/env python3
"""Build the subdistrict files: registered people every month and age-sex pyramids, one file per province.

Inputs stay outside Git, in .cache/subdistricts:
  raw/lv1S-<PROVINCE>.json.gz  production population answers with subdistrict detail, one per province
  raw/receipts.json            route, bytes, SHA-256 and read time of each answer
  S.json                       production subdistrict ids to public codes such as UTT/S/530101
  base/<PROVINCE>.json         production base info with each subdistrict's code and Thai and English names
English names missing from the base info come, in this order, from the Administrative Area research sheet's แขวง names (Bangkok,
at the pinned commit) and from OpenGISData-Thailand subdistricts.geojson (--ogd, CC BY 4.0), each only where the Thai name is the
same; a subdistrict none of them names keeps its Thai name.
Outputs: data/subdistricts/TH.json (index, country pyramid) and data/subdistricts/<PROVINCE>.json.
Months are production's own. The pyramids of December are on today's count: a part of a municipality production counted in another
subdistrict, or nowhere, before it changed joins the subdistrict that counts it today (the corrections of the published projection, read
at the commit scripts/build-projection.py pins), so a pyramid agrees with the page's yearly figures.
Checks: every subdistrict is mapped and named once; the subdistricts add up to the Administrative Area packs at the pinned
commit for every measured district and province month and all five measures; --check rebuilds the committed bytes.
"""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache/subdistricts'
OUT = ROOT / 'data/subdistricts'
PACK_DIR = 'data/trend/population-pack'
COMMIT = '35344d8a54aa5ba05f5b21c891f5fe3312a0fbd9'
SCHEMA = 'citymeter-population-subdistricts/1'
START, END = (2013, 1), (2026, 11)
BANDS = [f'{a}–{a + 4}' for a in range(0, 100, 5)] + ['100+']
NAMES_READ_ON = '2026-12-12'  # the base info answers were read on 12 Dec 2026 (file times of the kept answers)
OGD_COMMIT = 'fafcea1'
OGD_SHA256 = '34ee32a6b6dde019e4fef8706f186206ddb7959ff869e6712b355ba83433c326'
PYRAMID_TH = ('คนที่มีอายุในทะเบียน แยกชายหญิงและช่วงอายุ 5 ปี · ยอดรวมของพื้นที่เท่ากับคนในพีระมิดบวกคนสัญชาติอื่น ทะเบียนบ้านกลาง '
              'คนระหว่างย้าย และระเบียนที่ไม่มีอายุ ซึ่งรวมไว้ในช่อง out')
PYRAMID_EN = ('people with an age in the register, by sex and five-year age band · the area total equals the people in the pyramid plus '
              'non-Thai nationals, the central house register, people moving register and records without an age, kept together in out')
MEASURES = {
    'population': lambda r: r['tot'],
    'population-age-0-14': lambda r: sum(r['ms'][:15]) + sum(r['fs'][:15]),
    'population-age-15-59': lambda r: sum(r['ms'][15:60]) + sum(r['fs'][15:60]),
    'population-age-60-plus': lambda r: sum(r['ms'][60:]) + sum(r['fs'][60:]),
    'population-female-15-59': lambda r: sum(r['fs'][15:60]),
}


def months():
    y, m = START
    out = []
    while (y, m) <= END:
        out.append(f'{y}-{m:02d}')
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


MONTHS = months()
SNAPSHOTS = [f'{y}-12' for y in range(START[0], END[0])] + [f'{END[0]}-{END[1]:02d}']


def bands(ages):
    if len(ages) != 102 or any(type(x) is not int or x < 0 for x in ages):
        raise ValueError('expected 102 single-year counts (0 to 100 and over 100)')
    return [sum(ages[i:i + 5]) for i in range(0, 100, 5)] + [ages[100] + ages[101]]


def dump(obj):
    return (json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=False) + '\n').encode('utf-8')


def read_inputs():
    receipts = json.loads((CACHE / 'raw/receipts.json').read_text('utf-8'))
    smap = json.loads((CACHE / 'S.json').read_text('utf-8'))['map']
    if len(receipts) != 77:
        raise ValueError('expected 77 province answers')
    return receipts, smap


def corrections(source):
    """{province: [(subdistrict it joins, subdistrict it leaves or None, {December: 42 counts by sex and band})]}."""
    text = (ROOT / 'scripts/build-projection.py').read_text('utf-8')
    commit, name = re.search(r"^AA_COMMIT = '([0-9a-f]{40})'", text, re.M).group(1), re.search(r"^AA_FILL = '([^']+)'", text, re.M).group(1)
    out = {}
    for part in json.loads(subprocess.check_output(['git', '-C', str(source), 'show', f'{commit}:{name}']))['parts']:
        if len(part['tambon']['today']) != 6:
            continue  # people of a district no subdistrict holds
        code = part['to'][-1].split('/')[0]
        at = lambda side: f"{code}/S/{part['tambon'][side]}" if side in part['tambon'] else None
        rows = {month: bands(row[:101] + [0]) + bands(row[101:] + [0]) for month, row in part['rows'].items()}
        out.setdefault(code, []).append((at('today'), at('before'), rows))
    return out


def same(a, b):
    return a.replace(' ', '') == b.replace(' ', '')


def province(code, receipt, smap, packs, khwaeng, ogd, moves=()):
    raw = gzip.decompress((CACHE / f'raw/lv1S-{code}.json.gz').read_bytes())
    if sha256(raw).hexdigest() != receipt['sha256'] or len(raw) != receipt['bytes']:
        raise ValueError(f'{code}: answer bytes differ from the receipt')
    value = json.loads(raw)['value']
    base_raw = (CACHE / f'base/{code}.json').read_bytes()
    base = json.loads(base_raw)
    base = base.get('value', base)
    names = {s['code']: s for s in base['subdistrictInfos']}
    if len(names) != len(base['subdistrictInfos']):
        raise ValueError(f'{code}: duplicate subdistrict codes in base info')
    subs, report = {}, {'zeroTotal': 0, 'missingMonths': 0, 'unknownAge': 0, 'enFrom': {'base': 0, 'khwaeng': 0, 'ogd': 0, 'none': 0}}
    for uuid, item in value['subdistrictDatas'].items():
        key = smap.get(uuid)
        if not key or not key.startswith(f'{code}/S/'):
            raise ValueError(f'{code}: subdistrict id without a public code in this province')
        sub = key.split('/S/')[1]
        info = names.get(sub)
        if not info or not info.get('nameTh'):
            raise ValueError(f'{key}: no Thai name in base info')
        if item.get('evidence') != 'registered':
            raise ValueError(f'{key}: unexpected evidence {item.get("evidence")}')
        rows = {}
        for r in item['rows']:
            ym = f"{r['y']}-{r['m']:02d}"
            if ym in rows or ym not in MONTHS:
                raise ValueError(f'{key}: month {ym} repeated or out of range')
            rows[ym] = r
        tot, pyr, out = [], [], []
        for ym in MONTHS:
            r = rows.get(ym)
            if r is None:
                report['missingMonths'] += 1
                tot.append(None)
            elif not r['tot']:
                report['zeroTotal'] += 1
                tot.append(None)  # production writes 0 for a month it does not have: no data, not zero people
            else:
                ages = sum(r['ms']) + sum(r['fs'])
                parts = ages + (r['otherNat'] or 0) + (r['xhouse'] or 0) + (r['move'] or 0)
                if parts > r['tot']:
                    raise ValueError(f'{key} {ym}: the parts exceed the total')
                report['unknownAge'] += r['tot'] - parts
                tot.append(r['tot'])
        for ym in SNAPSHOTS:
            r = rows.get(ym)
            if r is None or not r['tot']:
                pyr.append(None)
                out.append(None)
            else:
                pyr.append(bands(r['ms']) + bands(r['fs']))
                out.append(r['tot'] - sum(r['ms']) - sum(r['fs']))
        en, src = info.get('nameEn') or None, 'base'
        if not en and sub in khwaeng and khwaeng[sub][1] and same(khwaeng[sub][0], info['nameTh']):
            en, src = khwaeng[sub][1], 'khwaeng'
        if not en and sub in ogd and ogd[sub].get('tam_en') and same(ogd[sub]['tam_th'], info['nameTh']):
            en, src = ogd[sub]['tam_en'], 'ogd'
        if not en:
            src = 'none'
        report['enFrom'][src] += 1
        subs[key] = {'th': info['nameTh'], 'en': en, 'enFrom': src, 'tot': tot, 'pyr': pyr, 'out': out, '_rows': rows}
    missing = sorted(set(names) - {k.split('/S/')[1] for k in subs})
    if missing:
        raise ValueError(f'{code}: base info names subdistricts without population answers: {missing[:5]}')

    for into, out_of, rows in moves:
        for month, people in rows.items():
            i = SNAPSHOTS.index(month)
            for key, sign in ((into, 1), (out_of, -1)):
                if key:
                    subs[key]['pyr'][i] = [a + sign * b for a, b in zip(subs[key]['pyr'][i], people)]
                    if min(subs[key]['pyr'][i]) < 0:
                        raise ValueError(f'{key} {month}: does not hold the part that leaves it')

    # Parity with the Administrative Area packs: every measured district and province month, all five measures.
    parity = {'equal': 0, 'packNotMeasured': 0}
    sums = {}
    for key, s in subs.items():
        dist = f"{code}/D/{key.split('/S/')[1][:4]}"
        for ym, r in s['_rows'].items():
            if not r['tot']:
                continue
            for m, fn in MEASURES.items():
                for area in (dist, code):
                    sums.setdefault((m, area, ym), 0)
                    sums[(m, area, ym)] += fn(r)
    for m in MEASURES:
        for area, series in packs[code][m]['areas'].items():
            if area == 'TH':
                continue
            for ym, val, state in series:
                if state != 'measured':
                    parity['packNotMeasured'] += 1
                    continue
                if sums.get((m, area, ym)) != val:
                    raise ValueError(f'{m} {area} {ym}: subdistricts add up to {sums.get((m, area, ym))}, the pack says {val}')
                parity['equal'] += 1

    # District and province pyramids add up their subdistricts; n of `of` tells how many subdistricts had the month.
    districts = sorted({f"{code}/D/{k.split('/S/')[1][:4]}" for k in subs})
    areas = {}

    def aggregate(members):
        pyr, out, n = [], [], []
        for i in range(len(SNAPSHOTS)):
            have = [s for s in members if s['pyr'][i] is not None]
            n.append(len(have))
            if not have:
                pyr.append(None)
                out.append(None)
                continue
            pyr.append([sum(s['pyr'][i][j] for s in have) for j in range(len(BANDS) * 2)])
            out.append(sum(s['out'][i] for s in have))
        return {'pyr': pyr, 'out': out, 'n': n, 'of': len(members)}

    areas[code] = aggregate(list(subs.values()))
    for d in districts:
        areas[d] = aggregate([s for k, s in subs.items() if k.startswith(d.replace('/D/', '/S/'))])
    for key in sorted(subs):
        s = subs[key]
        areas[key] = {'d': f"{code}/D/{key.split('/S/')[1][:4]}", 'th': s['th'], 'en': s['en'],
                      **({'enFrom': s['enFrom']} if s['enFrom'] in ('khwaeng', 'ogd') else {}),
                      'tot': s['tot'], 'pyr': s['pyr'], 'out': s['out']}
    doc = {
        'schema': SCHEMA, 'province': code,
        'source': {'retrievedAt': receipt['readAt'], 'bytes': receipt['bytes'], 'sha256': receipt['sha256'],
                   'namesSha256': sha256(base_raw).hexdigest()},
        'segments': packs[code]['population']['segments'],
        'pyramidSegments': [{k: g[k] for k in ('id', 'from', 'to')} for g in packs[code]['population-age-0-14']['segments']],
        'areas': areas,
    }
    stats = dict(report, subdistricts=len(subs), districts=len(districts), **parity)
    return doc, stats, areas[code]


def build(source, commit, ogd_path):
    receipts, smap = read_inputs()
    ogd_raw = ogd_path.read_bytes()
    if sha256(ogd_raw).hexdigest() != OGD_SHA256:
        raise ValueError('OpenGISData-Thailand subdistricts.geojson differs from the pinned file')
    ogd = {f['properties']['tam_code']: f['properties'] for f in json.loads(ogd_raw)['features']}
    units = json.loads(subprocess.check_output(['git', '-C', str(source), 'show', f'{commit}:data/index.json']))['units']
    khwaeng = {units['code'][i]: (units['name'][i], units['nameEn'][i]) for i, u in enumerate(units['id']) if u.startswith('TH-KHW-')}
    packs = {}
    for code in receipts:
        raw = subprocess.check_output(['git', '-C', str(source), 'show', f'{commit}:{PACK_DIR}/{code}.json'])
        packs[code] = json.loads(raw)['docs']
    files, index, totals = {}, {}, []
    moves = corrections(source)
    report = {}
    for code in sorted(receipts):
        doc, stats, agg = province(code, receipts[code], smap, packs, khwaeng, ogd, moves.get(code, ()))
        body = dump(doc)
        files[f'{code}.json'] = body
        index[code] = {'file': f'{code}.json', 'bytes': len(body), 'sha256': sha256(body).hexdigest(),
                       'subdistricts': stats['subdistricts'], 'districts': stats['districts']}
        report[code] = stats
        totals.append(agg)
    country = {'pyr': [], 'out': [], 'n': [], 'of': sum(a['of'] for a in totals)}
    for i in range(len(SNAPSHOTS)):
        have = [a for a in totals if a['pyr'][i] is not None]
        country['n'].append(sum(a['n'][i] for a in totals))
        if len(have) != len(totals):
            country['pyr'].append(None)
            country['out'].append(None)
            continue
        country['pyr'].append([sum(a['pyr'][i][j] for a in have) for j in range(len(BANDS) * 2)])
        country['out'].append(sum(a['out'][i] for a in have))
    reads = sorted(r['readAt'] for r in receipts.values())
    th = {
        'schema': SCHEMA + '#index',
        'source': {'name': 'CityMETER production · population (ทะเบียนราษฎร) · subdistrict detail',
                   'route': '/population/info/lv1/{province}?currentDetailType=S', 'retrievedFrom': reads[0],
                   'retrievedTo': reads[-1], 'names': {'route': '/base/info/lv1/{province}', 'readOn': NAMES_READ_ON},
                   'englishNames': [f'Administrative Area research sheet, แขวง names (administrativearea@{commit[:7]} data/index.json)',
                                    f'OpenGISData-Thailand subdistricts.geojson @ {OGD_COMMIT} (CC BY 4.0, DOPA-credited) sha256 {OGD_SHA256}']},
        'parity': {'pack': f'administrativearea@{commit}', 'measures': len(MEASURES),
                   'equal': sum(s['equal'] for s in report.values()),
                   'packNotMeasured': sum(s['packNotMeasured'] for s in report.values())},
        'months': {'start': MONTHS[0], 'end': MONTHS[-1], 'count': len(MONTHS)},
        'snapshots': SNAPSHOTS, 'bands': BANDS, 'pyramidOrder': 'men by band then women by band',
        'pyramid': {'th': PYRAMID_TH, 'en': PYRAMID_EN},
        'pyramidsOnTodaysCount': {'parts': sum(len(m) for m in moves.values()), 'provinces': sorted(moves), 'read': 'administrativearea data/trend/population-projection-fill.json', 'about': 'Decembers of parts of municipalities production counted elsewhere, or not at all, before it changed (data/projection/years.json recounts); the months are production\'s own'},
        'counts': {'subdistricts': sum(s['subdistricts'] for s in report.values()),
                   'zeroTotalMonths': sum(s['zeroTotal'] for s in report.values()),
                   'missingMonths': sum(s['missingMonths'] for s in report.values()),
                   'peopleMonthsWithoutAge': sum(s['unknownAge'] for s in report.values()),
                   'englishNames': {k: sum(s['enFrom'][k] for s in report.values()) for k in ('base', 'khwaeng', 'ogd', 'none')}},
        'provinces': index,
        'areas': {'TH': country},
    }
    files['TH.json'] = dump(th)
    return files, th


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True, help='Administrative Area Git clone')
    parser.add_argument('--commit', default=COMMIT, help='Full commit SHA of the pack release')
    parser.add_argument('--ogd', type=Path, default=CACHE / 'ogd-subdistricts.geojson', help='OpenGISData-Thailand subdistricts.geojson')
    parser.add_argument('--check', action='store_true', help='Check the committed bytes')
    args = parser.parse_args()
    files, th = build(args.source, args.commit, args.ogd)
    if args.check:
        bad = [name for name, body in files.items() if not (OUT / name).exists() or (OUT / name).read_bytes() != body]
        extra = sorted(p.name for p in OUT.glob('*.json') if p.name not in files)
        if bad or extra:
            raise SystemExit(f'subdistrict files differ: {bad[:5]} extra {extra[:5]}')
        print(f'subdistricts: {len(files)} files rebuilt byte for byte')
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for name, body in files.items():
        (OUT / name).write_bytes(body)
    size = sum(len(b) for b in files.values())
    print(f"subdistricts: {len(files)} files · {size / 1e6:.1f} MB · {th['counts']} · parity {th['parity']['equal']} equal")


if __name__ == '__main__':
    main()
