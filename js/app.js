import {LANG, registerDictionary, startTranslation} from './shell/i18n.js';
import {installHeader} from './shell/header.js';
import {dateLabel, periodLabel, shiftPeriod, spanLabel} from './shell/trend.js';
import {serialize} from './shell/url.js';
import {ENGLISH} from './lang-en.js';
import {detailPack, json, mapFeatures, phaseTwoData, provincialSeries} from './data.js';
import {drawMap, mapScale, STATE_CLASSES} from './map.js';
import {createOutlook} from './outlook.js';
import {GROUP_OF, groupOfPyramid, MEASURE_OF, readSetting, thaiLevels, writeSetting} from './projection-view.js';
import {chipsOf, compactSeries, comparisonOf, deltaBetween, MEASURES, noData, numberText, packMeasure,
  provinceOf, trendBlocks} from './trend-view.js';
import {addressArea, areaNameHtml, escapeHtml as esc, pyramidHtml, registeredCount, subdistrictProvince, subdistrictWord,
  subdistrictTable, subdistrictTrend} from './subdistrict-view.js';

const THEME_KEY = 'citymeter-population-theme';
const $ = id => document.getElementById(id);
const lang = LANG;
const L = (th, en) => lang === 'en' ? en : th;
const fmt = value => numberText(value, lang);
const measureName = id => MEASURES.find(m => m[0] === id)[lang === 'en' ? 2 : 1];
const stateNames = {
  measured_zero: L('ศูนย์ที่วัดได้', 'Measured zero'),
  no_data: L('ไม่มีข้อมูล', 'No data'),
  suppressed: L('งดแสดงค่า', 'Suppressed'),
  not_yet: L('ยังไม่มีรอบข้อมูล', 'Not yet available'),
  out_of_scope: L('นอกขอบเขต', 'Outside scope'),
  definition_break: L('นิยามต่างกัน', 'Different definitions'),
};
const PROJECTED = ['projected', 'projected-change'];
const projectedYears = ['2026-12', '2027-12', '2028-12', '2029-12', '2030-12'];  // the tested horizon (data/projection/TH.json time.projection)
const projectionBase = '2025-12';
const projectedWord = L('ประมาณการ', 'projected');
const rangeLabels = {'1y': L('1 ปี', '1 year'), '5y': L('5 ปี', '5 years'),
  '10y': L('10 ปี', '10 years'), all: L('ทั้งหมด', 'All')};
const unit = L('คน', 'people');

let latest, areaNames, provinces, districts, state, version, phaseView, outlook;
let mapRender = 0, panelRender = 0, phaseRender = 0, tableRender = 0;
let projectedPyramid = null, pyramidChosen = false, stopWatching = () => {};
const namesOf = new Map();  // subdistricts named by a list before their province is the one on view
const subdistrictOf = id => subdistrictProvince(id) ? phaseView?.file.areas[id] ?? namesOf.get(id) : null;
const nameOf = id => {
  const area = subdistrictOf(id);
  if (area) return (lang === 'en' && area.en) || area.th;
  return areaNames[id]?.[lang === 'en' ? 1 : 0] ?? L('ตำบล / แขวง', 'Subdistrict');
};
const nameHtml = id => subdistrictOf(id) ? areaNameHtml(subdistrictOf(id), lang) : esc(nameOf(id));
function atLevel(id) {
  if (id === 'TH') return L('ประเทศ', 'Country');
  if (subdistrictProvince(id)) return L('ตำบล / แขวง', 'Subdistrict');
  return id.includes('/') ? L('เขต / อำเภอ', 'District') : L('จังหวัด', 'Province');
}
const sorted = ids => [...ids].sort((a, b) => nameOf(a).localeCompare(nameOf(b), lang));
const month = p => periodLabel(p, lang);
const projectedMode = () => PROJECTED.includes(state.mode);
const periodSummary = () => state.mode === 'change' ? spanLabel(state.from, state.to, lang)
  : state.mode === 'projected' ? month(state.year) : state.mode === 'projected-change' ? spanLabel(projectionBase, state.year, lang) : month(latest.period, lang);

function address() {
  const qs = new URLSearchParams(location.search);
  const requested = qs.get('at');
  const areas = phaseView?.file.province === subdistrictProvince(requested) ? phaseView.file.areas : undefined;
  const at = addressArea(requested, areaNames, areas);
  const measure = qs.get('m');
  const from = qs.get('from'), to = qs.get('to');
  return {
    at,
    measure: MEASURES.some(([id]) => id === measure) ? measure : MEASURES[0][0],
    mode: ['change', ...PROJECTED].includes(qs.get('mode')) ? qs.get('mode') : 'count',
    year: projectedYears.find(y => y.slice(0, 4) === qs.get('year')) ?? projectedYears.at(-1),
    ...readSetting(qs),
    from: monthOptions.includes(from) && (!monthOptions.includes(to) || from < to) ? from : shiftPeriod(latest.period, -12),
    to: monthOptions.includes(to) && (!monthOptions.includes(from) || from < to)
      && (!monthOptions.includes(from) ? to > shiftPeriod(latest.period, -12) : true) ? to : latest.period,
    chip: Object.hasOwn(rangeLabels, qs.get('range')) ? qs.get('range') : 'all',
    chart: qs.get('chart') === 'count' ? 'count' : 'auto',
  };
}

