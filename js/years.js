/**
 * CityMETER · Population — every December from 2013 to 2030 for any area, by age group, generation and single age (pure).
 *
 * Measured Decembers 2013–2025 come from data/projection/years.json (the country and the provinces) and, inside a
 * province, from the single ages of its subdistricts (field `h` of data/projection/<PROVINCE>.json, `b` for the base).
 * Projected Decembers 2026–2030 are the published figures js/projection-model.js reproduces. A subdistrict without a
 * projection has none here either (null), and a December the source does not have is null, never 0.
 *
 * Where production has no row and the register's own files do (data/register/fill.json), the measured figures hold the
 * register's: a subdistrict's early Decembers are in its `h`, and a district keeps the people its subdistricts do not hold in
 * `x` (เขตบางนา and เขตบางบอน were one แขวง each until 2017). years.json `filled` names the Decembers that hold such rows.
 *
 * Production moved parts of a few municipalities to another subdistrict and left the earlier months as they were. The Decembers
 * here are on today's count throughout; years.json `recounts` says which part, from where to where and since when (`recountsOf`).
 *
 * Three things keep an early December from being compared with today as it is (years.json `holes`, `redrawn`, `created`):
 *   a hole      an area counts some people from a December on and not before, because the source has no figures for a part, or
 *               because production moved people who are no part of their own in it (a `step`; in the area they left the hole's
 *               figures are below 0). The area is compared on the same people at both ends (`baseGroups`, `baseAges`, `baseGenerations`)
 *   redrawn     a subdistrict that a neighbour split from: before that December its count is on another outline, so it has none
 *   created     a subdistrict the register counts on its own from a December: before it there is no figure of its own
 *
 * A generation is a set of birth years (scheme lds-report-r2, data/projection/TH.json `generations`): the birth year is
 * the December's year minus the age, so a figure can be one birth year off. Ages count to 100 (100 = 100 and over).
 */
import {AGES, GROUPS, groupsOf, kindOf, published} from './projection-model.js';
import {districtOf, provinceOf} from './areas.js';

export const SPAN = Object.freeze({first: 2013, base: 2025, last: 2030});
export const YEARS = Object.freeze(Array.from({length: SPAN.last - SPAN.first + 1}, (_, i) => SPAN.first + i));
export const isModelled = year => year > SPAN.base;
/** Ages of the groups, both ends counted; 100 is open. */
export const GROUP_AGES = Object.freeze({tot: [0, 100], g0_14: [0, 14], g15_59: [15, 59], g60: [60, 100]});

const VLQ = Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'].map((c, i) => [c, i]));
/** Field `h` → the measured Decembers before the base, newest first: arrays of 101 single ages (scripts/build-projection.py `packed`). */
export function unpack(text, base) {
  const out = [];
  let next = base, at = 0;
  while (at < text.length) {
    const ages = new Float64Array(AGES);
    for (let a = 0; a < AGES; a++) {
      let value = 0, shift = 0, digit;
      do { digit = VLQ[text[at++]]; value |= (digit & 31) << shift; shift += 5; } while (digit & 32);
      ages[a] = (value & 1 ? -(value >>> 1) : value >>> 1) + (a < AGES - 2 ? next[a + 1] : 0);
    }
    out.push(ages);
    next = ages;
  }
  return out;
}

const both = ages => { const out = new Float64Array(AGES); for (let a = 0; a < AGES; a++) out[a] = ages[a] + ages[AGES + a]; return out; };
const sumAges = (ages, [from, to]) => { let n = 0; for (let a = from; a <= to; a++) n += ages[a]; return n; };
export const groupsFrom = ages => GROUPS.map(g => sumAges(ages, GROUP_AGES[g]));
/** The ages a set of birth years [from, to] has in December of `year`, or null when none of them is born yet. */
export function agesBorn([from, to], year) {
  const lo = to === null ? 0 : Math.max(0, year - to), hi = from === null ? AGES - 1 : Math.min(AGES - 1, year - from);
  return hi < lo ? null : [lo, hi];
}
const generationsFrom = (ages, year, list) => list.map(born => { const span = agesBorn(born, year); return span ? sumAges(ages, span) : 0; });

/**
 * index: data/projection/TH.json · national: data/projection/years.json. `addProvince(code, file)` brings one province's
 * parameters in; before that its districts and subdistricts answer null.
 */
