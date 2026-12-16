import {compactSeries, contextFile, MEASURES, packMeasure} from './trend-view.js';

const packages = new Map(), national = new Map(), mapFiles = new Map();

async function response(path) {
  const result = await fetch(path, {signal: AbortSignal.timeout(30000)});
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

async function verifiedPack(code, latest) {
  const file = contextFile(code);
  const raw = await (await response(file)).arrayBuffer();
  const bytes = await crypto.subtle.digest('SHA-256', raw);
  const digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
  if (digest !== latest.packSha256[code + '.json']) throw new Error(`${code}: population snapshot differs`);
  return JSON.parse(new TextDecoder().decode(raw));
}

export const detailPack = (code, latest) => cached(packages, code, () => verifiedPack(code, latest), 4);

function provinceSeries(code, latest) {
  return cached(national, code, async () => {
    const pack = await (packages.get(code) || verifiedPack(code, latest));
    return Object.fromEntries(MEASURES.map(([id]) => [id, compactSeries(packMeasure(pack, id), code)]));
  });
}

export async function provincialSeries(codes, latest, onProgress) {
  let next = 0, done = 0;
  const series = {};
  await Promise.all(Array.from({length: Math.min(8, codes.length)}, async () => {
    while (next < codes.length) {
      const code = codes[next++];
      try { series[code] = await provinceSeries(code, latest); }
      catch { series[code] = null; }
      onProgress(++done, codes.length);
    }
  }));
  return series;
}

export function mapFeatures(code) {
  return cached(mapFiles, code, async () => {
    const collection = code === 'TH'
      ? await json('../administrativearea/data/provinces.geojson')
      : (await json(`../hospital/data/frames/${code}.json`)).areas;
    return collection.features.map(({geometry, properties}) =>
      ({geometry, id: code === 'TH' ? properties.id : `${code}/D/${properties.id}`}));
  }, 4);
}
