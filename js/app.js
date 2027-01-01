/**
 * CityMETER · Population — application orchestration (the family's page: a full map, a reading panel, a tray).
 *
 * Levels, one address (citymeter-shell js/shell/url.js, the production grammar):
 *   country      the 77 provinces                                                   (no `at`)
 *   province     its districts, or its subdistricts (`by=S`)                        at=KKN
 *   district     its subdistricts                                                   at=KKN/D/4001
 *   subdistrict  one ตำบล/แขวง among those of its district                          at=KKN/S/400114
 * Two choices drive the whole page — the map, its chips, the legend, the finding, the panel, the tray and the table:
 *   the age group   all ages, 0–14, 15–59, 60 and over
 *   the year        a December before 2025 reads the measured change from then to 2025, 2025 the number of people, a December
 *                   after it the projected change (js/readings.js)
 * js/address.js holds the address and js/context.js what a state shows; both are pure and tested.
 *
 * Files arrive in steps: the country's figures first; a province brings its parameters and yearly ages, its published
 * projection, its subdistricts and its outlines, each optional for the rest of the page.
 */
import './lang.js';
import {registerAreaNames} from './lang.js';
import {createAreas, districtOf, EN, esc, insideWord, kindOf, L, levelWord, parentOf, provinceOf} from './areas.js';
import {detailPack, frameOf, historyData, json, phaseTwoData, placesData, projectionFile, projectionIndex, provinceOutlines, publishedProjection, yearsData} from './data.js';
import {codecOptions, readAddress, writeAddress} from './address.js';
import {contextOf, mapLevelOf} from './context.js';
import {GROUPS} from './projection-model.js';
import {MEASURE_OF, percentText} from './projection-view.js';
import {createYears, isModelled, SPAN, YEARS} from './years.js';
import {createReadings, directionOf} from './readings.js';
import {december, num, people} from './cohort-view.js';
import {GROUP_WORDS, monthlyJumps, projectedTag, renderPanel, shortFinding, spanText} from './panel.js';
import {tableHeads, tableRows, TRAY_TABS, trayView} from './tray.js';
import {buildChangeRamp, buildCountRamp, rampLegendHTML} from './scales.js';
import {columnLayer, cssVar, fillLayers, flag, installAreaLabels, installLayers, paintStates, setFrame, setLevel} from './maplayers.js';
import {MEASURES, chipsOf, comparisonOf, packMeasure, trendBlocks} from './trend-view.js';
import {pyramidHtml, subdistrictTrend, subdistrictWord} from './subdistrict-view.js';
import {MIN_ZOOM, THAILAND, thailandShift} from './bounds.js';
import {dateLabel, periodLabel} from './shell/trend.js';
import {loadMapLibrary} from './shell/vendors.js';
import {buildMapStyle} from './shell/map-style.js';
import {budgetPixelRatio, guardElevationFreeze, guardRetainedTiles, mapBudget, watchContext, mapTrouble} from './shell/maplibre-guard.js';
import {buildBreadcrumb, renderBreadcrumb} from './shell/breadcrumb.js';
import {createCodec, createNavigator} from './shell/url.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import * as FIND from './find.js';
import {createMarket} from './shell/market.js';
import {pageFreshness} from './shell/fresh-line.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)

const $ = id => document.getElementById(id);
const LANG_ID = EN ? 'en' : 'th';
const VERSION = new URL(import.meta.url).search.slice(1);
const THEME_KEY = 'citymeter-population-theme';
const PAGE_SIZE = 50, PLAY_MS = 700;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
const month = p => periodLabel(p, LANG_ID), capital = text => text.charAt(0).toUpperCase() + text.slice(1);

const state = {
  at: 'TH', group: 'tot', year: SPAN.last, by: 'district', setting: {mig: 'now', births: 'trend'},
  view3d: false, tableOpen: false, page: 0, tray: false, tab: 'areas', scope: 'here', picked: '', bornIn: null, direction: '', folds: {}, history: null, historyFailed: false, start: null,
  monthly: {measure: '', chip: 'all', chart: 'auto'}, pyramid: {period: '', compare: '', chosen: false}, playing: 0,
  latest: null, areas: null, index: null, years: null, readings: null, places: null, provincesGeo: null,
  docs: new Map(), files: new Map(), phases: new Map(), frames: new Map(), loading: new Map(),
  map: null, loaded: false, mapTheme: '', budget: mapBudget(), labels: null, fills: new Map(), legend: null, shownFrame: '', painted: null, hover: null, selected: null, open: null, fitted: '',
};

/* ---------- address (js/address.js) ---------- */
let provinceByDistrict = new Map();
const provinceOfDistrict = code => provinceByDistrict.get(code);
const nav = createNavigator(createCodec(codecOptions(provinceOfDistrict)), {onPop: own => { restore(own); open(state.at, {fromHistory: true}); }});
const save = () => nav.commit(writeAddress(state));
function restore(own) {
  const {tab, monthlyMeasure, ...rest} = readAddress(own, {provinces: state.areas.provinces, provinceOfDistrict});
  Object.assign(state, rest, {direction: '', page: 0});
  state.monthly.measure = monthlyMeasure;
  if (tab) { state.tab = tab; state.tray = true; }
}

const ctx = () => contextOf(state);
const mapSource = () => ({province: 'provinces', district: 'districts', subdistrict: 'units'})[mapLevelOf(state)];

