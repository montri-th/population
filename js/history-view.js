/**
 * CityMETER · Population — “ทดสอบย้อนหลัง”: what the published method would have said, had it been used every December since
 * 2000, beside what the register then held (HTML strings; data/register/history.json, scripts/build-history.py).
 *
 *   vintageChart   the register every December from 1997, and each start's projected Decembers leaving it
 *   missChart      five years ahead, start by start: this area's miss over the spread of the provinces, and the band the page uses
 *   pooledTable    the provinces together by span of starts: this method, the straight line, the figure held, and how often the
 *                  page's band held
 *
 * The test exists for the country and the provinces: the register's files name no smaller area that keeps its outline that far
 * back. A district or a subdistrict shows its province's and says what its own level was tested on. Every start is shown; a
 * start whose base years hold a known fault of the files is marked, never left out. The register is a solid line, what the
 * method gave is dashed and named in words. Figures of a past test are printed in full: they are a record, not a projection.
 */
import {axisY, FRAME, gridSvg, hitsSvg, plotAttrs, TIP_HTML, yAxisHtml} from './shell/trend.js';
import {EN, esc, kindOf, L, provinceOf} from './areas.js';
import {fixed} from './projection-view.js';
import {december, num, yearWord} from './cohort-view.js';

const LANG_ID = EN ? 'en' : 'th';
const {W, H, PAD} = FRAME;
const f = n => n.toFixed(1);
const yearOf = month => Number(String(month).slice(0, 4));
const people = v => num(Math.round(v));
/** A miss as the page prints it: two decimals under one percent, one under ten; signed when asked. */
export function missText(e, {signed = false} = {}) {
  const v = Math.abs(e * 100), text = fixed(v, v >= 9.95 ? 0 : v >= 0.995 ? 1 : 2, LANG_ID);
  return `${signed && Number(text) !== 0 ? (e > 0 ? '+' : '−') : ''}${text}%`;
}
const SPANS = Object.freeze(['all', 'early', 'late']);

/** The tested area an open area reads: itself (the country, a province) or the province above it. */
export function testedAreaOf(doc, at) {
  const id = kindOf(at) === 'country' ? 'TH' : provinceOf(at);
  return doc.areas[id] ? {id, own: id === at} : null;
}

/** Every start of an area for a group: {start, marked, base, runs: [{year, value, actual, error}], five} (five: the fifth December, or null). */
export function vintagesOf(doc, id, group) {
  const g = doc.design.groups.indexOf(group), years = doc.design.years.map(yearOf), first = years[0], area = doc.areas[id];
  const marked = new Set(doc.marks.starts.map(yearOf)), actual = area.a.map(row => (row ? row[g] : null));
  const starts = Object.keys(area.p).map(Number).sort((a, b) => a - b).map(start => {
    const runs = area.p[start].map((row, h) => { const year = start + h + 1, was = actual[year - first]; return {year, value: row[g], actual: was, error: row[g] / was - 1}; });
    return {start, marked: marked.has(start), base: actual[start - first], runs, five: runs.length === doc.design.horizon ? runs.at(-1) : null};
  });
  return {years, actual, starts, horizon: doc.design.horizon};
}

/** The five-year record of an area in a few figures: rounds, how many within one percent, the median miss, the worst round, the newest. */
export function recordOf(v) {
  const five = v.starts.filter(s => s.five), abs = five.map(s => Math.abs(s.five.error)).sort((a, b) => a - b);
  if (!five.length) return null;
  const worst = five.reduce((w, s) => (Math.abs(s.five.error) > Math.abs(w.five.error) ? s : w));
  const median = abs.length % 2 ? abs[(abs.length - 1) / 2] : (abs[abs.length / 2 - 1] + abs[abs.length / 2]) / 2;
  return {rounds: five.length, within: abs.filter(e => e <= 0.01).length, median, worst, first: five[0].start, last: five.at(-1).start, marked: five.filter(s => s.marked).length};
}
/** The start on view: the one asked for when the area has it, else its newest with five years. */
export const startOn = (v, picked) => (v.starts.some(s => s.start === picked && s.five) ? picked : v.starts.filter(s => s.five).at(-1)?.start ?? null);

const key = (cls, d = 'M1 6H27') => `<svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><path class="${cls}" d="${d}"/></svg>`;
const ticks = years => `<div class="trend-x" aria-hidden="true">${years.map(y => `<span>${yearWord(y)}</span>`).join('')}</div>`;

