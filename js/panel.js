/**
 * CityMETER · Population — the panel of the open area (HTML strings; js/app.js puts them in the page and wires the actions).
 *
 * One order at every level: the finding with its number → the areas inside by direction (press a group to list it) → the four
 * age groups (press one: it drives the map, the tray and everything below) → the years, measured and projected → what makes the
 * group change (who joins it, who grows out of it, who stays) → the generations every December → the areas that gain and lose
 * most → folded: another assumption, how sure, the age-sex pyramid, the months → one source line.
 *
 * The words follow the year on view: a year ahead is «ประมาณการ», a year behind is measured at both ends, December 2025 is a
 * count. An increase is never called good, a decrease never bad; causes are not claimed.
 */
import {EN, esc, insideWord, kindOf, L, levelWord, parentOf, provinceOf} from './areas.js';
import {GROUPS} from './projection-model.js';
import {aboutText, cautions, cohortCard, fixed, moversHtml, moversOf, newestText, outlookChart, outlookTable, peopleText, percentText, round3, scenarioText, sureText,
  untestedText, withheldText} from './projection-view.js';
import {bornText, december, generationLines, generationName, generationSeries, num} from './cohort-view.js';
import {flows, GROUP_AGES, isModelled, largestMove, SPAN, YEARS} from './years.js';
import {directionOf} from './readings.js';
import {dateLabel} from './shell/trend.js';
import {actionBar} from './ask.js';

const LANG_ID = EN ? 'en' : 'th';
/** Names of the age groups: on a tile, and how a sentence names the people. */
export const GROUP_WORDS = Object.freeze({
  tot: {tile: L('ทุกวัย', 'All ages'), who: L('คนในทะเบียน', 'registered people')},
  g0_14: {tile: L('เด็ก 0–14 ปี', 'Ages 0–14'), who: L('เด็กอายุ 0–14 ปี', 'children aged 0–14')},
  g15_59: {tile: L('วัยทำงาน 15–59 ปี', 'Ages 15–59'), who: L('คนวัยทำงาน 15–59 ปี', 'people aged 15–59')},
  g60: {tile: L('60 ปีขึ้นไป', '60 and over'), who: L('คนอายุ 60 ปีขึ้นไป', 'people aged 60 and over')},
});
export const ARROW = Object.freeze({up: '▲', down: '▼', flat: '◆', unclear: '◆'});
export const DIRECTION = Object.freeze({
  up: L('เพิ่ม', 'gain'), down: L('ลด', 'lose'), flat: L('เท่าเดิม', 'no change'), unclear: L('ยังไม่ชัด', 'unclear'), hidden: L('ไม่แสดง', 'not shown'), none: L('ไม่มีข้อมูล', 'no data'),
});
export const share = v => percentText(v, LANG_ID);
const signedPeople = (v, ahead) => { const n = ahead ? round3(v) : Math.round(v); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))}`; };
/** “1.70 ล้าน” or “411,000”; a measured figure under a million is printed in full. */
const amount = (v, ahead) => (ahead || Math.abs(v) >= 1e6 ? aboutText(v, LANG_ID) : num(Math.round(v)));
/** The same on a tile, where English has room for a letter only: “1.70M”. */
const compact = (v, ahead) => amount(v, ahead).replace(' million', 'M');
const withPeople = text => peopleText(text, LANG_ID);
export const spanText = year => (isModelled(year) ? `${december(SPAN.base)} → ${december(year)}` : year === SPAN.base ? december(year) : `${december(year)} → ${december(SPAN.base)}`);
const yearsWord = year => { const n = Math.abs(year - SPAN.base); return isModelled(year) ? L(`อีก ${n} ปี`, `${n} ${n === 1 ? 'year' : 'years'} ahead`) : L(`${n} ปีที่ผ่านมา`, `the last ${n} ${n === 1 ? 'year' : 'years'}`); };
/** What the source has no figures for before a December: the places, or the part of one subdistrict the hole names itself. */
const partsText = (c, hole) => (hole.label ? L(hole.label.th, hole.label.en) : hole.parts.map(id => c.areas.name(id, {word: true}) || c.areas.name(parentOf(id), {word: true})).join(L('และ', ' and ')));
/** Decembers as the page writes a list of them: “ธ.ค. 2556–2560 และ 2562” · “Dec 2013–2017 and 2019”. */
export function decembersText(years) {
  const runs = [];
  for (const y of years) { const last = runs.at(-1); if (last && y === last[1] + 1) last[1] = y; else runs.push([y, y]); }
  const word = y => (EN ? String(y) : String(y + 543)), parts = runs.map(([a, b]) => (a === b ? word(a) : `${word(a)}–${word(b)}`));
  return `${L('ธ.ค.', 'Dec')} ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${L('และ', 'and')} ${parts.at(-1)}` : parts[0]}`;
}
/** Where the measured figures of an area hold rows of the register's own files, since production has none there. Plain text. */
export function filledText(c, {from = SPAN.first} = {}) {
  const years = c.years.filledIn(c.at).filter(y => y >= from);
  return years.length ? L(`ตัวเลข ${decembersText(years)} รวมคนที่เติมจากไฟล์สถิติของกรมการปกครองโดยตรง เพราะข้อมูลในระบบ CityMETER ไม่มีส่วนนั้น`,
    `The figures of ${decembersText(years)} hold people added straight from the statistics files of the Department of Provincial Administration, which CityMETER's own data lacks`) : '';
}
/** What to know about the measured line of an area: where it breaks, and a one-year move that is not a trend. Plain text. */
export function historyNotes(c, {from = SPAN.first, seams = true} = {}) {
  const move = largestMove(c.years, c.at, from, SPAN.base), since = c.years.redrawnIn(c.at);
  return [...(seams ? c.years.seams(c.at) : []).map(s => L(`ก่อน ${december(s.before)} ข้อมูลในระบบ CityMETER ยังไม่นับ${partsText(c, s)} (${num(s.people)} คน ณ เดือนนั้น) เส้นจึงขาดช่วง และการเทียบกับปีก่อนหน้านั้นไม่นับส่วนดังกล่าว`,
      `Before ${december(s.before)} CityMETER's data does not count ${partsText(c, s)} (${num(s.people)} people that month), so the line breaks there and comparisons with earlier years leave it out`)),
    seams && since ? L(`ก่อน ${december(since)} ตัวเลขของที่นี่รวมพื้นที่ที่แยกออกไปแล้ว จึงไม่แสดง`, `Before ${december(since)} the figures here held an area that has since split off, so they are not shown`) : '',
    move ? L(`${december(move.year - 1)} → ${december(move.year)} ทะเบียนที่นี่เปลี่ยน ${share(move.rate)} ในปีเดียว ผิดจากปีอื่น จึงไม่ควรอ่านช่วงที่คร่อมปีนั้นเป็นแนวโน้ม`,
      `${december(move.year - 1)} → ${december(move.year)} the register here moved ${share(move.rate)} in one year, unlike its other years, so a span that crosses it is not a trend`) : '',
    filledText(c, {from})].filter(Boolean);
}
export const projectedTag = () => `<span class="proj-tag">${L('ประมาณการ', 'Projection')}</span>`;
/** The two halves of a track share its width as the largest loss and the largest gain do, so a one-sided list uses all of it. */
export function halves(values) {
  const lost = Math.max(0, ...values.map(v => -v)), gained = Math.max(0, ...values), all = lost + gained || 1;
  return {top: {neg: lost || 1, pos: gained || 1}, style: `--neg:${(lost / all * 100).toFixed(1)}fr;--pos:${(gained / all * 100).toFixed(1)}fr`};
}
const section = (title, body, {note = '', id = '', more = ''} = {}) => (body ? `<section class="section"${id ? ` id="${id}"` : ''}><div class="section-heading"><h3>${title}</h3>${more}</div>${body}${note ? `<p class="hint">${note}</p>` : ''}</section>` : '');
const fold = (id, title, body, open) => `<details class="fold" data-fold="${id}"${open ? ' open' : ''}><summary>${title}</summary><div class="fold-body">${body}</div></details>`;

