#!/usr/bin/env python3
"""Build what the page takes from the register's own files: the rows production lacks, and the long test of the published method.

  python3 -I scripts/build-history.py --register <folder of the files> --administrativearea <Git clone>
  python3 -I scripts/build-history.py ... --check      rebuild in memory and compare the committed bytes

Input stays outside Git: the December files by single age of the register (scripts/register_files.py), one per province and
year, with the manifest written when they were fetched. Production is a copy of these files, so both count the same people:
scripts/check-register.py compares the two province by province and age by age.

data/register/fill.json     rows the register has and production does not, as the files give them (men 0-100, then women 0-100):
  districts      the whole district, for the Decembers its subdistricts in production do not add up to it
                 (เขตบางนา and เขตบางบอน: one แขวง each until 2017, which production does not hold)
  subdistricts   the subdistrict, for the Decembers production has none (ตำบลท่าแฝก was under อำเภอท่าปลา until 2015)
  gaps           a part of a subdistrict production leaves out before a December: its people in that December and at the base.
                 The page does not add it to earlier years; it compares them without it (data/projection/years.json `holes`)
scripts/build-projection.py reads this file; it needs none of the register's files.

data/register/history.json  the country and the provinces every December from 1997 (the first with ages in the files), and the
  published method (M9h, three base years, provinces raked to the country, scripts/build-projection.py) run from every December
  that has three before it, with nothing but the Decembers up to that start: what it gave for the next five, beside what the
  register then held. Nong Khai and Bueng Kan are one area for a start whose base years reach back before Bueng Kan's first
  December (2011). The straight line and the held figure over the same base years stand beside it.
  A start is marked when one of its base years holds a province whose children under one year old are fewer than half the
  year before in the files (births not yet entered): the files, not the method, are at fault there, and the page says so.
"""
import argparse
import importlib.util
import json
from pathlib import Path
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import register_files as reg  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/register'
spec = importlib.util.spec_from_file_location('projection', ROOT / 'scripts/build-projection.py')
bp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)

FIRST, BASE, HORIZON, WINDOW = 1997, bp.BASE, bp.HORIZON, bp.WINDOW_UP
YEARS = list(range(FIRST, BASE + 1))
STARTS = list(range(FIRST + WINDOW, BASE))
SPLIT = {'from': 'NKI', 'new': 'BKN', 'first': 2011, 'id': 'NKI+BKN'}
HALF = 0.5
DECADES = {'all': (STARTS[0], STARTS[-1]), 'early': (STARTS[0], 2009), 'late': (2010, STARTS[-1])}
FILL_DISTRICTS = {'BKK/D/1047': ('เขตบางนา', (2013, 2014, 2015, 2016, 2017)), 'BKK/D/1050': ('เขตบางบอน', (2013, 2014, 2015, 2016, 2017, 2019))}
FILL_SUBDISTRICTS = {'UTT/S/530407': ('อำเภอท่าปลา', 'ตำบลท่าแฝก', (2013, 2014))}
GAPS = {'PKN/S/770206': {'office': 'เทศบาลตำบลไร่ใหม่', 'own': 'ตำบลไร่ใหม่', 'before': 2023, 'in': ['TH', 'PKN', 'PKN/D/7702', 'PKN/S/770206'],
                         'label': {'th': 'ส่วนของตำบลสามกระทายที่อยู่ในเขตเทศบาลตำบลไร่ใหม่', 'en': 'the part of Sam Krathai inside Rai Mai municipality'}}}
SOURCE = {'name': 'กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ (ไฟล์รายจังหวัด เดือนธันวาคม)',
          'nameEn': 'Department of Provincial Administration · registered population by single age (one file per province, December)',
          'site': 'stat.bora.dopa.go.th', 'page': 'new_stat/webPage/statByAge.php', 'files': 'new_stat/file/<YYMM>/<YYMM>cc<province>.txt'}


def provinces():
    """{CityMETER province code: the two digits of the register}, from the area names of the page."""
    names = json.loads((ROOT / 'data/areas.json').read_text('utf-8'))['names']
    out = {}
    for key in names:
        if '/D/' in key:
            out.setdefault(key[:3], key[6:8])
    if len(out) != 77 or len(set(out.values())) != 77:
        raise SystemExit('expected 77 provinces with their own two digits')
    return dict(sorted(out.items()))


def both(ages):
    """[sex, 101] -> men 0-100 then women 0-100, whole people."""
    return [int(v) for v in ages.ravel()]


