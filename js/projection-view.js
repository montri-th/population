/**
 * Population · what the page says about the coming five years: the first finding, the four groups, the chart, how sure it
 * is, a changed assumption and the areas that gain and lose most. Text and marks only; js/app.js loads the files.
 *
 *   provinces, districts and the country   the published files of Administrative Area (citymeter-projection/1), as they are
 *   subdistricts                           data/projection/<PROVINCE>.json, with the band of the class each one belongs to
 *
 * Rules: every projected figure stands under «ประมาณการ» / “Projection” and is drawn dashed; it is printed to three
 * significant figures, a measured one in full; nothing after the last tested year; a changed assumption shows the
 * recommended line as its reference and no band; an area whose class misses the test says so and shows no figure.
 */
import {axisY, FRAME, gridSvg, hitsSvg, numberText, periodLabel, plotAttrs, TIP_HTML, yAxisHtml} from './shell/trend.js';
import {GROUPS, groupsOf, isRecommended, kindOf, scenario} from './projection-model.js';
import {DELTA} from './scales.js';

export const PUBLISHED_SCHEMA = 'citymeter-projection/1';
export const GROUP_OF = Object.freeze({population: 'tot', 'population-age-0-14': 'g0_14', 'population-age-15-59': 'g15_59', 'population-age-60-plus': 'g60'});
export const MEASURE_OF = Object.freeze(Object.fromEntries(Object.entries(GROUP_OF).map(([m, g]) => [g, m])));
/** Short names of the groups: the label of a tile, and how a sentence names the people. */
const NAMES = {
  tot: ['ทุกอายุ', 'All ages', 'คน', 'people'],
  g0_14: ['เด็ก 0–14 ปี', 'Aged 0–14', 'เด็ก', 'children'],
  g15_59: ['วัยทำงาน 15–59 ปี', 'Working age 15–59', 'คนวัยทำงาน', 'people of working age'],
  g60: ['60 ปีขึ้นไป', '60 and over', 'คนอายุ 60 ปีขึ้นไป', 'people aged 60 and over'],
};
/** Bangkok has เขต and แขวง where the other provinces have อำเภอ and ตำบล; the tested sets hold both. */
export const thaiLevels = at => (at.startsWith('BKK') ? {district: 'เขต', districts: 'เขตและอำเภอ', subdistrict: 'แขวง', subdistricts: 'แขวงและตำบล'}
  : {district: 'อำเภอ', districts: 'อำเภอ', subdistrict: 'ตำบล', subdistricts: 'ตำบล'});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const pick = (lang, th, en) => (lang === 'en' ? en : th);

export const MIGRATION = Object.freeze({none: 0, now: 1, more: 1.5});
export const BIRTHS = Object.freeze({trend: 0.9, flat: 0});
/** The page's state → the model's setting; an unknown word is the recommended one. */
export const settingOf = ({mig, births} = {}) => ({k: MIGRATION[mig] ?? MIGRATION.now, phi: BIRTHS[births] ?? BIRTHS.trend});
/** In the address: mig=0 | 150 (percent of recent net migration) · births=flat. The recommended setting writes nothing. */
const MIG_IN_ADDRESS = {none: '0', more: '150'};
export const readSetting = params => ({
  mig: Object.keys(MIG_IN_ADDRESS).find(k => MIG_IN_ADDRESS[k] === params.get('mig')) ?? 'now',
  births: params.get('births') === 'flat' ? 'flat' : 'trend',
});
export function writeSetting(params, {mig, births}) {
  if (MIG_IN_ADDRESS[mig]) params.set('mig', MIG_IN_ADDRESS[mig]);
  if (births === 'flat') params.set('births', 'flat');
}

