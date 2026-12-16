#!/usr/bin/env python3
"""Build the map snapshot from a pinned Administrative Area Git commit."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'data/latest.json'
PACK_DIR = 'data/trend/population-pack'
COMMIT = '35344d8a54aa5ba05f5b21c891f5fe3312a0fbd9'
MEASURES = ('population', 'population-age-0-14', 'population-age-15-59',
            'population-age-60-plus', 'population-female-15-59')
MEASURED = ('measured', 'measured_zero')
STATES = (*MEASURED, 'no_data', 'out_of_scope', 'suppressed', 'not_yet')


def git(repo, *args):
    return subprocess.check_output(['git', '-C', str(repo), *args])


def latest_row(rows, period, subject):
    matches = [row for row in rows if row[0] == period]
    if len(matches) != 1 or len(matches[0]) != 3:
        raise ValueError(f'{subject}: expected one cell for {period}')
    _, value, state = matches[0]
    valid = (type(value) is int and value > 0 if state == 'measured'
             else type(value) is int and value == 0 if state == 'measured_zero'
             else value is None and state in STATES)
    if not valid:
        raise ValueError(f'{subject}: invalid value or state')
    return [value, state]


def check_sum(parent, children, subject):
    if all(cell[1] in MEASURED for cell in [parent, *children]):
        if parent[0] != sum(cell[0] for cell in children):
            raise ValueError(f'{subject}: child counts do not add up to the parent')


def build(repo, ref):
    commit = git(repo, 'rev-parse', '--verify', f'{ref}^{{commit}}').decode().strip()
    files = sorted(git(repo, 'ls-tree', '-r', '--name-only', commit, '--', PACK_DIR)
                   .decode().splitlines())
    codes = [Path(path).stem for path in files]
    if (len(codes) != 78 or len(set(codes)) != 78 or 'TH' not in codes
            or any(not re.fullmatch(r'[A-Z]{2,4}', code) for code in codes)):
        raise ValueError('Expected the country and 77 province packs')
    hashes, packs = {}, {}
    for code, path in zip(codes, files):
        raw = git(repo, 'show', f'{commit}:{path}')
        pack = json.loads(raw)
        if (pack.get('schema') != 'citymeter-trend-pack/1' or pack.get('area') != code
                or set(pack['measures']) != set(MEASURES) or set(pack['docs']) != set(MEASURES)):
            raise ValueError(f'{path}: unexpected pack schema, area or measures')
        hashes[Path(path).name] = sha256(raw).hexdigest()
        packs[code] = pack['docs']

    start, end = (packs['TH']['population']['time'][k] for k in ('start', 'end'))
    values = {measure: {} for measure in MEASURES}
    sources = {}
    for measure in MEASURES:
        for code, docs in packs.items():
            doc = docs[measure]
            if (doc['schema'] != 'citymeter-trend/1' or doc['measure']['id'] != measure
                    or doc['time']['grain'] != 'month' or doc['time']['start'] != start
                    or doc['time']['end'] != end):
                raise ValueError(f'{code} {measure}: time or measure differs from country pack')
            if set(doc['areas']) != set(docs['population']['areas']):
                raise ValueError(f'{code} {measure}: geography differs by measure')
            areas = {area: latest_row(rows, end, f'{measure} {area}')
                     for area, rows in doc['areas'].items()}
            if code == 'TH':
                if list(areas) != ['TH']:
                    raise ValueError('Country pack must contain only the country')
                continue
            national = latest_row(packs['TH'][measure]['areas']['TH'], end, measure)
            if areas.pop('TH') != national:
                raise ValueError(f'{code}: latest country value differs from country pack')
            province = areas.pop(code)
            if not areas or any(not re.fullmatch(fr'{code}/D/\d{{4}}', area)
                                or doc['parents'].get(area) != code for area in areas):
                raise ValueError(f'{code} {measure}: unexpected district or parent')
            check_sum(province, list(areas.values()), f'{code} {measure}')
            values[measure].update({code: province, **areas})
        national = latest_row(packs['TH'][measure]['areas']['TH'], end, measure)
        check_sum(national, [values[measure][code] for code in codes if code != 'TH'], measure)
        values[measure]['TH'] = national
        sources[measure] = {code: docs[measure]['source']['retrievedAt'] for code, docs in packs.items()}
    return {
        'schema': 'citymeter-population-latest/1', 'source': 'Administrative Area population packs',
        'sourceCommit': commit, 'packSha256': hashes, 'start': start, 'period': end,
        'retrievedAt': sources, 'values': values,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True, help='Administrative Area Git clone')
    parser.add_argument('--commit', default=COMMIT, help='Full commit SHA for the pack release')
    parser.add_argument('--check', action='store_true', help='Check the committed bytes')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-f0-9]{40}', args.commit):
        parser.error('--commit requires a full lowercase Git SHA')
    data = build(args.source, args.commit)
    raw = (json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n').encode()
    if args.check:
        if raw != OUTPUT.read_bytes():
            raise SystemExit('data/latest.json differs from a fresh build')
    else:
        OUTPUT.write_bytes(raw)
    areas = data['values']['population']
    print(f"PASS {data['period']}: {len(data['packSha256'])} packs, {len(areas)} areas, "
          f"{len(areas) * len(MEASURES)} latest cells")


if __name__ == '__main__':
    main()
