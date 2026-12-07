/**
 * @fileoverview The land of Wachenroth in 3D: hills, painted ground, houses,
 * trees, palisades and water, and what blocks the way.
 *
 * Map coordinates are metres, x east and y south. In the scene x stays x,
 * the map's y becomes z, and the scene's y is the height.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {lumpy} from './mesh.js';
import * as paint from './paint.js';
import {
  GROUND_MAIN,
  GROUND_PARS,
  SKY_FRAGMENT,
  SKY_VERTEX,
  TERRAIN_PARS,
  TERRAIN_VERTEX,
  WATER_FRAGMENT,
  WATER_VERTEX,
} from './shaders.js';

export const W = MAP.w;
export const H = MAP.h;
export const POI = MAP.pois;
const TAU = Math.PI * 2;
// The hills look this many times as steep as they are.
const STEEP = 2;
// One ground vertex every STEP metres; PAD metres of mountains ring the map.
const STEP = 2.5;
const PAD = 520;
const X0 = -PAD;
const Y0 = -PAD;
const NX = Math.ceil((W + 2 * PAD) / STEP);
const NY = Math.ceil((H + 2 * PAD) / STEP);

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const tone = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f);

/**
 * A repeatable random number in [0, 1) for a pair of integers.
 * @param {number} i
 * @param {number} j
 * @return {number}
 */
export function hash(i, j) {
  let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth value noise in [0, 1).
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * A seeded random number generator (mulberry32).
 * @param {number} seed
 * @return {function(): number}
 */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The surveyed height of the ground, made steeper. Beyond the map it runs on
 * level.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function surveyed(x, y) {
  const {z, w, cell} = MAP.hills;
  const u = clamp(x / cell, 0, w - 1.001);
  const v = clamp(y / cell, 0, z.length / w - 1.001);
  const i = (v | 0) * w + (u | 0);
  const fu = u % 1;
  const north = z[i] + (z[i + 1] - z[i]) * fu;
  const south = z[i + w] + (z[i + w + 1] - z[i + w]) * fu;
  return ((north + (south - north) * (v % 1)) / 10) * STEEP;
}

/**
 * Rounded peaks, one in every cell of 64 m, the highest wins: the lumpy
 * hills of the steppe.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function peaks(x, y) {
  const C = 64;
  const ci = Math.floor(x / C);
  const cj = Math.floor(y / C);
  let top = 0;
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      const px = (i + 0.2 + hash(i, j + 501) * 0.6) * C;
      const py = (j + 0.2 + hash(i + 502, j) * 0.6) * C;
      const r = 32 + hash(i + 503, j) ** 2 * 70;
      const t = Math.hypot(x - px, y - py) / r;
      if (t < 1) {
        // a dome with a softly pointed top
        top = Math.max(top, (0.3 + hash(i, j + 504) ** 2 * 1.2) * r * 0.8 * (1 - t * t) ** 1.6);
      }
    }
  }
  return top;
}

/**
 * The mountains outside the map: slopes that rise the further out they lie,
 * crowded with rounded peaks.
 * @param {number} x
 * @param {number} y
 * @param {number} out Metres outside the map.
 * @return {number}
 */
function mountain(x, y, out) {
  if (out <= 0) {
    return 0;
  }
  const base = out * (0.15 + 0.3 * noise(x / 170, y / 170)) + out * 0.1 * noise(x / 40, y / 40);
  return base + peaks(x, y) * clamp((out - 10) / 90, 0, 1) + noise(x / 9, y / 9) * clamp(out / 40, 0, 1) * 1.5;
}

// Every ground vertex: the survey, gentle bumps, and the mountains.
const HEIGHTS = new Float32Array((NX + 1) * (NY + 1));
for (let j = 0; j <= NY; j++) {
  for (let i = 0; i <= NX; i++) {
    const x = X0 + i * STEP;
    const y = Y0 + j * STEP;
    const out = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -y, y - H));
    HEIGHTS[j * (NX + 1) + i] = surveyed(x, y) + (noise(x / 23, y / 23) - 0.5) * 0.9 + mountain(x, y, out);
  }
}

/**
 * The height of the ground mesh at a point, on the very triangle drawn there.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function groundAt(x, y) {
  const gx = clamp((x - X0) / STEP, 0, NX - 0.001);
  const gy = clamp((y - Y0) / STEP, 0, NY - 0.001);
  const i = gx | 0;
  const j = gy | 0;
  const fu = gx - i;
  const fv = gy - j;
  const k = j * (NX + 1) + i;
  const h00 = HEIGHTS[k];
  const h10 = HEIGHTS[k + 1];
  const h01 = HEIGHTS[k + NX + 1];
  const h11 = HEIGHTS[k + NX + 2];
  return fu + fv < 1
    ? h00 + (h10 - h00) * fu + (h01 - h00) * fv
    : h11 + (h01 - h11) * (1 - fu) + (h10 - h11) * (1 - fv);
}

// ---------------------------------------------------------------- geometry

/**
 * Whether a point lies inside a polygon given as flat x, y pairs.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p
 * @return {boolean}
 */
export function pip(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (
      p[i + 1] > y !== p[j + 1] > y &&
      x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Circle against polygon.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {!Array<number>} p
 * @return {?Array<number>} [nx, ny, depth] that pushes the circle out, or null.
 */
function circleOut(x, y, r, p) {
  let best = Infinity;
  let qx = 0;
  let qy = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j];
    const ay = p[j + 1];
    const dx = p[i] - ax;
    const dy = p[i + 1] - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < best) {
      best = d;
      qx = cx;
      qy = cy;
    }
  }
  const d = Math.sqrt(best);
  const inside = pip(x, y, p);
  if (!inside && d >= r) {
    return null;
  }
  const nx = (x - qx) / (d || 1);
  const ny = (y - qy) / (d || 1);
  return inside ? [-nx, -ny, d + r] : [nx, ny, r - d];
}

// Buckets of 32 m for finding houses and trees near a point.
const CELL = 32;
export const cellKey = (ix, iy) => (ix + 64) * 1024 + iy + 64;
const HOUSES = new Map();
const TRUNKS = new Map();

/**
 * Files an object under every bucket its bounding box touches.
 * @param {!Map} grid
 * @param {*} o
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
function file(grid, o, x0, y0, x1, y1) {
  for (let iy = Math.floor(y0 / CELL); iy <= Math.floor(y1 / CELL); iy++) {
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++) {
      const k = cellKey(ix, iy);
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(o);
    }
  }
}

/**
 * Everything filed near a point, each object once.
 * @param {!Map} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Set}
 */
function around(grid, x, y, r) {
  const out = new Set();
  for (let iy = Math.floor((y - r) / CELL); iy <= Math.floor((y + r) / CELL); iy++) {
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (const o of grid.get(cellKey(ix, iy)) || []) {
        out.add(o);
      }
    }
  }
  return out;
}

/**
 * Moves a circle out of the houses and tree trunks it overlaps.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Array<number>} The new x, y.
 */
export function pushOut(x, y, r, lift = 0) {
  for (const b of around(HOUSES, x, y, r)) {
    if (x + r < b.x0 || x - r > b.x1 || y + r < b.y0 || y - r > b.y1) {
      continue;
    }
    if (b.walls) {
      // a house you can walk into: only its walls block, doors are gaps
      for (let i = 0; i < b.walls.length; i += 4) {
        [x, y] = pushFromSegment(x, y, r, b.walls, i);
      }
      continue;
    }
    const q = circleOut(x, y, r, b.p);
    if (q) {
      x += q[0] * q[2];
      y += q[1] * q[2];
    }
  }
  for (const t of around(TRUNKS, x, y, r)) {
    // high enough in a jump, a low fence is below the feet
    if (t[3] && lift > JUMP_CLEAR) {
      continue;
    }
    const dx = x - t[0];
    const dy = y - t[1];
    const d = Math.hypot(dx, dy);
    const m = r + t[2];
    if (d < m && d > 1e-6) {
      x += (dx / d) * (m - d);
      y += (dy / d) * (m - d);
    }
  }
  return [x, y];
}