/* ---------- moving around ---------- */
/** Open an area: the page answers with what it has and again when the province's files are in. */
async function open(at, {fromHistory = false, fit = true} = {}) {
  const moved = at !== state.at;
  state.at = at;
  if (moved) { state.direction = ''; state.page = 0; state.bornIn = null; if (kindOf(at) !== 'country') state.scope = 'here'; if (mobilePortrait() && !fromHistory) state.tray = false; }
  update({fit, fromHistory, top: true});
  if (moved && at !== 'TH' && !state.tray) openMobilePanel();
  if (moved && !fromHistory) keepFocus();
  const code = provinceOf(at);
  if (complete(code)) return;
  await ensureProvince(code);
  if (provinceOf(state.at) === code) update({fit: state.fitted !== viewKey(), fromHistory: true});
}
/** An area opened from a list, a chip or a crumb takes the control away with it: the reader goes on from the area's panel. */
function keepFocus() {
  const e = document.activeElement;
  if (!e || e === document.body || !e.checkVisibility()) $('panel-view').focus({preventScroll: true});
}
const complete = code => code === 'TH' ? state.phases.has('TH') : state.files.has(code) && state.docs.has(code) && state.phases.has(code) && state.frames.has(code);
/** The four files of a province (or the country's pyramids), each optional for the others. */
function ensureProvince(code) {
  if (state.loading.has(code)) return state.loading.get(code);
  const take = (map, key, work, part, then) => (map.has(key) ? null : work().then(v => { map.set(key, v); then?.(v); return true; }, e => { console.warn(part, code, e); partial(part); return false; })
    .then(came => { if (came && provinceOf(state.at) === code) update({fromHistory: true, fit: false}); }));
  const jobs = [take(state.phases, code, () => phaseTwoData(code, VERSION), 'subdistricts', v => { if (code !== 'TH') { state.areas.addProvince(code, v.file.areas); registerAreaNames(v.file.areas); } })];
  if (code !== 'TH') {
    jobs.push(take(state.files, code, () => projectionFile(code, state.index, VERSION), 'projection', v => state.years.addProvince(code, v)),
      take(state.docs, code, () => publishedProjection(code, state.index), 'published'),
      take(state.frames, code, () => frameOf(code), 'frames'));
  }
  const work = Promise.all(jobs).finally(() => state.loading.delete(code));
  state.loading.set(code, work);
  return work;
}
const PARTIAL = {
  subdistricts: ['ข้อมูลรายตำบล', 'บางส่วนของแผงไม่แสดงชื่อตำบล พีระมิด และกราฟรายเดือน', 'Subdistrict data', 'Some parts show no subdistrict names, pyramids or monthly charts'],
  projection: ['ประมาณการของจังหวัดนี้', 'แผงและแผนที่ไม่แสดงตัวเลขอนาคตและภาพรายรุ่นของพื้นที่ในจังหวัดนี้', 'The projection of this province', 'The panel and the map show no projection and no generations inside this province'],
  published: ['ช่วงที่น่าจะเป็นของจังหวัดนี้', 'ไม่แสดงกราฟและช่วงของแต่ละอำเภอ', 'The likely ranges of this province', 'District charts and ranges are not shown'],
  frames: ['ขอบเขตอำเภอและตำบล', 'แผนที่ไม่แสดงอำเภอและตำบล แผงข้อมูลและตารางยังใช้ได้', 'District and subdistrict outlines', 'The map shows no districts or subdistricts; the panel and the table still work'],
  provinces: ['ขอบเขตจังหวัด', 'แผนที่ไม่แสดงจังหวัด แผงข้อมูลและตารางยังใช้ได้', 'Province outlines', 'The map shows no provinces; the panel and the table still work'],
  history: ['ผลทายอดีต', 'ถาด “แม่นแค่ไหน” ไม่แสดงภาพและตาราง ส่วนอื่นของหน้ายังใช้ได้', 'The past tries', 'The “How accurate” view shows no pictures or tables; the rest of the page still works'],
  places: ['รายชื่ออำเภอและตำบลทั่วประเทศ', 'ค้นหาตำบลและอันดับทั่วประเทศใช้ไม่ได้', 'The nationwide list', 'Subdistrict search and nationwide rankings are not available'],
};
function partial(key) {
  const w = PARTIAL[key];
  if (w) dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: w[0], effect: w[1], labelEn: w[2], effectEn: w[3]}}));
}
/** The long test is read when its view opens, once. */
async function ensureHistory() {
  if (state.history || state.historyFailed) return state.history;
  try { state.history = await historyData(VERSION); } catch (e) { console.warn('Back-test', e); state.historyFailed = true; partial('history'); }
  return state.history;
}
async function ensurePlaces() {
  if (state.places) return state.places;
  try {
    state.places = await placesData(VERSION);
    for (const [code, subs] of Object.entries(state.places.subdistricts)) { state.areas.addProvince(code, subs); registerAreaNames(Object.fromEntries(Object.entries(subs).map(([k, v]) => [`${code}/S/${k}`, {th: v[0], en: v[1]}]))); }
  } catch (e) { console.warn('Places', e); partial('places'); }
  return state.places;
}

function choose(changes, {fit = false} = {}) {
  Object.assign(state, changes);
  state.page = 0;
  update({fit});
}

/* ---------- render ---------- */
/** The control that had the focus, found again after its part of the page is written anew. */
function focusKey(root) {
  const e = document.activeElement;
  if (!root.contains(e)) return '';
  if (e.dataset?.action) return `[data-action="${CSS.escape(e.dataset.action)}"]${e.dataset.id ? `[data-id="${CSS.escape(e.dataset.id)}"]` : ''}`;
  if (e.matches?.('input[type="radio"]')) return `input[name="${e.name}"][value="${e.value}"]`;
  if (e.matches?.('summary')) return e.parentElement.dataset.fold ? `details[data-fold="${e.parentElement.dataset.fold}"] > summary` : '';
  return e.id ? `#${CSS.escape(e.id)}` : '';
}
function write(root, html) {
  const key = focusKey(root);
  root.innerHTML = html;
  if (key) root.querySelector(key)?.focus({preventScroll: true});
}
// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one.
const market = createMarket({fetchJSON: json, dataset: 'population'});
/** The page draws the way to 2573 itself. */
function marketView() {
  return {code: state.at, skip: ['change']};
}

