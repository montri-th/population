// The projection files: what they hold, what they withhold, and the evidence that decides it.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync} from 'node:fs';

const url = path => new URL(`../${path}`, import.meta.url);
const read = path => JSON.parse(readFileSync(url(path)));
const index = read('data/projection/TH.json'), backtest = read('data/projection/backtest.json');
const measured = read('data/subdistricts/TH.json'), record = read('data/projection/record.json'), {recounts} = read('data/projection/years.json');
const codes = Object.keys(index.provinces);
const sum = list => list.reduce((s, v) => s + v, 0);

test('every file is a labelled projection of one assumption set, bound by bytes and SHA-256, and ends in December 2030', () => {
  assert.equal(codes.length, 77);
  assert.deepEqual(readdirSync(url('data/projection/')).sort(), ['TH.json', 'backtest.json', 'record.json', 'years.json', ...codes.map(c => `${c}.json`)].sort());
  assert.deepEqual([index.state, index.label.th, index.label.en], ['modelled', 'ประมาณการ', 'Projection']);
  assert.deepEqual(index.time, {grain: 'year', month: 12, base: '2025-12', projection: ['2026-12', '2027-12', '2028-12', '2029-12', '2030-12']});
  assert.equal(index.time.projection.length, Math.max(...backtest.design.horizons), 'no year the back-test did not reach');
  assert.equal(backtest.assumption_set_id, index.assumption_set_id);
  assert.match(index.published.commit, /^[0-9a-f]{40}$/);
  assert.equal(Object.keys(index.published.sha256).length, 78);
  for (const code of codes) {
    const body = readFileSync(url(`data/projection/${code}.json`)), entry = index.files[code], doc = JSON.parse(body);
    assert.equal(body.length, entry.bytes, code);
    assert.equal(createHash('sha256').update(body).digest('hex'), entry.sha256, code);
    assert.deepEqual([doc.state, doc.province, doc.assumption_set_id], ['modelled', code, index.assumption_set_id]);
    assert.equal(doc.source.sha256, read(`data/subdistricts/${code}.json`).source.sha256, `${code}: the same answer as the measured file`);
  }
});

test('the base is the measured December 2025, and each subdistrict carries the class its own figures give it', () => {
  const at = measured.snapshots.indexOf('2025-12'), before = measured.snapshots.indexOf('2020-12'), counts = {}, moves = {};
  let subdistricts = 0, small = 0;
  // people production moved who are no part of their own: its register is steady once they are set aside, so the class goes by that
  const step = new Set(recounts.filter(r => r.step).flatMap(r => [r.to, r.from]));
  assert.equal(step.size, 2);
  for (const code of codes) {
    const {areas} = read(`data/projection/${code}.json`), pyramids = read(`data/subdistricts/${code}.json`).areas;
    assert.deepEqual(Object.keys(areas).sort(), Object.keys(pyramids).sort(), code);
    const people = Object.fromEntries(Object.entries(pyramids).map(([id, a]) => [id, a.pyr.map(p => p && sum(p))]));
    const jump = (id, years) => Math.max(...Array.from({length: years}, (_, i) => Math.abs(people[id][at - i] / people[id][at - i - 1] - 1)));
    for (const [id, area] of Object.entries(areas)) {
      const pyramid = pyramids[id].pyr[at];
      assert.ok(area.b.length === 202 && area.d.length === 202 && area.e.length === 202, id);
      for (let i = 0; i < 42; i++) {
        const sex = i < 21 ? 0 : 101, from = (i % 21) * 5;
        assert.equal(sum(area.b.slice(sex + from, sex + Math.min(from + 5, 101))), pyramid[i], `${id} band ${i}`);
      }
      if (!id.includes('/S/')) continue;
      subdistricts++;
      const own = jump(id, 5), above = jump(pyramids[id].d, 3), n = people[id][at], kind = index.classes[area.k].id;
      counts[kind] = (counts[kind] ?? 0) + 1;
      if (step.has(id)) { assert.ok(own >= 0.03 && kind === 's4' && area.v.length === 4 && area.u === undefined, id); continue; }
      if (own >= 0.03 || above >= 0.03) {
        assert.equal(kind, 'un', id);
        assert.equal(area.v, null, `${id}: no figure`);
        assert.ok(Math.abs(area.u - own) < 1e-6, id);
      } else {
        assert.notEqual(kind, 'un', id);
        if (kind !== 'sp') assert.ok(n >= index.classes[area.k].from && (index.classes[area.k].to === null || n < index.classes[area.k].to), id);
        assert.equal(kind === 'sp', Boolean(area.f), id);
        assert.equal(area.v.length, n < 1000 ? 1 : 4, id);
        if (n < 1000) small++;
        assert.ok(area.v.flat().every(v => Number.isInteger(v) && v >= 0), id);
      }
      moves[id] = own;
    }
  }
  assert.equal(subdistricts, 7436);
  assert.deepEqual(counts, index.counts.classes);
  assert.equal(counts.un, index.counts.notProjected);
  assert.equal(small, index.counts.totalOnly);
  assert.ok(moves['UBN/S/341522'] > 0.4, 'the register jump the rule is there for');
  assert.ok(moves['CBI/S/200401'] < 0.05, 'a part counted elsewhere before is no jump any more');
  assert.ok(before >= 0);
});

