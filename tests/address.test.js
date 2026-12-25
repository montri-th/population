// The address: every state comes back from its own address, the recommended state writes nothing, and addresses of older releases open.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codecOptions, readAddress, writeAddress} from '../js/address.js';
import {createCodec, serialize} from '../js/shell/url.js';
import {read} from './helpers.js';

const names = read('data/areas.json').names, provinces = Object.keys(names).filter(id => id !== 'TH' && !id.includes('/'));
const homes = new Map(Object.keys(names).filter(id => id.includes('/D/')).map(id => [id.slice(-4), id.slice(0, 3)])), provinceOfDistrict = code => homes.get(code);
const codec = createCodec(codecOptions(provinceOfDistrict)), open = query => readAddress(codec.decode(query).own, {provinces, provinceOfDistrict});
const start = {at: 'TH', group: 'tot', year: 2030, by: 'district', setting: {mig: 'now', births: 'trend'}, tray: false, tab: 'areas', bornIn: null, view3d: false, tableOpen: false};
const write = state => `?${serialize(codec.encode(writeAddress({...start, ...state})))}`;

test('the page as it opens has a bare address', () => {
  assert.equal(write({}).replace('?', ''), '');
  const {tab, monthlyMeasure, ...rest} = open('');
  const {tray, tab: _, ...first} = start;
  assert.deepEqual(rest, first);
  assert.deepEqual([tab, monthlyMeasure], [null, '']);
});

test('every state comes back from its own address', () => {
  for (const state of [{at: 'KKN'}, {at: 'KKN/D/4001', group: 'g60', year: 2015}, {at: 'BKK/S/104702', year: 2025}, {at: 'NMA', by: 'subdistrict', view3d: true}, {at: 'KKN/S/400114', setting: {mig: 'none', births: 'flat'}},
    {group: 'g0_14', tableOpen: true}, {at: 'KKN', tray: true, tab: 'method', bornIn: 1996}, {at: 'KKN', tray: true, tab: 'generations', year: 2028}]) {
    const address = write(state), back = open(address), want = {...start, ...state};
    for (const key of ['at', 'group', 'year', 'by', 'setting', 'view3d', 'tableOpen', 'bornIn']) assert.deepEqual(back[key], want[key], `${address} ${key}`);
    assert.equal(back.tab, want.tray ? want.tab : null, address);
  }
  assert.match(write({at: 'KKN/D/4001', group: 'g60', year: 2015}), /at=KKN\/D\/4001&m=population-age-60-plus&t=2015/);
});

test('addresses of releases 0.1–0.3 open on the same area, group and year', () => {
  assert.deepEqual((({at, group, year}) => [at, group, year])(open('?at=BKK/D/1001&m=population-age-60-plus&mode=projected-change&year=2028')), ['BKK/D/1001', 'g60', 2028]);
  assert.deepEqual((({at, year}) => [at, year])(open('?at=KKN&mode=change&from=2017-12&to=2026-11')), ['KKN', 2017]);
  assert.equal(open('?at=KKN&m=population-female-15-59').monthlyMeasure, 'population-female-15-59');
});

test('what an address cannot mean is left out', () => {
  assert.deepEqual((({at, year, tab, bornIn, setting}) => [at, year, tab, bornIn, setting])(open('?at=XXX/D/9999&t=2044&open=nothing&born=1200&mig=300')), ['TH', 2030, null, null, {mig: 'now', births: 'trend'}]);
});
