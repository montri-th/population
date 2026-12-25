/**
 * CityMETER · Population — people by year of birth: the pictures of the tray's “รายรุ่น ปีต่อปี” and “วิธีคาดการณ์” (HTML strings).
 *
 *   ageProfile        everyone by single age in one December, coloured by generation: each year the picture moves one age to
 *                     the right, which is the whole idea of the projection
 *   generationLines   each generation every December, measured and projected
 *   generationCards   the legend and the figures of the year on view: a card a generation, a press picks it out in both pictures
 *   method            the calculation in three steps with the figures of the open area: a birth year grows one year older, the
 *                     newborn join, five years are repeated and made to add up — then how far the method missed before
 *
 * Marks: measured is solid, projected is striped or dashed and always named «ประมาณการ» / “Projection” in words; nothing is
 * drawn after the last tested year. A generation whose test misses its limit at this level has no projected figure. Colours are
 * landometer-series-10-v8 by generation, oldest slate to youngest coral, each with its LDS shape. Projected people are printed
 * to three significant figures, measured ones in full.
 */
import {axisY, FRAME, gridSvg, hitsSvg, numberText, plotAttrs, TIP_HTML, yAxisHtml} from './shell/trend.js';
import {agesBorn, birthYear, isModelled, SPAN, YEARS, yearlySteps} from './years.js';
import {aboutText, fixed, percentText, round3} from './projection-view.js';
import {EN, esc, kindOf, L} from './areas.js';

