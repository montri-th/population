import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {mapScale} from '../js/map.js';
import {COUNT, DELTA} from '../js/scales.js';
import {comparisonOf, contextFile, deltaBetween, MEASURES, packMeasure, trendBlocks} from '../js/trend-view.js';

const read = path => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8'));
const latest = read('latest.json'), {names} = read('areas.json');
const measured = value => ({value, state: value === 0 ? 'measured_zero' : 'measured'});

test('the committed snapshot has one state-bearing cell per measure and mapped area', () => {
  assert.equal(Object.keys(latest.packSha256).length, 78);
  assert.equal(Object.keys(names).length, 1006);
  for (const [measure] of MEASURES) {
    const values = latest.values[measure];
    assert.deepEqual(Object.keys(values).sort(), Object.keys(names).sort());
    for (const [value, state] of Object.values(values)) {
      if (state === 'measured') assert.ok(Number.isInteger(value) && value > 0);
      else if (state === 'measured_zero') assert.equal(value, 0);
      else assert.equal(value, null);
    }
  }
});

test('an area uses one relative pack, the requested measure, and its immediate parent', () => {
  assert.equal(contextFile('BKK/D/1001'), '../administrativearea/data/trend/population-pack/BKK.json');
  assert.equal(contextFile('TH'), '../administrativearea/data/trend/population-pack/TH.json');
  assert.deepEqual(comparisonOf('BKK/D/1001'), ['BKK']);
  assert.deepEqual(comparisonOf('BKK'), ['TH']);
  assert.deepEqual(comparisonOf('TH'), []);
  assert.equal(packMeasure({schema: 'citymeter-trend/1'}, 'population'), null);
});

test('change is signed and respects zero, gaps and the definition boundary', () => {
  const segments = [{from: '2024-01', to: '2024-03'}, {from: '2024-04', to: '2024-08'}];
  const rows = [
    ['2024-01', 7, 'measured'], ['2024-02', 0, 'measured_zero'], ['2024-03', 7, 'measured'],
    ['2024-04', 7, 'measured'], ['2024-05', null, 'suppressed'], ['2024-06', null, 'not_yet'],
    ['2024-07', null, 'no_data'],
  ];
  const series = {segments, rows};
  assert.deepEqual(deltaBetween(series, '2024-01', '2024-02'), measured(-7));
  assert.deepEqual(deltaBetween(series, '2024-02', '2024-03'), measured(7));
  assert.deepEqual(deltaBetween(series, '2024-01', '2024-03'), measured(0));
  assert.deepEqual(deltaBetween(series, '2024-03', '2024-04'), {value: null, state: 'definition_break'});
  assert.deepEqual(deltaBetween(series, '2024-04', '2024-05'), {value: null, state: 'suppressed'});
  assert.deepEqual(deltaBetween(series, '2024-04', '2024-06'), {value: null, state: 'not_yet'});
  assert.deepEqual(deltaBetween(series, '2024-04', '2024-08'), {value: null, state: 'no_data'});
});

test('map scales use the exact 41 bins, with a symmetric signed domain and a true zero midpoint', () => {
  const cells = [measured(-80), measured(10), measured(0), {state: 'no_data', value: null}];
  const signed = mapScale(cells, true);
  assert.equal(signed.lut, DELTA);
  assert.equal(signed.lut.length, 41);
  assert.equal(signed.max, 80);
  assert.equal(signed.indexOf(-80), 0);
  assert.equal(signed.indexOf(80), 40);
  assert.equal(signed.indexOf(0), 20);
  assert.equal(signed.indexOf(-1), 19);
  assert.equal(signed.indexOf(1), 21);
  const count = mapScale(cells.slice(1), false);
  assert.equal(count.lut, COUNT);
  assert.equal(count.lut.length, 41);
  assert.equal(count.indexOf(0), 0);
  assert.equal(count.indexOf(10), 40);
});

test('indexed comparison has a shared base, while the table preserves the original cell states', () => {
  const doc = {
    schema: 'citymeter-trend/1', measure: {id: 'population', en: 'Registered people', unitEn: 'people'},
    time: {start: '2024-01', end: '2024-03', grain: 'month'},
    display: {chart: 'line'}, parents: {BKK: 'TH'},
    segments: [{id: 'only', from: '2024-01', to: '2024-03'}],
    areas: {
      TH: [['2024-01', 120, 'measured'], ['2024-02', 150, 'measured'], ['2024-03', 160, 'measured']],
      BKK: [['2024-01', null, 'suppressed'], ['2024-02', 10, 'measured'], ['2024-03', 12, 'measured']],
    },
  };
  const result = trendBlocks(doc, 'BKK', 'en', id => names[id][1]);
  assert.deepEqual(result.indexNotes, ['2024-02']);
  assert.match(result.chart, /Thailand/);
  assert.match(result.chart, /Bangkok/);
  assert.match(result.table, /data-state="suppressed"/);
  assert.match(result.table, />160</);
});