/** Why an area has no figure in an early December. Plain text. */
function startsText(c) {
  const since = c.years.redrawnIn(c.at), own = c.years.createdIn(c.at), first = YEARS.find(y => c.years.group(c.at, y, 'tot') !== null);
  if (since) return L(`ก่อน ${december(since)} ตัวเลขของที่นี่รวมพื้นที่ที่แยกออกไปแล้ว นับคนละขอบเขต จึงไม่นำมาเทียบ`, `Before ${december(since)} the figures here held an area that has since split off, so they are not compared`);
  if (own) return L(`ทะเบียนเริ่มนับที่นี่แยกเป็นของตัวเองตั้งแต่ ${december(own)} ก่อนนั้นนับรวมอยู่กับพื้นที่เดิม จึงไม่มีตัวเลขย้อนหลัง`, `The register counts this area on its own from ${december(own)}; before that its people were counted with the area it came from, so there are no earlier figures`);
  return first ? L(`ข้อมูลในระบบ CityMETER ไม่มีพื้นที่นี้ก่อน ${december(first)}`, `CityMETER's data has no figures for this area before ${december(first)}`) : '';
}

// ---- the finding ----
const peersOf = c => (kindOf(c.at) === 'province' ? c.areas.provinces : kindOf(c.at) === 'district' ? c.areas.districtsOf(provinceOf(c.at)) : c.areas.subsOf(parentOf(c.at)));
const peerWord = c => (kindOf(c.at) === 'province' ? L('จังหวัด', 'provinces') : `${insideWord(provinceOf(c.at), kindOf(c.at))}${L('ใน', ' of ')}${c.areas.name(parentOf(c.at))}`);
/** The place of an area among its own kind, 1 = the largest value. */
function rankText(c, valueOf, order) {
  if (c.at === 'TH') return '';
  const list = peersOf(c).map(id => [id, valueOf(id)]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => b[1] - a[1]), at = list.findIndex(([id]) => id === c.at);
  return at < 0 || list.length < 3 ? '' : L(`อันดับ ${num(at + 1)} จาก ${num(list.length)} ${peerWord(c)} ${order}`, `number ${num(at + 1)} of ${num(list.length)} ${peerWord(c)}, ${order}`);
}
/** One sentence of the reading, for the phone's dock and the page's announcement (plain text). */
export function shortFinding(c) {
  const r = c.reading, name = c.areas.name(c.at, {word: true}), who = GROUP_WORDS[c.group].who;
  if (r.state === 'measured' && r.kind === 'count') return L(`${name}: ${who} ${withPeople(amount(r.value, false))} ณ ${december(SPAN.base)}`, `${name}: ${withPeople(amount(r.value, false))} (${GROUP_WORDS[c.group].tile.toLowerCase()}), ${december(SPAN.base)}`);
  if (r.change === undefined) return r.state === 'no_data' && c.year < SPAN.base ? L(`${name}: ไม่มีข้อมูลของ ${december(c.year)}`, `${name}: no figures for ${december(c.year)}`) : L(`${name}: ไม่แสดงประมาณการ`, `${name}: no projection shown`);
  const ahead = r.kind === 'ahead';
  if (ahead && r.clear === false) return L(`${name}: ${who}ใกล้เคียงเดิมถึง ${december(c.year)} (${share(r.share)} ยังไม่ชัด)`, `${name}: ${who} about the same by ${december(c.year)} (${share(r.share)}, unclear)`);
  return L(`${name}: ${who}${ahead ? 'จะ' : ''}${r.change < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${share(r.share).replace(/^[+−]/, '')} ${ahead ? `ภายใน ${december(c.year)}${r.clear === false ? ' (ยังไม่ชัด)' : ''}` : `จาก ${december(c.year)}`}`,
    `${name}: ${who} ${r.change < 0 ? 'down' : 'up'} ${share(r.share).replace(/^[+−]/, '')} ${ahead ? `by ${december(c.year)}${r.clear === false ? ' (unclear)' : ''}` : `since ${december(c.year)}`}`);
}

