/**
 * Population · the coming five years on the page: loads the projection files a view needs, draws the outlook of the open
 * area, the areas that gain and lose most, the projected columns of the subdistrict table, and lends the map and the
 * pyramid their projected figures. The words and marks are in js/projection-view.js, the method in js/projection-model.js.
 */
import {phaseTwoData, projectionFile, projectionIndex, publishedProjection} from './data.js';
import {kindOf, published, pyramidOf, districtOf, GROUPS, scenario, isRecommended} from './projection-model.js';
import {aboutText, bandOf, cautions, changedRows, COHORT_NAMES, cohortCard, findingText, fixed, GROUP_OF, groupOfPyramid, moversHtml, moversOf, newestText, outlookChart,
  outlookOf, outlookTable, peopleText, percentText, round3, scenarioText, settingOf, sureText, thaiLevels, tilesHtml, untestedText, withheldText} from './projection-view.js';
import {dateLabel, numberText} from './shell/trend.js';
import {escapeHtml as esc} from './subdistrict-view.js';

const note = (text, cls = '') => `<p${cls ? ` class="${cls}"` : ''}>${text}</p>`;

export function createOutlook(page) {
  const {$, L, lang, version} = page;
  let turn = 0, moversTurn = 0, view = null, moversLevel = 'district';
  const provinceOf = at => at.split('/')[0];

  /** The files behind an area: the index, the published file of its province, and the province's own file when needed. */
  async function filesOf(at, own) {
    const index = await projectionIndex(version), code = provinceOf(at), sub = kindOf(at) === 'subdistrict';
    const [doc, file, phase] = await Promise.all([publishedProjection(code, index),
      own && code !== 'TH' ? projectionFile(code, index, version) : null, sub ? phaseTwoData(code, version) : null]);
    return {index, doc, file, phase};
  }

  /** The setting that applies to the open area. The country's own ratios are the yardstick of migration, so only births can
   * change there; a migration setting chosen elsewhere stays in the address for the next area. */
  const choices = () => (page.state.at === 'TH' ? {mig: 'now', births: page.state.births} : page.state);
  const setting = () => settingOf(choices());
  const changedHere = () => !isRecommended(setting());

  /** Everything about the open area that comes from the projection. */
  async function render({ranking = true} = {}) {
    const mine = ++turn, {at} = page.state;
    if (view?.at !== at) {
      view = null;
      $('outlook-view').hidden = true;
      $('outlook-status').textContent = L('กำลังอ่านประมาณการ…', 'Loading the projection…');
    }
    $('retry-outlook').hidden = true;
    if (ranking) renderMovers();
    try {
      const files = await filesOf(at, kindOf(at) === 'subdistrict' || changedHere());
      if (mine !== turn) return;
      view = {at, ...files};
      draw();
    } catch (error) {
      if (mine !== turn) return;
      console.warn(error.message);
      $('outlook-view').hidden = true;
      $('outlook-status').textContent = L('เปิดหรือตรวจสอบไฟล์ประมาณการไม่ได้ ค่าที่วัดได้ยังดูได้ตามปกติ', 'The projection could not be loaded or verified. Measured figures still work.');
      $('retry-outlook').hidden = false;
    }
  }

  function draw() {
    if (!view || view.at !== page.state.at) return;
    const {index, doc, file, phase} = view, {at, measure} = page.state;
    const area = phase?.file.areas[at], group = GROUP_OF[measure] ?? 'tot';
    const list = GROUPS.map(g => outlookOf({index, doc, file, area, snapshots: phase?.index.snapshots}, at, g));
    const o = list[GROUPS.indexOf(group)];
    if (!o) {
      $('outlook-view').hidden = true;
      $('outlook-status').textContent = L('ยังไม่มีประมาณการของพื้นที่นี้', 'There is no projection for this area yet.');
      return;
    }
    const open = list[0].status === 'projected', rows = open && (file || at === 'TH') ? changedRows(index, file, at, setting()) : null;
    if (rows) list.forEach((x, i) => { if (x.status === 'projected') x.changed = rows.map(r => r[i]); });
    const changed = o.status === 'projected' ? o.changed ?? null : null;
    const newest = newestOf(at, group);

    $('outlook-status').textContent = GROUP_OF[measure] ? '' : L('ตัวชี้วัดนี้ไม่มีประมาณการ ด้านล่างคือคนทุกอายุ', 'This measure has no projection. The figures below are for all ages.');
    $('outlook-finding').textContent = o.status === 'withheld' ? withheldText(o, index, lang)
      : o.status === 'totalOnly' ? L(`${o.thai.subdistrict}นี้มีคนไม่ถึง 1,000 คน จึงไม่แสดงประมาณการรายช่วงอายุ`, 'This subdistrict has fewer than 1,000 people, so no projection is shown by age.')
        : changed ? scenarioText(o, changed, o.value, choices(), lang) : findingText(o, lang);
    $('outlook-finding').classList.toggle('outlook-quiet', o.status !== 'projected');
    const focused = $('outlook-tiles').contains(document.activeElement);
    $('outlook-tiles').innerHTML = tilesHtml(list, group, lang);
    if (focused) $('outlook-tiles').querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
    $('outlook-chart').innerHTML = outlookChart(o, {changed, newest, lang});
    const notes = [], warned = o.status === 'projected' ? cautions(o, index, lang) : [], box = c => note(esc(c.text), 'outlook-caution');
    const warnings = warned.filter(c => c.id !== 'moved').map(box);
    $('outlook-warning').innerHTML = warned.filter(c => c.id === 'moved').map(box).join('');  // beside the finding it qualifies
    if (o.status === 'projected') {
      if (changed) notes.push(note(untestedText(lang), 'outlook-caution'));
      else notes.push(note(`<b>${L('แม่นแค่ไหน', 'How sure')}</b> ${esc(sureText(o, lang))}`));
      if (!changed) notes.push(...warnings);
    }
    if (o.status === 'withheld') notes.push(note(L(`<button type="button" class="link" data-area="${esc(districtOf(at))}">ดูประมาณการของทั้ง${o.thai.district}</button>`,
      `<button type="button" class="link" data-area="${esc(districtOf(at))}">See the projection of the whole district</button>`)));
    $('outlook-notes').innerHTML = notes.join('');
    const check = newestText(o, newest?.month ?? '', newest?.value ?? null, lang);
    $('outlook-more').innerHTML = (changed ? warnings.join('') : check ? note(esc(check)) : '') + note(esc(scopeText(o)));
    $('outlook-rows').innerHTML = outlookTable(o, {changed, lang});
    $('outlook-table').firstElementChild.textContent = o.status === 'projected' ? L('ดูประมาณการเป็นตาราง', 'View the projection as a table') : L('ดูค่าที่วัดได้เป็นตาราง', 'View the measured figures as a table');
    $('outlook-tag').hidden = !open;
    drawAssumptions(o.status === 'projected', at);
    drawSource(index, at, open);
    $('outlook-view').hidden = false;
  }

  /** What the projection counts, beside the total the page opens with. */
  function scopeText(o) {
    const base = numberText(o.history.at(-1), lang);
    return o.group === 'tot'
      ? L(`นับคนที่มีอายุในทะเบียน (${page.month(o.months.at(-1))}: ${base} คน) จึงน้อยกว่ายอดทั้งหมดด้านบน ซึ่งรวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนระหว่างย้าย`,
        `Counts people with an age in the register (${page.month(o.months.at(-1))}: ${base}), fewer than the total above, which also holds non-Thai nationals, the central house register and people moving.`)
      : L(`${page.month(o.months.at(-1))} วัดได้ ${base} คน`, `${page.month(o.months.at(-1))}: ${base} people measured`);
  }

  /** The newest measured month of the open area, from the pyramid files once they are there. */
  function newestOf(at, group) {
    const phase = page.phase;
    const area = phase?.file.province === provinceOf(at) || at === 'TH' ? phase?.file.areas[at] : null;
    if (!area || (area.of && area.n.at(-1) !== area.of)) return null;
    const value = groupOfPyramid(area.pyr.at(-1), group);
    return value === null ? null : {month: phase.index.snapshots.at(-1), value};
  }

  function drawAssumptions(shown, at) {
    const {mig, births} = page.state, changed = changedHere();
    $('assume').hidden = !shown;
    $('assume-mig').hidden = at === 'TH';
    for (const input of $('assume').querySelectorAll('input')) input.checked = input.value === (input.name === 'mig' ? mig : births);
    $('assume-reset').hidden = !changed;
    $('assume-result').textContent = !changed ? (at === 'TH' && mig !== 'now' ? L('ระดับประเทศปรับได้เฉพาะอัตราเกิด', 'For the country only the birth rate can be changed.') : '')
      : L('กราฟเทียบกับค่าที่แนะนำแล้ว แผนที่และอันดับพื้นที่ยังใช้ค่าที่แนะนำ', 'The chart compares it with the recommended figure. The map and the ranking keep the recommended one.');
  }

  /** Dataset · source · day it was read. */
  const sourceParts = (read, projected = true) => [projected ? L('Population · ประมาณการจากทะเบียนราษฎร ผ่าน CityMETER production', 'Population · projected from civil registration via CityMETER production')
    : L('Population · ทะเบียนราษฎร ผ่าน CityMETER production', 'Population · civil registration via CityMETER production'), L(`อ่าน ${dateLabel(read, lang)}`, `read ${dateLabel(read, lang)}`)];

  function drawSource(index, at, open) {
    const read = kindOf(at) === 'subdistrict' ? index.source.retrievedTo : view.doc.source.retrievedAt;
    $('outlook-source').firstElementChild.innerHTML = [...sourceParts(read, open), ...(open ? [L(`ฐาน ${page.month(index.time.base)}`, `base ${page.month(index.time.base)}`)] : []),
      L(`ขอบเขต ${page.atLevel(at)} ${page.nameHtml(at)}`, `boundary: ${page.atLevel(at)}, ${page.nameHtml(at)}`)].join(' · ');
  }

  // ---- areas that gain and lose most ----
  async function renderMovers() {
    const mine = ++moversTurn, {at, measure} = page.state, group = GROUP_OF[measure] ?? 'tot', g = GROUPS.indexOf(group);
    const kind = kindOf(at), code = provinceOf(at), thai = thaiLevels(at), subs = kind === 'district' || kind === 'subdistrict' || (kind === 'province' && moversLevel === 'subdistrict');
    $('movers-status').textContent = L('กำลังเรียงพื้นที่…', 'Ranking areas…');
    let index, rows = [], held = 0, scope, read;
    try {
      index = await projectionIndex(version);
      read = subs ? index.source.retrievedTo : (await publishedProjection(code, index)).source.retrievedAt;
      if (code === 'TH') {
        rows = Object.entries(index.provinces).map(([id, p]) => ({id, base: p.base[g], value: p.v[g].at(-1), range: p.range[g]}));
        scope = L('77 จังหวัด', '77 provinces');
      } else if (!subs) {
        const doc = await publishedProjection(code, index);
        rows = Object.entries(doc.areas).filter(([id]) => id.startsWith(`${code}/D/`)).map(([id, a]) =>
          ({id, base: a[group].history.at(-1), value: a[group].projection.at(-1)[0], range: a[group].projection.at(-1).slice(1), moved: id in index.districtMoves.districts}));
        scope = L(`${rows.length} ${thai.district}ใน${page.nameOf(code)}`, `${rows.length} districts of ${page.nameOf(code)}`);
      } else {
        const [file, phase] = await Promise.all([projectionFile(code, index, version), phaseTwoData(code, version)]);
        const district = kind === 'province' ? null : kind === 'district' ? at : districtOf(at), {snapshots} = phase.index, base = snapshots.indexOf(index.time.base);
        const inside = Object.entries(file.areas).filter(([id]) => id.includes('/S/') && (!district || districtOf(id) === district));
        rows = inside.filter(([, a]) => a.v?.[g]).map(([id, a]) => ({id, base: groupOfPyramid(phase.file.areas[id].pyr[base], group), value: a.v[g].at(-1), range: bandOf(a.v[g].at(-1), index.bands[group][a.k].at(-1))}));
        held = inside.length - rows.length;
        scope = L(`${rows.length} ${thai.subdistrict}ใน${page.nameOf(district ?? code)}`, `${rows.length} subdistricts of ${page.nameOf(district ?? code)}`);
        page.keepNames(phase);
      }
    } catch (error) {
      if (mine !== moversTurn) return;
      console.warn(error.message);
      $('movers').replaceChildren();
      for (const id of ['movers-scope', 'movers-note', 'movers-source']) $(id).textContent = '';
      $('movers-status').textContent = L('เปิดไฟล์ประมาณการไม่ได้', 'The projection could not be loaded.');
      return;
    }
    if (mine !== moversTurn) return;
    if (!rows.length) {
      $('movers').innerHTML = kind === 'province' ? levelsHtml() : '';
      for (const id of ['movers-scope', 'movers-note', 'movers-source']) $(id).textContent = '';
      $('movers-status').textContent = L(`ไม่มี${thai.subdistrict}ใดในพื้นที่นี้ที่แสดงประมาณการได้ เพราะทะเบียนเปลี่ยนเร็วผิดปกติ หรือมีคนน้อยเกินไป`,
        'No subdistrict here can be projected: the register changed unusually fast, or there are too few people.');
      return;
    }
    const ranked = moversOf(rows.map(r => ({...r, name: page.nameHtml(r.id) + (subs && kind === 'province' ? ` <small>${esc(page.nameOf(districtOf(r.id)))}</small>` : ''), unsure: r.range[0] <= r.base && r.base <= r.range[1]})));
    $('movers-status').textContent = '';
    const names = {tot: L('คนทุกอายุ', 'All ages'), g0_14: L('เด็ก 0–14 ปี', 'Ages 0–14'), g15_59: L('วัยทำงาน 15–59 ปี', 'Ages 15–59'), g60: L('60 ปีขึ้นไป', 'Ages 60 and over')};
    $('movers-scope').textContent = `${names[group]} · ${page.month(index.time.base)} → ${page.month(index.time.projection.at(-1))} · ${scope}`;
    $('movers').innerHTML = `${kind === 'province' ? levelsHtml() : ''}${moversHtml(ranked, lang)}`;
    const notes = [L(`จาก ${ranked.of} พื้นที่ เพิ่มชัด ${ranked.rising} ลดชัด ${ranked.falling} ที่เหลือเปลี่ยนน้อยกว่าความคลาดเคลื่อน`, `Of ${ranked.of} areas, ${ranked.rising} clearly gain and ${ranked.falling} clearly lose; the rest change by less than the error`)];
    if (held) notes.push(L(`ไม่รวม ${held} พื้นที่ที่ไม่แสดงประมาณการ`, `${held} areas without a projection are left out`));
    if ([...ranked.up, ...ranked.down].some(r => r.moved)) notes.push(L('† ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียว ตัวเลขนี้คลาดได้มาก', '† its register moved over 3% in one year, so this figure can miss by a lot'));
    $('movers-note').textContent = notes.join(' · ');
    $('movers-source').textContent = sourceParts(read).join(' · ');
  }
  const levelsHtml = () => `<div class="trend-chips movers-levels" role="group" aria-label="${L('ระดับพื้นที่', 'Area level')}">${[['district', L(thaiLevels(page.state.at).district, 'Districts')], ['subdistrict', L(thaiLevels(page.state.at).subdistrict, 'Subdistricts')]]
    .map(([id, text]) => `<button type="button" class="trend-chip" data-level="${id}" aria-pressed="${id === moversLevel}">${text}</button>`).join('')}</div>`;

  // ---- figures for the map, the subdistrict table and the pyramid ----
  /** {area: {base, value}} of the provinces, or of the districts of one province, in a projected December. */
  async function mapFigures(code, measure, year) {
    const group = GROUP_OF[measure], g = GROUPS.indexOf(group), index = await projectionIndex(version), h = index.time.projection.indexOf(year);
    if (!group || h < 0) return null;
    if (code === 'TH') return Object.fromEntries(Object.entries(index.provinces).map(([id, p]) => [id, {base: p.base[g], value: p.v[g][h]}]));
    const doc = await publishedProjection(code, index);
    return Object.fromEntries(Object.entries(doc.areas).map(([id, a]) => [id, {base: a[group].history.at(-1), value: a[group].projection[h][0]}]));
  }
  /** One subdistrict in a projected December: {base, value} or the reason it has none. */
  async function subdistrictFigures(code, measure, year) {
    const group = GROUP_OF[measure], g = GROUPS.indexOf(group), index = await projectionIndex(version), h = index.time.projection.indexOf(year);
    const [file, phase] = await Promise.all([projectionFile(code, index, version), phaseTwoData(code, version)]), base = phase.index.snapshots.indexOf(index.time.base);
    return id => {
      const a = file.areas[id];
      if (!group) return {state: 'out_of_scope'};
      if (!a?.v?.[g]) return {state: 'suppressed'};
      return {base: groupOfPyramid(phase.file.areas[id].pyr[base], group), value: a.v[g][h]};
    };
  }
  /** The projected pyramid of an area under the setting on the page, or null when its age groups are not shown. */
  async function pyramid(at) {
    const index = await projectionIndex(version), code = provinceOf(at), file = code === 'TH' ? null : await projectionFile(code, index, version);
    if (kindOf(at) === 'subdistrict' && file.areas[at]?.v?.length !== GROUPS.length) return null;
    const set = setting(), cube = isRecommended(set) ? published(index, file, at) : scenario(index, file, at, set);
    return {period: index.time.projection.at(-1), base: index.time.base, values: pyramidOf(cube.at(-1)).map(Math.round), changed: !isRecommended(set)};
  }

  /** The generation an area holds more of than the area above it, and how its number changed in five years against that area. */
  async function cohort(at) {
    const kind = kindOf(at), section = $('cohort-section');
    section.hidden = true;
    if (kind === 'country') return;
    const index = await projectionIndex(version), code = provinceOf(at), file = await projectionFile(code, index, version);
    if (at !== page.state.at || !file.areas[at]) return;
    const own = file.areas[at], parent = kind === 'province' ? index.country : file.areas[code];
    const {rows, best} = cohortCard(index, own, parent);
    if (!best) return;
    const above = kind === 'province' ? L('ประเทศ', 'Thailand') : L('จังหวัด', 'the province');
    const born = ([a, b]) => L(`เกิด ${a + 543}–${b + 543}`, `born ${a}–${b}`), times = v => fixed(v, 2, lang);
    const more = best.quotient >= 1.095, less = v => v <= 0.92;
    $('cohort-heading').textContent = L(`คนรุ่นไหนอยู่ที่นี่มากกว่าทั้ง${above}`, `Which generation this place holds more of than ${above}`);
    const five = best.stayed >= 1.05 ? L(`ห้าปีที่ผ่านมาคนรุ่นนี้ที่นี่เพิ่มขึ้นเมื่อเทียบกับทั้ง${above} (${times(best.stayed)} เท่า)`, `Over the last five years their number here rose against ${above} (${times(best.stayed)} times)`)
      : less(best.stayed) ? L(`ห้าปีที่ผ่านมาคนรุ่นนี้ที่นี่ลดลงเมื่อเทียบกับทั้ง${above} (${times(best.stayed)} เท่า)`, `Over the last five years their number here fell against ${above} (${times(best.stayed)} times)`)
        : L(`ห้าปีที่ผ่านมาคนรุ่นนี้ที่นี่เปลี่ยนไปใกล้เคียงกับทั้ง${above}`, `Over the last five years their number here changed about as much as in ${above}`);
    $('cohort-finding').textContent = more
      ? L(`${COHORT_NAMES[best.id]} (${born(best.born)}) ${numberText(best.now, lang)} คน เป็นสัดส่วน ${times(best.quotient)} เท่าของ${above} · ${five}`,
        `${COHORT_NAMES[best.id]} (${born(best.born)}): ${numberText(best.now, lang)} people, ${times(best.quotient)} times ${above === 'Thailand' ? "Thailand's" : "the province's"} share. ${five}.`)
      : L(`ไม่มีรุ่นไหนเด่นกว่าทั้ง${above} ใกล้ที่สุดคือ ${COHORT_NAMES[best.id]} ${times(best.quotient)} เท่า · ${five}`,
        `No generation stands out against ${above}. The nearest is ${COHORT_NAMES[best.id]}, ${times(best.quotient)} times the share. ${five}.`);
    const max = Math.max(...rows.flatMap(r => [r.share, r.parentShare])), pc = v => `${fixed(v * 100, 1, lang)}%`;
    const upper = kind === 'province' ? `<button type="button" class="link head-link" data-area="TH">${L('ประเทศ', 'Thailand')}</button>`
      : `<button type="button" class="link head-link" data-area="${esc(code)}" aria-label="${esc(L(`จังหวัด ${page.nameOf(code)}`, `Province, ${page.nameOf(code)}`))}">${L('จังหวัด', 'Province')}</button>`;
    $('cohort-bars').innerHTML = `<table class="phase-table cohort-table"><caption>${L(`สัดส่วนของคนทั้งหมด ${page.month(index.time.base)}`, `Share of all people, ${page.month(index.time.base)}`)}</caption><thead><tr><th scope="col">${L('รุ่น', 'Generation')}</th><th scope="col">${L('พื้นที่นี้', 'This place')}</th><th scope="col">${upper}</th><th scope="col">${kind === 'province' ? L('5 ปี เทียบประเทศ', 'Five years, vs Thailand') : L('5 ปี เทียบจังหวัด', 'Five years, vs province')}</th></tr></thead><tbody>${rows.map(r =>
      `<tr${r === best ? ' data-best' : ''}><th scope="row">${COHORT_NAMES[r.id]}<small>${born(r.born)}</small></th><td><span class="cohort-track" aria-hidden="true"><span class="cohort-bar" style="inline-size:${(r.share / max * 100).toFixed(1)}%"></span></span>${pc(r.share)}</td><td>${pc(r.parentShare)}</td><td>${r.stayed === null ? L('ไม่มีข้อมูล', 'No data') : `${times(r.stayed)} ${L('เท่า', '×')}`}</td></tr>`).join('')}</tbody></table>`;
    const flagged = own.f && best.id === 'z', jumped = own.k === index.classes.length - 1 || at in index.districtMoves.districts;
    $('cohort-note').textContent = `${jumped ? L('ทะเบียนของพื้นที่นี้กระโดดในปีเดียว ตัวเลขห้าปีจึงอาจมาจากการเปลี่ยนทะเบียนด้วย · ', 'The register here jumped in one year, so part of the five-year figure may be a change of registration. ') : ''}${flagged ? L('รุ่นนี้ทับกับชายวัย 19–23 ปีที่มากผิดปกติในทะเบียน ', 'This generation overlaps the unusually many men aged 19–23 in the register. ') : ''}${L('1.00 เท่า = เปลี่ยนไปเท่ากับพื้นที่ใหญ่ รวมทั้งการย้ายและการเสียชีวิต · นับจากทะเบียนบ้าน ธ.ค. 2563 และ ธ.ค. 2568 ปีเกิดคลาดได้ 1 ปี', '1.00 × = changed as much as in the larger area, moves and deaths together. Counted from the register, Dec 2020 and Dec 2025; birth years can be one year off.')}`;
    section.hidden = false;
  }

  $('outlook-tiles').addEventListener('click', event => {
    const tile = event.target.closest('[data-group]');
    if (tile) page.chooseGroup(tile.dataset.group);
  });
  $('assume').addEventListener('change', event => page.change({[event.target.name]: event.target.value}));
  $('assume-reset').addEventListener('click', () => {
    page.change({mig: 'now', births: 'trend'});
    const first = $('assume').querySelector(page.state.at === 'TH' ? '[name="births"][value="trend"]' : '[name="mig"][value="now"]');
    first.checked = true; // the redraw follows once the files are read; the button that had the focus goes away
    first.focus();
  });
  $('retry-outlook').addEventListener('click', () => render());
  $('outlook-notes').addEventListener('click', event => { const link = event.target.closest('[data-area]'); if (link) page.open(link.dataset.area); });
  $('cohort-bars').addEventListener('click', event => { const link = event.target.closest('[data-area]'); if (link) page.open(link.dataset.area); });
  $('movers').addEventListener('click', event => {
    const level = event.target.closest('[data-level]'), row = event.target.closest('[data-area]');
    if (level) {
      moversLevel = level.dataset.level;
      renderMovers().then(() => $('movers').querySelector(`[data-level="${moversLevel}"]`)?.focus({preventScroll: true}));
    } else if (row) page.open(row.dataset.area);
  });
  return {render, draw, renderMovers, mapFigures, subdistrictFigures, pyramid, cohort, about: v => peopleText(aboutText(v, lang), lang), percent: p => percentText(p, lang), round: round3};
}
