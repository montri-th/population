/**
 * Population · the projection in the browser: method M9h from the parameters in data/projection (built by
 * scripts/build-projection.py, whose reference code this port must equal — tests/projection-model.test.js).
 *
 * A cube is one Float64Array(202) per projected December: men aged 0–100 then women aged 0–100 (100 = 100 and over).
 *   raw        cohort-change ratios of the area's base years, births = women 15–49 × the area's rate × its damped trend
 *   published  raw scaled per single age and sex so every level adds up: provinces by the country file's `rake`, districts
 *              to their province, subdistricts to their district. At the recommended setting it gives the published figures
 *   scenario   raw at another setting × (published ÷ raw at the recommended one), cell by cell: the reconciliation of the
 *              published figures is kept, so a change on screen comes from the assumption alone. Areas under a changed
 *              assumption need not add up to the area above them
 * Assumptions: `k` scales net migration (the area's ratios against the country's: 0 none, 1 as now), `phi` damps the trend
 * of the birth rate (0 = the rate stays at the base).
 */
export const AGES = 101;
export const GROUPS = Object.freeze(['tot', 'g0_14', 'g15_59', 'g60']);
const RANGES = [[0, 101], [0, 15], [15, 60], [60, 101]];
export const RECOMMENDED = Object.freeze({k: 1, phi: 0.9});
export const isRecommended = set => set.k === RECOMMENDED.k && set.phi === RECOMMENDED.phi;
export const YEARS = 5;

/** Cohort-change ratios from the denominators and the numerators minus them; nobody to follow → 1. */
export const ratiosOf = (den, extra) => Float64Array.from(den, (d, i) => (d > 0 ? (d + extra[i]) / d : 1));

/** k scales what the area's ratios have over the country's; never below 0. */
export function scaleMigration(ratios, country, k) {
  if (k === 1) return ratios;
  return ratios.map((c, i) => Math.max(country[i] * (1 + k * ((country[i] > 0 ? c / country[i] : 1) - 1)), 0));
}

/** One December to the next, `years` times. births: {rate, trend, boys}. */
export function project(base, ratios, births, {phi = RECOMMENDED.phi, years = YEARS} = {}) {
  const cube = [];
  let now = Float64Array.from(base), damped = 0;
  for (let t = 1; t <= years; t++) {
    const next = new Float64Array(2 * AGES);
    for (const sex of [0, AGES]) {
      for (let a = 1; a < AGES - 1; a++) next[sex + a] = now[sex + a - 1] * ratios[sex + a];
      next[sex + AGES - 1] = (now[sex + AGES - 2] + now[sex + AGES - 1]) * ratios[sex + AGES - 1];
    }
    damped += phi ** t;
    let women = 0;
    for (let a = 15; a < 50; a++) women += next[AGES + a];
    const born = women * births.rate * Math.exp(births.trend * damped);
    next[0] = born * births.boys;
    next[AGES] = born * (1 - births.boys);
    cube.push(next);
    now = next;
  }
  return cube;
}

export const kindOf = at => (at === 'TH' ? 'country' : at.includes('/S/') ? 'subdistrict' : at.includes('/D/') ? 'district' : 'province');
export const districtOf = at => `${at.slice(0, 3)}/D/${at.slice(6, 10)}`;

/** The area's own figures, before any level is made to add up. */
export function raw(index, file, at, set = RECOMMENDED) {
  const kind = kindOf(at), country = index.country;
  if (kind === 'country') return project(country.b, ratiosOf(country.d, country.e), birthsOf(country.r), set);
  const area = file.areas[at], own = ratiosOf(area.d, area.e);
  const five = kind === 'subdistrict';
  const ratios = set.k === 1 ? own : scaleMigration(own, five ? ratiosOf(country.d5, country.e5) : ratiosOf(country.d, country.e), set.k);
  return project(area.b, ratios, five ? birthsOf([area.r, ...file.areas[districtOf(at)].s]) : birthsOf(area.r), set);
}
const birthsOf = ([rate, trend, boys]) => ({rate, trend, boys});

const sumCubes = cubes => cubes[0].map((_, h) => cubes[0][h].map((_, i) => cubes.reduce((s, c) => s + c[h][i], 0)));
const BROAD = [[0, 15], [15, 60], [60, 101]];

/** The child scaled to its parent, given the sum of all children; `whole` shares a cell every child leaves empty. */
function scaleTo(child, sum, target, whole) {
  return child.map((ages, h) => {
    const out = ages.map((v, i) => (sum[h][i] > 0 ? v * (target[h][i] / sum[h][i]) : v));
    if (whole) for (const sex of [0, AGES]) for (const [from, to] of BROAD) {
      let mine = 0, all = 0;
      for (let a = from; a < to; a++) { mine += ages[sex + a]; all += sum[h][sex + a]; }
      if (all > 0) for (let a = from; a < to; a++) if (!(sum[h][sex + a] > 0)) out[sex + a] += target[h][sex + a] * (mine / all);
    }
    return out;
  });
}

/** The published figures of an area (recommended setting), per single age and sex. */
export function published(index, file, at) {
  const kind = kindOf(at);
  if (kind === 'country') return raw(index, file, 'TH');
  const memo = file.cubes ||= new Map();
  if (memo.has(at)) return memo.get(at);
  let cube;
  if (kind === 'province') cube = raw(index, file, at).map((ages, h) => ages.map((v, i) => v * index.rake[h][i]));
  else {
    const parent = kind === 'district' ? at.slice(0, 3) : districtOf(at);
    const children = kind === 'district' ? Object.keys(file.areas).filter(a => a.includes('/D/'))
      : Object.keys(file.areas).filter(a => a.includes('/S/') && districtOf(a) === parent);
    const cubes = children.map(a => raw(index, file, a)), sum = sumCubes(cubes), target = published(index, file, parent);
    children.forEach((a, i) => memo.set(a, scaleTo(cubes[i], sum, target, kind === 'subdistrict')));
    return memo.get(at);
  }
  memo.set(at, cube);
  return cube;
}

/** Another setting for one area, on the reconciliation of the published figures. */
export function scenario(index, file, at, set) {
  const base = published(index, file, at);
  if (isRecommended(set)) return base;
  const own = raw(index, file, at), changed = raw(index, file, at, set);
  return base.map((ages, h) => ages.map((v, i) => (own[h][i] > 0 ? changed[h][i] * (v / own[h][i]) : v)));
}

/** People by group (all ages, 0–14, 15–59, 60 and over) in each December. */
export const groupsOf = cube => cube.map(ages => RANGES.map(([from, to]) => {
  let n = 0;
  for (let a = from; a < to; a++) n += ages[a] + ages[AGES + a];
  return n;
}));

/** One December in the pyramid's order: 21 five-year bands of men, then of women. */
export const pyramidOf = ages => [0, AGES].flatMap(sex => Array.from({length: 21}, (_, b) => {
  let n = 0;
  for (let a = b * 5; a < Math.min(b * 5 + 5, AGES); a++) n += ages[sex + a];
  return n;
}));
