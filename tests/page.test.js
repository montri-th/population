// What the page says: the panel, the three views of the tray and the table, in the words of the state on view (Thai; tests/page-en.test.js holds the English).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {contextOf} from '../js/context.js';
import {decembersText, monthlyJumps, renderPanel, shortFinding} from '../js/panel.js';
import {tableHeads, tableRows, trayView} from '../js/tray.js';
import {buildState, plain, read} from './helpers.js';

const state = await buildState({provinces: ['KKN', 'BKK', 'TRT', 'AYA', 'PKN', 'CBI', 'KRI'], places: true});
const at = (place, more = {}) => contextOf({...state, at: place, ...more});
const panel = (place, more) => renderPanel(at(place, more)), tray = (place, tab, more) => trayView(at(place, more), tab, new Map()).html;
const root = new URL('../', import.meta.url), text = path => readFileSync(new URL(path, root), 'utf8');

test('the panel opens with the finding: the change, the figure, its range and its place, named as a projection', () => {
  const html = panel('KKN'), words = plain(html);
  assert.match(words, /อีก 5 ปี · ธ\.ค\. 2568 → ธ\.ค\. 2573 ?ประมาณการ −3\.3% คนในทะเบียนจะเหลือราว 1\.70 ล้านคน จาก 1\.76 ล้านคน น่าจะอยู่ระหว่าง 1\.69–1\.72 ล้านคน/);
  assert.match(words, /ทั้งประเทศ −2\.1% · อันดับ 44 จาก 77 จังหวัด \(1 = เพิ่มมากที่สุด\)/);
  assert.equal((html.match(/class="tile"/g) || []).length, 4);
  assert.match(html, /class="proj-tag">ประมาณการ/);
  assert.match(words, /คนอายุ 60 ปีขึ้นไปต่อเด็ก 1 คน: 1\.7 → ราว 2\.6 คน/);
  assert.match(words, /ที่มา Population · ทะเบียนราษฎร ผ่าน CityMETER production · อ่าน .* · คาดจากข้อมูลถึง ธ\.ค\. 2568 · ขอบเขต จังหวัด ขอนแก่น \(CityMETER\)/);
  assert.equal(shortFinding(at('KKN')), 'ขอนแก่น: คนในทะเบียนจะลดลง 3.3% ภายใน ธ.ค. 2573');
});

test('a past year speaks of actual figures and never of a projection', () => {
  const words = plain(panel('KKN', {year: 2015})).split('ทุกวัย ปีต่อปี')[0];
  assert.match(words, /10 ปีที่ผ่านมา · ธ\.ค\. 2558 → ธ\.ค\. 2568 · ตัวเลขจริง/);
  assert.ok(!/ประมาณการ|ราว|จะ(ลด|เพิ่ม|เหลือ)/.test(words), words);
  const now = plain(panel('KKN', {year: 2025}));
  assert.match(now, /ธ\.ค\. 2568 · ตัวเลขจริง 1,757,961 คนในทะเบียน อายุ 60 ปีขึ้นไป 22\.4% \(ประเทศไทย 21\.8%\)/);
});

test('Bangkok before December 2017 is whole: the register\'s own rows fill its two districts, and the page says where they come from', () => {
  const words = plain(panel('BKK', {year: 2015}));
  assert.match(words, /−4\.2% คนในทะเบียนลดลง 232,657 คน เหลือ 5,280,172 คน/);
  assert.ok(!/ไม่รวมเขตบางนา|ไม่มีข้อมูลของเขตบางนา/.test(words), 'nothing is left out any more');
  assert.match(words, /ธ\.ค\. 2558–2559 เติมส่วนที่ขาดด้วยไฟล์ของกรมการปกครองแล้ว/);
  assert.deepEqual([decembersText([2013, 2014, 2015, 2016, 2017, 2019]), decembersText([2014]), decembersText([2013, 2015, 2016])], ['ธ.ค. 2556–2560 และ 2562', 'ธ.ค. 2557', 'ธ.ค. 2556 และ 2558–2559']);
  const district = plain(panel('BKK/D/1047', {year: 2015}));
  assert.match(district, /ธ\.ค\. 2558 → ธ\.ค\. 2568 · ตัวเลขจริง −9\.5% คนในทะเบียนลดลง 8,626 คน เหลือ 82,110 คน/);
  assert.match(district, /ธ\.ค\. 2558–2560 เติมส่วนที่ขาดด้วยไฟล์ของกรมการปกครองแล้ว/);
  assert.equal(shortFinding(at('BKK/D/1047', {year: 2015})), 'เขตบางนา: คนในทะเบียนลดลง 9.5% จาก ธ.ค. 2558');
  assert.match(plain(panel('BKK/S/103401', {year: 2015})), /ไม่มีข้อมูล ธ\.ค\. 2558 ก่อน ธ\.ค\. 2560 แขวงนี้ยังไม่ถูกแบ่ง ตัวเลขเป็นคนละพื้นที่ จึงเทียบกันไม่ได้/);
  assert.match(plain(panel('BKK/S/104702', {year: 2015})), /แขวงนี้ตั้งขึ้นใหม่ในปี 2560 จึงไม่มีตัวเลขก่อนหน้านั้น/);
  assert.equal(shortFinding(at('BKK/S/104702', {year: 2015})), 'แขวงบางนาเหนือ: ไม่มีข้อมูล ธ.ค. 2558');
  assert.match(text('index.html'), /data-span="ahead"[^>]*>อนาคต<\/button>/);
});

