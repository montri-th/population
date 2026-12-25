#!/usr/bin/env python3
"""Build the projection files: subdistricts five Decembers ahead, and the parameters that let the page change an assumption.

  python3 -I scripts/build-projection.py --raw <answers> --crosswalk <S.json> --administrativearea <Git clone>
  python3 -I scripts/build-projection.py ... --check      rebuild in memory and compare the committed bytes

Inputs stay outside Git: the 77 production population answers with subdistrict detail (raw/lv1S-<PROVINCE>.json.gz with
raw/receipts.json, the same answers scripts/build-subdistricts.py reads) and the table of production ids to public codes.
The published projection of the country, the provinces and the districts comes from Administrative Area at a pinned commit;
this build reproduces every one of its values from the same answers and stops when one differs. It never replaces them.

Production changed the subdistrict it counts some parts of municipalities in and left the earlier months as they were. The same commit of
Administrative Area holds those rows (AA_FILL): a `part` with its people by single age is put where it is counted today, in every December
since 2013, before anything else is read; a `step`, whose people the register's files count elsewhere throughout, stays where it is in the
figures, its people leave the ratios, and it becomes a signed hole, so the page compares those places on the same people at both ends.

What is projected: people with an age in the register, by single year of age and sex, one December to the next.
Method M9h (cohort-change ratios as ratios of sums; births = women 15-49 x the area's rate x its damped trend):
  country, province, district   the published set: three base years, each level raked to the one above
  subdistrict                   five base years (Dec 2020-2025); the birth trend and the share of boys of its district with
                                its own birth level; then raked to the published district, per single age and sex
The two differences for subdistricts come from the back-test (data/projection/backtest.json holds each variant).

A subdistrict is not projected when its register moved 3 % or more in any one of the five base years, or its district's did
in the district's three: that class misses the gate. Under 1,000 people only the total is given. The gate stops the build.

Generations (years of birth) are the same projection read along the birth year. They have a test and a gate of their own: the ages a
generation has at the base are carried to every start of the back-test, so Gen Z (13-28 at the base) is tested on the people
who were 13-28 then. A generation that misses its limit at a level or in a class is not shown there.

The range of a figure is the larger of two 80th percentiles of the misses: of the five recent starts tested here, on production's
Decembers, and of every start since December 2010, on the register's own lines (data/projection/record.json, built by
scripts/build-record.py on this module's code). It is never narrower further out. The gates of what is shown stay on the recent starts,
the test they were set on; the misses the page quotes are those of every start since 2010.

Rows the register has and production does not (data/register/fill.json, built from the register's own files by
scripts/build-history.py) complete the measured Decembers and nothing else: a subdistrict's early Decembers become its own, and a
district whose subdistricts do not add up to the register's row keeps the rest beside them (field `x`), so the district, its
province and the country count what the register counted. No projection, parameter or test reads the rest of a district, and
none of these rows lies inside a base year.

Order after a new December or a new AA_COMMIT: build-subdistricts.py, build-history.py, build-record.py, then this script.

Outputs: data/projection/TH.json (index, country parameters, bands), data/projection/<PROVINCE>.json (parameters, projected figures and
every measured December by single age), data/projection/years.json (the country and the provinces by December), data/places.json (every
district and subdistrict in three Decembers, for the search and the nationwide lists), data/projection/backtest.json and
tests/fixtures/projection-golden.json (values of the unchanged reference code for the JavaScript port). Needs numpy.
"""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/projection'
PLACES = ROOT / 'data/places.json'
FIXTURE = ROOT / 'tests/fixtures/projection-golden.json'
FILL = ROOT / 'data/register/fill.json'
RECORD = ROOT / 'data/projection/record.json'
AA_COMMIT = '44ec47ef5fe74d3c1b2ed915b52326df4a4b512f'
AA_DIR, AA_BACKTEST = 'data/trend/population-projection', 'data/trend/population-projection-backtest.json'
AA_FILL = 'data/trend/population-projection-fill.json'   # the parts of municipalities production counted elsewhere, or not at all
AA_RECORD = 'data/trend/population-projection-record.json'
AA_READ = ('scripts/register_lines.py', 'scripts/register-lines.json', AA_FILL)   # what the long record (scripts/build-record.py) stands on
SCHEMA = 'citymeter-population-projection/1'
FIRST, BASE, HORIZON, PHI, K_MIG = 2013, 2025, 5, 0.9, 1.0
YEARS = list(range(FIRST, BASE + 1))
WINDOW_UP, WINDOW_SUB = 3, 5            # base years of the published levels, and of subdistricts
STARTS = range(2020, BASE)
STEADY = 0.03                           # a register that moves this much in one base year is not projected
SMALL = 1000                            # under this many people only the total is given
SPLIT = 0.1                             # a neighbour that loses this much the December a new subdistrict starts is the one it split from
NEWEST = (2026, 11)
MONTHS = [(y, m) for y in range(FIRST, NEWEST[0] + 1) for m in range(1, 13) if (y, m) <= NEWEST]
GROUPS = {'tot': slice(0, 101), 'g0_14': slice(0, 15), 'g15_59': slice(15, 60), 'g60': slice(60, 101)}
GROUP_TEXT = {'tot': ('คนที่มีอายุในทะเบียน', 'People with an age in the register'), 'g0_14': ('เด็กอายุ 0–14 ปี', 'Children aged 0–14'),
              'g15_59': ('คนอายุ 15–59 ปี', 'People aged 15–59'), 'g60': ('คนอายุ 60 ปีขึ้นไป', 'People aged 60 and over')}
# Class of a subdistrict: its people at the start, unless it holds a special population or its register is not steady.
CLASSES = [('s1', 0, 2500), ('s2', 2500, 5000), ('s3', 5000, 10000), ('s4', 10000, 20000), ('s5', 20000, 10 ** 9), ('sp', None, None), ('un', None, None)]
SHOWN = 6                               # the last class is never shown
GATE = {'id': 'G-T5-S', 'status': 'applied', 'record': 'set A of the TS-50 backtest report, written there for subdistricts; five years ahead, class by class',
        'limits': {'tot': 0.03, 'g0_14': 0.08}, 'coverage': [0.75, 0.85],
        'stricter': {'g15_59': 0.03, 'g60': 0.03, 'note': 'set A names no limit for these two groups; this build holds them to the total\'s'}}
# Generations by year of birth (scheme lds-report-r2); a birth year is the December's year minus the age, so it can be one year off.
GENERATIONS = {'silent': (None, 1945), 'boomer': (1946, 1964), 'x': (1965, 1980), 'y': (1981, 1996), 'z': (1997, 2012), 'alpha': (2013, 2024), 'beta': (2025, None)}
GEN_GATE = {'horizon': HORIZON, 'limits': {'silent': 0.08, 'boomer': 0.03, 'x': 0.03, 'y': 0.03, 'z': 0.03, 'alpha': 0.03, 'beta': 0.08}, 'coverage': [0.75, 0.85],
            'coverageOn': 'at least the first in both records; at most the second in the record that sets the range, since the range is the wider of two and holds more often in the other',
            'on': 'the start of December 2020, the test the limits were set on',
            'note': 'born before the base: 3 %, the limit of the total; the two ends of life take 8 %, the limit of ages 0-14: Beta rests on projected births, Silent (80 and over at the base) on the deaths of a small group'}
LEVELS = ('country', 'province', 'district', *[c[0] for c in CLASSES])
GOLDEN = {'400114': 57070}              # M9 as written, five base years, December 2030, one person either way


# ---- the reference code of method M9, unchanged ----
def fold(a):
    """a: [..., 102] index 101 = มากกว่า 100 ปี -> [..., 101] โดย index 100 = 100 ปีขึ้นไป"""
    b = np.asarray(a)[..., :101].astype(float).copy()
    b[..., 100] += np.asarray(a)[..., 101]
    return b


def ccr(P, i0, window=5):
    """P: ปี x 101 (เพศเดียว, folded); i0 = index ปีฐาน
    คืน CCR รายอายุ โดย index a = อัตราส่วนของคนที่เข้าสู่อายุ a"""
    num = np.zeros(101)
    den = np.zeros(101)
    for i in range(i0 - window, i0):
        num[1:100] += P[i + 1][1:100]
        den[1:100] += P[i][0:99]
        num[100] += P[i + 1][100]
        den[100] += P[i][99] + P[i][100]
    return np.where(den > 0, num / np.maximum(den, 1e-9), 1.0)


def step(pm, pf, cm, cf):
    """เลื่อนทุกรุ่นขึ้นหนึ่งปีด้วย CCR; index 0 (เด็กเกิดใหม่) ยังเป็น 0 ให้ผู้เรียกใส่เอง"""
    nm, nf = np.zeros(101), np.zeros(101)
    nm[1:100] = pm[0:99] * cm[1:100]
    nf[1:100] = pf[0:99] * cf[1:100]
    nm[100] = (pm[99] + pm[100]) * cm[100]
    nf[100] = (pf[99] + pf[100]) * cf[100]
    return nm, nf