test('published subdistrict figures add up to the published district within rounding, whatever is withheld is said', () => {
  const file = read('data/projection/KKN.json').areas;
  const inside = Object.entries(file).filter(([id]) => id.startsWith('KKN/S/4005'));
  assert.ok(inside.every(([, a]) => a.v?.length === 4), 'อ.ชุมแพ: every subdistrict is projected');
  // The district's own published figure (Administrative Area, 2030, all ages), checked for every district by scripts/check-population.mjs
  const total = sum(inside.map(([, a]) => a.v[0].at(-1)));
  assert.ok(Math.abs(total - 116103) <= inside.length, String(total));
});

test('the gate: every shown class meets it, the class of jumping registers does not, and the page reads the same figures', () => {
  const {gate} = backtest;
  assert.equal(gate.status, 'applied');
  assert.deepEqual(gate.limits, {tot: 0.03, g0_14: 0.08});
  for (const row of gate.classes) {
    const r = backtest.results.published[`${row.class}|h5`], shown = index.classes.find(c => c.id === row.class).shown;
    const meets = r.tot.mdape <= 0.03 && r.g0_14.mdape <= 0.08 && r.g15_59.mdape <= 0.03 && r.g60.mdape <= 0.03;
    assert.equal(meets, row.class !== 'un', row.class);
    assert.equal(shown, meets, row.class);
    for (const g of ['tot', 'g0_14', 'g15_59', 'g60']) { const long = record.classes[g][row.class][4]; assert.deepEqual(index.tested[row.class][g], {starts: 11, n: long.n, mdape: long.mdape, p90: long.p90}); }
  }
  assert.deepEqual(backtest.coverage, record.coverage);
  for (const mean of Object.values(backtest.coverage.mean)) assert.ok(mean >= 0.75 && mean <= 0.85, String(mean));
  assert.ok(backtest.results.asWritten5['s1|h5'].g0_14.mdape > 0.08, 'the method as written misses children in the smallest places');
});

test('the ranges: the larger of the recent starts and every start since December 2010, never narrower further out (0.6.0)', () => {
  assert.deepEqual([record.design.starts[0], record.design.starts.at(-1), record.design.starts.length, index.range.since], ['2010-12', '2024-12', 15, '2010-12']);
  assert.deepEqual([record.placement.equalToProduction, record.placement.filesWithOneLine.length], [96474, 3], 'the register\'s lines equal production in every subdistrict December that has them');
  assert.match(record.source.sha256, /^[0-9a-f]{64}$/);
  const widest = (recent, since) => { let run = 0; return recent.map((r, h) => (run = Math.max(run, r, since[h]))); };
  for (const [g, rows] of Object.entries(index.bands)) rows.forEach((row, k) => assert.deepEqual(row, widest(record.recentP80[g][k], record.p80[g][k]), `${g} ${k}`));
  for (const [level, rows] of Object.entries(index.generations.bands)) for (const [id, row] of Object.entries(rows)) {
    const from = level === 'country' ? 'province' : level;
    assert.deepEqual(row, widest(record.generations.recentP80[from][id], record.generations.p80[from][id]), `${level} ${id}`);
  }
  assert.deepEqual(backtest.bands.recent, record.recentP80, 'the recent starts miss by the same amounts by both roads');
});

test('bands: one per shown class, never narrower further out; the simple methods miss by more', () => {
  for (const [g, rows] of Object.entries(index.bands)) {
    assert.equal(rows.length, index.classes.filter(c => c.shown).length, g);
    for (const row of rows) for (let h = 1; h < 5; h++) assert.ok(row[h] >= row[h - 1], g);
  }
  for (const c of index.classes.filter(k => k.shown)) for (const simple of ['line', 'hold']) for (const g of ['tot', 'g0_14']) {
    assert.ok(backtest.results.published[`${c.id}|h5`][g].mdape < backtest.results[simple][`${c.id}|h5`][g].mdape, `${c.id} ${simple} ${g}`);
  }
});

test('a generation is shown at a level only where its own test meets its limit, and the bands hold as often as they say', () => {
  const {bands, shown, gate, born} = index.generations, {tested} = backtest.generations;  // the limits were set on the start of December 2020
  assert.deepEqual(gate.limits, {silent: 0.08, boomer: 0.03, x: 0.03, y: 0.03, z: 0.03, alpha: 0.03, beta: 0.08});
  for (const [level, rows] of Object.entries(shown)) for (const [id, on] of Object.entries(rows)) {
    const test = tested[level === 'country' ? 'province' : level][id];
    assert.equal(on, level !== 'un' && test.mdape <= gate.limits[id], `${level} ${id}`);
    for (let h = 1; h < 5; h++) assert.ok(bands[level][id][h] >= bands[level][id][h - 1], `${level} ${id}`);
  }
  // the range is the wider of two: it holds at least three times in four in both, and at most 85 in 100 in the record that sets it
  for (const id of Object.keys(gate.limits)) {
    const {since, recent} = gate.coverageMean;
    assert.ok(since[id] >= 0.75 && recent[id] >= 0.75 && Math.min(since[id], recent[id]) <= 0.85, id);
  }
  assert.deepEqual(index.generations.tested, record.generations.tested);
  assert.deepEqual(Object.keys(shown.s1).filter(id => !shown.s1[id]), ['silent', 'z', 'alpha', 'beta'], 'under 2,500 people only three generations pass');
  assert.deepEqual(born.y, [1981, 1996]);
  assert.deepEqual(backtest.generations.shown, shown);
});

test('the files name no address of the source system and no internal id', () => {
  for (const name of ['projection/TH.json', 'projection/backtest.json', 'projection/years.json', 'projection/KKN.json', 'places.json']) {
    const text = readFileSync(url(`data/${name}`), 'utf8');
    assert.ok(!/https?:\/\//.test(text), name);
    assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/.test(text), name);
  }
});
