import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GROUPS, groupsOf, kindOf, published} from '../js/projection-model.js';
import {MEASURES, packMeasure} from '../js/trend-view.js';
import {isMeasured} from '../js/shell/trend.js';

const [administrativearea, hub, hospital, pharmacy] = process.argv.slice(2);
if (!administrativearea || !hub || !hospital || !pharmacy) {
  throw new Error('Usage: node scripts/check-population.mjs <administrativearea> <CityMETER> <hospital> <pharmacy>');
}
const {checkTrend} = await import(pathToFileURL(resolve(hub, 'scripts/check-trend.mjs')));
const read = path => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));
const latest = read('latest.json'), index = read('areas.json');
const areas = new Set(Object.keys(index.names));
const sha256 = raw => createHash('sha256').update(raw).digest('hex');
const gitFile = (repo, commit, path) => execFileSync('git', ['-C', repo, 'show', `${commit}:${path}`],
  {maxBuffer: 10 * 1024 * 1024});
const columns = Object.fromEntries(MEASURES.map(([id]) => [id, new Map()]));
const districts = a => a.includes('/D/');
const provinces = [...areas].filter(a => a !== 'TH' && !districts(a));
const sourcePath = 'data/trend/population-pack';
const freshCount = {};
let documents = 0, points = 0;
assert.equal(Object.keys(latest.packSha256).length, provinces.length + 1);

for (const code of ['TH', ...provinces]) {
  const file = `${code}.json`;
  const raw = gitFile(administrativearea, latest.sourceCommit, join(sourcePath, file));
  assert.equal(sha256(raw), latest.packSha256[file], file);
  const pack = JSON.parse(raw);
  assert.equal(pack.area, code, file);
  for (const [measure] of MEASURES) {
    const doc = packMeasure(pack, measure);
    assert.deepEqual(checkTrend(doc, {areas}), [], `${code} ${measure}`);
    assert.equal(doc.time.start, latest.start);
    assert.equal(doc.time.end, latest.period);
    assert.equal(doc.source.retrievedAt, latest.retrievedAt[measure][code]);
    documents++;
    for (const [at, series] of Object.entries(doc.areas)) {
      points += series.length;
      const latestRows = series.filter(row => row[0] === latest.period);
      assert.equal(latestRows.length, 1, `${code} ${at} ${measure}`);
      const actual = latestRows[0].slice(1);
      assert.deepEqual(actual, latest.values[measure][at], `${code} ${at} ${measure}`);
      columns[measure].set(at, actual);
    }
  }
}
function assertSum(total, children, scope) {
  if ([total, ...children].every(([, state]) => isMeasured(state))) {
    assert.equal(children.reduce((sum, [n]) => sum + n, 0), total[0], scope);
    freshCount[scope] = true;
  }
}
for (const [measure, values] of Object.entries(columns)) {
  assert.deepEqual(new Set(values.keys()), areas);
  assert.deepEqual(new Set(Object.keys(latest.values[measure])), areas);
  assertSum(values.get('TH'), provinces.map(code => values.get(code)), `TH ${measure}`);
  for (const code of provinces) {
    const children = [...values].filter(([id]) => id.startsWith(`${code}/D/`)).map(([, v]) => v);
    assertSum(values.get(code), children, `${code} ${measure}`);
  }
}

// The projection: the published files at their pinned commit, and the browser's own figures against every one of them.
const outlook = read('projection/TH.json');
let projected = 0;
for (const [file, digest] of Object.entries(outlook.published.sha256)) {
  const raw = gitFile(administrativearea, outlook.published.commit, `data/trend/population-projection/${file}`);
  assert.equal(sha256(raw), digest, file);
  const doc = JSON.parse(raw), code = file.slice(0, -5);
  assert.equal(doc.assumption_set_id, outlook.published.assumption_set_id, file);
  const own = code === 'TH' ? null : read(`projection/${code}.json`);
  for (const [at, area] of Object.entries(doc.areas)) {
    if (kindOf(at) === 'country' && code !== 'TH') continue;
    groupsOf(published(outlook, own, at)).forEach((row, h) => GROUPS.forEach((g, i) => {
      assert.equal(Math.round(row[i]), area[g].projection[h][0], `${at} ${g} ${h + 1}`);
      projected++;
    }));
    if (kindOf(at) !== 'district') continue;
    const inside = Object.entries(own.areas).filter(([id]) => id.startsWith(`${code}/S/${at.slice(-4)}`));
    if (inside.every(([, a]) => a.v?.length === GROUPS.length)) GROUPS.forEach((g, i) => area[g].projection.forEach(([value], h) => {
      assert.ok(Math.abs(inside.reduce((sum, [, a]) => sum + a.v[i][h], 0) - value) <= inside.length, `${at} ${g}: subdistricts against the district`);
    }));
  }
}

const nationwide = JSON.parse(gitFile(administrativearea, latest.sourceCommit, 'data/provinces.geojson'));
assert.deepEqual(new Set(nationwide.features.map(f => f.properties.id)), new Set(provinces));
const areaIndex = gitFile(hospital, index.sourceCommit, 'data/area-index.json');
assert.equal(sha256(areaIndex), index.indexSha256);
for (const code of provinces) {
  const file = JSON.parse(gitFile(hospital, index.sourceCommit, `data/frames/${code}.json`));
  const mapped = file.areas.features.map(f => `${code}/D/${f.properties.id}`);
  assert.equal(mapped.length, new Set(mapped).size);
  assert.deepEqual(new Set(mapped), new Set([...areas].filter(id => id.startsWith(`${code}/D/`))));
}
// The outlines the page draws: the family's frames in Pharmacy, as they are now (the page reads them live from there).
let outlines = 0;
for (const code of provinces) {
  const frame = JSON.parse(readFileSync(resolve(pharmacy, `data/frames/${code}.json`)));
  const drawn = (part, kind) => { const ids = frame[part].features.map(f => `${code}/${kind}/${f.properties.id}`); assert.equal(ids.length, new Set(ids).size, `${code} ${part}: an area twice`); outlines += ids.length; return new Set(ids); };
  assert.deepEqual(drawn('districts', 'D'), new Set([...areas].filter(id => id.startsWith(`${code}/D/`))), `${code}: districts drawn against districts counted`);
  assert.deepEqual(drawn('areas', 'S'), new Set(Object.keys(read(`projection/${code}.json`).areas).filter(id => kindOf(id) === 'subdistrict')), `${code}: subdistricts drawn against subdistricts counted`);
}

console.log(`PASS projection: ${projected.toLocaleString('en-US')} published figures reproduced by the browser's method`);
console.log(`PASS hub check-trend: ${documents} documents, ${points.toLocaleString('en-US')} points`);
console.log(`PASS ${latest.period}: ${areas.size * MEASURES.length} latest cells; ${Object.keys(freshCount).length} parent sums; province and district geometry keys`);
console.log(`PASS outlines: ${outlines.toLocaleString('en-US')} districts and subdistricts in the family's frames, each with figures`);