function findingCard(c) {
  const {reading: r, group, year, at} = c, who = GROUP_WORDS[group].who, ahead = r.kind === 'ahead', actions = groupsBlock(c);
  const card = ({eyebrow, tag = '', number = '', headline, copy = [], extra = ''}) => `<section class="aha" aria-label="${esc(eyebrow)}"><p class="eyebrow">${esc(eyebrow)}${tag}</p>`
    + `${number ? `<p class="aha-number data-number">${esc(number)}</p>` : ''}<p class="aha-headline">${EN ? headline.charAt(0).toUpperCase() + headline.slice(1) : headline}</p>${copy.filter(Boolean).map(t => `<p class="aha-copy">${t}</p>`).join('')}${extra}${actions}</section>`;
  if (r.state === 'withheld' || r.state === 'small') {
    const text = r.state === 'withheld' ? withheldText(c.outlook, c.index, LANG_ID)
      : L(`${c.outlook.thai.subdistrict}นี้มีคนไม่ถึง 1,000 คน จึงไม่แสดงประมาณการรายช่วงอายุ`, 'This subdistrict has fewer than 1,000 people, so no projection is shown by age.');
    return card({eyebrow: `${GROUP_WORDS[group].tile} · ${december(SPAN.base)}`, number: num(r.before), headline: L('คนในทะเบียน วัดจริง', 'registered people, measured'), copy: [esc(text)],
      extra: `<p class="aha-links"><button type="button" class="btn" data-action="open" data-id="${esc(parentOf(at))}">${L(`ดูประมาณการของทั้ง${c.outlook.thai.district}`, 'See the projection of the whole district')}</button></p>`});
  }
  if (r.state === 'no_data') return card({eyebrow: spanText(year), headline: L(`ไม่มีข้อมูลของ ${december(year)}`, `No data for ${december(year)}`), copy: [esc(startsText(c))]});
  if (r.kind === 'count') {
    const old = c.readings.of(at, 'g60', SPAN.base).value, all = c.readings.of(at, 'tot', SPAN.base).value, parent = parentOf(at), upper = parent ? [c.readings.of(parent, 'g60', SPAN.base).value, c.readings.of(parent, 'tot', SPAN.base).value] : null;
    const aged = `${fixed(old / all * 100, 1, LANG_ID)}%`, ref = upper?.[1] ? ` (${esc(c.areas.name(parent))} ${fixed(upper[0] / upper[1] * 100, 1, LANG_ID)}%)` : '';
    return card({eyebrow: `${december(SPAN.base)} · ${L('วัดจริง', 'measured')}`, number: num(r.value), headline: esc(who), copy: [
      group === 'tot' ? L(`อายุ 60 ปีขึ้นไป ${aged}${ref}`, `${aged} are aged 60 and over${ref}`) : L(`${fixed(r.value / all * 100, 1, LANG_ID)}% ของคนทุกวัย`, `${fixed(r.value / all * 100, 1, LANG_ID)}% of all ages`),
      esc(rankText(c, id => c.readings.of(id, group, SPAN.base).value, L('เรียงจากมากไปน้อย', 'largest first'))), c.newestAll ? esc(c.newestAll) : '']});
  }
  const parent = parentOf(at), up = parent ? c.readings.of(parent, group, year).share : null, size = share(r.share).replace(/^[+−]/, '');
  const same = parent && Number.isFinite(up) ? L(`${esc(c.areas.name(parent))}ช่วงเดียวกัน ${share(up)}`, `${esc(c.areas.name(parent))} over the same years: ${share(up)}`) : '';
  const rank = esc(rankText(c, id => c.readings.of(id, group, year).share, L('เรียงจากเพิ่มมากไปลดมาก', 'from the largest gain')));
  if (ahead) {
    if (c.changed) return card({eyebrow: `${yearsWord(year)} · ${spanText(year)}`, tag: projectedTag(), number: share((c.changed / r.before - 1) * 100), headline: esc(scenarioText(c.outlook, [c.changed], [r.after], c.setting, LANG_ID).replace(december(SPAN.last), december(year))), copy: [esc(untestedText(LANG_ID))]});
    const range = r.range ? withPeople(aboutText(r.range, LANG_ID)) : '';
    const headline = r.clear === false ? L(`${who}น่าจะใกล้เคียงวันนี้ ราว ${withPeople(amount(r.after, true))} จึงยังบอกไม่ได้ว่าจะเพิ่มหรือลด`, `${who}: about ${amount(r.after, true)}, too close to today to say whether they will rise or fall`)
      : L(`${who}จะ${r.change < 0 ? 'เหลือ' : 'เพิ่มเป็น'}ราว ${withPeople(amount(r.after, true))} จาก ${withPeople(amount(r.before, false))}`, `${who} ${r.change < 0 ? 'down' : 'up'} ${size} to about ${amount(r.after, true)}, from ${amount(r.before, false)}`);
    return card({eyebrow: `${yearsWord(year)} · ${spanText(year)}`, tag: projectedTag(), number: share(r.share), headline: esc(headline), copy: [
      range ? L(`ค่าจริงน่าจะอยู่ในช่วง ${esc(range)}`, `The actual figure is likely to be within ${esc(range)}`) : '', [same, rank].filter(Boolean).join(' · '),
      r.jumped ? L(`<b>ใช้ด้วยความระวัง</b> ทะเบียนของพื้นที่นี้เคยเปลี่ยนเกิน 3% ในปีเดียว ตัวเลขจึงคลาดได้มากกว่าที่อื่น`, `<b>Use with care:</b> the register here moved over 3% in one year, so the figure can miss by more than elsewhere`) : '']});
  }
  const left = c.years.seams(at).filter(s => year < s.before), apart = left.map(s => L(`นับเฉพาะส่วนที่มีข้อมูลทั้งสองปี ไม่รวม${partsText(c, s)} ซึ่งข้อมูลในระบบ CityMETER เริ่มนับเมื่อ ${december(s.before)}`, `Counts what has figures at both ends, without ${partsText(c, s)}, which CityMETER's data counts from ${december(s.before)}`));
  return card({eyebrow: `${yearsWord(year)} · ${spanText(year)} · ${L('วัดจริง', 'measured')}`, number: share(r.share), headline: r.change === 0 ? L(`${who}เท่าเดิม ${num(r.after)} คน`, `${who}: no change, ${num(r.after)}`)
    : esc(L(`${who}${r.change < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${num(Math.abs(r.change))} คน ${r.change < 0 ? 'เหลือ' : 'เป็น'} ${num(r.after)} คน`, `${who} ${r.change < 0 ? 'down' : 'up'} by ${num(Math.abs(r.change))} to ${num(r.after)}`)),
  copy: [[same, rank].filter(Boolean).join(' · '), ...[...apart, ...historyNotes(c, {from: year, seams: false})].map(esc)]});
}