function href(next, language = lang) {
  const url = new URL(language === 'en' ? 'en/' : './', document.baseURI);
  if (next.at !== 'TH') url.searchParams.set('at', next.at);
  if (next.measure !== MEASURES[0][0]) url.searchParams.set('m', next.measure);
  if (next.mode !== 'count') url.searchParams.set('mode', next.mode);
  if (next.from !== shiftPeriod(latest.period, -12)) url.searchParams.set('from', next.from);
  if (next.to !== latest.period) url.searchParams.set('to', next.to);
  if (next.chip !== 'all') url.searchParams.set('range', next.chip);
  if (next.chart !== 'auto') url.searchParams.set('chart', next.chart);
  if (next.year !== projectedYears.at(-1)) url.searchParams.set('year', next.year.slice(0, 4));
  writeSetting(url.searchParams, next);
  url.search = serialize(url.searchParams);
  return url.href;
}

function writeAddress(push = false) {
  const url = new URL(href(state));
  if (lang === 'en') url.searchParams.set('lang', 'en');
  url.search = serialize(url.searchParams);
  const next = location.pathname + url.search;
  if (next !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', next);
  const switcher = $('language');
  const otherLanguage = L('en', 'th');
  switcher.href = href(state, otherLanguage);
  switcher.hreflang = otherLanguage;
  switcher.lang = otherLanguage;
  switcher.textContent = otherLanguage.toUpperCase();
  switcher.setAttribute('aria-label', L('English', 'ภาษาไทย'));
}

function changeState(changes, {push = false, panel = true, map = true} = {}) {
  const previous = state;
  state = {...state, ...changes};
  const moved = state.at !== previous?.at, other = key => state[key] !== previous?.[key];
  writeAddress(push);
  renderControls();
  const above = [panel ? renderPanel() : null];
  if (map) renderMap();
  if (moved || other('measure')) above.push(outlook.render());
  else if (other('mig') || other('births')) { outlook.render({ranking: false}); refreshPyramid(); }
  if (moved) renderPhaseTwo(Promise.allSettled(above));
  else if (['from', 'to', 'mode', 'year', 'measure'].some(other)) renderSubdistrictTable();
}

function openArea(at) {
  if (at === state.at || (!Object.hasOwn(areaNames, at) && !subdistrictOf(at))) return;
  changeState({at}, {push: true});
}

function option(value, label) {
  const node = document.createElement('option');
  node.value = value;
  node.textContent = label;
  return node;
}

let monthOptions;
function prepareControls() {
  monthOptions = [];
  for (let month = latest.start; month <= latest.period; month = shiftPeriod(month, 1)) monthOptions.push(month);
  $('measure').replaceChildren(...MEASURES.map(([id]) => option(id, measureName(id))));
  $('province').replaceChildren(option('TH', nameOf('TH')), ...sorted(provinces).map(id => option(id, nameOf(id))));
  $('from').replaceChildren(...monthOptions.slice(0, -1).map(p => option(p, month(p))));
  $('to').replaceChildren(...monthOptions.slice(1).map(p => option(p, month(p))));
  $('year').replaceChildren(...projectedYears.map(p => option(p, month(p))));
}

function renderControls() {
  const code = provinceOf(state.at);
  $('province').value = code;
  if ($('district').dataset.province !== code) {
    $('district').dataset.province = code;
    $('district').replaceChildren(option(code, L('ทั้งจังหวัด', 'Whole province')),
      ...sorted(districts[code] || []).map(id => option(id, nameOf(id))));
  }
  const sub = subdistrictProvince(state.at);
  const area = subdistrictOf(state.at);
  const parent = sub ? area?.d ?? `${code}/D/${state.at.slice(-6, -2)}` : state.at;
  $('district').value = Object.hasOwn(areaNames, parent) ? parent : code;
  $('district-label').hidden = code === 'TH';
  $('measure').value = state.measure;
  $('subdistrict-measure-note').hidden = !sub || state.measure === 'population';
  $('mode').value = state.mode;
  $('from').value = state.from;
  $('to').value = state.to;
  $('year').value = state.year;
  $('months').hidden = state.mode !== 'change';
  $('year-label').hidden = !projectedMode();
  $('map-tag').hidden = !projectedMode();
  $('map-heading').textContent = code === 'TH' ? L('แผนที่รายจังหวัด', 'Province map')
    : L(`แผนที่ราย${thaiLevels(code).district} · ${nameOf(code)}`, `District map · ${nameOf(code)}`);
  $('map-period').textContent = periodSummary();
  $('up').hidden = code === 'TH' || Boolean(sub);
  $('subdistrict-up').hidden = !sub || !Object.hasOwn(areaNames, parent);
  if (lang !== 'en') $('subdistrict-up').textContent = `กลับไป${thaiLevels(state.at).district}`;
  $('up').textContent = state.at === code ? L('ดูทั้งประเทศ', 'View Thailand') : L('ดูทั้งจังหวัด', 'View province');
  $('where').textContent = atLevel(state.at);
  $('area-name').innerHTML = nameHtml(state.at);
  document.title = `${nameOf(state.at)} · Population · CityMETER`;
}

function textCell(cell, signed = false) {
  if (cell.value === null) return stateNames[cell.state] || stateNames.no_data;
  if (cell.state === 'modelled') return (signed && cell.value > 0 ? '+' : '') + fmt(outlook.round(cell.value));
  if (cell.state === 'measured_zero') return `0 · ${stateNames.measured_zero}`;
  return (signed && cell.value > 0 ? '+' : '') + fmt(cell.value);
}

function latestCell(id, measure) {
  if (subdistrictProvince(id)) {
    const area = subdistrictOf(id);
    return registeredCount(measure === 'population' ? area?.tot.at(-1) : measureOfPyramid(area?.pyr?.at(-1), measure));
  }
  const [value, state] = latest.values[measure][id];
  return {value, state};
}

/** A subdistrict's age group in its newest month: the pyramid of that month holds it. */
function measureOfPyramid(pyramid, measure) {
  if (!pyramid) return null;
  return GROUP_OF[measure] ? groupOfPyramid(pyramid, GROUP_OF[measure]) : pyramid.slice(24, 33).reduce((sum, n) => sum + n, 0); // women 15–59
}

function panelSource(at, id) {
  if (subdistrictProvince(at)) {
    const {months} = phaseView.index;
    $('source-line').firstElementChild.innerHTML = [
      measureName(id), L('CityMETER production · ทะเบียนราษฎร', 'CityMETER production · Civil registration'),
      spanLabel(months.start, months.end, lang), `${atLevel(at)} · ${nameHtml(at)}`,
    ].join(' · ');
    $('source-line').hidden = false;
    return;
  }
  const code = provinceOf(at);
  const sourceDate = dateLabel(latest.retrievedAt[id][code], lang);
  const text = [
    measureName(id), L('ทะเบียนราษฎร ผ่านแพ็ก Administrative Area', 'Civil registration via the Administrative Area pack'),
    L(`อ่าน ${sourceDate}`, `read ${sourceDate}`), L(`ขอบเขตทะเบียน ${atLevel(at)}`, `register boundary: ${atLevel(at)}`),
  ];
  $('source-line').firstElementChild.textContent = text.join(' · ');
  $('source-line').hidden = false;
}

function panelStatus(message, retry = false) {
  $('chart-body').replaceChildren();
  const note = document.createElement('p');
  note.className = 'chart-status';
  note.textContent = message;
  $('chart-body').append(note);
  if (retry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = L('ลองโหลดกราฟอีกครั้ง', 'Retry chart');
    button.addEventListener('click', renderPanel);
    $('chart-body').append(button);
  }
}

async function renderPanel() {
  const ticket = ++panelRender;
  const {at, chip, chart} = state;
  const isSubdistrict = Boolean(subdistrictProvince(at));
  const measure = isSubdistrict ? 'population' : state.measure;  // the monthly file of a subdistrict holds its total
  const subdistrict = subdistrictOf(at);
  const cell = latestCell(at, state.measure);
  $('headline-period').textContent = L(`วัดได้ ${month(latest.period)}`, `measured ${month(latest.period)}`);
  $('headline-measure').textContent = measureName(state.measure);
  $('headline-value').textContent = cell.value === null ? textCell(cell) : fmt(cell.value);
  $('headline-unit').textContent = cell.value === null ? '' : unit;
  $('headline-state').textContent = cell.state === 'measured_zero' ? stateNames.measured_zero : '';
  if (isSubdistrict && !subdistrict) {
    $('headline-value').textContent = '';
    $('source-line').hidden = true;
    const waiting = $('retry-phase').hidden;
    panelStatus(waiting ? L('กำลังอ่านข้อมูลตำบล…', 'Loading subdistrict data…')
      : L('กราฟรายเดือนจะแสดงเมื่อโหลดข้อมูลตำบลได้', 'The monthly trend will appear when subdistrict data loads.'));
    return;
  }
  panelSource(at, measure);
  const chartRoot = $('chart-body');
  const tableWasOpen = chartRoot.querySelector('details')?.open;
  const active = chartRoot.contains(document.activeElement) ? document.activeElement.dataset : null;
  panelStatus(L('กำลังอ่านข้อมูลรายเดือน…', 'Loading monthly data…'));
  try {
    const pack = await detailPack(provinceOf(at), latest);
    if (ticket !== panelRender) return;
    const packDoc = packMeasure(pack, measure);
    const doc = subdistrict ? subdistrictTrend(packDoc, at, subdistrict, phaseView.index.months) : packDoc;
    if (!doc) throw new Error('Monthly trend is unavailable');
    const available = chipsOf(doc, at);
    const effective = available.includes(chip) ? chip : 'all';
    const indexed = at !== 'TH' && chart !== 'count';
    const blocks = trendBlocks(doc, at, lang, nameOf, {
      chip: effective, indexed, compare: subdistrict ? [subdistrict.d] : undefined,
    });
    if (!blocks?.chart) {
      panelStatus(L('ไม่มีค่าที่วัดได้ในช่วงนี้', 'No measured values in this period'));
      return;
    }
    const chips = available.map(key => `<button class="trend-chip" type="button" data-range="${key}" aria-pressed="${key === effective}">${rangeLabels[key]}</button>`).join('');
    const figure = indexed ? blocks.chart.replace(L('ดัชนี: ค่าปีแรกของแต่ละเส้น = 100', 'Index: the first year of each line = 100'),
      esc(L('ดัชนี 100 ณ เดือนฐานร่วมของแต่ละช่วงนิยาม', 'Index 100 in each definition’s common base month'))) : blocks.chart;
    const basis = blocks.indexNotes.length ? `<p class="chart-basis">${L('เดือนฐาน', 'Base months')} · ${esc(blocks.indexNotes.map(month).join(' · '))}</p>` : '';
    chartRoot.innerHTML = `<div class="chart-tools"><div class="trend-chips" role="group" aria-label="${L('ช่วงกราฟ', 'Chart period')}">${chips}</div>
      ${at === 'TH' ? '' : `<label class="chart-mode">${L('แกน', 'Axis')} <select id="chart-mode"><option value="auto">${L('ดัชนี', 'Index')}</option><option value="count">${L('จำนวนคน', 'People')}</option></select></label>`}</div>
      ${figure}${basis}<details${tableWasOpen ? ' open' : ''} class="trend-details"><summary>${L('ดูเป็นตาราง', 'View as table')}</summary>${blocks.table}</details>`;
    if (lang === 'en' && subdistrict && !subdistrict.en) markThaiTrendName(chartRoot, subdistrict.th);
    linkLegend(chartRoot, subdistrict ? [subdistrict.d] : comparisonOf(at));
    if ($('chart-mode')) {
      $('chart-mode').value = chart;
      $('chart-mode').addEventListener('change', event => changeState({chart: event.target.value}, {map: false}));
    }
    for (const button of chartRoot.querySelectorAll('[data-range]')) {
      button.addEventListener('click', () => changeState({chip: button.dataset.range}, {map: false}));
    }
    if (active?.range) chartRoot.querySelector(`[data-range="${active.range}"]`)?.focus({preventScroll: true});
    if (active && !active.range && $('chart-mode')) $('chart-mode').focus({preventScroll: true});
  } catch (error) {
    if (ticket !== panelRender) return;
    console.warn(error.message);
    panelStatus(L('เปิดข้อมูลรายเดือนไม่ได้ หรือแพ็กเปลี่ยนรุ่นแล้ว',
      'The monthly pack is unavailable or its release has changed.'), true);
  }
}

/** The line of a larger area opens that area from the legend. */
function linkLegend(root, areas) {
  const items = [...root.querySelectorAll('.trend-legend li')].slice(1);
  areas.forEach((id, i) => {
    const text = items[i]?.querySelector('span');
    if (!text) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'link legend-link';
    button.append(...text.childNodes);
    button.addEventListener('click', () => { openArea(id); $('area-name').focus(); });
    text.replaceChildren(button);
  });
}

function markThaiTrendName(root, name) {
  const wrap = element => {
    for (const text of [...element.childNodes]) {
      if (text.nodeType !== Node.TEXT_NODE || !text.data.includes(name)) continue;
      const start = text.data.indexOf(name);
      const span = document.createElement('span');
      span.lang = 'th';
      span.textContent = name;
      text.replaceWith(text.data.slice(0, start), span, text.data.slice(start + name.length));
    }
  };
  root.querySelectorAll('.trend-legend li > span, .trend-table thead th').forEach(wrap);
  const tip = root.querySelector('.trend-tip-body');
  if (tip) new MutationObserver(() => [...tip.children].forEach(wrap)).observe(tip, {childList: true});
}

/** The measured rounds, and the projected one when the open area has it. */
function renderPyramid() {
  const {index, file} = phaseView, area = file.areas[state.at], extra = projectedPyramid;
  const rounds = extra ? {...index, snapshots: [...index.snapshots, extra.period]} : index;
  const shown = extra ? {...area, pyr: [...area.pyr, extra.values], out: [...area.out, null]} : area;
  const view = pyramidHtml(rounds, shown, $('pyramid-period').value, $('pyramid-compare').value,
    state.at.includes('/') ? null : file.pyramidSegments,
    {L, fmt, month, scope: atLevel(state.at), nameHtml: nameHtml(state.at), unitTh: subdistrictWord(state.at), projected: extra});
  $('pyramid-chart').innerHTML = view.plot;
  $('pyramid-notes').innerHTML = view.notes;
  $('pyramid-table').innerHTML = view.table;
}

/** The rounds on offer: the projected one is compared by default where the area has it, until the reader chooses. */
function pyramidRounds() {
  const {snapshots} = phaseView.index, chosen = {}, period = projectedPyramid?.period;
  for (const id of ['pyramid-period', 'pyramid-compare']) {
    chosen[id] = $(id).value;
    $(id).replaceChildren(...snapshots.map(p => option(p, month(p))), ...(period ? [option(period, `${L('ประมาณการ', 'Projected')} ${month(period.slice(0, 4))}`)] : []));
  }
  const known = value => snapshots.includes(value) || (period && value === period);
  $('pyramid-period').value = known(chosen['pyramid-period']) ? chosen['pyramid-period'] : snapshots.at(-1);
  $('pyramid-compare').value = pyramidChosen && known(chosen['pyramid-compare']) ? chosen['pyramid-compare'] : period ?? '2016-12';
}

async function refreshPyramid() {
  const {at} = state;
  let next = null;
  try { next = await outlook.pyramid(at); } catch (error) { console.warn(error.message); }
  if (at !== state.at || !phaseView || $('pyramid-view').hidden) return;
  projectedPyramid = next;
  pyramidRounds();
  renderPyramid();
}

/** The parameters of a province are read when its pyramid comes near the view, once what stands above it has its height. */
async function watchPyramid(above) {
  let left = false;
  stopWatching();
  stopWatching = () => { left = true; };
  await above;
  if (left) return;
  const watcher = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    watcher.disconnect();
    refreshPyramid();
    outlook.cohort(state.at).catch(error => console.warn(error.message));
  }, {rootMargin: '400px'});
  watcher.observe($('pyramid-heading'));
  stopWatching = () => watcher.disconnect();
}