def fill(root, two, retrieved):
    used, districts, subs, gaps = set(), {}, {}, {}
    rows_of = lambda code, year: (used.add(reg.path(root, year, two[code])), reg.read(reg.path(root, year, two[code])))[1]
    for at, (name, years) in FILL_DISTRICTS.items():
        rows = {}
        for year in years:
            match = [(o, parts) for o, parts in reg.offices(rows_of(at[:3], year)) if o.name == name]
            if len(match) != 1 or (sum(p.ages for p in match[0][1]) != match[0][0].ages).any():
                raise SystemExit(f'{at} {year}: the office row is not there once, or its parts do not add up to it')
            rows[f'{year}-12'] = both(reg.fold(match[0][0].ages))
        districts[at] = {'th': name, 'rows': rows}
    for at, (office, name, years) in FILL_SUBDISTRICTS.items():
        rows = {}
        for year in years:
            match = [p for o, parts in reg.offices(rows_of(at[:3], year)) if o.name == office for p in parts if p.name == name]
            if len(match) != 1:
                raise SystemExit(f'{at} {year}: {name} is not once under {office}')
            rows[f'{year}-12'] = both(reg.fold(match[0].ages))
        subs[at] = {'th': name, 'under': office, 'rows': rows}
    for at, gap in GAPS.items():
        rows = {}
        for year in (gap['before'], BASE):
            match = [p for o, parts in reg.offices(rows_of(at[:3], year)) if o.name == gap['office'] for p in parts if p.name != gap['own']]
            if len(match) != 1:
                raise SystemExit(f'{at} {year}: {gap["office"]} does not hold one other row')
            rows[f'{year}-12'] = both(reg.fold(match[0].ages))
        gaps[at] = {'before': f'{gap["before"]}-12', 'office': gap['office'], 'label': gap['label'], 'in': gap['in'], 'rows': rows}
    each, _ = reg.receipt(root, used)
    return {'schema': 'citymeter-population-register-fill/1', 'source': {**SOURCE, 'retrieved': retrieved, 'receipts': each},
            'counts': 'people with an age in the register, as production counts them: men 0–100 then women 0–100 (100 = 100 and over)',
            'fields': {'districts': 'the whole district in a December its subdistricts in production do not add up to',
                       'subdistricts': 'the subdistrict in a December production does not have; `under` is the office that held it then',
                       'gaps': 'a part production leaves out before a December: the part in that December and at the base, and the areas that lack it'},
            'districts': districts, 'subdistricts': subs, 'gaps': gaps}


def load(root, two):
    """[province, year, sex, 101] and which Decembers each province has."""
    codes = list(two)
    people, have, used = np.zeros((len(codes), len(YEARS), 2, 101)), np.zeros((len(codes), len(YEARS)), bool), []
    for yi, year in enumerate(YEARS):
        for pi, code in enumerate(codes):
            file = reg.path(root, year, two[code])
            if file.exists():
                people[pi, yi], have[pi, yi] = reg.fold(reg.read(file)[0].ages), True
                used.append(file)
    new = codes.index(SPLIT['new'])
    if have[new].sum() != BASE - SPLIT['first'] + 1 or not np.delete(have, new, 0).all() or not have[new, SPLIT['first'] - FIRST:].all():
        raise SystemExit('a December file is missing')
    return codes, people, have, used


def marks(codes, people):
    """Province-Decembers whose children under one are fewer than half the year before, and the starts with one in their base years."""
    born = people[:, :, :, 0].sum(2)
    cells = [{'province': codes[pi], 'year': YEARS[yi], 'people': int(born[pi, yi]), 'before': int(born[pi, yi - 1])}
             for pi in range(len(codes)) for yi in range(1, len(YEARS)) if 0 < born[pi, yi - 1] and born[pi, yi] < HALF * born[pi, yi - 1]]
    starts = [y for y in STARTS if any(y - WINDOW <= c['year'] <= y for c in cells)]
    return cells, starts


def areas_at(codes, people, start):
    """The areas of a start: every province, or Nong Khai and Bueng Kan as one while its base years reach back before the split."""
    if start - WINDOW >= SPLIT['first']:
        return list(codes), people
    old, new = codes.index(SPLIT['from']), codes.index(SPLIT['new'])
    keep = [i for i in range(len(codes)) if i not in (old, new)]
    return [codes[i] for i in keep] + [SPLIT['id']], np.concatenate([people[keep], (people[old] + people[new])[None]])


def simple(P, i0, years, kind):
    """The simple methods on each group's own figures over the same base years: the base held, or the straight line."""
    s = bp.groups(P[:, i0 - WINDOW:i0 + 1])
    xs = np.arange(-WINDOW, 1.0)
    slope = (s * (xs - xs.mean())[None, :, None]).sum(1) / ((xs - xs.mean()) ** 2).sum()
    return np.stack([s[:, -1] if kind == 'hold' else s.mean(1) + slope * (h - xs.mean()) for h in range(1, years + 1)], 1)


