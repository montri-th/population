// What the page says: the panel, the three views of the tray and the table, in the words of the state on view (Thai; tests/page-en.test.js holds the English).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {contextOf} from '../js/context.js';
import {decembersText, renderPanel, shortFinding} from '../js/panel.js';
import {tableHeads, tableRows, trayView} from '../js/tray.js';
import {buildState, plain, read} from './helpers.js';

const state = await buildState({provinces: ['KKN', 'BKK', 'TRT', 'AYA', 'PKN'], places: true});
const at = (place, more = {}) => contextOf({...state, at: place, ...more});
const panel = (place, more) => renderPanel(at(place, more)), tray = (place, tab, more) => trayView(at(place, more), tab, new Map()).html;
const root = new URL('../', import.meta.url), text = path => readFileSync(new URL(path, root), 'utf8');

test('the panel opens with the finding: the change, the figure, its range and its place, named as a projection', () => {
  const html = panel('KKN'), words = plain(html);
  assert.match(words, /อีก 5 ปี · ธ\.ค\. 2568 → ธ\.ค\. 2573 ?ประมาณการ −3\.3% คนในทะเบียนจะเหลือราว 1\.70 ล้านคน จาก 1\.76 ล้านคน ค่าจริงน่าจะอยู่ในช่วง 1\.69–1\.72 ล้านคน/);
  assert.match(words, /ประเทศไทยช่วงเดียวกัน −2\.1% · อันดับ 44 จาก 77 จังหวัด/);
  assert.equal((html.match(/class="tile"/g) || []).length, 4);
  assert.match(html, /class="proj-tag">ประมาณการ/);
  assert.match(words, /ต่อเด็ก 1 คน มีคนอายุ 60 ปีขึ้นไป 1\.7 คน → ราว 2\.6 คน/);
  assert.match(words, /ที่มา Population · ทะเบียนราษฎร ผ่าน CityMETER production · อ่าน .* · ฐาน ธ\.ค\. 2568 แล้วประมาณการ · ขอบเขต จังหวัด ขอนแก่น \(CityMETER\)/);
  assert.equal(shortFinding(at('KKN')), 'ขอนแก่น: คนในทะเบียนจะลดลง 3.3% ภายใน ธ.ค. 2573');
});

test('a measured year speaks of what was measured and never of a projection', () => {
  const words = plain(panel('KKN', {year: 2015})).split('ทุกวัย ปีต่อปี')[0];
  assert.match(words, /10 ปีที่ผ่านมา · ธ\.ค\. 2558 → ธ\.ค\. 2568 · วัดจริง/);
  assert.ok(!/ประมาณการ|ราว|จะ(ลด|เพิ่ม|เหลือ)/.test(words), words);
  const now = plain(panel('KKN', {year: 2025}));
  assert.match(now, /ธ\.ค\. 2568 · วัดจริง 1,757,961 คนในทะเบียน อายุ 60 ปีขึ้นไป 22\.4% \(ประเทศไทย 21\.8%\)/);
});

test('Bangkok before December 2017 is whole: the register\'s own rows fill its two districts, and the page says where they come from', () => {
  const words = plain(panel('BKK', {year: 2015}));
  assert.match(words, /−4\.2% คนในทะเบียนลดลง 232,657 คน เหลือ 5,280,172 คน/);
  assert.ok(!/ไม่รวมเขตบางนา|ไม่มีข้อมูลของเขตบางนา/.test(words), 'nothing is left out any more');
  assert.match(words, /ตัวเลข ธ\.ค\. 2558–2559 รวมคนที่เติมจากไฟล์สถิติของกรมการปกครองโดยตรง เพราะข้อมูลในระบบ CityMETER ไม่มีส่วนนั้น/);
  assert.deepEqual([decembersText([2013, 2014, 2015, 2016, 2017, 2019]), decembersText([2014]), decembersText([2013, 2015, 2016])], ['ธ.ค. 2556–2560 และ 2562', 'ธ.ค. 2557', 'ธ.ค. 2556 และ 2558–2559']);
  const district = plain(panel('BKK/D/1047', {year: 2015}));
  assert.match(district, /ธ\.ค\. 2558 → ธ\.ค\. 2568 · วัดจริง −9\.5% คนในทะเบียนลดลง 8,626 คน เหลือ 82,110 คน/);
  assert.match(district, /ตัวเลข ธ\.ค\. 2558–2560 รวมคนที่เติมจากไฟล์สถิติของกรมการปกครองโดยตรง/);
  assert.equal(shortFinding(at('BKK/D/1047', {year: 2015})), 'เขตบางนา: คนในทะเบียนลดลง 9.5% จาก ธ.ค. 2558');
  assert.match(plain(panel('BKK/S/103401', {year: 2015})), /ไม่มีข้อมูลของ ธ\.ค\. 2558 ก่อน ธ\.ค\. 2560 ตัวเลขของที่นี่รวมพื้นที่ที่แยกออกไปแล้ว/);
  assert.match(plain(panel('BKK/S/104702', {year: 2015})), /ทะเบียนเริ่มนับที่นี่แยกเป็นของตัวเองตั้งแต่ ธ\.ค\. 2560 ก่อนนั้นนับรวมอยู่กับพื้นที่เดิม จึงไม่มีตัวเลขย้อนหลัง/);
  assert.equal(shortFinding(at('BKK/S/104702', {year: 2015})), 'แขวงบางนาเหนือ: ไม่มีข้อมูลของ ธ.ค. 2558');
  assert.match(text('index.html'), /data-span="ahead"[^>]*>อนาคต<\/button>/);
});