// ---- the areas inside, by direction ----
const ORDER = ['up', 'unclear', 'flat', 'down', 'hidden', 'none'];
const byShare = (a, b) => (b.share ?? -Infinity) - (a.share ?? -Infinity);
function groupsBlock(c) {
  if (!c.children.length || c.year === SPAN.base) return '';
  const lists = Object.fromEntries(ORDER.map(k => [k, []]));
  for (const id of c.children) { const r = c.readings.of(id, c.group, c.year); lists[directionOf(r)].push(r); }
  const noun = c.at === 'TH' ? L('จังหวัด', 'provinces') : insideWord(provinceOf(c.at), c.childLevel), open = lists[c.direction]?.length ? c.direction : '';
  const buttons = ORDER.filter(k => lists[k].length).map(k => `<button type="button" class="co-group" data-action="direction" data-id="${k}" aria-pressed="${k === open}"><span class="co-group-n data-number">${num(lists[k].length)}</span><span class="co-group-word">${ARROW[k] ? `<span aria-hidden="true">${ARROW[k]}</span> ` : ''}${esc(DIRECTION[k])}</span></button>`);
  const list = open ? [...lists[open]].sort(byShare) : [];
  if (open === 'down') list.reverse();
  return `<div class="aha-actions"><p class="co-groups-title">${esc(L(`กดกลุ่มเพื่อดูรายชื่อ${noun}`, `The ${noun} here; press a group to list them`))}</p><div class="co-groups" role="group" aria-label="${esc(noun)}">${buttons.join('')}</div>${open ? `<ol class="co-moves">${list.map(r => moveRow(c, r)).join('')}</ol>` : ''}</div>`;
}
function moveRow(c, r) {
  const ahead = r.kind === 'ahead', d = directionOf(r), counts = r.after === null || r.after === undefined ? (r.before === null ? '' : num(r.before)) : `${num(r.before)} → ${ahead ? num(round3(r.after)) : num(r.after)}`;
  return `<li><button type="button" class="co-move" data-action="open" data-id="${esc(r.at)}"><span class="co-move-name">${c.areas.html(r.at)}</span><span class="co-move-counts data-number">${counts}</span><span class="co-move-change data-number">${ARROW[d] ? `<span class="co-move-arrow" aria-hidden="true">${ARROW[d]}</span>` : ''}${r.share === undefined || r.share === null ? esc(DIRECTION[d]) : esc(share(r.share))}</span></button></li>`;
}