/**
 * Pushes a circle off one wall segment.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {!Array<number>} w Flat list of segments ax, ay, bx, by.
 * @param {number} i Where the segment starts in w.
 * @return {!Array<number>}
 */
function pushFromSegment(x, y, r, w, i) {
  const [ax, ay, bx, by] = [w[i], w[i + 1], w[i + 2], w[i + 3]];
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const ex = x - (ax + dx * t);
  const ey = y - (ay + dy * t);
  const d = Math.hypot(ex, ey);
  return d < r && d > 1e-6 ? [x + (ex / d) * (r - d), y + (ey / d) * (r - d)] : [x, y];
}

/**
 * Files a house for collisions. Set `b.walls` (flat list of segments) first
 * to make it a house you can walk into, and `b.open` to keep the camera
 * from treating its inside as a wall.
 * @param {!Object} b
 */
export function fileHouse(b) {
  file(HOUSES, b, b.x0, b.y0, b.x1, b.y1);
}

/**
 * Files a tree trunk for collisions.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Array<number>} The trunk as filed, for unfileTrunk.
 */
export function fileTrunk(x, y, r, low = false) {
  // a low one (a fence) can be jumped over
  const t = [x, y, r, low];
  file(TRUNKS, t, x, y, x, y);
  return t;
}

/**
 * Takes a trunk out of the way again.
 * @param {!Array<number>} t What fileTrunk gave.
 */
export function unfileTrunk(t) {
  const k = cellKey(Math.floor(t[0] / CELL), Math.floor(t[1] / CELL));
  TRUNKS.set(k, TRUNKS.get(k).filter(o => o !== t));
}

/**
 * Whether a house stands near a point.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
export const nearHouse = (x, y, r) => around(HOUSES, x, y, r).size > 0;

/**
 * Whether a point lies inside a house or under its roof.
 * @param {number} x
 * @param {number} y
 * @param {number} z Height.
 * @return {boolean}
 */
export function indoors(x, y, z) {
  for (const b of around(HOUSES, x, y, 1.5)) {
    // under the roof counts too: the eaves reach out past the walls
    const m = b.eave ? 1.5 : 0;
    if (!b.open && x >= b.x0 - m && x <= b.x1 + m && y >= b.y0 - m && y <= b.y1 + m && z < b.top && pip(x, y, b.eave || b.p)) {
      return true;
    }
  }
  return false;
}

const WATER = MAP.areas.filter(a => a.k === 'water');

/**
 * Whether a circle there touches a house, a trunk or a pond.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
// How high the feet must be to clear a low fence (a jump reaches 1.2 m).
const JUMP_CLEAR = 0.75;

export function blocked(x, y, r) {
  const [px, py] = pushOut(x, y, r);
  return (
    Math.hypot(px - x, py - y) > 1e-3 ||
    nearDoor(x, y, r) ||
    WATER.some(a => pip(x, y, a.p)) ||
    x < 20 ||
    y < 20 ||
    x > W - 20 ||
    y > H - 20
  );
}

// The ground in front of every door, kept clear of trees, fences and props.
const DOORS = new Map();
// read-only, for tools/clear-test.js
export {DOORS, TRUNKS};

/**
 * Keeps a circle in front of a door clear.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
export function fileDoor(x, y, r) {
  file(DOORS, [x, y, r], x - r, y - r, x + r, y + r);
}

/**
 * Whether a circle there would stand in front of a door.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
export function nearDoor(x, y, r) {
  for (const d of around(DOORS, x, y, r)) {
    if (Math.hypot(x - d[0], y - d[1]) < r + d[2]) {
      return true;
    }
  }
  return false;
}

/**
 * Whether a point lies in a pond.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export const inWater = (x, y) => WATER.some(a => pip(x, y, a.p));

/**
 * Whether a point lies inside a house one can walk into.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export function inHouse(x, y) {
  for (const b of around(HOUSES, x, y, 0)) {
    // walls of real length, not the posts of a tower or a pavilion
    const w = b.walls;
    if (w && w.length && (w[0] !== w[2] || w[1] !== w[3]) && pip(x, y, b.p)) {
      return true;
    }
  }
  return false;
}

/**
 * The free spot nearest to a point, searched in growing rings.
 * @param {number} x
 * @param {number} y
 * @param {number=} r
 * @return {!Array<number>}
 */
export function freeSpot(x, y, r = 1.2) {
  for (let ring = 0; ring < 60; ring++) {
    const steps = Math.max(1, ring * 6);
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * TAU;
      const cx = x + Math.cos(a) * ring * 1.5;
      const cy = y + Math.sin(a) * ring * 1.5;
      if (!blocked(cx, cy, r)) {
        return [cx, cy];
      }
    }
  }
  return [x, y];
}

// ------------------------------------------------------------ rivers, ponds

/**
 * A river's course every 3 m, with its water level falling downstream.
 * @param {!Object} road
 * @return {!Object} {pts, level, w, flow}: flat x, y list, level per point,
 *     width, and +1 or -1 for which way along pts the water runs.
 */
function course(road) {
  const p = road.p;
  const pts = [];
  for (let i = 0; i + 2 < p.length; i += 2) {
    const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 3));
    for (let k = 0; k < n; k++) {
      pts.push(p[i] + ((p[i + 2] - p[i]) * k) / n, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / n);
    }
  }
  pts.push(p[p.length - 2], p[p.length - 1]);
  const m = pts.length / 2;
  const raw = [];
  for (let k = 0; k < m; k++) {
    raw.push(groundAt(pts[2 * k], pts[2 * k + 1]));
  }
  const level = raw.map((_, k) => {
    let sum = 0;
    for (let o = -10; o <= 10; o++) {
      sum += raw[clamp(k + o, 0, m - 1)];
    }
    return sum / 21 - 0.7;
  });
  // water never runs uphill
  const flow = level[0] >= level[m - 1] ? 1 : -1;
  for (let k = 1; k < m; k++) {
    const a = flow > 0 ? k : m - 1 - k;
    level[a] = Math.min(level[a], level[a - flow]);
  }
  return {pts, level, w: road.w, flow};
}

/**
 * Distance from a point to the outline of a polygon, negative inside.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p
 * @return {number}
 */
function signedDistance(x, y, p) {
  let best = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const dx = p[i] - p[j];
    const dy = p[i + 1] - p[j + 1];
    const t = clamp(((x - p[j]) * dx + (y - p[j + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - p[j] - dx * t, y - p[j + 1] - dy * t));
  }
  return pip(x, y, p) ? -best : best;
}

/**
 * Calls fn for every ground vertex within a box of the map.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {function(number, number, number)} fn Gets x, y and the index.
 */
function eachVertex(x0, y0, x1, y1, fn) {
  const i0 = Math.max(0, Math.ceil((x0 - X0) / STEP));
  const i1 = Math.min(NX, Math.floor((x1 - X0) / STEP));
  const j0 = Math.max(0, Math.ceil((y0 - Y0) / STEP));
  const j1 = Math.min(NY, Math.floor((y1 - Y0) / STEP));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      fn(X0 + i * STEP, Y0 + j * STEP, j * (NX + 1) + i);
    }
  }
}

/**
 * A segment's nearest point to x, y as [distance, t along the segment].
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p Flat list holding the segment at index i.
 * @param {number} i
 * @return {!Array<number>}
 */
