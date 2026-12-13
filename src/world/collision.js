// Spatial indexes populated as houses, trees and props are placed.
import {cellKey, clamp} from '../world-math.js';
import {H, W, WATER, pip} from './geometry.js';

const TAU = Math.PI * 2;
const JUMP_CLEAR = 0.75; // Height needed to clear a low fence.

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
  TRUNKS.set(
    k,
    TRUNKS.get(k).filter(o => o !== t),
  );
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

/**
 * Whether a circle there touches a house, a trunk or a pond.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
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
// read-only, for tests/browser/clear-test.js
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

/**
 * Pulls the camera in front of the first wall of a building it would see
 * through, unless it passes above the walls.
 * @param {!THREE.Vector3} head Where the camera looks at.
 * @param {!THREE.Vector3} pos The camera, moved in place.
 * @param {!Object} b The building: bounds x0, y0, x1, y1 and walls as x0, y0, x1, y1 runs.
 * @param {number} top How high the walls reach.
 * @return {boolean} Whether the camera's line reaches the building's bounds.
 */
export function clampToWalls(head, pos, b, top) {
  if (
    Math.max(head.x, pos.x) < b.x0 ||
    Math.min(head.x, pos.x) > b.x1 ||
    Math.max(head.z, pos.z) < b.y0 ||
    Math.min(head.z, pos.z) > b.y1
  ) {
    return false;
  }
  const w = b.walls;
  let best = 1;
  for (let i = 0; i < w.length; i += 4) {
    const t = crossAt(head.x, head.z, pos.x, pos.z, w[i], w[i + 1], w[i + 2], w[i + 3]);
    if (t < best && head.y + (pos.y - head.y) * t < top) {
      best = t;
    }
  }
  if (best < 1) {
    pos.lerpVectors(head, pos, Math.max(0.05, best - 0.4 / head.distanceTo(pos)));
  }
  return true;
}

/**
 * Where along a→b the segment c→d is crossed, as a fraction, or 1.
 * @return {number}
 */
function crossAt(ax, ay, bx, by, cx, cy, dx, dy) {
  const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (!den) {
    return 1;
  }
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : 1;
}
