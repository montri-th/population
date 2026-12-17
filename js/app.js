import {LANG, registerDictionary, startTranslation} from './shell/i18n.js';
import {installHeader} from './shell/header.js';
import {dateLabel, periodLabel, shiftPeriod, spanLabel} from './shell/trend.js';
import {serialize} from './shell/url.js';
import {ENGLISH} from './lang-en.js';
import {detailPack, json, mapFeatures, phaseTwoData, provincialSeries} from './data.js';
import {drawMap, mapScale, STATE_CLASSES} from './map.js';
import {chipsOf, compactSeries, deltaBetween, MEASURES, noData, numberText, packMeasure,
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
const rangeLabels = {'1y': L('1 ปี', '1 year'), '5y': L('5 ปี', '5 years'),
  '10y': L('10 ปี', '10 years'), all: L('ทั้งหมด', 'All')};
const unit = L('คน', 'people');

let latest, areaNames, provinces, districts, state, version, phaseView;
let mapRender = 0, panelRender = 0, phaseRender = 0;
const subdistrictOf = id => subdistrictProvince(id) ? phaseView?.file.areas[id] : null;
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
const periodSummary = () => state.mode === 'change' ? spanLabel(state.from, state.to, lang) : month(latest.period, lang);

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
    mode: qs.get('mode') === 'change' ? 'change' : 'count',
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
  const previous = state?.at;
  state = {...state, ...changes};
  if (subdistrictProvince(state.at)) state.measure = 'population';
  writeAddress(push);
  renderControls();
  if (panel) renderPanel();
  if (map) renderMap();
  if (state.at !== previous) renderPhaseTwo();
  else if (changes.from || changes.to) renderSubdistrictTable();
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
  $('measure').disabled = Boolean(sub);
  $('subdistrict-measure-note').hidden = !sub;
  $('mode').value = state.mode;
  $('from').value = state.from;
  $('to').value = state.to;
  $('months').hidden = state.mode !== 'change' && !state.at.includes('/D/');
  $('map-heading').textContent = code === 'TH' ? L('แผนที่รายจังหวัด', 'Province map')
    : L(`แผนที่รายอำเภอ · ${nameOf(code)}`, `District map · ${nameOf(code)}`);
  $('map-period').textContent = periodSummary();
  $('up').hidden = code === 'TH' || Boolean(sub);
  $('subdistrict-up').hidden = !sub || !Object.hasOwn(areaNames, parent);
  $('up').textContent = state.at === code ? L('ดูทั้งประเทศ', 'View Thailand') : L('ดูทั้งจังหวัด', 'View province');
  $('where').textContent = atLevel(state.at);
  $('area-name').innerHTML = nameHtml(state.at);
  document.title = `${nameOf(state.at)} · Population · CityMETER`;
}

function textCell(cell, signed = false) {
  if (cell.value === null) return stateNames[cell.state] || stateNames.no_data;
  if (cell.state === 'measured_zero') return `0 · ${stateNames.measured_zero}`;
  return (signed && cell.value > 0 ? '+' : '') + fmt(cell.value);
}