function toSegment(x, y, p, i) {
  const dx = p[i + 2] - p[i];
  const dy = p[i + 3] - p[i + 1];
  const t = clamp(((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [Math.hypot(x - p[i] - dx * t, y - p[i + 1] - dy * t), t];
}

/**
 * The building nearest to a point, or the one it stands in.
 * @param {number} x
 * @param {number} y
 * @return {?Object}
 */
export function buildingAt(x, y) {
  let best = null;
  let bd = 25;
  for (const b of MAP.buildings) {
    if (pip(x, y, b.p)) {
      return b;
    }
    let cx = 0;
    let cy = 0;
    const n = b.p.length / 2;
    for (let i = 0; i < b.p.length; i += 2) {
      cx += b.p[i] / n;
      cy += b.p[i + 1] / n;
    }
    const d = Math.hypot(cx - x, cy - y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

// The houses one can walk into, by their place's name.
const WALK_IN = ['townhall', 'butcher', 'bakery', 'inn', 'hq', 'church', 'adler', 'shop', 'murk', 'carwash'];

/**
 * Levels the ground under the houses one can walk into, so their floors are
 * level: flat to 3 m around the walls, back to the lie of the land over 8 m.
 */
function levelFloors() {
  const flats = WALK_IN.map(name => POI[name] && buildingAt(...POI[name])).filter(Boolean).map(b => {
    const xs = b.p.filter((_, i) => i % 2 === 0);
    const ys = b.p.filter((_, i) => i % 2 === 1);
    return {p: b.p, xs, ys, z: xs.reduce((sum, x, i) => sum + groundAt(x, ys[i]), 0) / xs.length};
  });
  // the ramps first, then the flats again: a neighbour's ramp may cross one
  for (const flatOnly of [false, true]) {
    for (const {p, xs, ys, z} of flats) {
      eachVertex(Math.min(...xs) - 11, Math.min(...ys) - 11, Math.max(...xs) + 11, Math.max(...ys) + 11, (x, y, k) => {
        const t = clamp((signedDistance(x, y, p) - 3) / 8, 0, 1);
        if (!flatOnly || !t) {
          HEIGHTS[k] = z + (HEIGHTS[k] - z) * t * t * (3 - 2 * t);
        }
      });
    }
  }
}
// before the water finds its levels on this ground
levelFloors();

// The rivers and streams: their courses, water levels and widths.
export const RIVERS = MAP.roads.filter(r => r.t === 'river' || r.t === 'stream').map(course);
// The ponds: their water stands at the lowest point of their shore.
export const PONDS = WATER.map(a => {
  let level = Infinity;
  for (let i = 0; i < a.p.length; i += 2) {
    level = Math.min(level, groundAt(a.p[i], a.p[i + 1]));
  }
  return {p: a.p, level: level - 0.25};
});
// A small island in the village pond, for a palm and a few rocks.
export const ISLAND = [POI.pond[0] + 3, POI.pond[1], 6.5];

/** Digs the beds of the ponds and rivers into the ground. */
function carve() {
  const h0 = HEIGHTS.slice();
  // the vertices in a pond or a river's bed: no dike is ever raised there
  const beds = new Set();
  for (const pond of PONDS) {
    const xs = pond.p.filter((_, i) => i % 2 === 0);
    const ys = pond.p.filter((_, i) => i % 2 === 1);
    eachVertex(Math.min(...xs) - 12, Math.min(...ys) - 12, Math.max(...xs) + 12, Math.max(...ys) + 12, (x, y, k) => {
      const sd = signedDistance(x, y, pond.p);
      if (sd > 12) {
        return;
      }
      if (sd < 4) {
        beds.add(k);
      }
      // a low dam keeps the water inside its shore, the bed falls away inside
      const dam = pond.level + 0.25;
      const u = clamp((sd - 4) / 8, 0, 1);
      let h = sd > 0 ? Math.max(h0[k], dam + (h0[k] - dam) * u * u) : h0[k];
      const t = clamp((sd + 2.4) / 3, 0, 1);
      const bed = pond.level - 1 - Math.min(1.6, Math.max(0, -sd) * 0.15);
      h = Math.min(h, bed + (h - bed) * t * t);
      const d = Math.hypot(x - ISLAND[0], y - ISLAND[1]) / ISLAND[2];
      if (pip(POI.pond[0], POI.pond[1], pond.p) && d < 1.3) {
        h = Math.max(h, pond.level + 1.5 - 2.2 * d * d + (noise(x / 3, y / 3) - 0.5) * 0.6);
      }
      HEIGHTS[k] = h;
    });
  }
  const dug = HEIGHTS.slice();
  for (const r of RIVERS) {
    const half = r.w / 2;
    const big = r.w > 4;
    const deep = big ? 1.6 : 0.9;
    // the banks rise this many metres per metre from the bed
    const slope = big ? 0.6 : 0.4;
    const reach = half + (deep + 5) / slope;
    for (let s = 0; s + 3 < r.pts.length; s += 2) {
      const lv0 = r.level[s / 2];
      const lv1 = r.level[s / 2 + 1];
      const [ax, ay, bx, by] = [r.pts[s], r.pts[s + 1], r.pts[s + 2], r.pts[s + 3]];
      eachVertex(Math.min(ax, bx) - reach, Math.min(ay, by) - reach, Math.max(ax, bx) + reach, Math.max(ay, by) + reach, (x, y, k) => {
        const [d, t] = toSegment(x, y, r.pts, s);
        if (d >= reach) {
          return;
        }
        const bed = lv0 + (lv1 - lv0) * t - deep + Math.max(0, d - half) * slope;
        HEIGHTS[k] = Math.min(HEIGHTS[k], dug[k], bed);
        if (d < half + deep / slope) {
          beds.add(k);
        }
      });
    }
  }
  // Dikes: where the land beside a river lies lower than its water, the
  // water would stand on it as far as its mesh goes and end in a straight
  // edge. A low bank a little above the water keeps it in its bed; it fades
  // out past where the mesh ends (see water()).
  for (const r of RIVERS) {
    const half = r.w / 2;
    const big = r.w > 4;
    const slope = big ? 0.6 : 0.4;
    const shore = half + (big ? 1.6 : 0.9) / slope;
    const [full, far] = [half + 12, half + 20];
    // vertex -> [distance to the course, the water's level there]
    const near = new Map();
    for (let s = 0; s + 3 < r.pts.length; s += 2) {
      const [ax, ay, bx, by] = [r.pts[s], r.pts[s + 1], r.pts[s + 2], r.pts[s + 3]];
      eachVertex(Math.min(ax, bx) - far, Math.min(ay, by) - far, Math.max(ax, bx) + far, Math.max(ay, by) + far, (x, y, k) => {
        const [d, t] = toSegment(x, y, r.pts, s);
        if (d < far && !beds.has(k) && !(near.get(k)?.[0] <= d)) {
          near.set(k, [d, r.level[s / 2] + (r.level[s / 2 + 1] - r.level[s / 2]) * t]);
        }
      });
    }
    for (const [k, [d, level]] of near) {
      const dike = level + Math.min(0.3, Math.max(0, d - shore) * slope);
      HEIGHTS[k] += Math.max(0, dike - HEIGHTS[k]) * clamp((far - d) / (far - full), 0, 1);
    }
  }
}
carve();
// The ground's heights for the shaders: the terrain and the water's depth.
const HEIGHT_TEX = new THREE.DataTexture(HEIGHTS, NX + 1, NY + 1, THREE.RedFormat, THREE.FloatType);
HEIGHT_TEX.needsUpdate = true;
const GRID = {
  tHeight: {value: HEIGHT_TEX},
  grid: {value: new THREE.Vector3(X0, Y0, STEP)},
  gridSize: {value: new THREE.Vector2(NX, NY)},
};

// ------------------------------------------------------------------ ground

const TEX_W = 3072;
// Pixels of the ground picture per metre.
export const PX = TEX_W / (NX * STEP);
export const ground = document.createElement('canvas');
ground.width = TEX_W;
ground.height = Math.round(NY * STEP * PX);
/**
 * Where a point of the map lies in the ground picture.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
export const onGround = (x, y) => [(x - X0) * PX, (y - Y0) * PX];

/**
 * An outline as a canvas path.
 * @param {!Array<number>} p
 * @return {!Path2D}
 */
function outline(p) {
  const q = new Path2D();
  for (let i = 0; i < p.length; i += 2) {
    q[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  q.closePath();
  return q;
}

/**
 * Dabs of paint: many soft round spots of a few colours.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Array<number>} box x, y, w, h
 * @param {number} n
 * @param {number} r0 Smallest radius.
 * @param {number} r1 Largest radius.
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function dabs(g, r, box, n, r0, r1, colors, alpha) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.arc(box[0] + r() * box[2], box[1] + r() * box[3], r0 + r() * (r1 - r0), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * Paints one area of land use on the map picture.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Object} a
 * @param {number} index
 */
function paintArea(g, r, a, index) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < a.p.length; i += 2) {
    x0 = Math.min(x0, a.p[i]);
    x1 = Math.max(x1, a.p[i]);
    y0 = Math.min(y0, a.p[i + 1]);
    y1 = Math.max(y1, a.p[i + 1]);
  }
  const box = [x0, y0, x1 - x0, y1 - y0];
  const n = clamp((box[2] * box[3]) / 60, 30, 9000);
  const path = outline(a.p);
  g.save();
  g.clip(path);
  switch (a.k) {
    case 'water':
      g.fillStyle = '#2d6a8c';
      g.fill(path);
      break;
    case 'forest':
      g.fillStyle = '#3c6526';
      g.fill(path);
      dabs(g, r, box, n * 1.5, 1.5, 6, ['#2c4f1e', '#4a7a2c', '#35591f', '#5a6a2c', '#6a5a32'], 0.45);
      break;
    case 'meadow':
    case 'orchard':
    case 'scrub':
      g.fillStyle = '#6c9c38';
      g.fill(path);
      dabs(g, r, box, n, 2, 8, ['#5e8e30', '#7cab42', '#86a844', '#5a8a3a'], 0.35);
      break;
    case 'farm': {
      const crops = ['#c4a24c', '#a9ae46', '#8fa63e', '#a8784a', '#c9b45a'];
      const base = crops[index % crops.length];
      g.fillStyle = base;
      g.fill(path);
      g.translate(x0 + box[2] / 2, y0 + box[3] / 2);
      g.rotate(hash(index, 7) * Math.PI);
      const span = Math.hypot(box[2], box[3]);
      g.fillStyle = tone(base, 0.8).getStyle();
      for (let s = -span; s < span; s += 5) {
        g.fillRect(-span, s, span * 2, 2.2);
      }
      break;
    }
    case 'pitch':
      g.fillStyle = '#4f9e34';
      g.fill(path);
      break;
    case 'ind':
    case 'com':
    case 'dump':
    case 'yard':
    case 'park':
      g.fillStyle = '#8d7a58';
      g.fill(path);
      break;
    default:
      g.fillStyle = '#6a963a';
      g.fill(path);
  }
  g.restore();
}

const SMALL_WAYS = ['track', 'path', 'footway', 'steps', 'cycleway'];
const WATERWAYS = ['river', 'stream', 'drain', 'ditch'];

/**
 * Paints the map picture for the minimap: grass, land use, trodden earth
 * round the houses, dirt roads, rivers and the red rock of the mountains.
 */
function paintGround() {
  const g = ground.getContext('2d');
  g.setTransform(PX, 0, 0, PX, -X0 * PX, -Y0 * PX);
  const r = rng(7);
  const all = [X0, Y0, NX * STEP, NY * STEP];
  g.fillStyle = '#5b8a33';
  g.fillRect(...all);
  dabs(g, r, all, 12000, 3, 14, ['#4f7d2a', '#6a9a3a', '#5d8a30', '#7a9a40', '#4a7032'], 0.22);
  MAP.areas.forEach((a, i) => paintArea(g, r, a, i));
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(92,72,46,0.6)';
  g.fillStyle = 'rgba(92,72,46,0.7)';
  for (const b of MAP.buildings) {
    const p = outline(b.p);
    g.stroke(p);
    g.fill(p);
  }
  g.lineCap = 'round';
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t)) {
      stroke(g, road.p, '#24597a', road.w + 1.5);
      stroke(g, road.p, '#3a82ac', road.w * 0.6);
    } else if (road.t === 'rail') {
      stroke(g, road.p, '#5d5650', 4);
    } else if (SMALL_WAYS.includes(road.t)) {
      stroke(g, road.p, '#735434', road.w * 0.9);
    } else if (paved(road, road.p[0], road.p[1], []) > 0.5) {
      // cobbles
      stroke(g, road.p, '#6a5e4c', road.w + 2);
      stroke(g, road.p, '#a89c86', road.w);
    } else {
      stroke(g, road.p, '#6a4e30', road.w + 2);
      stroke(g, road.p, '#a8865a', road.w);
    }
  }
  g.fillStyle = '#b4aa96';
  g.fill(outline(SQUARE));
  g.save();
  const rim = new Path2D();
  rim.rect(...all);
  rim.rect(0, 0, W, H);
  g.clip(rim, 'evenodd');
  g.fillStyle = '#a4683f';
  g.fillRect(...all);
  dabs(g, r, all, 5000, 4, 22, ['#8e5534', '#b9784a', '#7a4a30', '#c48a58', '#94603a'], 0.4);
  g.restore();
}

/**
 * Strokes an open line.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} p
 * @param {string} color
 * @param {number} width
 */
function stroke(g, p, color, width) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) {
    g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

// ---------------------------------------------------------------- splatting

// The splat maps cover the map, about 1.2 m to the pixel.
const SW = 2048;
const SH = Math.round((SW * H) / W);

/**
 * Loads a picture.
 * @param {string} src
 * @return {!Promise<!HTMLImageElement>}
 */
function picture(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

// What grows on the fields, five kinds read off an aerial photo, 2 m to the
// pixel; and the paved or bare yards of the village, 1 m to the pixel.
const FIELDS = await Promise.all(MAP.fields.map(picture));
const YARDS = await picture(MAP.yards);

/**
 * A mask: white where a see-through picture is opaque.
 * @param {!HTMLImageElement} img
 * @param {string=} color
 * @return {!HTMLCanvasElement}
 */
function solid(img, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Draws one layer of the splat map in white on black and reads it back.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(!CanvasRenderingContext2D)} draw Draws in map metres.
 * @return {!Uint8Array} One byte per pixel.
 */
function layer(g, draw) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = '#000';
  g.fillRect(0, 0, SW, SH);
  g.setTransform(SW / W, 0, 0, SH / H, 0, 0);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  const d = g.getImageData(0, 0, SW, SH).data;
  const out = new Uint8Array(SW * SH);
  for (let i = 0; i < out.length; i++) {
    out[i] = d[i * 4];
  }
  return out;
}

/**
 * Blurs a layer with a box of 2r + 1 pixels, across and down. (Canvas
 * filters crash the GPU of the headless test browser.)
 * @param {!Uint8Array} px
 * @param {number} r
 * @return {!Uint8Array}
 */
function soften(px, r) {
  const size = 2 * r + 1;
  const horizontal = new Float32Array(px.length);
  for (let y = 0; y < SH; y++) {
    const row = y * SW;
    let sum = 0;
    for (let x = -r; x <= r; x++) {
      sum += px[row + clamp(x, 0, SW - 1)];
    }
    for (let x = 0; x < SW; x++) {
      horizontal[row + x] = sum / size;
      sum += px[row + Math.min(SW - 1, x + r + 1)] - px[row + Math.max(0, x - r)];
    }
  }
  // Keep the sum for each column so the vertical pass can read whole rows.
  const sums = new Float64Array(SW);
  for (let y = -r; y <= r; y++) {
    const row = clamp(y, 0, SH - 1) * SW;
    for (let x = 0; x < SW; x++) {
      sums[x] += horizontal[row + x];
    }
  }
  for (let y = 0; y < SH; y++) {
    const row = y * SW;
    const add = Math.min(SH - 1, y + r + 1) * SW;
    const remove = Math.max(0, y - r) * SW;
    for (let x = 0; x < SW; x++) {
      px[row + x] = sums[x] / size;
      sums[x] += horizontal[add + x] - horizontal[remove + x];
    }
  }
  return px;
}

/**
 * Strokes every road of some types.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(!Object): boolean} which
 * @param {function(!Object): number} width
 */
function roads(g, which, width) {
  for (const road of MAP.roads.filter(which)) {
    stroke(g, road.p, g.strokeStyle, width(road));
  }
}

// The middle of the village, between the church and the Rathaus.
const CENTRE = [1480, 992];
// The town square in front of the church and the Rathaus, as paved in the
// aerial photo: the church's forecourt, the junction, the yard north of the
// Rathaus and the wide pavement east along the Hauptstraße.
const SQUARE = [
  1410, 996, 1452, 994, 1478, 994, 1487, 985, 1488, 967, 1521, 966, 1522, 987, 1580, 985,
  1580, 997, 1530, 999, 1505, 1002, 1490, 1005, 1470, 1009, 1410, 1009,
];
// How far out from the centre lanes are still cobbled, in metres: fully
// up to the first, earth beyond the second.
const COBBLED = [200, 320];

/**
 * Turns the ways so that ways meeting end to end run the same way, so the
 * side of the road does not flip where one way ends and the next begins.
 * @param {!Array<!Object>} ways
 * @return {!Array<!Array<number>>} The point lists, some reversed.
 */
function orient(ways) {
  const key = (p, i) => `${Math.round(p[i])},${Math.round(p[i + 1])}`;
  const ends = new Map();
  ways.forEach((w, n) => {
    for (const k of [key(w.p, 0), key(w.p, w.p.length - 2)]) {
      ends.set(k, [...(ends.get(k) || []), n]);
    }
  });
  const pts = ways.map(() => null);
  const reverse = p => p.flatMap((_, i) => (i % 2 ? [] : [p[p.length - 2 - i], p[p.length - 1 - i]]));
  ways.forEach((w, first) => {
    if (pts[first]) {
      return;
    }
    pts[first] = w.p;
    const todo = [first];
    while (todo.length) {
      const p = pts[todo.pop()];
      // a way leaving where this one ends should start there; one arriving
      // where this one starts should end there
      for (const [at, startHere] of [[key(p, p.length - 2), true], [key(p, 0), false]]) {
        for (const n of ends.get(at) || []) {
          if (pts[n]) {
            continue;
          }
          const q = ways[n].p;
          pts[n] = (key(q, 0) === at) === startHere ? q : reverse(q);
          todo.push(n);
        }
      }
    }
  });
  return pts;
}

/**
 * Where the ways cross the rivers and streams: the bridges.
 * @return {!Array<!Array<number>>}
 */
function crossings() {
  const out = [];
  const rivers = MAP.roads.filter(r => r.t === 'river' || r.t === 'stream');
  for (const r of MAP.roads.filter(r => !WATERWAYS.includes(r.t) && r.t !== 'rail')) {
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, ay, bx, by] = r.p.slice(i, i + 4);
      for (const w of rivers) {
        for (let j = 0; j + 3 < w.p.length; j += 2) {
          const [cx, cy, dx, dy] = w.p.slice(j, j + 4);
          const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
          if (!den) {
            continue;
          }
          const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
          const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
            out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
          }
        }
      }
    }
  }
  return out;
}

