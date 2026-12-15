import {fileDoor, fileHouse, groundAt} from '../../world.js';
import {lin, quadT} from '../house-mesh.js';
import {bar, flat, groundRange, local, outline, wall} from '../village-kit.js';

/**
 * Takes a building into a site: its box, its height for the camera, filed
 * for collisions.
 * @param {!Object} s
 * @param {!Object} b
 * @param {number} top
 */
export function own(s, b, top) {
  b.x0 = b.y0 = Infinity;
  b.x1 = b.y1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    b.x0 = Math.min(b.x0, b.p[i]);
    b.x1 = Math.max(b.x1, b.p[i]);
    b.y0 = Math.min(b.y0, b.p[i + 1]);
    b.y1 = Math.max(b.y1, b.p[i + 1]);
  }
  b.top = top;
  fileHouse(b);
  grow(s, b.x0, b.y0, b.x1, b.y1);
}

/**
 * Grows a site's box.
 * @param {!Object} s
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
export function grow(s, x0, y0, x1, y1) {
  s.box[0] = Math.min(s.box[0], x0);
  s.box[1] = Math.min(s.box[1], y0);
  s.box[2] = Math.max(s.box[2], x1);
  s.box[3] = Math.max(s.box[3], y1);
}

/**
 * Keeps the ground in front of a door clear, as houses.js does.
 * @param {!Array<number>} mid Map point, middle of the door.
 * @param {!Array<number>} n Outward map normal.
 */
export function keepDoor(mid, n) {
  for (const out of [1.2, 2.6]) {
    fileDoor(mid[0] + n[0] * out, mid[1] + n[1] * out, 1.4);
  }
}

/**
 * Inserts the points where the outline crosses a line of a frame (v = c, or
 * u = c), so wall tops under a gable run straight on every piece.
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {number} c
 * @param {number=} axis 1 for v, 0 for u.
 * @return {!Array<!Array<number>>}
 */
export function splitAt(q, F, c, axis = 1) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    out.push(A);
    const a = local(F, ...A)[axis] - c;
    const b = local(F, ...B)[axis] - c;
    if (a * b < 0 && Math.abs(a) > 0.05 && Math.abs(b) > 0.05) {
      const t = a / (a - b);
      out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
  }
  return out;
}

/**
 * The frame of an edge of an outline: start, direction, outward normal,
 * length.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {{A: !Array<number>, d: !Array<number>, n: !Array<number>, len: number}}
 */
export function edge(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, d, n: [d[1], -d[0]], len};
}

/**
 * The edge of an outline that faces a map point best.
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} p
 * @param {number=} minLen
 * @return {number}
 */
export function facing(q, p, minLen = 3) {
  let best = 0;
  let score = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    if (E.len < minLen) {
      continue;
    }
    const mx = E.A[0] + (E.d[0] * E.len) / 2;
    const my = E.A[1] + (E.d[1] * E.len) / 2;
    const d = Math.hypot(p[0] - mx, p[1] - my);
    const k = ((p[0] - mx) * E.n[0] + (p[1] - my) * E.n[1]) / d - d / 200;
    if (k > score) {
      score = k;
      best = i;
    }
  }
  return best;
}

/**
 * A point along an edge, out from the wall, in the scene.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
export const along = (E, s, out, z) => [E.A[0] + E.d[0] * s + E.n[0] * out, z, E.A[1] + E.d[1] * s + E.n[1] * out];

/**
 * A point along an edge, out from the wall, on the ground.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @return {!Array<number>}
 */
export function onGround(E, s, out) {
  const p = along(E, s, out, 0);
  p[1] = groundAt(p[0], p[2]);
  return p;
}

/**
 * A small annex or shed: plastered walls under a flat roof.
 * @param {!Object} s
 * @param {!Object} b
 * @param {function(): number} r
 * @param {string} wallHex
 * @param {string} roofTile
 * @param {string} roofHex
 * @param {string=} wallTile
 */
export function shed(s, b, r, wallHex, roofTile, roofHex, wallTile = 'plaster') {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const h = Math.max(2.2, b.h || 2.5);
  const z = hi + h;
  for (let i = 0; i < q.length; i++) {
    wall(s.main, q[i], q[(i + 1) % q.length], lo - 0.3, z, z, 2.4, z - lo + 0.3, () => wallTile, lin(wallHex));
  }
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.1, y], 0.22, 'woodDark');
  }
  flat(s.main, q, z, roofTile, roofHex, r, 2.4, 0.85);
  own(s, b, z);
}

/**
 * A stone plinth round the foot of an outline, up to a height.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number} z
 * @param {string} hex
 */
export function plinth(m, q, z, hex) {
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    const n = Math.max(1, Math.round(E.len / 2.5));
    for (let k = 0; k < n; k++) {
      const s0 = (E.len * k) / n;
      const s1 = (E.len * (k + 1)) / n;
      const g0 = groundAt(...xyOf(along(E, s0, 0.08, 0))) - 0.3;
      const g1 = groundAt(...xyOf(along(E, s1, 0.08, 0))) - 0.3;
      quadT(m, along(E, s0, 0.08, g0), along(E, s1, 0.08, g1), along(E, s1, 0.08, z), along(E, s0, 0.08, z), 'stone', lin(hex), 0.9, [
        0,
        0,
        1,
        Math.min(1, (z - Math.min(g0, g1)) / 1.2),
      ]);
    }
  }
}

/**
 * A scene point as a map point.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
const xyOf = p => [p[0], p[2]];
