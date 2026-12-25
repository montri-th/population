/**
 * CityMETER · Population — the tray under the map (HTML strings): four views of the open area, one press each.
 *
 *   areas        “เปรียบเทียบพื้นที่”, the family's: every area the map colours, in the map's own colours, ordered by the reading
 *                on view; at the country level also the districts and the subdistricts of the whole country
 *   generations  “รายรุ่น ปีต่อปี”: everybody by single age in the year on view, the generations every December, and the figures
 *   method       “วิธีคาดการณ์”: the calculation step by step with the area's own figures, and how far it missed before
 *   history      “แม่นแค่ไหน”: the same method run from every December since 2000 on the register's own files, beside what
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
  {id: 'history', label: L('แม่นแค่ไหน', 'How accurate')},
]);
const LIMIT = 60;
const signedPeople = (v, ahead) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(ahead ? round3(v) : v))}`;

// ---- areas ----
const MOVED = L(' · † ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียว ตัวเลขพลาดได้มาก', ' · † its register once moved over 3% in a year, so it can miss by a lot');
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
  const caption = isModelled(c.year) ? L('แท่งขวา = เพิ่ม · แท่งซ้าย = ลด · ◆ = ยังไม่ชัดว่าเพิ่มหรือลด', 'Right = gain · left = loss · ◆ = too close to call')
    : L('แท่งขวา = เพิ่ม · แท่งซ้าย = ลด', 'Right = gain · left = loss');
  const shown = rows.length > LIMIT ? [...rows.slice(0, LIMIT / 2), ...rows.slice(-LIMIT / 2)] : rows;
  return `<p class="chart-caption">${caption}${isModelled(c.year) && shown.some(r => r.jumped) ? MOVED : ''}</p><ol class="cmp-list" style="${style}">${shown.map((r, i) => `${rows.length > LIMIT && i === LIMIT / 2 ? `<li class="cmp-gap">${L(`อีก ${num(rows.length - LIMIT)} พื้นที่ดูได้ในตาราง`, `${num(rows.length - LIMIT)} more in the table`)}</li>` : ''}${changeRow(c, r, {top, fill: fills.get(r.at)?.soft ? '' : fills.get(r.at)?.fill})}`).join('')}</ol>`;
}
const more = (shown, all, noun) => `<p class="hint">${L(`แสดง ${num(shown)} จาก ${num(all)} ${noun} ที่เหลือดูได้ในตาราง`, `${num(shown)} of ${num(all)} ${noun}; the rest are in the table`)}</p>`;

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
  return `<p class="chart-caption">${L(`${GROUP_WORDS[c.group].who} ${span}${ahead ? ' (ประมาณการ)' : ' (ตัวเลขจริง)'} · 15 อันดับที่เพิ่มและลดมากที่สุด จาก ${num(rows.length)} ${noun} นับเป็นจำนวนคน`,
    `${GROUP_WORDS[c.group].tile}, ${span}${ahead ? ' (projection)' : ' (actual)'} · the 15 largest gains and the 15 largest losses of ${num(rows.length)} ${noun}, counted in people`)}${ahead && [...up, ...down].some(r => r.jumped) ? MOVED : ''}</p><div class="cmp-columns">${block(L('เพิ่มมากที่สุด', 'Largest gains'), up, '--neg:0fr;--pos:1fr')}${block(L('ลดมากที่สุด', 'Largest losses'), down.reverse(), '--neg:1fr;--pos:0fr')}</div>`;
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
  const lead = ahead ? L('ทุกปีภาพเลื่อนไปทางขวาหนึ่งช่อง เพราะทุกคนแก่ขึ้นหนึ่งปี เด็กเกิดใหม่เข้ามาทางซ้าย · เส้น = ธ.ค. 2568', 'Each year the picture moves one step to the right, as everyone grows a year older. The newborn come in on the left. The line is Dec 2025.')
    : year === SPAN.base ? L('หนึ่งช่อง = คนอายุเดียวกัน · หนึ่งสี = คนรุ่นเดียวกัน · เลื่อนปีแล้วภาพขยับไปทางขวาปีละช่อง', 'One step = one age · one colour = one generation · move the year and the picture shifts a step a year')
      : L('ตอนนั้นทุกคนยังอายุน้อยกว่า ภาพจึงอยู่ทางซ้ายของวันนี้ · เส้น = ธ.ค. 2568', 'Everyone was younger then, so the picture stands to the left of today. The line is Dec 2025.');
  const notes = [
    hidden.length && ahead ? L(`ยังไม่แสดงอนาคตของ${hidden.length === years.generations.length ? 'รุ่นใดเลย' : ` ${hidden.map(generationName).join(', ')}`} เพราะพื้นที่แบบนี้ยังทายได้ไม่แม่นพอ`, `No projection of ${hidden.length === years.generations.length ? 'any generation' : hidden.map(generationName).join(', ')}: for areas like this it is not accurate enough yet`) : '',
    L('ปีเกิดคิดจากอายุ อาจต่างจริง 1 ปี', 'Birth years come from the age, so they can be one year off'), ...historyNotes(c).map(esc)].filter(Boolean);
  return `<div class="gen-view"><section class="gen-ages" aria-label="${L('คนแต่ละอายุ', 'People by age')}">
<div class="gen-head"><h3>${L(`คนแต่ละอายุใน${name}`, `People by age in ${name}`)}</h3><p class="gen-year"><b class="data-number">${esc(december(year))}</b>${ahead ? projectedTag() : `<span class="measured-tag">${L('ตัวเลขจริง', 'Actual')}</span>`}${total[year - SPAN.first] === null ? '' : `<span>${ahead ? L('ราว ', 'about ') : ''}<span class="data-number">${people(total[year - SPAN.first], year)}</span> ${L('คน', 'people')}</span>`}</p></div>
${ageProfile({ages: ahead && withheld ? null : ages, reference: year === SPAN.base ? null : years.baseAges(at, year), year, born: years.born, picked, scale})}
${ages && !(ahead && withheld) ? `<p class="hint">${lead}</p>` : ''}</section>
<section class="gen-lines" aria-label="${L('คนแต่ละรุ่น ปีต่อปี (เดือนธันวาคม)', 'Each generation every December')}"><div class="gen-head"><h3>${L('แต่ละรุ่นเพิ่มหรือลดปีละเท่าไร', 'How each generation changes, year by year')}</h3></div>
${c.lines(series)}
<p class="hint">${notes.join(' · ')}</p></section></div>
<div class="gen-head gen-cards-head"><h3>${L(`แต่ละรุ่นใน ${december(year)} ${comparedWith(year)}`, `Each generation in ${december(year)}, ${comparedWith(year)}`)}</h3><p class="hint">${L('กดรุ่นที่อยากดู', 'Press a generation to follow it')}</p></div>
${generationCards({series, born: years.born, year, base: years.baseGenerations(at, year), picked, shown})}
<details class="trend-table-fold gen-fold"${c.folds.generations ? ' open' : ''} data-fold="generations"><summary>${L('ดูทุกปีเป็นตาราง', 'View every year as a table')}</summary><div class="table-scroll">${generationTable({series, total})}</div></details>`;
}

// ---- method ----
function methodView(c) {
  const {years, at, index} = c, kind = kindOf(at);
  if (!c.cube) return `<p class="hint">${c.reading.state === 'withheld' || c.reading.state === 'small' ? L('ที่นี่ยังไม่แสดงตัวเลขอนาคต ลองเปิดระดับอำเภอหรือจังหวัดแทน', 'This area has no projection yet. Open its district or province instead.') : L('กำลังโหลดวิธีคาดการณ์…', 'Loading the method…')}</p>`;
  const level = years.testedAs(at), group = index.tested[level === 'country' ? 'province' : level];
  const tests = [...GROUPS.map(g => ({name: esc(GROUP_WORDS[g].tile), mdape: group[g].mdape, p90: group[g].p90})),
    ...years.generations.filter(id => years.generationShown(at, id)).map(id => { const t = years.generationTest(at, id); return {name: esc(generationName(id)), mdape: t.mdape, p90: t.p90}; })];
  const peers = kind === 'country' || kind === 'province' ? L('77 จังหวัด', 'the 77 provinces') : kind === 'district' ? L('928 เขตและอำเภอ', 'the 928 districts') : L(`${num(index.counts.classes[level])} ตำบลและแขวงกลุ่มเดียวกัน`, `${num(index.counts.classes[level])} subdistricts of the same class`);
  const parent = parentOf(at);
  return method({years, at, name: c.areas.html(at, {word: kind !== 'province'}), parent: parent ? c.areas.html(parent, {word: parent !== 'TH'}) : '', cube: c.cube, bornIn: c.bornIn, tests, peers, tries: group.tot.starts, since: Number(index.range.since.slice(0, 4))});
}

// ---- the long test ----
function historyTab(c) {
  const {years, at, index} = c, kind = kindOf(at), tested = c.history ? testedAreaOf(c.history, at) : null;
  if (!tested || (!tested.own && !c.ready)) return `<p class="hint">${L('กำลังโหลดผลทายอดีต…', 'Loading the past tries…')}</p>`;
  const bangkok = provinceOf(at) === 'BKK', klass = years.testedAs(at), own = tested.own ? null : index.tested[klass][c.group];
  const level = own && {p90: own.p90, starts: own.starts, since: Number(index.range.since.slice(0, 4)), noun: kind === 'district' ? L(bangkok ? 'ระดับเขต' : 'ระดับอำเภอ', 'districts') : L(bangkok ? 'แขวงแบบเดียวกัน' : 'ตำบลแบบเดียวกัน', 'subdistricts of its kind')};
  return historyView({doc: c.history, id: tested.id, own: tested.own, group: c.group, picked: c.start, level, folds: c.folds,
    name: c.areas.name(tested.id), open: c.areas.html(at, {word: true}), who: GROUP_WORDS[c.group].who, provinceName: id => c.areas.name(id)});
}

/** {scope: the line beside the tabs, html} of the tray on view. */
export function trayView(c, tab, fills) {
  const name = c.areas.name(c.at === 'TH' ? 'TH' : c.at, {word: true});
  if (tab === 'generations') return {scope: name, html: generationsView(c)};
  if (tab === 'method') return {scope: name, html: methodView(c)};
  if (tab === 'history') return {scope: `${c.areas.name(kindOf(c.at) === 'country' ? 'TH' : provinceOf(c.at))} · ${GROUP_WORDS[c.group].tile} · ${L('ทายล่วงหน้า 5 ปี', 'five years ahead')}`, html: historyTab(c)};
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
  return isModelled(c.year) ? [`${december(SPAN.base)} (${L('จริง', 'actual')})`, `${december(c.year)} (${L('ประมาณการ', 'projection')})`, L('เปลี่ยน (คน)', 'Change (people)'), L('เปลี่ยน (%)', 'Change (%)')]
    : [`${december(c.year)} (${L('จริง', 'actual')})`, `${december(SPAN.base)} (${L('จริง', 'actual')})`, L('เปลี่ยน (คน)', 'Change (people)'), L('เปลี่ยน (%)', 'Change (%)')];
}