/**
 * How cobbled a way is at a point, 0 to 1: the main roads everywhere, lanes
 * and footpaths in the middle of the village, every way near a bridge.
 * @param {!Object} road
 * @param {number} x
 * @param {number} y
 * @param {!Array<!Array<number>>} bridges
 * @return {number}
 */
function paved(road, x, y, bridges) {
  const d = Math.hypot(x - CENTRE[0], y - CENTRE[1]);
  const town = clamp((COBBLED[1] - d) / (COBBLED[1] - COBBLED[0]), 0, 1);
  const bridge = Math.max(0, ...bridges.map(b => 1 - Math.hypot(x - b[0], y - b[1]) / 22));
  let pave = 0;
  if (road.t === 'secondary' || road.t === 'tertiary') {
    // kerbstones only in the village
    pave = 0.8 + 0.2 * town;
  } else if (road.t === 'track') {
    pave = 0;
  } else if (SMALL_WAYS.includes(road.t)) {
    pave = clamp((COBBLED[0] - 40 - d) / 60, 0, 0.9);
  } else if (road.t === 'service') {
    pave = town * 0.8;
  } else {
    pave = town;
  }
  return Math.max(pave, clamp(bridge * 1.5, 0, 0.85));
}

/**
 * The splat map's knowledge of the ways, pixel by pixel from the nearest
 * way: which side of its middle and how far (128 in the middle, 1 and 255 at
 * the edges and beyond), and what it is made of (0 a farm track, 128 bare
 * earth, 255 cobbles). Across a way the side runs straight, so the texture
 * filter keeps ruts and kerbs sharp on narrow ways.
 * @return {!Object} {across, kind}
 */