test('parts production counted elsewhere before: earlier years are on today\'s count, and the page says so in a line (0.6.0)', () => {
  const joined = plain(panel('CBI/D/2004', {year: 2020})), left = plain(panel('CBI/D/2007', {year: 2020})), filled = plain(panel('PKN/S/770206', {year: 2020}));
  assert.match(joined, /\+7\.2% คนในทะเบียนเพิ่มขึ้น 22,773 คน เป็น 338,303 คน/);
  assert.match(joined, /ธ\.ค\. 2563–2565 รวมส่วนของตำบลบางละมุงในเทศบาลนครแหลมฉบังไว้แล้ว เหมือนที่นับวันนี้ \(ตอนนั้นระบบนับไว้ที่อำเภอศรีราชา\)/);
  assert.match(left, /\+7\.8% คนในทะเบียนเพิ่มขึ้น 23,995 คน/);
  assert.match(left, /ธ\.ค\. 2563–2565 ไม่รวมส่วนของตำบลบางละมุงในเทศบาลนครแหลมฉบัง เพราะวันนี้นับที่อำเภอบางละมุง/);
  assert.match(filled, /−0\.1% คนในทะเบียนลดลง 13 คน เหลือ 11,185 คน/);
  assert.match(filled, /ธ\.ค\. 2563–2565 เติมส่วนที่ขาดด้วยไฟล์ของกรมการปกครองแล้ว/);
  assert.ok(!/แหลมฉบัง/.test(plain(panel('CBI', {year: 2020})) + plain(panel('CBI/D/2004', {year: 2024}).split('ปีต่อปี')[0])), 'nothing to say where nothing was moved');
});

test('people moved who are no part of their own: compared alike at both ends, and named as a change of place, not of people', () => {
  const into = plain(panel('KRI/S/710604', {year: 2020})), out = plain(panel('KRI/D/7101', {year: 2020}));
  assert.match(into, /\+1\.9% คนในทะเบียนเพิ่มขึ้น 167 คน เป็น 9,138 คน .* ไม่นับคนราว 1,300 คนของตำบลท่ามะขามที่เปลี่ยนมานับที่นี่ตั้งแต่ ธ\.ค\. 2566/);
  assert.match(out, /นับรวมคนราว 1,300 คนที่เปลี่ยนไปนับที่ตำบลท่าล้อตั้งแต่ ธ\.ค\. 2566/);
  assert.match(plain(tray('KRI/D/7106', 'generations')), /ตั้งแต่ ธ\.ค\. 2566 ที่นี่นับรวมคนราว 1,300 คนของตำบลท่ามะขามด้วย เป็นการเปลี่ยนที่นับ ไม่ใช่คนย้ายเข้า เส้นจึงขาดช่วง/);
  assert.match(plain(tray('KRI/S/710104', 'generations')), /ตั้งแต่ ธ\.ค\. 2566 คนราว 1,300 คนของที่นี่ไปนับที่ตำบลท่าล้อ เป็นการเปลี่ยนที่นับ ไม่ใช่คนย้ายออก/);
});

test('the monthly line is production\'s own, so the month a part changed place is explained under it', () => {
  const words = place => monthlyJumps(at(place), m => m);
  assert.deepEqual(words('CBI/D/2004'), ['2023-07 เส้นขยับขึ้นเพราะย้ายส่วนของตำบลบางละมุงในเทศบาลนครแหลมฉบัง (ราว 16,000 คน) มานับที่นี่ ไม่ใช่คนย้ายเข้า']);
  assert.deepEqual(words('CBI/D/2007'), ['2023-07 เส้นขยับลงเพราะย้ายส่วนของตำบลบางละมุงในเทศบาลนครแหลมฉบัง (ราว 16,000 คน) ไปนับที่ตำบลบางละมุง ไม่ใช่คนย้ายออก']);
  assert.deepEqual(words('PKN'), ['2023-07 เส้นขยับขึ้นเพราะระบบเริ่มนับส่วนของตำบลสามกระทายในเทศบาลตำบลไร่ใหม่ (ราว 1,500 คน) ไม่ใช่คนย้ายเข้า']);
  assert.deepEqual(words('KRI/S/710604'), ['2023-07 เส้นขยับขึ้นเพราะย้ายคนของตำบลท่ามะขาม (ราว 1,300 คน) มานับที่นี่ ไม่ใช่คนย้ายเข้า']);
  assert.deepEqual([words('CBI'), words('TH'), words('KKN/D/4001')], [[], [], []]);
});