function latestCell(id, measure) {
  if (subdistrictProvince(id)) return registeredCount(subdistrictOf(id)?.tot.at(-1));
  const [value, state] = latest.values[measure][id];
  return {value, state};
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
  const {at, measure, chip, chart} = state;
  const isSubdistrict = Boolean(subdistrictProvince(at));
  const subdistrict = subdistrictOf(at);
  const cell = latestCell(at, measure);
  $('headline-period').textContent = month(latest.period);
  $('headline-measure').textContent = measureName(measure);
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

function renderPyramid() {
  const {index, file} = phaseView;
  const view = pyramidHtml(index, file.areas[state.at], $('pyramid-period').value, $('pyramid-compare').value,
    state.at.includes('/') ? null : file.pyramidSegments,
    {L, fmt, month, scope: atLevel(state.at), nameHtml: nameHtml(state.at), unitTh: subdistrictWord(state.at)});
  $('pyramid-chart').innerHTML = view.plot;
  $('pyramid-notes').innerHTML = view.notes;
  $('pyramid-table').innerHTML = view.table;
}

function renderSubdistrictTable() {
  const {at, from, to} = state;
  const visible = at.includes('/D/') && phaseView?.file.province === provinceOf(at);
  $('subdistrict-section').hidden = !visible;
  $('subdistrict-jump').hidden = !visible;
  if (!visible) return;
  const {index, file} = phaseView;
  if (lang !== 'en') {
    const bkk = at.startsWith('BKK');
    $('subdistrict-heading').textContent = bkk ? 'แขวงในเขตนี้' : 'ตำบลในอำเภอนี้';
    $('subdistrict-name-head').textContent = bkk ? 'ชื่อแขวง' : 'ชื่อตำบล';
  }
  $('subdistrict-caption').textContent = `Population · ${L('CityMETER production · ทะเบียนราษฎร', 'CityMETER production · Civil registration')} · ${nameOf(at)} · ${unit}`;
  $('subdistrict-latest').textContent = L(`คนในทะเบียน · ${month(index.months.end)}`, `Registered people · ${month(index.months.end)}`);
  $('subdistrict-change').textContent = L(`ผลต่าง · ${month(to)} − ${month(from)}`, `Change · ${month(to)} − ${month(from)}`);
  const rows = subdistrictTable(file, at, index.months, from, to)
    .sort((a, b) => {
      const [first, second] = [a.area, b.area].map(area => (lang === 'en' && area.en) || area.th);
      return first.localeCompare(second, lang);
    });
  $('subdistrict-rows').innerHTML = rows.map(({id, area, latest, change}) => `<tr>
    <th scope="row"><a href="${esc(href({...state, at: id, measure: 'population'}))}" data-area="${esc(id)}">${areaNameHtml(area, lang)}</a></th>
    <td data-state="${latest.state}">${textCell(latest)}</td><td data-state="${change.state}">${textCell(change, true)}</td>
  </tr>`).join('');
}

async function renderPhaseTwo() {
  const ticket = ++phaseRender;
  const {at} = state;
  const code = provinceOf(at);
  $('pyramid-view').hidden = true;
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
  if (!$('pyramid-period').options.length) {
    const snapshots = data.index.snapshots;
    for (const id of ['pyramid-period', 'pyramid-compare']) {
      $(id).replaceChildren(...snapshots.map(period => option(period, month(period))));
    }
    $('pyramid-period').value = snapshots.at(-1);
    $('pyramid-compare').value = '2016-12';
  }
  renderPyramid();
  renderSubdistrictTable();
  $('phase-status').textContent = '';
  $('pyramid-view').hidden = false;
}

function showLegend(scale, rows, change) {
  $('ramp').replaceChildren(...scale.lut.map(color => {
    const entry = document.createElement('span');
    entry.style.backgroundColor = color;
    return entry;
  }));
  $('legend-unit').textContent = change ? L('ผลต่างจำนวนคน · เดือนปลายลบเดือนต้น', 'Change in people · end minus start')
    : L('จำนวนคนต่อพื้นที่', 'People per area');
  $('ramp-label-start').textContent = change && scale.max ? fmt(-scale.max) : '0';
  $('ramp-label-mid').textContent = change ? '0' : '';
  $('ramp-label-end').textContent = change && scale.max ? '+' + fmt(scale.max) : fmt(scale.max);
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
  $('map-table-caption').textContent = `${measureName(state.measure)} · ${periodSummary()} · ${unit}`;
  $('map-rows').replaceChildren(...[...rows].sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id), lang)).map(row => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = nameOf(row.id);
    button.addEventListener('click', () => { openArea(row.id); $('area-name').focus(); });
    const td = document.createElement('td');
    td.textContent = textCell(row.cell, change);
    th.append(button); tr.append(th, td);
    return tr;
  }));
}

async function renderMap() {
  const ticket = ++mapRender;
  const {at, measure, mode, from, to} = state;
  const code = provinceOf(at);
  const selected = subdistrictProvince(at) ? `${code}/D/${at.slice(-6, -2)}` : at;
  const keys = code === 'TH' ? provinces : districts[code];
  const change = mode === 'change';
  const status = $('map-status');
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
  if (change) {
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
    return {id, cell, color, selected: id === selected, label: `${nameOf(id)} · ${textCell(cell, change)}${cell.value === null ? '' : ' ' + unit}`};
  });
  const ids = new Set(shapes?.map(shape => shape.id));
  const complete = shapes && ids.size === keys.length && shapes.length === keys.length && keys.every(id => ids.has(id));
  if (complete) drawMap($('map'), shapes, rows, $('map-hover'), openArea);
  $('map-failure').hidden = Boolean(complete);
  $('map-legend').hidden = false;
  showLegend(scale, rows, change);
  showMapTable(rows, change);
  $('map-table').hidden = false;
  status.textContent = unavailable ? L('อ่านแพ็กบางพื้นที่ไม่ได้ ค่าที่ขาดจะแสดงว่าไม่มีข้อมูล',
    'Some packs could not be read. Missing values are shown as no data.') : '';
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
  $('province').addEventListener('change', event => openArea(event.target.value));
  $('district').addEventListener('change', event => openArea(event.target.value));
  $('up').addEventListener('click', () => openArea(state.at.includes('/') ? provinceOf(state.at) : 'TH'));
  $('subdistrict-up').addEventListener('click', () => {
    const parent = subdistrictOf(state.at)?.d ?? `${provinceOf(state.at)}/D/${state.at.slice(-6, -2)}`;
    openArea(parent);
    $('area-name').focus();
  });
  $('subdistrict-jump').addEventListener('click', () => $('subdistrict-heading').focus());
  for (const id of ['pyramid-period', 'pyramid-compare']) $(id).addEventListener('change', renderPyramid);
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