def run(codes, people):
    """{start: names, projected and actual people by group [areas, years ahead, group] for the method and the two simple ones, and the country}."""
    out = {}
    for start in STARTS:
        names, P = areas_at(codes, people, start)
        i0, n, T = start - FIRST, min(HORIZON, BASE - start), P.sum(0)
        t = bp.m9(T[None], T, i0, n, WINDOW)
        p, _ = bp.rake(bp.m9(P, T, i0, n, WINDOW), np.zeros(len(P), int), t)
        out[start] = {'names': names, 'actual': np.stack([bp.groups(P[:, i0 + h]) for h in range(1, n + 1)], 1), 'm9': bp.groups(p),
                      'line': simple(P, i0, n, 'line'), 'hold': simple(P, i0, n, 'hold'),
                      'country': bp.groups(t[0]), 'countryActual': np.stack([bp.groups(T[i0 + h]) for h in range(1, n + 1)])}
    return out


def pooled(runs, kind, h, span, skip=()):
    """Errors e = projected / actual - 1 of every area of the starts in a span that reach h years ahead: [n, group]."""
    rows = [r[kind][:, h - 1] / r['actual'][:, h - 1] - 1 for y, r in runs.items() if span[0] <= y <= span[1] and y not in skip and r['actual'].shape[1] >= h]
    return np.concatenate(rows) if rows else np.zeros((0, len(bp.GROUPS)))


def summary(runs, marked, bands):
    out = {}
    for name, span in {**DECADES, 'unmarked': DECADES['all']}.items():
        skip = marked if name == 'unmarked' else ()
        starts = [y for y in runs if span[0] <= y <= span[1] and y not in skip]
        rows = {}
        for h in range(1, HORIZON + 1):
            e, line, hold = (pooled(runs, k, h, span, skip) for k in ('m9', 'line', 'hold'))
            rows[f'h{h}'] = {'n': len(e), 'starts': len([y for y in starts if runs[y]['actual'].shape[1] >= h]), **{g: {
                'mdape': bp.r6(np.median(np.abs(e[:, i]))), 'p80': bp.r6(np.percentile(np.abs(e[:, i]), 80)), 'p90': bp.r6(np.percentile(np.abs(e[:, i]), 90)),
                'bias': bp.r6(e[:, i].mean()), 'line': bp.r6(np.median(np.abs(line[:, i]))), 'hold': bp.r6(np.median(np.abs(hold[:, i]))),
                'within': bp.r6((np.abs(e[:, i]) <= bands[g][h - 1]).mean())} for i, g in enumerate(bp.GROUPS)}}
        out[name] = {'starts': [starts[0], starts[-1]], 'count': len(starts), **rows}
    return out


def by_start(runs, marked):
    """Five years ahead, start by start: the country's error, and across the areas the median and the spread of theirs."""
    out = {}
    for y, r in runs.items():
        if r['actual'].shape[1] < HORIZON:
            continue
        e = r['m9'][:, -1] / r['actual'][:, -1] - 1
        line = r['line'][:, -1] / r['actual'][:, -1] - 1
        out[str(y)] = {'areas': len(e), 'marked': y in marked, 'country': [bp.r6(v) for v in r['country'][-1] / r['countryActual'][-1] - 1],
                       **{g: {'mdape': bp.r6(np.median(np.abs(e[:, i]))), 'p10': bp.r6(np.percentile(e[:, i], 10)), 'p50': bp.r6(np.median(e[:, i])),
                              'p90': bp.r6(np.percentile(e[:, i], 90)), 'line': bp.r6(np.median(np.abs(line[:, i])))} for i, g in enumerate(bp.GROUPS)}}
    return out