// ---- figures ----
/** Three significant figures: a projection is not precise to the person. */
export function round3(v) {
  if (!Number.isFinite(v) || v === 0) return v;
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v))) - 2);
  return Math.round(v / unit) * unit;
}
/** A column of figures keeps the same number of decimals. */
export const fixed = (v, digits, lang) => new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'th-TH', {minimumFractionDigits: digits, maximumFractionDigits: digits}).format(v);
/** Figures of one line share a scale: millions when the largest is one. */
function scaled(values, lang) {
  const top = Math.max(...values.map(Math.abs));
  if (top < 1e6) return {text: v => numberText(v, lang), word: ''};
  const digits = top >= 1e8 ? 0 : top >= 1e7 ? 1 : 2;
  return {text: v => `${v < 0 ? '−' : ''}${fixed(Math.abs(v) / 1e6, digits, lang)}`, word: pick(lang, ' ล้าน', ' million')};
}
/** “1.70 ล้าน” · “56,700” · a range “1.69–1.72 ล้าน”. */
export function aboutText(values, lang) {
  const list = [values].flat().map(round3), s = scaled(list, lang);
  return list.map(s.text).join('–') + s.word;
}
/** Thai writes the counting word straight after ล้าน. */
export const peopleText = (text, lang) => pick(lang, text.endsWith('ล้าน') ? `${text}คน` : `${text} คน`, `${text} people`);
export function percentText(p, lang) {
  if (!Number.isFinite(p)) return '';
  const digits = Math.abs(p) >= 10 ? 0 : 1, text = fixed(Math.abs(p), digits, lang);
  return `${Number(text) === 0 ? '' : p > 0 ? '+' : '−'}${text}%`;
}
const missText = (v, lang) => `${fixed(v * 100, 1, lang)}%`;

// ---- one area, one group ----
const BANDS_OF = {tot: [0, 21], g0_14: [0, 3], g15_59: [3, 12], g60: [12, 21]};
/** People of a group in a pyramid of 21 five-year bands of men, then of women. */
export function groupOfPyramid(pyramid, group) {
  if (!pyramid) return null;
  const [from, to] = BANDS_OF[group];
  let n = 0;
  for (let i = from; i < to; i++) n += pyramid[i] + pyramid[i + 21];
  return n;
}

export const bandOf = (value, q) => [value / (1 + q), value / (1 - q)];

/**
 * What the page knows about one area and group:
 *   {status: 'projected', history, months, years, value, low, high, tested, klass, special, moved}
 *   {status: 'withheld' | 'totalOnly', …} when the class misses the test, or the place is too small for age groups
 * index: data/projection/TH.json · doc: the published file · file: data/projection/<PROVINCE>.json · area: the subdistrict
 * in data/subdistricts, with `snapshots` its pyramid months
 */
export function outlookOf({index, doc, file, area, snapshots}, at, group) {
  const kind = kindOf(at), years = index.time.projection, thai = thaiLevels(at);
  if (kind !== 'subdistrict') {
    const s = doc?.areas?.[at]?.[group];
    if (!s || doc.schema !== PUBLISHED_SCHEMA || doc.state !== 'modelled' || s.projection.length !== years.length) return null;
    return {status: 'projected', kind, thai, group, history: s.history, months: doc.time.history, years,
      value: s.projection.map(r => r[0]), low: s.projection.map(r => r[1]), high: s.projection.map(r => r[2]),
      tested: index.tested[kind === 'country' ? 'province' : kind][group], moved: index.districtMoves.districts[at] ?? null};
  }
  const own = file?.areas?.[at];
  if (!own || !area) return null;
  const months = snapshots.filter(m => m.endsWith('-12') && m >= '2017');
  const klass = index.classes[own.k];
  const common = {kind, thai, group, months, years, history: months.map(m => groupOfPyramid(area.pyr[snapshots.indexOf(m)], group)), klass, special: own.f ?? null,
    tested: index.tested[klass.id][group], change: own.u ?? null};
  if (!own.v) return {status: 'withheld', ...common};
  const g = GROUPS.indexOf(group);
  if (!own.v[g]) return {status: 'totalOnly', ...common};
  const q = index.bands[group][own.k];
  return {status: 'projected', ...common, value: own.v[g], low: own.v[g].map((v, h) => bandOf(v, q[h])[0]), high: own.v[g].map((v, h) => bandOf(v, q[h])[1]),
    small: own.v.length === 1};
}

