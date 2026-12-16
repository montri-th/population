#!/usr/bin/env python3
"""Project bilingual labels from the pinned boundary index; keep public area codes only."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
COMMIT = '54d5cb29aaf3dad19ada052fddcc6b4d2714dcdc'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True, help='Hospital Git clone')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    raw = subprocess.check_output(['git', '-C', str(args.source), 'show',
                                   f'{COMMIT}:data/area-index.json'])
    index = json.loads(raw)
    districts = index['areas']
    names = {'TH': ['ประเทศไทย', 'Thailand']}
    for region in index['provinces']:
        names[region['id']] = [region['name'], region['nameEn']]
    for province, code, th, en in zip(*(districts[k] for k in ('province', 'id', 'name', 'nameEn')), strict=True):
        names[f'{province}/D/{code}'] = [th, en]
    # The Royal Society's directory supplies the one English name missing from the index.
    if names.get('KKN/D/4029') == ['เวียงเก่า', '']:
        names['KKN/D/4029'][1] = 'Wiang Kao'
    latest = json.loads((ROOT / 'data/latest.json').read_bytes())
    if set(names) != set(latest['values']['population']) or any(not all(pair) for pair in names.values()):
        raise ValueError('Boundary index and population pack area keys or bilingual labels differ')
    payload = {'sourceCommit': COMMIT, 'indexSha256': hashlib.sha256(raw).hexdigest(), 'names': names}
    encoded = (json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n').encode()
    out = ROOT / 'data/areas.json'
    if args.check:
        if out.read_bytes() != encoded:
            raise SystemExit('data/areas.json differs from a fresh build')
    else:
        out.write_bytes(encoded)
    print(f'PASS {len(names)} bilingual area names')


if __name__ == '__main__':
    main()
