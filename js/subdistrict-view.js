/**
 * CityMETER · Population — a subdistrict's months as a trend series, and the age-sex pyramid of any area (data/subdistricts).
 */
import {niceTicks, segmentIndex, shiftPeriod} from './shell/trend.js';
import {esc} from './areas.js';
import {round3} from './projection-view.js';

export function registeredCount(value) {
  if (!Number.isFinite(value)) return {value: null, state: 'no_data'};
  return {value, state: value === 0 ? 'measured_zero' : 'measured'};
}

export function subdistrictRows(area, months) {
  return area.tot.map((value, i) => {
    const cell = registeredCount(value);
    return [shiftPeriod(months.start, i), cell.value, cell.state];
  });
}

export function subdistrictTrend(doc, at, area, months) {
  if (!doc?.areas[area.d]) return null;
  return {
    ...doc,
    areas: {[at]: subdistrictRows(area, months), [area.d]: doc.areas[area.d]},
    parents: {[at]: area.d},
  };
}

export function pyramidBars(bands, selected, comparison) {
  const max = Math.max(0, ...(selected ?? []), ...(comparison ?? []));
  const limit = selected || comparison ? niceTicks(0, Math.max(1, max), {zero: true, integer: true}).hi : null;
  const bar = (round, i) => {
    const value = round?.[i] ?? null;
    return {value, percent: value === null ? null : value / limit * 100};
  };
  const rows = bands.map((age, i) => ({
    age,
    men: bar(selected, i),
    women: bar(selected, i + bands.length),
    compareMen: bar(comparison, i),
    compareWomen: bar(comparison, i + bands.length),
  })).reverse();
  return {limit, rows};
}

// Bangkok's subdistricts are แขวง in Thai; the country mixes both.
export const subdistrictWord = at => at === 'TH' ? 'ตำบลและแขวง' : at.startsWith('BKK') ? 'แขวง' : 'ตำบล';

export function coverageText(n, of, L, fmt, unitTh = 'ตำบล') {
  if (!Number.isInteger(n) || !Number.isInteger(of) || n === 0 || n >= of) return '';  // n = 0: the note already says no data
  return L(`มีข้อมูล ${fmt(n)} จาก ${fmt(of)} ${unitTh}`, `${fmt(n)} of ${fmt(of)} subdistricts have figures`);
}

/** `projected` {period, changed} names the round that is a projection: labelled in words, its counts rounded. */
export function pyramidHtml(index, area, selected, comparison, segments, {L, fmt, month, scope, nameHtml, unitTh = 'ตำบล', projected = null}) {
  const snapshots = [selected, comparison].map(period => {
    const i = index.snapshots.indexOf(period), ahead = projected?.period === period;
    return {period, ahead, label: esc(month(period)) + (ahead ? ` · ${L('ประมาณการ', 'projected')}` : ''), values: area?.pyr[i], out: area?.out[i],
      coverage: ahead ? '' : coverageText(area?.n?.[i], area?.of, L, fmt, unitTh)};
  });
  const [current, baseline] = snapshots;
  const {limit, rows} = pyramidBars(index.bands, current.values, baseline.values);
  const men = L('ชาย', 'Men'), women = L('หญิง', 'Women');
  const age = L('ช่วงอายุ', 'Age group'), people = L('คน', 'People');
  const noData = L('ไม่มีข้อมูล', 'No data');
  const cell = (value, ahead) => value === null ? noData : ahead ? fmt(round3(value)) : fmt(value);
  const side = (bar, outline, sex) => `<div class="pyramid-side pyramid-${sex}">${[bar, outline].map(({percent}, i) =>
    percent > 0 ? `<span class="pyramid-bar${i ? ' pyramid-outline' : ''}" style="inline-size:${percent}%"></span>` : '').join('')}</div>`;
  const label = L(`พีระมิดอายุ-เพศ ${current.label} เทียบ ${baseline.label} ชายซ้าย หญิงขวา`,
    `Age-sex pyramid for ${current.label} compared with ${baseline.label}. Men on the left, women on the right.`);
  const axis = limit === null ? '' : `<div class="pyramid-row pyramid-axis">
    <span><span>${fmt(limit)}</span><span>0</span></span><span>${people}</span>
    <span><span>0</span><span>${fmt(limit)}</span></span></div>`;
  const plot = snapshots.some(round => round.values) ? `<div class="pyramid-plot" role="img" aria-label="${esc(label)}">
    <div class="pyramid-row pyramid-sex"><span>${men}</span><span>${age}</span><span>${women}</span></div>
    ${rows.map(row => `<div class="pyramid-row">${side(row.men, row.compareMen, 'men')}
      <span class="pyramid-age">${esc(row.age)}</span>${side(row.women, row.compareWomen, 'women')}</div>`).join('')}
    ${axis}</div>
    <p class="pyramid-key"><span><i aria-hidden="true"></i>${current.label}</span>
      <span><i class="pyramid-outline" aria-hidden="true"></i>${baseline.label} · ${L('เส้นขอบ', 'outline')}</span></p>` : '';
  const notes = snapshots.map(round => {
    const excluded = round.out == null ? '' : L(
      `ไม่รวม ${fmt(round.out)} คน (คนสัญชาติอื่น ทะเบียนบ้านกลาง คนที่กำลังย้าย และคนที่ไม่มีข้อมูลอายุ)`,
      `Leaves out ${fmt(round.out)} people (non-Thai nationals, the central house register, people moving, and records without an age)`);
    const shape = L(`ดูรูปทรงโดยรวม ไม่ใช่ตัวเลขรายแท่ง${projected?.changed ? ' · ใช้แบบที่ลองเปลี่ยน' : ''}`, `Read the overall shape, not single bars${projected?.changed ? '. Uses your setting' : ''}`);
    return `<p>${[round.label, round.coverage, round.ahead ? shape : round.values ? excluded : noData].filter(Boolean).join(' · ')}</p>`;
  }).join('');
  const crossesBreak = segments?.length > 1 &&
    new Set([selected, comparison].map(period => segmentIndex({segments}, projected?.period === period ? projected.base : period))).size > 1;
  const warning = crossesBreak ? `<p>${L('สองปีนี้มีข้อมูลครบไม่เท่ากัน จึงเทียบจำนวนคนตรง ๆ ไม่ได้',
    'The two years do not cover the same areas, so their counts cannot be compared directly.')}</p>` : '';
  const source = L('Population · CityMETER production · ทะเบียนราษฎร', 'Population · CityMETER production · Civil registration');
  const table = `<table class="phase-table">
    <caption>${L('จำนวนคนตามช่วงอายุและเพศ', 'People by age group and sex')}</caption>
    <colgroup><col></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup>
    <thead><tr><th rowspan="2" scope="col">${age}</th>${snapshots.map(({label}) => `<th colspan="2" scope="colgroup">${label}</th>`).join('')}</tr>
    <tr><th scope="col">${men}</th><th scope="col">${women}</th><th scope="col">${men}</th><th scope="col">${women}</th></tr></thead>
    <tbody>${rows.map(({age, men, women, compareMen, compareWomen}) => `<tr><th scope="row">${esc(age)}</th>
      ${[men, women, compareMen, compareWomen].map((bar, i) => `<td>${cell(bar.value, snapshots[i >> 1].ahead)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return {plot, notes: `${notes}${warning}<p>${source} · ${current.label} / ${baseline.label} · ${scope} · ${nameHtml}</p>`, table};
}
