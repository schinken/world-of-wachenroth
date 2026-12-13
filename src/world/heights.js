// Generate the height grid in order. Level walk-in buildings before sampling
// water levels, then carve the beds into the same grid used by groundAt().
import {MAP} from '../../map.js';
import {clamp, hash} from '../world-math.js';
import {H, W, POI, WATER, buildingAt, pip, signedDistance, toSegment} from './geometry.js';

// The hills look this many times as steep as they are.
const STEEP = 2;
// One ground vertex every STEP metres; PAD metres of mountains ring the map.
export const STEP = 2.5;
const PAD = 520;
export const X0 = -PAD;
export const Y0 = -PAD;
export const NX = Math.ceil((W + 2 * PAD) / STEP);
export const NY = Math.ceil((H + 2 * PAD) / STEP);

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
export const HEIGHTS = new Float32Array((NX + 1) * (NY + 1));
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
  return fu + fv < 1 ? h00 + (h10 - h00) * fu + (h01 - h00) * fv : h11 + (h01 - h11) * (1 - fu) + (h10 - h11) * (1 - fv);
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

// The houses one can walk into, by their place's name.
const WALK_IN = ['townhall', 'butcher', 'bakery', 'inn', 'hq', 'church', 'adler', 'shop', 'murk', 'carwash'];

/**
 * Levels the ground under the houses one can walk into, so their floors are
 * level: flat to 3 m around the walls, back to the lie of the land over 8 m.
 */
function levelFloors() {
  const flats = WALK_IN.map(name => POI[name] && buildingAt(...POI[name]))
    .filter(Boolean)
    .map(b => {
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
