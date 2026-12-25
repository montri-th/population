/** The page's state as js/app.js builds it, from the committed files; the published projections of Khon Kaen and Thailand are pinned fixtures. */
import {readFileSync} from 'node:fs';
export const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));

export async function buildState({provinces = ['KKN'], places = false} = {}) {
  const {createAreas} = await import('../js/areas.js'), {createYears} = await import('../js/years.js'), {createReadings} = await import('../js/readings.js');
  const names = read('data/areas.json').names, index = read('data/projection/TH.json'), measured = read('data/subdistricts/TH.json');
  const areas = createAreas(names), years = createYears(index, read('data/projection/years.json')), files = new Map(), phases = new Map([['TH', {index: measured, file: measured}]]);
  const docs = new Map([['TH', read('tests/fixtures/published-projection-TH.json')], ['KKN', read('tests/fixtures/published-projection-KKN.json')]]);
  const load = code => {
    const file = read(`data/projection/${code}.json`), subs = read(`data/subdistricts/${code}.json`);
    files.set(code, file); years.addProvince(code, file); phases.set(code, {index: measured, file: subs}); areas.addProvince(code, subs.areas);
  };
  provinces.forEach(load);
  const readings = createReadings({years, index, published: code => docs.get(code) ?? null});
  return {at: 'TH', group: 'tot', year: 2030, by: 'district', setting: {mig: 'now', births: 'trend'}, direction: '', folds: {}, picked: '', scope: 'here', bornIn: null,
    areas, index, years, readings, latest: read('data/latest.json'), places: places ? read('data/places.json') : null, docs, files, phases, load};
}
export const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
