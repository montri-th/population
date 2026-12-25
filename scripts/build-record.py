#!/usr/bin/env python3
"""Build the long record of the subdistricts and the generations: the published methods tried from every December since 2010.

  python3 -I scripts/build-record.py --register <folder of the files> --raw <answers> --crosswalk <S.json> --names <base answers> --administrativearea <Git clone>
  python3 -I scripts/build-record.py ... --check      rebuild in memory and compare the committed bytes

scripts/build-projection.py tests its methods on five starts, December 2020 to 2024, all across COVID-19: too few for a range a
reader can trust. The register's own files by single age go back further. Administrative Area's reader (scripts/register_lines.py with
scripts/register-lines.json, at the commit this page pins) puts every line of them on today's subdistricts; here the same methods run
on them from every December 2010 to 2024, with the five years before each start (three for the levels above), and are read against what
the register counted later. Everything else is scripts/build-projection.py's own code.

The lines are first compared with production, put on today's count as the page does it: they must be equal for every subdistrict and
every December since 2013, every single age and both sexes. Three provinces whose file of December 2019 holds one line take production's.
The misses of the five recent starts must come out the same by both roads (scripts/build-projection.py checks that too).

Output: data/projection/record.json — the misses by class, group and horizon and by generation, how often a range made of the other starts
by the published rule (the larger of the recent starts and all since 2010, never narrower further out) held each start, and how the lines
compare. The register's files stay outside Git.
"""
import argparse
import importlib.util
import json
from hashlib import sha256
from pathlib import Path
import sys
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('projection', ROOT / 'scripts/build-projection.py')
bp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)
FIRST_START = 2010
FIRST = FIRST_START - bp.WINDOW_SUB
STARTS = range(FIRST_START, bp.BASE)
YEARS = list(range(FIRST, bp.BASE + 1))


def read_lines(args, codes, districts):
    """[subdistrict, year, sex, 101] and the people of a district no subdistrict holds, [district, year, sex, 101], with the files read."""
    with tempfile.TemporaryDirectory() as folder:
        digests = {}
        for name in bp.AA_READ:
            body = bp.git(args.administrativearea, 'show', f'{bp.AA_COMMIT}:{name}')
            (Path(folder) / Path(name).name).write_bytes(body)
            digests[name] = sha256(body).hexdigest()
        module = importlib.util.spec_from_file_location('register_lines', Path(folder) / 'register_lines.py')
        rl = importlib.util.module_from_spec(module)
        module.loader.exec_module(rl)
        places = rl.Places(args.names)
        at, home, files, short = {c[6:]: i for i, c in enumerate(codes)}, {d[6:]: i for i, d in enumerate(districts)}, [], []
        S, rest = np.zeros((len(codes), len(YEARS), 2, 101), np.int64), np.zeros((len(districts), len(YEARS), 2, 101), np.int64)
        for yi, year in enumerate(YEARS):
            for abbr in sorted(places.code):
                file = rl.path(args.register, year, places.code[abbr])
                if not file.exists():
                    if abbr == 'BKN' and year < 2011:
                        continue  # part of Nong Khai until 2011; its lines are placed on today's codes there
                    raise SystemExit(f'{file.name}: missing')
                files.append(file)
                lines = rl.place(places, abbr, year, rl.read(file))
                if not lines:
                    short.append((abbr, year))
                for line in lines:
                    if line.today is None:
                        continue
                    if len(line.today) == 4:
                        rest[home[line.today], yi] += rl.fold(line.ages)
                    else:
                        S[at[line.today], yi] += rl.fold(line.ages)
        return S, rest, short, rl.digest(files), digests


def compare(S, rest, short, rates, whole, codes, districts):
    """The lines against production on today's count since its first December; the short files take production's rows. -> how many are equal"""
    gap, equal = bp.FIRST - FIRST, 0
    for year in bp.YEARS:
        yi = year - FIRST
        lacks = {abbr for abbr, y in short if y == year}
        mine = np.array([c[:3] not in lacks for c in codes])
        S[~mine, yi] = rates[~mine, year - bp.FIRST]
        same = (S[mine, yi] == rates[mine, year - bp.FIRST]).all((1, 2))
        if not same.all():
            wrong = np.array(codes)[mine][~same]
            raise SystemExit(f'{year}-12: {len(wrong)} subdistricts differ from production on today\'s count: {list(wrong[:5])}')
        equal += int(same.sum())
    if (rest[:, gap:] != whole).any():
        raise SystemExit('the people of a district no subdistrict holds differ from data/register/fill.json')
    return equal


