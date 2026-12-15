import {groundAt} from '../../world.js';
import {WHITE, poly, quadT, uvIn} from '../house-mesh.js';
import {bar, outline as kitOutline, sign} from '../village-kit.js';

/**
 * An edge of an outline: its ends, length, direction and outward normal.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {{A: !Array<number>, B: !Array<number>, len: number, d: !Array<number>, n: !Array<number>}}
 */
export function edgeOf(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6;
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, B, len, d, n: [d[1], -d[0]]};
}

/**
 * A point along an edge, out from the wall, at a height, in the scene.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
export const wp = (E, s, out, z) => [E.A[0] + E.d[0] * s + E.n[0] * out, z, E.A[1] + E.d[1] * s + E.n[1] * out];

/**
 * The ground under a point along an edge.
 * @param {!Object} E
 * @param {number} s
 * @return {number}
 */
export const groundOf = (E, s) => groundAt(E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s);

/**
 * Painted light by which way a wall looks: towards the sun brighter.
 * @param {!Array<number>} n
 * @return {number}
 */
export const lightOf = n => 0.84 + 0.12 * (-n[0] * 0.62 + n[1] * 0.56);

/**
 * A face on a wall from s0 to s1 along an edge, its foot and head at both
 * ends, mapped onto part of a tile so that it reads from outside.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {!Array<number>} z At s0 foot, head; at s1 foot, head.
 * @param {number} out
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {!Array<number>} st Tile: s at s1 (left), s at s0, and t at the
 *     four corners as foot0, head0, foot1, head1.
 */
export function face(m, E, s0, s1, z, out, tile, tint, st) {
  const [u1, u0, f0, h0, f1, h1] = st;
  const L = lightOf(E.n);
  poly(
    m,
    [wp(E, s1, out, z[2]), wp(E, s0, out, z[0]), wp(E, s0, out, z[1]), wp(E, s1, out, z[3])],
    [uvIn(tile, u1, f1), uvIn(tile, u0, f0), uvIn(tile, u0, h0), uvIn(tile, u1, h1)],
    tint,
    [0.9 * L, 0.9 * L, L, L],
  );
}

/**
 * A band on a wall from s0 to s1 between two heights, cut into pieces of
 * about cell metres, each the whole tile across.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {number} z0
 * @param {number} z1
 * @param {number} out
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {number} cell
 */
export function band(m, E, s0, s1, z0, z1, out, tile, tint, cell) {
  const n = Math.max(1, Math.round((s1 - s0) / cell));
  for (let k = 0; k < n; k++) {
    const a = s0 + ((s1 - s0) * k) / n;
    const b = s0 + ((s1 - s0) * (k + 1)) / n;
    face(m, E, a, b, [z0, z1, z0, z1], out, tile, tint, [0, 1, 0, 1, 0, 1]);
  }
}

/**
 * A box against a wall: centre along the edge, from the wall out to out,
 * between two heights.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s Middle.
 * @param {number} hw Half width along the wall.
 * @param {number} out
 * @param {number} z0
 * @param {number} z1
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {string=} top
 */
export function boxOn(m, E, s, hw, out, z0, z1, tile, tint = WHITE, top = tile) {
  const c = wp(E, s, out / 2, (z0 + z1) / 2);
  const box = [E.d[0] * hw, 0, E.d[1] * hw];
  quadBox(m, c, box, [0, (z1 - z0) / 2, 0], [E.n[0] * (out / 2), 0, E.n[1] * (out / 2)], tile, tint, top);
}

/**
 * A box by its centre and three half axes, sides mapped whole onto a tile
 * up to 3 m, then repeated by stretching: four sides and a top.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {!Array<number>} ex
 * @param {!Array<number>} ey Up.
 * @param {!Array<number>} ez
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {string} top
 */
export function quadBox(m, c, ex, ey, ez, tile, tint, top) {
  const P = (i, j, k) => [0, 1, 2].map(a => c[a] + i * ex[a] + j * ey[a] + k * ez[a]);
  quadT(m, P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), top, tint, 1);
  quadT(m, P(1, -1, 1), P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), tile, tint, 0.92);
  quadT(m, P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), tile, tint, 0.78);
  quadT(m, P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), tile, tint, 0.84);
  quadT(m, P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), tile, tint, 0.84);
}

/**
 * The angle of a frame's u axis, in radians.
 * @param {!Object} F
 * @return {number}
 */
export const angleOf = F => Math.atan2(F.uy, F.ux);

/**
 * A sign standing off a wall, its front read from outside.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s Middle along the edge.
 * @param {number} z Middle.
 * @param {number} w
 * @param {number} h
 * @param {string} tile
 */
export function signOn(m, E, s, z, w, h, tile) {
  sign(m, wp(E, s, 0.5, z), E.n, w, h, tile, 0.14);
  // brackets back to the wall
  for (const k of [-0.35, 0.35]) {
    bar(m, wp(E, s + k * w, 0.42, z + h * 0.3), wp(E, s + k * w, 0, z + h * 0.3), 0.1, 'dark');
  }
}

/**
 * A scene point as a map point.
 * @param {!Array<number>} pt
 * @return {!Array<number>}
 */
export const xyOf = pt => [pt[0], pt[2]];

/**
 * The outline of a building, its corners on a straight run dropped, so a
 * long wall is one edge.
 * @param {!Array<number>} p Flat x, y pairs.
 * @return {!Array<!Array<number>>}
 */
export function outline(p) {
  const q = kitOutline(p);
  for (let i = 0; i < q.length && q.length > 3; i++) {
    const a = q[(i + q.length - 1) % q.length];
    const b = q[i];
    const c = q[(i + 1) % q.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) || 1) < 0.05) {
      q.splice(i--, 1);
    }
  }
  return q;
}

/**
 * The middle of an outline.
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>}
 */
export function centre(q) {
  return [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length];
}

/**
 * The direction of the longest edge, in degrees.
 * @param {!Array<!Array<number>>} q
 * @return {number}
 */
export function longestDir(q) {
  let best = 0;
  let deg = 0;
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len > best) {
      best = E.len;
      deg = (Math.atan2(E.d[1], E.d[0]) * 180) / Math.PI;
    }
  }
  return deg;
}

/**
 * The edge of an outline facing a point best (of those 3 m or longer).
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} pt
 * @return {!Object}
 */
export function facingEdge(q, pt) {
  let best = null;
  let score = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 3) {
      continue;
    }
    const mx = E.A[0] + (E.d[0] * E.len) / 2;
    const my = E.A[1] + (E.d[1] * E.len) / 2;
    const dist = Math.hypot(pt[0] - mx, pt[1] - my);
    const k = ((pt[0] - mx) * E.n[0] + (pt[1] - my) * E.n[1]) / dist + E.len / 400;
    if (k > score) {
      score = k;
      best = E;
    }
  }
  return best;
}
