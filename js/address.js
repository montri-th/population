/**
 * CityMETER · Population — what the address holds (pure): the production grammar of js/shell/url.js, plus this page's own words.
 *
 *   at    the area: none = Thailand · KKN · KKN/D/4001 · KKN/S/400114
 *   m     the age group: population-age-0-14 | population-age-15-59 | population-age-60-plus (none = all ages)
 *   t     the December: 2013 … 2030 (none = 2030)
 *   by    S = the subdistricts of a province on the map (none = its districts)
 *   mig, births   another assumption (js/projection-view.js) · open, born   the tray's view and the birth year it follows
 *   v3d, view=table
 *
 * The recommended state writes nothing. Addresses of releases 0.1–0.3 still open: mode=change with its earlier month reads
 * from that December, mode=projected with its year; /en/ sends to ?lang=en.
 */
import {kindOf, provinceOf} from './areas.js';
import {GROUP_OF, MEASURE_OF, readSetting, writeSetting} from './projection-view.js';
import {MEASURES} from './trend-view.js';
import {SPAN, YEARS} from './years.js';

export const TABS = Object.freeze(['areas', 'generations', 'method', 'history']);
/** Options of the shared codec: `provinceOfDistrict` knows the province of a four-digit district. */
export const codecOptions = provinceOfDistrict => ({
  dataset: '', levels: ['P', 'D', 'S'], place: {province: 'province', D: 'district', S: 'sub'}, provinceOf: code => provinceOfDistrict(String(code).slice(0, 4)) || '',
});

export function writeAddress({at, group, year, by, setting, tray, tab, bornIn, view3d, tableOpen}) {
  const p = new URLSearchParams(), kind = kindOf(at);
  if (at !== 'TH') p.set('province', provinceOf(at));
  if (kind === 'district') p.set('district', at.slice(-4));
  if (kind === 'subdistrict') p.set('sub', at.slice(-6));
  if (group !== 'tot') p.set('metric', MEASURE_OF[group]);
  if (year !== SPAN.last) p.set('t', String(year));
  if (by === 'subdistrict') p.set('by', 'S');
  writeSetting(p, setting);
  if (tray) p.set('open', tab);
  if (tray && tab === 'method' && bornIn) p.set('born', String(bornIn));
  if (view3d) p.set('view3d', '1');
  if (tableOpen) p.set('view', 'table');
  return p;
}

/** The part of the page's state an address sets; anything it does not know is the default. */
export function readAddress(own, {provinces, provinceOfDistrict}) {
  const province = own.get('province'), district = own.get('district'), sub = own.get('sub'), code = (sub || district) && provinceOfDistrict((sub || district).slice(0, 4));
  const measure = own.get('metric'), year = Number(own.get('t') || own.get('year') || (own.get('mode') === 'change' ? own.get('from')?.slice(0, 4) : '')), born = Number(own.get('born'));
  return {
    at: sub && code ? `${code}/S/${sub}` : district && code ? `${code}/D/${district}` : provinces.includes(province) ? province : 'TH',
    group: GROUP_OF[measure] ?? 'tot',
    /** A measure only the monthly chart has (women 15–59) opens there. */
    monthlyMeasure: MEASURES.some(([id]) => id === measure) ? measure : '',
    year: YEARS.includes(year) ? year : SPAN.last,
    by: own.get('by') === 'S' ? 'subdistrict' : 'district',
    setting: readSetting(own),
    view3d: own.get('view3d') === '1',
    tableOpen: own.get('view') === 'table',
    tab: TABS.includes(own.get('open')) ? own.get('open') : null,
    bornIn: born >= 1930 && born < SPAN.base ? born : null,
  };
}
