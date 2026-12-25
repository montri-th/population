/**
 * CityMETER · Population — the tray under the map (HTML strings): four views of the open area, one press each.
 *
 *   areas        “เปรียบเทียบพื้นที่”, the family's: every area the map colours, in the map's own colours, ordered by the reading
 *                on view; at the country level also the districts and the subdistricts of the whole country
 *   generations  “รายรุ่น ปีต่อปี”: everybody by single age in the year on view, the generations every December, and the figures
 *   method       “วิธีคาดการณ์”: the calculation step by step with the area's own figures, and how far it missed before
 *   history      “ทดสอบย้อนหลัง”: the same method run from every December since 2000 on the register's own files, beside what
 *                the register then held (js/history-view.js)
 *
 * The generations and the method always use the recommended, tested setting. Words and marks are in js/cohort-view.js.
 */
import {EN, esc, insideWord, kindOf, L, parentOf, provinceOf} from './areas.js';
import {GROUPS} from './projection-model.js';
import {fixed, round3} from './projection-view.js';
import {ageProfile, comparedWith, december, generationCards, generationSeries, generationTable, generationName, method, num, people} from './cohort-view.js';
import {isModelled, SPAN, YEARS} from './years.js';
import {directionOf} from './readings.js';
import {historyView, testedAreaOf} from './history-view.js';
import {ARROW, DIRECTION, GROUP_WORDS, halves, historyNotes, projectedTag, share, spanText} from './panel.js';