async function renderSubdistrictTable() {
  const ticket = ++tableRender;
  const {at, from, to, mode, measure, year} = state;
  const visible = at.includes('/D/') && phaseView?.file.province === provinceOf(at);
  $('subdistrict-section').hidden = !visible;
  $('subdistrict-jump').hidden = !visible;
  if (!visible) return;
  const {index, file} = phaseView, measuredChange = mode === 'change', bkk = at.startsWith('BKK');
  if (lang !== 'en') {
    $('subdistrict-heading').textContent = bkk ? 'แขวงในเขตนี้' : 'ตำบลในอำเภอนี้';
    $('subdistrict-jump').textContent = bkk ? 'ไปยังตารางแขวง' : 'ไปยังตารางตำบล';
  }
  // Every column is of the chosen measure. Beside the newest month stands the projected change only: the register's total also holds
  // people without an age, whom the projection does not count. Beside a projected map the row adds up from the base December.
  const ahead = projectedMode(), upTo = ahead ? year : projectedYears.at(-1), shown = measuredChange ? 'population' : measure;
  const nowMonth = ahead ? projectionBase : index.months.end, base = month(projectionBase);
  $('subdistrict-caption').textContent = `Population · ${L('CityMETER production · ทะเบียนราษฎร', 'CityMETER production · Civil registration')} · ${nameOf(at)} · ${measureName(shown)} · ${unit}`;
  const heads = [L(bkk ? 'ชื่อแขวง' : 'ชื่อตำบล', 'Subdistrict'), L(`วัดได้ ${month(nowMonth)}`, `Measured ${month(nowMonth)}`),
    ...(measuredChange ? [L(`ผลต่าง · ${month(to)} − ${month(from)}`, `Change · ${month(to)} − ${month(from)}`)]
      : ahead ? [L(`ประมาณการ ${month(upTo)}`, `Projected ${month(upTo)}`), L(`เปลี่ยนจาก ${base}`, `Change from ${base}`)]
        : [L(`ประมาณการเปลี่ยน ${base} → ${month(upTo)}`, `Projected change ${base} → ${month(upTo)}`)])];
  $('subdistrict-head').innerHTML = heads.map(text => `<th scope="col">${esc(text)}</th>`).join('');
  const rows = subdistrictTable(file, at, index.months, from, to)
    .sort((a, b) => {
      const [first, second] = [a.area, b.area].map(area => (lang === 'en' && area.en) || area.th);
      return first.localeCompare(second, lang);
    });
  const measured = (id, area) => ahead ? registeredCount(measureOfPyramid(area.pyr[index.snapshots.indexOf(projectionBase)], shown)) : latestCell(id, shown);
  const draw = figures => {
    let held = 0;
    $('subdistrict-rows').innerHTML = rows.map(({id, area, change}) => {
      const now = measured(id, area);
      let cells = `<td data-state="${change.state}">${textCell(change, true)}</td>`;
      if (!measuredChange) {
        const f = figures?.(id);
        if (f && f.value === undefined) held++;
        cells = !f ? '<td>…</td>'.repeat(ahead ? 2 : 1) : f.value === undefined ? `<td data-state="${f.state}"${ahead ? ' colspan="2"' : ''}>${f.state === 'suppressed' ? L('ไม่แสดง', 'Not shown') : f.state === 'out_of_scope' ? L('ไม่มีประมาณการ', 'No projection') : stateNames[f.state]}</td>`
          : `${ahead ? `<td data-state="modelled">${textCell({value: f.value, state: 'modelled'})}</td>` : ''}<td data-state="modelled">${textCell({value: f.value - f.base, state: 'modelled'}, true)}<small>${outlook.percent((f.value / f.base - 1) * 100)}</small></td>`;
      }
      return `<tr><th scope="row"><a href="${esc(href({...state, at: id}))}" data-area="${esc(id)}">${areaNameHtml(area, lang)}</a></th>
        <td data-state="${now.state}">${textCell(now)}</td>${cells}</tr>`;
    }).join('');
    $('subdistrict-note').textContent = !measuredChange && held && GROUP_OF[measure] ? L(`ไม่แสดง = ทะเบียนของ${thaiLevels(at).subdistrict}หรือ${thaiLevels(at).district}เปลี่ยนเกิน 3% ในปีเดียว${measure === 'population' ? '' : ' หรือมีคนไม่ถึง 1,000 คน'}`, `Not shown = the register of the subdistrict or its district moved over 3% in one year${measure === 'population' ? '' : ', or it has fewer than 1,000 people'}`) : '';
  };
  draw(null);
  if (measuredChange) return;
  try {
    const figures = await outlook.subdistrictFigures(provinceOf(at), measure, upTo);
    if (ticket === tableRender) draw(figures);
  } catch (error) {
    if (ticket !== tableRender) return;
    console.warn(error.message);
    draw(() => ({state: 'no_data'}));
  }
}

