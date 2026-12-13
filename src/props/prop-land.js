import {MAP} from '../../map.js';
import {blocked, clamp, fileTrunk, pip} from '../world.js';

/**
 * The turn that points a prop's local +z (its front) along a map direction.
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
export const facing = (dx, dy) => Math.atan2(dx, dy);

/**
 * The turn that points a prop's local +x along a map direction.
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
export const along = (dx, dy) => Math.atan2(-dy, dx);

// ------------------------------------------------------------- the land

export const WATERWAYS = ['river', 'stream'];
export const WAYS = MAP.roads.filter(r => !['river', 'stream', 'drain', 'ditch', 'rail'].includes(r.t));
export const MAIN_WAYS = ['secondary', 'tertiary', 'unclassified'];
export const VILLAGE_WAYS = ['residential', 'living_street', 'tertiary', 'secondary', 'unclassified'];
export const OPEN_LAND = ['meadow', 'farm', 'scrub', 'orchard'];
const BUCKET = 32;

/**
 * Files things into buckets of 32 m.
 * @param {!Map} grid
 * @param {*} o
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
function file(grid, o, x0, y0, x1, y1) {
  for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
    for (let j = Math.floor(y0 / BUCKET); j <= Math.floor(y1 / BUCKET); j++) {
      const k = i * 4096 + j;
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(o);
    }
  }
}

/**
 * Everything filed in the buckets around a point.
 * @param {!Map} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Array}
 */
function near(grid, x, y, r) {
  const out = [];
  for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++) {
    for (let j = Math.floor((y - r) / BUCKET); j <= Math.floor((y + r) / BUCKET); j++) {
      out.push(...(grid.get(i * 4096 + j) || []));
    }
  }
  return out;
}

// road and river segments: ax, ay, bx, by, half width
const SEGS = new Map();
// what the props already take up: x, y, r
const TAKEN = new Map();
// building centres
const HOUSE_AT = new Map();
// where the quest givers, their banners and braziers stand
let npcSpots = [];

/** Files the roads, rivers and houses. */
export function survey() {
  for (const road of MAP.roads) {
    if (['drain', 'ditch'].includes(road.t)) {
      continue;
    }
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const s = [road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], road.w / 2];
      file(SEGS, s, Math.min(s[0], s[2]) - 16, Math.min(s[1], s[3]) - 16, Math.max(s[0], s[2]) + 16, Math.max(s[1], s[3]) + 16);
    }
  }
  for (const b of MAP.buildings) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < b.p.length; i += 2) {
      x += b.p[i];
      y += b.p[i + 1];
    }
    const n = b.p.length / 2;
    file(HOUSE_AT, [x / n, y / n], x / n, y / n, x / n, y / n);
  }
}

/**
 * How far a point lies from the edge of the nearest road or river, up to
 * 16 m.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function roadGap(x, y) {
  let best = 16;
  for (const [ax, ay, bx, by, hw] of near(SEGS, x, y, 0)) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t) - hw);
  }
  return best;
}

/**
 * Whether a point lies among houses: at least five within 45 m.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export function built(x, y) {
  return near(HOUSE_AT, x, y, 45).filter(([hx, hy]) => Math.hypot(hx - x, hy - y) < 45).length >= 5;
}

/**
 * Whether a prop of radius r fits at a point: no house, tree, pond, road,
 * other prop or quest giver in the way.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number=} gap Room to keep from roads.
 * @return {boolean}
 */
export function free(x, y, r, gap = 1) {
  if (blocked(x, y, r) || roadGap(x, y) < r + gap) {
    return false;
  }
  if (npcSpots.some(([nx, ny, nr]) => Math.hypot(nx - x, ny - y) < r + nr)) {
    return false;
  }
  return !near(TAKEN, x, y, r + 8).some(([tx, ty, tr]) => Math.hypot(tx - x, ty - y) < r + tr);
}

/**
 * Marks ground as taken; a solid prop also blocks the hero.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {boolean=} solid
 */
export function claim(x, y, r, solid = false) {
  file(TAKEN, [x, y, r], x, y, x, y);
  if (solid) {
    fileTrunk(x, y, r);
  }
}

/**
 * A random point in an area of the map.
 * @param {!Object} a
 * @param {function(): number} r
 * @return {?Array<number>}
 */
export function inArea(a, r) {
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
  for (let k = 0; k < 20; k++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    if (pip(x, y, a.p)) {
      return [x, y];
    }
  }
  return null;
}

/**
 * Random points in the areas of some kinds, weighted by their size.
 * @param {!Array<string>} kinds
 * @param {number} n
 * @param {function(): number} r
 * @return {!Array<!Array<number>>}
 */
export function pointsIn(kinds, n, r) {
  const areas = MAP.areas.filter(a => kinds.includes(a.k));
  const size = areas.map(a => {
    let s = 0;
    for (let i = 0, j = a.p.length - 2; i < a.p.length; j = i, i += 2) {
      s += a.p[j] * a.p[i + 1] - a.p[i] * a.p[j + 1];
    }
    return Math.abs(s / 2);
  });
  const total = size.reduce((s, v) => s + v, 0);
  const out = [];
  for (let k = 0; k < n; k++) {
    let pick = r() * total;
    let i = 0;
    while (pick > size[i] && i < areas.length - 1) {
      pick -= size[i++];
    }
    const p = inArea(areas[i], r);
    if (p) {
      out.push(p);
    }
  }
  return out;
}

/**
 * The nearest point on a road to a point.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
export function nearestRoad(x, y) {
  let best = [x, y + 1];
  let bd = Infinity;
  for (const [ax, ay, bx, by] of near(SEGS, x, y, 0)) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < bd) {
      bd = d;
      best = [ax + dx * t, ay + dy * t];
    }
  }
  return best;
}

export function reserveNpcSpots(givers) {
  npcSpots = givers.flatMap(([x, y]) => [
    [x, y, 3.5],
    [x + 2.5, y + 1, 1.5],
    [x - 2.5, y - 1.5, 1.5],
  ]);
  // kept clear for others: a villager on the main road, the sword in the rock
  npcSpots.push([1462, 948, 4], [1600, 150, 6]);
}