def project_m9(m, f, nat_m, nat_f, i0, years=10, window=5, phi=0.9, k_mig=1.0, birth_trend=True):
    """m, f: พื้นที่ (ปี x 101); nat_m, nat_f: ระดับประเทศ แถวปีเดียวกัน
    คืน list ของ (ชาย, หญิง) รายอายุเดี่ยว ปี T0+1 ... T0+years"""
    sm, sf = ccr(nat_m, i0, window), ccr(nat_f, i0, window)
    cm, cf = ccr(m, i0, window), ccr(f, i0, window)
    cm = sm * (1 + k_mig * (np.where(sm > 0, cm / sm, 1.0) - 1))
    cf = sf * (1 + k_mig * (np.where(sf > 0, cf / sf, 1.0) - 1))
    xs = np.arange(-window, 1)
    ratio = np.array([(m[i0 + x][0] + f[i0 + x][0]) / max(f[i0 + x][15:50].sum(), 1.0) for x in xs])
    g, ln_r0 = np.polyfit(xs, np.log(np.maximum(ratio, 1e-9)), 1)
    r0 = np.exp(ln_r0)
    boys = sum(m[i0 + x][0] for x in xs)
    srb = boys / max(boys + sum(f[i0 + x][0] for x in xs), 1.0)
    pm, pf, out = m[i0].copy(), f[i0].copy(), []
    for t in range(1, years + 1):
        nm, nf = step(pm, pf, cm, cf)
        cum = g * sum(phi ** j for j in range(1, t + 1)) if birth_trend else 0.0
        births = nf[15:50].sum() * r0 * np.exp(cum)
        nm[0], nf[0] = births * srb, births * (1 - srb)
        out.append((nm, nf))
        pm, pf = nm, nf
    return out


# ---- the same method for many areas at once: P [areas, years, sex, 101] ----
def sums(P, i0, w):
    """Numerators and denominators of the cohort-change ratios over the base years, [areas, sex, 101]."""
    A, B = P[:, i0 - w + 1:i0 + 1].astype(float), P[:, i0 - w:i0].astype(float)
    num, den = np.zeros(P.shape[:1] + (2, 101)), np.zeros(P.shape[:1] + (2, 101))
    num[..., 1:100], den[..., 1:100] = A[..., 1:100].sum(1), B[..., 0:99].sum(1)
    num[..., 100], den[..., 100] = A[..., 100].sum(1), (B[..., 99] + B[..., 100]).sum(1)
    return num, den


def ratio(num, den):
    return np.where(den > 0, num / np.maximum(den, 1e-9), 1.0)


def scale_migration(c, nat, k):
    """The area's ratio against the country's, scaled by k; never below 0 (k over 1 would give negative people in tiny old ages)."""
    return c if k == 1 else np.maximum(nat * (1 + k * (np.where(nat > 0, c / np.where(nat > 0, nat, 1), 1.0) - 1)), 0.0)


def fit_births(P, i0, w):
    """Rate at the base, yearly trend of its logarithm, share of boys, as the reference fits them."""
    s = slice(i0 - w, i0 + 1)
    born, women = P[:, s, :, 0].astype(float), P[:, s, 1, 15:50].astype(float).sum(-1)
    xs = np.arange(-w, 1.0)
    y = np.log(np.maximum(born.sum(-1) / np.maximum(women, 1.0), 1e-9))
    g = ((xs - xs.mean()) * (y - y.mean(1, keepdims=True))).sum(1) / ((xs - xs.mean()) ** 2).sum()
    boys = born[..., 0].sum(1)
    return np.exp(y.mean(1) - g * xs.mean()), g, boys / np.maximum(born.sum((1, 2)), 1.0)


def own_level(P, i0, w, g):
    """The area's birth rate at the base when its trend g is given: its births over what the trend gives at a rate of 1."""
    s = slice(i0 - w, i0 + 1)
    born, women = P[:, s, :, 0].astype(float).sum((1, 2)), P[:, s, 1, 15:50].astype(float).sum(-1)
    return born / np.maximum((women * np.exp(g[:, None] * np.arange(-w, 1.0))).sum(1), 1e-9)


def run(base, c, r0, g, srb, years, phi):
    """[areas, years, sex, 101] from the base ages, the ratios and the birth parameters."""
    p, out, cum = base.astype(float), np.zeros((len(base), years, 2, 101)), 0.0
    for t in range(1, years + 1):
        n = np.zeros_like(p)
        n[..., 1:100] = p[..., 0:99] * c[..., 1:100]
        n[..., 100] = (p[..., 99] + p[..., 100]) * c[..., 100]
        cum += phi ** t
        births = n[:, 1, 15:50].sum(1) * r0 * np.exp(g * cum)
        n[:, 0, 0], n[:, 1, 0] = births * srb, births * (1 - srb)
        out[:, t - 1] = p = n
    return out


def m9(P, nat, i0, years, w, phi=PHI, k=K_MIG, rates=None):
    """`rates`: the rows the ratios and the births come from, when they are not the rows the projection starts from."""
    R = P if rates is None else rates
    c = scale_migration(ratio(*sums(R, i0, w)), ratio(*sums(nat[None], i0, w)), k)
    return run(P[:, i0], c, *fit_births(R, i0, w), years, phi)


def groups(X):
    """[..., sex, 101] -> [..., 4 groups]"""
    ages = X.sum(-2)
    return np.stack([ages[..., s].sum(-1) for s in GROUPS.values()], -1)


def add_up(X, parent, n):
    out = np.zeros((n,) + X.shape[1:])
    np.add.at(out, parent, X)
    return out


def rake(child, parent, target):
    """Each cell of the children scaled to the parent's: how the published levels are made to add up."""
    s = add_up(child, parent, len(target))
    f = np.where(s > 0, target / np.maximum(s, 1e-9), 1.0)
    return child * f[parent], f


def rake_whole(child, parent, target):
    """As rake; a cell every child leaves empty is shared by their people of that sex and broad age group, so the sum is whole."""
    out, _ = rake(child, parent, target)
    s = add_up(child, parent, len(target))
    for sl in (GROUPS['g0_14'], GROUPS['g15_59'], GROUPS['g60']):
        weight = child[..., sl].sum(-1, keepdims=True)
        whole = add_up(weight, parent, len(target))
        left = np.where(s[..., sl] > 0, 0.0, target[..., sl])
        out[..., sl] += np.where(whole[parent] > 0, weight / np.maximum(whole[parent], 1e-9), 0.0) * left[parent]
    return out


# ---- inputs ----
def git(repo, *args):
    return subprocess.check_output(['git', '-C', str(repo), *args], stderr=subprocess.DEVNULL)


def read_answers(raw, crosswalk):
    receipts = json.loads((raw / 'receipts.json').read_text('utf-8'))
    smap = json.loads(crosswalk.read_text('utf-8'))['map']
    index = {ym: i for i, ym in enumerate(MONTHS)}
    codes, dec, have, now, men, women = [], [], [], [], [], []
    provinces = sorted(c for c in receipts if c != 'TH')
    if len(provinces) != 77:
        raise SystemExit('expected 77 province answers')
    for code in provinces:
        body = gzip.decompress((raw / f'lv1S-{code}.json.gz').read_bytes())
        digest = sha256(body).hexdigest()
        published = json.loads((ROOT / f'data/subdistricts/{code}.json').read_text('utf-8'))['source']['sha256']
        if digest != receipts[code]['sha256'] or digest != published:
            raise SystemExit(f'{code}: the answer differs from its receipt or from the one behind data/subdistricts')
        for uuid, item in sorted(json.loads(body)['value']['subdistrictDatas'].items(), key=lambda kv: smap[kv[0]]):
            d, h, n = np.zeros((len(YEARS), 2, 101), np.int64), np.zeros(len(YEARS), bool), np.zeros((2, 101), np.int64)
            mm, ff = np.full(len(MONTHS), np.nan), np.full(len(MONTHS), np.nan)
            for r in item['rows']:
                if not r['tot']:
                    continue  # production writes 0 for a month it does not have
                mm[index[(r['y'], r['m'])]], ff[index[(r['y'], r['m'])]] = sum(r['ms'][19:24]), sum(r['fs'][19:24])
                if r['m'] == 12 and r['y'] <= BASE:
                    d[r['y'] - FIRST], h[r['y'] - FIRST] = [fold(r['ms']), fold(r['fs'])], True
                if (r['y'], r['m']) == NEWEST:
                    n[:] = [fold(r['ms']), fold(r['fs'])]
            codes.append(smap[uuid]); dec.append(d); have.append(h); now.append(n); men.append(mm); women.append(ff)
    order = np.argsort(codes)
    pick = lambda x: np.array(x)[order]
    return receipts, [codes[i] for i in order], pick(dec), pick(have), pick(now), pick(men), pick(women)