// ---- the four age groups ----
function tiles(c) {
  const ahead = isModelled(c.year), all = c.readings.of(c.at, 'tot', SPAN.base).value;
  return `<div class="outlook-tiles" role="group" aria-label="${L('ช่วงอายุ กดเพื่อเปลี่ยนแผนที่และตัวเลขทั้งหน้า', 'Age groups: press one to change the map and every figure')}">${GROUPS.map((g, i) => {
    const r = c.readings.of(c.at, g, c.year), changed = c.changedRow?.[i] ?? null;
    let figure, note = '';
    if (r.kind === 'count') { figure = `<strong>${esc(compact(r.value, false))}</strong>`; note = g === 'tot' ? L('คน', 'people') : `${fixed(r.value / all * 100, 1, LANG_ID)}%`; }
    else if (r.change === undefined) { figure = `<strong>${r.before === null || r.before === undefined ? '–' : esc(compact(r.before, false))}</strong>`; note = r.state === 'no_data' ? L('ไม่มีข้อมูล', 'no data') : L('ไม่แสดงประมาณการ', 'no projection'); }
    else {
      const to = changed ?? r.after;
      figure = `<span class="tile-from">${esc(compact(r.before, false))}</span> <span class="tile-arrow" aria-hidden="true">→</span><span class="sr-only">${L(' เป็น ', ' to ')}</span> <strong>${esc(compact(to, ahead))}</strong>`;
      note = share((to / r.before - 1) * 100);
    }
    return `<button type="button" class="tile" data-action="group" data-id="${g}" aria-pressed="${g === c.group}"><span class="tile-name">${esc(GROUP_WORDS[g].tile)}</span><span class="tile-figure data-number">${figure}</span><span class="tile-change data-number">${esc(note)}</span></button>`;
  }).join('')}</div>${olderPerChild(c)}`;
}
/** People aged 60 and over for each child under 15: the shift of the ages in one figure, on the same Decembers as the tiles. */
function olderPerChild(c) {
  const [old, child] = ['g60', 'g0_14'].map(g => c.readings.of(c.at, g, c.year)), per = (a, b) => (a > 0 && b > 0 ? fixed(a / b, 1, LANG_ID) : null);
  if (old.kind === 'count') { const now = per(old.value, child.value), all = c.at === 'TH' ? null : per(c.readings.of('TH', 'g60', SPAN.base).value, c.readings.of('TH', 'g0_14', SPAN.base).value);
    return now ? `<p class="tiles-note">${L(`ต่อเด็ก 1 คน มีคนอายุ 60 ปีขึ้นไป <b>${now}</b> คน${all ? ` (ประเทศไทย ${all})` : ''}`, `<b>${now}</b> people aged 60 and over for each child under 15${all ? ` (Thailand ${all})` : ''}`)}</p>` : ''; }
  const ahead = old.kind === 'ahead', from = per(old.before, child.before), to = per(c.changedRow?.[GROUPS.indexOf('g60')] ?? old.after, c.changedRow?.[GROUPS.indexOf('g0_14')] ?? child.after);
  if (!from || !to || old.change === undefined || child.change === undefined) return '';
  return `<p class="tiles-note">${L(`ต่อเด็ก 1 คน มีคนอายุ 60 ปีขึ้นไป ${from} คน → <b>${ahead ? 'ราว ' : ''}${to}</b> คน`, `People aged 60 and over for each child under 15: ${from} → <b>${ahead ? 'about ' : ''}${to}</b>`)}</p>`;
}

// ---- the years, measured and projected ----
function yearsSection(c) {
  const o = c.outlook;
  if (!o) return '';
  const title = L(`${GROUP_WORDS[c.group].tile} ปีต่อปี`, `${GROUP_WORDS[c.group].tile}, every December`), notes = historyNotes(c, isModelled(c.year) || c.year === SPAN.base ? {} : {from: SPAN.base});
  return section(title, `${outlookChart(o, {changed: c.changedSeries, newest: c.newest, lang: LANG_ID, year: c.year})}
<details class="trend-table-fold"><summary>${L('ดูเป็นตาราง', 'View as a table')}</summary>${outlookTable(o, {changed: c.changedSeries, lang: LANG_ID})}</details>`, {id: 'years', note: notes.map(esc).join(' · ')});
}

