import {contextFile} from './trend-view.js';

const packages = new Map(), mapFiles = new Map();
const pyramidIndexes = new Map(), provinceFiles = new Map();
const projections = new Map(), projectionFiles = new Map();

/** Right after a release a large file can take tens of seconds to arrive, so each may take 90 s (citymeter-shell 0.7.1). */
const DATA_WAIT_MS = 90000;
async function response(path, cache = 'default') {
  const result = await fetch(path, {cache, signal: AbortSignal.timeout(DATA_WAIT_MS)});
  if (!result.ok) throw new Error(`${path}: HTTP ${result.status}`);
  return result;
}

export async function json(path) {
  return (await response(path)).json();
}

function cached(cache, key, load, capacity = Infinity) {
  if (cache.has(key)) return cache.get(key);
  const work = load().catch(error => {
    if (cache.get(key) === work) cache.delete(key);
    throw error;
  });
  cache.set(key, work);
  if (cache.size > capacity) cache.delete(cache.keys().next().value);
  return work;
}

async function verifiedJson(path, sha256, length, cache) {
  const raw = await (await response(path, cache)).arrayBuffer();
  if (length != null && raw.byteLength !== length) throw new Error(`${path}: unexpected byte length`);
  const bytes = await crypto.subtle.digest('SHA-256', raw);
  const digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
  if (digest !== sha256) throw new Error(`${path}: population snapshot differs`);
  return JSON.parse(new TextDecoder().decode(raw));
}

function verifiedPack(code, latest) {
  return verifiedJson(contextFile(code), latest.packSha256[code + '.json']);
}

export async function phaseTwoData(code, version) {
  const base = 'data/subdistricts/';
  const index = await cached(pyramidIndexes, version, async () => {
    const doc = await (await response(`${base}TH.json?${version}`, 'no-cache')).json();
    if (doc?.schema !== 'citymeter-population-subdistricts/1#index' || !doc.areas?.TH ||
        !doc.months?.start || !doc.months?.end || !Array.isArray(doc.snapshots) || !Array.isArray(doc.bands)) {
      throw new Error('Invalid pyramid index');
    }
    return doc;
  });
  if (code === 'TH') return {index, file: index};
  const file = await cached(provinceFiles, `${code}?${version}`, async () => {
    const entry = index.provinces[code];
    if (!entry || entry.file !== `${code}.json`) throw new Error(`${code}: no provincial file receipt`);
    const doc = await verifiedJson(`${base}${entry.file}?${version}`, entry.sha256, entry.bytes, 'no-cache');
    if (doc.schema !== 'citymeter-population-subdistricts/1' || doc.province !== code) {
      throw new Error(`${code}: invalid provincial file`);
    }
    return doc;
  });
  return {index, file};
}

/** The projection index: country parameters, bands, tested misses, province figures and the hashes of every other file. */
export const projectionIndex = version => cached(projections, 'index', async () => {
  const doc = await (await response(`data/projection/TH.json?${version}`, 'no-cache')).json();
  if (doc?.schema !== 'citymeter-population-projection/1#index' || doc.state !== 'modelled' || !doc.assumption_set_id) {
    throw new Error('Invalid projection index');
  }
  return doc;
});

/** The published projection of the country, or of a province with its districts, from Administrative Area. */
export const publishedProjection = (code, index) => cached(projections, code,
  () => verifiedJson(`${index.published.path}${code}.json`, index.published.sha256[`${code}.json`]), 12);

/** Subdistrict figures and the parameters of one province: read only when a view needs them. */
export const projectionFile = (code, index, version) => cached(projectionFiles, code, async () => {
  const entry = index.files[code];
  if (entry?.file !== `${code}.json`) throw new Error(`${code}: no projection file`);
  const doc = await verifiedJson(`data/projection/${entry.file}?${version}`, entry.sha256, entry.bytes, 'no-cache');
  if (doc.schema !== 'citymeter-population-projection/1' || doc.state !== 'modelled' || doc.province !== code) {
    throw new Error(`${code}: invalid projection file`);
  }
  return doc;
}, 6);

export const detailPack = (code, latest) => cached(packages, code, () => verifiedPack(code, latest), 4);

/** The country and the provinces every December: the first map, the finding and the generations. */
export const yearsData = version => cached(projections, 'years', async () => {
  const doc = await (await response(`data/projection/years.json?${version}`, 'no-cache')).json();
  if (doc?.schema !== 'citymeter-population-years/1' || !doc.country?.ages || !doc.provinces) throw new Error('Invalid yearly figures');
  return doc;
});

/** The long test of the published method on the register's own files: read when the reader opens “ทดสอบย้อนหลัง”. */
export const historyData = version => cached(projections, 'history', async () => {
  const doc = await (await response(`data/register/history.json?${version}`, 'no-cache')).json();
  if (doc?.schema !== 'citymeter-population-history/1' || !doc.areas?.TH || !doc.summary?.all || !doc.byStart) throw new Error('Invalid back-test');
  return doc;
});

/** Every district and subdistrict in three Decembers: read when the reader searches or asks for the nationwide lists. */
export const placesData = version => cached(projections, 'places', async () => {
  const doc = await (await response(`data/places.json?${version}`, 'no-cache')).json();
  if (doc?.schema !== 'citymeter-population-places/1' || !doc.districts || !doc.subdistricts) throw new Error('Invalid list of places');
  return doc;
});

/** Outlines for the map: the family's provinces, and the districts and subdistricts of one province. */
export const provinceOutlines = () => json('../administrativearea/data/provinces.geojson');
export const frameOf = code => cached(mapFiles, code, async () => {
  const doc = await json(`../pharmacy/data/frames/${code}.json`);
  if (!Array.isArray(doc?.areas?.features) || !Array.isArray(doc?.districts?.features)) throw new Error(`${code}: invalid outlines`);
  return {areas: doc.areas, districts: doc.districts};
}, 6);