function wayField() {
  const across = new Uint8Array(SW * SH).fill(128);
  const kind = new Uint8Array(SW * SH).fill(128);
  const best = new Float32Array(SW * SH).fill(Infinity);
  const ways = MAP.roads.filter(r => !WATERWAYS.includes(r.t) && r.t !== 'rail');
  const bridges = crossings();
  const mx = W / SW;
  const my = H / SH;
  orient(ways).forEach((p, n) => {
    const road = ways[n];
    const half = (SMALL_WAYS.includes(road.t) ? road.w * 0.9 + 0.4 : road.w + 1.2) / 2;
    const reach = half + 4;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const i0 = Math.max(0, Math.floor((Math.min(p[i], p[i + 2]) - reach) / mx));
      const i1 = Math.min(SW - 1, Math.ceil((Math.max(p[i], p[i + 2]) + reach) / mx));
      const j0 = Math.max(0, Math.floor((Math.min(p[i + 1], p[i + 3]) - reach) / my));
      const j1 = Math.min(SH - 1, Math.ceil((Math.max(p[i + 1], p[i + 3]) + reach) / my));
      for (let j = j0; j <= j1; j++) {
        for (let ii = i0; ii <= i1; ii++) {
          const x = (ii + 0.5) * mx;
          const y = (j + 0.5) * my;
          const k = j * SW + ii;
          const [d] = toSegment(x, y, p, i);
          if (d > reach || d >= best[k]) {
            continue;
          }
          best[k] = d;
          const cross = (p[i + 2] - p[i]) * (y - p[i + 1]) - (p[i + 3] - p[i + 1]) * (x - p[i]);
          across[k] = 128 + Math.round(127 * Math.min(1, d / half) * (cross < 0 ? -1 : 1));
          const pave = paved(road, x, y, bridges);
          kind[k] = road.t === 'track' && pave < 0.05 ? 0 : 128 + Math.round(127 * pave);
        }
      }
    }
  });
  return {across, kind};
}

/**
 * Paints the splat maps from the land use: how much dirt, crops, forest
 * floor, yard and river bank lies where, which way the furrows run, and the
 * colour of the grass and the crops.
 * @return {!Array<!THREE.Texture>} [splat A, splat B, tint]
 */
