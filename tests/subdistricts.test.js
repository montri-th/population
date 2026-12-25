// Subdistrict files: shape, hashes, value states and every sum that must hold.
// The pyramids add up from subdistrict to district, province and country, and match the phase-1 snapshot of the latest month.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const DIR = new URL('../data/subdistricts/', import.meta.url);
const raw = name => readFileSync(new URL(name, DIR));
const index = JSON.parse(raw('TH.json'));
const files = Object.fromEntries(Object.keys(index.provinces).map(code => [code, JSON.parse(raw(`${code}.json`))]));
const latest = JSON.parse(readFileSync(new URL('../data/latest.json', import.meta.url)));
const BANDS = index.bands.length;
const sum = list => list.reduce((a, b) => a + b, 0);
const ageSums = p => ({
  'population-age-0-14': sum(p.slice(0, 3)) + sum(p.slice(BANDS, BANDS + 3)),
  'population-age-15-59': sum(p.slice(3, 12)) + sum(p.slice(BANDS + 3, BANDS + 12)),
  'population-age-60-plus': sum(p.slice(12, BANDS)) + sum(p.slice(BANDS + 12)),
  'population-female-15-59': sum(p.slice(BANDS + 3, BANDS + 12)),
});

test('the index lists 77 provinces with the bytes and SHA-256 of each file', () => {
  assert.equal(index.schema, 'citymeter-population-subdistricts/1#index');
  assert.equal(Object.keys(index.provinces).length, 77);
  assert.equal(index.bands.length, 21);
  assert.equal(index.snapshots.at(-1), index.months.end);
  for (const [code, entry] of Object.entries(index.provinces)) {
    const body = raw(entry.file);
    assert.equal(body.length, entry.bytes, code);
    assert.equal(createHash('sha256').update(body).digest('hex'), entry.sha256, code);
  }
});

// the pyramids of December are on today's count, the months are production's own: the two differ by the parts that changed place
const {recounts} = JSON.parse(readFileSync(new URL('../data/projection/years.json', import.meta.url)));
const moved = (id, month) => recounts.filter(r => !r.step && month.endsWith('-12')).reduce((n, r) => {
  const people = r.people[r.years.indexOf(Number(month.slice(0, 4)))] ?? 0;
  return n + (id === r.to ? people : id === r.from ? -people : 0);
}, 0);

test('every subdistrict has one value or no data per month and a pyramid or no data per snapshot', () => {
  let subdistricts = 0, noEnglish = 0;
  for (const [code, file] of Object.entries(files)) {
    assert.equal(file.schema, 'citymeter-population-subdistricts/1');
    assert.equal(file.province, code);
    for (const [id, area] of Object.entries(file.areas)) {
      if (!id.includes('/S/')) continue;
      subdistricts++;
      assert.match(id, new RegExp(`^${code}/S/\\d{6}$`));
      assert.equal(area.d, `${code}/D/${id.slice(-6, -2)}`);
      assert.ok(area.th.length > 0, id);
      if (!area.en) noEnglish++;
      assert.equal(area.tot.length, index.months.count, id);
      for (const v of area.tot) assert.ok(v === null || (Number.isInteger(v) && v > 0), id);
      assert.equal(area.pyr.length, index.snapshots.length, id);
      area.pyr.forEach((p, i) => {
        if (p === null) { assert.equal(area.out[i], null, id); return; }
        assert.equal(p.length, BANDS * 2, id);
        for (const v of p) assert.ok(Number.isInteger(v) && v >= 0, id);
        const month = index.snapshots[i];
        const total = area.tot[index.months.count - 1 - monthsBetween(month, index.months.end)];
        assert.equal(sum(p) + area.out[i], total + moved(id, month), `${id} ${month}`);
      });
    }
  }
  assert.equal(subdistricts, index.counts.subdistricts);
  assert.equal(noEnglish, index.counts.englishNames.none);
});

function monthsBetween(a, b) {
  const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + mb - ma;
}

test('district, province and country pyramids add up their members', () => {
  const provinces = [];
  for (const [code, file] of Object.entries(files)) {
    const subs = Object.entries(file.areas).filter(([id]) => id.includes('/S/'));
    const groups = {[code]: subs.map(([, a]) => a)};
    for (const [, a] of subs) (groups[a.d] ||= []).push(a);
    for (const [id, members] of Object.entries(groups)) {
      const agg = file.areas[id];
      assert.equal(agg.of, members.length, id);
      index.snapshots.forEach((_, i) => {
        const have = members.filter(a => a.pyr[i] !== null);
        assert.equal(agg.n[i], have.length, id);
        if (!have.length) { assert.equal(agg.pyr[i], null, id); return; }
        for (let j = 0; j < BANDS * 2; j++) assert.equal(agg.pyr[i][j], sum(have.map(a => a.pyr[i][j])), `${id} ${i} ${j}`);
        assert.equal(agg.out[i], sum(have.map(a => a.out[i])), id);
      });
    }
    provinces.push(file.areas[code]);
  }
  const country = index.areas.TH;
  index.snapshots.forEach((_, i) => {
    if (country.pyr[i] === null) { assert.ok(provinces.some(p => p.pyr[i] === null)); return; }
    for (let j = 0; j < BANDS * 2; j++) assert.equal(country.pyr[i][j], sum(provinces.map(p => p.pyr[i][j])));
  });
});

test('the latest month matches the phase-1 snapshot for every province and district', () => {
  assert.equal(latest.period, index.months.end);
  let checked = 0;
  for (const [code, file] of Object.entries(files)) {
    const last = index.snapshots.length - 1;
    const subs = Object.values(file.areas).filter(a => a.tot);
    for (const [id, area] of Object.entries(file.areas)) {
      if (id.includes('/S/') || area.n[last] !== area.of) continue;
      const parts = ageSums(area.pyr[last]);
      for (const [measure, value] of Object.entries(parts)) {
        const [expected, state] = latest.values[measure][id];
        if (state !== 'measured') continue;
        assert.equal(value, expected, `${measure} ${id}`);
        checked++;
      }
      const members = id === code ? subs : subs.filter(a => a.d === id);
      const [people, state] = latest.values.population[id];
      if (state === 'measured' && members.every(a => a.tot.at(-1) !== null)) {
        assert.equal(sum(members.map(a => a.tot.at(-1))), people, `population ${id}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 4000, `checked ${checked}`);
});