const LANG_ID = EN ? 'en' : 'th';
const {W, H, PAD} = FRAME;
const AGES = 101;
export const num = v => numberText(v, LANG_ID);
/** December of a year in the page's calendar: “ธ.ค. 2573” · “Dec 2030”. */
export const december = year => (EN ? `Dec ${year}` : `ธ.ค. ${year + 543}`);
/** The same under a chart; a narrow chart drops the month, which its title names (styles.css .x-month). */
export const monthTick = year => { const [month, number] = december(year).split(' '); return `<span><span class="x-month">${month} </span>${number}</span>`; };
export const yearWord = year => (EN ? String(year) : String(year + 543));
export const stateWord = year => (isModelled(year) ? L('ประมาณการ', 'Projection') : L('วัดจริง', 'measured'));
/** People in full where they are measured, about (three figures) where they are projected. */
export const people = (v, year) => (v === null || v === undefined ? L('ไม่มีข้อมูล', 'no data') : isModelled(year) ? num(round3(v)) : num(Math.round(v)));
const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v))}`;
const change = (v, projected) => signed(projected ? round3(v) : Math.round(v));

/** Generations in the order of the data (oldest first): name, birth years, LDS series and its shape. */
export const GENERATIONS = Object.freeze({
  silent: {th: 'Silent และก่อนหน้า', en: 'Silent and older', short: 'Silent+', series: 9, shape: 'dash'},
  boomer: {th: 'Baby Boomer', en: 'Baby Boomer', short: 'Boomer', series: 8, shape: 'ring'},
  x: {th: 'Gen X', en: 'Gen X', short: 'Gen X', series: 7, shape: 'hexagon'},
  y: {th: 'Gen Y', en: 'Gen Y', short: 'Gen Y', series: 4, shape: 'diamond'},
  z: {th: 'Gen Z', en: 'Gen Z', short: 'Gen Z', series: 3, shape: 'triangle'},
  alpha: {th: 'Gen Alpha', en: 'Gen Alpha', short: 'Alpha', series: 2, shape: 'square'},
  beta: {th: 'Gen Beta', en: 'Gen Beta', short: 'Beta', series: 1, shape: 'circle'},
});
export const generationName = id => L(GENERATIONS[id].th, GENERATIONS[id].en);
export function bornText([from, to]) {
  if (from === null) return L(`เกิดถึง ${to + 543}`, `born to ${to}`);
  if (to === null) return L(`เกิดตั้งแต่ ${from + 543}`, `born from ${from}`);
  return L(`เกิด ${from + 543}–${to + 543}`, `born ${from}–${to}`);
}
export function ageText(born, year) {
  const span = agesBorn(born, year);
  if (!span) return L('ยังไม่เกิด', 'not born yet');
  const [lo, hi] = span;
  return hi === AGES - 1 ? L(`${lo} ปีขึ้นไป`, `${lo} and over`) : lo === hi ? L(`${lo} ปี`, `age ${lo}`) : L(`${lo}–${hi} ปี`, `ages ${lo}–${hi}`);
}
const SHAPES = {
  circle: '<circle cx="6" cy="6" r="4.5"/>', square: '<rect x="1.8" y="1.8" width="8.4" height="8.4"/>', triangle: '<path d="M6 1.2 11 10.4H1Z"/>', diamond: '<path d="M6 .8 11.2 6 6 11.2.8 6Z"/>',
  hexagon: '<path d="M3.4 1.5h5.2L11.2 6 8.6 10.5H3.4L.8 6Z"/>', ring: '<path fill-rule="evenodd" d="M6 .9a5.1 5.1 0 1 0 0 10.2A5.1 5.1 0 0 0 6 .9Zm0 3.1a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/>', dash: '<rect x=".6" y="3.6" width="10.8" height="4.8" rx="1"/>',
};
export const cue = id => `<svg class="gen-cue gen-s${GENERATIONS[id].series}" viewBox="0 0 12 12" aria-hidden="true" focusable="false">${SHAPES[GENERATIONS[id].shape]}</svg>`;
const f = n => n.toFixed(1);

// ---- everyone by single age ----
const STEP = (W - 2 * PAD) / AGES, ageX = a => PAD + a * STEP;
/** The stepped outline over ages [lo, hi] of a profile. */
const steps = (ages, y, lo, hi) => { let d = ''; for (let a = lo; a <= hi; a++) d += `${a === lo ? 'M' : 'L'}${f(ageX(a))} ${f(y(ages[a]))}H${f(ageX(a + 1))}`; return d; };

/**
 * `scale` holds the largest age of every December of this area, so the axis stands still while the years change. `picked`
 * keeps one generation in colour. `reference` is the profile of the last measured December, drawn as a line.
 */
export function ageProfile({ages, reference, year, born, picked = '', scale}) {
  const ahead = isModelled(year);
  if (!ages) return `<p class="chart-status">${L('ไม่มีข้อมูลรายอายุของเดือนนี้', 'There are no figures by single age for this December.')}</p>`;
  const axis = axisY([0, scale], {zero: true, integer: true}), {y} = axis, floor = y(0);
  let svg = `<defs>${Object.values(GENERATIONS).map(({series}) => `<pattern id="gen-stripe-${series}" class="gen-s${series}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="gen-stripe" width="2.9" height="5"/></pattern>`).join('')}</defs>`;
  if (ahead) svg += `<rect class="proj-zone" x="0" y="0" width="${W}" height="${H}"/>`;
  svg += gridSvg(axis, {skipZero: true});
  const heads = [];
  for (const [id, years] of Object.entries(born)) {
    const span = agesBorn(years, year);
    if (!span) continue;
    const [lo, hi] = span, top = steps(ages, y, lo, hi), {series, short} = GENERATIONS[id], quiet = picked && picked !== id ? ' is-quiet' : '';
    svg += `<g class="gen-s${series}${quiet}"><path class="gen-area${ahead ? ' is-ahead' : ''}"${ahead && !quiet ? ` style="fill:url(#gen-stripe-${series})"` : ''} d="${top}V${f(floor)}H${f(ageX(lo))}Z"/><path class="gen-top${ahead ? ' is-ahead' : ''}" d="${top}"/></g>`;
    const wide = hi - lo + 1;
    heads.push(`<span class="age-head${quiet}" style="left:${f(ageX(lo) / W * 100)}%;width:${f(wide * STEP / W * 100)}%">${wide >= 11 ? `<b>${esc(short)}</b>` : cue(id)}</span>`);
  }
  svg += `<line class="trend-axis" x1="0" x2="${W}" y1="${f(floor)}" y2="${f(floor)}"/>`;
  if (reference) svg += `<path class="age-reference" d="${steps(reference, y, 0, AGES - 1)}"/>`;
  const cells = Array.from({length: AGES}, (_, a) => {
    const at = year - a, id = Object.keys(born).find(g => (born[g][0] ?? -Infinity) <= at && at <= (born[g][1] ?? Infinity));
    const tip = [a === AGES - 1 ? L('อายุ 100 ปีขึ้นไป', 'Aged 100 and over') : L(`อายุ ${a} ปี · เกิดราวปี ${at + 543}`, `Aged ${a} · born about ${at}`), `${generationName(id)} · ${stateWord(year)}`,
      `${ahead ? L('ราว ', 'about ') : ''}${people(ages[a], year)} ${L('คน', 'people')}`];
    if (reference) tip.push(`${december(SPAN.base)} ${num(Math.round(reference[a]))} ${L('คน', 'people')}`);
    return {a: ageX(a), b: ageX(a + 1), tip};
  });
  const total = ages.reduce((s, v) => s + v, 0);
  const label = L(`คนแต่ละอายุ ${december(year)} ${stateWord(year)} รวม${ahead ? 'ราว ' : ' '}${people(total, year)} คน`, `People by single age, ${december(year)}, ${stateWord(year).toLowerCase()}: ${ahead ? 'about ' : ''}${people(total, year)} in all`);
  return `<figure class="trend-figure age-figure"><div class="age-heads" aria-hidden="true"><div>${heads.join('')}</div></div>`
    + `<div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}" focusable="false">${svg}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `<div class="trend-x age-x" aria-hidden="true">${Array.from({length: 11}, (_, i) => `<span style="left:${f(ageX(i * 10 + 0.5) / W * 100)}%">${i === 10 ? '100+' : i * 10}</span>`).join('')}</div></div></figure>`;
}