function splatMaps() {
  const c = document.createElement('canvas');
  c.width = SW;
  c.height = SH;
  const g = c.getContext('2d', {willReadFrequently: true});
  const isWay = r => !WATERWAYS.includes(r.t);
  const dirt = soften(layer(g, g => {
    roads(g, r => isWay(r) && r.t !== 'rail', r => (SMALL_WAYS.includes(r.t) ? r.w * 0.9 + 0.4 : r.w + 1.2));
    roads(g, r => r.t === 'rail', () => 3.5);
    g.fill(outline(SQUARE));
  }), 1);
  const way = wayField();
  const yard = soften(layer(g, g => {
    g.drawImage(solid(YARDS), 0, 0, YARDS.width, YARDS.height);
    g.lineWidth = 5;
    for (const b of MAP.buildings) {
      const p = outline(b.p);
      g.stroke(p);
      g.fill(p);
    }
    for (const a of MAP.areas.filter(a => ['dump', 'yard'].includes(a.k))) {
      g.fill(outline(a.p));
    }
  }), 2);
  const crop = layer(g, g => {
    for (const img of FIELDS) {
      g.drawImage(solid(img), 0, 0, img.width * 2, img.height * 2);
    }
  });
  const kind = layer(g, g => {
    FIELDS.forEach((img, k) => g.drawImage(solid(img, `rgb(${(k + 1) * 40},0,0)`), 0, 0, img.width * 2, img.height * 2));
  });
  const farm = layer(g, g => {
    MAP.areas.forEach((a, i) => {
      g.fillStyle = `rgb(${i + 1},0,0)`;
      g.fill(outline(a.p));
    });
  });
  const forest = layer(g, g => {
    for (const a of MAP.areas.filter(a => a.k === 'forest')) {
      g.fill(outline(a.p));
    }
  });
  const bank = soften(layer(g, g => {
    roads(g, r => r.t === 'river' || r.t === 'stream', r => (r.w > 4 ? r.w + 11 : r.w + 7));
    roads(g, r => r.t === 'ditch' || r.t === 'drain', r => r.w + 1.6);
    g.lineWidth = 7;
    for (const a of WATER) {
      g.stroke(outline(a.p));
      g.fill(outline(a.p));
    }
  }), 2);
  // a field is one crop on one parcel; a strip of grass runs between fields
  const field = i => farm[i] * 8 + Math.round(kind[i] / 40);
  const edge = i => {
    const c = field(i);
    return c !== field(Math.max(0, i - 1)) || c !== field(Math.min(SW * SH - 1, i + 1)) ||
      c !== field(Math.max(0, i - SW)) || c !== field(Math.min(SW * SH - 1, i + SW));
  };
  const a = new Uint8Array(SW * SH * 4);
  const b = new Uint8Array(SW * SH * 4);
  for (let i = 0; i < SW * SH; i++) {
    const k = bank[i] / 255;
    const d = (dirt[i] / 255) * (1 - k);
    const y = (yard[i] / 255) * (1 - k) * (1 - d);
    const f = crop[i] && !edge(i) ? (crop[i] / 255) * (1 - k) * (1 - d) * (1 - y) : 0;
    const w = (forest[i] / 255) * (1 - k) * (1 - d) * (1 - y) * (1 - f);
    a[i * 4] = d * 255;
    a[i * 4 + 1] = f * 255;
    a[i * 4 + 2] = w * 255;
    a[i * 4 + 3] = y * 255;
    b[i * 4] = bank[i];
    b[i * 4 + 2] = way.across[i];
    b[i * 4 + 3] = way.kind[i];
    // furrows run one way per field
    b[i * 4 + 1] = hash(farm[i], Math.round(kind[i] / 40)) * 255;
  }
  // the town square, soft at its edges, in the tint's alpha
  const square = soften(layer(g, g => g.fill(outline(SQUARE))), 1);
  const tint = tintMap(g, square);
  SOIL = {a, b};
  return [data(a), data(b), tint];
}

// The splat maps' bytes, kept to tell what the ground is made of.
let SOIL = null;

/**
 * What the ground is made of at a point, as painted: 'stone' on cobbled
 * ways, the town square and the paved yards in the middle of the village,
 * else 'earth'.
 * @param {number} x
 * @param {number} y
 * @return {string}
 */
export function soil(x, y) {
  if (!SOIL) {
    return 'earth';
  }
  if (pip(x, y, SQUARE)) {
    return 'stone';
  }
  const i = 4 * (clamp(Math.floor((y / H) * SH), 0, SH - 1) * SW + clamp(Math.floor((x / W) * SW), 0, SW - 1));
  // on a way (dirt) that is mostly cobbled (its kind past half paved)
  const way = SOIL.a[i] > 100 && SOIL.b[i + 3] > 192;
  const yard = SOIL.a[i + 3] > 128 && Math.hypot(x - CENTRE[0], y - CENTRE[1]) < COBBLED[0];
  return way || yard ? 'stone' : 'earth';
}

/**
 * The colour of the grass and the crops: greens of the meadows, golden
 * stubble and the five kinds of field.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Uint8Array} square Goes into the alpha.
 * @return {!THREE.Texture}
 */
function tintMap(g, square) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, SW, SH);
  g.setTransform(SW / W, 0, 0, SH / H, 0, 0);
  const lush = {meadow: '126,136,112', orchard: '120,134,108', pitch: '112,140,104', park: '120,136,112', cem: '118,130,110'};
  for (const a of MAP.areas) {
    if (lush[a.k]) {
      g.fillStyle = `rgb(${lush[a.k]})`;
      g.fill(outline(a.p));
    }
  }
  // stubble, olive, fresh, middle and dark green
  const kinds = ['#cf9a3e', '#7a6c1c', '#4e7a1c', '#3c621a', '#2a4818'];
  FIELDS.forEach((img, k) => g.drawImage(solid(img, kinds[k]), 0, 0, img.width * 2, img.height * 2));
  const px = new Uint8Array(g.getImageData(0, 0, SW, SH).data.buffer);
  for (let i = 0; i < square.length; i++) {
    px[i * 4 + 3] = square[i];
  }
  return data(px);
}

/**
 * A texture of splat data covering the map.
 * @param {!Uint8Array} px
 * @return {!THREE.DataTexture}
 */
function data(px) {
  const t = new THREE.DataTexture(px, SW, SH);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ------------------------------------------------------------------ terrain

/**
 * How far each ground vertex lies below or above the land around it, in
 * metres: hollows and gullies get painted darker, ridges lighter.
 * @return {!Float32Array}
 */
function hollows() {
  const w = NX + 1;
  const h = NY + 1;
  const r = Math.round(20 / STEP);
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let sum = 0;
      for (let o = -r; o <= r; o++) {
        sum += HEIGHTS[j * w + clamp(i + o, 0, w - 1)];
      }
      tmp[j * w + i] = sum / (2 * r + 1);
    }
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let sum = 0;
      for (let o = -r; o <= r; o++) {
        sum += tmp[clamp(j + o, 0, h - 1) * w + i];
      }
      out[j * w + i] = HEIGHTS[j * w + i] - sum / (2 * r + 1);
    }
  }
  return out;
}

/**
 * The normal and the hollow of every grid point as a mipmapped picture, so
 * the light stays as soft as the finest grid on coarse levels of detail.
 * @return {!THREE.DataTexture}
 */
function shading() {
  const hollow = hollows();
  const px = new Uint8Array(HEIGHTS.length * 4);
  const at = (i, j) => HEIGHTS[clamp(j, 0, NY) * (NX + 1) + clamp(i, 0, NX)];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * STEP);
      const dy = (at(i, j + 1) - at(i, j - 1)) / (2 * STEP);
      const len = Math.hypot(dx, 1, dy);
      px[k * 4] = (-dx / len) * 127.5 + 127.5;
      px[k * 4 + 1] = (1 / len) * 127.5 + 127.5;
      px[k * 4 + 2] = (-dy / len) * 127.5 + 127.5;
      px[k * 4 + 3] = clamp(hollow[k] * 0.35, -1, 1) * 127.5 + 127.5;
    }
  }
  const t = new THREE.DataTexture(px, NX + 1, NY + 1);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// The terrain quadtree: a node is PATCH x PATCH cells of its level; level L