export const TRAY_TABS = Object.freeze([
  {id: 'areas', label: L('เทียบพื้นที่', 'Compare areas')},
  {id: 'generations', label: L('รายรุ่น ปีต่อปี', 'Generations')},
  {id: 'method', label: L('วิธีคาดการณ์', 'Method')},
  {id: 'history', label: L('ทดสอบย้อนหลัง', 'Back-test')},
]);
const LIMIT = 60;
const signedPeople = (v, ahead) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(ahead ? round3(v) : v))}`;

// ---- areas ----
const MOVED = L(' · † ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียว คลาดได้มากกว่าที่อื่น', ' · † its register moved over 3% in one year, so it can miss by more than elsewhere');
/** † marks an area whose register moved over 3 % in one of the base years: its projection can miss by more. */
const nameCell = (c, at, sub = '', moved = false) => `<span class="cmp-name">${c.areas.html(at)}${moved ? `<span aria-hidden="true"> †</span><span class="sr-only">${L(' ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียว', ' its register moved over 3% in one year')}</span>` : ''}${sub ? `<span class="cmp-sub">${sub}</span>` : ''}</span>`;
function changeRow(c, r, {top, fill = '', sub = '', byPeople = false}) {
  const d = directionOf(r), size = byPeople ? r.change : r.share, ahead = r.kind === 'ahead';
  if (size === undefined || size === null) return `<li><button type="button" class="cmp-row" data-action="open" data-id="${esc(r.at)}">${nameCell(c, r.at, sub)}<span class="cmp-track is-none" aria-hidden="true"></span><span class="cmp-value">${esc(DIRECTION[d])}</span><span class="cmp-counts data-number">${r.before === null || r.before === undefined ? '' : num(r.before)}</span></button></li>`;
  const bar = `<i style="width:${Math.max(1.5, Math.min(100, Math.abs(size) / (size < 0 ? top.neg : top.pos) * 100)).toFixed(1)}%${fill ? `;background:${fill}` : ''}"></i>`;
  return `<li><button type="button" class="cmp-row${d === 'unclear' ? ' is-unclear' : ''}" data-action="open" data-id="${esc(r.at)}">${nameCell(c, r.at, sub, r.jumped && ahead)}<span class="cmp-track" aria-hidden="true"><span class="cmp-half cmp-neg">${size < 0 ? bar : ''}</span><span class="cmp-half cmp-pos">${size > 0 ? bar : ''}</span></span>`
    + `<span class="cmp-value data-number">${ARROW[d] ? `<span aria-hidden="true">${ARROW[d]}</span>` : ''}${esc(byPeople ? signedPeople(size, ahead) : share(size))}</span><span class="cmp-counts data-number">${num(r.before)} → ${num(ahead ? round3(r.after) : r.after)}</span></button></li>`;
}
function countRow(c, id, value, top, fill, sub = '') {
  return `<li><button type="button" class="cmp-row is-bar" data-action="open" data-id="${esc(id)}">${nameCell(c, id, sub)}<span class="cmp-track is-bar" aria-hidden="true"><i style="width:${Math.max(0.5, value / top * 100).toFixed(1)}%${fill ? `;background:${fill}` : ''}"></i></span><span class="cmp-value data-number">${num(value)}</span></button></li>`;
}
/** The areas the map colours, ordered by the reading. */
function areasHere(c, fills) {
  const noun = c.at === 'TH' ? L('จังหวัด', 'provinces') : insideWord(provinceOf(c.mapAt), c.mapLevel), ids = c.mapAreas;
  if (!ids.length) return `<p class="hint">${L('กำลังโหลดพื้นที่ย่อย…', 'Loading the areas inside…')}</p>`;
  if (c.year === SPAN.base) {
    const rows = ids.map(id => [id, c.readings.of(id, c.group, SPAN.base).value]).filter(([, v]) => v !== null).sort((a, b) => b[1] - a[1]), top = rows[0]?.[1] || 1;
    return `<ol class="cmp-list">${rows.slice(0, LIMIT).map(([id, v]) => countRow(c, id, v, top, fills.get(id)?.fill)).join('')}</ol>${rows.length > LIMIT ? more(LIMIT, rows.length, noun) : ''}`;
  }
  const rows = ids.map(id => c.readings.of(id, c.group, c.year)).sort((a, b) => (b.share ?? -Infinity) - (a.share ?? -Infinity)), {top, style} = halves(rows.map(r => r.share ?? 0));
  const caption = isModelled(c.year) ? L('แท่งไปทางขวา = เพิ่ม ทางซ้าย = ลด สีเดียวกับแผนที่ · ◆ = เปลี่ยนน้อยกว่าความคลาดเคลื่อน จึงยังบอกไม่ได้ว่าเพิ่มหรือลด', 'A bar to the right is a gain, to the left a loss, in the colours of the map · ◆ = the change is smaller than the error, so its direction is not known yet')
    : L('แท่งไปทางขวา = เพิ่ม ทางซ้าย = ลด สีเดียวกับแผนที่', 'A bar to the right is a gain, to the left a loss, in the colours of the map');
  const shown = rows.length > LIMIT ? [...rows.slice(0, LIMIT / 2), ...rows.slice(-LIMIT / 2)] : rows;
  return `<p class="chart-caption">${caption}${isModelled(c.year) && shown.some(r => r.jumped) ? MOVED : ''}</p><ol class="cmp-list" style="${style}">${shown.map((r, i) => `${rows.length > LIMIT && i === LIMIT / 2 ? `<li class="cmp-gap">${L(`อีก ${num(rows.length - LIMIT)} พื้นที่อยู่ระหว่างกลาง ดูครบในตาราง`, `${num(rows.length - LIMIT)} more in between; all of them are in the table`)}</li>` : ''}${changeRow(c, r, {top, fill: fills.get(r.at)?.soft ? '' : fills.get(r.at)?.fill})}`).join('')}</ol>`;
}
const more = (shown, all, noun) => `<p class="hint">${L(`แสดง ${num(shown)} จาก ${num(all)} ${noun} ดูครบในตาราง`, `${num(shown)} of ${num(all)} ${noun}; all of them are in the table`)}</p>`;

/** The districts or subdistricts of the whole country that gain and lose most people over the five years beside the base. */
function areasNationwide(c, level) {
  if (!c.places) return `<p class="hint">${L('กำลังโหลดทุกอำเภอและตำบล…', 'Loading every district and subdistrict…')}</p>`;
  const ahead = c.year >= SPAN.base, list = [];
  if (level === 'district') for (const [at, [then, base, last, range]] of Object.entries(c.places.districts)) list.push(c.readings.ofPlace(at, c.group, ahead, {then, base, last, range}));
  else for (const [p, subs] of Object.entries(c.places.subdistricts)) for (const [code, [, , then, base, last, klass]] of Object.entries(subs)) list.push(c.readings.ofPlace(`${p}/S/${code}`, c.group, ahead, {then, base, last, klass}));
  const rows = list.filter(Boolean).sort((a, b) => b.change - a.change), up = rows.filter(r => r.change > 0).slice(0, 15), down = rows.filter(r => r.change < 0).slice(-15), most = Math.max(1, ...[...up, ...down].map(r => Math.abs(r.change))), top = {neg: most, pos: most};
  const span = ahead ? `${december(2025)} → ${december(2030)}` : `${december(2020)} → ${december(2025)}`, noun = level === 'district' ? L('เขตและอำเภอ', 'districts') : L('แขวงและตำบล', 'subdistricts');
  const sub = r => (level === 'district' ? c.areas.html(provinceOf(r.at)) : `${c.areas.html(parentOf(r.at), {word: true})} · ${c.areas.html(provinceOf(r.at))}`);
  const block = (title, items, style) => `<div><h3 class="cmp-title">${title}</h3><ol class="cmp-list is-people" style="${style}">${items.map(r => changeRow(c, r, {top, sub: sub(r), byPeople: true})).join('')}</ol></div>`;
  return `<p class="chart-caption">${L(`${GROUP_WORDS[c.group].who} ${span}${ahead ? ' (ประมาณการ)' : ' (วัดจริง)'} · 15 ${noun}ที่เพิ่มมากที่สุด และ 15 ที่ลดมากที่สุดของประเทศ เรียงตามจำนวนคน จาก ${num(rows.length)} แห่งที่แสดงได้`,
    `${GROUP_WORDS[c.group].tile}, ${span}${ahead ? ' (projection)' : ' (measured)'} · the 15 ${noun} of the country that gain most and the 15 that lose most, by people, of the ${num(rows.length)} that can be shown`)}${ahead && [...up, ...down].some(r => r.jumped) ? MOVED : ''}</p><div class="cmp-columns">${block(L('เพิ่มมากที่สุด', 'Largest gains'), up, '--neg:0fr;--pos:1fr')}${block(L('ลดมากที่สุด', 'Largest losses'), down.reverse(), '--neg:1fr;--pos:0fr')}</div>`;
}
function areasView(c, fills) {
  const scopes = c.at === 'TH' ? [['here', L('จังหวัด', 'Provinces')], ['district', L('อำเภอทั่วประเทศ', 'Districts nationwide')], ['subdistrict', L('ตำบลทั่วประเทศ', 'Subdistricts nationwide')]] : [];
  const on = scopes.some(([id]) => id === c.scope) ? c.scope : 'here';
  const chips = scopes.length ? `<div class="trend-chips tray-chips" role="group" aria-label="${L('พื้นที่ที่เทียบ', 'Areas compared')}">${scopes.map(([id, text]) => `<button type="button" class="trend-chip" data-action="scope" data-id="${id}" aria-pressed="${id === on}">${esc(text)}</button>`).join('')}</div>` : '';
  return `${chips}${on === 'here' ? areasHere(c, fills) : areasNationwide(c, on)}`;
}

// ---- generations ----
function generationsView(c) {
  const {years, at, year, picked} = c, ages = years.ages(at, year), base = years.ages(at, SPAN.base);
  if (!base) return `<p class="hint">${L('กำลังโหลดข้อมูลรายอายุ…', 'Loading the figures by age…')}</p>`;
  const series = generationSeries(years, at), shown = id => years.generationShown(at, id), scale = Math.max(...YEARS.map(y => Math.max(0, ...(years.ages(at, y) ?? [0]))));
  const name = c.areas.html(at, {word: kindOf(at) !== 'province'}), ahead = isModelled(year);
  const total = YEARS.map(y => years.group(at, y, 'tot')), withheld = c.reading.state === 'withheld' || c.reading.state === 'small';
  const hidden = years.generations.filter(id => !shown(id));
  const lead = ahead ? L('ทุกปีทั้งภาพจะเลื่อนไปทางขวาหนึ่งช่อง เพราะทุกคนอายุมากขึ้นหนึ่งปี เด็กเกิดใหม่เข้ามาเติมทางซ้าย ทางขวาลดลงเพราะการเสียชีวิต ส่วนที่เหลือคือการย้ายเข้าออก · เส้นคือ ธ.ค. 2568', 'Each year the whole picture moves one step to the right, as everyone grows a year older. Births fill the left, deaths thin the right, the rest is moves. The line is Dec 2025.')
    : year === SPAN.base ? L('แต่ละแท่งคือคนอายุเดียวกัน แต่ละสีคือคนรุ่นเดียวกัน เลื่อนปีเพื่อดูทั้งภาพขยับไปทางขวาปีละหนึ่งช่อง', 'Each step is one age and each colour one generation. Move the year and the whole picture shifts one step a year to the right.')
      : L('ตอนนั้นคนรุ่นเดียวกันอายุน้อยกว่า จึงอยู่ทางซ้ายของตำแหน่งวันนี้ · เส้นคือ ธ.ค. 2568', 'The same generations stand further left than today, because they were younger. The line is Dec 2025.');
  const notes = [
    hidden.length && ahead ? L(`ไม่แสดงประมาณการของ ${hidden.map(generationName).join(', ')} เพราะเมื่อทดสอบกับอดีตในพื้นที่ขนาดนี้คลาดเกินเกณฑ์`, `No projection of ${hidden.map(generationName).join(', ')}: tried on the past, areas of this size miss the limit`) : '',
    L('ปีเกิดคิดจากปีที่นับลบด้วยอายุ จึงอาจคลาดได้ 1 ปี', 'Birth years are the year minus the age, so they can be one year off'), ...historyNotes(c).map(esc)].filter(Boolean);
  return `<div class="gen-view"><section class="gen-ages" aria-label="${L('คนแต่ละอายุ', 'People by age')}">
