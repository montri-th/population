// Every December of any area: the packed single ages against the measured pyramids, sums over the levels, what the source lacks,
// the generations, and the readings the page makes of them.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GROUPS} from '../js/projection-model.js';
import {directionOf} from '../js/readings.js';
import {agesBorn, birthYear, createYears, flows, GROUP_AGES, groupsFrom, isModelled, largestMove, SPAN, YEARS, yearlySteps} from '../js/years.js';
import {districtOf} from '../js/areas.js';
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
      if (!pyramid) { if (!national.filled[id]?.includes(year)) assert.equal(ages, null, `${id} ${month}`); continue; }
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

test('the register\'s own rows fill what production lacks: two districts of Bangkok to December 2017, one subdistrict of Uttaradit to 2014', () => {
  const fill = read('data/register/fill.json'), late = codes.flatMap(code => areas.subsOfProvince(code)).filter(id => years.group(id, SPAN.first, 'tot') === null);
  assert.equal(late.length, 13 + 5, 'new แขวง, and the five แขวง the new ones split from');
  assert.ok(late.every(id => id.startsWith('BKK')), 'nothing outside Bangkok starts late any more');
  assert.deepEqual(national.redrawn, {'BKK/S/100905': 2017, 'BKK/S/101401': 2017, 'BKK/S/102601': 2017, 'BKK/S/103401': 2017, 'BKK/S/104401': 2017});
  assert.deepEqual([Object.keys(national.created).length, [...new Set(Object.values(national.created))], years.createdIn('BKK/S/104702'), years.createdIn('KKN/S/400114')], [13, [2017], 2017, null]);
  // every filled December is the register's own row, whole
  for (const [at, area] of Object.entries({...fill.districts, ...fill.subdistricts})) for (const [month, row] of Object.entries(area.rows)) {
    const year = Number(month.slice(0, 4)), ages = years.ages(at, year);
    assert.equal(sum(ages), sum(row), `${at} ${month}`);
    for (let a = 0; a < 101; a++) if (ages[a] !== row[a] + row[101 + a]) assert.fail(`${at} ${month} age ${a}`);
  }
  assert.deepEqual([years.group('BKK/D/1047', 2016, 'tot'), years.group('BKK/D/1050', 2013, 'tot'), years.group('UTT/S/530407', 2013, 'tot')], [89508, 104061, 4422]);
  // a filled December is named beside the figure where the filled rows are a thousandth of the area or more
  assert.deepEqual([years.filledIn('TH'), years.filledIn('BKK'), years.filledIn('BKK/D/1047'), years.filledIn('BKK/D/1050'), years.filledIn('UTT'), years.filledIn('UTT/D/5304'), years.filledIn('UTT/S/530407'), years.filledIn('KKN')],
    [[2013, 2014, 2015, 2016], [2013, 2014, 2015, 2016], [2013, 2014, 2015, 2016, 2017], [2013, 2014, 2015, 2016, 2017], [2013, 2014], [2013, 2014], [2013, 2014], []]);
  assert.deepEqual([years.group('BKK/D/1050', 2019, 'tot') - sum(areas.subsOf('BKK/D/1050').map(id => years.group(id, 2019, 'tot'))), years.group('BKK/D/1047', 2017, 'tot') - sum(areas.subsOf('BKK/D/1047').map(id => years.group(id, 2017, 'tot')))], [1, 600],
    'people the register still held under the old แขวง are in the district, not in any of its แขวง');
  // the แขวง drawn in 2017 have no figure of their own before it; their districts go on
  assert.deepEqual([years.group('BKK/S/104702', 2016, 'tot'), readings.of('BKK/S/104702', 'tot', 2016).state], [null, 'no_data']);
  for (const at of ['BKK/D/1009', 'BKK/D/1014', 'BKK/D/1026', 'BKK/D/1034', 'BKK/D/1044', 'BKK/D/1047', 'BKK/D/1050', 'UTT/D/5304']) near(years.group(at, 2017, 'tot') / years.group(at, 2016, 'tot'), 1, 0.03, at);
  assert.deepEqual([years.seams('TH'), years.seams('BKK'), years.seams('UTT'), years.seams('KKN'), years.seams('PKN')], [[], [], [], [], []], 'every place is whole, so no line breaks for want of data');
});

