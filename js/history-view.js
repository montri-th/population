/**
 * CityMETER · Population — “แม่นแค่ไหน”: what the published method would have said, had it been used every December since 2000,
 * beside what the register then held (HTML strings; data/register/history.json, scripts/build-history.py).
 *
 *   the answer     how many of the tries came within how much, in one line
 *   vintageChart   the register every December from 1997, and the projected Decembers of each try leaving it
 *   missChart      five years ahead, try by try: this area's miss over the spread of the provinces, and the range the page gives;
 *                  press a try to read it
 *   compareBlock   the provinces together: this method beside a straight line and beside no change at all
 *
 * The words are everyday ones: a past projection is a try (ทาย), its miss is พลาด, and the median is what usually happens. The test
 * exists for the country and the provinces; a district or a subdistrict shows its province's and says what its own level was
 * tested on. Every try is shown; one whose base years hold a known fault of the files is marked, never left out, and the years
 * the straight line did better are shown as they are. The register is a solid line, what the method gave is dashed and named in
 * words. Figures of a past try are printed in full: they are a record, not a projection.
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
/** A miss as a rough figure to compare by: one decimal, none from ten percent up. */
const roughText = e => `${fixed(Math.abs(e) * 100, Math.abs(e) >= 0.0995 ? 0 : 1, LANG_ID)}%`;
/** A miss in words: how much, and on which side. */
const offText = e => (missText(e) === missText(0) ? L('ตรงพอดี', 'spot on') : L(`พลาด ${missText(e)} (${e > 0 ? 'สูงไป' : 'ต่ำไป'})`, `off by ${missText(e)} (${e > 0 ? 'too high' : 'too low'})`));
/** The sizes the answer is given in: the smallest that at least two tries in three stayed within. */
const LIMITS = Object.freeze([0.01, 0.02, 0.03, 0.05, 0.1, 0.2, 0.5]);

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

