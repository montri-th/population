import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {buildChangeRamp, buildCountRamp, COUNT, DELTA, rampLegendHTML} from '../js/scales.js';
import {comparisonOf, contextFile, MEASURES, packMeasure, trendBlocks} from '../js/trend-view.js';

const read = path => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), 'utf8'));
const latest = read('latest.json'), {names} = read('areas.json');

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

test('the count ramp gives each value the sample of its rank: 41 exact samples, lowest on 0, highest on 40, equal values alike', () => {
  const model = buildCountRamp([120, 5_280_172, 40, 40, 900], {unit: 'people', format: String});
  assert.equal(model.lut, COUNT);
  assert.equal(COUNT.length, 41);
  assert.equal(model.indexOf(40), 0);
  assert.equal(model.indexOf(5_280_172), 40);
  assert.ok(model.indexOf(120) > 0 && model.indexOf(120) < model.indexOf(900) && model.indexOf(900) < 40);
  assert.equal(buildCountRamp([7, 7, 7]).indexOf(7), buildCountRamp([7, 7, 7]).indexOf(7));
});

test('the change ramp is even around a true zero, and from 20 areas its ends are a declared class', () => {
  const few = buildChangeRamp([-80, 10, 0], {format: v => `${v}%`});
  assert.equal(few.lut, DELTA);
  assert.deepEqual([few.limit, few.indexOf(-80), few.indexOf(80), few.indexOf(0), few.indexOf(-0.01), few.indexOf(0.01)], [80, 0, 40, 20, 19, 21]);
  assert.equal(20 - few.indexOf(-40), few.indexOf(40) - 20, 'the same distance from 0 has the same strength');
  const many = buildChangeRamp([...Array.from({length: 39}, (_, i) => -(i + 1) / 10), -60], {format: v => `${v}%`});
  assert.ok(many.limit < 5 && many.indexOf(-60) === 0 && many.indexOf(-many.limit) === 0, 'one outlier does not wash the others out');
  assert.match(rampLegendHTML(many, 'legend'), /≤/);
  assert.ok(!/≥/.test(rampLegendHTML(many, 'legend')), 'nothing lies beyond the other end');
  assert.equal((rampLegendHTML(many, 'legend').match(/<i style="background:#/g) || []).length, 41);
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