function update({fit = false, fromHistory = false, top = false} = {}) {
  const c = ctx(), view = $('panel-view'), y = view.closest('#panel').scrollTop;
  write(view, c.reading.state === 'loading' ? `<header class="li-head place-head"><p class="eyebrow">${esc(levelWord(c.at))}</p><h2>${c.areas.html(c.at, {word: true})}</h2></header><p class="hint">${L('กำลังโหลดข้อมูลพื้นที่…', 'Loading the area…')}</p>` : renderPanel(c));
  market.mount(view, marketView(), {before: '.provenance'});
  $('panel').scrollTop = top ? 0 : y;
  $('panel').dataset.mode = c.at === 'TH' ? 'overview' : 'area';
  fillFolds(c);
  renderCrumbs();
  computeFills(c);
  renderControls(c);
  renderLegend(c);
  renderAha(c);
  paintMap();
  renderLabels(c);
  renderTray(c);
  renderTable(c);
  document.title = pageTitle(c.at === 'TH' ? 'Population' : c.areas.name(c.at));
  $('announcement').innerHTML = c.reading.state === 'loading' ? '' : findingHtml(c);
  if (!fromHistory) save();
  if (fit) fitView();
}
function renderCrumbs() {
  const {at, areas} = state, code = provinceOf(at), kind = kindOf(at), sel = {province: at === 'TH' ? '' : code};
  const district = kind === 'district' ? at : kind === 'subdistrict' ? districtOf(at) : '';
  if (district) sel.area = {id: district.slice(-4), name: areas.name(district), province: code};
  if (kind === 'subdistrict') sel.sub = {id: at.slice(-6), name: areas.name(at) || at.slice(-6), province: code, district: district.slice(-4), districtName: areas.name(district)};
  const crumbs = buildBreadcrumb(sel, {dataset: 'population', provinceByCode: id => (areas.provinces.includes(id) ? {code: id, th: areas.name(id)} : null),
    areaWord: id => (EN ? '' : id === 'BKK' ? 'เขต' : 'อำเภอ'), subWord: id => (EN ? '' : id === 'BKK' ? 'แขวง' : 'ตำบล')});
  if (EN) crumbs[0].label = 'Thailand';
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
}
const SPANS = {past: 2020, now: SPAN.base, ahead: SPAN.last};
const spanOf = year => (year < SPAN.base ? 'past' : year > SPAN.base ? 'ahead' : 'now');
function renderControls(c) {
  $('measure').value = state.group;
  for (const b of document.querySelectorAll('.metric-switch [data-span]')) { const on = b.dataset.span === spanOf(state.year); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
  for (const box of document.querySelectorAll('.year-control')) {
    const input = box.querySelector('input'), text = `${december(state.year)}${isModelled(state.year) ? ` · ${L('ประมาณการ', 'projection')}` : ''}`;
    if (Number(input.value) !== state.year) input.value = String(state.year);
    input.setAttribute('aria-valuetext', text);
    box.querySelector('output').textContent = december(state.year);
    box.dataset.span = spanOf(state.year);
    const play = box.querySelector('[data-action="play"]');
    play.setAttribute('aria-pressed', String(Boolean(state.playing)));
    play.setAttribute('aria-label', state.playing ? L('หยุดเล่น', 'Stop') : L('เล่นทีละปี จาก 2556 ถึง 2573', 'Play year by year, 2013 to 2030'));
  }
  $('by-switch').hidden = kindOf(c.at) !== 'province';
  for (const b of $('by-switch').querySelectorAll('button')) { b.textContent = capital(insideWord(provinceOf(c.at), b.dataset.id)); b.setAttribute('aria-pressed', String(b.dataset.id === state.by)); }
}
/** The short finding, with the area's name marked as Thai where it has no English one. */
const findingHtml = c => esc(shortFinding(c)).replace(esc(c.areas.name(c.at, {word: true})), c.areas.html(c.at, {word: true}));
function renderAha(c) {
  const el = $('map-aha');
  el.hidden = c.reading.state === 'loading';
  el.innerHTML = el.hidden ? '' : `<div><h2>${findingHtml(c)}</h2></div><button type="button" class="btn" data-action="open-panel">${L('ดูต่อ', 'More')}</button>`;
}

/* ---------- the folded parts of the panel ---------- */
function fillFolds(c) { if (state.folds.pyramid) fillPyramid(c); if (state.folds.monthly) fillMonthly(c); }
const optionHtml = (value, text, on) => `<option value="${esc(value)}"${on ? ' selected' : ''}>${esc(text)}</option>`;
/** The age-sex pyramid: every measured round, and the projected one of the year on view where the area shows its age groups. */
function fillPyramid(c) {
  const body = $('pyramid-body');
  if (!body) return;
  if (!c.phase || !c.phase.file.areas[c.at]) { body.innerHTML = `<p class="hint">${L('กำลังโหลดพีระมิด…', 'Loading the pyramid…')}</p>`; return; }
  const {index, file} = c.phase, area = file.areas[c.at], ahead = isModelled(c.year) && c.cube ? {period: `${c.year}-12`, base: `${SPAN.base}-12`, changed: false, values: pyramidValues(c.cube[c.year - SPAN.base - 1])} : null;
  const rounds = [...index.snapshots, ...(ahead ? [ahead.period] : [])], p = state.pyramid, last = index.snapshots.at(-1);
  const period = p.chosen && rounds.includes(p.period) ? p.period : c.year < SPAN.base && rounds.includes(`${c.year}-12`) ? `${c.year}-12` : ahead ? `${SPAN.base}-12` : last;
  const compare = p.chosen && rounds.includes(p.compare) ? p.compare : ahead ? ahead.period : c.year < SPAN.base ? `${SPAN.base}-12` : '2020-12';
  const view = pyramidHtml(ahead ? {...index, snapshots: rounds} : index, ahead ? {...area, pyr: [...area.pyr, ahead.values], out: [...area.out, null]} : area, period, compare, c.at.includes('/') ? null : file.pyramidSegments,
    {L, fmt: num, month, scope: levelWord(c.at), nameHtml: c.areas.html(c.at), unitTh: subdistrictWord(c.at), projected: ahead});
  const options = on => rounds.map(r => optionHtml(r, r === ahead?.period ? `${month(r)} · ${L('ประมาณการ', 'projected')}` : month(r), r === on)).join('');
  write(body, `<div class="pyramid-controls"><label>${L('ปีที่ดู (แท่ง)', 'Year (bars)')}<select id="pyramid-period">${options(period)}</select></label><label>${L('เทียบกับ (เส้นขอบ)', 'Against (outline)')}<select id="pyramid-compare">${options(compare)}</select></label></div>${view.plot}<div class="pyramid-notes">${view.notes}</div>
<details class="trend-table-fold"><summary>${L('ดูเป็นตาราง', 'View as a table')}</summary><div class="table-scroll">${view.table}</div></details>`);
}
const pyramidValues = ages => [0, 101].flatMap(sex => Array.from({length: 21}, (_, b) => { let n = 0; for (let a = b * 5; a < Math.min(b * 5 + 5, 101); a++) n += ages[sex + a]; return Math.round(n); }));

const monthlyCache = {key: '', html: ''};
/** The register month by month since January 2013, by the shared trend module; a subdistrict's file holds its total only. */
async function fillMonthly(c) {
  const body = $('monthly-body');
  if (!body) return;
  const {at} = c, sub = kindOf(at) === 'subdistrict', wanted = state.monthly.measure || MEASURE_OF[c.group], measure = sub ? 'population' : wanted, {chip, chart} = state.monthly, key = [at, measure, chip, chart, Boolean(c.phase)].join('|');
  if (monthlyCache.key === key) { write(body, monthlyCache.html); return; }
  try {
    const pack = await detailPack(provinceOf(at), state.latest);
    if (at !== state.at || !$('monthly-body')) return;
    const whole = packMeasure(pack, measure), area = c.phase?.file.areas[at], doc = sub ? area && subdistrictTrend(whole, at, area, c.phase.index.months) : whole;
    if (!doc) { $('monthly-body').innerHTML = `<p class="hint">${L('กราฟรายเดือนจะแสดงเมื่อโหลดข้อมูลตำบลได้', 'The monthly chart appears when the subdistrict data loads.')}</p>`; return; }
    const chips = chipsOf(doc, at), on = chips.includes(chip) ? chip : 'all', indexed = at !== 'TH' && chart !== 'count', compare = sub ? [area.d] : comparisonOf(at);
    const blocks = trendBlocks(doc, at, LANG_ID, id => state.areas.name(id), {chip: on, indexed, compare});
    const names = {'1y': L('1 ปี', '1 year'), '5y': L('5 ปี', '5 years'), '10y': L('10 ปี', '10 years'), all: L('ทั้งหมด', 'All')}, read = dateLabel(state.latest.retrievedAt[measure][provinceOf(at)], LANG_ID);
    const html = `<div class="chart-tools">${sub ? '' : `<label>${L('นับใคร', 'Who is counted')}<select id="monthly-measure">${MEASURES.map(([id, th, en]) => optionHtml(id, L(th, en), id === measure)).join('')}</select></label>`}${at === 'TH' ? '' : `<label>${L('ดูเป็น', 'Show')}<select id="monthly-chart">${optionHtml('auto', L('เทียบกับพื้นที่ใหญ่กว่า เริ่มที่ 100', 'Beside the larger area, from 100'), indexed)}${optionHtml('count', L('จำนวนคน', 'People'), !indexed)}</select></label>`}</div>
${blocks?.chart ? (indexed ? blocks.chart.replace(L('ดัชนี: ค่าปีแรกของแต่ละเส้น = 100', 'Index: the first year of each line = 100'), L('ทุกเส้นเริ่มที่ 100 เท่ากัน', 'Every line starts at 100')) : blocks.chart).replaceAll('นิยามเปลี่ยนตั้งแต่', 'วิธีนับเปลี่ยนตั้งแต่') : `<p class="hint">${L('ไม่มีข้อมูลในช่วงนี้', 'No figures in this period')}</p>`}
<div class="trend-chips" role="group" aria-label="${L('ช่วงกราฟ', 'Chart period')}">${chips.map(id => `<button type="button" class="trend-chip" data-action="range" data-id="${id}" aria-pressed="${id === on}">${names[id]}</button>`).join('')}</div>
${blocks?.table ? `<details class="trend-table-fold"><summary>${L('ดูเป็นตาราง', 'View as a table')}</summary>${blocks.table}</details>` : ''}
${monthlyJumps(c, month).map(t => `<p class="hint">${esc(t)}</p>`).join('')}<p class="hint">${sub ? L('ระดับตำบลมีรายเดือนเฉพาะยอดรวม', 'By month a subdistrict has its total only') : L('ยอดนี้รวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนที่กำลังย้าย', 'This total also holds non-Thai nationals, the central house register and people moving')} · ${L('ทะเบียนราษฎร ผ่านชุดข้อมูล Administrative Area', 'Civil registration via the Administrative Area dataset')} · ${L('อ่าน', 'read')} ${esc(read)}</p>`;
    monthlyCache.key = key; monthlyCache.html = html;
    write($('monthly-body'), html);
  } catch (e) {
    console.warn('Monthly', e);
    if ($('monthly-body')) $('monthly-body').innerHTML = `<p class="hint">${L('เปิดข้อมูลรายเดือนไม่ได้ หรือแพ็กเปลี่ยนรุ่นแล้ว', 'The monthly pack is unavailable or its release has changed.')}</p>`;
  }
}

/* ---------- colours and legend ---------- */
const share1 = v => percentText(v, LANG_ID);
function computeFills(c) {
  const fills = new Map(), ids = c.mapAreas, marks = {hidden: 0, none: 0}, count = c.year === SPAN.base;
  const rows = ids.map(id => c.readings.of(id, c.group, c.year));
  const model = count ? buildCountRamp(rows.map(r => r.value), {unit: L('คน', 'people'), format: num}) : buildChangeRamp(rows.map(r => r.share).filter(v => v !== undefined && v !== null), {format: share1});
  // 3D: a column is as tall as the people of the year on view; one scale for every year of these areas, so a column that grows means more people
  const peopleOf = (id, year) => c.years.group(id, year, c.group) ?? 0;
  const top = state.view3d ? Math.max(1, ...ids.flatMap(id => [SPAN.first, 2017, SPAN.base, SPAN.last].map(y => peopleOf(id, y)))) : 1, tall = state.view3d ? columnHeight(c) : 0;
  rows.forEach((r, i) => {
    const d = count ? (r.value === null ? 'none' : 'up') : directionOf(r), h = state.view3d ? peopleOf(ids[i], c.year) / top * tall : 0;
    if (d === 'none') { fills.set(ids[i], {nodata: true}); marks.none++; }
    else if (d === 'hidden') { fills.set(ids[i], {fill: cssVar('--surface-soft', '#E5E9E6'), soft: true, h}); marks.hidden++; }
    else fills.set(ids[i], {fill: model.lut[model.indexOf(count ? r.value : r.share)], h});
  });
  state.fills = fills;
  state.legend = {model, marks};
}
const boxOf = at => (at === 'TH' ? [THAILAND[0][0], THAILAND[0][1], THAILAND[1][0], THAILAND[1][1]] : featureOf(at)?.properties.bbox) ?? null;
function featureOf(at) {
  const kind = kindOf(at), id = kind === 'province' ? at : at.slice(at.lastIndexOf('/') + 1);
  const list = kind === 'province' ? state.provincesGeo : state.frames.get(provinceOf(at))?.[kind === 'district' ? 'districts' : 'areas'];
  if (!list) return null;
  list.byId ||= new Map(list.features.map(f => [String(f.properties.id), f]));
  return list.byId.get(id) ?? null;
}
function columnHeight(c) {
  if (c.at === 'TH') return 180000;
  const b = boxOf(c.mapAt) ?? boxOf(provinceOf(c.at));
  return b ? Math.max(1500, Math.hypot((b[2] - b[0]) * 108000, (b[3] - b[1]) * 110540) * 0.3) : 40000;
}
function renderLegend(c) {
  const {model, marks} = state.legend, who = GROUP_WORDS[c.group].tile, noun = c.at === 'TH' ? L('จังหวัด', 'Provinces') : insideWord(provinceOf(c.at), c.mapLevel), count = c.year === SPAN.base, ahead = isModelled(c.year);
  const title = count ? `${noun} · ${who} ${december(SPAN.base)} (${L('คน', 'people')})` : `${noun} · ${who} ${spanText(c.year)} (%)`;
  $('legend-title').innerHTML = `${esc(capital(title))}${ahead ? ` ${projectedTag()}` : ''}`;
  const say = count ? L(`41 ระดับสีตามลำดับจำนวนคน ต่ำสุด ${num(model.min)} สูงสุด ${num(model.max)}`, `41 colours by rank of the number of people, from ${num(model.min)} to ${num(model.max)}`)
    : L(`41 ระดับสีรอบศูนย์ ส้ม = ลด เขียว = เพิ่ม ปลายทั้งสองข้าง ${share1(-(model.limit || 0))} และ ${share1(model.limit || 0)}`, `41 colours around zero: orange is a loss, green a gain; the ends stand for ${share1(-(model.limit || 0))} and ${share1(model.limit || 0)}`);
  const key = (cls, text) => `<span class="legend-step legend-state"><i class="${cls}" aria-hidden="true"></i>${esc(text)}</span>`;
  $('legend-body').innerHTML = `${c.mapAreas.length ? rampLegendHTML(model, say) || `<span class="hint">${L('ยังไม่มีค่าให้แสดง', 'Nothing to show yet')}</span>` : `<span class="hint">${L('กำลังโหลดพื้นที่ย่อย…', 'Loading the areas inside…')}</span>`}${marks.hidden ? key('legend-soft', L('ยังคาดได้ไม่แม่นพอ', 'not accurate enough to show')) : ''}${marks.none ? key('legend-nodata', L('ไม่มีข้อมูลปีนี้', 'no figures for this year')) : ''}`;
  requestAnimationFrame(() => { seatLegend(); spaceTicks($('map-legend')); });
}
/** A tick whose label would touch its neighbour on this ramp's actual width steps aside; the last one always stays. */
function spaceTicks(root) {
  for (const ramp of root?.querySelectorAll('.ramp-ticks') || []) {
    const ticks = [...ramp.querySelectorAll('.ramp-tick')];
    ticks.forEach(t => t.classList.remove('is-crowded'));
    if (ticks.length < 3 || !ramp.offsetWidth) continue;
    const shown = [ticks[0]];
    for (const t of ticks.slice(1)) {
      const last = t === ticks.at(-1);
      while (shown.length > 1 && last && shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left) shown.pop().classList.add('is-crowded');
      if (shown.at(-1).getBoundingClientRect().right + 4 > t.getBoundingClientRect().left && !last) { t.classList.add('is-crowded'); continue; }
      shown.push(t);
    }
  }
}

/* ---------- map ---------- */
const featureId = at => at.slice(at.lastIndexOf('/') + 1);
function paintMap() {
  if (!state.map || !state.loaded) return;
  const {map, at} = state, code = provinceOf(at), source = mapSource(), frame = at === 'TH' ? null : state.frames.get(code) ?? null;
  if ((frame ? code : '') !== state.shownFrame) { setFrame(map, frame); state.shownFrame = frame ? code : ''; state.painted = null; state.hover = null; state.selected = null; state.open = null; }
  const fills = new Map([...state.fills].map(([id, f]) => [featureId(id), f])), ids = source === 'provinces' ? state.areas.provinces : (source === 'districts' ? frame?.districts : frame?.areas)?.features.map(f => String(f.properties.id)) ?? [];
  if (state.painted && state.painted !== source) paintStates(map, state.painted, state.paintedIds, new Map());
  paintStates(map, source, ids, fills);
  state.painted = source; state.paintedIds = ids;
  setLevel(map, source, state.view3d);
  const mark = (name, key, id) => { const old = state[name]; if (old && (old.key !== key || old.id !== id)) flag(map, old.key, name, null, old.id); if (id) flag(map, key, name, id, null); state[name] = id ? {key, id} : null; };
  mark('open', kindOf(at) === 'subdistrict' || kindOf(at) === 'district' ? 'districts' : 'provinces', at === 'TH' ? '' : kindOf(at) === 'province' ? at : featureId(kindOf(at) === 'district' ? at : districtOf(at)));
  mark('selected', 'units', kindOf(at) === 'subdistrict' && frame ? featureId(at) : '');
}
/** Chips in the order of how many people the reading moves; an unclear or withheld one takes the light chip. */
function renderLabels(c) {
  if (!state.labels) return;
  const count = c.year === SPAN.base, items = [];
  for (const id of c.mapAreas) {
    const r = c.readings.of(id, c.group, c.year), f = featureOf(id), center = f?.properties.label;
    if (!center) continue;
    const d = count ? 'up' : directionOf(r), value = count ? (r.value === null ? '' : num(r.value)) : r.share === undefined || r.share === null ? '' : share1(r.share);
    items.push({id, name: c.areas.name(id), thai: c.areas.isThaiOnly(id), value, center, swatch: state.fills.get(id)?.soft ? '' : state.fills.get(id)?.fill, quiet: ['unclear', 'hidden', 'none'].includes(d) || (kindOf(c.at) === 'subdistrict' && id !== c.at), selected: id === c.at,
      title: `${c.areas.name(id, {word: true})} · ${tipText(c, r)}`, rank: id === c.at ? Infinity : count ? r.value ?? -1 : Math.abs(r.change ?? 0)});
  }
  state.labels.update(items.sort((a, b) => b.rank - a.rank));
}
function tipText(c, r) {
  const who = GROUP_WORDS[c.group].tile;
  if (r.kind === 'count') return r.value === null ? L('ไม่มีข้อมูล', 'no data') : `${who} ${num(r.value)} ${L('คน', 'people')}`;
  const d = directionOf(r);
  if (d === 'none') return L(`ไม่มีข้อมูล ${december(c.year)}`, `no data for ${december(c.year)}`);
  if (d === 'hidden') return L('ยังคาดได้ไม่แม่นพอ จึงไม่แสดง', 'not accurate enough to show');
  const ahead = r.kind === 'ahead';
  return `${who} ${share1(r.share)} · ${num(r.before)} → ${ahead ? L('ราว ', 'about ') : ''}${people(r.after, ahead ? c.year : SPAN.base)}${d === 'unclear' ? L(' · ยังไม่ชัดว่าเพิ่มหรือลด', ' · too close to call') : ''}`;
}
const viewKey = () => `${state.at}|${state.view3d}|${Boolean(state.at === 'TH' || state.frames.has(provinceOf(state.at)))}`;
function fitView() {
  if (!state.map) return;
  const {map, at} = state, kind = kindOf(at), box = boxOf(at) ?? boxOf(provinceOf(at)) ?? boxOf('TH');
  const grow = kind === 'subdistrict' ? 0.25 : 0.04, dx = (box[2] - box[0]) * grow, dy = (box[3] - box[1]) * grow;
  const target = at === 'TH' ? THAILAND : [[box[0] - dx, box[1] - dy], [box[2] + dx, box[3] + dy]], padding = cameraPadding(target);
  state.fitted = viewKey();
  const whole = map.cameraForBounds(THAILAND, {padding: at === 'TH' ? padding : cameraPadding(THAILAND)});
  if (whole && Number.isFinite(whole.zoom)) { const floor = Math.max(2, Math.min(MIN_ZOOM, whole.zoom - 0.6)); if (Math.abs(floor - map.getMinZoom()) > 0.01) map.setMinZoom(floor); }
  map.fitBounds(target, {padding, maxZoom: 14, pitch: state.view3d ? 50 : 0, bearing: state.view3d ? -12 : 0, duration: reduced() ? 0 : 700});
}
/**
 * Room for the areas: above the tray, and clear of the legend either over it or beside it — whichever shows them larger. A phone
 * keeps clear of its dock or of the open sheet.
 */
function cameraPadding(box) {
  const el = $('map'), h = el.clientHeight, w = el.clientWidth, frame = el.getBoundingClientRect(), phone = mobilePortrait();
  const legend = (phone ? $('map-dock') : $('map-legend')).getBoundingClientRect(), tray = $('insights').getBoundingClientRect().height || 0;
  const sheet = phone && $('panel').classList.contains('is-open') ? $('panel').getBoundingClientRect().height : 0;
  const top = Math.min(64, h * 0.12), right = Math.min(64, w * 0.1), left = Math.min(32, w * 0.06);
  const over = {top, right, left, bottom: Math.max(sheet + 12, Math.min(h * 0.74, legend.height ? Math.max(tray, frame.bottom - legend.top) + 12 : tray + 24))};
  if (phone || !legend.height) return over;
  const beside = {top, right, left: Math.min(w * 0.6, legend.right - frame.left + 16), bottom: Math.min(h * 0.74, tray + 54)};
  const zoom = padding => state.map.cameraForBounds(box, {padding})?.zoom ?? -Infinity;
  return zoom(beside) > zoom(over) ? beside : over;
}
function setView3d(on) {
  state.view3d = on;
  $('toggle-3d').setAttribute('aria-pressed', String(on));
  document.querySelector('.map-panel').classList.toggle('is-3d', on);
  update({fit: true});
}
const MAP_LOCALE = {
  'Map.Title': L('แผนที่ประชากรในทะเบียนรายพื้นที่', 'Map of registered people by area'), 'NavigationControl.ZoomIn': L('ซูมเข้า', 'Zoom in'), 'NavigationControl.ZoomOut': L('ซูมออก', 'Zoom out'),
  'NavigationControl.ResetBearing': L('หมุนกลับทิศเหนือ (ลากเพื่อหมุนหรือเอียง)', 'Reset bearing (drag to rotate or tilt)'), 'AttributionControl.ToggleAttribution': L('เปิดหรือปิดเครดิตแผนที่', 'Toggle the map credits'),
};
function initMap() {
  state.mapTheme = document.documentElement.dataset.theme;
  const map = new maplibregl.Map({container: 'map', bounds: THAILAND, fitBoundsOptions: {padding: 24}, pitch: 0, maxPitch: 70, minZoom: MIN_ZOOM, renderWorldCopies: false,
    attributionControl: {compact: true, customAttribution: L('ข้อมูล: ทะเบียนราษฎร ผ่าน CityMETER · ขอบพื้นที่: CityMETER', 'Data: civil registration via CityMETER · outlines: CityMETER')},
    locale: MAP_LOCALE, style: buildMapStyle(state.mapTheme), pixelRatio: budgetPixelRatio(state.budget), maxTileCacheZoomLevels: state.budget.cacheZoomLevels, dragRotate: true});
  state.map = map;
  guardRetainedTiles(map, maplibregl.version);
  guardElevationFreeze(map, maplibregl.version);
  map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
  trackAttribution(map);
  state.labels = installAreaLabels(map, $('map'), {hostLabel: L('พื้นที่บนแผนที่', 'Areas on the map'), verb: L('กดเพื่อเปิด', 'press to open'), onSelect: open, maxLabels: 34,
    // chips keep clear of the tray, of the map's credit and, on a phone, of the dock
    reservedBottom: () => { const boxes = [$('insights'), $('map').querySelector('.maplibregl-ctrl-attrib'), ...(mobilePortrait() ? [$('map-dock')] : [])].map(e => e?.getBoundingClientRect()).filter(b => b?.height);
      return Math.max(28, $('map').getBoundingClientRect().bottom - Math.min(...boxes.map(b => b.top)) + 4); }});
  map.on('style.load', () => {
    installLayers(map, {provinces: state.provincesGeo});
    state.loaded = true;
    state.shownFrame = ''; state.painted = null; state.hover = null; state.selected = null; state.open = null;
    paintMap();
    renderLabels(ctx());
  });
  map.on('load', () => { fitView(); dispatchEvent(new CustomEvent('citymeter:map-ready')); });
  map.on('moveend', keepThailandInView);
  map.on('click', e => { const at = hit(e.point); if (at) open(at); });
  map.on('mousemove', onMapMove);
  map.on('mouseout', clearHover);
  map.on('error', e => console.warn('Map resource', e.error?.message || e));
  watchContext(map, () => dispatchEvent(new CustomEvent('citymeter:map-trouble', {detail: {kind: 'context-lost'}})));
}
/** The map's credit stays readable (family rule): its live height lifts the phone's dock, and a legend it would touch. */
function trackAttribution(map) {
  const panel = document.querySelector('.map-panel'), el = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  if (!el) return;
  let frame = 0;
  const set = () => {
    frame = 0;
    const box = el.getBoundingClientRect(), folded = el.classList.contains('maplibregl-compact') && !el.classList.contains('maplibregl-compact-show');
    panel.style.setProperty('--attrib-height', `${Math.ceil(box.height) + 10}px`);
    panel.classList.toggle('is-attrib-compact', folded);
    const legend = $('map-legend');
    panel.classList.toggle('is-legend-lifted', !mobilePortrait() && !folded && box.width > 0 && Boolean(legend.offsetWidth) && legend.getBoundingClientRect().right > box.left - 4);
    seatLegend();
    state.labels?.layout();
    spaceTicks(legend);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(set); };
  const observer = new ResizeObserver(schedule);
  for (const e of [el, $('map-legend')]) observer.observe(e);
  new MutationObserver(schedule).observe(el, {attributes: true, attributeFilter: ['class']});
  addEventListener('resize', schedule);
  set();
}
let boundsCheck = 0;
function keepThailandInView(e) {
  if (!e?.originalEvent) return;
  clearTimeout(boundsCheck);
  boundsCheck = setTimeout(() => {
    const {map} = state;
    if (map.isMoving?.()) return;
    const b = map.getBounds(), [dx, dy] = thailandShift({west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth()});
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    const c = map.getCenter();
    map.easeTo({center: [c.lng + dx, Math.max(-60, Math.min(60, c.lat + dy))], duration: reduced() ? 0 : 300});
  }, 0);
}
/** The area under a point: one of the level on view, else another district of the open province, else another province. */
function hit(point) {
  if (!state.loaded) return '';
  const {map, at} = state, code = provinceOf(at), source = mapSource(), has = id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none';
  const pick = layers => { const on = layers.filter(has); return on.length ? map.queryRenderedFeatures(point, {layers: on})[0] : null; };
  const first = pick(state.view3d ? [columnLayer(source)] : fillLayers(source)), id = first ? String(first.properties.id) : '';
  if (id && source === 'provinces') return id;
  if (id && source === 'districts') return `${code}/D/${id}`;
  if (id && state.fills.has(`${code}/S/${id}`)) return `${code}/S/${id}`;
  // outside the areas read: the outlines still tell where the point is
  const p = map.unproject(point), inside = list => list?.features.find(f => { const b = f.properties.bbox; return b && p.lng >= b[0] && p.lng <= b[2] && p.lat >= b[1] && p.lat <= b[3] && contains(f.geometry, [p.lng, p.lat]); });
  const district = at === 'TH' ? null : inside(state.frames.get(code)?.districts);
  if (district) { const d = `${code}/D/${district.properties.id}`; return d === at || (kindOf(at) === 'subdistrict' && d === districtOf(at)) ? '' : d; }
  const province = inside(state.provincesGeo);
  return province && province.properties.id !== code ? province.properties.id : '';
}
function contains(geometry, [x, y]) {
  let odd = false;
  for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) for (const ring of polygon) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}