/** The five-year record of an area in a few figures: the tries, how many stayed within which size, the median miss, the worst try. */
export function recordOf(v) {
  const five = v.starts.filter(s => s.five), abs = five.map(s => Math.abs(s.five.error)).sort((a, b) => a - b);
  if (!five.length) return null;
  const worst = five.reduce((w, s) => (Math.abs(s.five.error) > Math.abs(w.five.error) ? s : w));
  const median = abs.length % 2 ? abs[(abs.length - 1) / 2] : (abs[abs.length / 2 - 1] + abs[abs.length / 2]) / 2;
  const limit = LIMITS.find(l => abs.filter(e => e <= l).length * 3 >= five.length * 2) ?? LIMITS.at(-1);
  return {rounds: five.length, limit, within: abs.filter(e => e <= limit).length, median, worst, first: five[0].start, last: five.at(-1).start, marked: five.filter(s => s.marked).length};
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
    const lines = [v.actual[i] === null ? `${december(year)} · ${L('ยังไม่มีจังหวัดนี้', 'the province did not exist yet')}` : `${december(year)} · ${L('จริง', 'actual')} ${people(v.actual[i])}`];
    for (const s of v.starts) { const r = s.runs.find(run => run.year === year); if (r) lines.push(`${L(`ทายเมื่อ ${december(s.start)}`, `Made in ${december(s.start)}`)}${s.marked ? ' †' : ''}: ${people(r.value)} (${missText(r.error, {signed: true})})`); }
    return {a: x(i) - slot / 2, b: x(i) + slot / 2, tip: lines};
  });
  const step = Math.round((n - 1) / 4);
  return `<figure class="trend-figure bt-figure"><div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${marks}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `${ticks([0, 1, 2, 3, 4].map(k => v.years[Math.min(n - 1, k * step)]))}</div>`
    + `<ul class="trend-legend"><li>${key('bt-actual')}${L('ตัวเลขจริง', 'Actual')}</li><li>${key('bt-run is-picked')}${L('ที่ทายไว้ในแต่ละครั้ง', 'What each try said')}</li>${v.starts.some(s => s.marked) ? `<li>${key('bt-run is-marked')}${L('ทายจากข้อมูลที่ไม่ครบ †', 'Made from incomplete data †')}</li>` : ''}</ul></figure>`;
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
    `${L('ทายเมื่อ', 'Made in')} ${december(s.start)}${s.marked ? ' †' : ''} · ${L('ทายถึง', 'for')} ${december(s.five.year)}`,
    `${name}: ${L('ทายไว้', 'said')} ${people(s.five.value)} · ${L('จริง', 'actual')} ${people(s.five.actual)} · ${offText(s.five.error)}`,
    `${L('จังหวัดส่วนใหญ่', 'Most provinces')}: ${missText(spread[i].p10, {signed: true})} ${L('ถึง', 'to')} ${missText(spread[i].p90, {signed: true})}`,
    ...(s.marked ? [L('† ข้อมูลตั้งต้นขาดเด็กแรกเกิดของบางจังหวัด', '† the data it started from lack the newborn of some provinces')] : [])]}));
  let k = 0;
  const hits = hitsSvg(cells).replace(/<rect class="trend-hit"/g, tag => `${tag} data-action="start" data-id="${five[k++].start}"`);
  const at = k => five[Math.min(n - 1, Math.round(k * (n - 1) / 4))].start;
  return `<figure class="trend-figure bt-figure"><div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${marks}${hits}</svg>${TIP_HTML}`
    + `${ticks(n > 4 ? [0, 1, 2, 3, 4].map(at) : five.map(s => s.start))}</div>`
    + `<ul class="trend-legend"><li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><circle class="bt-miss" cx="14" cy="6" r="4"/></svg>${esc(name)}</li>`
    + `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><rect class="bt-spread" x="6" y="1" width="16" height="10"/><line class="bt-median" x1="6" x2="22" y1="6" y2="6"/></svg>${L('จังหวัดส่วนใหญ่ (8 ใน 10)', 'Most provinces (8 in 10)')}</li>`
    + `<li>${key('bt-band')}${L(`ช่วงที่หน้านี้บอกไว้ (±${missText(q)})`, `The range this page gives (±${missText(q)})`)}</li>`
    + `${five.some(s => s.marked) ? `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><rect class="bt-spread is-marked" x="4" y="1" width="12" height="10"/><circle class="bt-miss is-marked" cx="22" cy="6" r="3.5"/></svg>${L('ทายจากข้อมูลที่ไม่ครบ †', 'Made from incomplete data †')}</li>` : ''}</ul></figure>`;
}

/** From which year the later half of the tries starts: “ตั้งแต่ปี 2553”, “ก่อนปี 2553”. */
const turn = doc => yearWord(yearOf(doc.design.spans.late[0]));
/** This method against the straight line, in words. */
function verdict(g) {
  const times = g.line / g.mdape;
  if (times >= 1.1) return L(`แม่นกว่าลากเส้นตรง ${fixed(times, 1, LANG_ID)} เท่า`, `${fixed(times, 1, LANG_ID)} times closer than a straight line`);
  return times > 0.9 ? L('แม่นพอ ๆ กับลากเส้นตรง', 'about as close as a straight line') : L('ลากเส้นตรงแม่นกว่า', 'a straight line was closer');
}
/** The provinces together, five years ahead: what usually goes wrong by with this method, a straight line and no change at all. */
function compareBlock(doc, group) {
  const h = `h${doc.design.horizon}`, halves = [['late', L(`ทายตั้งแต่ปี ${turn(doc)}`, `Made since ${turn(doc)}`)], ['early', L(`ทายก่อนปี ${turn(doc)}`, `Made before ${turn(doc)}`)]].map(([id, name]) => ({name, g: doc.summary[id][h][group]}));
  const top = Math.max(...halves.flatMap(x => [x.g.mdape, x.g.line, x.g.hold]));
  const row = (name, v, own = false) => `<li${own ? ' class="is-own"' : ''}><span class="bt-name">${name}</span><span class="bt-track" aria-hidden="true"><i style="width:${Math.max(1.5, v / top * 100).toFixed(1)}%"></i></span><b class="data-number">${roughText(v)}</b></li>`;
  return `<section class="bt-block bt-compare" aria-label="${L('เทียบกับลากเส้นตรง', 'Beside a straight line')}"><div class="gen-head"><h3>${L('แม่นกว่าลากเส้นตรงไหม', 'Is it closer than a straight line?')}</h3><p class="hint">${L('ทุกจังหวัด ทายล่วงหน้า 5 ปี ปกติพลาดเท่าไร · แท่งสั้น = แม่น', 'All provinces, five years ahead, usually off by · short bar = close')}</p></div>