test('an area without a projection says why, shows what was measured and sends to the district', () => {
  const html = panel('KKN/S/400101'), words = plain(html);
  assert.match(words, /ตัวเลขจริง 96,600 คนในทะเบียน ยังไม่แสดงตัวเลขอนาคตของตำบลนี้ เพราะทะเบียนเคยเปลี่ยนถึง 3\.1% ในปีเดียว ตำบลแบบนี้ปกติทายพลาดราว 3\.9% เกินเกณฑ์ 3% ที่หน้านี้ตั้งไว้/);
  assert.match(html, /data-action="open" data-id="KKN\/D\/4001">ดูทั้งอำเภอแทน/);
  assert.ok(!/proj-line|proj-band|is-ahead/.test(html));
  assert.match(plain(tray('KKN/S/400101', 'method')), /ที่นี่ยังไม่แสดงตัวเลขอนาคต ลองเปิดระดับอำเภอหรือจังหวัดแทน/);
});

test('an unclear change is called unclear, on the finding and in the rows', () => {
  assert.match(plain(panel('KKN/S/400114')), /\+3\.0% คนในทะเบียนจะมีราว 56,700 คน ใกล้เคียงวันนี้ ยังไม่ชัดว่าเพิ่มหรือลด/);
  assert.match(tray('KKN/D/4001', 'areas'), /class="cmp-row is-unclear"[^>]*data-id="KKN\/S\/400114"/);
  assert.equal(shortFinding(at('KKN/S/400114')), 'ตำบลศิลา: ยังไม่ชัดว่าคนในทะเบียนจะเพิ่มหรือลด (ราว +3.0% ถึง ธ.ค. 2573)');
});

test('another assumption replaces the finding and the chart, has no range and says it is not tested', () => {
  const words = plain(panel('KKN', {setting: {mig: 'none', births: 'trend'}}));
  assert.match(words, /ถ้าไม่มีการย้ายเข้า–ออก ธ\.ค\. 2573 จะมีราว .*ที่คาดไว้ราว/);
  assert.match(words, /แบบนี้ยังไม่เคยลองทายอดีต จึงยังบอกช่วงที่น่าจะเป็นไม่ได้/);
  assert.ok(!/น่าจะอยู่ระหว่าง|เปลี่ยนเพราะอะไร/.test(words));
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
  assert.match(plain(tray(tiny, 'generations')), /ยังไม่แสดงอนาคตของ Silent และก่อนหน้า, Gen Z, Gen Alpha, Gen Beta เพราะพื้นที่แบบนี้ยังทายได้ไม่แม่นพอ/);
});

test('the method works the open area through: a birth year one year older, the newborn, five years added up, and how far it missed', () => {
  const words = plain(tray('KKN', 'method'));
  assert.match(words, /1 ทุกคนแก่ขึ้นปีละ 1 ปี ปีเกิด ‹ 2548 › คนที่เกิดราวปี 2548 ในขอนแก่น/);
  assert.match(words, /ดูจาก 3 ปีล่าสุด คนอายุ 20 ปีทุก 100 คน ปีต่อมาเหลือ 97\.1 คน/);
  assert.match(words, /หญิงอายุ 15–49 ปี ราว 411,000 คน × เด็กเกิดราว 20\.5 คนต่อหญิง 1,000 คน = เด็กราว 8,430 คนใน ธ\.ค\. 2569/);
  assert.match(words, /ลองทายล่วงหน้า 5 ปี 11 ครั้งตั้งแต่ปี 2553 แล้วเทียบกับตัวเลขจริงของ 77 จังหวัด/);
  assert.match(words, /ทุกวัย ปกติพลาดราว 0\.4% 9 ใน 10 ไม่เกิน 1\.4%/);
  assert.match(plain(tray('KKN/S/400114', 'method')), /5 ปีล่าสุด/, 'a subdistrict takes five base years');
});

test('nationwide lists rank by people and leave out the districts whose register jumped', () => {
  const words = plain(tray('TH', 'areas', {scope: 'district'}));
  assert.match(words, /15 อันดับที่เพิ่มและลดมากที่สุด จาก 919 เขตและอำเภอ นับเป็นจำนวนคน/);
  assert.ok(!/นิคมพัฒนา|†/.test(words), 'a district without a projection is not ranked by one');
  assert.match(words, /บางละมุง/, 'its jump was a part counted elsewhere before: it keeps its projection');
  assert.match(plain(tray('TH', 'areas', {scope: 'subdistrict'})), /จาก 7,097 แขวงและตำบล/, 'the 339 withheld are not in the list');
});

test('the table says everything the map says, in its order', () => {
  const c = at('KKN'), rows = tableRows(c);
  assert.equal(rows.length, 26);
  assert.deepEqual(rows[0], {id: 'KKN/D/4001', order: rows[0].order, cells: ['413,326', '411,000', '−2,180', '−0.5% (ยังไม่ชัด)']});
  assert.ok(rows.every((r, i) => !i || rows[i - 1].order >= r.order));
  assert.deepEqual(tableHeads(c), ['ธ.ค. 2568 (จริง)', 'ธ.ค. 2573 (ประมาณการ)', 'เปลี่ยน (คน)', 'เปลี่ยน (%)']);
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