function vintageChart(v, {picked, label}) {
  const n = v.years.length, first = v.years[0], x = i => PAD + (i * (W - 2 * PAD)) / (n - 1);
  const plain = v.starts.filter(s => !s.marked);
  const axis = axisY([...v.actual.filter(a => a !== null), ...plain.flatMap(s => s.runs.map(r => r.value))]), y = axis.y;
  const path = s => `M${f(x(s.start - first))} ${f(y(s.base))}${s.runs.map(r => `L${f(x(r.year - first))} ${f(y(r.value))}`).join('')}`;
  let marks = gridSvg(axis);
  for (const s of v.starts) if (s.start !== picked) marks += `<path class="bt-run${s.marked ? ' is-marked' : ''}" d="${path(s)}"/>`;
  let d = '', open = false;
  v.actual.forEach((a, i) => { if (a === null) { open = false; return; } d += `${open ? 'L' : 'M'}${f(x(i))} ${f(y(a))}`; open = true; });
  marks += `<path class="bt-actual-edge" d="${d}"/><path class="bt-actual" d="${d}"/>`;
  const on = v.starts.find(s => s.start === picked);
  if (on) marks += `<path class="bt-run is-picked" d="${path(on)}"/>${on.runs.map(r => `<circle class="bt-point" cx="${f(x(r.year - first))}" cy="${f(y(r.value))}" r="3"/><circle class="bt-real" cx="${f(x(r.year - first))}" cy="${f(y(r.actual))}" r="3"/>`).join('')}<circle class="bt-real" cx="${f(x(on.start - first))}" cy="${f(y(on.base))}" r="3"/>`;
  const slot = (W - 2 * PAD) / (n - 1);
  const cells = v.years.map((year, i) => {
    const lines = [v.actual[i] === null ? `${december(year)} · ${L('ยังไม่มีจังหวัดนี้', 'the province did not exist yet')}` : `${december(year)} · ${L('ทะเบียน', 'register')} ${people(v.actual[i])}`];
    for (const s of v.starts) { const r = s.runs.find(run => run.year === year); if (r) lines.push(`${L(`คาดไว้เมื่อ ${december(s.start)}`, `Projected in ${december(s.start)}`)}${s.marked ? ' †' : ''}: ${people(r.value)} (${missText(r.error, {signed: true})})`); }
    return {a: x(i) - slot / 2, b: x(i) + slot / 2, tip: lines};
  });
  const step = Math.round((n - 1) / 4);
  return `<figure class="trend-figure bt-figure"><div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${marks}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `${ticks([0, 1, 2, 3, 4].map(k => v.years[Math.min(n - 1, k * step)]))}</div>`
    + `<ul class="trend-legend"><li>${key('bt-actual')}${L('ทะเบียน (วัดจริง)', 'The register (measured)')}</li><li>${key('bt-run is-picked')}${L('ที่วิธีนี้คาดไว้ ลากจากปีที่เริ่ม', 'What the method gave, from its start')}</li>${v.starts.some(s => s.marked) ? `<li>${key('bt-run is-marked')}${L('รอบที่ไฟล์ต้นทางขาดข้อมูล †', 'A start whose files lack figures †')}</li>` : ''}</ul></figure>`;
}

function missChart(doc, v, {group, picked, name, label}) {
  const five = v.starts.filter(s => s.five), n = five.length, slot = (W - 2 * PAD) / n, x = i => PAD + slot * (i + 0.5);
  const spread = five.map(s => doc.byStart[s.start][group]), q = doc.method.published.bands[group][v.horizon - 1];
  const scale = five.flatMap((s, i) => (s.marked ? [] : [s.five.error, spread[i].p10, spread[i].p90]));
  const axis = axisY([...scale, q, -q].map(e => e * 100), {zero: true}), y = e => axis.y(Math.max(axis.lo, Math.min(axis.hi, e * 100)));
  const beyond = e => e * 100 > axis.hi || e * 100 < axis.lo;
  let marks = `${gridSvg(axis, {skipZero: true})}<line class="bt-zero" x1="0" x2="${W}" y1="${f(axis.y(0))}" y2="${f(axis.y(0))}"/>`;
  marks += [q, -q].map(e => `<line class="bt-band" x1="0" x2="${W}" y1="${f(y(e))}" y2="${f(y(e))}"/>`).join('');
  five.forEach((s, i) => {
    const sp = spread[i], top = y(sp.p90), low = y(sp.p10), e = s.five.error, cy = y(e), on = s.start === picked;
    if (on) marks += `<rect class="year-mark" x="${f(x(i) - slot / 2)}" y="0" width="${f(slot)}" height="${H}"/>`;
    marks += `<rect class="bt-spread${s.marked ? ' is-marked' : ''}" x="${f(x(i) - slot * 0.32)}" y="${f(top)}" width="${f(slot * 0.64)}" height="${f(Math.max(1, low - top))}"/>`;
    marks += `<line class="bt-median" x1="${f(x(i) - slot * 0.32)}" x2="${f(x(i) + slot * 0.32)}" y1="${f(y(sp.p50))}" y2="${f(y(sp.p50))}"/>`;
    marks += beyond(e) ? `<path class="bt-miss is-beyond${s.marked ? ' is-marked' : ''}" d="M${f(x(i) - 5)} ${f(cy + (e > 0 ? 7 : -7))}L${f(x(i) + 5)} ${f(cy + (e > 0 ? 7 : -7))}L${f(x(i))} ${f(cy)}Z"/>`
      : `<circle class="bt-miss${s.marked ? ' is-marked' : ''}${on ? ' is-picked' : ''}" cx="${f(x(i))}" cy="${f(cy)}" r="${on ? 5 : 4}"/>`;
  });
  const cells = five.map((s, i) => ({a: x(i) - slot / 2, b: x(i) + slot / 2, tip: [
    `${L('เริ่ม', 'Start')} ${december(s.start)} → ${december(s.five.year)}${s.marked ? ' †' : ''}`,
    `${name}: ${L('คาด', 'projected')} ${people(s.five.value)} · ${L('ทะเบียน', 'register')} ${people(s.five.actual)} · ${L('คลาด', 'miss')} ${missText(s.five.error, {signed: true})}`,
    L(`จังหวัด 8 ใน 10: ${missText(spread[i].p10, {signed: true})} ถึง ${missText(spread[i].p90, {signed: true})} · กึ่งกลาง ${missText(spread[i].p50, {signed: true})}`, `8 provinces in 10: ${missText(spread[i].p10, {signed: true})} to ${missText(spread[i].p90, {signed: true})} · middle ${missText(spread[i].p50, {signed: true})}`),
    ...(s.marked ? [L('† ไฟล์ต้นทางของปีฐานขาดเด็กแรกเกิดของบางจังหวัด', '† the files of a base year lack the newborn of some provinces')] : [])]}));
  const at = k => five[Math.min(n - 1, Math.round(k * (n - 1) / 4))].start;
  return `<figure class="trend-figure bt-figure"><div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${marks}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `${ticks(n > 4 ? [0, 1, 2, 3, 4].map(at) : five.map(s => s.start))}</div>`
    + `<ul class="trend-legend"><li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><circle class="bt-miss" cx="14" cy="6" r="4"/></svg>${esc(name)}</li>`
    + `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><rect class="bt-spread" x="6" y="1" width="16" height="10"/><line class="bt-median" x1="6" x2="22" y1="6" y2="6"/></svg>${L('จังหวัด 8 ใน 10 ของรอบนั้น และค่ากึ่งกลาง', '8 provinces in 10 of that start, and the middle one')}</li>`
    + `<li>${key('bt-band')}${L(`ช่วงที่หน้านี้แสดงเมื่อคาด 5 ปี (±${missText(q)})`, `The range this page shows five years ahead (±${missText(q)})`)}</li>`
    + `${five.some(s => s.marked) ? `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><rect class="bt-spread is-marked" x="4" y="1" width="12" height="10"/><circle class="bt-miss is-marked" cx="22" cy="6" r="3.5"/></svg>${L('รอบที่ไฟล์ต้นทางขาดข้อมูล †', 'A start whose files lack figures †')}</li>` : ''}</ul></figure>`;
}

