// The long test: the file the page reads (data/register/history.json), what the view works out of it, and what it says.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contextOf} from '../js/context.js';
import {missText, recordOf, startOn, testedAreaOf, vintagesOf} from '../js/history-view.js';
import {trayView, TRAY_TABS} from '../js/tray.js';
import {TABS} from '../js/address.js';
import {buildState, plain, read} from './helpers.js';

const doc = read('data/register/history.json'), fill = read('data/register/fill.json');
const state = {...await buildState({provinces: ['KKN', 'BKK', 'NKI']}), history: doc};
const view = (at, more = {}) => trayView(contextOf({...state, at, ...more}), 'history', new Map());
const sum = list => list.reduce((s, v) => s + v, 0), yearOf = month => Number(month.slice(0, 4));

test('the file holds the country and the provinces every December from 1997, and each start\'s Decembers ahead', () => {
  assert.deepEqual([doc.schema, doc.design.years[0], doc.design.years.at(-1), doc.design.starts[0], doc.design.starts.at(-1), doc.design.horizon], ['citymeter-population-history/1', '1997-12', '2025-12', '2000-12', '2024-12', 5]);
  assert.equal(Object.keys(doc.areas).length, 1 + 77 + 1, 'the country, 77 provinces, and Nong Khai with Bueng Kan as they were before 2011');
  const provinces = Object.keys(doc.areas).filter(id => id !== 'TH' && id !== doc.design.merged.id);
  doc.design.years.forEach((month, i) => doc.design.groups.forEach((group, g) => assert.equal(sum(provinces.map(id => doc.areas[id].a[i]?.[g] ?? 0)), doc.areas.TH.a[i][g], `${month} ${group}`)));
  for (const [id, area] of Object.entries(doc.areas)) {
    assert.equal(area.a.length, doc.design.years.length, id);
    for (const [start, rows] of Object.entries(area.p)) {
      assert.equal(rows.length, Math.min(5, 2025 - Number(start)), `${id} ${start}`);
      for (const row of rows) { assert.ok(row.every(v => Number.isInteger(v) && v > 0), `${id} ${start}`); assert.ok(Math.abs(row[1] + row[2] + row[3] - row[0]) <= 2, `${id} ${start} groups`); }
    }
  }
  // the provinces of a start are made to add up to the country, as on the page
  for (const start of ['2000', '2010', '2020']) for (let h = 0; h < 5; h++) {
    const parts = Object.entries(doc.areas).filter(([id, a]) => id !== 'TH' && a.p[start]).map(([, a]) => a.p[start][h][0]);
    assert.ok(Math.abs(sum(parts) - doc.areas.TH.p[start][h][0]) <= parts.length / 2, `${start} +${h + 1}`);
  }
  assert.deepEqual([Object.keys(doc.areas.BKN.p)[0], Object.keys(doc.areas[doc.design.merged.id].p).at(-1), doc.areas.BKN.a[13], doc.areas.BKN.a[14] !== null], ['2014', '2013', null, true]);
});

test('the same register as the page: the Decembers the two share are the same figures', () => {
  const years = read('data/projection/years.json'), first = yearOf(doc.design.years[0]);
  years.measured.forEach((month, i) => {
    const at = yearOf(month) - first;
    // the page lacks one part before December 2023 (data/register/fill.json gaps); the register's own files hold it
    const gap = yearOf(month) < 2023;
    assert.ok(Math.abs(doc.areas.TH.a[at][0] - years.country.g[i][0]) <= (gap ? 1500 : 0), month);
    for (const code of ['KKN', 'BKK', 'UTT', 'CMI']) assert.deepEqual(doc.areas[code].a[at], years.provinces[code].g[i], `${code} ${month}`);
  });
  assert.equal(doc.source.retrieved, fill.source.retrieved);
});