function setHover(at) {
  const {map} = state, key = at ? {province: 'provinces', district: 'districts', subdistrict: 'units'}[kindOf(at)] : '', id = at ? featureId(at) : '', old = state.hover;
  if (old && (old.key !== key || old.id !== id)) flag(map, old.key, 'hover', null, old.id);
  if (id) flag(map, key, 'hover', id, null);
  state.hover = id ? {key, id} : null;
}
let moving = 0;
function onMapMove(e) {
  if (!state.loaded || moving) return;
  moving = requestAnimationFrame(() => {
    moving = 0;
    const at = hit(e.point), tip = $('map-tip');
    setHover(at);
    state.map.getCanvas().style.cursor = at ? 'pointer' : '';
    tip.hidden = !at;
    if (!at) return;
    const c = {group: state.group, year: state.year}, read = state.fills.has(at);
    tip.innerHTML = `<strong>${state.areas.html(at, {word: true})}</strong><span>${esc(read ? tipText(c, state.readings.of(at, state.group, state.year)) : L('กดเพื่อเปิด', 'Press to open'))}</span>`;
    const w = $('map').clientWidth;
    tip.style.left = `${Math.max(8, Math.min(e.point.x + 14, w - tip.offsetWidth - 8))}px`;
    tip.style.top = `${Math.max(e.point.y - tip.offsetHeight - 10, 52)}px`;
  });
}
function clearHover() { if (state.map && state.loaded) setHover(''); $('map-tip').hidden = true; }