async function renderPhaseTwo(above) {
  const ticket = ++phaseRender;
  const {at} = state;
  const code = provinceOf(at);
  $('pyramid-view').hidden = true;
  $('cohort-section').hidden = true;
  $('subdistrict-section').hidden = true;
  $('subdistrict-jump').hidden = true;
  $('retry-phase').hidden = true;
  $('phase-status').textContent = L('กำลังอ่านข้อมูลพื้นที่…', 'Loading area data…');
  let data;
  try {
    data = await phaseTwoData(code, version);
  } catch (error) {
    if (ticket !== phaseRender) return;
    console.warn(error.message);
    $('phase-status').textContent = L('เปิดหรือตรวจสอบไฟล์ข้อมูลพื้นที่ไม่ได้', 'The area data could not be loaded or verified.');
    $('retry-phase').hidden = false;
    if (subdistrictProvince(at)) {
      panelStatus(L('กราฟรายเดือนจะแสดงเมื่อโหลดข้อมูลตำบลได้', 'The monthly trend will appear when subdistrict data loads.'));
    }
    return;
  }
  if (ticket !== phaseRender) return;
  phaseView = data;
  const resolved = addressArea(at, areaNames, data.file.areas);
  if (resolved !== at) {
    changeState({at: resolved});
    return;
  }
  if (subdistrictProvince(at)) {
    renderControls();
    renderPanel();
  }
  projectedPyramid = null;
  pyramidRounds();
  renderPyramid();
  renderSubdistrictTable();
  outlook.draw();
  $('phase-status').textContent = '';
  $('pyramid-view').hidden = false;
  watchPyramid(above);
}