/** The area under another setting: people by December and group, or null at the recommended one. */
export const changedRows = (index, file, at, set) => (isRecommended(set) ? null : groupsOf(scenario(index, file, at, set)));

// ---- words ----
export const projectionWord = lang => pick(lang, 'ประมาณการ', 'Projection');
const last = list => list[list.length - 1];

/** The first finding: people in the last projected December, its range and the change from the last measured December. */
export function findingText(o, lang) {
  const base = last(o.history), v = last(o.value), lo = last(o.low), hi = last(o.high);
  const end = periodLabel(last(o.years), lang), start = periodLabel(last(o.months), lang);
  const [, , th, en] = NAMES[o.group];
  const about = peopleText(aboutText(v, lang), lang), range = aboutText([lo, hi], lang);
  const who = o.group === 'tot' ? about : pick(lang, `${th}ราว ${peopleText(aboutText(v, lang), lang)}`, `${aboutText(v, lang)} ${en}`);
  if (lo <= base && base <= hi) {
    return pick(lang, `${end} คาดว่าจะมี${o.group === 'tot' ? `ราว ${about}` : who} (ช่วง ${range}) ใกล้เคียง ${numberText(base, lang)} คนเมื่อ ${start} จนยังบอกไม่ได้ว่าจะเพิ่มหรือลด`,
      `${end}: about ${who} (range ${range}), too close to the ${numberText(base, lang)} of ${start} to say whether it will rise or fall`);
  }
  const change = peopleText(aboutText(Math.abs(v - base), lang), lang), share = percentText((v / base - 1) * 100, lang).replace(/^[+−]/, '');
  const down = v < base;
  return pick(lang, `${end} คาดว่าจะ${down ? 'เหลือ' : 'มี'}${o.group === 'tot' ? `ราว ${about}` : who} (ช่วง ${range}) ${down ? 'ลดลง' : 'เพิ่มขึ้น'}ราว ${change} หรือ ${share} จาก ${start}`,
    `${end}: about ${who} (range ${range}), ${change.replace(/ people$/, '')} or ${share} ${down ? 'fewer' : 'more'} than in ${start}`);
}

const SETTING_TEXT = {
  mig: {none: ['ไม่มีการย้ายเข้า–ออกสุทธิ', 'there is no net migration'], more: ['การย้ายเข้า–ออกสุทธิเป็น 1.5 เท่าของช่วงที่ผ่านมา', 'net migration is 1.5 times that of recent years']},
  births: {flat: ['อัตราเกิดคงที่เท่าตอนนี้', 'the birth rate stays as it is now']},
};
/** The finding of a changed assumption: what is assumed, the figure, and its distance from the recommended one. */
export function scenarioText(o, values, reference, {mig, births}, lang) {
  const parts = [SETTING_TEXT.mig[mig], SETTING_TEXT.births[births]].filter(Boolean).map(t => t[lang === 'en' ? 1 : 0]);
  const v = last(values), d = v - last(reference), near = Math.abs(d) < 0.5;
  const end = periodLabel(last(o.years), lang), [, , th, en] = NAMES[o.group];
  const about = peopleText(aboutText(v, lang), lang);
  const more = peopleText(aboutText(Math.abs(d), lang), lang);
  return pick(lang, `ถ้า${parts.join('และ')} ${end} จะมี${o.group === 'tot' ? '' : th}ราว ${about} ${near ? 'เท่ากับค่าที่แนะนำ' : `${d < 0 ? 'น้อยกว่า' : 'มากกว่า'}ค่าที่แนะนำราว ${more}`}`,
    `If ${parts.join(' and ')}, ${end}: about ${o.group === 'tot' ? about : `${aboutText(v, lang)} ${en}`}, ${near ? 'the same as the recommended figure' : `${more} ${d < 0 ? 'fewer' : 'more'} than the recommended figure`}`);
}
export const untestedText = lang => pick(lang, 'ยังไม่ได้ทดสอบย้อนหลังกับสมมติฐานนี้ จึงไม่มีแถบความคลาดเคลื่อน', 'This assumption has not been tested on past years, so it has no error band.');

