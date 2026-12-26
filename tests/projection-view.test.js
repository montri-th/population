// What the page says and draws about the coming five years: words in both languages, the band, the border between measured
// and projected, a changed assumption, withheld areas, the address and the ranking.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aboutText, bandOf, cautions, changedRows, cohortCard, findingText, GROUP_OF, groupOfPyramid, MEASURE_OF, moversHtml, moversOf, newestText, outlookChart, outlookOf, outlookTable,
  percentText, readSetting, round3, scenarioText, settingOf, sureText, thaiLevels, untestedText, withheldText, writeSetting} from '../js/projection-view.js';
import {createYears} from '../js/years.js';
import {GROUPS, RECOMMENDED} from '../js/projection-model.js';
import {pyramidHtml} from '../js/subdistrict-view.js';
import {periodLabel} from '../js/shell/trend.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
const index = read('data/projection/TH.json'), doc = read('tests/fixtures/published-projection-KKN.json');
const measured = read('data/subdistricts/TH.json');
const provinces = {}, store = createYears(index, read('data/projection/years.json'));
function province(code) {
  if (!provinces[code]) { provinces[code] = {file: read(`data/projection/${code}.json`), areas: read(`data/subdistricts/${code}.json`).areas}; store.addProvince(code, provinces[code].file); }
  return provinces[code];
}
const outlook = (at, group = 'tot') => outlookOf({index, doc, file: at === 'TH' ? null : province(at.slice(0, 3)).file, store}, at, group);
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const thai = /[ก-๙]/;

test('a projected figure has three significant figures, a range shares one scale, a change keeps its sign', () => {
  assert.deepEqual([57070, 1700746, 485, 63263485].map(round3), [57100, 1700000, 485, 63300000]);
  assert.equal(aboutText(1700746, 'th'), '1.70 ล้าน');
  assert.equal(aboutText([1686301, 1715440], 'en'), '1.69–1.72 million');
  assert.equal(aboutText([54831, 58758], 'th'), '54,800–58,800');
  assert.deepEqual([percentText(-3.25, 'th'), percentText(16.2, 'en'), percentText(0.01, 'en')], ['−3.3%', '+16%', '0.0%']);
});

test('the first finding is one sentence: the figure, its range and the change, or that the change cannot be told', () => {
  assert.equal(findingText(outlook('KKN'), 'th'), 'ธ.ค. 2573 คาดว่าจะเหลือราว 1.70 ล้านคน (ช่วง 1.69–1.72 ล้าน) ลดลงราว 57,200 คน หรือ 3.3% จาก ธ.ค. 2568');
  assert.equal(findingText(outlook('KKN'), 'en'), 'Dec 2030: about 1.70 million people (range 1.69–1.72 million), 57,200 or 3.3% fewer than in Dec 2025');
  assert.equal(findingText(outlook('KKN', 'g60'), 'th'), 'ธ.ค. 2573 คาดว่าจะมีคนอายุ 60 ปีขึ้นไปราว 469,000 คน (ช่วง 457,000–481,000) เพิ่มขึ้นราว 74,200 คน หรือ 19% จาก ธ.ค. 2568');
  assert.match(findingText(outlook('KKN/S/400114'), 'th'), /ราว 56,700 คน \(ช่วง 54,300–59,400\) ใกล้เคียงกับ 55,095 คนเมื่อ ธ\.ค\. 2568 จึงยังบอกไม่ได้ว่าจะเพิ่มหรือลด/);
  for (const at of ['TH', 'KKN', 'KKN/D/4001', 'KKN/S/400114']) for (const g of GROUPS) {
    const o = outlook(at, g);
    assert.equal(o.status, 'projected', `${at} ${g}`);
    assert.ok(!thai.test(findingText(o, 'en')) && !thai.test(sureText(o, 'en')), `${at} ${g}`);
    assert.ok(o.low.every((v, h) => v <= o.value[h] && o.value[h] <= o.high[h]), `${at} ${g}`);
  }
});