<div class="bt-halves">${halves.map(x => `<div><h4>${x.name} <span>${verdict(x.g)}</span></h4><ul class="bt-bars">${row(L('วิธีนี้', 'This method'), x.g.mdape, true)}${row(L('ลากเส้นตรง', 'Straight line'), x.g.line)}${row(L('คิดว่าเท่าเดิม', 'No change'), x.g.hold)}</ul></div>`).join('')}</div></section>`;
}
function horizonTable(doc, group) {
  const hs = Array.from({length: doc.design.horizon}, (_, i) => i + 1), spans = ['late', 'early'];
  return `<div class="table-scroll"><table class="trend-table bt-table bt-pairs"><caption>${L('ทุกจังหวัด: ปกติพลาดราว · 8 ใน 10 ครั้งพลาดไม่เกิน', 'All provinces: usually off by · 8 in 10 off by no more than')}</caption><thead><tr><th scope="col">${L('ทายล่วงหน้า', 'Years ahead')}</th><th scope="col">${L(`ตั้งแต่ปี ${turn(doc)}`, `Since ${turn(doc)}`)}</th><th scope="col">${L(`ก่อนปี ${turn(doc)}`, `Before ${turn(doc)}`)}</th></tr></thead><tbody>`
    + `${hs.map(h => `<tr><th scope="row">${L(`${h} ปี`, `${h}`)}</th>${spans.map(id => { const g = doc.summary[id][`h${h}`][group]; return `<td><span>${missText(g.mdape)}</span> · <span>${missText(g.p80)}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function roundsTable(v, name) {
  const rows = v.starts.filter(s => s.five).map(s => `<tr><th scope="row">${december(s.start)}${s.marked ? ' †' : ''}</th><td>${people(s.five.value)}</td><td>${people(s.five.actual)}</td><td>${missText(s.five.error, {signed: true})}</td></tr>`);
  return `<div class="table-scroll"><table class="trend-table bt-table"><caption>${esc(name)} · ${L('ทายล่วงหน้า 5 ปี', 'five years ahead')}</caption><thead><tr>${[L('ทายเมื่อ', 'Made in'), L('ทายไว้ (คน)', 'Said (people)'), L('จริง (คน)', 'Actual (people)'), L('พลาด', 'Off by')].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

/**
 * The view. `name`: the tested area as the page names it · `own`: the open area is the tested one · `open`: the open area's name (HTML) ·
 * `who`: the group in words · `level`: what the open area's own level was tried on ({noun, starts, since, p90}) when it is not `own`.
 */
export function historyView({doc, id, own, group, picked, name, open, who, level, provinceName, folds = {}}) {
  const v = vintagesOf(doc, id, group), rec = recordOf(v), on = startOn(v, picked), round = v.starts.find(s => s.start === on);
  if (!rec) return `<p class="hint">${L('พื้นที่นี้ยังไม่มีครั้งที่ครบ 5 ปี', 'No try here has its five years yet')}</p>`;
  const merged = doc.design.merged.parts.includes(id), early = doc.summary.early[`h${v.horizon}`][group], late = doc.summary.late[`h${v.horizon}`][group];
  const cells = doc.marks.cells.map(c => `${provinceName(c.province)} ${december(c.year)}`).join(' · '), of100 = g => fixed(g.within * 100, 0, LANG_ID);
  const five = v.starts.filter(s => s.five), at = five.findIndex(s => s.start === on), worst = rec.worst;
  const count = rec.within === rec.rounds ? L(`ทั้ง ${rec.rounds} ครั้ง`, `All ${rec.rounds} tries`) : L(`${rec.within} ใน ${rec.rounds} ครั้ง`, `${rec.within} of ${rec.rounds} tries`), limit = `${Math.round(rec.limit * 100)}%`;
  const answer = `<p class="bt-answer"><strong>${count}</strong> <span>${L(`ทายพลาดไม่เกิน ${limit}`, `were off by ${limit} or less`)}</span></p>`;
  const lead = L(`ลองทายจำนวน${who}ของ${name}ล่วงหน้า 5 ปี ปีละครั้งตั้งแต่ปี ${yearWord(rec.first)} · ครั้งที่พลาดมากที่สุดคือ ${missText(worst.five.error)} (ทายเมื่อ ${december(worst.start)}${worst.marked ? ' †' : ''})`,
    `${who.charAt(0).toUpperCase()}${who.slice(1)} in ${name}, five years ahead, one try a year since ${rec.first} · the worst was off by ${missText(worst.five.error)} (made in ${december(worst.start)}${worst.marked ? ' †' : ''})`);
  const notOwn = own ? '' : `<p class="bt-note">${L(`ภาพนี้เป็นผลของ${esc(name)}${id === 'BKK' ? 'ทั้งหมด' : 'ทั้งจังหวัด'} เพราะลองทายย้อนไปถึงปี 2543 ไว้แค่ระดับจังหวัด · ${level.noun}ลองทายตั้งแต่ปี ${yearWord(level.since)} แล้ว ${level.starts} ครั้ง 9 ใน 10 ครั้งพลาดไม่เกิน ${missText(level.p90)}`,
    `This is ${esc(name)} as a whole, not ${open}: tries going back to 2000 were made for provinces only · ${level.noun} were tried ${level.starts} times since ${level.since}, and 9 times in 10 they were off by ${missText(level.p90)} or less`)}</p>`;
  const stepper = `<div class="bt-stepper" role="group" aria-label="${L('ครั้งที่ดู', 'Try on view')}"><button type="button" data-action="start" data-id="${at > 0 ? five[at - 1].start : ''}"${at > 0 ? '' : ' disabled'} aria-label="${L('ครั้งก่อนหน้า', 'Earlier try')}">‹</button>`
    + `<span class="bt-round"><b>${L('ทายเมื่อ', 'Made in')} ${december(round.start)}${round.marked ? ' †' : ''}</b> ${L(`${december(round.five.year)} จะมี ${people(round.five.value)} คน · จริง ${people(round.five.actual)} คน · ${offText(round.five.error)}`, `${people(round.five.value)} for ${december(round.five.year)} · actual ${people(round.five.actual)} · ${offText(round.five.error)}`)}</span>`
    + `<button type="button" data-action="start" data-id="${at < five.length - 1 ? five[at + 1].start : ''}"${at < five.length - 1 ? '' : ' disabled'} aria-label="${L('ครั้งถัดไป', 'Later try')}">›</button></div>`;
  const notes = [
    L(`ทุกจังหวัดรวมกัน ช่วงที่หน้านี้บอกไว้ถูก ${of100(late)} ใน 100 ครั้งเมื่อทายตั้งแต่ปี ${turn(doc)} (ตั้งใจให้ได้ 80) และ ${of100(early)} ใน 100 ครั้งเมื่อทายก่อนนั้น`, `Over all provinces the range this page gives held the actual figure ${of100(late)} times in 100 for tries since ${turn(doc)} (the aim is 80), and ${of100(early)} times in 100 for tries before that`),
    L(`† ไฟล์ของกรมการปกครองขาดเด็กแรกเกิดของบางจังหวัดในบางปี (${cells}) ครั้งที่ทายจากข้อมูลช่วงนั้นจึงพลาดได้มากกว่าปกติ`, `† The files of the Department of Provincial Administration lack the newborn of some provinces in some years (${cells}), so tries made from those years can miss by more than usual`),
    merged ? L('หนองคายกับบึงกาฬแยกจังหวัดกันเมื่อปี 2554 จึงมีผลของแต่ละจังหวัดตั้งแต่ครั้งที่ทายเมื่อ ธ.ค. 2557', 'Nong Khai and Bueng Kan became two provinces in 2011, so each has its own tries from Dec 2014') : '',
    L('ที่ผ่านมาพลาดเท่านี้ ไม่ได้รับรองว่าครั้งหน้าจะเท่าเดิม', 'This is how far it missed before, not a promise for the next time')].filter(Boolean);
  const dataset = L(doc.source.name, doc.source.nameEn).replace(/ \([^)]*\)$/, '');
  const source = L(`ที่มา ${dataset} ธ.ค. 2540–2568 · ${doc.source.site} · อ่าน ${dateText(doc.source.retrieved)} · นับคนที่มีอายุในทะเบียน · ขอบเขต ประเทศและ 77 จังหวัด · แต่ละครั้งใช้เฉพาะข้อมูลถึงปีที่ทาย`,
    `Source: ${dataset}, Dec 1997–2025 · ${doc.source.site} · read ${dateText(doc.source.retrieved)} · people with an age in the register · the country and 77 provinces · each try uses only the data up to its own year`);
  const fold = (key, title, body) => `<details class="trend-table-fold bt-fold"${folds[key] ? ' open' : ''} data-fold="${key}"><summary>${title}</summary>${body}</details>`;
  return `${notOwn}<div class="bt-view"><section class="bt-block" aria-label="${L('ที่ทายไว้กับตัวเลขจริง', 'What was said and what happened')}">${answer}
<p class="bt-lead">${esc(lead)}</p>
${vintageChart(v, {picked: on, label: L(`${who}ของ${name}ทุกเดือนธันวาคม 2540–2568 ตัวเลขจริงกับที่ทายไว้ในแต่ละครั้ง`, `${who} in ${name} every December 1997–2025: the actual figures and what each try said`)})}</section>
<section class="bt-block" aria-label="${L('แต่ละครั้งพลาดเท่าไร', 'How far off was each try')}"><div class="gen-head"><h3>${L('แต่ละครั้งพลาดเท่าไร', 'How far off was each try')}</h3><p class="hint">${L('เหนือเส้น 0 = ทายสูงไป · กดแท่งเพื่อดูครั้งนั้น', 'Above 0 = too high · press a bar to read that try')}</p></div>
${missChart(doc, v, {group, picked: on, name, label: L(`ทายล่วงหน้า 5 ปีของ${name} แต่ละครั้งพลาดเท่าไร เทียบกับจังหวัดส่วนใหญ่`, `How far each try for ${name} was off five years ahead, beside most provinces`)})}
${stepper}</section></div>
${compareBlock(doc, group)}
<ul class="bt-notes">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
${fold('bt-horizon', L('ทายล่วงหน้า 1–5 ปี พลาดเท่าไร', 'Off by how much, one to five years ahead'), horizonTable(doc, group))}
${fold('bt-rounds', esc(L(`ดูทุกครั้งของ${name}เป็นตาราง`, `Every try for ${name} as a table`)), roundsTable(v, `${name} · ${who}`))}
<p class="hint bt-source">${esc(source)}</p>`;
}
function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(EN ? 'en-GB' : 'th-TH', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}).format(new Date(Date.UTC(y, m - 1, d)));
}
