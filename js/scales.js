/**
 * CityMETER · Population — the two analytical scales of the page, LDS 0.9.7 (v0.9.7-owner.1, color-srgb-10), copied exactly
 * from the normative file (SHA-256 d3085cbc0a50195f1cbf0c77b1d77c0d19b84364daf2948eb367348d65432d96). The same 41 samples
 * serve both themes; nothing is interpolated here.
 *
 *   count   people (no denominator): each value takes the sample of its rank among the areas on view, the family's ramp, so
 *           Bangkok does not wash every other province out. The lowest sits on sample 0, the highest on sample 40.
 *   delta   change in percent around 0 (sample 20, taken by an exact 0 only). Linear and even on both sides: the same
 *           distance from 0 has the same strength, so one small gain among losses never looks like a boom. From 20 areas up
 *           the ends are the 95th percentile of the size of the change; the areas beyond share the end sample and the
 *           legend says so (≤ and ≥, a declared end class).
 *
 * The projection's ground, band and line are samples of `confidence` and live in assets/theme.css (--proj-*).
 */
const freeze = Object.freeze;

export const COUNT_SCALE = freeze({
  scaleId: 'count', kind: 'sequential', labelTh: 'จำนวนรวม',
  anchors: freeze(['#F4F0E7', '#7DBAC0', '#213E70']),
  lut: freeze(['#F4F0E7', '#EEEDE5', '#E8EBE3', '#E3E8E1', '#DDE5DF', '#D7E3DD', '#D1E0DB', '#CBDDD9', '#C5DAD7', '#C0D8D6',
    '#BAD5D4', '#B4D2D2', '#AED0D0', '#A8CDCE', '#A2CACC', '#9CC8CA', '#96C5C8', '#90C2C6', '#8ABFC4', '#83BDC2', '#7DBAC0',
    '#78B3BC', '#73ADB8', '#6EA7B4', '#69A0B0', '#649AAC', '#5F93A8', '#5A8DA4', '#5587A0', '#50809C', '#4C7A98', '#477494',
    '#436E90', '#3E688C', '#3A6288', '#355C84', '#315680', '#2D507C', '#294A78', '#254474', '#213E70']),
  noData: '#D5DAD6', zeroOutline: '#7D877F',
  scaleVersion: '4ff5c1fb4be71ecd13c48685b38371b528bcd4ce369ce964a75354c2eb4d0980',
  themePolicy: 'identical-light-values-on-both-themes',
});

export const DELTA_SCALE = freeze({
  scaleId: 'delta', kind: 'diverging', labelTh: 'การเปลี่ยนแปลง',
  anchors: freeze(["#CF5420", "#F1F3EC", "#3C9278"]),
  lut: freeze(['#CF5420', '#D25D2E', '#D5663A', '#D76E46', '#DA7750', '#DC7F5A', '#DE8764', '#E18F6E', '#E39778', '#E49E82',
    '#E6A68B', '#E8AE95', '#E9B69E', '#EBBDA8', '#ECC5B2', '#EDCDBB', '#EED4C5', '#EFDCCF', '#F0E4D8', '#F1EBE2',
    '#F1F3EC', '#E8EEE6', '#E0E9E0', '#D7E4DA', '#CEDFD4', '#C6DACE', '#BDD6C8', '#B4D1C2', '#ACCCBC', '#A3C7B6',
    '#9AC2B0', '#92BDAA', '#89B8A5', '#80B49F', '#77AF99', '#6EAA94', '#65A58E', '#5BA088', '#519C83', '#47977D',
    '#3C9278']),
  noData: '#D5DAD6', zeroOutline: '#7D877F',
  pivot: 0, pivotIndex: 20, direction: freeze(null),
  scaleVersion: '07258fd1462e261aa1c2828f8ac084d4f19bc28c5c99acd3dcadc9dfbe7021fb',
  themePolicy: 'identical-light-values-on-both-themes',
});

export const COUNT = COUNT_SCALE.lut;
export const DELTA = DELTA_SCALE.lut;
export const RAMP_STEPS = 41;

/** Width the ticks are spaced for (px); a narrower ramp hides the ticks that would touch when it renders (js/app.js#spaceTicks). */
export const RAMP_MIN_WIDTH = 204;
/** Width of a tick label at 11 px tabular figures (px): digits 6.2, separators 3, anything else 6.6. */
export const tickLabelWidth = label => [...String(label)].reduce((w, c) => w + (/\d/.test(c) ? 6.2 : /[.,]/.test(c) ? 3 : 6.6), 0);

/**
 * Legend ticks: the lowest and highest values plus the values nearest samples 10, 20 and 30, each placed at its
 * own sample (the lowest anchored at the start, the highest at the end, the rest centred). A tick whose label
 * would touch its neighbour's on a ramp `widthPx` wide is dropped; the highest value always stays (0.3.5: the
 * phone showed “11,026” over “153,200” when the spacing counted samples only).
 */