test('a subdistrict is read from its own file: every measured December since 2013, the band of its class', () => {
  const o = outlook('KKN/S/400114', 'g0_14'), own = province('KKN').file.areas['KKN/S/400114'];
  assert.deepEqual(o.months.slice(0, 2).concat(o.months.at(-1)), ['2013-12', '2014-12', '2025-12']);
  assert.equal(o.history.at(-1), 7243);
  assert.equal(o.klass.id, 'sp');
  assert.deepEqual([o.low[4], o.high[4]], bandOf(own.v[1][4], index.bands.g0_14[own.k][4]));
  const pyramid = province('KKN').areas['KKN/S/400114'].pyr.at(-1);
  assert.equal(GROUPS.slice(1).reduce((s, g) => s + groupOfPyramid(pyramid, g), 0), groupOfPyramid(pyramid, 'tot'));
  assert.match(sureText(o, 'th'), /^ลองทายตำบลที่มีชายวัย 19–23 ปีมากผิดปกติล่วงหน้า 5 ปีมาแล้ว 11 ครั้งตั้งแต่ปี 2553 ปกติพลาดราว 3\.4% · 9 ใน 10 ครั้งพลาดไม่เกิน 9\.3%$/);
  assert.deepEqual(cautions(o, index, 'th').map(c => c.id), ['special']);
  assert.ok(!/ค่าย|ทหาร|army|camp|soldier/i.test(cautions(o, index, 'th')[0].text + cautions(o, index, 'en')[0].text), 'a sign in the figures, no claim about an institution');
});