def history(root, two, repo, retrieved):
    codes, people, have, used = load(root, two)
    cells, marked = marks(codes, people)
    runs = run(codes, people)
    tested = json.loads(bp.git(repo, 'show', f'{bp.AA_COMMIT}:{bp.AA_BACKTEST}'))
    if (tested['design']['window'], tested['design']['phi'], tested['design']['kMig']) != (WINDOW, bp.PHI, bp.K_MIG):
        raise SystemExit('the published back-test uses another setting')
    bands = {g: [tested['bands'][f'{g}|province|h{h}']['q'] for h in range(1, HORIZON + 1)] for g in bp.GROUPS}
    measured = lambda P, ok=None: [bp.ints(bp.groups(P[yi])) if ok is None or ok[yi] else None for yi in range(len(YEARS))]
    old, new = codes.index(SPLIT['from']), codes.index(SPLIT['new'])
    areas = {'TH': {'a': measured(people.sum(0)), 'p': {str(y): [bp.ints(v) for v in r['country']] for y, r in runs.items()}}}
    for name, P, ok in [*((c, people[i], have[i]) for i, c in enumerate(codes)), (SPLIT['id'], people[old] + people[new], None)]:
        areas[name] = {'a': measured(P, ok), 'p': {str(y): [bp.ints(v) for v in r['m9'][r['names'].index(name)]] for y, r in runs.items() if name in r['names']}}
    _, digest = reg.receipt(root, used)
    return {
        'schema': 'citymeter-population-history/1', 'state': 'modelled', 'label': {'th': 'ทดสอบย้อนหลัง', 'en': 'Back-test'},
        'source': {**SOURCE, 'retrieved': retrieved, **digest},
        'boundary': 'ประเทศและ 77 จังหวัดตามไฟล์ของทะเบียน · หนองคายกับบึงกาฬนับเป็นพื้นที่เดียวในรอบที่ปีฐานถึงก่อน ธ.ค. 2554',
        'counts': 'people with an age in the register, as production counts them (100 = 100 and over); the files have no ages before December 1997',
        'method': {'id': 'M9h', 'window': WINDOW, 'phi': bp.PHI, 'kMig': bp.K_MIG, 'rake': 'provinces to the country, by single age and sex',
                   'published': {'commit': bp.AA_COMMIT, 'assumption_set_id': tested['assumption_set_id'], 'bands': bands}},
        'design': {'years': [f'{y}-12' for y in YEARS], 'starts': [f'{y}-12' for y in STARTS], 'horizon': HORIZON, 'groups': list(bp.GROUPS),
                   'error': 'e = (projected − actual) ÷ actual · mdape = median |e| · p80, p90 = percentiles of |e| · bias = mean e · within = share of |e| inside the published 80 % band',
                   'simple': {'line': 'the straight line over the same base years, each group on its own', 'hold': 'the figure of the start held'},
                   'merged': {'id': SPLIT['id'], 'parts': [SPLIT['from'], SPLIT['new']], 'untilStart': f'{SPLIT["first"] + WINDOW - 1}-12'},
                   'spans': {k: [f'{a}-12', f'{b}-12'] for k, (a, b) in DECADES.items()}},
        'marks': {'rule': f'children under one fewer than {HALF:.0%} of the year before, in a base year of the start', 'cells': cells, 'starts': [f'{y}-12' for y in marked]},
        'fields': {'a': 'people by group each December of design.years (null: the province did not exist yet)',
                   'p': 'by start year: people by group projected for each of the next Decembers (up to five, fewer near the end)'},
        'summary': summary(runs, set(marked), bands), 'byStart': by_start(runs, set(marked)), 'areas': areas}


def build(args):
    two = provinces()
    manifest = args.register / 'manifest.json'
    retrieved = json.loads(manifest.read_text('utf-8'))['fetchedAt'][:10] if manifest.exists() else args.retrieved
    if not retrieved:
        raise SystemExit('give --retrieved YYYY-MM-DD: the folder has no manifest.json')
    return {OUT / 'fill.json': bp.dump(fill(args.register, two, retrieved)), OUT / 'history.json': bp.dump(history(args.register, two, args.administrativearea, retrieved))}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--register', type=Path, default=ROOT / '.cache/dopa', help='folder of the register\'s files: <YYMM>/<YYMM>cc<PP>.txt')
    parser.add_argument('--administrativearea', type=Path, required=True, help='Administrative Area Git clone')
    parser.add_argument('--retrieved', help='the day the files were fetched, when the folder has no manifest.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files = build(args)
    if args.check:
        bad = [str(p.relative_to(ROOT)) for p, body in files.items() if not p.exists() or p.read_bytes() != body]
        bad += [str(p.relative_to(ROOT)) for p in OUT.glob('*') if p not in files]
        if bad:
            print('differs:', ', '.join(bad))
            sys.exit(1)
        print(f'register: {len(files)} files rebuilt byte for byte')
        return
    OUT.mkdir(parents=True, exist_ok=True)
    for p, body in files.items():
        p.write_bytes(body)
    doc = json.loads(files[OUT / 'history.json'])
    five = doc['summary']['all'][f'h{HORIZON}']
    print(f'register: {", ".join(f"{p.name} {len(b) / 1e3:.0f} kB" for p, b in files.items())} · {len(doc["areas"])} areas · starts {doc["design"]["starts"][0]}–{doc["design"]["starts"][-1]} '
          f'· five years ahead n={five["n"]} mdape {five["tot"]["mdape"]:.4f} p80 {five["tot"]["p80"]:.4f} · marked {doc["marks"]["starts"]}')


if __name__ == '__main__':
    main()