/* ---------- the tray and the table ---------- */
function renderTray(c) {
  const view = trayView(c, state.tab, state.fills);
  $('chart-scope').textContent = view.scope;
  for (const t of TRAY_TABS) { const b = $(`tab-${t.id}`), on = state.tray && state.tab === t.id; b.setAttribute('aria-selected', String(on)); b.tabIndex = state.tab === t.id ? 0 : -1; }
  $('insight-content').hidden = !state.tray;
  $('insights').classList.toggle('is-collapsed', !state.tray);
  document.querySelector('.map-panel').classList.toggle('is-under-tray', state.tray);
  $('insights').dataset.tab = state.tab;
  if (state.tray) $(`tab-${state.tab}`).scrollIntoView({block: 'nearest', inline: 'nearest'});
  $('toggle-insights').setAttribute('aria-expanded', String(state.tray));
  $('toggle-insights').textContent = state.tray ? L('ย่อ', 'Hide') : L('เปิดกราฟ', 'Open');
  const ownYear = state.tray && state.tab === 'generations';
  $('tray-year').hidden = !ownYear;
  $('chart-scope').hidden = ownYear;
  $('map-legend').classList.toggle('has-tray-year', ownYear);
  $('chart').setAttribute('aria-labelledby', `tab-${state.tab}`);
  if (!state.tray) { $('chart').replaceChildren(); return; }
  if (state.tab === 'areas' && c.at === 'TH' && c.scope !== 'here' && !state.places) ensurePlaces().then(() => renderTray(ctx()));
  if (state.tab === 'history' && !state.history && !state.historyFailed) ensureHistory().then(() => renderTray(ctx()));
  const chart = $('chart'), y = chart.scrollTop, same = chart.dataset.tab === state.tab;
  write(chart, view.html);
  chart.dataset.tab = state.tab;
  chart.scrollTop = same ? y : 0;
}
function openTray(open, {tab = state.tab, focus = false} = {}) {
  const moved = open !== state.tray || tab !== state.tab;
  state.tray = open; state.tab = tab;
  if (open) closeMobilePanel();
  renderTray(ctx());
  syncTray();
  save();
  if (focus) (open ? $(`tab-${tab}`) : $('toggle-insights')).focus({preventScroll: true});
  if (moved) requestAnimationFrame(() => { if (!mobilePortrait() || !open) fitView(); });
}
/** The tray's live height lifts the legend, the dock, the table and the map's own controls above it (the family's rule). */
function syncTray() {
  document.documentElement.style.setProperty('--bottom-panel-height', `${Math.round($('insights').getBoundingClientRect().height)}px`);
  seatLegend();
  state.labels?.layout();
}
/** Over a tall tray the map is short: the legend lets go of its slider and its key before it reaches the toolbar. */
function seatLegend() {
  const legend = $('map-legend');
  legend.classList.remove('is-tight');
  if (mobilePortrait() || !legend.offsetHeight) return;
  legend.classList.toggle('is-tight', legend.getBoundingClientRect().top < document.querySelector('.map-toolbar').getBoundingClientRect().bottom + 8);
}
function renderTable(c) {
  $('results').hidden = !state.tableOpen;
  $('open-table').setAttribute('aria-expanded', String(state.tableOpen));
  if (!state.tableOpen) return;
  const rows = tableRows(c), pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE)), noun = c.at === 'TH' ? L('จังหวัด', 'provinces') : insideWord(provinceOf(c.at), c.mapLevel);
  state.page = Math.min(state.page, pages - 1);
  $('results-title').innerHTML = `${c.areas.html(c.mapAt, {word: c.mapAt !== 'TH'})} · ${num(rows.length)} ${esc(noun)}`;
  $('results-head').innerHTML = [L('อันดับ', 'No.'), L('พื้นที่', 'Area'), ...tableHeads(c)].map(t => `<th scope="col">${esc(t)}</th>`).join('');
  $('result-rows').innerHTML = rows.slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE).map((r, i) => `<tr${r.id === c.at ? ' class="is-selected"' : ''}><td class="data-number">${r.order === -Infinity ? '–' : num(state.page * PAGE_SIZE + i + 1)}</td><th scope="row"><button type="button" class="row-name" data-action="open" data-id="${esc(r.id)}">${c.areas.html(r.id)}</button></th>${r.cells.map(t => `<td class="data-number">${esc(t)}</td>`).join('')}</tr>`).join('');
  $('page-label').textContent = `${num(state.page + 1)} / ${num(pages)}`;
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = state.page >= pages - 1;
  $('table-hint').textContent = `${GROUP_WORDS[c.group].tile} · ${spanText(c.year)} · ${L('เรียงเหมือนแผนที่ กดชื่อเพื่อเปิดพื้นที่', 'in the order of the map; press a name to open it')}`;
}