// ---- what makes the group change ----
function whySection(c) {
  const {at, group, year} = c;
  if (year === SPAN.base || c.changedSeries) return '';   // the flows are those of the recommended setting
  const [from, to] = isModelled(year) ? [SPAN.base, year] : [year, SPAN.base], before = c.years.ages(at, from), after = isModelled(year) ? c.years.ages(at, to) : c.years.baseAges(at, year), ahead = isModelled(year);
  if (!before || !after) return '';
  const n = to - from, [lo, hi] = GROUP_AGES[group], x = flows(before, after, n, [lo, hi]), will = L(ahead ? 'จะ' : '', '');
  const rows = [
    {v: x.joins, name: x.newborn ? L(`เด็กที่${ahead ? 'จะเกิดในอีก' : 'เกิดในช่วง'} ${n} ปี${ahead ? '' : 'นี้'}`, `Children born in the ${n} years`) : L(`คนที่${will}อายุครบ ${lo} ปี`, `People who turn ${lo}`),
      sub: x.newborn ? '' : L(`${ahead ? 'วันนี้' : `เมื่อ ${december(from)} `}อายุ ${lo - n}–${lo - 1} ปี`, `aged ${lo - n}–${lo - 1} ${ahead ? 'today' : `in ${december(from)}`}`)},
    ...(x.leaves ? [{v: -x.leaves, name: L(`คนที่${will}อายุเกิน ${hi} ปี`, `People who grow past ${hi}`), sub: L(`${ahead ? 'วันนี้' : `เมื่อ ${december(from)} `}อายุ ${hi - n + 1}–${hi} ปี`, `aged ${hi - n + 1}–${hi} ${ahead ? 'today' : `in ${december(from)}`}`)}] : []),
    {v: x.stays, name: group === 'tot' ? L('คนเดิม เปลี่ยนสุทธิ', 'People already registered, net') : L('คนที่ยังอยู่ในวัยนี้ เปลี่ยนสุทธิ', 'People who stay in the group, net'), sub: L('เสียชีวิต ย้ายเข้า–ออก และแก้ทะเบียน', 'deaths, moves in and out, corrections')},
  ];
  const {top, style} = halves(rows.map(r => r.v)), total = rows.reduce((s, r) => s + r.v, 0);
  const bar = v => `<span class="cmp-track" aria-hidden="true"><span class="cmp-half cmp-neg">${v < 0 ? `<i style="width:${Math.max(1, -v / top.neg * 100).toFixed(1)}%"></i>` : ''}</span><span class="cmp-half cmp-pos">${v > 0 ? `<i style="width:${Math.max(1, v / top.pos * 100).toFixed(1)}%"></i>` : ''}</span></span>`;
  const say = ahead ? L('ราว ', 'about ') : '';
  // How much of the answer is already in the register: the people of the group who are alive at the base.
  const certain = ahead ? (() => { let known = 0, whole = 0; for (let a = lo; a <= hi; a++) { whole += after[a]; if (a >= n) known += after[a]; } return known / whole * 100; })() : null;
  const sure = certain === null ? '' : certain >= 99.95 ? L('ทุกคนในกลุ่มนี้มีชื่อในทะเบียนอยู่แล้ววันนี้ ส่วนที่ต้องคาดคือการเสียชีวิตและการย้าย', 'Everyone in this group is in the register today; what is projected is deaths and moves.')
    : L(`${fixed(certain, 0, LANG_ID)}% ของคนกลุ่มนี้ใน ${december(to)} มีชื่อในทะเบียนอยู่แล้ววันนี้ ที่เหลือคือเด็กที่ยังไม่เกิด ซึ่งเป็นส่วนที่ไม่แน่นอนที่สุด`, `${fixed(certain, 0, LANG_ID)}% of this group in ${december(to)} are in the register today; the rest are children not born yet, the least certain part.`);
  return section(L('จำนวนเปลี่ยนเพราะอะไร', 'What changes the number'), `<ul class="why-list" style="${style}">${rows.map(r => `<li><span class="why-name">${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>${bar(r.v)}<span class="why-value data-number">${esc(signedPeople(r.v, ahead))}</span></li>`).join('')}
<li class="why-total"><span class="why-name">${L('รวม', 'Together')}</span><span></span><span class="why-value data-number">${say}${esc(signedPeople(total, ahead))}</span></li></ul>${sure ? `<p class="hint">${sure}</p>` : ''}${ahead ? `<p class="section-actions"><button type="button" class="btn" data-action="tray" data-id="method">${L('ดูวิธีคาดการณ์ทีละขั้น', 'See the method step by step')}</button><button type="button" class="btn" data-action="tray" data-id="history">${L('ดูว่าที่ผ่านมาคลาดไปเท่าไร', 'See how far it missed before')}</button></p>` : ''}`);
}

// ---- generations ----
function generationsSection(c) {
  const series = generationSeries(c.years, c.at);
  const chart = generationLines({series, year: c.year, seams: c.years.seams(c.at)});
  if (!chart) return '';
  const [from, to] = isModelled(c.year) ? [SPAN.base, c.year] : c.year === SPAN.base ? [2020, SPAN.base] : [c.year, SPAN.base], ahead = isModelled(to);
  const last = ahead ? null : c.years.baseGenerations(c.at, from);
  const moves = c.years.generations.map((id, g) => { const a = series[id][from - SPAN.first], b = ahead ? series[id][to - SPAN.first] : last?.[g] ?? null; return a === null || b === null || !a ? null : {id, d: b - a, p: (b / a - 1) * 100}; }).filter(Boolean);
  const fall = [...moves].sort((a, b) => a.d - b.d)[0], grown = moves.filter(m => m.d > 0 && !['alpha', 'beta'].includes(m.id)).sort((a, b) => b.d - a.d)[0], say = [];
  if (fall?.d < 0) say.push(L(`${generationName(fall.id)} ${ahead ? 'จะลดลงมากที่สุด ราว' : 'ลดลงมากที่สุด'} ${num(Math.abs(ahead ? round3(fall.d) : fall.d))} คน (${share(fall.p)})`, `${generationName(fall.id)} ${ahead ? 'is set to fall most, by about' : 'fell most, by'} ${num(Math.abs(ahead ? round3(fall.d) : fall.d))} (${share(fall.p)})`));
  if (grown) say.push(L(`${generationName(grown.id)} ${ahead ? 'จะเพิ่ม ราว' : 'เพิ่มขึ้น'} ${num(ahead ? round3(grown.d) : grown.d)} คน เพราะมีคนย้ายเข้าทะเบียนมากกว่าย้ายออก`, `${generationName(grown.id)} ${ahead ? 'is set to grow by about' : 'grew by'} ${num(ahead ? round3(grown.d) : grown.d)}, as more people join the register here than leave it`));
  const parent = parentOf(c.at) === 'TH' ? 'TH' : provinceOf(c.at), best = c.at === 'TH' ? null : cohortCard(c.years, c.at, parent).best;
  const more = best && best.quotient >= 1.095 ? `<p class="hint">${L(`${generationName(best.id)} (${esc(bornText(best.born))}) มีสัดส่วนที่นี่สูงเป็น ${fixed(best.quotient, 2, LANG_ID)} เท่าของทั้ง${parent === 'TH' ? 'ประเทศ' : 'จังหวัด'} ณ ${december(SPAN.base)}`,
    `${generationName(best.id)} (${esc(bornText(best.born))}) holds ${fixed(best.quotient, 2, LANG_ID)} times its share in ${parent === 'TH' ? 'Thailand' : 'the province'}, ${december(SPAN.base)}`)}</p>` : '';
  return section(L('คนแต่ละรุ่น ปีต่อปี', 'Each generation, year by year'), `${say.length ? `<p class="section-lead">${say.join(' · ')}</p>` : ''}${chart}${more}
<p class="section-actions"><button type="button" class="btn primary" data-action="tray" data-id="generations">${L('เปิดภาพรายรุ่น ปีต่อปี', 'Open the generations, year by year')}</button></p>`, {id: 'generations'});
}

// ---- who gains and who loses most ----
function moversSection(c) {
  if (!c.children.length) return '';
  const ahead = isModelled(c.year), noun = c.at === 'TH' ? L('จังหวัด', 'provinces') : insideWord(provinceOf(c.at), c.childLevel);
  const levels = kindOf(c.at) === 'province' ? `<div class="trend-chips movers-levels" role="group" aria-label="${L('ระดับพื้นที่', 'Area level')}">${['district', 'subdistrict'].map(id => `<button type="button" class="trend-chip" data-action="by" data-id="${id}" aria-pressed="${id === c.childLevel}">${esc(insideWord(c.at, id))}</button>`).join('')}</div>` : '';
  const all = `<p class="section-actions"><button type="button" class="btn" data-action="tray" data-id="areas">${L('เปรียบเทียบทุกพื้นที่', 'Compare every area')}</button></p>`;
  if (c.year === SPAN.base) {
    const rows = c.children.map(id => ({id, v: c.readings.of(id, c.group, SPAN.base).value})).filter(r => r.v !== null).sort((a, b) => b.v - a.v), top = rows[0]?.v || 1;
    return section(L(`${noun}ที่มี${GROUP_WORDS[c.group].who}มากที่สุด`, `The ${noun} with the most ${GROUP_WORDS[c.group].who}`), `${levels}<ol class="bar-list">${rows.slice(0, 8).map(r => `<li><button type="button" class="bar-row" data-action="open" data-id="${esc(r.id)}"><span class="bar-name">${c.areas.html(r.id)}</span><span class="bar-track"><span class="bar-fill" style="width:${(r.v / top * 100).toFixed(1)}%"></span></span><span class="bar-value data-number">${num(r.v)}</span></button></li>`).join('')}</ol>${all}`);
  }
  const rows = c.children.map(id => c.readings.of(id, c.group, c.year)).filter(r => r.change !== undefined).map(r => ({id: r.at, name: c.areas.html(r.at), base: r.before, value: r.after, moved: r.jumped && ahead, unsure: ahead && r.clear === false}));
  if (!rows.length) return section(L('ที่ไหนเพิ่มและลดมากที่สุด', 'Where the number rises and falls most'), `${levels}<p class="hint">${L('ไม่มีพื้นที่ย่อยที่แสดงได้ เพราะทะเบียนเปลี่ยนเร็วผิดปกติ หรือมีคนน้อยเกินไป', 'No area inside can be shown: the register changed unusually fast, or there are too few people.')}</p>`);
  const ranked = moversOf(rows), hidden = c.children.length - rows.length;
  const notes = [L('เรียงตามจำนวนคน ไม่ใช่ร้อยละ', 'Ordered by people, not by percentage'), hidden ? L(`ไม่รวม ${num(hidden)} พื้นที่ที่ไม่แสดง`, `${num(hidden)} areas without a figure are left out`) : '',
    [...ranked.up, ...ranked.down].some(r => r.moved) ? L('† ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียว คลาดได้มาก', '† its register moved over 3% in one year, so it can miss by a lot') : ''];
  return section(L('ที่ไหนเพิ่มและลดมากที่สุด', 'Where the number rises and falls most'), `${levels}<div class="movers-grid">${moversHtml(ranked, LANG_ID, ahead)}</div>${all}`, {note: notes.filter(Boolean).join(' · '), id: 'movers'});
}

// ---- folded: another assumption · how sure · pyramid · months ----
function assumeFold(c) {
  if (!isModelled(c.year) || c.outlook?.status !== 'projected') return '';
  const {mig, births} = c.setting, choice = (name, value, on, text, small = '') => `<label><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''}><span><b>${text}</b>${small ? `<small>${small}</small>` : ''}</span></label>`;
  const now = L('ค่าที่แนะนำ', 'recommended');
  const body = `<div class="assume"><div class="assume-choices">${c.at === 'TH' ? '' : `<fieldset id="assume-mig"><legend>${L('การย้ายเข้า–ออกสุทธิ', 'Net migration')}</legend>${choice('mig', 'none', mig === 'none', L('ไม่มีเลย', 'None'))}${choice('mig', 'now', mig === 'now', L('เท่าช่วงที่ผ่านมา', 'As in recent years'), now)}${choice('mig', 'more', mig === 'more', L('1.5 เท่า', '1.5 times'))}</fieldset>`}
<fieldset id="assume-births"><legend>${L('อัตราเกิด', 'Birth rate')}</legend>${choice('births', 'trend', births === 'trend', L('ตามแนวโน้มเดิม แต่ช้าลงทุกปี', 'Recent trend, slowing each year'), now)}${choice('births', 'flat', births === 'flat', L('คงที่เท่าตอนนี้', 'As it is now'))}</fieldset></div>
<p class="hint">${c.changedSeries ? L('ตัวเลขและกราฟด้านบนใช้สมมติฐานนี้แล้ว แผนที่ อันดับ และภาพรายรุ่นยังใช้ค่าที่แนะนำ', 'The figures and the chart above use this assumption. The map, the rankings and the generations keep the recommended one.')
    : c.at === 'TH' ? L('ระดับประเทศปรับได้เฉพาะอัตราเกิด', 'For the country only the birth rate can be changed.') : L('ลองดูว่าคำตอบเปลี่ยนไปแค่ไหน ถ้าการย้ายหรือการเกิดไม่เป็นอย่างที่คาด', 'See how far the answer moves if migration or births turn out differently.')}</p>
${c.changedSeries ? `<p><button type="button" class="btn" data-action="assume-reset">${L('กลับไปใช้ค่าที่แนะนำ', 'Back to the recommended setting')}</button></p>` : ''}</div>`;
  return fold('assume', L('ลองเปลี่ยนสมมติฐาน', 'Try another assumption'), body, c.folds.assume || Boolean(c.changedSeries));
}
function sureFold(c) {
  const o = c.outlook;
  if (!isModelled(c.year) || o?.status !== 'projected') return '';
  const warn = cautions(o, c.index, LANG_ID).map(x => `<p class="outlook-caution">${esc(x.text)}</p>`).join(''), check = newestText(o, c.newest?.month ?? '', c.newest?.value ?? null, LANG_ID);
  return fold('sure', L('แม่นแค่ไหน', 'How sure'), `<p>${esc(sureText(o, LANG_ID))}</p>${check ? `<p>${esc(check)}</p>` : ''}${warn}
<p class="hint">${L('นับคนที่มีอายุในทะเบียน จึงน้อยกว่ายอดทะเบียนทั้งหมด ซึ่งรวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนระหว่างย้าย', 'Counts people with an age in the register, fewer than the register\'s total, which also holds non-Thai nationals, the central house register and people moving.')}</p>`, c.folds.sure);
}
const lazyFold = (c, id, title) => fold(id, title, `<div id="${id}-body" class="fold-wait"><p class="hint">${L('กำลังโหลด…', 'Loading…')}</p></div>`, c.folds[id]);

// ---- the whole panel ----
export function sourceLine(c) {
  const sub = kindOf(c.at) === 'subdistrict' || c.childLevel === 'subdistrict', read = sub ? c.index.source.retrievedTo : c.doc?.source.retrievedAt, ahead = isModelled(c.year);
  return `<p class="provenance"><strong>${L('ที่มา', 'Source')}</strong> ${L('Population · ทะเบียนราษฎร ผ่าน CityMETER production', 'Population · civil registration via CityMETER production')}${read ? ` · ${L('อ่าน', 'read')} ${esc(dateLabel(read, LANG_ID))}` : ''}`
    + ` · ${ahead ? L(`ฐาน ${december(SPAN.base)} แล้วประมาณการ`, `base ${december(SPAN.base)}, then projected`) : esc(spanText(c.year))} · ${L('ขอบเขต', 'boundary:')} ${esc(levelWord(c.at))} ${c.areas.html(c.at)} (CityMETER) · <button type="button" class="link-button" data-action="help" data-id="method">${L('วิธีนับ', 'How it counts')}</button></p>`;
}
export function renderPanel(c) {
  const kind = kindOf(c.at), above = kind === 'district' ? [c.areas.html(provinceOf(c.at))] : kind === 'subdistrict' ? [c.areas.html(parentOf(c.at), {word: true}), c.areas.html(provinceOf(c.at))] : [];
  return [
    kind === 'country' ? '' : `<header class="li-head place-head"><p class="eyebrow">${[esc(levelWord(c.at)), ...above].join(' · ')}</p><h2>${c.areas.html(c.at, {word: kind === 'district' || kind === 'subdistrict'})}</h2></header>`,
    findingCard(c), tiles(c), yearsSection(c), whySection(c), generationsSection(c), moversSection(c),
    `<div class="folds">${assumeFold(c)}${sureFold(c)}${lazyFold(c, 'pyramid', L('พีระมิดอายุและเพศ', 'Age-sex pyramid'))}${lazyFold(c, 'monthly', L('จำนวนคนรายเดือน ตั้งแต่ ม.ค. 2556', 'People by month since Jan 2013'))}</div>`,
    `<p class="hint">${L('นับตามที่อยู่ในทะเบียนบ้าน ไม่ใช่คนที่อาศัยอยู่จริง ลูกค้า หรือคนเดินผ่าน', 'Counts follow the house register: not who actually lives here, nor customers or passers-by.')}</p>`,
    actionBar({kind, place: kind === 'country' || kind === 'province' ? '' : `${c.areas.name(c.at, {word: true})}${kind === 'subdistrict' ? ` ${c.areas.name(parentOf(c.at), {word: true})}` : ''}`, province: kind === 'country' ? '' : c.areas.name(provinceOf(c.at)), group: c.group}),
    sourceLine(c),
  ].filter(Boolean).join('');
}
