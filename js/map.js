import {COUNT, DELTA} from './scales.js';
import {isMeasured} from './shell/trend.js';

const SVG = 'http://www.w3.org/2000/svg';
const WIDTH = 600, HEIGHT = 500, MARGIN = 18;
const DEG = Math.PI / 180;
export const STATE_CLASSES = ['measured_zero', 'no_data', 'suppressed', 'not_yet', 'out_of_scope', 'definition_break'];

export function mapScale(cells, change) {
  const values = cells.filter(cell => isMeasured(cell.state)).map(cell => Math.abs(cell.value));
  const max = Math.max(0, ...values);
  const lut = change ? DELTA : COUNT;
  const indexOf = value => {
    if (!max) return change ? 20 : 0;
    // Keep both endpoints in range. Keep exact zero distinct from small signed changes.
    if (change) return value === 0 ? 20 : 20 + Math.sign(value) * Math.max(1, Math.round(Math.abs(value) / max * 20));
    return value === 0 ? 0 : Math.max(1, Math.round(value / max * 40));
  };
  return {max, lut, indexOf};
}

const tag = (name, attrs = {}) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

function geometryPaths(features) {
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const parts = features.map(feature => {
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    return polygons.flat().map(ring => ring.map(([x, y]) => {
      west = Math.min(west, x); east = Math.max(east, x);
      south = Math.min(south, y); north = Math.max(north, y);
      return [x, y];
    }));
  });
  const lonFactor = Math.cos((north + south) / 2 * DEG);
  const zoom = Math.min((WIDTH - 2 * MARGIN) / ((east - west) * lonFactor), (HEIGHT - 2 * MARGIN) / (north - south));
  const point = ([x, y]) => [(WIDTH / 2 + (x - (east + west) / 2) * lonFactor * zoom).toFixed(1),
    (HEIGHT / 2 - (y - (north + south) / 2) * zoom).toFixed(1)].join(' ');
  return parts.map(rings => rings.map(ring => 'M' + ring.map(point).join('L') + 'Z').join(''));
}

const marks = {
  no_data: 'M-2 2L2-2M0 6L6 0M4 8L8 4',
  suppressed: 'M-2 2L2-2M0 6L6 0M4 8L8 4M0 0L6 6',
  not_yet: 'M1 3h4',
  out_of_scope: 'M3 3h.01',
  definition_break: 'M3 1v4',
};

function patterns() {
  const defs = tag('defs');
  for (const [state, path] of Object.entries(marks)) {
    const pattern = tag('pattern', {id: `map-${state}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse'});
    pattern.append(tag('rect', {width: 6, height: 6, class: 'map-missing-ground'}),
      tag('path', {d: path, class: 'map-missing-mark'}));
    defs.append(pattern);
  }
  return defs;
}

export function drawMap(svg, features, rows, info, choose) {
  const paths = geometryPaths(features);
  const byId = new Map(rows.map(row => [row.id, row]));
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  svg.replaceChildren(patterns());
  const shapes = features.map((feature, i) => {
    const row = byId.get(feature.id);
    const path = tag('path', {d: paths[i], class: 'area-shape', 'fill-rule': 'evenodd', 'data-area': row.id,
      'data-state': row.cell.state, fill: row.color || `url(#map-${row.cell.state})`});
    if (row.selected) path.classList.add('selected');
    const title = tag('title');
    title.textContent = row.label;
    path.append(title);
    path.addEventListener('pointerenter', () => { info.textContent = row.label; });
    path.addEventListener('pointerleave', () => { info.textContent = ''; });
    path.addEventListener('click', () => choose(row.id));
    return path;
  });
  for (const shape of shapes.filter(node => !node.classList.contains('selected'))) svg.append(shape);
  for (const shape of shapes.filter(node => node.classList.contains('selected'))) svg.append(shape);
}
