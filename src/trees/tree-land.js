// Land use, clearings, footprints and road distances for vegetation.
import {MAP} from '../../map.js';
import {RIDE} from '../data/spawns.js';
import {H, W, cellKey, nearDoor, nearHouse, pip} from '../world.js';

const G = 2;
const GX0 = -200;
const GY0 = -200;
const GW = Math.ceil((W + 400) / G);
const GH = Math.ceil((H + 400) / G);
// Land use by number, painted into the red channel of the grid.
const LAND = [
  '',
  'forest',
  'meadow',
  'farm',
  'resi',
  'orchard',
  'park',
  'scrub',
  'ind',
  'com',
  'dump',
  'pitch',
  'yard',
  'school',
  'cem',
  'play',
];
const WATERWAYS = ['river', 'stream', 'drain', 'ditch'];
let grid = null;

/**
 * Paints land use (red), roads and houses (green) and water (blue: above
 * 127 in the water, 120 on its shore) into a grid of 2 m cells.
 * @return {!Uint8ClampedArray}
 */
function paintGrid() {
  const c = document.createElement('canvas');
  c.width = GW;
  c.height = GH;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.setTransform(1 / G, 0, 0, 1 / G, -GX0 / G, -GY0 / G);
  const poly = p => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      g.lineTo(p[i], p[i + 1]);
    }
    g.closePath();
  };
  const line = (p, w) => {
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      g.lineTo(p[i], p[i + 1]);
    }
    g.stroke();
  };
  // big areas first, so the small ones inside them win
  const areas = MAP.areas.filter(a => LAND.includes(a.k)).sort((a, b) => span(b.p) - span(a.p));
  for (const a of areas) {
    g.fillStyle = `rgb(${LAND.indexOf(a.k)},0,0)`;
    poly(a.p);
    g.fill();
  }
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t)) {
      g.strokeStyle = 'rgb(0,0,120)';
      line(road.p, road.w + 9);
      g.strokeStyle = 'rgb(0,0,135)';
      line(road.p, road.w + 1);
    } else {
      g.strokeStyle = 'rgb(0,255,0)';
      line(road.p, road.w + 2);
    }
  }
  g.fillStyle = 'rgb(0,255,0)';
  for (const b of MAP.buildings) {
    poly(b.p);
    g.fill();
  }
  for (const a of MAP.areas.filter(a => a.k === 'water')) {
    g.strokeStyle = 'rgb(0,0,120)';
    poly(a.p);
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = 'rgb(0,0,135)';
    g.fill();
  }
  return g.getImageData(0, 0, GW, GH).data;
}

/**
 * The size of a polygon's bounding box, to sort areas by.
 * @param {!Array<number>} p
 * @return {number}
 */
function span(p) {
  const [x0, y0, x1, y1] = bounds(p);
  return (x1 - x0) * (y1 - y0);
}

/**
 * The bounding box of a polygon: x0, y0, x1, y1.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
export function bounds(p) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) {
    [x0, x1] = [Math.min(x0, p[i]), Math.max(x1, p[i])];
    [y0, y1] = [Math.min(y0, p[i + 1]), Math.max(y1, p[i + 1])];
  }
  return [x0, y0, x1, y1];
}

/**
 * Where a point sits in the grid, or -1 off it.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function cell(x, y) {
  const i = Math.floor((x - GX0) / G);
  const j = Math.floor((y - GY0) / G);
  return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : (j * GW + i) * 4;
}

/**
 * The land use at a point: 'forest', 'meadow', 'farm' and so on, '' if none.
 * @param {number} x
 * @param {number} y
 * @return {string}
 */
export function landAt(x, y) {
  const k = cell(x, y);
  return k < 0 ? '' : LAND[grid[k]] || '';
}

/**
 * Whether a road or a house covers a point.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export function paved(x, y) {
  const k = cell(x, y);
  return k >= 0 && grid[k + 1] > 100;
}

/**
 * Water at a point: 2 in it, 1 on its shore, 0 neither.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function wetAt(x, y) {
  const k = cell(x, y);
  const b = k < 0 ? 0 : grid[k + 2];
  return b > 127 ? 2 : b > 60 ? 1 : 0;
}

// Clearings: stumps, fallen trunks and grass, but no trees, bushes or ferns.
// Where the beech was felled for La Vite's oven (ITEM_DENS in data/spawns.js: the
// logs lie within 20 m of it), so nothing hides the logs; and where the
// Wolpertinger lives (DENS in data/spawns.js), so it can be seen and fought;
// round the Graue Fürst and his Leitwölfe (data/spawns.js), so a group can
// find and fight them; and along the ride that leads there (RIDE), 12 m either side.
const FELLED = [
  [783, 760, 23],
  [2240, 400, 32],
  [1207, 68, 30],
];
export const felled = (x, y) => FELLED.some(([fx, fy, r]) => Math.hypot(x - fx, y - fy) < r) || onRide(x, y, 12);

/**
 * Whether a point lies within a distance of the ride.
 * @param {number} x
 * @param {number} y
 * @param {number} d
 * @return {boolean}
 */