def register_fill(codes, dec, have):
    """The register's own rows where production has none (data/register/fill.json). A subdistrict's rows go into its Decembers
    here; a district's whole rows are returned for `rest_of_districts`: {district: {year: [sex, 101]}}. A December production
    already has is never replaced."""
    doc = json.loads(FILL.read_text('utf-8'))
    row = lambda v: np.array(v, np.int64).reshape(2, 101)
    for at, sub in doc['subdistricts'].items():
        for month, v in sub['rows'].items():
            si, y = codes.index(at), int(month[:4]) - FIRST
            if have[si, y] or FIRST + y >= STARTS[0] - WINDOW_SUB:
                raise SystemExit(f'{at} {month}: production has this December, or it is a base year of the projection or of its test')
            dec[si, y], have[si, y] = row(v), True
    districts = {at: {int(month[:4]): row(v) for month, v in d['rows'].items()} for at, d in doc['districts'].items()}
    fill = {'th': doc['source']['name'], 'en': doc['source']['nameEn'], 'site': doc['source']['site'], 'retrieved': doc['source']['retrieved'],
            'subdistricts': {at: sorted(int(month[:4]) for month in sub['rows']) for at, sub in doc['subdistricts'].items()}}
    return fill, districts


def placed(repo, codes, dec):
    """Put every December on today's count, from the corrections of the published projection (AA_FILL at the pinned commit). Production
    counted some parts of municipalities in another subdistrict, or nowhere, before a month and left the earlier Decembers as they were:
    the part leaves the one and joins the other here. A `step` is a set of people production moved who are no line of the register's
    files: no December changes, and the ratios take them where the files count them throughout.
    -> (rows for the ratios, the parts, the steps); `dec` is changed in place."""
    doc = json.loads(git(repo, 'show', f'{AA_COMMIT}:{AA_FILL}'))
    row = lambda v: np.array(v, np.int64).reshape(2, 101)
    at = lambda part, side: f"{part['to'][-1].split('/')[0]}/S/{part['tambon'][side]}"
    def put(X, sub, month, people, sign, what):
        cell = X[codes.index(sub), int(month[:4]) - FIRST]
        cell += sign * people
        if (cell < 0).any():
            raise SystemExit(f'{what} {month}: {sub} does not hold these people')
    parts, steps, checks = [], [], {}
    for part in doc['parts']:
        rows = {month: row(v) for month, v in part['rows'].items()}
        if len(part['tambon']['today']) == 4:  # people of a district no subdistrict holds: its whole row is in data/register/fill.json
            checks[part['to'][-1]] = rows
            continue
        into, out_of = at(part, 'today'), at(part, 'before') if 'before' in part['tambon'] else None
        for month, people in rows.items():
            put(dec, into, month, people, 1, part['id'])
            if out_of:
                put(dec, out_of, month, people, -1, part['id'])
        parts.append({'id': part['id'], 'th': part['th'], 'en': part['en'], 'changed': part['changed'], 'to': into, **({'from': out_of} if out_of else {}),
                      'years': sorted(int(m[:4]) for m in rows), 'people': {int(m[:4]): int(p.sum()) for m, p in rows.items()}, 'estimated': [int(m[:4]) for m in part.get('estimated', [])]})
    rates = dec.copy()
    for part in doc['steps']:
        into, out_of, rows = at(part, 'today'), at(part, 'before'), {month: row(v) for month, v in part['rows'].items()}
        for month, people in rows.items():
            put(rates, out_of, month, people, 1, part['id'])
            put(rates, into, month, people, -1, part['id'])
        first = min(rows)
        if f'{int(first[:4]) - 1}-12' >= part['changed'] or max(rows) != f'{BASE}-12' or len(rows) != BASE - int(first[:4]) + 1:
            raise SystemExit(f'{part["id"]}: the step does not run from its first December to the base')
        steps.append({'id': part['id'], 'th': part['th'], 'en': part['en'], 'changed': part['changed'], 'to': into, 'from': out_of, 'before': int(first[:4]),
                      'first': rows[first].sum(0), 'base': rows[f'{BASE}-12'].sum(0)})
    return rates, parts, steps, checks


def record_of(repo):
    """The long record, made with what the pinned commit holds."""
    doc = json.loads(RECORD.read_text('utf-8'))
    now = {name: sha256(git(repo, 'show', f'{AA_COMMIT}:{name}')).hexdigest() for name in AA_READ}
    if doc['reader']['sha256'] != now:
        raise SystemExit('data/projection/record.json was made with another reader or other corrections: run scripts/build-record.py')
    return doc


def rest_of_districts(world, districts):
    """[district, year, sex, 101]: the people of a district's register row that its subdistricts do not hold, for the measured figures only."""
    rest = np.zeros_like(world.D)
    for at, rows in districts.items():
        di = world.districts.index(at)
        for year, whole in rows.items():
            left = whole - world.D[di, year - FIRST]
            if (left < 0).any() or not left.any() or year >= BASE:
                raise SystemExit(f'{at} {year}: the register row does not hold its subdistricts, adds nothing, or is the base')
            rest[di, year - FIRST] = left
    return rest


def special_population(men, women):
    """Men aged 19-23 at least 1.3 times the women and 100 more (mean of the Decembers); `cycle` when they also fall at
    least 5 % on average both in April and in October. A sign in the figures, not a finding about any institution."""
    index = {ym: i for i, ym in enumerate(MONTHS)}
    decs = [index[(y, 12)] for y in YEARS]
    with np.errstate(all='ignore'):
        flag = (np.nanmean(men[:, decs] / women[:, decs], 1) >= 1.3) & (np.nanmean(men[:, decs] - women[:, decs], 1) >= 100)
        change = {m: np.nanmean([men[:, index[(y, m)]] / men[:, index[(y, m)] - 1] - 1 for y in range(FIRST, NEWEST[0] + 1) if (y, m) in index], 0)
                  for m in (4, 10)}
    return flag, flag & (change[4] <= -0.05) & (change[10] <= -0.05)


def yearly_moves(people, i0, w):
    """The largest yearly change, up or down, inside the base years."""
    p = people[:, i0 - w:i0 + 1].astype(float)
    return np.abs(p[:, 1:] / np.maximum(p[:, :-1], 1.0) - 1).max(1)


class World:
    """The areas and their Decembers. dec [subdistrict, year, sex, 101]: the people counted; `rates`: the same with a step taken out
    (`placed`), for the ratios, the births and the steadiness of a register; `rest`: the people of a district's register row its
    subdistricts do not hold; `first`: the year of the first December."""
    def __init__(self, codes, dec, have, rates=None, rest=None, first=FIRST):
        self.codes, self.S, self.have, self.first = codes, dec, have, first
        self.R = dec if rates is None else rates
        self.districts = sorted({f'{c[:3]}/D/{c[6:10]}' for c in codes})
        self.provinces = sorted({c[:3] for c in codes})
        di, pi = {d: i for i, d in enumerate(self.districts)}, {p: i for i, p in enumerate(self.provinces)}
        self.s2d = np.array([di[f'{c[:3]}/D/{c[6:10]}'] for c in codes])
        self.d2p = np.array([pi[d[:3]] for d in self.districts])
        above = lambda X: add_up(X, self.s2d, len(self.districts)) + (0 if rest is None else rest)
        self.D = above(dec)
        self.RD = self.D if rates is None else above(rates)
        self.P = add_up(self.D, self.d2p, len(self.provinces))
        self.T = self.P.sum(0)
        if (add_up(self.RD, self.d2p, len(self.provinces)) != self.P).any():
            raise SystemExit('a step crosses the border of a province')
        self._upper = {}

    def upper(self, i0, years):
        """The published levels at a start: country, provinces raked to it, districts raked to their province."""
        if (i0, years) not in self._upper:
            t = m9(self.T[None], self.T, i0, years, WINDOW_UP)
            p, f = rake(m9(self.P, self.T, i0, years, WINDOW_UP), np.zeros(len(self.provinces), int), t)
            d, _ = rake(m9(self.D, self.T, i0, years, WINDOW_UP, rates=self.RD), self.d2p, p)
            self._upper[(i0, years)] = (t, p, d, f[0])
        return self._upper[(i0, years)]

    def births_of(self, i0, w):
        """A subdistrict's birth parameters: its district's trend and share of boys, its own level."""
        _, g, srb = fit_births(self.RD, i0, w)
        return own_level(self.R, i0, w, g[self.s2d]), g[self.s2d], srb[self.s2d]

    def subdistricts(self, i0, years, w=WINDOW_SUB, pooled=True):
        """Raked to the published district of the same start. Areas whose window is not whole take three base years (13 แขวง
        counted from autumn 2017); they only fill the district's sum and are left out of the test."""
        out = np.zeros((len(self.codes), years, 2, 101))
        for width, sel in ((w, self.whole(i0, w)), (WINDOW_UP, ~self.whole(i0, w))):
            if sel.any():
                births = self.births_of(i0, width) if pooled else fit_births(self.R, i0, width)
                out[sel] = run(self.S[sel, i0], ratio(*sums(self.R, i0, width))[sel], *(b[sel] for b in births), years, PHI)
        return rake_whole(out, self.s2d, self.upper(i0, years)[2])

    def whole(self, i0, w):
        return self.have[:, i0 - w:i0 + 1].all(1)

    def klass(self, i0, special):
        people, above = self.R.sum((2, 3)), self.RD.sum((2, 3))
        size = np.digitize(self.S[:, i0].sum((1, 2)), [c[2] for c in CLASSES[:4]])
        moved = (yearly_moves(people, i0, WINDOW_SUB) >= STEADY) | (yearly_moves(above, i0, WINDOW_UP) >= STEADY)[self.s2d]
        return np.where(moved, 6, np.where(special, 5, size))