// spaces its vertices 2^L grid cells apart. Level L is drawn out to LOD0 * 2^L
// metres from the camera and morphs into level L + 1 from MORPH of that on.
const PATCH = 16;
const LEVELS = 8;
const LOD0 = 200;
const MORPH = 0.67;
const NODES = 4096;
// The highest and lowest ground of every node, per level: [min, max] pairs.
const SPAN = [];
const TERRAIN = {mesh: null, node: null, frustum: new THREE.Frustum(), box: new THREE.Box3(), m: new THREE.Matrix4()};

/** Fills SPAN from HEIGHTS, the finest level first. */
function spans() {
  let n = 2 ** (LEVELS - 1);
  let fine = new Float32Array(n * n * 2);
  for (let iy = 0; iy < n; iy++) {
    for (let ix = 0; ix < n; ix++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = iy * PATCH; j <= Math.min(NY, (iy + 1) * PATCH); j++) {
        for (let i = ix * PATCH; i <= Math.min(NX, (ix + 1) * PATCH); i++) {
          const h = HEIGHTS[j * (NX + 1) + i];
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
      fine.set([lo, hi], (iy * n + ix) * 2);
    }
  }
  SPAN.push(fine);
  for (; n > 1; n /= 2) {
    const coarse = new Float32Array((n / 2) ** 2 * 2);
    for (let iy = 0; iy < n / 2; iy++) {
      for (let ix = 0; ix < n / 2; ix++) {
        const kids = [0, 1, n, n + 1].map(o => (2 * iy * n + 2 * ix + o) * 2);
        coarse[(iy * (n / 2) + ix) * 2] = Math.min(...kids.map(k => fine[k]));
        coarse[(iy * (n / 2) + ix) * 2 + 1] = Math.max(...kids.map(k => fine[k + 1]));
      }
    }
    SPAN.push(coarse);
    fine = coarse;
  }
}

/**
 * Picks the nodes to draw for a camera (CDLOD): a node splits while the next
 * finer level's range reaches it; nodes outside the view are skipped.
 * @param {number} level
 * @param {number} ix Node column at that level.
 * @param {number} iy Node row at that level.
 * @param {!THREE.Vector3} eye
 * @param {!Array<number>} out Flat list of grid x, grid y, scale, level.
 */
function pick(level, ix, iy, eye, out) {
  const cells = PATCH << level;
  const gx = ix * cells;
  const gy = iy * cells;
  if (gx >= NX || gy >= NY || out.length >= NODES * 4) {
    return;
  }
  const x0 = X0 + gx * STEP;
  const y0 = Y0 + gy * STEP;
  const x1 = Math.min(X0 + NX * STEP, x0 + cells * STEP);
  const y1 = Math.min(Y0 + NY * STEP, y0 + cells * STEP);
  const n = 2 ** (LEVELS - 1 - level);
  const span = SPAN[level];
  const {box, frustum} = TERRAIN;
  box.min.set(x0, span[(iy * n + ix) * 2], y0);
  box.max.set(x1, span[(iy * n + ix) * 2 + 1], y1);
  if (!frustum.intersectsBox(box)) {
    return;
  }
  const d = Math.hypot(eye.x - clamp(eye.x, x0, x1), eye.z - clamp(eye.z, y0, y1));
  if (level > 0 && d < LOD0 * 2 ** (level - 1)) {
    for (let k = 0; k < 4; k++) {
      pick(level - 1, ix * 2 + (k & 1), iy * 2 + (k >> 1), eye, out);
    }
    return;
  }
  out.push(gx, gy, 1 << level, level);
}

/**
 * Chooses the terrain nodes for the camera.
 * @param {!THREE.Camera} camera
 */
function lod(camera) {
  const {mesh, node, frustum, m} = TERRAIN;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const out = [];
  pick(LEVELS - 1, 0, 0, camera.position, out);
  node.array.set(out);
  node.clearUpdateRanges();
  node.addUpdateRange(0, out.length);
  node.needsUpdate = true;
  mesh.geometry.instanceCount = out.length / 4;
}

/**
 * The hills: one small patch of grid drawn for every node of the quadtree,
 * lifted by the heights in the vertex shader and splatted with painted tiles.
 * @return {!THREE.Mesh}
 */
function terrain() {
  spans();
  const pos = [];
  for (let j = 0; j <= PATCH; j++) {
    for (let i = 0; i <= PATCH; i++) {
      pos.push(i, 0, j);
    }
  }
  const index = [];
  for (let j = 0; j < PATCH; j++) {
    for (let i = 0; i < PATCH; i++) {
      const k = j * (PATCH + 1) + i;
      // the same diagonal as groundAt
      index.push(k, k + PATCH + 1, k + 1, k + 1, k + PATCH + 1, k + PATCH + 2);
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  TERRAIN.node = new THREE.InstancedBufferAttribute(new Float32Array(NODES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('node', TERRAIN.node);
  geo.instanceCount = 0;
  const [splatA, splatB, tint] = splatMaps();
  const uniforms = {
    ...GRID,
    tShade: {value: shading()},
    lodRange: {value: new THREE.Vector2(LOD0, MORPH)},
    tGrass: {value: paint.grass()},
    tDirt: {value: paint.dirt()},
    tRockTop: {value: paint.rockTop()},
    tRockSide: {value: paint.rockSide()},
    tCrop: {value: paint.crops()},
    tForest: {value: paint.forest()},
    tRed: {value: paint.redEarth()},
    tCobble: {value: paint.cobbles()},
    tNoise: {value: NOISE},
    centre: {value: new THREE.Vector2(...CENTRE)},
    tSplatA: {value: splatA},
    tSplatB: {value: splatB},
    tTint: {value: tint},
    tLamps: {value: LAMP_TEX},
    lamplight: HOUR.lamps,
    mapSize: {value: new THREE.Vector2(W, H)},
  };
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${TERRAIN_PARS}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', TERRAIN_VERTEX)
      .replace('#include <begin_vertex>', 'vec3 transformed = terrainPoint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GROUND_PARS}\nvoid main() {`)
      .replace('#include <map_fragment>', `vec3 terrainNormal;\n${GROUND_MAIN}`)
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize(mat3(viewMatrix) * terrainNormal);'
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  // the nodes are culled one by one in lod()
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  TERRAIN.mesh = mesh;
  return mesh;
}

// -------------------------------------------------------------------- water

// Where the sun stands, or by night the moon; main.js moves it by the clock.
export const SUN = new THREE.Vector3(-0.62, 0.55, 0.56).normalize();
// What the sky and the water share of the hour: the colour of the sun's
// disc, of the sky's top and of the glow at the horizon, how bright the
// stars are, how bright everything is that the lamps of the scene do not
// light (clouds, water, smoke), and how much the lanterns are lit.
export const HOUR = {
  disc: new THREE.Color('#fff0c8'),
  top: new THREE.Color('#2a63b8'),
  glow: new THREE.Color('#f0cf96'),
  stars: {value: 0},
  shade: new THREE.Color(1, 1, 1),
  lamps: {value: 0},
};

// The pools of light under lanterns and fires, painted on a picture of the
// whole map; the ground's shader adds it by night.
// ponytail: lights the ground only, not walls or people; real lights for
// the nearest lanterns if that is missed.
const LAMP_PX = 0.5;
const LAMPS = document.createElement('canvas');
LAMPS.width = Math.ceil(MAP.w * LAMP_PX);
LAMPS.height = Math.ceil(MAP.h * LAMP_PX);
const LAMP_G = LAMPS.getContext('2d');
LAMP_G.fillRect(0, 0, LAMPS.width, LAMPS.height);
LAMP_G.globalCompositeOperation = 'lighter';
// read as it is painted, not as sRGB: the light fades evenly to its rim
const LAMP_TEX = new THREE.CanvasTexture(LAMPS);
// north stays north: the shader reads it by map coordinates, like the splat maps
LAMP_TEX.flipY = false;
LAMP_TEX.generateMipmaps = false;
LAMP_TEX.minFilter = THREE.LinearFilter;

/**
 * Lets a lantern or a fire shine on the ground around it by night.
 * @param {number} x
 * @param {number} y
 * @param {string} colour Of its light.
 * @param {number=} r How far it shines, in metres.
 */
export function lampAt(x, y, colour, r = 10) {
  const glow = LAMP_G.createRadialGradient(x * LAMP_PX, y * LAMP_PX, 0, x * LAMP_PX, y * LAMP_PX, r * LAMP_PX);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, '#000');
  LAMP_G.fillStyle = glow;
  LAMP_G.fillRect((x - r) * LAMP_PX, (y - r) * LAMP_PX, 2 * r * LAMP_PX, 2 * r * LAMP_PX);
  LAMP_TEX.needsUpdate = true;
}
const NOISE = paint.noiseTexture();
const WATER_MAT = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: {value: 0},
      ripples: {value: null},
      sunDir: {value: null},
      sunColor: {value: null},
      skyColor: {value: null},
      deep: {value: new THREE.Color('#163f5e')},
      shallow: {value: new THREE.Color('#2f7482')},
    },
  ]),

  vertexShader: WATER_VERTEX,
  fragmentShader: WATER_FRAGMENT,
  transparent: true,
  fog: true,
});
WATER_MAT.uniforms.ripples.value = paint.rippleTexture();
WATER_MAT.uniforms.sunDir.value = SUN;
WATER_MAT.uniforms.sunColor.value = HOUR.disc;
WATER_MAT.uniforms.shade = {value: HOUR.shade};
Object.assign(WATER_MAT.uniforms, GRID);