const spanText = (doc, id, horizon) => {
  const [a, b] = doc.summary[id].starts, last = yearOf(doc.design.years.at(-1)) - horizon;
  return `${yearWord(a)}–${yearWord(Math.min(b, last))}`;
};
/** The provinces together, five years ahead: a column a span of starts, a row a measure (the layout a phone can hold). */
function pooledTable(doc, group, h = doc.design.horizon) {
  const cells = SPANS.map(id => ({r: doc.summary[id][`h${h}`], g: doc.summary[id][`h${h}`][group]}));
  const row = (name, text, strong = false) => `<tr><th scope="row">${name}</th>${cells.map(c => `<td>${strong ? `<b>${text(c)}</b>` : text(c)}</td>`).join('')}</tr>`;
  return `<div class="table-scroll"><table class="trend-table bt-table"><thead><tr><th scope="col">${L('รอบที่เริ่ม (ธ.ค. ของปี)', 'Starts (December of)')}</th>${SPANS.map(id => `<th scope="col">${esc(spanText(doc, id, h))}</th>`).join('')}</tr></thead><tbody>`
    + row(L('จำนวนกรณี (จังหวัด × รอบ)', 'Cases (provinces × starts)'), c => num(c.r.n))
    + row(L('วิธีนี้: ครึ่งหนึ่งคลาดไม่เกิน', 'This method: half miss by no more than'), c => missText(c.g.mdape), true)
    + row(L('วิธีนี้: 8 ใน 10 คลาดไม่เกิน', 'This method: 8 in 10 miss by no more than'), c => missText(c.g.p80))
    + row(L('ลากเส้นตรง: ครึ่งหนึ่งคลาดไม่เกิน', 'Straight line: half miss by no more than'), c => missText(c.g.line))
    + row(L('ถือว่าเท่าเดิม: ครึ่งหนึ่งคลาดไม่เกิน', 'Held as it is: half miss by no more than'), c => missText(c.g.hold))
    + row(L('ค่าจริงอยู่ในช่วงที่หน้านี้แสดง (ตั้งไว้ที่ 80%)', 'Actual inside the range this page shows (meant to be 80%)'), c => `${fixed(c.g.within * 100, 0, LANG_ID)}%`)
    + '</tbody></table></div>';
}
function horizonTable(doc, group) {
  const hs = Array.from({length: doc.design.horizon}, (_, i) => i + 1);
  return `<div class="table-scroll"><table class="trend-table bt-table bt-pairs"><caption>${L('วิธีนี้: ครึ่งหนึ่งคลาดไม่เกิน · 8 ใน 10 คลาดไม่เกิน', 'This method: half miss by no more than · 8 in 10 miss by no more than')}</caption><thead><tr><th scope="col">${L('รอบที่เริ่ม (ธ.ค. ของปี)', 'Starts (December of)')}</th>${SPANS.map(id => `<th scope="col">${esc(`${yearWord(doc.summary[id].starts[0])}–${yearWord(doc.summary[id].starts[1])}`)}</th>`).join('')}</tr></thead><tbody>`
    + `${hs.map(h => `<tr><th scope="row">${L(`ล่วงหน้า ${h} ปี`, `${h} ${h === 1 ? 'year' : 'years'} ahead`)}</th>${SPANS.map(id => { const g = doc.summary[id][`h${h}`][group]; return `<td><span>${missText(g.mdape)}</span> · <span>${missText(g.p80)}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function roundsTable(v, name) {
  const rows = v.starts.filter(s => s.five).map(s => `<tr><th scope="row">${december(s.start)}${s.marked ? ' †' : ''}</th><td>${people(s.five.value)}</td><td>${people(s.five.actual)}</td><td>${missText(s.five.error, {signed: true})}</td></tr>`);
  return `<div class="table-scroll"><table class="trend-table bt-table"><caption>${esc(name)} · ${L('คาดล่วงหน้า 5 ปีจากปีที่เริ่ม', 'five years ahead of each start')}</caption><thead><tr>${[L('เริ่ม', 'Start'), L('ที่คาดไว้ (คน)', 'Projected (people)'), L('ทะเบียน (คน)', 'Register (people)'), L('คลาด', 'Miss')].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

/**
 * The view. `name`: the tested area as the page names it · `own`: the open area is the tested one · `open`: the open area's name (HTML) ·
 * `who`: the group in words · `level`: what the open area's own level was tested on ({noun, n, mdape, p90}) when it is not `own`.
 */
export function historyView({doc, id, own, group, picked, name, open, who, level, provinceName, folds = {}}) {
  const v = vintagesOf(doc, id, group), rec = recordOf(v), on = startOn(v, picked), round = v.starts.find(s => s.start === on);
  if (!rec) return `<p class="hint">${L('ยังไม่มีรอบที่ครบ 5 ปีของพื้นที่นี้', 'No start of this area has its five years yet')}</p>`;
  const merged = doc.design.merged.parts.includes(id), early = doc.summary.early[`h${v.horizon}`][group], late = doc.summary.late[`h${v.horizon}`][group];
  const cells = doc.marks.cells.map(c => `${provinceName(c.province)} ${december(c.year)}`).join(' · ');
  const five = v.starts.filter(s => s.five), at = five.findIndex(s => s.start === on);
  const lead = L(`ถ้าใช้วิธีนี้คาดจำนวน${who}ของ${name}ล่วงหน้า 5 ปี โดยเริ่มทุกเดือนธันวาคมตั้งแต่ ${yearWord(rec.first)} ถึง ${yearWord(rec.last)} รวม ${rec.rounds} รอบ จะมี ${rec.within} รอบที่คลาดจากค่าจริงไม่เกิน 1% · ครึ่งหนึ่งของทั้งหมดคลาดไม่เกิน ${missText(rec.median)} · รอบที่พลาดมากที่สุดคลาด ${missText(rec.worst.five.error)} (เริ่ม ${december(rec.worst.start)}${rec.worst.marked ? ' †' : ''})`,
    `Had this method projected ${who} in ${name} five years ahead every December from ${rec.first} to ${rec.last}, ${rec.rounds} starts in all, ${rec.within} would have missed the actual figure by no more than 1% · half of them by no more than ${missText(rec.median)} · the widest by ${missText(rec.worst.five.error)} (start ${december(rec.worst.start)}${rec.worst.marked ? ' †' : ''})`);
  const notOwn = own ? '' : `<p class="bt-note">${L(`การทดสอบย้อนหลังระยะยาวละเอียดถึงระดับจังหวัด ด้านล่างจึงเป็นผลของ${esc(name)}โดยรวม ไม่ใช่ของ${open}เอง · ${level.noun}ทดสอบแล้ว 1 รอบ (${december(2020)} → ${december(2025)}) กับ ${level.peers}: ครึ่งหนึ่งคลาดไม่เกิน ${missText(level.mdape)} · 9 ใน 10 ไม่เกิน ${missText(level.p90)} (ดูแท็บวิธีคาดการณ์)`,
    `The long test reaches the provinces, so what follows is ${esc(name)}, where ${open} lies · ${level.noun} were tested on one start (${december(2020)} → ${december(2025)}) with ${level.peers}: half missed by no more than ${missText(level.mdape)}, 9 in 10 by no more than ${missText(level.p90)} (see Method)`)}</p>`;
  const stepper = `<div class="bt-stepper" role="group" aria-label="${L('รอบที่ดู', 'Start on view')}"><button type="button" data-action="start" data-id="${at > 0 ? five[at - 1].start : ''}"${at > 0 ? '' : ' disabled'} aria-label="${L('รอบก่อนหน้า', 'Earlier start')}">‹</button>`
    + `<span class="bt-round"><b>${L('เริ่ม', 'Start')} ${december(round.start)}${round.marked ? ' †' : ''}</b> ${L(`คาด ${december(round.five.year)} ไว้ ${people(round.five.value)} คน · ทะเบียนนับได้ ${people(round.five.actual)} คน · คลาด ${missText(round.five.error, {signed: true})}`, `projected ${people(round.five.value)} for ${december(round.five.year)} · the register held ${people(round.five.actual)} · miss ${missText(round.five.error, {signed: true})}`)}</span>`
    + `<button type="button" data-action="start" data-id="${at < five.length - 1 ? five[at + 1].start : ''}"${at < five.length - 1 ? '' : ' disabled'} aria-label="${L('รอบถัดไป', 'Later start')}">›</button></div>`;
  const notes = [
    L(`† รอบที่เริ่ม ${doc.marks.starts.map(m => yearWord(yearOf(m))).join(', ')}: จำนวนเด็กแรกเกิดของบางจังหวัดในไฟล์ของกรมการปกครองไม่ครบในปีฐาน (${cells}) ความคลาดของรอบเหล่านี้จึงมาจากไฟล์ด้วย ไม่ใช่จากวิธีอย่างเดียว · แสดงไว้ครบทุกรอบ ไม่ได้ตัดออก`,
      `† starts ${doc.marks.starts.map(yearOf).join(', ')}: the files of the Department of Provincial Administration lack the newborn of some provinces in a base year (${cells}), so those starts carry the files' fault as well. They are all shown, none is left out`),
    L(`รอบที่เริ่มก่อน ธ.ค. 2553 คลาดมากกว่ารอบหลัง: ครึ่งหนึ่งของจังหวัดคลาดไม่เกิน ${missText(early.mdape)} เทียบกับ ${missText(late.mdape)}`, `Starts before Dec 2010 missed by more than the later ones: half of the provinces by no more than ${missText(early.mdape)}, against ${missText(late.mdape)}`),
    merged ? L('หนองคายและบึงกาฬเป็นจังหวัดเดียวกันถึงปี 2554 รอบที่เริ่มก่อน ธ.ค. 2557 จึงทดสอบสองจังหวัดรวมกัน และไม่อยู่ในภาพของจังหวัดนี้', 'Nong Khai and Bueng Kan were one province until 2011, so starts before Dec 2014 were tested on the two together and are not in this province\'s pictures') : '',
    L('การทดสอบบอกว่าที่ผ่านมาวิธีนี้คลาดเท่าไร ไม่ได้รับรองว่าอนาคตจะคลาดเท่าเดิม', 'The test says how far the method missed before; it does not promise the same ahead')].filter(Boolean);
  const source = L(`ที่มา ${doc.source.name} พ.ศ. 2540–2568 · ${doc.source.site} · อ่าน ${dateText(doc.source.retrieved)} · นับคนที่มีอายุในทะเบียน เหมือนตัวเลขอื่นบนหน้า · ขอบเขต ประเทศและ 77 จังหวัดตามไฟล์ของทะเบียน · วิธีและค่าตั้งเดียวกับที่ใช้คาดการณ์บนหน้านี้ แต่ละรอบใช้ข้อมูลถึงปีที่เริ่มเท่านั้น`,
    `Source: ${doc.source.nameEn}, 1997–2025 · ${doc.source.site} · read ${dateText(doc.source.retrieved)} · people with an age in the register, as everywhere on this page · the country and the 77 provinces of the register's files · the method and settings this page projects with; each start uses the Decembers up to it only`);
  const fold = (key, title, body) => `<details class="trend-table-fold bt-fold"${folds[key] ? ' open' : ''} data-fold="${key}"><summary>${title}</summary>${body}</details>`;
  return `${notOwn}<div class="bt-view"><section class="bt-block" aria-label="${L('ที่คาดไว้กับที่เกิดจริง', 'Projected and actual')}"><div class="gen-head"><h3>${esc(L(`${who}ของ${name}: ที่คาดไว้ กับที่เกิดจริง`, `${who.charAt(0).toUpperCase()}${who.slice(1)} in ${name}: projected and actual`))}</h3></div>
<p class="bt-lead">${esc(lead)}</p>
${vintageChart(v, {picked: on, label: L(`${who}ของ${name}ทุกเดือนธันวาคม 2540–2568 ตามทะเบียน และค่าที่วิธีนี้คาดไว้จากแต่ละปีที่เริ่ม`, `${who} in ${name} every December 1997–2025 in the register, and what the method gave from each start`)})}
${stepper}</section>
<section class="bt-block" aria-label="${L('แต่ละรอบคลาดเท่าไร', 'The miss of each start')}"><div class="gen-head"><h3>${L('คาดล่วงหน้า 5 ปี แต่ละรอบคลาดเท่าไร', 'Five years ahead: the miss of each start')}</h3><p class="hint">${L('เหนือเส้นศูนย์ = คาดสูงกว่าค่าจริง', 'Above zero: projected higher than the actual figure')}</p></div>
${missChart(doc, v, {group, picked: on, name, label: L(`ความคลาดเมื่อคาดล่วงหน้า 5 ปีของ${name}ในแต่ละรอบ เทียบกับทุกจังหวัด`, `The miss five years ahead of ${name} at each start, beside all provinces`)})}</section></div>
<section class="bt-block" aria-label="${L('ทุกจังหวัดรวมกัน', 'All provinces together')}"><div class="gen-head"><h3>${esc(L(`ทุกจังหวัดรวมกัน: ${who} เมื่อคาดล่วงหน้า 5 ปี`, `All provinces together: ${who}, five years ahead`))}</h3></div>
${pooledTable(doc, group)}
<ul class="bt-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>
${fold('bt-horizon', L('ดูความคลาดเมื่อคาดล่วงหน้า 1–5 ปี', 'The miss one to five years ahead'), horizonTable(doc, group))}
${fold('bt-rounds', esc(L(`ดูทุกรอบของ${name}เป็นตาราง`, `Every start of ${name} as a table`)), roundsTable(v, `${name} · ${who}`))}
<p class="hint bt-source">${esc(source)}</p>`;
}
function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(EN ? 'en-GB' : 'th-TH', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(new Date(Date.UTC(y, m - 1, d)));
}