test('what the view works out: every start of an area, its five-year record and the start on view', () => {
  const v = vintagesOf(doc, 'KKN', 'tot'), rec = recordOf(v);
  assert.deepEqual([v.starts.length, rec.rounds, rec.first, rec.last, rec.limit, rec.within, rec.worst.start, rec.worst.marked, rec.marked], [25, 21, 2000, 2020, 0.01, 14, 2001, true, 6]);
  assert.equal(missText(rec.median), '0.65%');
  const last = v.starts.find(s => s.start === 2020);
  assert.deepEqual([last.five.year, last.five.value, last.five.actual, missText(last.five.error, {signed: true})], [2025, 1755930, 1757961, '−0.12%']);
  assert.deepEqual([startOn(v, null), startOn(v, 2010), startOn(v, 2023), startOn(v, 1990)], [2020, 2010, 2020, 2020], 'a start without its five years is not put on view');
  assert.deepEqual([missText(0.0042), missText(0.016), missText(0.123), missText(-0.0512, {signed: true}), missText(0, {signed: true})], ['0.42%', '1.6%', '12%', '−5.1%', '0.00%']);
  assert.deepEqual([testedAreaOf(doc, 'TH'), testedAreaOf(doc, 'KKN'), testedAreaOf(doc, 'KKN/S/400114')], [{id: 'TH', own: true}, {id: 'KKN', own: true}, {id: 'KKN', own: false}]);
  assert.equal(recordOf(vintagesOf(doc, 'NKI', 'tot')).rounds, 7, 'Nong Khai on its own from the start of December 2014');
});

test('the summary is the one the build prints: all starts, the two halves, and the starts whose files are at fault', () => {
  const all = doc.summary.all.h5, late = doc.summary.late.h5, early = doc.summary.early.h5;
  assert.deepEqual([all.n, early.n, late.n, doc.summary.unmarked.h5.n], [1603, 760, 843, 1147]);
  assert.deepEqual([all.tot.mdape, all.tot.p80, late.tot.mdape, late.tot.within, early.tot.mdape, late.g60.within], [0.007441, 0.020417, 0.004156, 0.762752, 0.015587, 0.4828]);
  assert.ok(late.tot.mdape < late.tot.line && late.tot.line < late.tot.hold && early.tot.line < early.tot.mdape, 'the method beats the straight line in the later starts, not in the earlier ones');
  assert.deepEqual(doc.marks.starts, ['2000-12', '2001-12', '2003-12', '2004-12', '2005-12', '2006-12']);
  assert.deepEqual(doc.marks.cells.map(c => [c.province, c.year, c.people]), [['NPM', 2003, 1537], ['PTE', 1998, 16], ['RET', 2003, 1152], ['SPB', 2003, 1570]]);
  assert.deepEqual(Object.keys(doc.byStart), Array.from({length: 21}, (_, i) => String(2000 + i)));
  assert.deepEqual(doc.method.published.bands.tot, [0.002057, 0.003876, 0.005204, 0.006183, 0.008534]);
});

