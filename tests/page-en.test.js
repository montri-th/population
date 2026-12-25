// The English page: every fixed word of index.html has its English, and what the page builds carries no Thai but the names that have no English form.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
globalThis.location = {search: '?lang=en', pathname: '/population/', href: 'https://example.test/population/?lang=en'};
globalThis.document = {querySelector: q => (/languages/.test(q) ? {content: 'th en', getAttribute: () => 'th en'} : null), querySelectorAll: () => [], documentElement: {lang: 'th', dataset: {}, classList: {add() {}}}, addEventListener() {}, getElementById: () => null};
const {EN} = await import('../js/areas.js'), {contextOf} = await import('../js/context.js'), {renderPanel, shortFinding} = await import('../js/panel.js'), {tableHeads, tableRows, trayView} = await import('../js/tray.js');
const {default: words} = await import('../js/lang-en.js'), {buildState, plain, read} = await import('./helpers.js');
const thai = /[ก-๙]/, state = {...await buildState({provinces: ['KKN', 'BKK', 'PKN'], places: true}), history: read('data/register/history.json')};

test('the page is read in English', () => assert.equal(EN, true));

test('every fixed word of the page has its English', () => {
  const body = html.slice(html.indexOf('<body>')).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, ''), known = new Set(Object.keys(words.exact)), missing = new Set();
  const norm = s => s.replace(/\s+/g, ' ').trim();
  for (const [, t] of body.matchAll(/>([^<]+)</g)) if (thai.test(t) && !known.has(norm(t))) missing.add(norm(t));
  for (const [, t] of body.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]+)"/g)) if (thai.test(t) && !known.has(norm(t))) missing.add(norm(t));
  const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
  if (!known.has(description)) missing.add(description);
  assert.deepEqual([...missing], []);
  for (const [th, en] of Object.entries(words.exact)) assert.ok(en && !thai.test(en), th);
});

test('what the page builds is English in every state; a name without an English form is marked as Thai', () => {
  const strip = s => s.replace(/<span lang="th" translate="no">[^<]*<\/span>/g, '');
  for (const at of ['TH', 'KKN', 'KKN/D/4001', 'KKN/S/400114', 'KKN/S/400101', 'BKK', 'BKK/D/1047', 'BKK/S/103401', 'BKK/S/104702', 'PKN', 'PKN/S/770206']) for (const year of [2015, 2025, 2030]) for (const setting of [{mig: 'now', births: 'trend'}, {mig: 'none', births: 'flat'}]) {
    const c = contextOf({...state, at, year, setting}), views = [renderPanel(c), ...['areas', 'generations', 'method', 'history'].map(tab => trayView(c, tab, new Map()).html), tableHeads(c).join(' '), tableRows(c).flatMap(r => r.cells).join(' ')];
    for (const [i, view] of views.entries()) assert.ok(!thai.test(strip(view)), `${at} ${year} view ${i}: ${strip(view).match(/.{0,60}[ก-๙]+.{0,40}/)?.[0]}`);
  }
  for (const scope of ['district', 'subdistrict']) assert.ok(!thai.test(strip(trayView(contextOf({...state, scope}), 'areas', new Map()).html)), scope);
  assert.match(plain(renderPanel(contextOf({...state, at: 'KKN'}))), /5 years ahead · Dec 2025 → Dec 2030 ?Projection −3\.3% Registered people down 3\.3% to about 1\.70 million, from 1\.76 million/);
  assert.equal(shortFinding(contextOf({...state, at: 'KKN', year: 2015})), 'Khon Kaen: registered people down 1.5% since Dec 2015');
  const history = plain(trayView(contextOf({...state, at: 'KKN'}), 'history', new Map()).html);
  assert.match(history, /Had this method projected registered people in Khon Kaen five years ahead every December from 2000 to 2020, 21 starts in all, 14 would have missed the actual figure by no more than 1% · half of them by no more than 0\.65% · the widest by 5\.1% \(start Dec 2001 †\)/);
  assert.match(history, /Source: Department of Provincial Administration · registered population by single age \(one file per province, December\), 1997–2025 · stat\.bora\.dopa\.go\.th · read 25 Dec 2026/);
  assert.match(plain(renderPanel(contextOf({...state, at: 'BKK', year: 2015}))), /The figures of Dec 2015–2016 hold people added straight from the statistics files of the Department of Provincial Administration/);
  assert.match(plain(renderPanel(contextOf({...state, at: 'PKN/S/770206', year: 2020}))), /without the part of Sam Krathai inside Rai Mai municipality, which CityMETER(&#39;|')s data counts from Dec 2023/);
});