test('areas that miss the test say why and carry no figure; a small one gives its total only', () => {
  const held = outlook('CBI/S/200401');
  assert.equal(held.status, 'withheld');
  assert.equal(held.value, undefined);
  assert.match(withheldText(held, index, 'th'), /เปลี่ยนถึง 3\.5% ในปีเดียว ตำบลแบบนี้ปกติทายพลาดราว 3\.9% เกินเกณฑ์ 3% ที่หน้านี้ตั้งไว้/);
  assert.ok(!thai.test(withheldText(held, index, 'en')));
  assert.ok(!/proj-line|proj-band/.test(outlookChart(held, {lang: 'th'})), 'measured only');
  const byDistrict = Object.entries(province('CBI').file.areas).find(([, a]) => a.k === 6 && a.u < 0.03)[0];
  assert.match(withheldText(outlook(byDistrict), index, 'en'), /its district's register moved more than 3\.0% in one year/);
  const small = Object.keys(province('TRT').file.areas).concat(Object.keys(province('PNA').file.areas)).find(id => province(id.slice(0, 3)).file.areas[id].v?.length === 1)
    ?? (() => { for (const code of Object.keys(index.files)) { const id = Object.keys(province(code).file.areas).find(a => province(code).file.areas[a].v?.length === 1); if (id) return id; } return null; })();
  assert.equal(outlook(small).status, 'projected');
  assert.equal(outlook(small, 'g0_14').status, 'totalOnly');
  assert.ok(cautions(outlook(small), index, 'th').some(c => c.id === 'small'));
});

test('sizes read as people, and Bangkok keeps its own words for districts and subdistricts', () => {
  const peers = at => sureText(outlook(at), 'th').match(/^ลองทาย(.*?)ล่วงหน้า/)[1];
  assert.equal(peers('AYA/S/140404'), 'ตำบลขนาดไม่ถึง 2,500 คน');
  assert.equal(peers('MSN/S/580105'), 'ตำบลขนาด 5,000–9,999 คน');
  assert.equal(peers('BKK/S/104702'), 'แขวงและตำบลขนาด 20,000 คนขึ้นไป');
  assert.deepEqual([peers('KKN'), peers('KKN/D/4001'), peers('TH')], ['ทุกจังหวัด', 'ทุกอำเภอและเขต', 'ทุกจังหวัด']);
  assert.match(sureText(outlook('BKK/S/104702'), 'en'), /^Tried 11 times since 2010, five years ahead: subdistricts of 20,000 people or more were usually off by about [\d.]+%, and 9 times in 10 by [\d.]+% or less\.$/);
  const held = Object.keys(province('BKK').file.areas).find(id => id.includes('/S/') && outlook(id)?.status === 'withheld');
  assert.match(withheldText(outlook(held), index, 'th'), /^ยังไม่แสดงตัวเลขอนาคตของแขวงนี้ เพราะ/);
  assert.ok(!/ประมาณการ/.test(outlookTable(outlook(held), {lang: 'th'})), 'the table of a withheld area speaks of actual figures only');
});

test('a district whose register moved 3 % or more in a base year has no projection, and the page says why', () => {
  const held = Object.keys(index.districtMoves.districts);
  assert.equal(held.length, 9);
  for (const at of ['BKK/D/1001', 'BKK/D/1002', 'BKK/D/1013']) assert.deepEqual([outlook(at).status, outlook(at).value], ['withheld', undefined], at);
  const o = outlook('BKK/D/1001');
  assert.match(withheldText(o, index, 'th'), /^ยังไม่แสดงตัวเลขอนาคตของเขตนี้ เพราะทะเบียนเคยเปลี่ยนถึง 3\.3% ในปีเดียว เขตและอำเภอแบบนี้ปกติทายพลาดราว 5\.1% ขณะที่ที่อื่นพลาดราว 0\.6%$/);
  assert.match(withheldText(o, index, 'en'), /^No projection for this district yet: its register moved 3\.3% in one year\. Districts like this are usually off by about 5\.1%, others by about 0\.6%\.$/);
  assert.ok(o.history.every(Number.isFinite), 'the measured years stay');
  assert.equal(outlook('KKN/D/4001').status, 'projected');
  assert.deepEqual(cautions(outlook('KKN/D/4001'), index, 'th').filter(c => c.id === 'moved'), []);
});

test('the chart draws a border where measuring stops, the projection dashed on its own ground over the tested band, and nothing after 2030', () => {
  const o = outlook('KKN'), html = outlookChart(o, {newest: {month: '2026-11', value: 1750753}, lang: 'th'});
  for (const part of ['proj-zone', 'proj-band', 'proj-base', 'proj-line', 'trend-line']) assert.ok(html.includes(part), part);
  assert.match(html, /<div class="proj-sides"[^>]*><span>ตัวเลขจริง<\/span><span>ประมาณการ<\/span>/);
  const tips = [...html.matchAll(/data-tip="([^"]*)"/g)].map(m => m[1].split('\n'));
  assert.equal(tips.length, 18, 'thirteen measured Decembers and five projected ones');
  assert.deepEqual(tips[12], ['ธ.ค. 2568 · ตัวเลขจริง', '1,757,961 คน']);
  assert.deepEqual(tips.at(-1), ['ธ.ค. 2573 · ประมาณการ', 'ราว 1.70 ล้านคน', 'น่าจะอยู่ระหว่าง 1.69–1.72 ล้าน']);
  assert.ok(tips[13].at(-1).includes('พ.ย. 2569 · ตัวเลขจริง 1,750,753 คน'));
  assert.ok(!/2574|2031/.test(text(html)));
  assert.ok(!/#[0-9a-f]{3,6}\b|opacity/i.test(html), 'tokens only');
  assert.ok(!thai.test(outlookChart(o, {lang: 'en'})));
  const table = outlookTable(o, {lang: 'en'});
  assert.equal((table.match(/<tr[ >]/g) || []).length, 20, 'two headings, thirteen measured and five projected Decembers');
  assert.ok(table.indexOf('Actual') < table.indexOf('1,757,961') && table.indexOf('1,757,961') < table.indexOf('Projection'), 'actual figures first, then the projection under its own heading');
  assert.equal(newestText(o, '2026-11', 1750753, 'th'), 'ล่าสุด พ.ย. 2569 มีจริง 1,750,753 คน ต่างจากที่คาดไว้ 0.1%');
});

test('a changed assumption shows the recommended line as its reference, no band, and says it has not been tested', () => {
  const at = 'KKN/S/400114', o = outlook(at), {file} = province('KKN'), state = {mig: 'none', births: 'trend'};
  const values = changedRows(index, file, at, settingOf(state)).map(r => r[0]);
  assert.equal(Math.round(values.at(-1)), 53718);
  assert.equal(changedRows(index, file, at, settingOf({mig: 'now', births: 'trend'})), null);
  const html = outlookChart(o, {changed: values, lang: 'th'});
  assert.ok(html.includes('proj-line') && html.includes('proj-changed') && !html.includes('proj-band'));
  assert.ok(!/ช่วงที่น่าจะเป็น|น่าจะอยู่ระหว่าง/.test(html));
  assert.equal(untestedText('th'), 'แบบนี้ยังไม่เคยลองทายอดีต จึงยังบอกช่วงที่น่าจะเป็นไม่ได้');
  assert.equal(scenarioText(o, values, o.value, state, 'th'), 'ถ้าไม่มีการย้ายเข้า–ออก ธ.ค. 2573 จะมีราว 53,700 คน น้อยกว่าที่คาดไว้ราว 3,010 คน');
  const both = scenarioText(o, values, o.value, {mig: 'more', births: 'flat'}, 'en');
  assert.match(both, /^If net migration is 1\.5 times that of recent years and the birth rate stays as it is now, Dec 2030: about 53,700 people/);
});

test('the setting travels in the address; the recommended one writes nothing and an unknown word is the recommended one', () => {
  for (const [query, state] of [['', {mig: 'now', births: 'trend'}], ['mig=0', {mig: 'none', births: 'trend'}], ['mig=150&births=flat', {mig: 'more', births: 'flat'}]]) {
    assert.deepEqual(readSetting(new URLSearchParams(query)), state);
    const out = new URLSearchParams();
    writeSetting(out, state);
    assert.equal(out.toString(), query);
  }
  assert.deepEqual(readSetting(new URLSearchParams('mig=300&births=up')), {mig: 'now', births: 'trend'});
  assert.deepEqual(settingOf({mig: 'now', births: 'trend'}), {...RECOMMENDED});
  assert.deepEqual(Object.keys(MEASURE_OF).map(g => GROUP_OF[MEASURE_OF[g]]), [...GROUPS]);
});

test('the ranking orders by people, names the uncertain ones, and every row opens its area', () => {
  const rows = [{id: 'A', name: 'A', base: 1000, value: 1500}, {id: 'B', name: 'B', base: 1000, value: 400}, {id: 'C', name: 'C', base: 1000, value: 1010, unsure: true}, {id: 'D', name: 'D', base: 10, value: 10}];
  const ranked = moversOf(rows);
  assert.deepEqual([ranked.up.map(r => r.id), ranked.down.map(r => r.id), ranked.rising, ranked.falling, ranked.of], [['A', 'C'], ['B'], 1, 1, 4]);
  const html = moversHtml(ranked, 'en');
  assert.equal((html.match(/data-action="open"/g) || []).length, 3);
  assert.match(html, /unclear/);
  assert.match(text(html), /A \+500 \+50%/);
  assert.match(text(html), /B −600 −60%/);
});

test('the pyramid names the projected round in words, rounds its counts and never calls it a break of definition', () => {
  const area = {...province('BKK').areas.BKK}, values = area.pyr.at(-1).map(v => v + 0.4);
  const rounds = {...measured, snapshots: [...measured.snapshots, '2030-12']};
  const html = pyramidHtml(rounds, {...area, pyr: [...area.pyr, values.map(Math.round)], out: [...area.out, null]}, '2026-11', '2030-12', [{id: 'a', from: '2013-01', to: '2017-09'}, {id: 'b', from: '2017-10', to: '2026-11'}],
    {L: (_, en) => en, fmt: n => n.toLocaleString('en-US'), month: p => periodLabel(p, 'en'), scope: 'Province', nameHtml: 'Bangkok', projected: {period: '2030-12', base: '2025-12', changed: false}});
  assert.match(html.plot, /Dec 2030 · projected/);
  assert.match(html.notes, /Read the overall shape, not single bars/);
  assert.ok(!/different counting definitions/.test(html.notes));
});

test('the line breaks where the source starts to hold more places', () => {
  const lines = html => (html.match(/<polyline class="trend-line"/g) || []).length;
  assert.equal(lines(outlookChart(outlook('KKN'), {lang: 'th'})), 1 + 1, 'one line and its key');
  assert.equal(lines(outlookChart({...outlook('KKN'), seams: [{before: 2017}]}, {lang: 'th'})), 2 + 1);
});

test('the generation finding compares with the area above and leaves small groups out', () => {
  province('KKN');
  const {rows, best} = cohortCard(store, 'KKN/S/400111', 'KKN');
  assert.equal(best.id, 'y');
  assert.equal(best.now, 4177);                       // ต.แดงใหญ่ in the roadmap's card: 4,177 people, 1.45 times
  assert.equal(best.quotient.toFixed(2), '1.45');
  assert.ok(rows.every(r => r.now >= 300 || r.id !== best.id));
});
