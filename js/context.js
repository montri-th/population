/**
 * CityMETER · Population — what the page shows for one state (pure): the object js/panel.js, js/tray.js and the map read, so
 * every part of the page says the same thing. js/app.js holds the state and loads the files; the tests build the same object.
 */
import {districtOf, EN, kindOf, L, provinceOf} from './areas.js';
import {clearestBirthYear, generationLines, num} from './cohort-view.js';
import {GROUPS, isRecommended, published} from './projection-model.js';
import {changedRows, groupOfPyramid, outlookOf, settingOf} from './projection-view.js';
import {periodLabel} from './shell/trend.js';
import {isModelled, SPAN} from './years.js';

const month = p => periodLabel(p, EN ? 'en' : 'th');
/** The areas the map draws: provinces, a province's districts or subdistricts (`by`), or a district's subdistricts. */
export const mapLevelOf = ({at, by}) => ({country: 'province', province: by, district: 'subdistrict', subdistrict: 'subdistrict'})[kindOf(at)];
export function mapAreasOf(state) {
  const {at, areas, years, by} = state, kind = kindOf(at);
  if (kind === 'country') return areas.provinces;
  if (!years.has(at)) return [];
  if (kind === 'province') return by === 'district' ? areas.districtsOf(at) : areas.subsOfProvince(at);
  return areas.subsOf(kind === 'district' ? at : districtOf(at));
}
/** The country's own ratios are the yardstick of migration, so only births can change there. */
const settingAt = ({at, setting}) => (at === 'TH' ? {mig: 'now', births: setting.births} : setting);
/** The whole register of the newest month, beside the count of people with an age. */
function newestTotal({at, latest}, phase) {
  const value = kindOf(at) === 'subdistrict' ? phase?.file.areas[at]?.tot.at(-1) : latest.values.population[at]?.[0];
  return Number.isFinite(value) ? L(`ยอดทะเบียนทั้งหมด ณ ${month(latest.period)}: ${num(value)} คน รวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนที่กำลังย้าย`, `The whole register, ${month(latest.period)}: ${num(value)}, with non-Thai nationals, the central house register and people moving`) : '';
}

/**
 * state: {at, group, year, by, setting, direction, folds, picked, scope, bornIn, areas, index, years, readings, places, latest,
 * docs, files, phases} — the last three by province code; a file that is not in yet leaves its part of the page waiting.
 */
export function contextOf(state) {
  const {at, group, year, areas, years, index, readings} = state, kind = kindOf(at), code = provinceOf(at), g = GROUPS.indexOf(group), h = year - SPAN.base - 1;
  const file = state.files.get(code) ?? null, doc = state.docs.get(code) ?? null, phase = state.phases.get(code) ?? null, ready = years.has(at), setting = settingAt(state);
  const outlook = ready ? outlookOf({index, doc, file, store: years}, at, group) : null;
  const set = settingOf(setting), rows = ready && isModelled(year) && outlook?.status === 'projected' && !isRecommended(set) ? changedRows(index, file, at, set) : null;
  const area = phase?.file.areas[at], newest = area && !(area.of && area.n.at(-1) !== area.of) ? groupOfPyramid(area.pyr.at(-1), group) : null;
  const shown = ready && (kind !== 'subdistrict' || file.areas[at]?.v?.length === GROUPS.length), level = mapLevelOf(state), inside = mapAreasOf(state);
  return {
    at, group, year, areas, years, index, readings, doc, file, phase, ready, outlook, setting,
    reading: ready || kind === 'province' ? readings.of(at, group, year) : {at, group, year, state: 'loading'},
    /** Another assumption: the groups in the year on view, the open group there, and its five Decembers. */
    changedRow: rows?.[h] ?? null, changed: rows?.[h][g] ?? null, changedSeries: rows?.map(r => r[g]) ?? null,
    newest: Number.isFinite(newest) ? {month: phase.index.snapshots.at(-1), value: newest} : null, newestAll: newestTotal(state, phase),
    children: kind === 'subdistrict' ? [] : inside, childLevel: level,
    mapAt: kind === 'subdistrict' ? districtOf(at) : at, mapLevel: level, mapAreas: inside,
    /** The published projection by sex and single age, where the area shows its age groups. */
    cube: shown ? published(index, file, at) : null, bornIn: state.bornIn ?? (shown ? clearestBirthYear(years, at) : SPAN.base - 25),
    direction: state.direction, folds: state.folds, picked: state.picked, scope: state.scope, places: state.places,
    /** The long test (data/register/history.json) once it is in, and the start on view there. */
    history: state.history ?? null, start: state.start ?? null,
    lines: series => generationLines({series, year, picked: state.picked, seams: years.seams(at), range: (id, y) => years.generationRange(at, y, id)}),
  };
}