<div class="gen-head"><h3>${L(`คนแต่ละอายุใน${name}`, `People by age in ${name}`)}</h3><p class="gen-year"><b class="data-number">${esc(december(year))}</b>${ahead ? projectedTag() : `<span class="measured-tag">${L('วัดจริง', 'Measured')}</span>`}${total[year - SPAN.first] === null ? '' : `<span>${ahead ? L('ราว ', 'about ') : ''}<span class="data-number">${people(total[year - SPAN.first], year)}</span> ${L('คน', 'people')}</span>`}</p></div>
${ageProfile({ages: ahead && withheld ? null : ages, reference: year === SPAN.base ? null : years.baseAges(at, year), year, born: years.born, picked, scale})}
${ages && !(ahead && withheld) ? `<p class="hint">${lead}</p>` : ''}</section>
<section class="gen-lines" aria-label="${L('คนแต่ละรุ่น ปีต่อปี (เดือนธันวาคม)', 'Each generation every December')}"><div class="gen-head"><h3>${L('แต่ละรุ่นเพิ่มหรือลดปีละเท่าไร', 'How each generation changes, year by year')}</h3></div>
${c.lines(series)}
<p class="hint">${notes.join(' · ')}</p></section></div>
<div class="gen-head gen-cards-head"><h3>${L(`แต่ละรุ่นใน ${december(year)} ${comparedWith(year)}`, `Each generation in ${december(year)}, ${comparedWith(year)}`)}</h3><p class="hint">${L('กดที่รุ่นเพื่อเน้นรุ่นนั้นในทั้งสองภาพ', 'Press a generation to pick it out in both pictures')}</p></div>
${generationCards({series, born: years.born, year, base: years.baseGenerations(at, year), picked, shown})}
<details class="trend-table-fold gen-fold"${c.folds.generations ? ' open' : ''} data-fold="generations"><summary>${L('ดูทุกปีเป็นตาราง', 'View every year as a table')}</summary><div class="table-scroll">${generationTable({series, total})}</div></details>`;
}

// ---- method ----
function methodView(c) {
  const {years, at, index} = c, kind = kindOf(at);
  if (!c.cube) return `<p class="hint">${c.reading.state === 'withheld' || c.reading.state === 'small' ? L('พื้นที่นี้ไม่แสดงประมาณการ จึงไม่มีขั้นตอนให้ดู ลองเปิดอำเภอหรือจังหวัดที่อยู่เหนือขึ้นไป', 'This area has no projection, so there are no steps to show. Open the district or the province above it.') : L('กำลังโหลดวิธีคาดการณ์…', 'Loading the method…')}</p>`;
  const level = years.testedAs(at), group = index.tested[level === 'country' ? 'province' : level];
  const tests = [...GROUPS.map(g => ({name: esc(GROUP_WORDS[g].tile), mdape: group[g].mdape, p90: group[g].p90})),
    ...years.generations.filter(id => years.generationShown(at, id)).map(id => { const t = years.generationTest(at, id); return {name: esc(generationName(id)), mdape: t.mdape, p90: t.p90}; })];
  const peers = kind === 'country' || kind === 'province' ? L('77 จังหวัด', 'the 77 provinces') : kind === 'district' ? L('928 เขตและอำเภอ', 'the 928 districts') : L(`${num(group.tot.n)} ตำบลและแขวงกลุ่มเดียวกัน`, `${num(group.tot.n)} subdistricts of the same class`);
  const parent = parentOf(at);
  return method({years, at, name: c.areas.html(at, {word: kind !== 'province'}), parent: parent ? c.areas.html(parent, {word: parent !== 'TH'}) : '', cube: c.cube, bornIn: c.bornIn, tests, peers});
}

// ---- the long test ----
function historyTab(c) {
  const {years, at, index} = c, kind = kindOf(at), tested = c.history ? testedAreaOf(c.history, at) : null;
  if (!tested || (!tested.own && !c.ready)) return `<p class="hint">${L('กำลังโหลดผลทดสอบย้อนหลัง…', 'Loading the back-test…')}</p>`;
  const bangkok = provinceOf(at) === 'BKK', klass = years.testedAs(at), own = tested.own ? null : index.tested[klass][c.group];
  const level = own && {mdape: own.mdape, p90: own.p90,
    noun: kind === 'district' ? L(bangkok ? 'ระดับเขต' : 'ระดับอำเภอ', 'Districts') : L(bangkok ? 'ระดับแขวง' : 'ระดับตำบล', 'Subdistricts'),
    peers: kind === 'district' ? L('928 เขตและอำเภอ', 'the 928 districts') : L(`${num(own.n)} แขวงและตำบลกลุ่มเดียวกัน`, `${num(own.n)} subdistricts of the same class`)};
  return historyView({doc: c.history, id: tested.id, own: tested.own, group: c.group, picked: c.start, level, folds: c.folds,
    name: c.areas.name(tested.id), open: c.areas.html(at, {word: true}), who: GROUP_WORDS[c.group].who, provinceName: id => c.areas.name(id)});
}

/** {scope: the line beside the tabs, html} of the tray on view. */
export function trayView(c, tab, fills) {
  const name = c.areas.name(c.at === 'TH' ? 'TH' : c.at, {word: true});
  if (tab === 'generations') return {scope: name, html: generationsView(c)};
  if (tab === 'method') return {scope: name, html: methodView(c)};
  if (tab === 'history') return {scope: `${c.areas.name(kindOf(c.at) === 'country' ? 'TH' : provinceOf(c.at))} · ${GROUP_WORDS[c.group].tile} · ${L('คาดล่วงหน้า 5 ปี', 'five years ahead')}`, html: historyTab(c)};
  return {scope: `${c.areas.name(c.mapAt, {word: true})} · ${GROUP_WORDS[c.group].tile} · ${spanText(c.year)}`, html: areasView(c, fills)};
}

/** The rows of the table: the areas of the map in the order of the reading, with every figure the map stands for. */
export function tableRows(c) {
  if (c.year === SPAN.base) return c.mapAreas.map(id => { const r = c.readings.of(id, c.group, SPAN.base), all = c.readings.of(id, 'tot', SPAN.base).value; return {id, order: r.value ?? -1, cells: [r.value === null ? DIRECTION.none : num(r.value), all && r.value !== null ? `${fixed(r.value / all * 100, 1, EN ? 'en' : 'th')}%` : '']}; }).sort((a, b) => b.order - a.order);
  return c.mapAreas.map(id => {
    const r = c.readings.of(id, c.group, c.year), ahead = r.kind === 'ahead', d = directionOf(r);
    if (r.share === undefined || r.share === null) return {id, order: -Infinity, cells: [r.before === null || r.before === undefined ? DIRECTION.none : num(r.before), DIRECTION[d], '', '']};
    return {id, order: r.share, cells: [num(r.before), num(ahead ? round3(r.after) : r.after), signedPeople(r.change, ahead), `${share(r.share)}${d === 'unclear' ? ` (${DIRECTION.unclear})` : ''}`]};
  }).sort((a, b) => b.order - a.order);
}
export function tableHeads(c) {
  const who = GROUP_WORDS[c.group].tile;
  if (c.year === SPAN.base) return [`${who} ${december(SPAN.base)} (${L('คน', 'people')})`, L('ส่วนแบ่งของทุกวัย', 'Share of all ages')];
  return isModelled(c.year) ? [`${december(SPAN.base)} ${L('วัดจริง', 'measured')}`, `${december(c.year)} ${L('ประมาณการ', 'projection')}`, L('เปลี่ยน (คน)', 'Change (people)'), L('เปลี่ยน (%)', 'Change (%)')]
    : [`${december(c.year)} ${L('วัดจริง', 'measured')}`, `${december(SPAN.base)} ${L('วัดจริง', 'measured')}`, L('เปลี่ยน (คน)', 'Change (people)'), L('เปลี่ยน (%)', 'Change (%)')];
}