export function createYears(index, national) {
  const files = new Map(), cache = new Map();
  const generations = Object.keys(index.generations.born), born = Object.values(index.generations.born), {holes, redrawn, created = {}, filled = {}, recounts = []} = national;
  /** A null is never kept: an area asked for before its province's file is in has its figures once the file arrives. */
  const memo = (key, make) => { if (cache.has(key)) return cache.get(key); const value = make(); if (value !== null) cache.set(key, value); return value; };

  function addProvince(code, file) { if (!files.has(code)) files.set(code, {file, subs: Object.keys(file.areas).filter(id => kindOf(id) === 'subdistrict'), rest: Object.keys(file.areas).filter(id => file.areas[id].x)}); }
  const has = at => at === 'TH' || files.has(provinceOf(at));
  /** A district whose register moved 3 % or more in a base year has no projection: its class misses the test (index.districtMoves). */
  const held = at => Boolean(index.districtMoves.districts[at]);
  const fileOf = at => files.get(provinceOf(at))?.file || null;
  const membersOf = at => { const {subs} = files.get(provinceOf(at)); return kindOf(at) === 'province' ? subs : subs.filter(id => districtOf(id) === at); };

  /** Measured single ages of a subdistrict by year since 2013; a December without data is null. */
  const history = at => memo(`h:${at}`, () => {
    const own = fileOf(at)?.areas[at];
    if (!own) return null;
    const base = both(own.b), rows = [base, ...unpack(own.h, base)], out = new Array(SPAN.base - SPAN.first + 1).fill(null);
    rows.forEach((ages, back) => { out[out.length - 1 - back] = ages; });
    return out;
  });

  /** People by single age (0–100) of both sexes in December of `year`, or null. */
  const ages = (at, year) => memo(`a:${at}:${year}`, () => {
    if (year < SPAN.first || year > SPAN.last) return null;
    if (isModelled(year)) {
      if (at !== 'TH' && !fileOf(at)) return null;
      if (held(at) || (kindOf(at) === 'subdistrict' && fileOf(at).areas[at]?.v?.length !== GROUPS.length)) return null;
      return both(published(index, fileOf(at), at)[year - SPAN.base - 1]);
    }
    if (at === 'TH') return Float64Array.from(national.country.ages[year - SPAN.first]);
    if (!fileOf(at)) return null;
    if (kindOf(at) === 'subdistrict') return year < redrawn[at] ? null : history(at)?.[year - SPAN.first] ?? null;
    const out = new Float64Array(AGES);
    let n = 0;
    for (const id of membersOf(at)) { const own = history(id)[year - SPAN.first]; if (!own) continue; n++; for (let a = 0; a < AGES; a++) out[a] += own[a]; }
    // people of a district's register row that its subdistricts do not hold (field `x`)
    for (const id of files.get(provinceOf(at)).rest) { const own = kindOf(at) === 'province' || id === at ? fileOf(at).areas[id].x[year] : null; if (!own) continue; n++; for (let a = 0; a < AGES; a++) out[a] += own[a]; }
    return n ? out : null;
  });
  /** The holes of an area in a December: people it did not count there yet, or (below 0) no longer counts. */
  const holesOf = (at, year) => holes.filter(h => year < h.before && h.in.includes(at));
  /** The last measured December without the parts a given earlier December lacks, so the two count the same places. */
  const baseAges = (at, year) => {
    const base = ages(at, SPAN.base), list = holesOf(at, year);
    return base && list.length ? base.map((v, a) => v - list.reduce((n, h) => n + h.base[a], 0)) : base;
  };
  /** People by group [all, 0–14, 15–59, 60 and over]; a figure an area does not show is null inside the list. */
  const groups = (at, year) => memo(`g:${at}:${year}`, () => {
    const kind = kindOf(at), h = year - SPAN.base - 1;
    if (isModelled(year)) {
      if (kind === 'province') return index.provinces[at].v.map(row => row[h]);
      if (kind === 'subdistrict') { const v = fileOf(at)?.areas[at]?.v; return v ? GROUPS.map((_, g) => v[g]?.[h] ?? null) : null; }
      return at === 'TH' || (fileOf(at) && !held(at)) ? groupsOf(published(index, fileOf(at), at))[h] : null;
    }
    if (kind === 'country') return national.country.g[year - SPAN.first];
    if (kind === 'province') return national.provinces[at].g[year - SPAN.first];
    const own = ages(at, year);
    return own ? groupsFrom(own) : null;
  });
  const group = (at, year, id) => groups(at, year)?.[GROUPS.indexOf(id)] ?? null;
  /** People by group in the parts an area lacks in December of `year` and holds at the base (zeros where it lacks none). */
  const lacking = (at, year) => holesOf(at, year).reduce((sum, h) => groupsFrom(h.base).map((v, g) => sum[g] + v), GROUPS.map(() => 0));
  /** The groups of the last measured December, on the places the December of `year` has. */
  const baseGroups = (at, year) => { const base = groups(at, SPAN.base), list = holesOf(at, year); return base && list.length ? base.map((v, g) => v - list.reduce((n, h) => n + groupsFrom(h.base)[g], 0)) : base; };

  /** People by generation in December of `year`, oldest generation first, or null. */
  const byGeneration = (at, year) => memo(`c:${at}:${year}`, () => {
    const kind = kindOf(at);
    if (kind === 'country') return national.country.c[year - SPAN.first];
    if (kind === 'province') return national.provinces[at].c[year - SPAN.first];
    const own = ages(at, year);
    return own ? generationsFrom(own, year, born) : null;
  });
  const baseGenerations = (at, year) => { const base = byGeneration(at, SPAN.base), list = holesOf(at, year); return base && list.length ? base.map((v, i) => v - list.reduce((n, h) => n + generationsFrom(h.base, SPAN.base, born)[i], 0)) : base; };
  /** Decembers a line must not cross: from then on the figures hold places they did not before (a tenth of a percent or more of the area). */
  const seams = at => holes.map(h => ({...h, people: Math.abs(sumAges(h.first, [0, AGES - 1]))})).filter(h => h.in.includes(at) && h.people >= (group(at, h.before, 'tot') ?? Infinity) / 1000);
  const redrawnIn = at => redrawn[at] ?? null;
  /** The first December the register counts a subdistrict on its own, or null. */
  const createdIn = at => created[at] ?? null;
  /** The measured Decembers of an area that hold rows taken from the register's own files, where production has none. */
  const filledIn = at => filled[at] ?? [];
  /** What production has moved into an area (`way` in) or out of it, seen from its own level: a move inside it is none. */
  const upTo = (sub, kind) => (kind === 'subdistrict' ? sub : kind === 'district' ? districtOf(sub) : kind === 'province' ? provinceOf(sub) : 'TH');
  const recountsOf = at => recounts.flatMap(r => {
    const kind = kindOf(at), into = upTo(r.to, kind) === at, out = Boolean(r.from) && upTo(r.from, kind) === at;
    return into === out ? [] : [{...r, way: into ? 'in' : 'out'}];
  });
  /** The level or class an area is tested in: country · province · district · s1 … s5 · sp · un. */
  const testedAs = at => (kindOf(at) === 'subdistrict' ? index.classes[fileOf(at)?.areas[at]?.k]?.id ?? 'un' : kindOf(at));
  const generationShown = (at, id) => !held(at) && Boolean(index.generations.shown[testedAs(at)]?.[id]) && (kindOf(at) !== 'subdistrict' || fileOf(at)?.areas[at]?.v?.length === GROUPS.length);
  /** The 80 % range of a projected generation. */
  function generationRange(at, year, id) {
    const value = byGeneration(at, year)?.[generations.indexOf(id)], q = index.generations.bands[testedAs(at)]?.[id]?.[year - SPAN.base - 1];
    return Number.isFinite(value) && Number.isFinite(q) ? [value / (1 + q), value / (1 - q)] : null;
  }
  const generationTest = (at, id) => index.generations.tested[testedAs(at) === 'country' ? 'province' : testedAs(at)]?.[id] ?? null;

  return {index, addProvince, has, fileOf, membersOf, ages, holesOf, lacking, seams, redrawnIn, createdIn, filledIn, recountsOf, register: national.register ?? null, baseAges, baseGroups, baseGenerations, groups, group, byGeneration, generations, born: index.generations.born, testedAs, generationShown, generationRange, generationTest};
}

