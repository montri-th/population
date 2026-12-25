// Every December of any area: the packed single ages against the measured pyramids, sums over the levels, what the source lacks,
// the generations, and the readings the page makes of them.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GROUPS} from '../js/projection-model.js';
import {directionOf} from '../js/readings.js';
import {agesBorn, birthYear, createYears, flows, GROUP_AGES, groupsFrom, isModelled, largestMove, SPAN, YEARS, yearlySteps} from '../js/years.js';
import {buildState, read} from './helpers.js';

const sum = list => [...list].reduce((s, v) => s + v, 0), measuredYears = YEARS.filter(y => !isModelled(y));
const national = read('data/projection/years.json'), codes = Object.keys(national.provinces);
const state = await buildState({provinces: codes});
const {years, readings, areas} = state;
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a} against ${b}`);

test('the single ages of every subdistrict give back its measured pyramid in each round, both sexes together', () => {
  const {snapshots} = read('data/subdistricts/TH.json');
  let compared = 0;
  for (const code of codes) for (const [id, area] of Object.entries(read(`data/subdistricts/${code}.json`).areas)) {
    if (!id.includes('/S/')) continue;
    for (const [i, month] of snapshots.entries()) {
      const year = Number(month.slice(0, 4));
      if (!month.endsWith('-12') || year > SPAN.base || year < years.redrawnIn(id)) continue;
      const ages = years.ages(id, year), pyramid = area.pyr[i];
      if (!pyramid) { assert.equal(ages, null, `${id} ${month}`); continue; }
      for (let band = 0; band < 21; band++) if (sum(ages.slice(band * 5, Math.min(band * 5 + 5, 101))) !== pyramid[band] + pyramid[21 + band]) assert.fail(`${id} ${month} band ${band}`);
      compared++;
    }
  }
  assert.ok(compared > 7436 * 5, String(compared));
});

test('subdistricts add up to their province and provinces to the country in every measured December, by group and by generation', () => {
  for (const year of measuredYears) {
    const country = GROUPS.map(() => 0);
    for (const code of codes) {
      assert.deepEqual(groupsFrom(years.ages(code, year)), years.groups(code, year), `${code} ${year}`);
      assert.equal(sum(years.byGeneration(code, year)), years.group(code, year, 'tot'), `${code} ${year}`);
      years.groups(code, year).forEach((v, g) => { country[g] += v; });
    }
    assert.deepEqual(country, years.groups('TH', year), String(year));
  }
});

test('what the source lacks stays missing: two districts of Bangkok before December 2017, one subdistrict of Uttaradit before 2015', () => {
  const late = codes.flatMap(code => areas.subsOfProvince(code)).filter(id => years.group(id, SPAN.first, 'tot') === null);
  assert.equal(late.length, 13 + 1 + 5, 'new แขวง, a new ตำบล, and the five แขวง the new ones split from');
  assert.deepEqual(late.filter(id => !id.startsWith('BKK')), ['UTT/S/530407']);
  assert.deepEqual(national.holes.map(h => [h.before, h.parts, h.in]), [[2017, ['BKK/D/1047', 'BKK/D/1050'], ['TH', 'BKK']], [2015, ['UTT/S/530407'], ['TH', 'UTT', 'UTT/D/5304']]]);
  assert.deepEqual(national.redrawn, {'BKK/S/100905': 2017, 'BKK/S/101401': 2017, 'BKK/S/102601': 2017, 'BKK/S/103401': 2017, 'BKK/S/104401': 2017});
  for (const at of ['BKK/D/1047', 'BKK/D/1050']) assert.deepEqual([years.group(at, 2016, 'tot'), readings.of(at, 'tot', 2016).state], [null, 'no_data']);
  for (const h of national.holes) for (const [key, year] of [['first', h.before], ['base', SPAN.base]]) {
    const own = GROUPS.map(() => 0);
    for (const part of h.parts) years.groups(part, year).forEach((v, g) => { own[g] += v; });
    assert.deepEqual(groupsFrom(h[key]), own, `${h.parts} ${year}`);
  }
  // a district whose แขวง were redrawn keeps its people: its own line goes on
  for (const at of ['BKK/D/1009', 'BKK/D/1014', 'BKK/D/1026', 'BKK/D/1034', 'BKK/D/1044']) near(years.group(at, 2017, 'tot') / years.group(at, 2016, 'tot'), 1, 0.03, at);
  assert.deepEqual(years.seams('TH').map(s => [s.before, s.people]), [[2017, 191454]]);
  assert.deepEqual([years.seams('KKN'), years.seams('UTT').map(s => s.before), years.seams('BKK/D/1001')], [[], [2015], []]);
});

test('an early December is compared on the places both ends have', () => {
  const bangkok = readings.of('BKK', 'tot', 2015), whole = years.group('BKK', SPAN.base, 'tot');
  assert.equal(bangkok.before, 5317677);
  assert.equal(bangkok.after, whole - years.group('BKK/D/1047', SPAN.base, 'tot') - years.group('BKK/D/1050', SPAN.base, 'tot'));
  assert.equal(bangkok.share.toFixed(1), '-4.0');
  assert.equal(readings.of('BKK', 'tot', 2017).after, whole, 'from December 2017 on the whole of Bangkok');
  assert.equal(readings.of('TH', 'tot', 2015).share.toFixed(2), '0.62');
  // without the hole the year to December 2017 is like its neighbours: there was no jump of the register
  const steps = Object.fromEntries(yearlySteps(years, 'TH').map(s => [s.year, s.newborn + s.others]));
  assert.equal(steps[2017], years.group('TH', 2017, 'tot') - 191454 - years.group('TH', 2016, 'tot'));
  assert.ok(steps[2017] > steps[2018] && steps[2017] < steps[2015], JSON.stringify(steps));
  assert.deepEqual([readings.of('BKK/S/103401', 'tot', 2015).state, readings.of('BKK/S/103401', 'tot', 2017).state], ['no_data', 'measured']);
});

test('a register that moved a tenth or more in one year is named with its year, and a hole is not such a move', () => {
  const moved = largestMove(years, 'PLG/D/9304', 2013, 2025);
  assert.deepEqual([moved.year, moved.rate.toFixed(1)], [2020, '24.8']);
  assert.equal(largestMove(years, 'PLG/D/9304', 2020, 2025), null);
  for (const at of ['TH', 'BKK', 'UTT/D/5304', 'KKN', 'BKK/S/103401']) assert.equal(largestMove(years, at, 2013, 2025), null, at);
});

test('projected Decembers are the published figures, and a generation is the same people read along the birth year', () => {
  for (const at of ['TH', 'KKN', 'KKN/D/4001', 'KKN/S/400114']) for (const year of YEARS) {
    const groups = years.groups(at, year), generations = years.byGeneration(at, year);
    near(groups[1] + groups[2] + groups[3], groups[0], isModelled(year) ? 3 : 0, `${at} ${year} groups`);
    near(sum(generations), groups[0], isModelled(year) ? 8 : 0, `${at} ${year} generations`);
  }
  const published = state.docs.get('KKN').areas['KKN/D/4001'];
  GROUPS.forEach((g, i) => published[g].projection.forEach(([value], h) => assert.equal(Math.round(years.groups('KKN/D/4001', SPAN.base + 1 + h)[i]), value)));
  published.tot.history.forEach((v, i) => assert.equal(years.group('KKN/D/4001', 2017 + i, 'tot'), v, 'the published history is the same register'));
  assert.deepEqual([agesBorn([1997, 2012], 2025), agesBorn([2025, null], 2024), agesBorn([null, 1945], 2030)], [[13, 28], null, [85, 100]]);
  assert.equal(birthYear(years, 'KKN', 2000)[2017 - SPAN.first], years.ages('KKN', 2017)[17]);
  assert.equal(birthYear(years, 'KKN', 2015)[0], null, 'nobody before their first December');
});

test('an area shows no figure it withholds, at any age or generation', () => {
  const held = 'KKN/S/400101', small = codes.flatMap(c => areas.subsOfProvince(c)).find(id => years.fileOf(id).areas[id].v?.length === 1);
  for (const at of [held, small]) assert.equal(years.ages(at, 2030), null, at);
  assert.deepEqual([readings.of(held, 'tot', 2030).state, readings.of(small, 'tot', 2030).state, readings.of(small, 'g60', 2030).state], ['withheld', 'modelled', 'small']);
  assert.ok(years.generations.every(id => !years.generationShown(held, id)));
  assert.deepEqual([directionOf(readings.of(held, 'tot', 2030)), directionOf(readings.of('BKK/D/1047', 'tot', 2015))], ['hidden', 'none']);
});

test('a change ahead is called only when today lies outside its range', () => {
  const count = {up: 0, down: 0, unclear: 0};
  for (const code of codes) { const r = readings.of(code, 'tot', 2030), d = directionOf(r); count[d]++; assert.equal(d === 'unclear', r.range[0] <= r.before && r.before <= r.range[1], code); }
  assert.deepEqual(count, {up: 10, down: 59, unclear: 8});
});

test('who joins, who grows out and who stays add up to the change of a group over any span', () => {
  for (const at of ['TH', 'KKN', 'BKK', 'KKN/S/400114']) for (const [from, to] of [[2025, 2030], [2025, 2026], [2020, 2025], [2013, 2025]]) for (const g of GROUPS) {
    const before = years.ages(at, from), after = isModelled(to) ? years.ages(at, to) : years.baseAges(at, from), [lo, hi] = GROUP_AGES[g];
    const x = flows(before, after, to - from, [lo, hi]), all = list => sum(list.slice(lo, hi + 1));
    near(x.joins - x.leaves + x.stays, all(after) - all(before), 1e-6 * all(before) + 1e-6, `${at} ${from}–${to} ${g}`);
  }
});

test('an area asked for before its province has arrived has its figures afterwards', () => {
  const late = createYears(state.index, national);
  assert.equal(late.ages('KKN', 2025), null);
  assert.equal(late.group('KKN/D/4001', 2030, 'tot'), null);
  late.addProvince('KKN', state.files.get('KKN'));
  assert.equal(sum(late.ages('KKN', 2025)), 1757961);
  assert.equal(Math.round(late.group('KKN/D/4001', 2025, 'tot')), 413326);
});
