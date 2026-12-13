import {MAP} from '../../map.js';
import {clamp, pip} from '../world.js';

// ------------------------------------------------------------------ roads

const ROAD_CELL = 32;
const ROADS = new Map();

/** Files every road segment in buckets, for finding the street side. */
export function fileRoads() {
  for (const road of MAP.roads) {
    if (['river', 'stream', 'drain', 'ditch', 'rail'].includes(road.t)) {
      continue;
    }
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const seg = road.p.slice(i, i + 4);
      const x0 = Math.floor(Math.min(seg[0], seg[2]) / ROAD_CELL);
      const x1 = Math.floor(Math.max(seg[0], seg[2]) / ROAD_CELL);
      const y0 = Math.floor(Math.min(seg[1], seg[3]) / ROAD_CELL);
      const y1 = Math.floor(Math.max(seg[1], seg[3]) / ROAD_CELL);
      for (let ix = x0; ix <= x1; ix++) {
        for (let iy = y0; iy <= y1; iy++) {
          const k = ix * 4096 + iy;
          if (!ROADS.has(k)) {
            ROADS.set(k, []);
          }
          ROADS.get(k).push(seg);
        }
      }
    }
  }
}

/**
 * How far the nearest road is, up to about 40 m.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function roadDist(x, y) {
  let best = 99;
  const cx = Math.floor(x / ROAD_CELL);
  const cy = Math.floor(y / ROAD_CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iy = cy - 1; iy <= cy + 1; iy++) {
      for (const [ax, ay, bx, by] of ROADS.get(ix * 4096 + iy) || []) {
        const dx = bx - ax;
        const dy = by - ay;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
      }
    }
  }
  return best;
}

// --------------------------------------------------------------- outlines

/**
 * The outline as points, without doubled or straight-through corners, turned
 * so the outside lies to the right of each edge: normal (dy, -dx).
 * @param {!Array<number>} p
 * @return {!Array<!Array<number>>}
 */
export function outline(p) {
  let q = [];
  for (let i = 0; i < p.length; i += 2) {
    const last = q[q.length - 1];
    if (!last || Math.hypot(p[i] - last[0], p[i + 1] - last[1]) > 0.3) {
      q.push([p[i], p[i + 1]]);
    }
  }
  if (q.length > 3 && Math.hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < 0.3) {
    q.pop();
  }
  // drop corners where the wall runs on straight
  for (let pass = 0; pass < 2 && q.length > 3; pass++) {
    q = q.filter((c, i) => {
      const a = q[(i + q.length - 1) % q.length];
      const b = q[(i + 1) % q.length];
      const ax = c[0] - a[0];
      const ay = c[1] - a[1];
      const bx = b[0] - c[0];
      const by = b[1] - c[1];
      const cross = (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
      return Math.abs(cross) > 0.1 || ax * bx + ay * by < 0;
    });
  }
  let area = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * The walls of a house you can walk into, as segments with a gap at the
 * door.
 * @param {!Array<!Array<number>>} q
 * @param {?Object} door
 * @return {!Array<number>}
 */
export function wallSegments(q, door) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    if (door && door.edge === i) {
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const p = s => [A[0] + ((B[0] - A[0]) * s) / len, A[1] + ((B[1] - A[1]) * s) / len];
      out.push(...A, ...p(door.s0 + 0.1), ...p(door.s1 - 0.1), ...B);
      continue;
    }
    out.push(...A, ...B);
  }
  return out;
}

// Building outlines in buckets of 32 m, to tell whether a door would open
// against another building.
const OUTLINES = new Map();

/**
 * Whether a point lies inside a building other than b.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export function otherAt(b, x, y) {
  if (!OUTLINES.size) {
    for (const o of MAP.buildings) {
      const xs = o.p.filter((_, i) => i % 2 === 0);
      const ys = o.p.filter((_, i) => i % 2 === 1);
      for (let j = Math.floor(Math.min(...ys) / 32); j <= Math.floor(Math.max(...ys) / 32); j++) {
        for (let i = Math.floor(Math.min(...xs) / 32); i <= Math.floor(Math.max(...xs) / 32); i++) {
          const k = i * 4096 + j;
          OUTLINES.set(k, [...(OUTLINES.get(k) || []), o]);
        }
      }
    }
  }
  const list = OUTLINES.get(Math.floor(x / 32) * 4096 + Math.floor(y / 32)) || [];
  return list.some(o => o !== b && pip(x, y, o.p));
}

/**
 * Whether the next house of a row stands just past an end of a wall: at s
 * along it, a little behind its face.
 * @param {!Object} b
 * @param {!Array<number>} A Start of the wall.
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} s
 * @return {boolean}
 */
export function rowGoesOn(b, A, dir, nrm, s) {
  return otherAt(b, A[0] + dir[0] * s - nrm[0] * 0.2, A[1] + dir[1] * s - nrm[1] * 0.2);
}