const sizeText = (klass, lang) => (klass.from === 0 ? pick(lang, `ไม่ถึง ${numberText(klass.to, lang)} คน`, `under ${numberText(klass.to, lang)} people`)
  : klass.to === null ? pick(lang, `${numberText(klass.from, lang)} คนขึ้นไป`, `${numberText(klass.from, lang)} people or more`)
    : pick(lang, `${numberText(klass.from, lang)}–${numberText(klass.to - 1, lang)} คน`, `${numberText(klass.from, lang)}–${numberText(klass.to - 1, lang)} people`));

/** Which tested areas this one is read against. */
function peersText(o, lang) {
  if (o.kind === 'country' || o.kind === 'province') return pick(lang, 'จังหวัด', 'provinces');
  if (o.kind === 'district') return pick(lang, o.thai.districts, 'districts');
  if (o.klass.id === 'sp') return pick(lang, `${o.thai.subdistricts}ที่มีชายวัย 19–23 ปีมากผิดปกติ`, 'subdistricts with unusually many men aged 19–23');
  return pick(lang, `${o.thai.subdistricts}ที่มี${o.klass.from === 0 ? '' : ' '}${sizeText(o.klass, lang)}`, `subdistricts of ${sizeText(o.klass, lang)}`);
}
/** How sure: the misses of the back-test in plain words. */
export function sureText(o, lang) {
  const half = missText(o.tested.mdape, lang), nine = missText(o.tested.p90, lang), who = peersText(o, lang), country = o.kind === 'country';
  return pick(lang, `ทดสอบกับปีที่รู้ผลแล้ว ล่วงหน้า 5 ปี ครึ่งหนึ่งของ${who}${o.klass ? ' ' : ''}คลาดไม่เกิน ${half} และ 9 ใน 10 ไม่เกิน ${nine}${country ? ' ยอดทั้งประเทศใช้ช่วงคลาดเคลื่อนของจังหวัด' : ''}`,
    `Tested on past years, five years ahead: half of ${who} missed by ${half} or less, and 9 in 10 by ${nine} or less.${country ? " The country takes the provinces' range." : ''}`);
}
/** The newest measured month against the dashed line. */
export function newestText(o, month, value, lang) {
  if (value === null || !(month > last(o.months)) || o.status !== 'projected') return '';
  const e = readAt(o, month) / value - 1, gap = missText(Math.abs(e), lang);
  return pick(lang, `${periodLabel(month, lang)} วัดได้จริง ${numberText(value, lang)} คน ห่างจากเส้นประมาณการ ${gap}`,
    `${periodLabel(month, lang)}: ${numberText(value, lang)} people measured, ${gap} from the projected line.`);
}
/** The projected line read at a month inside its first year. */
function readAt(o, month) {
  const base = last(o.history);
  return base + (o.value[0] - base) * Number(month.slice(5, 7)) / 12;
}

