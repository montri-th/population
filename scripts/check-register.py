#!/usr/bin/env python3
"""Compare the measured Decembers of the page with the register's own files, province by province, by single age and sex.

  python3 -I scripts/check-register.py --register <folder of the files> --raw <answers> --crosswalk <S.json>

Production is a copy of the register's December files, so every province-December must equal its file once the rows of
data/register/fill.json are in. The one difference allowed is a gap named there: a part production leaves out before a December
(the page shows those years without it and says so). Anything else stops with the list. Needs both inputs that stay outside Git.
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
spec = importlib.util.spec_from_file_location('projection', ROOT / 'scripts/build-projection.py')
bp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--register', type=Path, default=ROOT / '.cache/dopa')
    parser.add_argument('--raw', type=Path, default=ROOT / '.cache/subdistricts/raw')
    parser.add_argument('--crosswalk', type=Path, default=ROOT / '.cache/subdistricts/S.json')
    args = parser.parse_args()
    _, codes, dec, have, *_ = bp.read_answers(args.raw, args.crosswalk)
    _, whole, gaps = bp.register_fill(codes, dec, have)
    world = bp.World(codes, dec, have)
    people = world.P + bp.add_up(bp.rest_of_districts(world, whole), world.d2p, len(world.provinces))
    doc = json.loads(bp.FILL.read_text('utf-8'))
    lacking = {}                                      # {(province, year): what a gap leaves out}, read from the same files
    for at, gap in doc['gaps'].items():
        for year in range(bp.FIRST, int(gap['before'][:4])):
            rows = [p for o, parts in reg.offices(reg.read(reg.path(args.register, year, at[6:8]))) if o.name == gap['office'] for p in parts]
            if len(rows) != 2:
                raise SystemExit(f'{at} {year}: {gap["office"]} does not hold two rows')
            lacking[(at[:3], year)] = reg.fold(rows[1].ages)
    equal, allowed, bad = 0, 0, []
    for pi, code in enumerate(world.provinces):
        two = next(c[6:8] for c in codes if c[:3] == code)
        for year in bp.YEARS:
            ours, theirs = people[pi, year - bp.FIRST], reg.fold(reg.read(reg.path(args.register, year, two))[0].ages)
            if (ours == theirs).all():
                equal += 1
            elif (code, year) in lacking and (theirs - ours == lacking[(code, year)]).all():
                allowed += 1
            else:
                bad.append(f'{code} {year}: {int((theirs - ours).sum()):+d}')
    if bad:
        raise SystemExit('differs from the register: ' + ', '.join(bad))
    print(f'register: {equal + allowed} province-Decembers ({bp.FIRST}–{bp.BASE}) · {equal} equal the file by single age and sex · '
          f'{allowed} lack only the gap named in data/register/fill.json ({", ".join(doc["gaps"])})')


if __name__ == '__main__':
    main()