function onRide(x, y, d) {
  for (let i = 0; i + 3 < RIDE.length; i += 2) {
    if (toSegment(x, y, RIDE[i], RIDE[i + 1], RIDE[i + 2], RIDE[i + 3]) < d) {
      return true;
    }
  }
  return false;
}

/**
 * The distance from a point to a line segment.
 * @param {number} x
 * @param {number} y
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @return {number}
 */
function toSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/**
 * How tall a tree of the woods may grow at a point, as a share: none within
 * 4 m of a way, half as tall within 10 m (20 m of the ride), so the ways
 * stay open.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function room(x, y) {
  return onRoad(x, y, 4) ? 0 : onRoad(x, y, ROOM) || onRide(x, y, 20) ? 0.5 : 1;
}

/**
 * Calls back for points spread over an area: a grid of the given step,
 * shaken, each point kept with a chance.
 * @param {!Array<number>} p Polygon.
 * @param {number} step
 * @param {number} chance
 * @param {function(): number} r
 * @param {function(number, number)} fn
 */
export function sow(p, step, chance, r, fn) {
  const [x0, y0, x1, y1] = bounds(p);
  for (let y = Math.max(y0, GY0); y < Math.min(y1, H - GY0); y += step) {
    for (let x = Math.max(x0, GX0); x < Math.min(x1, W - GX0); x += step) {
      if (r() < chance) {
        fn(x + (r() - 0.5) * step * 0.9, y + (r() - 0.5) * step * 0.9);
      }
    }
  }
}

/**
 * Whether a big plant may grow at a point: not on a road, in water or in a
 * house.
 * @param {number} x
 * @param {number} y
 * @param {number} room
 * @return {boolean}
 */
export function free(x, y, room) {
  return !paved(x, y) && !wetAt(x, y) && !houseAt(x, y, room) && !nearDoor(x, y, room);
}

// The footprints of the buildings by buckets of 32 m, to tell exactly
// whether a tree would stand in one.
const BUCKET = 32;
const FOOTPRINTS = new Map();
for (const b of MAP.buildings) {
  const [x0, y0, x1, y1] = bounds(b.p);
  for (let j = Math.floor(y0 / BUCKET); j <= Math.floor(y1 / BUCKET); j++) {
    for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
      const k = cellKey(i, j);
      FOOTPRINTS.has(k) || FOOTPRINTS.set(k, []);
      FOOTPRINTS.get(k).push({p: b.p, box: [x0, y0, x1, y1]});
    }
  }
}

/**
 * Whether a house stands within a distance of a point: the world's coarse
 * check first, then the building footprints.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
export function houseAt(x, y, r) {
  if (!nearHouse(x, y, r)) {
    return false;
  }
  for (let j = Math.floor((y - r) / BUCKET); j <= Math.floor((y + r) / BUCKET); j++) {
    for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++) {
      const list = FOOTPRINTS.get(cellKey(i, j)) || [];
      // within the box grown by r; right in the footprint when r is small
      if (list.some(({p, box}) => x > box[0] - r && x < box[2] + r && y > box[1] - r && y < box[3] + r && (r > 0.5 || pip(x, y, p)))) {
        return true;
      }
    }
  }
  return false;
}

// The ways (not waterways or rails) by buckets: ax, ay, bx, by, half width.
// Filed in build(), after the landmarks have added their car parks, ROOM
// metres wide on each side for room().
const WAYS = new Map();
const ROOM = 10;

/** Files the ways for onRoad(). */
function fileWays() {
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t) || road.t === 'rail') {
      continue;
    }
    const hw = road.w / 2;
    const reach = hw + ROOM;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const s = [road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], hw];
      const [x0, y0, x1, y1] = bounds(s.slice(0, 4));
      for (let j = Math.floor((y0 - reach) / BUCKET); j <= Math.floor((y1 + reach) / BUCKET); j++) {
        for (let k = Math.floor((x0 - reach) / BUCKET); k <= Math.floor((x1 + reach) / BUCKET); k++) {
          const key = cellKey(k, j);
          WAYS.has(key) || WAYS.set(key, []);
          WAYS.get(key).push(s);
        }
      }
    }
  }
}

/**
 * Whether a point lies on a way, within its half width and a margin of up
 * to ROOM.
 * @param {number} x
 * @param {number} y
 * @param {number=} margin
 * @return {boolean}
 */
export function onRoad(x, y, margin = 0) {
  return (WAYS.get(cellKey(Math.floor(x / BUCKET), Math.floor(y / BUCKET))) || []).some(
    ([ax, ay, bx, by, hw]) => toSegment(x, y, ax, ay, bx, by) < hw + margin,
  );
}

// Landmarks add roads and car parks before the vegetation is built.
export function survey() {
  grid = paintGrid();
  fileWays();
}