# ---- the back-test ----
def back_test(world, special, project, starts=STARTS):
    """[(start, horizon, class (-1: window not whole), people at the start, errors [areas, 4])]; e = (projected - actual) / actual."""
    out = []
    for y in starts:
        i0 = y - world.first
        proj = project(i0, min(HORIZON, BASE - y))
        k = np.where(world.whole(i0, WINDOW_SUB), world.klass(i0, special), -1)
        for h in range(1, min(HORIZON, BASE - y) + 1):
            actual = groups(world.S[:, i0 + h].astype(float))
            e = np.where(actual > 0, proj[:, h - 1] / np.maximum(actual, 1.0) - 1, np.nan)
            out.append((y, h, k, world.S[:, i0].sum((1, 2)), e))
    return out


def cell(recs, k, h, g, skip=None):
    rows = [e[c == k, g] for y, hh, c, _, e in recs if hh == h and y != skip]
    v = np.concatenate(rows) if rows else np.zeros(0)
    return v[~np.isnan(v)]


def r6(x):
    return round(float(x), 6)


def stats(v):
    a = np.abs(v)
    return {'mdape': r6(np.median(a)), 'p90': r6(np.percentile(a, 90)), 'bias': r6(np.mean(v))}


def table(recs, horizons=range(1, HORIZON + 1)):
    return {f'{CLASSES[k][0]}|h{h}': {'n': len(cell(recs, k, h, 0)), **{g: stats(cell(recs, k, h, i)) for i, g in enumerate(GROUPS)}}
            for h in horizons for k in range(len(CLASSES))}


def p80(e):
    return float(np.percentile(np.abs(e), 80)) if len(e) else np.nan


def percentile80(recs, skip=None):
    """The 80th percentile of |e|: {group: [class][horizon]}, for the classes that are shown; no start that far ahead: nan."""
    return {g: np.array([[p80(cell(recs, k, h, i, skip)) for h in range(1, HORIZON + 1)] for k in range(SHOWN)]) for i, g in enumerate(GROUPS)}


def widest(recent, since):
    """The range's rule: the larger of the two records at each horizon, never narrower further out."""
    return np.maximum.accumulate(np.fmax(recent, since), -1)


def recent(recs):
    return [r for r in recs if r[0] in STARTS]


def coverage(recs):
    """Leave one start out: the range the other starts make by the published rule, and how often it held the figures of the start left out."""
    starts, inside, total, by_start = sorted({r[0] for r in recs}), {}, {}, {}
    for y in starts:
        r, s = percentile80([x for x in recent(recs) if x[0] != y]), percentile80(recs, skip=y)
        own, held = [x for x in recs if x[0] == y], {g: [] for g in GROUPS}
        for i, g in enumerate(GROUPS):
            q = widest(r[g], s[g])
            for k in range(SHOWN):
                for h in sorted({x[1] for x in own}):
                    ok = np.abs(cell(own, k, h, i)) <= q[k, h - 1]
                    name = f'{g}|{CLASSES[k][0]}|h{h}'
                    inside[name], total[name] = inside.get(name, 0) + int(ok.sum()), total.get(name, 0) + len(ok)
                    held[g].append(ok)
        by_start[f'{y}-12'] = {g: r6(np.concatenate(v).mean()) for g, v in held.items()}
    cells = {c: r6(inside[c] / total[c]) for c in sorted(inside)}
    mean = {g: r6(np.mean([v for c, v in cells.items() if c.startswith(g + '|')])) for g in GROUPS}
    low = min(cells.items(), key=lambda x: x[1])
    return {'cells': cells, 'mean': mean, 'lowestCell': {'cell': low[0], 'value': low[1]}, 'byStart': by_start}


def structure(world, recs, proj):
    """How far the age-sex shape is off five years ahead: the share of people in the wrong five-year band, in points."""
    i0 = STARTS[0] - world.first
    band = lambda X: np.stack([X[..., a:a + 5].sum(-1) for a in range(0, 100, 5)] + [X[..., 100]], -1).sum(1)
    share = lambda X: band(X) / np.maximum(band(X).sum(1, keepdims=True), 1.0)
    actual = share(world.S[:, i0 + HORIZON].astype(float))
    miss = {n: 50 * np.abs(share(X) - actual).sum(1) for n, X in (('projected', proj), ('held', world.S[:, i0].astype(float)))}
    k = next(r[2] for r in recs if r[1] == HORIZON)
    return {CLASSES[c][0]: {n: round(float(np.median(v[k == c])), 2) for n, v in miss.items()} for c in range(SHOWN)}


def straight(world, i0, years, kind):
    """The simple methods, on each group's own series: hold the base, or the straight line over the same base years."""
    s = groups(world.S[:, i0 - WINDOW_SUB:i0 + 1].astype(float))
    xs = np.arange(-WINDOW_SUB, 1.0)
    slope = (s * (xs - xs.mean())[None, :, None]).sum(1) / ((xs - xs.mean()) ** 2).sum()
    return np.stack([s[:, -1] if kind == 'hold' else s.mean(1) + slope * (h - xs.mean()) for h in range(1, years + 1)], 1)


def newest_month(world, now, proj, k):
    """The projection read at the newest month (eleven twelfths of the first step) against what was measured then."""
    base, actual = groups(world.S[:, -1].astype(float)), groups(now.astype(float))
    e = (base + (proj[:, 0] - base) * NEWEST[1] / 12) / np.maximum(actual, 1.0) - 1
    ok = (k < SHOWN) & (actual[:, 0] > 0)
    return {'month': f'{NEWEST[0]}-{NEWEST[1]:02d}', 'n': int(ok.sum()), **{g: stats(e[ok, i]) for i, g in enumerate(GROUPS)}}


def check_gate(result, cover):
    rows, ok = [], True
    limits = {**GATE['limits'], **{g: v for g, v in GATE['stricter'].items() if g != 'note'}}
    for c, _, _ in CLASSES:
        value = {g: result[f'{c}|h{HORIZON}'][g]['mdape'] for g in GROUPS}
        passed = {g: value[g] <= limits[g] for g in GROUPS}
        rows.append({'class': c, 'n': result[f'{c}|h{HORIZON}']['n'], 'mdape': value, 'pass': passed, 'shown': all(passed.values())})
    lo, hi = GATE['coverage']
    covered = all(lo <= v <= hi for v in cover['mean'].values())
    ok = covered and all(r['shown'] for r in rows[:SHOWN]) and not rows[SHOWN]['shown']
    return {**GATE, 'classes': rows, 'coverageMean': cover['mean'], 'coveragePass': covered}, ok