function showLegend(scale, rows, change) {
  $('ramp').replaceChildren(...scale.lut.map(color => {
    const entry = document.createElement('span');
    entry.style.backgroundColor = color;
    return entry;
  }));
  $('legend-unit').textContent = projectedMode() ? (change ? L('ประมาณการผลต่างจำนวนคน · ปีที่เลือกลบ ธ.ค. 2568', 'Projected change in people · chosen year minus Dec 2025') : L('ประมาณการจำนวนคนต่อพื้นที่', 'Projected people per area'))
    : change ? L('ผลต่างจำนวนคน · เดือนปลายลบเดือนต้น', 'Change in people · end minus start') : L('จำนวนคนต่อพื้นที่', 'People per area');
  const valued = rows.some(row => row.cell.value !== null);
  $('ramp').hidden = $('legend-unit').hidden = !valued;
  document.querySelector('.ramp-labels').hidden = !valued;
  const top = projectedMode() ? outlook.round(scale.max) : scale.max;
  $('ramp-label-start').textContent = change && top ? fmt(-top) : '0';
  $('ramp-label-mid').textContent = change ? '0' : '';
  $('ramp-label-end').textContent = change && top ? '+' + fmt(top) : fmt(top);
  $('state-legend').replaceChildren(...STATE_CLASSES.filter(st => rows.some(row => row.cell.state === st)).map(st => {
    const item = document.createElement('li');
    const swatch = document.createElement('span');
    swatch.className = 'state-swatch';
    swatch.dataset.state = st;
    swatch.setAttribute('aria-hidden', 'true');
    item.append(swatch, stateNames[st]);
    return item;
  }));
}