export function rampTicks(levels, fmt = String, {widthPx = RAMP_MIN_WIDTH, gapPx = 5} = {}) {
  if (!levels.length) return [];
  const picks = [];
  for (const target of [0, 10, 20, 30, 40]) {
    let best = levels[0];
    for (const l of levels) if (Math.abs(l.index - target) < Math.abs(best.index - target)) best = l;
    if (!picks.includes(best)) picks.push(best);
  }
  const top = levels.at(-1);
  if (!picks.includes(top)) picks.push(top);
  const perSample = widthPx / RAMP_STEPS;
  const box = t => {
    const x = (t.index + 0.5) * perSample, w = tickLabelWidth(fmt(t.value));
    const edge = t.index <= 2 ? 'start' : t.index >= RAMP_STEPS - 3 ? 'end' : 'mid';
    return edge === 'start' ? [x - 2, x - 2 + w] : edge === 'end' ? [x + 2 - w, x + 2] : [x - w / 2, x + w / 2];
  };
  const fits = (a, b) => b.index - a.index >= 8 && box(a)[1] + gapPx <= box(b)[0];
  const kept = [];
  for (const l of picks.sort((a, b) => a.index - b.index)) {
    if (l === top) {
      while (kept.length > 1 && !fits(kept.at(-1), l)) kept.pop();
      if (kept.length === 1 && kept[0] !== l && !fits(kept[0], l) && kept[0].index !== l.index) kept.pop();
      if (!kept.includes(l)) kept.push(l);
      continue;
    }
    if (!kept.length || fits(kept.at(-1), l)) kept.push(l);
  }
  return kept.map(l => ({index: l.index, value: l.value, label: fmt(l.value)}));
}

/** The count ramp of one reading: every distinct value takes the sample of its mid-rank percentile, equal values share one. */
export function buildCountRamp(values, {unit = '', format = String} = {}) {
  const measured = values.filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b), distinct = [];
  for (const v of measured) { const last = distinct.at(-1); if (last?.value === v) last.n++; else distinct.push({value: v, n: 1}); }
  let below = 0;
  const mid = distinct.map(d => { const p = (below + d.n / 2) / measured.length; below += d.n; return p; });
  const span = mid.length > 1 ? mid.at(-1) - mid[0] : 0;
  const levels = distinct.map((d, j) => { const index = span > 0 ? Math.round(((mid[j] - mid[0]) / span) * (RAMP_STEPS - 1)) : RAMP_STEPS - 1; return {value: d.value, areas: d.n, index, fill: COUNT[index]}; });
  const byValue = new Map(levels.map(l => [l.value, l.index]));
  return {scaleId: 'count', kind: 'sequential', unit, steps: RAMP_STEPS, lut: COUNT, min: measured[0] ?? 0, max: measured.at(-1) ?? 0, levels, ticks: rampTicks(levels, format), format,
    indexOf: v => (v > 0 ? byValue.get(v) ?? RAMP_STEPS - 1 : 0)};
}

/** The change ramp of one reading (percent): `limit` is the change both ends stand for, `clipped` how many areas lie beyond it. */
export function buildChangeRamp(values, {unit = '%', format = String} = {}) {
  const measured = values.filter(Number.isFinite), sizes = measured.map(Math.abs).sort((a, b) => a - b);
  const top = sizes.at(-1) ?? 0, limit = sizes.length >= 20 ? sizes[Math.ceil(0.95 * sizes.length) - 1] || top : top;
  const clipped = measured.filter(v => Math.abs(v) > limit);
  const indexOf = v => (v === 0 || !limit ? 20 : 20 + Math.sign(v) * Math.max(1, Math.min(20, Math.round((Math.abs(v) / limit) * 20))));
  const end = (v, side) => `${clipped.some(x => Math.sign(x) === side) ? (side < 0 ? '≤ ' : '≥ ') : ''}${format(v)}`;
  const ticks = limit ? [{index: 0, value: -limit, label: end(-limit, -1)}, {index: 20, value: 0, label: '0'}, {index: 40, value: limit, label: end(limit, 1)}] : [{index: 20, value: 0, label: '0'}];
  return {scaleId: 'delta', kind: 'diverging', unit, steps: RAMP_STEPS, lut: DELTA, limit, clipped: clipped.length, min: Math.min(0, ...measured), max: Math.max(0, ...measured), levels: measured.length ? ticks : [], ticks, format, indexOf};
}

const escHTML = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
/** Legend markup of a ramp: all 41 samples in order and its ticks at their own samples; `name` says it in words. */
export function rampLegendHTML(model, name) {
  if (!model?.levels?.length) return '';
  const edge = i => (i <= 2 ? ' is-start' : i >= model.steps - 3 ? ' is-end' : '');
  const cells = model.lut.map(c => `<i style="background:${c}"></i>`).join('');
  const ticks = model.ticks.map(t => `<span class="ramp-tick${edge(t.index)}" style="left:${(((t.index + 0.5) / model.steps) * 100).toFixed(2)}%">${escHTML(t.label)}</span>`).join('');
  return `<span class="legend-ramp" role="img" aria-label="${escHTML(name)}"><span class="ramp-bar" aria-hidden="true">${cells}</span><span class="ramp-ticks" aria-hidden="true">${ticks}</span></span>`;
}