# ---- files ----
def dump(obj):
    return (json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')


def ints(x):
    return [int(v) for v in np.rint(x).ravel()]


def g10(x):
    return float(f'{float(x):.10g}')


def params(P, i0, w, rates=None):
    """Base ages, denominators and numerators minus denominators of the ratios: men 0-100 then women 0-100, whole people."""
    num, den = sums(P if rates is None else rates, i0, w)
    return ints(P[0, i0]), ints(den[0]), ints(num[0] - den[0])


# ---- generations ----
def born(ages, year):
    """[..., 101] people by single age in December of `year` -> [..., 7] people by generation."""
    span = [(0 if b is None else max(0, year - b), 100 if a is None else min(100, year - a)) for a, b in GENERATIONS.values()]
    return np.stack([ages[..., lo:hi + 1].sum(-1) if hi >= lo else np.zeros(ages.shape[:-1]) for lo, hi in span], -1)


def generation_test(world, special, starts=STARTS):
    """{level: [(start, horizon, errors [areas, 7])]}: a start stands for the base, so `years after the base` picks the ages."""
    out = {lvl: [] for lvl in LEVELS}
    for y in starts:
        i0, n = y - world.first, min(HORIZON, BASE - y)
        t, p, d, _ = world.upper(i0, n)
        s, k = world.subdistricts(i0, n), np.where(world.whole(i0, WINDOW_SUB), world.klass(i0, special), -1)
        for h in range(1, n + 1):
            for name, model, actual, pick in [('country', t, world.T[None], None), ('province', p, world.P, None), ('district', d, world.D, None),
                                              *[(CLASSES[c][0], s, world.S, k == c) for c in range(len(CLASSES))]]:
                was, now = born(model[:, h - 1].sum(1), BASE + h), born(actual[:, i0 + h].sum(1).astype(float), BASE + h)
                e = np.where(now > 0, was / np.maximum(now, 1.0) - 1, np.nan)
                out[name].append((y, h, e if pick is None else e[pick]))
    return out


def generation_pool(test, lvl, h, i, keep=lambda y: True):
    rows = [e[:, i] for y, hh, e in test[lvl] if hh == h and keep(y)]
    v = np.concatenate(rows) if rows else np.zeros(0)
    return v[~np.isnan(v)]


def generation_stats(test):
    """How many cases five years ahead, their median and 90th percentile, and the mean with its sign."""
    pool = {lvl: [generation_pool(test, lvl, HORIZON, i) for i in range(len(GENERATIONS))] for lvl in LEVELS}
    return {lvl: {g: {'n': int(len(pool[lvl][i])), **stats(pool[lvl][i])} for i, g in enumerate(GENERATIONS)} for lvl in LEVELS}


def generation_p80(test, keep=lambda y: True):
    return {lvl: {g: [p80(generation_pool(test, lvl, h, i, keep)) for h in range(1, HORIZON + 1)] for i, g in enumerate(GENERATIONS)} for lvl in LEVELS}


def generation_bands(now, since):
    """The published rule for every level and generation. The country has one area a year, so it takes the provinces' range."""
    out = {lvl: {g: [r6(v) for v in widest(np.array(now[lvl][g], float), np.array(since[lvl][g], float))] for g in GENERATIONS} for lvl in LEVELS}
    return {**out, 'country': out['province']}


def generation_coverage(test):
    """{level: {generation: how often the range the other starts make by the published rule held the start left out}}."""
    starts, inside, total = sorted({y for y, _, _ in test['province']}), {}, {}
    for y in starts:
        q = generation_bands(generation_p80(test, lambda x: x != y and x in STARTS), generation_p80(test, lambda x: x != y))
        for lvl in LEVELS:
            for i, g in enumerate(GENERATIONS):
                for h in (h for h in range(1, min(HORIZON, BASE - y) + 1) if not np.isnan(q[lvl][g][h - 1])):  # five years ahead has one recent start
                    miss = np.abs(generation_pool(test, lvl, h, i, lambda x: x == y))
                    inside[(lvl, g)] = inside.get((lvl, g), 0) + int((miss <= q[lvl][g][h - 1]).sum())
                    total[(lvl, g)] = total.get((lvl, g), 0) + len(miss)
    return {lvl: {g: r6(inside[(lvl, g)] / total[(lvl, g)]) for g in GENERATIONS} for lvl in LEVELS}


def generation_shown(tested):
    """A generation is shown at a level where its median miss five years ahead keeps to its limit (the country: the provinces')."""
    out = {lvl: {g: bool(tested[lvl][g]['mdape'] <= GEN_GATE['limits'][g]) and lvl != 'un' for g in GENERATIONS} for lvl in LEVELS}
    return {**out, 'country': out['province']}


VLQ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'


def packed(ages, have):
    """The measured Decembers before the base, newest first, by single age 0-100 (both sexes): each value minus the people one year older a
    year later, so a birth year that nobody joins or leaves is a run of zeros. Written as base64 VLQ. Stops at the first December without data."""
    out = []
    for y in range(len(ages) - 2, -1, -1):
        if not have[y]:
            break
        d = ages[y].copy()
        d[:99] -= ages[y + 1][1:100]
        for n in d.tolist():
            v = (-n << 1) | 1 if n < 0 else n << 1
            while True:
                digit, v = v & 31, v >> 5
                out.append(VLQ[digit | (32 if v else 0)])
                if not v:
                    break
    return ''.join(out)


def published(repo, world, i0):
    """The published values at the pinned commit, each checked against this build's own from the same answers."""
    t, p, d, f = world.upper(i0, HORIZON)
    own = {'TH': groups(t[0]), **{c: groups(p[i]) for i, c in enumerate(world.provinces)}, **{c: groups(d[i]) for i, c in enumerate(world.districts)}}
    hashes, province, district, seen = {}, {}, {}, set()
    for code in ['TH', *world.provinces]:
        raw = git(repo, 'show', f'{AA_COMMIT}:{AA_DIR}/{code}.json')
        hashes[f'{code}.json'] = sha256(raw).hexdigest()
        doc = json.loads(raw)
        if doc['state'] != 'modelled' or doc['method']['base'] != f'{BASE}-12' or len(doc['time']['projection']) != HORIZON:
            raise SystemExit(f'{code}: unexpected published projection')
        for at, area in doc['areas'].items():
            for i, g in enumerate(GROUPS):
                for h in range(HORIZON):
                    if area[g]['projection'][h][0] != int(round(own[at][h, i])):
                        raise SystemExit(f'{at} {g} {h + 1}: this build gives {own[at][h, i]:.2f}, the published file {area[g]["projection"][h][0]}')
            seen.add(at)
        if code != 'TH':
            area = doc['areas'][code]
            province[code] = {'base': [area[g]['history'][-1] for g in GROUPS], 'v': [[r[0] for r in area[g]['projection']] for g in GROUPS],
                              'range': [area[g]['projection'][-1][1:] for g in GROUPS]}
            district.update({at: [a[g]['projection'][-1] for g in GROUPS] for at, a in doc['areas'].items() if '/D/' in at})
    if seen != set(own):
        raise SystemExit('the published files do not hold the same areas')
    tested = json.loads(git(repo, 'show', f'{AA_COMMIT}:{AA_RECORD}'))['results']
    levels = {lvl: {g: {'starts': tested[f'{lvl}|h{HORIZON}']['starts'], **{k: tested[f'{lvl}|h{HORIZON}'][g][k] for k in ('n', 'mdape', 'p90')}} for g in GROUPS} for lvl in ('province', 'district')}
    return doc['assumption_set_id'], hashes, province, levels, f, district


def district_moves(world):
    """The published district method where a register moved 3 % or more in one of its base years, against the other districts."""
    people = world.D.sum((2, 3))
    i0 = STARTS[0] - world.first
    e = groups(world.upper(i0, HORIZON)[2][:, -1])[:, 0] / people[:, i0 + HORIZON] - 1
    moved = yearly_moves(people, i0, WINDOW_UP) >= STEADY
    now = yearly_moves(people, BASE - FIRST, WINDOW_UP)
    return {'rule': f'a yearly change of {STEADY:.0%} or more in the three base years', 'horizon': HORIZON,
            'moved': {'n': int(moved.sum()), **stats(e[moved])}, 'others': {'n': int((~moved).sum()), **stats(e[~moved])},
            'districts': {world.districts[i]: r6(now[i]) for i in np.where(now >= STEADY)[0]}}


def golden(world, i0):
    """Values of the unchanged reference code for the JavaScript port, and the six Decembers behind the subdistrict golden."""
    nat = world.T.astype(float)
    cases = []
    places = [('TH', nat, 3), ('KKN', world.P[world.provinces.index('KKN')], 3), ('BKK', world.P[world.provinces.index('BKK')], 3),
              ('PTE', world.P[world.provinces.index('PTE')], 3), ('KKN/D/4001', world.D[world.districts.index('KKN/D/4001')], 3),
              ('BKK/D/1047', world.D[world.districts.index('BKK/D/1047')], 3)]
    for at, P, w in places:
        for name, kw in (('default', {}), ('k0', {'k_mig': 0.0}), ('phi0', {'birth_trend': False})):
            out = project_m9(P[:, 0].astype(float), P[:, 1].astype(float), nat[:, 0], nat[:, 1], i0, years=HORIZON, window=w, phi=PHI, **kw)
            cases.append({'at': at, 'window': w, 'set': name, 'groups': [[round(float(v), 4) for v in groups(np.array(x))] for x in out]})
    s = world.codes.index('KKN/S/400114')
    P = world.S[s].astype(float)
    out = project_m9(P[:, 0], P[:, 1], nat[:, 0], nat[:, 1], i0, years=HORIZON, window=5, phi=PHI)
    v = float(np.array(out[-1]).sum())
    if abs(v - GOLDEN['400114']) > 1:
        raise SystemExit(f'golden 400114: {v:.1f}, expected {GOLDEN["400114"]} within one person')
    return {'source': 'the unchanged reference code (fold, ccr, step, project_m9) in scripts/build-projection.py', 'base': f'{BASE}-12',
            'groups': list(GROUPS), 'cases': cases,
            'subdistrict': {'at': 'KKN/S/400114', 'window': 5, 'total2030': round(v, 4), 'expected': GOLDEN['400114'],
                            'decembers': [f'{y}-12' for y in YEARS[i0 - 5:i0 + 1]],
                            'area': [[ints(P[i, x]) for x in (0, 1)] for i in range(i0 - 5, i0 + 1)],
                            'country': [[ints(nat[i, x]) for x in (0, 1)] for i in range(i0 - 5, i0 + 1)]}}


def register_history(world, i0, rest, steps):
    """Measured Decembers that do not cover today's area. A subdistrict that starts later either split from a neighbour, whose count
    falls by more than SPLIT in that December while the district goes on (`redrawn`: the neighbour's figures before it are on another
    outline), or was drawn inside a district the register counted whole before (the district keeps those people beside its
    subdistricts, `rest_of_districts`); both are `created` that December. Otherwise its people are simply not in the source before
    (`holes`: the areas above it lack them, so a comparison leaves them out at both ends). A hole holds the people of its parts by
    single age in their first December and at the base. A step (`placed`) is a hole too: the area that received the people is compared
    without them, the area they left with them, so their figures there are below 0."""
    n, d = world.S.sum((2, 3)), (world.D + rest).sum((2, 3))
    redrawn, created, gone = {}, {}, {}
    for i in np.where(~world.have.all(1))[0]:
        first, home = int(np.argmax(world.have[i])), world.s2d[i]
        if not world.have[i, first:].all():
            raise SystemExit(f'{world.codes[i]}: a December is missing after its first one')
        split = [j for j in np.where((world.s2d == home) & world.have[:, first - 1])[0] if n[j, first] < (1 - SPLIT) * n[j, first - 1]]
        if not split and not rest[home, :first].any((1, 2)).all():
            gone.setdefault((FIRST + first, int(world.d2p[home])), []).append(int(i))
            continue
        if abs(d[home, first] / d[home, first - 1] - 1) > STEADY:
            raise SystemExit(f'{world.districts[home]}: the district does not go on when {world.codes[i]} starts')
        redrawn.update({world.codes[j]: FIRST + first for j in split})
        created[world.codes[i]] = FIRST + first
    holes = []
    for (before, pi), subs in sorted(gone.items(), key=lambda kv: (-n[kv[1], i0].sum(), kv[0])):
        homes = sorted({int(world.s2d[i]) for i in subs})
        whole = [h for h in homes if set(np.where(world.s2d == h)[0].tolist()) <= set(subs)]
        parts = [world.districts[h] for h in whole] + [world.codes[i] for i in subs if world.s2d[i] not in whole]
        ages = world.S[subs].sum((0, 2))
        holes.append({'before': before, 'parts': parts, 'in': ['TH', world.provinces[pi]] + [world.districts[h] for h in homes if h not in whole],
                      'first': ints(ages[before - FIRST]), 'base': ints(ages[i0])})
    for step in steps:
        for way, own, other, sign in (('in', step['to'], step['from'], 1), ('out', step['from'], step['to'], -1)):
            si, b = world.codes.index(own), step['before'] - FIRST
            steady = world.R[si].sum((1, 2))
            if abs(steady[b] / steady[b - 1] - 1) >= STEADY:
                raise SystemExit(f'{own}: its register moves in {step["before"]} without the step too')
            homes = [own] + ([world.districts[world.s2d[si]]] if own[:10].replace('/S/', '/D/') != other[:10].replace('/S/', '/D/') else [])
            holes.append({'before': step['before'], 'parts': [], 'step': step['id'], 'way': way, 'in': homes, 'first': [sign * v for v in ints(step['first'])], 'base': [sign * v for v in ints(step['base'])]})
    return holes, dict(sorted(redrawn.items())), dict(sorted(created.items()))


def filled_areas(world, rest, subs, parts):
    """{area: Decembers whose measured figure holds rows taken from the register's own files}: the area filled and every area above it,
    where those rows are a thousandth of the area's people or more (the page names them beside the figure; smaller ones are in the method)."""
    S, D, P, T = world.S.sum((2, 3)), (world.D + rest).sum((2, 3)), (world.P + add_up(rest, world.d2p, len(world.provinces))).sum((2, 3)), (world.T + rest.sum(0)).sum((1, 2))
    added, total = {}, {'TH': T}
    def add(at, people, yi, whole):
        added.setdefault(at, np.zeros(len(YEARS)))[yi] += people
        total[at] = whole
    for di, yi in zip(*np.where(rest.any((2, 3)))):
        pi, people = world.d2p[di], rest[di, yi].sum()
        add(world.districts[di], people, yi, D[di]); add(world.provinces[pi], people, yi, P[pi]); add('TH', people, yi, T)
    own = [(at, {year: S[world.codes.index(at), year - FIRST] for year in years}) for at, years in subs.items()]
    for at, rows in own + [(p['to'], p['people']) for p in parts if 'from' not in p]:
        si = world.codes.index(at)
        di, pi = world.s2d[si], world.d2p[world.s2d[si]]
        for year, people in rows.items():
            yi = year - FIRST
            add(at, people, yi, S[si]); add(world.districts[di], people, yi, D[di]); add(world.provinces[pi], people, yi, P[pi]); add('TH', people, yi, T)
    return {at: [FIRST + int(yi) for yi in np.where(v >= total[at] / 1000)[0] if v[yi] > 0] for at, v in sorted(added.items())}


def years_file(world, i0, rest, parts, steps, fill):
    """The country and the provinces every December: measured by single age (country) and by group, and by generation to the last projected one.
    Measured figures hold the rest of the districts the register counted and production does not (`rest_of_districts`)."""
    holes, redrawn, created = register_history(world, i0, rest, steps)
    t, p, _, _ = world.upper(i0, HORIZON)
    T, P = world.T + rest.sum(0), world.P + add_up(rest, world.d2p, len(world.provinces))
    span = list(range(FIRST, BASE + 1))
    gens = lambda M, X: [ints(born(M[y - FIRST].sum(0).astype(float), y)) for y in span] + [ints(born(X[h].sum(0), BASE + 1 + h)) for h in range(HORIZON)]
    return {
        'schema': 'citymeter-population-years/1', 'label': {'th': 'ประมาณการ', 'en': 'Projection'},
        'measured': [f'{y}-12' for y in span], 'modelled': [f'{BASE + 1 + h}-12' for h in range(HORIZON)],
        'groups': list(GROUPS), 'generations': list(GENERATIONS),
        'fields': {'ages': 'country: people by single age 0–100 (100 = 100 and over) each measured December', 'g': 'people by group each measured December',
                   'c': 'people by generation each measured December, then each projected one',
                   'holes': 'people an area counts from a December on and not before: the parts, the areas that lack them, and the parts by single age in their first December and at the base; of a step (see recounts) with the way it went, below 0 in the area it left',
                   'recounts': 'people production counts in another subdistrict since a month (changed). years: the Decembers this page has put on today\'s count, with how many people; from null: production did not count them before; step: no December is changed, the figures change place in `before`',
                   'redrawn': 'subdistrict: the first December on today\'s outline; before it the count holds a neighbour that split off',
                   'created': 'subdistrict: its first December; before it the register counted its people in a neighbour or in the district as a whole',
                   'filled': 'area: the Decembers whose measured figure holds rows taken from the register\'s own files (register) where production has none, when they are a thousandth of its people or more'},
        'register': {'file': '../register/fill.json', **fill},
        'holes': holes, 'redrawn': redrawn, 'created': created, 'filled': filled_areas(world, rest, fill['subdistricts'], parts),
        'recounts': [{'id': p['id'], 'th': p['th'], 'en': p['en'], 'changed': p['changed'], 'to': p['to'], 'from': p.get('from'), 'years': p['years'], 'people': [p['people'][y] for y in p['years']],
                      **({'estimated': p['estimated']} if p['estimated'] else {})} for p in parts]
                    + [{'id': t['id'], 'th': t['th'], 'en': t['en'], 'changed': t['changed'], 'to': t['to'], 'from': t['from'], 'step': True, 'before': t['before'], 'people': [int(t['first'].sum()), int(t['base'].sum())]} for t in steps],
        'country': {'ages': [ints(T[y - FIRST].sum(0)) for y in span], 'g': [ints(groups(T[y - FIRST].astype(float))) for y in span], 'c': gens(T, t[0])},
        'provinces': {code: {'g': [ints(groups(P[i, y - FIRST].astype(float))) for y in span], 'c': gens(P[i], p[i])} for i, code in enumerate(world.provinces)},
    }


def places_file(world, value, k, i0, ranges):
    """Every district and subdistrict in three Decembers: names for the search, figures for the nationwide lists. A subdistrict without a
    projection, or with its total only, has null there; one without a December 2020 has null in its place."""
    back = i0 - HORIZON
    at = lambda P, have=True: ints(groups(P.astype(float))) if have else None
    districts = {d: [at(world.D[i, back]), at(world.D[i, i0]), [r[0] for r in ranges[d]], [r[1:] for r in ranges[d]]] for i, d in enumerate(world.districts)}
    subs, people = {}, world.S.sum((2, 3))
    for code in world.provinces:
        names = json.loads((ROOT / f'data/subdistricts/{code}.json').read_text('utf-8'))['areas']
        subs[code] = {}
        for i in (i for i, c in enumerate(world.codes) if c[:3] == code):
            shown = 0 if k[i] >= SHOWN else 1 if people[i, i0] < SMALL else len(GROUPS)
            ahead = [int(round(float(value[i, -1, g]))) if g < shown else None for g in range(len(GROUPS))]
            n = names[world.codes[i]]
            subs[code][world.codes[i][6:]] = [n['th'], n['en'], at(world.S[i, back], world.have[i, back]), at(world.S[i, i0]), ahead if shown else None, int(k[i])]
    return {'schema': 'citymeter-population-places/1', 'decembers': [f'{BASE - HORIZON}-12', f'{BASE}-12', f'{BASE + HORIZON}-12'], 'groups': list(GROUPS),
            'fields': {'districts': '[December 2020, December 2025, projected December 2030, its 80 % range] by group',
                       'subdistricts': 'by province: code: [Thai name, English name, December 2020, December 2025, projected December 2030, class] by group'},
            'districts': districts, 'subdistricts': subs}


def build(args):
    receipts, codes, dec, have, now, men, women = read_answers(args.raw, args.crosswalk)
    fill, whole_districts = register_fill(codes, dec, have)
    rates, parts, steps, checks = placed(args.administrativearea, codes, dec)
    world, i0 = World(codes, dec, have, rates), BASE - FIRST
    rest = rest_of_districts(world, whole_districts)
    if not have[:, i0 - WINDOW_SUB:].all() or not (add_up(dec, world.s2d, len(world.districts)) == world.D).all():
        raise SystemExit('a December of the base years is missing')
    for at, rows in checks.items():  # the corrections of the published projection and the register's fill of this page say the same
        for month, people in rows.items():
            if (rest[world.districts.index(at), int(month[:4]) - FIRST] != people).any():
                raise SystemExit(f'{at} {month}: data/register/fill.json and the published corrections differ')
    special, cycle = special_population(men, women)
    set_id, hashes, provinces, levels, factor, provinces_doc = published(args.administrativearea, world, i0)

    # the back-test, on one count throughout: the published variant, the method as written with five and with three base years, and the simple methods
    tests, record = World(codes, rates, have, rest=rest), record_of(args.administrativearea)
    of = lambda **kw: back_test(tests, special, lambda i, n: groups(tests.subdistricts(i, n, **kw)))
    recs = of()
    result, cover = table(recs), record['coverage']
    raw_q = {g: [[r6(v) for v in row] for row in rows] for g, rows in percentile80(recs).items()}
    if raw_q != record['recentP80']:
        raise SystemExit('the recent starts miss by other amounts in data/projection/record.json')
    q = {g: [[r6(v) for v in row] for row in widest(np.array(raw_q[g]), np.array(record['p80'][g]))] for g in GROUPS}
    gate, ok = check_gate(result, cover)
    if not ok:
        raise SystemExit('the gate for subdistricts is not met, nothing written: ' + json.dumps(gate, ensure_ascii=False))
    kinds = {'asWritten5': of(pooled=False), 'asWritten3': of(w=WINDOW_UP, pooled=False), 'districtBirths3': of(w=WINDOW_UP),
             'line': back_test(tests, special, lambda i, n: straight(tests, i, n, 'line')), 'hold': back_test(tests, special, lambda i, n: straight(tests, i, n, 'hold'))}
    proj = world.subdistricts(i0, HORIZON)
    value, k = groups(proj), world.klass(i0, special)
    gap = np.abs(groups(add_up(proj, world.s2d, len(world.districts))) - groups(world.upper(i0, HORIZON)[2])).max()
    if gap > 1e-6:
        raise SystemExit(f'the subdistricts miss their district by {gap}')
    gen_test = generation_test(tests, special)
    gen_tested, gen_now, gen_long = generation_stats(gen_test), generation_p80(gen_test), record['generations']
    if {lvl: {g: [r6(v) for v in row] for g, row in rows.items()} for lvl, rows in gen_now.items()} != gen_long['recentP80']:
        raise SystemExit('the recent starts of the generations miss by other amounts in data/projection/record.json')
    gen_bands, gen_held, gen_shown = generation_bands(gen_long['recentP80'], gen_long['p80']), gen_long['coverage'], generation_shown(gen_tested)
    level_mean = lambda held: {g: r6(np.mean([held[lvl][g] for lvl in LEVELS if lvl not in ('country', 'un')])) for g in GENERATIONS}
    gen_cover = {'since': level_mean(gen_held), 'recent': level_mean(generation_coverage(gen_test))}
    lo, hi = GEN_GATE['coverage']
    if not all(gen_cover['since'][g] >= lo and lo <= gen_cover['recent'][g] and min(gen_cover['since'][g], gen_cover['recent'][g]) <= hi for g in GENERATIONS):
        raise SystemExit(f'the ranges of the generations do not hold: {gen_cover}')
    small = np.concatenate([e[(n < SMALL) & (c >= 0) & (c < SHOWN), 0] for _, h, c, n, e in recs if h == HORIZON])
    start = STARTS[0] - FIRST
    moves = district_moves(tests)
    sub_id = f'population-m9h-sub-w{WINDOW_SUB}-districtbirths-phi{PHI}-k{K_MIG}-base{BASE}-12-band80-since{record["design"]["starts"][0][:4]}'
    source = {'name': 'CityMETER production · population (ทะเบียนราษฎร) · subdistrict detail', 'route': '/population/info/lv1/{province}?currentDetailType=S',
              'retrievedFrom': min(json.loads((ROOT / f'data/subdistricts/{c}.json').read_text('utf-8'))['source']['retrievedAt'] for c in world.provinces),
              'retrievedTo': max(json.loads((ROOT / f'data/subdistricts/{c}.json').read_text('utf-8'))['source']['retrievedAt'] for c in world.provinces),
              'note': 'the same bytes as data/subdistricts; each province file names the SHA-256 of its answer. Parts of municipalities production counted elsewhere in earlier Decembers are put on today\'s count (years.json recounts)'}
    label = {'th': 'ประมาณการ', 'en': 'Projection'}

    # one file per province: parameters of the province, its districts and subdistricts, and the subdistricts' values
    people, files, counts = dec.sum((2, 3)), {}, {}
    _, g_sub, srb_sub = fit_births(world.RD, i0, WINDOW_SUB)
    level = own_level(world.R, i0, WINDOW_SUB, g_sub[world.s2d])
    moved = np.maximum(yearly_moves(rates.sum((2, 3)), i0, WINDOW_SUB), 0)
    rp, rd, rt = (fit_births(X, i0, WINDOW_UP) for X in (world.P, world.RD, world.T[None]))
    for pi, code in enumerate(world.provinces):
        areas = {}
        b, d, e = params(world.P[[pi]], i0, WINDOW_UP)
        areas[code] = {'b': b, 'd': d, 'e': e, 'r': [g10(x[pi]) for x in rp]}
        for di in np.where(world.d2p == pi)[0]:
            b, d, e = params(world.D[[di]], i0, WINDOW_UP, world.RD[[di]])
            areas[world.districts[di]] = {'b': b, 'd': d, 'e': e, 'r': [g10(x[di]) for x in rd], 's': [g10(g_sub[di]), g10(srb_sub[di])],
                                          **({'x': {str(FIRST + yi): ints(rest[di, yi].sum(0)) for yi in np.where(rest[di].any((1, 2)))[0]}} if rest[di].any() else {})}
        inside = np.where(world.d2p[world.s2d] == pi)[0]
        for si in inside:
            b, d, e = params(world.S[[si]], i0, WINDOW_SUB, world.R[[si]])
            keep = 0 if k[si] >= SHOWN else 1 if people[si, i0] < SMALL else len(GROUPS)
            areas[codes[si]] = {'k': int(k[si]), **({'f': 'cycle' if cycle[si] else 'structure'} if special[si] else {}),
                                **({'u': r6(moved[si])} if k[si] >= SHOWN else {}),
                                'v': [ints(value[si, :, i]) for i in range(keep)] or None,
                                'b': b, 'd': d, 'e': e, 'r': g10(level[si]), 'h': packed(dec[si].sum(1), have[si])}
        body = dump({'schema': SCHEMA, 'state': 'modelled', 'label': label, 'province': code, 'assumption_set_id': sub_id,
                     'source': {'sha256': receipts[code]['sha256'], 'bytes': receipts[code]['bytes']}, 'areas': areas})
        files[OUT / f'{code}.json'] = body
        counts[code] = {'file': f'{code}.json', 'bytes': len(body), 'sha256': sha256(body).hexdigest(), 'subdistricts': len(inside),
                        'notProjected': int((k[inside] >= SHOWN).sum()), 'totalOnly': int(((k[inside] < SHOWN) & (people[inside, i0] < SMALL)).sum())}

    b, d3, e3 = params(world.T[None], i0, WINDOW_UP)
    _, d5, e5 = params(world.T[None], i0, WINDOW_SUB)
    index = {
        'schema': SCHEMA + '#index', 'state': 'modelled', 'label': label, 'assumption_set_id': sub_id,
        'published': {'assumption_set_id': set_id, 'path': f'../administrativearea/{AA_DIR}/', 'commit': AA_COMMIT, 'sha256': hashes},
        'source': source,
        'boundary': 'CityMETER production base · 77 จังหวัด · 928 อำเภอและเขต · 7,436 ตำบลและแขวง',
        'measures': [{'id': g, 'th': t, 'en': e, 'unit': 'คน', 'unitEn': 'people'} for g, (t, e) in GROUP_TEXT.items()],
        'time': {'grain': 'year', 'month': 12, 'base': f'{BASE}-12', 'projection': [f'{BASE + h}-12' for h in range(1, HORIZON + 1)]},
        'method': {'id': 'M9h', 'phi': PHI, 'kMig': K_MIG, 'window': {'country': WINDOW_UP, 'province': WINDOW_UP, 'district': WINDOW_UP, 'subdistrict': WINDOW_SUB},
                   'subdistrictBirths': 'the trend and the share of boys of the district, the level of the subdistrict',
                   'notProjected': {'yearlyChange': STEADY, 'subdistrictYears': WINDOW_SUB, 'districtYears': WINDOW_UP}, 'totalOnlyUnder': SMALL},
        'fields': {'b': 'people at the base by single age, men 0–100 then women 0–100 (100 = 100 and over)', 'd': 'denominators of the cohort-change ratios over the base years, same order',
                   'e': 'numerators minus denominators', 'r': 'births per woman aged 15–49 at the base (province and district: with its yearly trend and the share of boys)',
                   's': 'district: the trend and the share of boys its subdistricts take', 'k': 'class of a subdistrict (see classes)', 'f': 'sign of a special population',
                   'u': 'largest yearly change in the base years', 'v': 'projected people by group (measures) and December (time.projection)',
                   'x': 'district: people of the register\'s own row that its subdistricts do not hold, by measured December and single age 0–100 of both sexes (data/register/fill.json); part of the measured figures only',
                   'provinces': 'the published values: base, projected by December, and the 80 % band of the last one (range)',
                   'h': 'subdistrict: every measured December before the base, newest first, by single age 0–100 of both sexes, each value minus the people one year older a year later (ages 99 and 100 as they are); base64 VLQ, A–Z a–z 0–9 - _',
                   'rake': 'province values = the province\'s own × rake, by December, men 0–100 then women 0–100'},
        'classes': [{'id': c, 'from': lo, 'to': hi if hi and hi < 10 ** 9 else None, 'shown': i < SHOWN} for i, (c, lo, hi) in enumerate(CLASSES)],
        'bands': q,
        'range': {'level': 0.8, 'rule': record['design']['range'], 'recent': [f'{STARTS[0]}-12', f'{STARTS[-1]}-12'], 'since': record['design']['starts'][0], 'record': 'record.json'},
        'tested': {**levels, **{CLASSES[c][0]: {g: {m: record['classes'][g][CLASSES[c][0]][HORIZON - 1][m] for m in ('starts', 'n', 'mdape', 'p90')} for g in GROUPS} for c in range(len(CLASSES))}},
        'districtMoves': moves,
        'counts': {'subdistricts': len(codes), 'classes': {CLASSES[c][0]: int((k == c).sum()) for c in range(len(CLASSES))},
                   'notProjected': int((k >= SHOWN).sum()), 'totalOnly': int(((k < SHOWN) & (people[:, i0] < SMALL)).sum()),
                   'special': int(special.sum()), 'specialCycle': int(cycle.sum())},
        'generations': {'scheme_id': 'lds-report-r2', 'born': {g: list(v) for g, v in GENERATIONS.items()}, 'tested': gen_long['tested'], 'bands': gen_bands, 'shown': gen_shown,
                        'gate': {**GEN_GATE, 'coverageMean': gen_cover}},
        'country': {'b': b, 'd': d3, 'e': e3, 'd5': d5, 'e5': e5, 'r': [g10(x[0]) for x in rt]},
        'rake': [[round(float(v), 9) for v in factor[h].ravel()] for h in range(HORIZON)],
        'provinces': provinces,
        'files': counts,
    }
    files[OUT / 'TH.json'] = dump(index)
    variants = {'published': 'five base years, the district\'s birth trend, raked to the published district', 'asWritten5': 'the method as written with five base years, raked',
                'asWritten3': 'the method as written with three base years, raked', 'districtBirths3': 'three base years, the district\'s birth trend, raked',
                'line': 'a straight line over the last five years, each group on its own', 'hold': 'today\'s figure held'}
    files[OUT / 'backtest.json'] = dump({
        'schema': SCHEMA + '#backtest', 'assumption_set_id': sub_id, 'source': source,
        'design': {'starts': [f'{y}-12' for y in STARTS], 'horizons': list(range(1, HORIZON + 1)), 'subdistricts': len(codes),
                   'leftOut': {f'{y}-12': int((~world.whole(y - FIRST, WINDOW_SUB)).sum()) for y in STARTS},
                   'error': 'e = (projected − actual) ÷ actual · mdape = median |e| · p90 = 90th percentile of |e| · bias = mean e', 'variants': variants},
        'classes': index['classes'], 'results': {'published': result, **{n: table(r, (3, HORIZON)) for n, r in kinds.items()}},
        'bands': {'q': q, 'recent': raw_q, 'since': record['p80'], 'rule': record['design']['range']}, 'coverage': cover,
        'underThousand': {'horizon': HORIZON, 'n': int(len(small)), **stats(small)}, 'ageStructure': structure(tests, recs, tests.subdistricts(start, HORIZON)[:, -1]),
        'newestMonth': newest_month(world, now, value, k), 'districtMoves': moves, 'gate': gate,
        'generations': {'design': 'the ages a generation has at the base, carried to every start; five Decembers ahead', 'tested': gen_tested, 'bands': gen_bands,
                        'coverage': gen_held, 'gate': {**GEN_GATE, 'coverageMean': gen_cover}, 'shown': gen_shown}})
    files[OUT / 'years.json'] = dump(years_file(world, i0, rest, parts, steps, fill))
    files[PLACES] = dump(places_file(world, value, k, i0, provinces_doc))
    files[FIXTURE] = dump(golden(world, i0))
    return files, index, gate


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--raw', type=Path, default=ROOT / '.cache/projection')
    parser.add_argument('--crosswalk', type=Path, default=ROOT / '.cache/subdistricts/S.json')
    parser.add_argument('--administrativearea', type=Path, required=True, help='Administrative Area Git clone')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    files, index, gate = build(args)
    if args.check:
        bad = [str(p.relative_to(ROOT)) for p, body in files.items() if not p.exists() or p.read_bytes() != body]
        bad += [str(p.relative_to(ROOT)) for p in OUT.glob('*') if p not in files and p != RECORD]
        if bad:
            print('differs:', ', '.join(bad))
            sys.exit(1)
        print(f'projection: {len(files)} files rebuilt byte for byte')
        return
    for p, body in files.items():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(body)
    size = sum(len(b) for b in files.values())
    print(f'projection: {len(files)} files · {size / 1e6:.1f} MB · {index["counts"]} · gate {gate["id"]} met by {sum(r["shown"] for r in gate["classes"])} classes')


if __name__ == '__main__':
    main()