/* ---------- controls ---------- */
function openMobilePanel() { if (mobilePortrait()) { $('panel').classList.add('is-open'); $('mobile-panel').setAttribute('aria-expanded', 'true'); } }
function closeMobilePanel() { $('panel').classList.remove('is-open'); $('mobile-panel').setAttribute('aria-expanded', 'false'); }
function setTable(on) { state.tableOpen = on; state.page = 0; renderTable(ctx()); if (on) { closeMobilePanel(); $('toggle-table').focus({preventScroll: true}); } else $('open-table').focus({preventScroll: true}); save(); }
function stopPlaying() { clearInterval(state.playing); state.playing = 0; }
/** Year by year from 2013 (or from the year on view) to 2030, once; any other choice of a year stops it. */
function play() {
  if (state.playing) { stopPlaying(); renderControls(ctx()); return; }
  if (state.year >= SPAN.last) choose({year: SPAN.first});
  state.playing = setInterval(() => {
    if (state.year >= SPAN.last - 1) stopPlaying();
    choose({year: Math.min(SPAN.last, state.year + 1)});
  }, PLAY_MS);
  renderControls(ctx());
}
function setYear(year, {playing = false} = {}) { if (!playing) stopPlaying(); if (YEARS.includes(year) && year !== state.year) choose({year}); else renderControls(ctx()); }
function openHelp(section) {
  const d = $('usage-help');
  if (!d.open) d.showModal();
  if (section) d.querySelector(`#help-${section}`)?.scrollIntoView({block: 'start'});
}
function onAction(event) {
  const b = event.target.closest('[data-action]');
  if (!b) return;
  const {action, id} = b.dataset;
  const act = {
    open: () => open(id), group: () => choose({group: id, monthly: {...state.monthly, measure: ''}}), by: () => choose({by: id, direction: ''}), direction: () => choose({direction: state.direction === id ? '' : id}),
    tray: () => openTray(!(state.tray && state.tab === id && b.closest('.insight-heading')), {tab: id, focus: true}), scope: () => { state.scope = id; renderTray(ctx()); },
    'pick-generation': () => { state.picked = state.picked === id ? '' : id; renderTray(ctx()); },
    start: () => { if (id) { state.start = Number(id); renderTray(ctx()); $('chart').querySelector('button[data-action="start"]:not([disabled])')?.focus({preventScroll: true}); } },
    'born-back': () => stepBorn(-1), 'born-on': () => stepBorn(1),
    'assume-reset': () => choose({setting: {mig: 'now', births: 'trend'}}), range: () => { state.monthly.chip = id; fillMonthly(ctx()); },
    play, 'open-panel': openMobilePanel, help: () => openHelp(id),
    'crumb-country': () => open('TH'), 'crumb-province': () => open(provinceOf(state.at)), 'crumb-area': () => open(kindOf(state.at) === 'subdistrict' ? districtOf(state.at) : state.at),
    'crumb-expand': () => b.closest('.crumbs')?.classList.add('is-expanded'),
  }[action];
  act?.();
}
function stepBorn(by) { const born = Math.max(1935, Math.min(SPAN.base - 1, ctx().bornIn + by)); state.bornIn = born; renderTray(ctx()); save(); }
function wireSearch() {
  const input = $('search'), list = $('search-results'), {areas} = state;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const run = () => {
    const q = input.value.trim();
    if (!q) { close(); return; }
    const hits = areas.search(q);
    list.innerHTML = hits.map(at => { const above = [kindOf(at) === 'subdistrict' ? areas.html(districtOf(at), {word: true}) : '', kindOf(at) === 'province' ? '' : areas.html(provinceOf(at))].filter(Boolean).join(' · ');
      return `<li role="option"><button type="button" data-action="open" data-id="${esc(at)}"><span>${areas.html(at, {word: true})}</span><span class="hint">${esc(levelWord(at))}${above ? ` · ${above}` : ''}</span></button></li>`; }).join('')
      + (state.places ? (hits.length ? '' : `<li class="hint">${L('ไม่พบพื้นที่ชื่อนี้', 'No area has this name')}</li>`) : `<li class="hint">${L('กำลังโหลดชื่อตำบลทั่วประเทศ…', 'Loading the names of every subdistrict…')}</li>`);
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  input.addEventListener('focus', () => ensurePlaces().then(() => { if (document.activeElement === input) run(); }), {once: true});
  input.addEventListener('input', run);
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
    if (e.key === 'Enter') { e.preventDefault(); list.querySelector('button')?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('button')?.focus(); }
  });
  list.addEventListener('click', e => { if (e.target.closest('button')) { close(); input.value = ''; } });
  list.addEventListener('keydown', e => {
    const items = [...list.querySelectorAll('button')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(i + 1, items.length - 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? input : items[i - 1]).focus(); }
    if (e.key === 'Escape') { e.stopPropagation(); close(); input.focus(); }
  });
  $('filters').addEventListener('submit', e => e.preventDefault());
}
/** Arrow keys inside a group of buttons that act as one control. */
function arrowKeys(buttons, choose) {
  buttons.forEach((b, i) => b.addEventListener('keydown', e => {
    const by = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1}[e.key];
    if (!by) return;
    e.preventDefault();
    const next = buttons[(i + by + buttons.length) % buttons.length];
    choose(next);
    next.focus();
  }));
}
function wire() {
  document.body.addEventListener('click', onAction);
  $('measure').innerHTML = GROUPS.map(g => `<option value="${g}">${esc(GROUP_WORDS[g].tile)}</option>`).join('');
  $('measure').addEventListener('change', e => choose({group: e.target.value, monthly: {...state.monthly, measure: ''}}));
  const spans = [...document.querySelectorAll('.metric-switch [data-span]')];
  for (const b of spans) b.addEventListener('click', () => setYear(SPANS[b.dataset.span]));
  arrowKeys(spans, b => setYear(SPANS[b.dataset.span]));
  arrowKeys(TRAY_TABS.map(t => $(`tab-${t.id}`)), b => openTray(true, {tab: b.dataset.id}));
  for (const input of document.querySelectorAll('.year-control input')) {
    let frame = 0;
    input.addEventListener('input', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setYear(Number(input.value))); });
  }
  const panel = $('panel-view');
  panel.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'mig' || t.name === 'births') { state.folds.assume = true; choose({setting: {...state.setting, [t.name]: t.value}}); }
    else if (t.id === 'pyramid-period' || t.id === 'pyramid-compare') { state.pyramid = {period: $('pyramid-period').value, compare: $('pyramid-compare').value, chosen: true}; fillPyramid(ctx()); }
    else if (t.id === 'monthly-measure') { state.monthly.measure = t.value; fillMonthly(ctx()); }
    else if (t.id === 'monthly-chart') { state.monthly.chart = t.value; fillMonthly(ctx()); }
  });
  document.addEventListener('toggle', e => {
    const id = e.target.dataset?.fold;
    if (!id || state.folds[id] === e.target.open) return;
    state.folds[id] = e.target.open;
    if (e.target.open && id === 'pyramid') fillPyramid(ctx());
    if (e.target.open && id === 'monthly') fillMonthly(ctx());
  }, true);
  $('toggle-insights').onclick = () => openTray(!state.tray);
  new ResizeObserver(syncTray).observe($('insights'));
  $('theme').onchange = applyTheme;
  $('fit-map').onclick = fitView;
  $('country-map').onclick = () => open('TH');
  $('toggle-3d').onclick = () => setView3d(!state.view3d);
  $('open-table').onclick = () => setTable(!state.tableOpen);
  $('toggle-table').onclick = () => setTable(false);
  $('prev-page').onclick = () => { state.page--; renderTable(ctx()); };
  $('next-page').onclick = () => { state.page++; renderTable(ctx()); };
  $('open-help').onclick = $('open-help-sheet').onclick = () => openHelp();
  $('close-help').onclick = () => $('usage-help').close();
  $('mobile-panel').onclick = () => ($('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel());
  $('close-mobile-panel').onclick = closeMobilePanel;
  wireSearch();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ($('theme').value === 'auto') applyTheme(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('usage-help').open || e.target.closest('input, select, textarea') || state.at === 'TH') return;
    open(parentOf(state.at));
  });
}
function applyTheme() {
  const value = $('theme').value, next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) { state.loaded = false; state.mapTheme = next; state.map.setStyle(buildMapStyle(next), {diff: false}); }
}

