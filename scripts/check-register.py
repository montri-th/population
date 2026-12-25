#!/usr/bin/env python3
"""Compare the measured Decembers of the page with the register's own files, province by province, by single age and sex.

  python3 -I scripts/check-register.py --register <folder of the files> --raw <answers> --crosswalk <S.json> --administrativearea <Git clone>

Production is a copy of the register's December files, so every province-December must equal its file once the rows production lacks are
in: those of data/register/fill.json, and the parts of municipalities that come with the published projection. Anything else stops with
the list. The subdistricts are compared by scripts/build-record.py. Needs both inputs that stay outside Git.
"""
import argparse
import importlib.util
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
    parser.add_argument('--administrativearea', type=Path, required=True, help='Administrative Area Git clone')
    args = parser.parse_args()
    _, codes, dec, have, *_ = bp.read_answers(args.raw, args.crosswalk)
    _, whole = bp.register_fill(codes, dec, have)
    rates, parts, steps, _ = bp.placed(args.administrativearea, codes, dec)
    world = bp.World(codes, dec, have, rates)
    people = world.P + bp.add_up(bp.rest_of_districts(world, whole), world.d2p, len(world.provinces))
    equal, bad = 0, []
    for pi, code in enumerate(world.provinces):
        two = next(c[6:8] for c in codes if c[:3] == code)
        for year in bp.YEARS:
            ours, theirs = people[pi, year - bp.FIRST], reg.fold(reg.read(reg.path(args.register, year, two))[0].ages)
            if (ours == theirs).all():
                equal += 1
            else:
                bad.append(f'{code} {year}: {int((theirs - ours).sum()):+d}')
    if bad:
        raise SystemExit('differs from the register: ' + ', '.join(bad))
    print(f'register: {equal} province-Decembers ({bp.FIRST}–{bp.BASE}) equal the file by single age and sex · {len(parts)} parts and {len(steps)} step of municipalities on today\'s count')


if __name__ == '__main__':
    main()
