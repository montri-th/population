import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {coverageText, pyramidBars, pyramidHtml, registeredCount, subdistrictRows, subdistrictTrend, subdistrictWord} from '../js/subdistrict-view.js';
import {periodLabel} from '../js/shell/trend.js';
import {trendBlocks} from '../js/trend-view.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const index = read('subdistricts/TH');
const file = read('subdistricts/UTT');
const at = 'UTT/S/530101';

test('pyramid pairs the 21 male and female bands and uses one linear scale for both rounds', () => {
  const selected = Array.from({length: 42}, (_, i) => i);
  const comparison = selected.map(value => value * 2);
  const {limit, rows} = pyramidBars(index.bands, selected, comparison);
  assert.equal(rows.length, 21);
  assert.equal(rows[0].age, '100+');
  assert.equal(rows.at(-1).age, '0–4');
  assert.equal(rows[0].men.value, 20);
  assert.equal(rows[0].women.value, 41);
  assert.equal(rows[0].compareWomen.value, 82);
  assert.ok(limit >= 82);
  assert.equal(rows[0].men.percent, 20 / limit * 100);
  assert.equal(rows[0].compareWomen.percent, rows[0].women.percent * 2);
  assert.deepEqual(rows.at(-1).men, {value: 0, percent: 0});
});

test('coverage appears only for an incomplete aggregate and supports both languages', () => {
  assert.equal(coverageText(0, 10, th => th, String), '');
  assert.equal(coverageText(3, 10, th => th, String), 'มีข้อมูล 3 จาก 10 ตำบล');
  assert.equal(coverageText(7423, 7436, (_, en) => en, n => n.toLocaleString('en')), '7,423 of 7,436 subdistricts have figures');
  assert.equal(coverageText(10, 10, th => th, String), '');
  assert.equal(coverageText(undefined, undefined, th => th, String), '');
  assert.equal(coverageText(167, 180, th => th, String, subdistrictWord('BKK')), 'มีข้อมูล 167 จาก 180 แขวง');
  assert.equal(subdistrictWord('TH'), 'ตำบลและแขวง');
  assert.equal(subdistrictWord('UTT/D/5301'), 'ตำบล');
});

test('no-data months and snapshots stay null and a measured zero remains zero', () => {
  assert.deepEqual(registeredCount(null), {value: null, state: 'no_data'});
  assert.deepEqual(registeredCount(0), {value: 0, state: 'measured_zero'});
  const missing = pyramidBars(index.bands, null, file.areas[at].pyr.at(-1));
  assert.deepEqual(missing.rows[0].men, {value: null, percent: null});
  assert.equal(missing.rows[0].compareWomen.value, file.areas[at].pyr.at(-1)[41]);
  const area = {tot: [20, null, 0, 30]};
  const months = {start: '2026-08', end: '2026-11'};
  assert.deepEqual(subdistrictRows(area, months), [
    ['2026-08', 20, 'measured'], ['2026-09', null, 'no_data'],
    ['2026-10', 0, 'measured_zero'], ['2026-11', 30, 'measured'],
  ]);
  const html = pyramidHtml(index, {pyr: [], out: []}, '2026-11', '2016-12', [], {
    L: (_, en) => en, fmt: String, month: period => periodLabel(period, 'en'), scope: 'Subdistrict', nameHtml: 'Sample',
  });
  assert.equal(html.plot, '');
  assert.match(html.notes, /Nov 2026 · No data/);
  assert.match(html.table, /<td>No data<\/td>/);
});

test('subdistrict trend uses the district pack row and breaks the line at a missing month', () => {
  const district = 'UTT/D/5301';
  const months = {start: '2026-07', end: '2026-11'};
  const area = {d: district, tot: [20, 22, null, 24, 30]};
  const districtRows = subdistrictRows({tot: [200, 202, 204, 206, 208]}, months);
  const packDoc = {time: months, measure: {id: 'population', unit: 'คน', unitEn: 'people'}, display: {chart: 'line'},
    segments: [{id: 'total', from: months.start, to: months.end}], areas: {[district]: districtRows}};
  const doc = subdistrictTrend(packDoc, at, area, months);
  assert.equal(doc.areas[district], districtRows);
  assert.equal(doc.parents[at], district);
  const blocks = trendBlocks(doc, at, 'en', id => id === district ? 'District' : 'Subdistrict',
    {indexed: false, compare: [district]});
  assert.equal((blocks.chart.match(/<path class="trend-line"/g) || []).length, 3);
  assert.match(blocks.table, /<td data-state="no_data">No data<\/td>/);
});