/* ---------- start ---------- */
async function start() {
  try {
    const [latest, names, index, national, country, outlines] = await Promise.all([json(`data/latest.json?${VERSION}`), json(`data/areas.json?${VERSION}`), projectionIndex(VERSION), yearsData(VERSION),
      projectionIndex(VERSION).then(i => publishedProjection('TH', i)), provinceOutlines().catch(e => { console.warn(e); partial('provinces'); return null; })]);
    Object.assign(state, {latest, index, areas: createAreas(names.names), provincesGeo: outlines});
    registerAreaNames(Object.fromEntries(Object.entries(names.names).map(([id, [th, en]]) => [id, {th, en}])));
    state.years = createYears(index, national);
    state.docs.set('TH', country);
    state.readings = createReadings({years: state.years, index, published: code => state.docs.get(code) ?? null});
    provinceByDistrict = new Map(Object.keys(names.names).filter(id => id.includes('/D/')).map(id => [id.slice(-4), provinceOf(id)]));
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    restore(nav.read());
    applyTheme();
    wire();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: () => ({})});
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    const code = provinceOf(state.at);
    if (code !== 'TH') {
      // a link to an area opens on that area: its files first (the launch card stands), a slow one for eight seconds at most
      await Promise.race([ensureProvince(code), new Promise(done => setTimeout(done, 8000))]);
      if (kindOf(state.at) === 'subdistrict' && state.areas.hasSubdistricts(code) && !state.areas.known(state.at)) state.at = code;
    }
    update();
    syncTray();
    if (state.at !== 'TH' && !state.tray) openMobilePanel();
    dispatchEvent(new CustomEvent('citymeter:ready'));
    if (code === 'TH') ensureProvince('TH'); else ensureProvince(code).then(() => update({fromHistory: true, fit: state.fitted !== viewKey()}));
    startMap();
  } catch (e) {
    console.error(e);
    dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: L('เปิดไฟล์ประชากรไม่ได้ ลองโหลดหน้านี้ใหม่', 'The population files could not be opened. Reload this page.'), phase: 'data'}}));
  }
}
async function startMap() {
  try { await loadMapLibrary(); initMap(); } catch (e) {
    console.error(e);
    $('map-failure').hidden = false;
    $('map-failure').innerHTML = `<p>${esc(L('แผนที่โหลดไม่สำเร็จ แผงข้อมูล ถาด และตารางยังใช้ได้', 'The map did not load; the panel, the tray and the table still work'))}</p><p class="hint">${esc(mapTrouble(e))}</p>`;
  }
}
// Developer hook for live checks in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, open, choose, openTray, ctx, fitView};
start();