// The water grid: one vertex every WS metres. The depth is measured per pixel,
// so the grid only carries the level and the flow.
const WS = 6;

/**
 * The water of the ponds and rivers as one mesh: a coarse grid with the
 * water's level and flow. The shader measures the depth on the ground.
 * @return {!THREE.Mesh}
 */
function water() {
  // key -> [level, flow x, flow y, distance to the water's middle]
  const wet = new Map();
  const key = (i, j) => (j + 1000) * 4096 + i + 1000;
  const mark = (x, y, v) => {
    const k = key(Math.round(x / WS), Math.round(y / WS));
    const old = wet.get(k);
    if (!old || v[3] < old[3]) {
      wet.set(k, v);
    }
  };
  for (const r of RIVERS) {
    const reach = r.w / 2 + (r.w > 4 ? 6 : 5) + WS * 0.75;
    const speed = r.w > 4 ? 0.9 : 0.6;
    for (let s = 0; s + 3 < r.pts.length; s += 2) {
      const [ax, ay, bx, by] = [r.pts[s], r.pts[s + 1], r.pts[s + 2], r.pts[s + 3]];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const fx = ((bx - ax) / len) * r.flow * speed;
      const fy = ((by - ay) / len) * r.flow * speed;
      for (let y = Math.floor((Math.min(ay, by) - reach) / WS); y <= Math.ceil((Math.max(ay, by) + reach) / WS); y++) {
        for (let x = Math.floor((Math.min(ax, bx) - reach) / WS); x <= Math.ceil((Math.max(ax, bx) + reach) / WS); x++) {
          const [d, t] = toSegment(x * WS, y * WS, r.pts, s);
          if (d < reach) {
            mark(x * WS, y * WS, [r.level[s / 2] + (r.level[s / 2 + 1] - r.level[s / 2]) * t, fx, fy, d]);
          }
        }
      }
    }
  }
  for (const pond of PONDS) {
    const xs = pond.p.filter((_, i) => i % 2 === 0);
    const ys = pond.p.filter((_, i) => i % 2 === 1);
    const m = 6 + WS;
    for (let y = Math.floor((Math.min(...ys) - m) / WS); y <= Math.ceil((Math.max(...ys) + m) / WS); y++) {
      for (let x = Math.floor((Math.min(...xs) - m) / WS); x <= Math.ceil((Math.max(...xs) + m) / WS); x++) {
        if (signedDistance(x * WS, y * WS, pond.p) < 5 + WS * 0.75) {
          mark(x * WS, y * WS, [pond.level, 0, 0, -1]);
        }
      }
    }
  }
  const pos = [];
  const flow = [];
  const dry = [];
  const at = new Map();
  const vertex = k => {
    if (!at.has(k)) {
      const v = wet.get(k);
      const x = ((k % 4096) - 1000) * WS;
      const y = (Math.floor(k / 4096) - 1000) * WS;
      at.set(k, pos.length / 3);
      pos.push(x, v[0], y);
      dry.push(groundAt(x, y) - v[0]);
      flow.push(v[1], v[2]);
    }
    return at.get(k);
  };
  const index = [];
  for (const k of wet.keys()) {
    const quad = [k, k + 1, k + 4096, k + 4097];
    if (!quad.every(q => wet.has(q))) {
      continue;
    }
    const v = quad.map(vertex);
    // the banks rise fast: a cell well above the water on every corner is dry
    if (v.every(i => dry[i] > 1.5)) {
      continue;
    }
    index.push(v[0], v[2], v[1], v[1], v[2], v[3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, WATER_MAT);
  mesh.renderOrder = 1;
  return mesh;
}

// ---------------------------------------------------------------------- sky

const SKY_UNIFORMS = {
  top: {value: HOUR.top},
  horizon: {value: null},
  glow: {value: HOUR.glow},
  sunDir: {value: SUN},
  sunColor: {value: HOUR.disc},
  stars: HOUR.stars,
  shade: {value: HOUR.shade},
  time: {value: 0},
  tNoise: {value: NOISE},
  tClouds: {value: paint.clouds()},
};

/**
 * A painted dome of sky: deep blue above, a warm haze at the horizon, the
 * glow of the sun and drifting clouds. The shader paints by direction, so a
 * box around the camera, inside the far plane, does as well as a sphere.
 * @param {!THREE.Color} haze The colour of the fog, for the horizon.
 * @return {!THREE.Mesh}
 */
export function sky(haze) {
  SKY_UNIFORMS.horizon.value = WATER_MAT.uniforms.skyColor.value = haze;
  const dome = new THREE.Mesh(
    new THREE.BoxGeometry(2000, 2000, 2000),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: SKY_UNIFORMS,
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    })
  );
  // counted with the land by tools/count.js
  dome.userData.part = 'world';
  return dome;
}

/**
 * Picks the terrain's level of detail for the camera and moves the water
 * and the clouds on.
 * @param {number} dt Seconds since the last frame.
 */
export function update(dt) {
  if (TERRAIN.mesh && window.wow) {
    lod(window.wow.camera);
  }
  WATER_MAT.uniforms.time.value += dt;
  SKY_UNIFORMS.time.value += dt;
}

/**
 * A tall war banner on a pole, to mark where somebody gives out work.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#4a2f1c', flatShading: true});
  const cloth = new THREE.MeshLambertMaterial({color: '#9c1f1a', flatShading: true, side: THREE.DoubleSide});
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), wood);
  pole.position.y = 3;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), wood);
  bar.position.y = 5.6;
  const flag = new THREE.Mesh(lumpy(new THREE.PlaneGeometry(1.4, 2.4, 2, 4), 0.06, 4), cloth);
  flag.position.y = 4.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), new THREE.MeshLambertMaterial({color: '#d8ccb0'}));
  tip.position.y = 6.3;
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 4), tip.material);
    horn.position.set(s * 0.85, 5.75, 0);
    horn.rotation.z = -s * 0.5;
    group.add(horn);
  }
  group.add(pole, bar, flag, tip);
  group.traverse(o => (o.castShadow = true));
  group.position.set(x, groundAt(x, y) - 0.2, y);
  return group;
}

/**
 * Builds the whole land into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  paintGround();
  const group = new THREE.Group();
  group.add(terrain(), water());
  scene.add(group);
}