function showMapTable(rows, change) {
  const ahead = projectedMode();
  $('map-table-caption').textContent = `${measureName(state.measure)} · ${periodSummary()} · ${unit}${ahead ? ` · ${projectedWord}` : ''}`;
  $('map-table-head').innerHTML = [L('พื้นที่', 'Area'), ...(ahead ? [L(`วัดจริง ${month(projectionBase)}`, `Measured ${month(projectionBase)}`), L(`ประมาณการ ${month(state.year)}`, `Projected ${month(state.year)}`), L('ผลต่าง', 'Change')] : [L('ค่า', 'Value')])]
    .map(text => `<th scope="col">${esc(text)}</th>`).join('');
  $('map-rows').replaceChildren(...[...rows].sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), lang)).map(row => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = nameOf(row.id);
    button.addEventListener('click', () => { openArea(row.id); $('area-name').focus(); });
    th.append(button); tr.append(th);
    const {figure} = row;
    const cells = !ahead ? [textCell(row.cell, change)] : figure
      ? [fmt(figure.base), textCell({value: figure.value, state: 'modelled'}), `${textCell({value: figure.value - figure.base, state: 'modelled'}, true)} (${outlook.percent((figure.value / figure.base - 1) * 100)})`]
      : ['', textCell(row.cell), ''];
    for (const text of cells) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    }
    return tr;
  }));
}