/**
 * Why a group's number changes between two Decembers `n` years apart, from single ages: those who join it (the newborn for
 * a group that starts at 0, else those who reach its first age), those who grow out of it, and the net change of the people
 * who stay in it (deaths, moves in and out, corrections of the register). joins − leaves + stays = the whole change.
 */
export function flows(before, after, n, [lo, hi]) {
  const open = hi === AGES - 1;
  const joins = sumAges(after, [lo, Math.min(hi, lo + n - 1)]);
  const leaves = open ? 0 : sumAges(before, [Math.max(lo, hi - n + 1), hi]);
  const stayedNow = lo + n > hi ? 0 : sumAges(after, [lo + n, hi]), stayedThen = open ? sumAges(before, [lo, hi]) : hi - n < lo ? 0 : sumAges(before, [lo, hi - n]);
  return {joins, leaves, stays: stayedNow - stayedThen, stayedThen, newborn: lo === 0};
}

/** Each December against the one before, on the places both have: people under one year old, and the net change of everybody else. */
export function yearlySteps(years, at) {
  return YEARS.slice(1).map(year => {
    const now = years.ages(at, year), was = years.ages(at, year - 1);
    if (!now || !was) return {year, newborn: null, others: null, total: null};
    const added = years.holesOf(at, year - 1).filter(h => h.before === year), less = f => added.reduce((n, h) => n + f(h.first), 0);
    const total = sumAges(now, [0, AGES - 1]) - less(a => sumAges(a, [0, AGES - 1])), newborn = now[0] - less(a => a[0]);
    return {year, newborn, others: total - newborn - sumAges(was, [0, AGES - 1]), total};
  });
}
/** The largest change of a register in one year inside a measured span, from a tenth up: a transfer or a correction, not a trend. */
export function largestMove(years, at, from, to) {
  let worst = null;
  for (let year = from + 1; year <= to; year++) {
    const was = years.group(at, year - 1, 'tot'), now = years.group(at, year, 'tot');
    if (!was || now === null || years.holesOf(at, year - 1).some(h => h.before === year)) continue;
    const rate = (now / was - 1) * 100;
    if (Math.abs(rate) >= 10 && Math.abs(rate) > Math.abs(worst?.rate ?? 0)) worst = {year, rate};
  }
  return worst;
}
/** People born in one calendar year (as the ages of each December give it) by December; before their first one: null. */
export const birthYear = (years, at, bornIn) => YEARS.map(year => { const a = year - bornIn, ages = years.ages(at, year); return a < 0 || a > AGES - 2 || !ages ? null : ages[a]; });