def build(args):
    receipts, codes, dec, have, _, men, women = bp.read_answers(args.raw, args.crosswalk)
    _, districts = bp.register_fill(codes, dec, have)
    rates, _, _, _ = bp.placed(args.administrativearea, codes, dec)
    special, _ = bp.special_population(men, women)
    now = bp.World(codes, dec, have, rates)
    S, rest, short, digest, reader_digests = read_lines(args, codes, now.districts)
    equal = compare(S, rest, short, rates, bp.rest_of_districts(now, districts), codes, now.districts)
    world = bp.World(codes, S, S.any((2, 3)), rest=rest, first=FIRST)
    recs = bp.back_test(world, special, lambda i0, n: bp.groups(world.subdistricts(i0, n)), STARTS)
    since, of_recent = bp.percentile80(recs), bp.percentile80(bp.recent(recs))
    classes = {g: {bp.CLASSES[k][0]: [{'n': len(v), 'starts': len({r[0] for r in recs if r[1] == h}), **bp.stats(v), 'p80': bp.r6(bp.p80(v))}
                                      for h in range(1, bp.HORIZON + 1) for v in [bp.cell(recs, k, h, i)]] for k in range(len(bp.CLASSES))} for i, g in enumerate(bp.GROUPS)}
    test = bp.generation_test(world, special, STARTS)
    six = lambda doc: {lvl: {g: [bp.r6(v) for v in row] for g, row in rows.items()} for lvl, rows in doc.items()}
    return {
        'schema': bp.SCHEMA + '#record', 'state': 'modelled', 'label': {'th': 'ลองทายอดีต', 'en': 'Tried on past years'},
        'source': {'name': 'กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ (ไฟล์รายจังหวัด เดือนธันวาคม)', 'nameEn': 'Department of Provincial Administration · registered population by single age (one file per province, December)',
                   'site': 'stat.bora.dopa.go.th', **digest},
        'reader': {'repository': 'administrativearea', 'sha256': reader_digests},
        'design': {'starts': [f'{y}-12' for y in STARTS], 'baseYears': {'subdistrict': bp.WINDOW_SUB, 'above': bp.WINDOW_UP}, 'horizon': bp.HORIZON,
                   'records': int(sum((c >= 0).sum() for _, _, c, _, _ in recs)), 'recent': [f'{y}-12' for y in bp.STARTS],
                   'error': 'e = (projected − actual) ÷ actual · mdape = median |e| · p80, p90 = percentiles of |e| · bias = mean e',
                   'range': 'the larger of the 80th percentiles of |e| over the recent starts and over every start, never narrower further out'},
        'placement': {'decembers': [f'{bp.FIRST}-12', f'{bp.BASE}-12'], 'subdistrictDecembers': equal, 'equalToProduction': equal, 'filesWithOneLine': [f'{a} {y}-12' for a, y in short]},
        'classes': classes, 'p80': {g: [[bp.r6(v) for v in row] for row in since[g]] for g in bp.GROUPS}, 'recentP80': {g: [[bp.r6(v) for v in row] for row in of_recent[g]] for g in bp.GROUPS},
        'coverage': bp.coverage(recs),
        'generations': {'design': 'the ages a generation has at the base, carried to every start', 'tested': bp.generation_stats(test), 'p80': six(bp.generation_p80(test)),
                        'recentP80': six(bp.generation_p80(test, lambda y: y in bp.STARTS)), 'coverage': bp.generation_coverage(test)}}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--register', type=Path, default=ROOT / '.cache/dopa', help='folder of the register\'s files: <YYMM>/<YYMM>cc<PP>.txt, December 2005 on')
    parser.add_argument('--raw', type=Path, default=ROOT / '.cache/projection')
    parser.add_argument('--crosswalk', type=Path, default=ROOT / '.cache/subdistricts/S.json')
    parser.add_argument('--names', type=Path, default=ROOT / '.cache/subdistricts/base', help='production\'s base answers, one per province')
    parser.add_argument('--administrativearea', type=Path, required=True, help='Administrative Area Git clone')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    doc = build(args)
    body = bp.dump(doc)
    if args.check:
        if not bp.RECORD.exists() or bp.RECORD.read_bytes() != body:
            print('differs:', bp.RECORD.relative_to(ROOT))
            sys.exit(1)
        print('record: rebuilt byte for byte')
        return
    bp.RECORD.write_bytes(body)
    print(f'record: {len(body) / 1e3:.0f} kB · {doc["design"]["records"]:,} records from {len(STARTS)} starts · {doc["placement"]["equalToProduction"]:,} subdistrict Decembers equal production · coverage {doc["coverage"]["mean"]}')


if __name__ == '__main__':
    main()
