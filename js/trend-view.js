import {chartHtml, chipsOf, isMeasured, numberText, periodIndex, segmentIndex, tableHtml,
  trendFromPack, TREND_PACK_SCHEMA, TREND_SCHEMA, windowOf} from './shell/trend.js';

export const CONTEXT_BASE = '../administrativearea/data/trend/population-pack/';
export const MEASURES = Object.freeze([
  ['population', 'คนในทะเบียนทั้งหมด', 'All registered people'],
  ['population-age-0-14', 'อายุ 0–14 ปี', 'Ages 0–14'],
  ['population-age-15-59', 'อายุ 15–59 ปี', 'Ages 15–59'],
  ['population-age-60-plus', 'อายุ 60 ปีขึ้นไป', 'Ages 60 and over'],
  ['population-female-15-59', 'ผู้หญิงอายุ 15–59 ปี', 'Women aged 15–59'],
]);

export const provinceOf = at => at.split('/')[0];
export const contextFile = at => CONTEXT_BASE + provinceOf(at) + '.json';
export const comparisonOf = at => at === 'TH' ? [] : [at.includes('/') ? provinceOf(at) : 'TH'];

export function packMeasure(pack, id) {
  if (pack?.schema !== TREND_PACK_SCHEMA) return null;
  const doc = trendFromPack(pack, id);
  return doc?.schema === TREND_SCHEMA && doc.measure?.id === id ? doc : null;
}

const missing = ['not_yet', 'suppressed', 'out_of_scope', 'no_data'];
export const noData = Object.freeze({value: null, state: 'no_data'});

export function compactSeries(doc, at) {
  return {segments: doc.segments, rows: doc.areas[at]};
}

export function deltaBetween(series, from, to) {
  if (!series?.rows || periodIndex(from) === null || periodIndex(to) === null || from >= to) return noData;
  const {rows, segments} = series;
  const points = [from, to].map(month => rows.find(row => row[0] === month));
  const gaps = points.map(point => point?.[2] ?? 'no_data').filter(state => !isMeasured(state));
  if (gaps.length) return {value: null, state: missing.find(state => gaps.includes(state)) || 'no_data'};
  const first = segmentIndex({segments}, from), last = segmentIndex({segments}, to);
  if (first < 0 || first !== last) return {value: null, state: 'definition_break'};
  const value = points[1][1] - points[0][1];
  return {value, state: value === 0 ? 'measured_zero' : 'measured'};
}

export function trendBlocks(doc, at, lang, nameOf, {chip = 'all', indexed = at !== 'TH'} = {}) {
  if (!doc?.areas[at]) return null;
  const compare = comparisonOf(at);
  // One series can read directly in people. For comparing different-sized areas,
  // use a common first measured month per definition, with 100 as the baseline.
  const chartDoc = {...doc, display: {...doc.display, transform: indexed ? 'index' : 'value'}};
  const base = {chip, lang, nameOf, compare};
  if (!indexed) return {chart: chartHtml(chartDoc, at, base), table: tableHtml(doc, at, base), indexNotes: []};

  const {start} = doc.time;
  const areas = [at, ...compare];
  const before = new Map(areas.map(a => [a, new Map(doc.areas[a].map(row => [row[0], row]))]));
  // The shared renderer bases each segment on its first visible measured point.
  // Start plotted points at the common base, without assigning them new states.
  const firstVisible = windowOf(doc, at, chip)?.start || start;
  const indexNotes = doc.segments.map(segment => {
    const first = doc.areas[at].find(row => row[0] >= firstVisible && row[0] >= segment.from && row[0] <= segment.to
      && areas.every(a => { const point = before.get(a).get(row[0]); return point?.[2] === 'measured' && point[1] > 0; }));
    return [segment.id, first?.[0] || null];
  });
  const chartAreas = Object.fromEntries(areas.map(a => [a, doc.areas[a].filter(row => {
    const segment = doc.segments[segmentIndex(doc, row[0])];
    const first = indexNotes.find(entry => entry[0] === segment?.id)?.[1];
    return first && row[0] >= first;
  })]));
  return {chart: chartHtml({...chartDoc, areas: chartAreas}, at, base), table: tableHtml(doc, at, base),
    indexNotes: [...new Set(indexNotes.map(([, period]) => period).filter(Boolean))]};
}

export {chipsOf, numberText};