test('the one gap that is left is named, and an early year is compared without it', () => {
  const words = plain(panel('PKN/S/770206', {year: 2020}));
  assert.match(words, /\+0\.3% คนในทะเบียนเพิ่มขึ้น 28 คน เป็น 9,754 คน/);
  assert.match(words, /นับเฉพาะส่วนที่มีข้อมูลทั้งสองปี ไม่รวมส่วนของตำบลสามกระทายที่อยู่ในเขตเทศบาลตำบลไร่ใหม่ ซึ่งข้อมูลในระบบ CityMETER เริ่มนับเมื่อ ธ\.ค\. 2566/);
  assert.match(plain(panel('PKN', {year: 2025})) + plain(tray('PKN', 'generations')), /ก่อน ธ\.ค\. 2566 ข้อมูลในระบบ CityMETER ยังไม่นับส่วนของตำบลสามกระทายที่อยู่ในเขตเทศบาลตำบลไร่ใหม่ \(1,466 คน ณ เดือนนั้น\) เส้นจึงขาดช่วง/);
  assert.ok(!/ข้อมูลในระบบ CityMETER ยังไม่นับ/.test(plain(panel('TH', {year: 2025})) + plain(tray('TH', 'generations'))), 'too small a part of the country to break its line');
});

test('an area without a projection says why, shows what was measured and sends to the district', () => {
  const html = panel('KKN/S/400101'), words = plain(html);
  assert.match(words, /96,600 คนในทะเบียน วัดจริง ไม่แสดงประมาณการของตำบลนี้ เพราะคนในทะเบียนเปลี่ยนถึง 3\.1% ในปีเดียว/);
  assert.match(html, /data-action="open" data-id="KKN\/D\/4001">ดูประมาณการของทั้งอำเภอ/);
  assert.ok(!/proj-line|proj-band|is-ahead/.test(html));
  assert.match(plain(tray('KKN/S/400101', 'method')), /ไม่แสดงประมาณการ จึงไม่มีขั้นตอนให้ดู/);
});

test('an unclear change is called unclear, on the finding and in the rows', () => {
  assert.match(plain(panel('KKN/S/400114')), /\+3\.0% คนในทะเบียนน่าจะใกล้เคียงวันนี้ ราว 56,700 คน จึงยังบอกไม่ได้ว่าจะเพิ่มหรือลด/);
  assert.match(tray('KKN/D/4001', 'areas'), /class="cmp-row is-unclear"[^>]*data-id="KKN\/S\/400114"/);
  assert.equal(shortFinding(at('KKN/S/400114')), 'ตำบลศิลา: คนในทะเบียนใกล้เคียงเดิมถึง ธ.ค. 2573 (+3.0% ยังไม่ชัด)');
});

test('another assumption replaces the finding and the chart, has no range and says it is not tested', () => {
  const words = plain(panel('KKN', {setting: {mig: 'none', births: 'trend'}}));
  assert.match(words, /ถ้าไม่มีการย้ายเข้า–ออกสุทธิ/);
  assert.match(words, /ยังไม่ได้ทดสอบย้อนหลังกับสมมติฐานนี้/);
  assert.ok(!/ค่าจริงน่าจะอยู่ในช่วง|จำนวนเปลี่ยนเพราะอะไร/.test(words));
});