/** Cautions of an area: [{id, text}], most important first. */
export function cautions(o, index, lang) {
  const out = [];
  if (o.moved) {
    const m = index.districtMoves;
    out.push({id: 'moved', text: pick(lang, `ทะเบียนของ${o.thai.district}นี้เปลี่ยนถึง ${missText(o.moved, lang)} ในปีเดียว ${o.thai.districts}แบบนี้เคยคลาดกลางถึง ${missText(m.moved.mdape, lang)} (${o.thai.districts}อื่น ${missText(m.others.mdape, lang)}) ค่าจริงจึงอาจอยู่นอกแถบ`,
      `This district's register moved ${missText(o.moved, lang)} in one year. Districts like this missed by ${missText(m.moved.mdape, lang)} at the median (others ${missText(m.others.mdape, lang)}), so the actual value may fall outside the band.`)});
  }
  if (o.special) {
    out.push({id: 'special', text: pick(lang, `ทะเบียนมีชายวัย 19–23 ปีมากกว่าหญิงวัยเดียวกันผิดปกติ${o.special === 'cycle' ? ' และลดลงเป็นรอบทุก เม.ย. และ ต.ค.' : ''} ถ้ากลุ่มนี้เปลี่ยนขนาด ประมาณการจะคลาดมากกว่า${o.thai.subdistrict}ทั่วไป`,
      `The register holds unusually many men aged 19–23${o.special === 'cycle' ? ', who fall every April and October' : ''}. If that group changes size, the projection will miss by more than elsewhere.`)});
  }
  if (o.small) out.push({id: 'small', text: pick(lang, 'มีคนไม่ถึง 1,000 คน จึงแสดงเฉพาะยอดรวมทุกอายุ และตัวเลขแกว่งได้มาก', 'Fewer than 1,000 people, so only the all-ages total is given, and it can swing widely.')});
  return out;
}
/** Why an area has no projection: its register jumped, and the class it belongs to misses the test. */
export function withheldText(o, index, lang) {
  const t = index.tested.un.tot, limit = missText(index.method.notProjected.yearlyChange, lang), own = o.change >= index.method.notProjected.yearlyChange;
  return pick(lang, `ไม่แสดงประมาณการของ${o.thai.subdistrict}นี้ เพราะ${own ? `คนในทะเบียนเปลี่ยนถึง ${missText(o.change, lang)} ในปีเดียว` : `ทะเบียนของ${o.thai.district}นี้เปลี่ยนเกิน ${limit} ในปีเดียว`} ${o.thai.subdistricts}แบบนี้คลาดกลาง ${missText(t.mdape, lang)} เมื่อทดสอบล่วงหน้า 5 ปี เกินเกณฑ์ 3%`,
    `No projection is shown for this subdistrict: ${own ? `its register moved ${missText(o.change, lang)} in one year` : `its district's register moved more than ${limit} in one year`}. Subdistricts like this missed by ${missText(t.mdape, lang)} at the median five years ahead, over the 3% limit.`);
}

// ---- pieces ----
/** Four tiles: measured base → last projected December, and the change; the pressed one is in the chart. */
export function tilesHtml(list, group, lang) {
  return list.map(o => {
    const [th, en] = NAMES[o.group], base = last(o.history), pressed = o.group === group;
    let figure, change = '';
    if (o.status === 'projected') {
      const s = scaled([base, last(o.value)].map(round3), lang), from = s.word ? s.text(round3(base)) : numberText(base, lang); // measured in full below a million
      const v = o.changed ? last(o.changed) : last(o.value);
      figure = `<span class="tile-from">${esc(from)}</span> <span class="tile-arrow" aria-hidden="true">→</span><span class="sr-only">${pick(lang, ' เป็นราว ', ' to about ')}</span> <strong>${esc(s.text(round3(v)))}</strong>${esc(s.word)}`;
      change = `<span class="tile-change">${esc(percentText((v / base - 1) * 100, lang))}</span>`;
    } else {
      figure = `<strong>${esc(numberText(base, lang))}</strong>`;
      change = `<span class="tile-change">${pick(lang, 'ไม่แสดงประมาณการ', 'no projection')}</span>`;
    }
    return `<button type="button" class="tile" data-group="${o.group}" aria-pressed="${pressed}"><span class="tile-name">${esc(pick(lang, th, en))}</span><span class="tile-figure">${figure}</span>${change}</button>`;
  }).join('');
}

const {W, H, PAD} = FRAME;
/**
 * The chart: Decembers measured (solid line), a rule at the last one, then the projected ones (dashed) on their own ground —
 * over the tested band, or beside the line of a changed assumption. `newest` {month, value} is the newest measured month.
 */
export function outlookChart(o, {changed = null, newest = null, lang}) {
  const hist = o.history, projected = o.status === 'projected', ahead = projected ? o.value : [], n = hist.length + o.years.length;
  const band = projected && !changed;
  const known = hist.filter(v => v !== null);
  const axis = axisY([...known, ...ahead, ...(band ? [...o.low, ...o.high] : []), ...(changed ?? []), ...(newest?.value ? [newest.value] : [])], {integer: true});
  const b = hist.length - 1, x = i => PAD + (i * (W - 2 * PAD)) / (n - 1), {y} = axis;
  const pt = (i, v) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`, line = (values, from) => values.map((v, j) => pt(from + j, v)).join(' ');
  const next = i => b + 1 + i, circle = (i, v) => `<circle class="trend-marker" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"/>`;
  let svg = `<rect class="proj-zone" x="${x(b).toFixed(1)}" y="0" width="${(W - x(b)).toFixed(1)}" height="${H}"/>${gridSvg(axis)}`;
  if (band) svg += `<polygon class="proj-band" points="${pt(b, hist[b])} ${line(o.low, b + 1)} ${o.high.map((v, j) => pt(next(j), v)).reverse().join(' ')}"/>`;
  svg += `<line class="proj-base" x1="${x(b).toFixed(1)}" y1="0" x2="${x(b).toFixed(1)}" y2="${H}"/>`;
  svg += `<g class="trend-s8"><polyline class="trend-line" points="${line(hist, 0)}"/>${hist.map((v, i) => circle(i, v)).join('')}</g>`;
  if (projected) {
    const points = line([hist[b], ...ahead], b);
    svg += `<polyline class="proj-halo" points="${points}"/><polyline class="proj-line" points="${points}"/>`;
  }
  if (changed) {
    svg += `<g class="trend-s2 proj-changed"><polyline class="trend-line" points="${line([hist[b], ...changed], b)}"/>`
      + `${changed.map((v, j) => `<rect class="trend-marker" x="${(x(next(j)) - 3).toFixed(1)}" y="${(y(v) - 3).toFixed(1)}" width="6" height="6"/>`).join('')}</g>`;
  }
  const at = newest ? b + Number(newest.month.slice(5, 7)) / 12 : 0;
  if (newest?.value) svg += `<g class="trend-s8">${circle(at, newest.value)}</g>`;

  const half = (W - 2 * PAD) / (2 * (n - 1)), people = v => peopleText(numberText(v, lang), lang), about = v => pick(lang, `ราว ${peopleText(aboutText(v, lang), lang)}`, `about ${aboutText(v, lang)} people`);
  const cells = hist.map((v, i) => ({a: x(i) - half, b: x(i) + half, tip: [`${periodLabel(o.months[i], lang)} · ${pick(lang, 'วัดจริง', 'measured')}`, v === null ? pick(lang, 'ไม่มีข้อมูล', 'No data') : people(v)]}));
  o.years.forEach((year, j) => {
    if (!projected) return;
    const tip = [`${periodLabel(year, lang)} · ${pick(lang, 'ประมาณการ', 'projected')}`, about(ahead[j])];
    if (band) tip.push(`${pick(lang, 'ช่วง 80%', '80% band')} ${aboutText([o.low[j], o.high[j]], lang)}`);
    if (changed) tip.push(`${pick(lang, 'สมมติฐานที่เปลี่ยน', 'Changed assumption')} ${about(changed[j])}`);
    cells.push({a: x(next(j)) - half, b: x(next(j)) + half, tip});
  });
  if (newest?.value) cells[b + 1]?.tip.push(`${periodLabel(newest.month, lang)} · ${pick(lang, 'วัดจริง', 'measured')} ${people(newest.value)}`);
  const share = `${((x(b) / W) * 100).toFixed(1)}%`;
  const key = (body, text) => `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true">${body}</svg><span>${esc(text)}</span></li>`;
  const swatch = cls => `<polyline class="${cls}" points="2,6 26,6"/>`;
  const legend = [key(`<g class="trend-s8">${swatch('trend-line')}<circle class="trend-marker" cx="14" cy="6" r="3"/></g>`, pick(lang, 'วัดจริง', 'Measured'))];
  if (projected) legend.push(key(swatch('proj-halo') + swatch('proj-line'), changed ? pick(lang, 'ค่าที่แนะนำ', 'Recommended') : pick(lang, 'ประมาณการ', 'Projection')));
  if (band) legend.push(key('<rect class="proj-band" x="2" y="1" width="24" height="10" rx="2"/>', pick(lang, 'ช่วงที่ค่าจริงตก 8 ใน 10 ครั้งเมื่อทดสอบ', 'Where the actual value fell 8 times in 10 when tested')));
  if (changed) legend.push(key(`<g class="trend-s2 proj-changed">${swatch('trend-line')}<rect class="trend-marker" x="11" y="3" width="6" height="6"/></g>`, pick(lang, 'สมมติฐานที่เปลี่ยน', 'Changed assumption')));
  const label = projected ? (changed ? pick(lang, 'กราฟค่าวัดจริงและประมาณการสองสมมติฐาน', 'Measured figures and two projected settings') : findingText(o, lang)) : pick(lang, 'กราฟค่าวัดจริงทุกเดือนธันวาคม', 'Measured figures each December');
  return `<figure class="trend-figure proj-figure"><div class="proj-sides" style="--measured:${share}" aria-hidden="true"><span>${pick(lang, 'วัดจริง', 'Measured')}</span><span>${projected ? projectionWord(lang) : pick(lang, 'ไม่แสดง', 'Not shown')}</span></div>`
    + `<div ${plotAttrs(lang)}>${yAxisHtml(axis, lang)}<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${svg}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `<div class="proj-x" style="--measured:${share}" aria-hidden="true"><span>${esc(periodLabel(o.months[0], lang))}</span><span>${esc(periodLabel(o.months[b], lang))}</span><span>${esc(periodLabel(last(o.years), lang))}</span></div></div>`
    + `<ul class="trend-legend">${legend.join('')}</ul></figure>`;
}

/** The table behind the chart: every measured December in full, then the projected ones to three figures under their own
 * heading, with the band or the other setting. */
export function outlookTable(o, {changed = null, lang}) {
  const t = (th, en) => pick(lang, th, en), projected = o.status === 'projected', wide = projected ? 3 : 2;
  const section = text => `<tr class="proj-section"><th scope="rowgroup" colspan="${wide}">${text}</th></tr>`;
  const measured = o.history.map((v, i) => `<tr><th scope="row">${esc(periodLabel(o.months[i], lang))}</th><td data-state="${v === null ? 'no_data' : 'measured'}"${projected ? ' colspan="2"' : ''}>${v === null ? t('ไม่มีข้อมูล', 'No data') : numberText(v, lang)}</td></tr>`);
  const ahead = !projected ? [] : o.years.map((year, j) => `<tr data-state="modelled"><th scope="row">${esc(periodLabel(year, lang))}</th><td>${numberText(round3(o.value[j]), lang)}</td>`
    + `<td>${changed ? numberText(round3(changed[j]), lang) : [o.low[j], o.high[j]].map(v => numberText(round3(v), lang)).join('–')}</td></tr>`);
  const heads = `<tr class="proj-section"><th scope="rowgroup">${projectionWord(lang)}</th><th scope="col">${changed ? t('ค่าที่แนะนำ', 'Recommended') : t('ราว', 'About')}</th><th scope="col">${changed ? t('สมมติฐานที่เปลี่ยน', 'Changed assumption') : t('ช่วง 80%', '80% band')}</th></tr>`;
  return `<table class="trend-table proj-table"><caption>${t('เดือนธันวาคมของแต่ละปี · คน', 'December of each year · people')}${projected ? t(' · ประมาณการปัดเป็นเลขนัยสำคัญสามตัว', ' · projections rounded to three significant figures') : ''}</caption>`
    + `<tbody>${section(t('วัดจริง', 'Measured'))}${measured.join('')}</tbody>${projected ? `<tbody>${heads}${ahead.join('')}</tbody>` : ''}</table>`;
}

/**
 * Who gains and who loses most by the last projected December. rows: [{id, name (HTML), base, value, moved, unsure}]; people decide the
 * order, the share is beside them. `unsure`: today's figure lies inside the range, so the area may not change at all. Every
 * row opens its area.
 */
export function moversOf(rows, count = 5) {
  const list = rows.map(r => ({...r, change: r.value - r.base})).sort((a, b) => b.change - a.change);
  return {up: list.filter(r => r.change > 0).slice(0, count), down: list.filter(r => r.change < 0).reverse().slice(0, count),
    rising: list.filter(r => r.change > 0 && !r.unsure).length, falling: list.filter(r => r.change < 0 && !r.unsure).length, of: list.length};
}
export function moversHtml({up, down}, lang) {
  const max = Math.max(1, ...[...up, ...down].map(r => Math.abs(r.change)));
  const color = v => DELTA[20 + Math.sign(v) * Math.max(1, Math.round(Math.abs(v) / max * 20))];
  const item = r => `<li><button type="button" class="mover" data-area="${esc(r.id)}"><span class="mover-name">${r.name}${r.moved ? ' †' : ''}${r.unsure ? ` <small>${pick(lang, 'ยังไม่ชัด', 'unclear')}</small>` : ''}</span>`
    + `<span class="mover-track" aria-hidden="true"><span class="mover-bar" style="inline-size:${(Math.abs(r.change) / max * 100).toFixed(1)}%;background-color:${color(r.change)}"></span></span>`
    + `<span class="mover-value">${r.change > 0 ? '+' : '−'}${esc(numberText(round3(Math.abs(r.change)), lang))}</span><span class="mover-share">${esc(percentText(r.change / r.base * 100, lang))}</span></button></li>`;
  const block = (title, list, none) => `<div><h3>${title}</h3>${list.length ? `<ol class="movers">${list.map(item).join('')}</ol>` : `<p class="chart-status">${none}</p>`}</div>`;
  return block(pick(lang, 'เพิ่มมากที่สุด', 'Largest gains'), up, pick(lang, 'ไม่มีพื้นที่ที่คาดว่าจะเพิ่ม', 'No area is projected to gain'))
    + block(pick(lang, 'ลดมากที่สุด', 'Largest losses'), down, pick(lang, 'ไม่มีพื้นที่ที่คาดว่าจะลด', 'No area is projected to lose'));
}

// ---- generations ----
export const COHORT_NAMES = {boomer: 'Baby Boomer', x: 'Gen X', y: 'Gen Y', z: 'Gen Z'};
/** People born in [from, to] among single ages at the base December (men then women). */
export function bornIn(ages, year, [from, to]) {
  let n = 0;
  for (let a = Math.max(0, year - to); a <= Math.min(100, year - from); a++) n += ages[a] + ages[101 + a];
  return n;
}
/**
 * The generation an area holds most over its parent's share, and its five-year change: people now ÷ five years before, against
 * the same of the parent. Generations under 300 people are left out (the rule of the segment cards).
 */
export function cohortCard(index, own, parent) {
  const year = Number(index.time.base.slice(0, 4)), sum = ages => ages.reduce((s, v) => s + v, 0);
  const all = sum(own.b), above = sum(parent.b);
  const rows = Object.entries(index.cohorts.born).map(([id, born], i) => {
    const now = bornIn(own.b, year, born), up = bornIn(parent.b, year, born), share = now / all, parentShare = up / above;
    return {id, born, now, share, parentShare, quotient: share / parentShare, before: own.c[i], stayed: own.c[i] > 0 ? (now / own.c[i]) / (up / parent.c[i]) : null};
  });
  const best = rows.filter(r => r.now >= 300 && r.stayed !== null).sort((a, b) => b.quotient - a.quotient)[0] ?? null;
  return {rows, best};
}