async function renderMap() {
  const ticket = ++mapRender;
  const {at, measure, mode, from, to} = state;
  const code = provinceOf(at);
  const selected = subdistrictProvince(at) ? `${code}/D/${at.slice(-6, -2)}` : at;
  const keys = code === 'TH' ? provinces : districts[code];
  const ahead = projectedMode();
  const change = mode === 'change' || mode === 'projected-change';
  const status = $('map-status');
  let figures = null;
  $('map-hover').textContent = '';
  status.textContent = L('กำลังโหลดแผนที่…', 'Loading map…');
  $('retry-map').hidden = true;
  $('map').replaceChildren();
  $('map-rows').replaceChildren();
  $('map-legend').hidden = true;
  $('map-table').hidden = true;

  const shapesRequest = mapFeatures(code).catch(error => { console.warn(error.message); return null; });
  let cells = Object.fromEntries(keys.map(id => [id, latestCell(id, measure)]));
  let unavailable = false;
  if (ahead) {
    try { figures = await outlook.mapFigures(code, measure, state.year); }
    catch (error) { console.warn(error.message); unavailable = true; }
    cells = Object.fromEntries(keys.map(id => {
      const f = figures?.[id];
      if (!f) return [id, unavailable ? noData : {value: null, state: 'out_of_scope'}];
      return [id, {value: change ? f.value - f.base : f.value, state: 'modelled'}];
    }));
  } else if (change) {
    status.textContent = L('กำลังอ่านเดือนที่เลือก…', 'Reading the selected months…');
    if (code === 'TH') {
      const packs = await provincialSeries(keys, latest, (done, total) => {
        if (ticket === mapRender) status.textContent = L(`อ่านข้อมูลจังหวัด ${done}/${total}`, `Reading provinces ${done}/${total}`);
      });
      unavailable = keys.some(id => !packs[id]);
      cells = Object.fromEntries(keys.map(id => [id, deltaBetween(packs[id]?.[measure], from, to)]));
    } else {
      let doc;
      try { doc = packMeasure(await detailPack(code, latest), measure); }
      catch (error) { console.warn(error.message); }
      unavailable = !doc;
      cells = Object.fromEntries(keys.map(id => [id, doc ? deltaBetween(compactSeries(doc, id), from, to) : noData]));
    }
  }
  const shapes = await shapesRequest;
  if (ticket !== mapRender) return;
  const scale = mapScale(Object.values(cells), change);
  const rows = keys.map(id => {
    const cell = cells[id];
    const color = cell.value === null ? null : scale.lut[scale.indexOf(cell.value)];
    return {id, cell, color, figure: figures?.[id], selected: id === selected,
      label: `${nameOf(id)} · ${textCell(cell, change)}${cell.value === null ? '' : ' ' + unit}${cell.state === 'modelled' ? ` · ${projectedWord}` : ''}`};
  });
  const ids = new Set(shapes?.map(shape => shape.id));
  const complete = shapes && ids.size === keys.length && shapes.length === keys.length && keys.every(id => ids.has(id));
  if (complete) drawMap($('map'), shapes, rows, $('map-hover'), openArea);
  $('map-failure').hidden = Boolean(complete);
  $('map-legend').hidden = false;
  showLegend(scale, rows, change);
  showMapTable(rows, change);
  $('map-table').hidden = false;
  $('map').toggleAttribute('data-projected', ahead);
  status.textContent = unavailable ? L('อ่านแพ็กบางพื้นที่ไม่ได้ ค่าที่ขาดจะแสดงว่าไม่มีข้อมูล',
    'Some packs could not be read. Missing values are shown as no data.')
    : ahead && !figures ? L('ไม่มีประมาณการของตัวชี้วัดนี้', 'There is no projection of this measure.') : '';
  $('retry-map').hidden = Boolean(complete) && !unavailable;
}