test('the view opens with one answer, then every try, then the straight line beside it, in everyday words', () => {
  assert.ok(TABS.includes('history') && TRAY_TABS.some(t => t.id === 'history' && t.label === 'แม่นแค่ไหน'));
  const {scope, html} = view('KKN'), words = plain(html);
  assert.equal(scope, 'ขอนแก่น · ทุกวัย · ทายล่วงหน้า 5 ปี');
  assert.match(words, /^14 ใน 21 ครั้ง ทายพลาดไม่เกิน 1% ลองทายจำนวนคนในทะเบียนของขอนแก่นล่วงหน้า 5 ปี ปีละครั้งตั้งแต่ปี 2543 · ครั้งที่พลาดมากที่สุดคือ 5\.1% \(ทายเมื่อ ธ\.ค\. 2544 †\)/);
  assert.match(words, /ทายเมื่อ ธ\.ค\. 2563 ธ\.ค\. 2568 จะมี 1,755,930 คน · จริง 1,757,961 คน · พลาด 0\.12% \(ต่ำไป\)/);
  assert.match(words, /ทายตั้งแต่ปี 2553 แม่นกว่าลากเส้นตรง 2\.7 เท่า วิธีนี้ 0\.4% ลากเส้นตรง 1\.1% คิดว่าเท่าเดิม 1\.6% ทายก่อนปี 2553 ลากเส้นตรงแม่นกว่า วิธีนี้ 1\.6% ลากเส้นตรง 1\.2% คิดว่าเท่าเดิม 2\.3%/);
  assert.match(words, /ทุกจังหวัดรวมกัน ช่วงที่หน้านี้บอกไว้ถูก 76 ใน 100 ครั้งเมื่อทายตั้งแต่ปี 2553 \(ตั้งใจให้ได้ 80\) และ 29 ใน 100 ครั้งเมื่อทายก่อนนั้น/);
  assert.match(words, /† ไฟล์ของกรมการปกครองขาดเด็กแรกเกิดของบางจังหวัดในบางปี \(นครพนม ธ\.ค\. 2546 · ปทุมธานี ธ\.ค\. 2541 · ร้อยเอ็ด ธ\.ค\. 2546 · สุพรรณบุรี ธ\.ค\. 2546\)/);
  assert.match(words, /ที่มา กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ ธ\.ค\. 2540–2568 · stat\.bora\.dopa\.go\.th · อ่าน 25 ธ\.ค\. 2569 · นับคนที่มีอายุในทะเบียน · ขอบเขต ประเทศและ 77 จังหวัด/);
  assert.equal((html.match(/class="bt-run/g) || []).length, 25 + 2, 'every try is drawn, and two keys');
  assert.equal((html.match(/<tr><th scope="row">ธ\.ค\. \d{4}/g) || []).length, 21);
  assert.ok(!/undefined|NaN|Infinity|null/.test(words), words.match(/.{0,40}(undefined|NaN|Infinity|null).{0,40}/)?.[0]);
  assert.ok(!/ประมาณการ/.test(words), 'a past try is a record');
  assert.ok(!/มัธยฐาน|ครึ่งหนึ่ง|คลาด|สุทธิ|วัดจริง|นัยสำคัญ|จำนวนกรณี/.test(words), 'no words of statistics');
  // the try on view moves with the reader, from the steps and from the chart
  assert.match(plain(view('KKN', {start: 2010}).html), /ทายเมื่อ ธ\.ค\. 2553 ธ\.ค\. 2558 จะมี/);
  assert.match(view('KKN', {start: 2000}).html, /data-action="start" data-id=""[^>]*disabled[^>]*aria-label="ครั้งก่อนหน้า"/);
  assert.deepEqual([...html.matchAll(/<rect class="trend-hit" data-action="start" data-id="(\d{4})"/g)].map(m => Number(m[1])), Array.from({length: 21}, (_, i) => 2000 + i));
});

test('an age group has its own answer, in a size most tries stayed within; a smaller area shows its province and says what its own level was tried on', () => {
  assert.match(plain(view('TH', {group: 'g60'}).html), /^17 ใน 21 ครั้ง ทายพลาดไม่เกิน 2% ลองทายจำนวนคนอายุ 60 ปีขึ้นไปของประเทศไทยล่วงหน้า 5 ปี ปีละครั้งตั้งแต่ปี 2543 · ครั้งที่พลาดมากที่สุดคือ 5\.9% \(ทายเมื่อ ธ\.ค\. 2552\)/);
  assert.match(plain(view('TH', {group: 'g60'}).html), /ถูก 48 ใน 100 ครั้งเมื่อทายตั้งแต่ปี 2553 \(ตั้งใจให้ได้ 80\) และ 20 ใน 100 ครั้ง/);
  for (const at of ['TH', 'KKN', 'BKK', 'NKI']) for (const group of doc.design.groups) { const r = recordOf(vintagesOf(doc, at, group)); assert.ok(r.within * 3 >= r.rounds * 2, `${at} ${group}`); }
  const district = plain(view('KKN/D/4001').html), sub = plain(view('KKN/S/400114').html);
  assert.match(district, /^ภาพนี้เป็นผลของขอนแก่นทั้งจังหวัด เพราะลองทายย้อนไปถึงปี 2543 ไว้แค่ระดับจังหวัด · ระดับอำเภอลองแล้ว 1 ครั้ง \(ใช้ข้อมูลถึงปี 2563 ทายปี 2568\) 9 ใน 10 แห่งพลาดไม่เกิน 2\.1% 14 ใน 21 ครั้ง/);
  assert.match(sub, /· ตำบลแบบเดียวกันลองแล้ว 1 ครั้ง .* 9 ใน 10 แห่งพลาดไม่เกิน/);
  assert.match(plain(view('BKK/D/1047').html), /^ภาพนี้เป็นผลของกรุงเทพมหานครทั้งหมด .* ระดับเขตลองแล้ว 1 ครั้ง/);
  assert.match(plain(view('NKI').html), /^ทั้ง 7 ครั้ง ทายพลาดไม่เกิน 1% .* หนองคายกับบึงกาฬแยกจังหวัดกันเมื่อปี 2554 จึงมีผลของแต่ละจังหวัดตั้งแต่ครั้งที่ทายเมื่อ ธ\.ค\. 2557/);
  assert.match(trayView(contextOf({...state, history: null, at: 'KKN'}), 'history', new Map()).html, /กำลังโหลดผลทายอดีต/);
});
