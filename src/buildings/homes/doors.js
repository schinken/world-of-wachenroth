import {M} from './frame.js';

/**
 * A ring of u, v corners as map points, turned as houses.js turns
 * outlines: the outside to the right of each edge, normal (dy, -dx).
 * @param {!Object} F
 * @param {!Array<!Array<number>>} uv
 * @return {!Array<!Array<number>>}
 */
export function ring(F, uv) {
  const q = uv.map(([u, v]) => M(F, u, v));
  let area = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * The door of a walk-in house on its outline, as houses.js keeps it.
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} c The door's middle on the map.
 * @param {number} w Its width.
 * @return {!Object}
 */
export function doorOn(q, c, w) {
  let best = null;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const s = (c[0] - A[0]) * dir[0] + (c[1] - A[1]) * dir[1];
    const d = Math.abs((c[0] - A[0]) * dir[1] - (c[1] - A[1]) * dir[0]);
    if (s > 0 && s < len && (!best || d < best.d)) {
      best = {A, dir, nrm: [dir[1], -dir[0]], len, edge: i, s0: s - w / 2, s1: s + w / 2, d};
    }
  }
  return best;
}

/**
 * The walls of a walk-in house as segments, with a gap at the door.
 * @param {!Array<!Array<number>>} q
 * @param {!Object} door
 * @return {!Array<number>}
 */
export function wallSegments(q, door) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    if (door.edge === i) {
      const p = s => [A[0] + door.dir[0] * s, A[1] + door.dir[1] * s];
      out.push(...A, ...p(door.s0 + 0.1), ...p(door.s1 - 0.1), ...B);
      continue;
    }
    out.push(...A, ...B);
  }
  return out;
}

/**
 * Keeps the ground before a door free: two circles out from its middle.
 * @param {!Array<!Array<number>>} doors
 * @param {!Array<number>} c Map point.
 * @param {!Array<number>} n Outwards, on the map.
 */
export function keepFree(doors, c, n) {
  for (const d of [1.2, 2.6]) {
    doors.push([c[0] + n[0] * d, c[1] + n[1] * d, 1.4]);
  }
}