const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
function theme() {
  let saved = '';
  try { saved = localStorage.getItem(THEME_KEY); } catch {}
  const dark = saved ? saved === 'dark' : deviceTheme.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').setAttribute('aria-pressed', String(dark));
  $('theme').title = dark ? L('สลับเป็นธีมสว่าง', 'Switch to light theme') : L('สลับเป็นธีมมืด', 'Switch to dark theme');
  $('theme').setAttribute('aria-label', $('theme').title);
  $('theme').querySelector('span').textContent = dark ? '☀︎' : '☾';
}

function bindControls() {
  $('measure').addEventListener('change', event => changeState({measure: event.target.value}));
  $('mode').addEventListener('change', event => changeState({mode: event.target.value}, {panel: false}));
  $('year').addEventListener('change', event => changeState({year: event.target.value}, {panel: false}));
  $('province').addEventListener('change', event => openArea(event.target.value));
  $('district').addEventListener('change', event => openArea(event.target.value));
  $('up').addEventListener('click', () => openArea(state.at.includes('/') ? provinceOf(state.at) : 'TH'));
  $('subdistrict-up').addEventListener('click', () => {
    const parent = subdistrictOf(state.at)?.d ?? `${provinceOf(state.at)}/D/${state.at.slice(-6, -2)}`;
    openArea(parent);
    $('area-name').focus();
  });
  $('subdistrict-jump').addEventListener('click', () => $('subdistrict-heading').focus());
  $('pyramid-period').addEventListener('change', renderPyramid);
  $('pyramid-compare').addEventListener('change', () => { pyramidChosen = true; renderPyramid(); });
  $('retry-phase').addEventListener('click', async () => {
    const at = state.at;
    await renderPhaseTwo();
    if (at === state.at && document.activeElement === document.body) {
      ($('retry-phase').hidden ? $('pyramid-period') : $('retry-phase')).focus();
    }
  });
  $('subdistrict-rows').addEventListener('click', event => {
    const link = event.target.closest('tr')?.querySelector('a');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    openArea(link.dataset.area);
    $('area-name').focus();
  });
  $('retry-map').addEventListener('click', renderMap);
  $('from').addEventListener('change', () => {
    const from = $('from').value;
    changeState({from, to: from < state.to ? state.to : shiftPeriod(from, 1)}, {panel: false});
  });
  $('to').addEventListener('change', () => {
    const to = $('to').value;
    changeState({to, from: to > state.from ? state.from : shiftPeriod(to, -1)}, {panel: false});
  });
  addEventListener('popstate', () => changeState(address()));
  $('theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    theme();
  });
  deviceTheme.addEventListener('change', theme);
}

async function start() {
  theme();
  registerDictionary({exact: ENGLISH});
  installHeader();
  startTranslation();
  try {
    version = document.querySelector('script[data-entry]').src.split('?')[1];
    const [snapshot, {names}] = await Promise.all([json(`data/latest.json?${version}`), json(`data/areas.json?${version}`)]);
    latest = snapshot;
    areaNames = names;
    provinces = Object.keys(names).filter(id => id !== 'TH' && !id.includes('/'));
    districts = Object.fromEntries(provinces.map(code => [code, Object.keys(names).filter(id => id.startsWith(code + '/D/'))]));
    outlook = createOutlook({
      $, L, lang, version, month, nameOf, nameHtml, atLevel,
      get state() { return state; },
      get phase() { return phaseView; },
      keepNames: ({file}) => { for (const [id, area] of Object.entries(file.areas)) if (area.d) namesOf.set(id, area); },
      open: at => { openArea(at); $('area-name').focus(); },
      change: changes => changeState(changes, {panel: false, map: false}),
      chooseGroup: group => changeState({measure: MEASURE_OF[group]}),
    });
    prepareControls();
    bindControls();
    window.__citymeter = {map: {loaded: () => Boolean($('map').firstElementChild)}};
    changeState(address());
    dispatchEvent(new Event('citymeter:ready'));
  } catch (error) {
    console.error(error);
    dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {
      message: L('เปิดไฟล์สรุปประชากรไม่ได้ ลองโหลดหน้านี้ใหม่', 'Could not open the population snapshot. Reload this page.'),
      phase: 'population-data',
    }}));
  }
}

start();
