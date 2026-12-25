// The projection in the browser: the port of the method against the unchanged reference code (golden values written by
// scripts/build-projection.py), against every published figure in the files, and the sums that must hold.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AGES, districtOf, GROUPS, groupsOf, kindOf, project, published, pyramidOf, ratiosOf, raw, RECOMMENDED, scaleMigration, scenario} from '../js/projection-model.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
const index = read('data/projection/TH.json');
const golden = read('tests/fixtures/projection-golden.json');
const files = new Map();
const fileOf = at => {
  const code = at.slice(0, 3);
  if (at === 'TH') return null;
  if (!files.has(code)) files.set(code, read(`data/projection/${code}.json`));
  return files.get(code);
};
const SETTINGS = {default: RECOMMENDED, k0: {k: 0, phi: 0.9}, phi0: {k: 1, phi: 0}};
const near = (a, b, tolerance, label) => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} against ${b}`);

test('one step with ratios of 1 moves everyone a year up; the oldest two ages join; births are the rate times women 15–49', () => {
  const base = Array.from({length: 2 * AGES}, (_, i) => (i * 7) % 50);
  const [next] = project(base, new Float64Array(2 * AGES).fill(1), {rate: 0, trend: 0, boys: 0.5}, {years: 1});
  for (const sex of [0, AGES]) {
    assert.equal(next[sex], 0);
    for (let a = 1; a < 100; a++) assert.equal(next[sex + a], base[sex + a - 1]);
    assert.equal(next[sex + 100], base[sex + 99] + base[sex + 100]);
  }
  const [born] = project(base, new Float64Array(2 * AGES).fill(1), {rate: 0.1, trend: 0, boys: 0.6}, {years: 1, phi: 0});
  const women = next.slice(AGES + 15, AGES + 50).reduce((s, v) => s + v, 0);
  near(born[0], women * 0.06, 1e-9, 'boys');
  near(born[AGES], women * 0.04, 1e-9, 'girls');
});

test('the port equals the unchanged reference code: country, provinces and districts, three settings, five years', () => {
  assert.equal(golden.cases.length, 18);
  for (const {at, set, groups} of golden.cases) {
    const rows = groupsOf(raw(index, fileOf(at), at, SETTINGS[set]));
    groups.forEach((row, h) => row.forEach((v, g) => near(rows[h][g], v, 0.01, `${at} ${set} ${h + 1} ${GROUPS[g]}`)));
  }
});

test('golden: ต.ศิลา with the method as written and five base years gives 57,070 people in 2030, one either way', () => {
  const {area, country, expected, window} = golden.subdistrict;
  assert.equal(area.length, window + 1);
  const flat = rows => rows.map(([men, women]) => [...men, ...women]);
  const ratios = decembers => {
    const den = new Float64Array(2 * AGES), extra = new Float64Array(2 * AGES);
    for (let t = 1; t < decembers.length; t++) for (const s of [0, AGES]) {
      for (let a = 1; a < 100; a++) { den[s + a] += decembers[t - 1][s + a - 1]; extra[s + a] += decembers[t][s + a] - decembers[t - 1][s + a - 1]; }
      const before = decembers[t - 1][s + 99] + decembers[t - 1][s + 100];
      den[s + 100] += before; extra[s + 100] += decembers[t][s + 100] - before;
    }
    return ratiosOf(den, extra);
  };
  const own = flat(area), nation = flat(country);
  const y = own.map(d => Math.log((d[0] + d[AGES]) / d.slice(AGES + 15, AGES + 50).reduce((s, v) => s + v, 0)));
  const xs = own.map((_, i) => i - window), mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  const trend = xs.reduce((s, x, i) => s + (x - mx) * (y[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const boys = own.reduce((s, d) => s + d[0], 0), born = own.reduce((s, d) => s + d[0] + d[AGES], 0);
  const births = {rate: Math.exp(my - trend * mx), trend, boys: boys / born};
  const total = k => groupsOf(project(own.at(-1), scaleMigration(ratios(own), ratios(nation), k), births)).at(-1)[0];
  near(total(1), expected, 1, 'recommended');
  near(total(0), 54010, 1, 'no net migration');      // the roadmap's scenario table (54,011 before the country held all of ต.สามกระทาย)
  near(total(1.5), 58626, 1, 'net migration 150 %');
});

test('at the recommended setting the browser gives every published figure, to the person', () => {
  let compared = 0;
  const same = (rows, values, at) => rows.forEach((row, h) => values.forEach((v, g) => { compared++; assert.equal(Math.round(row[g]), v[h], `${at} ${GROUPS[g]} ${h + 1}`); }));
  for (const [code, province] of Object.entries(index.provinces)) {
    const file = fileOf(code);
    same(groupsOf(published(index, file, code)), province.v, code);
    for (const [at, area] of Object.entries(file.areas)) if (area.v) same(groupsOf(published(index, file, at)), area.v, at);
  }
  assert.equal(compared, 143225);  // 77 provinces × 20, 7,080 subdistricts × 20 and 17 small ones × 5
});

test('the levels add up: subdistricts to their district, districts to the province, provinces to the country, every age and sex', () => {
  const country = published(index, null, 'TH').map(ages => ages.map(() => 0));
  for (const code of Object.keys(index.provinces)) {
    const file = fileOf(code), sums = {};
    for (const at of Object.keys(file.areas)) {
      const kind = kindOf(at), parent = kind === 'subdistrict' ? districtOf(at) : kind === 'district' ? code : null;
      const into = parent ? (sums[parent] ||= country.map(ages => new Float64Array(ages.length))) : country;
      published(index, file, at).forEach((ages, h) => ages.forEach((v, i) => { into[h][i] += v; }));
    }
    for (const [parent, sum] of Object.entries(sums)) published(index, file, parent).forEach((ages, h) => ages.forEach((v, i) => near(sum[h][i], v, 1e-6, `${parent} ${h} ${i}`)));
  }
  published(index, null, 'TH').forEach((ages, h) => ages.forEach((v, i) => near(country[h][i], v, 0.01, `TH ${h} ${i}`)));
});

test('a changed assumption: the recommended one gives the published figures; the country has no migration of its own; births move children only', () => {
  const file = fileOf('KKN'), at = 'KKN/S/400114', base = groupsOf(published(index, file, at));
  assert.equal(scenario(index, file, at, {k: 1, phi: 0.9}), published(index, file, at));
  const none = groupsOf(scenario(index, file, at, {k: 0, phi: 0.9})), more = groupsOf(scenario(index, file, at, {k: 1.5, phi: 0.9})), flat = groupsOf(scenario(index, file, at, {k: 1, phi: 0}));
  assert.deepEqual([none, base, more].map(r => Math.round(r.at(-1)[0])), [53718, 56728, 58249]);
  flat.forEach((row, h) => { near(row[2], base[h][2], 1e-6, '15–59'); near(row[3], base[h][3], 1e-6, '60+'); assert.ok(row[1] > base[h][1]); });
  const country = groupsOf(raw(index, null, 'TH')).at(-1), still = groupsOf(raw(index, null, 'TH', {k: 0, phi: 0.9})).at(-1);
  country.forEach((v, g) => near(still[g], v, 1e-6, 'country'));
  assert.ok(scenario(index, fileOf('TRT'), 'TRT/S/230104', {k: 1.5, phi: 0.9}).every(ages => ages.every(v => v >= 0)), 'never fewer than nobody');
});

test('the projected pyramid holds the same people as its groups', () => {
  const cube = published(index, fileOf('BKK'), 'BKK/D/1047').at(-1), bands = pyramidOf(cube);
  assert.equal(bands.length, 42);
  near(bands.reduce((s, v) => s + v, 0), groupsOf([cube])[0][0], 1e-6, 'all ages');
  near(bands.slice(0, 3).concat(bands.slice(21, 24)).reduce((s, v) => s + v, 0), groupsOf([cube])[0][1], 1e-6, '0–14');
});