test('every December is on today\'s count: parts production counted elsewhere, or not at all, stand where it counts them now (0.6.0)', () => {
  const parts = Object.fromEntries(national.recounts.map(r => [r.id, r]));
  assert.deepEqual(national.recounts.map(r => [r.id, r.from, r.to, r.changed, r.years?.length ?? 'step']), [
    ['sam-krathai', null, 'PKN/S/770206', '2023-07', 10], ['laem-chabang', 'CBI/S/200701', 'CBI/S/200401', '2023-07', 10], ['map-ta-phut', 'RYG/S/210102', 'RYG/S/210802', '2023-07', 10],
    ['mae-khri', 'PLG/S/930901', 'PLG/S/930401', '2020-06', 7], ['mae-khri-khok-sak', 'PLG/S/930403', 'PLG/S/930903', '2023-07', 3], ['tha-makham', 'KRI/S/710104', 'KRI/S/710604', '2023-07', 'step']]);
  // the year production changed is a year like the others now
  for (const r of national.recounts.filter(x => !x.step)) for (const id of [r.to, r.from, districtOf(r.to), r.from && districtOf(r.from)].filter(Boolean)) {
    const last = r.years.at(-1), was = years.group(id, last, 'tot'), now = years.group(id, last + 1, 'tot');
    assert.ok(Math.abs(now / was - 1) < 0.06, `${r.id} ${id}: ${was} → ${now}`);
  }
  assert.deepEqual([years.group('CBI/D/2004', 2020, 'tot'), years.group('CBI/D/2007', 2020, 'tot'), parts['laem-chabang'].people[7]], [315530, 308460, 15071]);
  assert.deepEqual(['CBI/D/2004', 'CBI/D/2007', 'CBI/S/200401', 'CBI', 'TH', 'KKN'].map(at => years.recountsOf(at).map(r => `${r.id} ${r.way}`).join()),
    ['laem-chabang in', 'laem-chabang out', 'laem-chabang in', '', 'sam-krathai in', ''], 'a part that moves inside a province changes no province figure');
  assert.deepEqual([years.filledIn('PKN/S/770206'), years.filledIn('PKN'), years.group('PKN/S/770206', 2020, 'tot')], [[2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022], [2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022], 9726 + 1472]);
});

test('people production moved who are no part of their own: an early December is compared on the same people at both ends', () => {
  // a step: counted in ท่าล้อ since July 2023 and in ท่ามะขาม by the register's files, 1,326 people in December 2023 and 1,286 in 2025
  assert.deepEqual(national.holes.map(h => [h.before, h.step, h.way, h.in, sum(h.first), sum(h.base)]), [[2023, 'tha-makham', 'in', ['KRI/S/710604', 'KRI/D/7106'], 1326, 1286], [2023, 'tha-makham', 'out', ['KRI/S/710104', 'KRI/D/7101'], -1326, -1286]]);
  for (const [at, before, sign] of [['KRI/S/710604', 8971, -1], ['KRI/S/710104', 15729, 1], ['KRI/D/7106', 106564, -1], ['KRI/D/7101', 162524, 1]]) {
    const whole = years.group(at, SPAN.base, 'tot'), then = readings.of(at, 'tot', 2020);
    assert.deepEqual([then.before, then.after], [before, whole + sign * 1286], at);
    assert.equal(readings.of(at, 'tot', 2023).after, whole, `${at}: from December 2023 on as it is counted`);
    assert.deepEqual(years.seams(at).map(s => [s.before, s.people, s.way]), [[2023, 1326, sign < 0 ? 'in' : 'out']], at);
    // the year of the step is like its neighbours once they are set aside
    const steps = Object.fromEntries(yearlySteps(years, at).map(s => [s.year, s.total - years.group(at, s.year - 1, 'tot')]));
    assert.equal(steps[2023], years.group(at, 2023, 'tot') + sign * 1326 - years.group(at, 2022, 'tot'), at);
    assert.ok(Math.abs(steps[2023]) < 0.011 * before, `${at} ${JSON.stringify(steps)}`);
    // the nationwide lists read the same like-for-like change
    const place = readings.ofPlace(at, 'tot', false, {then: [before, 0, 0, 0], base: years.groups(at, SPAN.base)});
    assert.equal(place.change, then.change, at);
  }
  assert.deepEqual([years.seams('KRI'), years.recountsOf('KRI')], [[], []], 'inside the province nothing moved');
  assert.equal(readings.of('TH', 'tot', 2015).after, years.group('TH', SPAN.base, 'tot'));
  const bangkok = readings.of('BKK', 'tot', 2015);
  assert.deepEqual([bangkok.before, bangkok.after, bangkok.share.toFixed(1)], [5512829, years.group('BKK', SPAN.base, 'tot'), '-4.2']);
  assert.deepEqual([readings.of('BKK/S/103401', 'tot', 2015).state, readings.of('BKK/S/103401', 'tot', 2017).state], ['no_data', 'measured']);
});

test('a register that moved a tenth or more in one year is named with its year; no district did, and a step is not such a move', () => {
  const moved = largestMove(years, 'PLK/S/650106', 2013, 2025);
  assert.deepEqual([moved.year, moved.rate.toFixed(1)], [2020, '-29.6']);
  assert.equal(largestMove(years, 'PLK/S/650106', 2020, 2025), null);
  for (const at of ['TH', 'BKK', 'UTT/D/5304', 'KKN', 'BKK/S/103401', 'PKN/S/770206', 'KRI/S/710604']) assert.equal(largestMove(years, at, 2013, 2025), null, at);
  for (const code of codes) for (const id of areas.districtsOf(code)) assert.equal(largestMove(years, id, 2013, 2025), null, id);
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
  // a district whose register jumped: no year ahead at any age or generation, the measured years stay
  const district = 'RYG/D/2108';
  assert.deepEqual([years.ages(district, 2030), years.groups(district, 2027), readings.of(district, 'tot', 2030).state, directionOf(readings.of(district, 'g60', 2028))], [null, null, 'withheld', 'hidden']);
  assert.ok(years.generations.every(id => !years.generationShown(district, id)) && years.groups(district, 2025)[0] > 60000);
  assert.deepEqual([directionOf(readings.of(held, 'tot', 2030)), directionOf(readings.of('BKK/S/104702', 'tot', 2015)), directionOf(readings.of('BKK/D/1047', 'tot', 2015))], ['hidden', 'none', 'down']);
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
