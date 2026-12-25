"""Read the register's own December files by single age (กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ).

The statistics site of the Department of Provincial Administration serves one text file per province and December:
stat.bora.dopa.go.th · new_stat · file/<YYMM>/<YYMM>cc<PP>.txt (Buddhist year, PP = the province's two digits). A line is one place:
the province first, then each registration office (อำเภอ, เขต, เทศบาล …) followed by its ตำบล or แขวง. Fields are separated by "|":
the name, then men and women by single age 0-100 and over 100 (204 figures, a man and a woman for each age), then five groups of
three (men, women, both): born in a lunar year without a date, in the central house register, not Thai, moving, and everybody.

CityMETER production counts the people with an age (the 204 figures); so does everything read here. The files are kept outside Git:
they are public, large, and the site alone is their source. Three files of December 2019 hold only their province line.
"""
from collections import namedtuple
from hashlib import sha256

import numpy as np

FIELDS = 221
Row = namedtuple('Row', 'name kind ages other')   # kind: P province · O office · S ตำบล or แขวง; ages [sex, 102]; other [5, 3]


def path(root, year, province):
    """The file of a province (two digits) for December of a Gregorian year."""
    yy = (year + 543) % 100
    return root / f'{yy:02d}12' / f'{yy:02d}12cc{province}.txt'


def read(file):
    """Every whole line of a file. A line that is cut short is left out; the first whole line is the province."""
    rows = []
    for line in file.read_bytes().decode('utf-8').lstrip('\ufeff').split('\n'):
        parts = line.rstrip('\r').split('|')
        if len(parts) != FIELDS:
            continue
        figures = np.array([int(x) for x in parts[1:FIELDS - 1]], np.int64)
        name = parts[0].strip()
        kind = 'P' if not rows else 'S' if name.startswith(('ตำบล', 'แขวง')) else 'O'
        rows.append(Row(name, kind, figures[:204].reshape(102, 2).T.copy(), figures[204:].reshape(5, 3)))
    if not rows:
        raise SystemExit(f'{file}: no line of {FIELDS} fields')
    return rows


def fold(ages):
    """[sex, 102] -> [sex, 101]: 100 = 100 and over, as the page counts."""
    out = ages[..., :101].copy()
    out[..., 100] += ages[..., 101]
    return out


def offices(rows):
    """[(office row, [its ตำบล or แขวง rows])] in the order of the file."""
    out = []
    for row in rows[1:]:
        if row.kind == 'O':
            out.append((row, []))
        elif out:
            out[-1][1].append(row)
    return out


def receipt(root, files):
    """Bytes and SHA-256 of each file, and one digest over all of them (sorted by name)."""
    each = {}
    for file in sorted(files):
        body = file.read_bytes()
        each[file.name] = {'bytes': len(body), 'sha256': sha256(body).hexdigest()}
    lines = ''.join(f'{name} {v["sha256"]}\n' for name, v in each.items())
    return each, {'files': len(each), 'bytes': sum(v['bytes'] for v in each.values()), 'sha256': sha256(lines.encode()).hexdigest()}