test('the generations: everyone by age, a line and a card for each generation, every December in a table', () => {
  const html = tray('KKN', 'generations'), words = plain(html);
  assert.equal((html.match(/class="gen-card"/g) || []).length, 7);
  assert.match(words, /Baby Boomer เกิด 2489–2507 66–84 ปี 274,000 −42,000 \(−13%\)/);
  assert.match(words, /ธ\.ค\. 2573 ประมาณการ ราว 1,700,000 คน/);
  assert.equal((html.match(/<tr data-state="measured">/g) || []).length, 13);
  assert.equal((html.match(/<tr data-state="modelled">/g) || []).length, 5);
  assert.match(html, /url\(#gen-stripe-8\)/, 'projected people are striped');
  const past = tray('KKN', 'generations', {year: 2013});
  assert.ok(!/style="fill:url\(#gen-stripe/.test(past), 'measured people are solid');
  assert.match(plain(past), /Gen Beta เกิดตั้งแต่ 2568 ยังไม่เกิด/);
  const tiny = state.areas.subsOfProvince('AYA').find(id => state.years.testedAs(id) === 's1');
  assert.match(plain(tray(tiny, 'generations')), /ไม่แสดงประมาณการของ Silent และก่อนหน้า, Gen Z, Gen Alpha, Gen Beta เพราะเมื่อทดสอบกับอดีต/);
});

test('the method works the open area through: a birth year one year older, the newborn, five years added up, and how far it missed', () => {
  const words = plain(tray('KKN', 'method'));
  assert.match(words, /1 คนเดิมอายุเพิ่มปีละ 1 ปี ปีเกิด ‹ 2548 › คนที่เกิดราวปี 2548 ในขอนแก่น/);
  assert.match(words, /คนอายุ 20 ปีทุก 100 คน กลายเป็นคนอายุ 21 ปี 97\.1 คน/);
  assert.match(words, /หญิงอายุ 15–49 ปีราว 411,000 คน × เด็กราว 20\.5 คนต่อหญิง 1,000 คน = ราว 8,430 คน ณ ธ\.ค\. 2569/);
  assert.match(words, /ใช้ข้อมูลถึง ธ\.ค\. 2563 ทาย ธ\.ค\. 2568 แล้วเทียบกับค่าจริงของ 77 จังหวัด/);
  assert.match(words, /ทุกวัย ครึ่งหนึ่งคลาดไม่เกิน 0\.4% 9 ใน 10 ไม่เกิน 1\.1%/);
  assert.match(plain(tray('KKN/S/400114', 'method')), /5 ปีล่าสุด/, 'a subdistrict takes five base years');
});

test('nationwide lists rank by people and mark the registers that jumped', () => {
  const words = plain(tray('TH', 'areas', {scope: 'district'}));
  assert.match(words, /15 เขตและอำเภอที่เพิ่มมากที่สุด และ 15 ที่ลดมากที่สุดของประเทศ เรียงตามจำนวนคน จาก 928 แห่งที่แสดงได้ · † ทะเบียนเคยเปลี่ยนเกิน 3%/);
  assert.match(words, /บางละมุง †/);
  assert.match(plain(tray('TH', 'areas', {scope: 'subdistrict'})), /จาก 7,083 แห่งที่แสดงได้/, 'the 353 withheld are not in the list');
});

test('the table says everything the map says, in its order', () => {
  const c = at('KKN'), rows = tableRows(c);
  assert.equal(rows.length, 26);
  assert.deepEqual(rows[0], {id: 'KKN/D/4001', order: rows[0].order, cells: ['413,326', '411,000', '−2,180', '−0.5% (ยังไม่ชัด)']});
  assert.ok(rows.every((r, i) => !i || rows[i - 1].order >= r.order));
  assert.deepEqual(tableHeads(c), ['ธ.ค. 2568 วัดจริง', 'ธ.ค. 2573 ประมาณการ', 'เปลี่ยน (คน)', 'เปลี่ยน (%)']);
  const held = tableRows(at('KKN', {by: 'subdistrict'})).filter(r => r.cells[1] === 'ไม่แสดง');
  assert.equal(held.length, 2);
});

test('no view goes past December 2030 or uses a colour outside the tokens', () => {
  for (const place of ['TH', 'KKN', 'KKN/D/4001', 'KKN/S/400114', 'BKK']) for (const year of [2013, 2025, 2030]) for (const html of [panel(place, {year}), tray(place, 'generations', {year}), tray(place, 'method', {year}), tray(place, 'areas', {year})]) {
    assert.ok(!/ธ\.ค\. 257[4-9]/.test(plain(html)), `${place} ${year}`);
    assert.ok(!/(fill|stroke|color|background):\s*#|opacity/i.test(html.replace(/class="mover-bar" style="[^"]*"/g, '')), `${place} ${year}`);
  }
});

test('one version, one cache tag, every module in the map, the family rules of a demo page', () => {
  const html = text('index.html'), tag = html.match(/js\/app\.js\?v=(\d{8}-r\d+)/)[1], imports = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const modules = [...readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')), ...readdirSync(new URL('js/shell/', root)).filter(f => f.endsWith('.js') && f !== 'launch.js').map(f => `shell/${f}`)];
  assert.deepEqual(Object.keys(imports).sort(), modules.map(m => `./js/${m}`).sort());
  for (const [path, url] of Object.entries(imports)) assert.equal(url, `${path}?v=${tag}`);
  assert.deepEqual([...new Set(html.match(/\?v=[\w-]+/g))], [`?v=${tag}`]);
  const version = read('package.json').version, brief = read('handoff/product-brief.json');
  assert.deepEqual([read('design-intent.json').productVersion, brief.productVersion, brief.releaseTag], [version, version, tag]);
  for (const page of ['index.html', 'en/index.html']) assert.match(text(page), /<meta name="robots" content="noindex, nofollow">/);
  assert.match(text('en/index.html'), /set\('lang', 'en'\)/);
});