// ---- generations by December ----
const yearX = i => PAD + (i * (W - 2 * PAD)) / (YEARS.length - 1), BASE_I = SPAN.base - SPAN.first;
const slot = (W - 2 * PAD) / (YEARS.length - 1);
/** The frame of every chart by December: its axis, the projected ground, the rule where measuring stops and the year on view. */
function yearFrame({axis, marks, cells, label, year = null, caption = ''}) {
  let svg = `<rect class="proj-zone" x="${f(yearX(BASE_I))}" y="0" width="${f(W - yearX(BASE_I))}" height="${H}"/>${gridSvg(axis)}`;
  if (year !== null) svg += `<rect class="year-mark" x="${f(yearX(year - SPAN.first) - slot / 2)}" y="0" width="${f(slot)}" height="${H}"/>`;
  svg += `${marks}<line class="proj-base" x1="${f(yearX(BASE_I))}" x2="${f(yearX(BASE_I))}" y1="0" y2="${H}"/>`;
  const share = `${(yearX(BASE_I) / W * 100).toFixed(1)}%`;
  return `<figure class="trend-figure proj-figure">${caption ? `<figcaption>${caption}</figcaption>` : ''}<div class="proj-sides" style="--measured:${share}" aria-hidden="true"><span>${L('วัดจริง', 'Measured')}</span><span>${L('ประมาณการ', 'Projection')}</span></div>`
    + `<div ${plotAttrs(LANG_ID)}>${yAxisHtml(axis, LANG_ID)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${svg}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `<div class="proj-x" style="--measured:${share}" aria-hidden="true">${[SPAN.first, SPAN.base, SPAN.last].map(monthTick).join('')}</div></div></figure>`;
}
const cellAt = (i, tip) => ({a: yearX(i) - slot / 2, b: yearX(i) + slot / 2, tip});
/** A line that breaks at a December without data and before a seam (js/years.js: from then on the figures hold more places); the projected
 * part starts at the last measured point. The series' fill runs inside an edge
 * of its ink, so a pale series stays visible and two series with the same ink stay apart. */
function yearLine(values, y, {cls = 'gen-line', seams = []} = {}) {
  const cuts = new Set(seams.map(s => s.before - SPAN.first));
  const path = (from, to) => { let d = '', open = false; for (let i = from; i <= to; i++) { const v = values[i]; if (cuts.has(i)) open = false; if (v === null || v === undefined) { open = false; continue; } d += `${open ? 'L' : 'M'}${f(yearX(i))} ${f(y(v))}`; open = true; } return d; };
  const measured = path(0, BASE_I), ahead = path(BASE_I, YEARS.length - 1), draw = (d, more) => `<path class="${cls}-edge${more}" d="${d}"/><path class="${cls}${more}" d="${d}"/>`;
  return `${measured.includes('L') ? draw(measured, '') : ''}${ahead.includes('L') ? draw(ahead, ' is-ahead') : ''}`;
}
const shapeAt = (id, x, y, size = 9) => `<svg x="${f(x - size / 2)}" y="${f(y - size / 2)}" width="${size}" height="${size}" viewBox="0 0 12 12"><g class="gen-mark">${SHAPES[GENERATIONS[id].shape]}</g></svg>`;

/** {generation: [people by December, null where not measured or not shown]} */
export function generationSeries(years, at) {
  const rows = YEARS.map(year => years.byGeneration(at, year));
  return Object.fromEntries(years.generations.map((id, g) => [id, YEARS.map((year, i) => {
    if (!rows[i] || !agesBorn(years.born[id], year) || (isModelled(year) && !years.generationShown(at, id))) return null;
    return rows[i][g];
  })]));
}
export function generationLines({series, year, picked = '', range = () => null, seams = []}) {
  const known = Object.values(series).flat().filter(v => v !== null);
  if (!known.length) return '';
  const axis = axisY([0, ...known], {zero: true, integer: true}), {y} = axis;
  let marks = '';
  if (picked && series[picked]) {
    const band = YEARS.map((yr, i) => (isModelled(yr) && series[picked][i] !== null ? [i, ...range(picked, yr)] : null)).filter(Boolean), base = series[picked][BASE_I];
    if (band.length && base !== null) marks += `<polygon class="proj-band" points="${f(yearX(BASE_I))},${f(y(base))} ${band.map(([i, lo]) => `${f(yearX(i))},${f(y(lo))}`).join(' ')} ${[...band].reverse().map(([i, , hi]) => `${f(yearX(i))},${f(y(Math.min(hi, axis.hi)))}`).join(' ')}"/>`;
  }
  for (const [id, values] of Object.entries(series)) {
    const end = values.reduce((last, v, i) => (v === null ? last : i), -1);
    if (end < 0) continue;
    marks += `<g class="gen-s${GENERATIONS[id].series}${picked && picked !== id ? ' is-quiet' : ''}">${yearLine(values, y, {seams})}${[...new Set([values.findIndex(v => v !== null), Math.min(BASE_I, end), end])].map(i => shapeAt(id, yearX(i), y(values[i]))).join('')}</g>`;
  }
  const cells = YEARS.map((yr, i) => cellAt(i, [`${december(yr)} · ${stateWord(yr)}`, ...Object.entries(series).filter(([, v]) => v[i] !== null).map(([id, v]) => {
    const r = isModelled(yr) && id === picked ? range(id, yr) : null;
    return `${GENERATIONS[id].short} ${isModelled(yr) ? L('ราว ', 'about ') : ''}${people(v[i], yr)}${r ? ` (${aboutText(r, LANG_ID)})` : ''}`;
  })]));
  return yearFrame({axis, marks, cells, year, label: L('จำนวนคนแต่ละรุ่นทุกเดือนธันวาคม 2556–2573 วัดจริงถึง ธ.ค. 2568 จากนั้นเป็นประมาณการ', 'People in each generation every December from 2013 to 2030: measured to Dec 2025, projected after it')});
}

/** What a figure of the year on view is compared with: the last measured December, or five years before it when that is the year on view. */
export const comparedWith = year => (year === SPAN.base ? L('เทียบกับ ธ.ค. 2563', 'against Dec 2020') : year < SPAN.base ? L(`และส่วนที่เปลี่ยนถึง ${december(SPAN.base)}`, `and its change to ${december(SPAN.base)}`) : L(`เทียบกับ ${december(SPAN.base)}`, `against ${december(SPAN.base)}`));
/** The legend and the figures in one: a card a generation, its ages and people in the year on view and the change beside them.
 * `base`: the generations of the last measured December on the places the year on view has. */
export function generationCards({series, born, year, base, picked = '', shown = () => true}) {
  const i = year - SPAN.first, past = year < SPAN.base, ahead = isModelled(year);
  const cards = Object.entries(series).map(([id, values], g) => {
    const now = values[i], from = year === SPAN.base ? values[2020 - SPAN.first] : past ? now : values[BASE_I], to = past ? base[g] : now;
    const hidden = ahead && !shown(id), d = [from, to].some(v => v === null || v === undefined) ? null : to - from;
    const alive = agesBorn(born[id], year), figure = hidden ? L('ไม่แสดง', 'not shown') : !alive ? L('ยังไม่เกิด', 'not born yet') : now === null ? L('ไม่มีข้อมูล', 'no data') : people(now, year);
    const moved = hidden || d === null ? '' : `${change(d, ahead)}${from > 0 && Math.abs(d / from) < 10 ? ` (${percentText(d / from * 100, LANG_ID)})` : ''}`;
    return `<li><button type="button" class="gen-card" data-action="pick-generation" data-id="${id}" aria-pressed="${picked === id}"><span class="gen-name">${cue(id)}${id === 'silent' ? `<span aria-hidden="true">${esc(GENERATIONS[id].short)}</span><span class="sr-only">${esc(generationName(id))}</span>` : esc(generationName(id))}</span><span class="gen-when">${esc(bornText(born[id]))}</span><span class="gen-when">${alive ? esc(ageText(born[id], year)) : '&nbsp;'}</span>`
      + `<span class="gen-people${hidden || now === null ? ' is-word' : ' data-number'}">${esc(figure)}</span><span class="gen-moved data-number">${esc(moved) || '&nbsp;'}</span></button></li>`;
  });
  return `<ul class="gen-cards">${cards.join('')}</ul>`;
}

/** Every December as a table: the generations, then the whole. */
export function generationTable({series, total}) {
  const ids = Object.keys(series);
  const row = (yr, i) => `<tr data-state="${isModelled(yr) ? 'modelled' : 'measured'}"><th scope="row">${esc(december(yr))}${isModelled(yr) ? ` <small>${L('ประมาณการ', 'projection')}</small>` : ''}</th>${ids.map(id => `<td class="data-number">${series[id][i] === null ? '–' : people(series[id][i], yr)}</td>`).join('')}<td class="data-number">${total[i] === null ? L('ไม่มีข้อมูล', 'no data') : people(total[i], yr)}</td></tr>`;
  return `<table class="gen-years"><caption>${L('คนในทะเบียนที่มีอายุ แยกตามรุ่น เดือนธันวาคมของแต่ละปี · ประมาณการปัดเป็นเลขนัยสำคัญสามตัว · – = ยังไม่เกิด หรือไม่แสดงเพราะการทดสอบคลาดเกินเกณฑ์', 'People with an age in the register by generation, December of each year · projections to three significant figures · – = not born yet, or not shown because the test misses its limit')}</caption><thead><tr><th scope="col">${L('เดือน', 'Month')}</th>${ids.map(id => `<th scope="col">${esc(GENERATIONS[id].short)}</th>`).join('')}<th scope="col">${L('ทุกรุ่น', 'All')}</th></tr></thead><tbody>${YEARS.map(row).join('')}</tbody></table>`;
}

// ---- the calculation ----
/** The birth year to open with: among the people aged 15–45 now, the one whose first projected step changes most, so the arithmetic shows. */
export function clearestBirthYear(years, at) {
  const base = years.ages(at, SPAN.base), next = years.ages(at, SPAN.base + 1);
  if (!base || !next) return SPAN.base - 25;
  let best = 25, far = -1;
  for (let a = 15; a <= 45; a++) { const d = Math.abs(next[a + 1] - base[a]); if (d > far) { far = d; best = a; } }
  return SPAN.base - best;
}
/** One step of one birth year as the method takes it, both sexes: the people counted in the base years and the step itself. */
export function stepOf(years, at, bornIn) {
  const kind = kindOf(at), file = years.fileOf(at), own = kind === 'country' ? years.index.country : file?.areas[at], age = SPAN.base - bornIn;
  if (!own || age < 0 || age >= AGES - 2) return null;
  const from = [own.d[age + 1], own.d[AGES + age + 1]], extra = [own.e[age + 1], own.e[AGES + age + 1]], now = [own.b[age], own.b[AGES + age]];
  const ratio = s => (from[s] > 0 ? (from[s] + extra[s]) / from[s] : 1);
  const before = from[0] + from[1], after = before + extra[0] + extra[1], base = now[0] + now[1];
  return {age, before, after, base, own: now[0] * ratio(0) + now[1] * ratio(1), next: years.ages(at, SPAN.base + 1)?.[age + 1] ?? null, window: kind === 'subdistrict' ? years.index.method.window.subdistrict : years.index.method.window[kind]};
}
/** Births of the first projected year: women aged 15–49, the rate, and the yearly trend of the rate. */
export function birthsOf(years, at, cube) {
  const kind = kindOf(at), file = years.fileOf(at), own = kind === 'country' ? years.index.country : file?.areas[at];
  if (!own || !cube) return null;
  let women = 0;
  for (let a = 15; a < 50; a++) women += cube[0][AGES + a];
  const newborn = cube[0][0] + cube[0][AGES], trend = kind === 'subdistrict' ? file.areas[`${at.slice(0, 3)}/D/${at.slice(6, 10)}`].s[0] : own.r[1];
  return {women, newborn, rate: newborn / women * 1000, trend: Math.exp(trend) - 1};
}

/** One series by December as a line with its points. The axis spans at least a fifth of the figure, so a small step is not drawn as a collapse. */
function singleLine(values, {label, tip, year = null, series = 8, seams = []}) {
  const known = values.filter(v => v !== null), top = Math.max(...known), axis = axisY([...known, top * 0.8], {integer: true}), {y} = axis;
  const marks = `<g class="gen-s${series}">${yearLine(values, y, {seams})}${values.map((v, i) => (v === null || i > BASE_I ? '' : `<circle class="gen-dot" cx="${f(yearX(i))}" cy="${f(y(v))}" r="2.6"/>`)).join('')}</g>`;
  return yearFrame({axis, marks, cells: YEARS.map((yr, i) => cellAt(i, tip(yr, values[i]))), label, year});
}
/** Columns by December from 0: `parts` [{values, cls}] stack above and below the line. */
function columns(parts, {label, tip, net = null}) {
  const width = slot * 0.7, sums = YEARS.map((_, i) => [1, -1].map(side => parts.reduce((s, p) => s + (Math.sign(p.values[i] ?? 0) === side ? p.values[i] : 0), 0)));
  const axis = axisY([0, ...sums.flat(), ...(net ?? []).filter(v => v !== null)], {zero: true, integer: true}), {y} = axis;
  let marks = '';
  YEARS.forEach((yr, i) => {
    const stack = {1: 0, '-1': 0}, x = Math.max(0, Math.min(W - width, yearX(i) - width / 2));
    for (const p of parts) {
      const v = p.values[i];
      if (!v) continue;
      const side = Math.sign(v), a = stack[side], b = a + v;
      stack[side] = b;
      marks += `<g class="gen-s${p.series}"><rect class="gen-area${isModelled(yr) ? ' is-ahead' : ''}"${isModelled(yr) ? ` style="fill:url(#gen-stripe-${p.series})"` : ''} x="${f(x)}" y="${f(Math.min(y(a), y(b)))}" width="${f(width)}" height="${f(Math.abs(y(a) - y(b)))}"/></g>`;
    }
  });
  marks += `<line class="trend-axis" x1="0" x2="${W}" y1="${f(y(0))}" y2="${f(y(0))}"/>`;
  if (net) marks += `<g class="net-line">${yearLine(net, y)}${net.map((v, i) => (v === null ? '' : `<circle class="gen-dot" cx="${f(yearX(i))}" cy="${f(y(v))}" r="2.4"/>`)).join('')}</g>`;
  return yearFrame({axis, marks, cells: YEARS.map((yr, i) => cellAt(i, tip(yr, i))), label});
}

const testText = v => `${fixed(v * 100, 1, LANG_ID)}%`;
/** How far the method missed five years ahead at this level: a dot at the median, a bar to the miss nine in ten stayed within. */
function missChart(rows) {
  const top = Math.max(0.05, ...rows.map(r => r.p90));
  return `<div class="miss"><p class="miss-head" aria-hidden="true"><span></span><span></span><span>${L('ครึ่งหนึ่งคลาดไม่เกิน', 'Half within')}</span><span>${L('9 ใน 10 ไม่เกิน', '9 in 10 within')}</span></p><ul class="miss-list">${rows.map(r => `<li><span class="miss-name">${r.name}</span><span class="miss-track" aria-hidden="true"><span class="miss-bar" style="width:${(r.p90 / top * 100).toFixed(1)}%"></span><span class="miss-dot" style="left:${(r.mdape / top * 100).toFixed(1)}%"></span></span>`
    + `<span class="miss-value data-number"><span class="sr-only">${L('ครึ่งหนึ่งคลาดไม่เกิน', 'half within')} </span>${testText(r.mdape)}</span><span class="miss-value data-number"><span class="sr-only">${L('9 ใน 10 ไม่เกิน', '9 in 10 within')} </span>${testText(r.p90)}</span></li>`).join('')}</ul></div>`;
}

/**
 * The method in the open area's own figures. ctx: {years, at, name (HTML), parent (HTML), cube (the published projection by sex),
 * bornIn, tests: [{name, mdape, p90}], peers}.
 */
export function method({years, at, name, parent, cube, bornIn, tests, peers}) {
  if (!cube) return '';
  const step = stepOf(years, at, bornIn), b = birthsOf(years, at, cube), series = birthYear(years, at, bornIn), all = yearlySteps(years, at);
  const next = SPAN.base + 1, share = step.after / step.before * 100, kind = kindOf(at);
  const per = v => `${fixed(v, 1, LANG_ID)}`;
  const line = singleLine(series, {seams: years.seams(at), series: GENERATIONS[Object.keys(years.born).find(g => (years.born[g][0] ?? -Infinity) <= bornIn && bornIn <= (years.born[g][1] ?? Infinity))].series,
    label: L(`คนที่เกิดราวปี ${bornIn + 543} ทุกเดือนธันวาคม`, `People born about ${bornIn}, every December`),
    tip: (yr, v) => [`${december(yr)} · ${stateWord(yr)}`, ...(v === null ? [yr < bornIn ? L('ยังไม่เกิด', 'Not born yet') : L('ไม่มีข้อมูล', 'No data')] : [L(`อายุ ${yr - bornIn} ปี`, `Aged ${yr - bornIn}`), `${isModelled(yr) ? L('ราว ', 'about ') : ''}${people(v, yr)} ${L('คน', 'people')}`])]});
  const babies = [null, ...all.map(s => s.newborn)];
  babies[0] = years.ages(at, SPAN.first)?.[0] ?? null;
  const births = columns([{values: babies, series: 1}], {label: L('เด็กอายุไม่ถึง 1 ปี ทุกเดือนธันวาคม', 'Children under one, every December'),
    tip: yr => { const v = babies[yr - SPAN.first]; return [`${december(yr)} · ${stateWord(yr)}`, `${L('เด็กอายุไม่ถึง 1 ปี', 'Under one')} ${isModelled(yr) ? L('ราว ', 'about ') : ''}${people(v, yr)}`]; }});
  const newborn = [null, ...all.map(s => s.newborn)], others = [null, ...all.map(s => s.others)], net = newborn.map((v, i) => (v === null || others[i] === null ? null : v + others[i]));
  const yearly = columns([{values: newborn, series: 1}, {values: others, series: 9}], {net, label: L('เด็กเกิดใหม่ คนเดิมที่เปลี่ยนสุทธิ และผลรวม ในแต่ละปี', 'The newborn, the net change of everybody else and the sum, each year'),
    tip: (yr, i) => [`${december(yr)} · ${stateWord(yr)}`, ...(net[i] === null ? [L('ไม่มีปีก่อนให้เทียบ', 'No earlier December to compare')] : [`${L('เด็กเกิดใหม่', 'Newborn')} ${change(newborn[i], isModelled(yr))}`, `${L('คนเดิม', 'Everybody else')} ${change(others[i], isModelled(yr))}`, `${L('รวม', 'Together')} ${change(net[i], isModelled(yr))}`])]});
  const sum = list => list.slice(BASE_I + 1).reduce((s, v) => s + (v ?? 0), 0), born5 = sum(newborn), rest5 = sum(others);
  const trend = percentText(b.trend * 100, LANG_ID).replace(/^[+−]/, '');
  const stripes = `<svg width="0" height="0" class="stripe-defs" aria-hidden="true" focusable="false"><defs>${[1, 9].map(n => `<pattern id="gen-stripe-${n}" class="gen-s${n}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="gen-stripe" width="2.9" height="5"/></pattern>`).join('')}</defs></svg>`;
  const choose = `<label class="born-field"><span>${L('ปีเกิด', 'Birth year')}</span><button type="button" class="btn" data-action="born-back" aria-label="${L('ปีเกิดก่อนหน้า', 'Earlier birth year')}">‹</button><output class="data-number" id="born-value">${yearWord(bornIn)}</output><button type="button" class="btn" data-action="born-on" aria-label="${L('ปีเกิดถัดไป', 'Later birth year')}">›</button></label>`;
  return `${stripes}<div class="method-steps">
<section class="method-step"><h3><span class="step-number">1</span>${L('คนเดิมอายุเพิ่มปีละ 1 ปี', 'Everyone grows one year older')}</h3>${choose}
<p class="step-title">${L(`คนที่เกิดราวปี ${bornIn + 543} ใน${name}`, `People born about ${bornIn} in ${name}`)}</p>${line}
<p>${L(`${step.window} ปีล่าสุด คนอายุ ${step.age} ปีทุก 100 คน กลายเป็นคนอายุ ${step.age + 1} ปี <b>${per(share)}</b> คนในปีถัดไป เพราะมีคนย้ายเข้า ย้ายออก และเสียชีวิต`,
    `In the last ${step.window} years, every 100 people aged ${step.age} became <b>${per(share)}</b> aged ${step.age + 1}, through moves in, moves out and deaths`)}</p>
<p class="step-sum"><span>${december(SPAN.base)}<b class="data-number">${num(step.base)}</b></span><i aria-hidden="true">→</i><span>${december(next)}<b class="data-number">${people(step.next, next)}</b><em>${L('ประมาณการ', 'projection')}</em></span></p></section>
<section class="method-step"><h3><span class="step-number">2</span>${L('เติมเด็กที่จะเกิด', 'Add the children who will be born')}</h3>
<p class="step-title">${L(`เด็กอายุไม่ถึง 1 ปี ใน${name}`, `Children under one in ${name}`)}</p>${births}
<p>${L(`หญิงอายุ 15–49 ปีราว ${people(b.women, next)} คน × เด็กราว <b>${per(b.rate)}</b> คนต่อหญิง 1,000 คน = ราว <b>${people(b.newborn, next)}</b> คน ณ ${december(next)}`,
    `About ${people(b.women, next)} women aged 15–49 × about <b>${per(b.rate)}</b> children per 1,000 women = about <b>${people(b.newborn, next)}</b> in ${december(next)}`)}</p>
<p>${b.trend < 0 ? L(`อัตรานี้ลดลงราวปีละ ${trend} ในช่วงที่ผ่านมา${kind === 'subdistrict' ? ' (แนวโน้มของทั้งอำเภอหรือเขต)' : ''} จึงคาดว่าจะลดต่อ แต่ลดช้าลงทุกปี`, `The rate fell by about ${trend} a year lately${kind === 'subdistrict' ? ' (the trend of the whole district)' : ''}, so it is taken to keep falling, more slowly each year`)
    : L(`อัตรานี้เพิ่มขึ้นราวปีละ ${trend} ในช่วงที่ผ่านมา${kind === 'subdistrict' ? ' (แนวโน้มของทั้งอำเภอหรือเขต)' : ''} จึงคาดว่ายังเพิ่มต่อ แต่ช้าลงทุกปี`, `The rate rose by about ${trend} a year lately${kind === 'subdistrict' ? ' (the trend of the whole district)' : ''}, so it is taken to keep rising, more slowly each year`)}</p></section>
<section class="method-step"><h3><span class="step-number">3</span>${L('ทำซ้ำ 5 ปี แล้วรวมกัน', 'Repeat for five years and add up')}</h3>
<p class="step-title">${L('แต่ละปีคนเพิ่มหรือลดจากอะไร', 'What adds and takes away people each year')}</p>${yearly}
<ul class="trend-legend"><li><i class="key-box gen-s1"></i>${L('เด็กเกิดใหม่', 'Newborn')}</li><li><i class="key-box gen-s9"></i>${L('คนเดิม เปลี่ยนสุทธิ (เสียชีวิต ย้ายเข้า–ออก แก้ทะเบียน)', 'Everybody else, net (deaths, moves, corrections of the register)')}</li><li><i class="key-line"></i>${L('ผลรวมของปี', 'Sum of the year')}</li></ul>
<p>${L(`ใน 5 ปีข้างหน้า เด็กเกิดใหม่ราว <b>${change(born5, true)}</b> คน · คนเดิมเปลี่ยนสุทธิราว <b>${change(rest5, true)}</b> คน · รวมราว <b>${change(born5 + rest5, true)}</b> คน`, `Over the next five years: newborn about <b>${change(born5, true)}</b>, everybody else about <b>${change(rest5, true)}</b>, together about <b>${change(born5 + rest5, true)}</b>`)}${parent ? L(` · ปรับแต่ละอายุและเพศให้รวมกันเท่ากับ${parent}`, ` · each age and sex is scaled so the parts add up to ${parent}`) : ''}</p></section>
<section class="method-step"><h3><span class="step-number">✓</span>${L('ลองทายอดีตก่อน', 'Tried on the past first')}</h3>
<p class="step-title">${L(`ใช้ข้อมูลถึง ธ.ค. 2563 ทาย ธ.ค. 2568 แล้วเทียบกับค่าจริงของ ${peers}`, `From data to Dec 2020, Dec 2025 was projected and compared with what was measured in ${peers}`)}</p>${missChart(tests)}
<p class="hint">${L('เด็กที่ยังไม่เกิดเป็นส่วนที่ไม่แน่นอนที่สุด และจากการทดสอบ วิธีนี้มักคาดจำนวนเด็กเกิดใหม่สูงเกินจริง', 'Children not born yet are the least certain part, and when tested the method tended to put the newborn too high')}</p></section>
</div>`;
}
