/**
 * CityMETER · Population — what the page reads of an area between two Decembers (pure): one reading drives the map, its
 * chips, the finding, the tiles, the tray and the table.
 *
 *   a year ahead (2026–2030)   from the last measured December (2025) to that year: projected, with its 80 % range
 *   a year behind (2013–2024)  from that year to December 2025: measured at both ends, on the places both have (js/years.js holes)
 *   December 2025              how many people there are
 *
 * People are those with an age in the register, the same count at both ends and in the projection. A change ahead is `clear`
 * when December 2025 lies outside the range; otherwise the page says it cannot tell yet. States: measured · modelled ·
 * withheld (the register jumped, so the class misses its test) · small (under 1,000 people: the total only) · no_data.
 */
import {GROUPS} from './projection-model.js';
import {bandOf} from './projection-view.js';
import {isModelled, SPAN} from './years.js';
import {kindOf, provinceOf} from './areas.js';

/** `published` answers the published file of a province or of 'TH' (js/data.js publishedProjection), or null until it is in. */
export function createReadings({years, index, published}) {
  /** The 80 % range of a projected figure: the published one of a district, the provinces' miss for a province and the
   *  country (they share one test), the class's miss for a subdistrict. */
  function rangeOf(at, group, year) {
    const kind = kindOf(at), h = year - SPAN.base - 1, value = years.group(at, year, group);
    if (value === null || h < 0) return null;
    if (kind === 'subdistrict') { const q = index.bands[group][years.fileOf(at).areas[at].k]?.[h]; return q === undefined ? null : bandOf(value, q); }
    if (kind === 'district') return published(provinceOf(at))?.areas[at]?.[group].projection[h].slice(1) ?? null;
    if (kind === 'province' && year === SPAN.last) return index.provinces[at].range[GROUPS.indexOf(group)];
    const country = published('TH')?.areas.TH[group].projection[h];
    if (!country) return null;
    return kind === 'country' ? country.slice(1) : bandOf(value, country[0] / country[1] - 1);
  }
  function of(at, group, year) {
    const base = years.group(at, SPAN.base, group);
    if (year === SPAN.base) return {at, group, year, state: base === null ? 'no_data' : 'measured', kind: 'count', value: base};
    if (isModelled(year)) {
      const value = years.group(at, year, group), own = kindOf(at) === 'subdistrict' ? years.fileOf(at)?.areas[at] : null;
      const reading = {at, group, year, kind: 'ahead', before: base, after: value};
      if (value === null) return {...reading, state: own && !own.v ? 'withheld' : own ? 'small' : 'no_data'};
      const range = rangeOf(at, group, year);
      return {...reading, state: 'modelled', change: value - base, share: base > 0 ? (value / base - 1) * 100 : null, range, clear: range ? !(range[0] <= base && base <= range[1]) : null,
        jumped: Boolean(index.districtMoves.districts[at])};
    }
    const then = years.group(at, year, group);
    if (then === null || base === null) return {at, group, year, kind: 'behind', state: 'no_data', before: then, after: base};
    const now = years.baseGroups(at, year)[GROUPS.indexOf(group)];
    return {at, group, year, kind: 'behind', state: 'measured', before: then, after: now, change: now - then, share: then > 0 ? (now / then - 1) * 100 : null, clear: now !== then};
  }
  /** A reading from the three Decembers of data/places.json (nationwide lists); a measured change leaves out what the earlier December lacks. */
  function ofPlace(at, group, ahead, {then, base, last, range, klass}) {
    const g = GROUPS.indexOf(group), now = ahead ? base[g] : base[g] - years.lacking(at, SPAN.base - 5)[g];
    if (!ahead) return then ? {at, group, kind: 'behind', state: 'measured', before: then[g], after: now, change: now - then[g], share: then[g] > 0 ? (now / then[g] - 1) * 100 : null, clear: now !== then[g]} : null;
    const value = last?.[g] ?? null;
    if (value === null) return null;
    const span = range ? range[g] : bandOf(value, index.bands[group][klass].at(-1));
    return {at, group, kind: 'ahead', state: 'modelled', before: now, after: value, change: value - now, share: now > 0 ? (value / now - 1) * 100 : null, range: span, clear: !(span[0] <= now && now <= span[1]), jumped: Boolean(index.districtMoves.districts[at])};
  }
  return {of, rangeOf, ofPlace};
}

/** Where a change goes: up · down · flat (measured, no change at all) · unclear (projected, inside the range) · hidden · none. */
export function directionOf(r) {
  if (!r || r.state === 'no_data') return 'none';
  if (r.state === 'withheld' || r.state === 'small') return 'hidden';
  if (r.kind === 'ahead' && r.clear === false) return 'unclear';
  return r.change > 0 ? 'up' : r.change < 0 ? 'down' : 'flat';
}
