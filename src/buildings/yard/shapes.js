import {groundAt} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {TAU} from '../village-kit.js';

export const BLUE = '#2a5ab0';

export const YELLOW = '#e8b818';

export const ORANGE = '#e0702a';

/**
 * The lowest ground under a box, so no corner floats.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @return {number}
 */
export function foot(x, y, a, L, W) {
  let z = groundAt(x, y);
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    z = Math.min(z, groundAt(...off(x, y, a, (u * L) / 2, (v * W) / 2)));
  }
  return z - 0.03;
}

/**
 * A point of a frame on the map: u along the angle, v across.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
export function off(x, y, a, u, v) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x + u * c - v * s, y + u * s + v * c];
}

/**
 * A scene point in a frame on the map, at a height.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @return {!Array<number>}
 */
export function at3(x, y, a, u, v, z) {
  const [px, py] = off(x, y, a, u, v);
  return [px, z, py];
}

/**
 * A box spanned from a corner by three scene vectors: U along, V up, W
 * across. The U-V faces take `side`, the V-W faces `end`, the top `top`.
 * @param {!Object} m
 * @param {!Array<number>} o
 * @param {!Array<number>} U
 * @param {!Array<number>} V
 * @param {!Array<number>} W
 * @param {!Object} k Look: side, end, top, tint, st, et, tt, noTop, noEnds.
 */
export function para(m, o, U, V, W, k) {
  const P = (i, j, l) => [0, 1, 2].map(a => o[a] + U[a] * i + V[a] * j + W[a] * l);
  const tint = k.tint || WHITE;
  const end = k.end || k.side;
  const st = k.st || [0, 0, 1, 1];
  const et = k.et || [0, 0, 1, 1];
  quadT(m, P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), k.side, tint, 0.84, st);
  quadT(m, P(1, 0, 1), P(0, 0, 1), P(0, 1, 1), P(1, 1, 1), k.side, tint, 0.8, st);
  if (!k.noEnds) {
    quadT(m, P(0, 0, 1), P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), end, tint, 0.74, et);
    quadT(m, P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), end, tint, 0.7, et);
  }
  if (!k.noTop) {
    quadT(m, P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), k.top || k.side, tint, 1, k.tt || [0, 0, 1, 1]);
  }
}

/**
 * A box standing on its foot: length L along a, width W, height H.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} H
 * @param {!Object} k
 */
export function cub(m, x, y, z, a, L, W, H, k) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const o = [x - (L / 2) * c + (W / 2) * s, z, y - (L / 2) * s - (W / 2) * c];
  para(m, o, [L * c, 0, L * s], [0, H, 0], [-W * s, 0, W * c], k);
}

/**
 * A flat round face: a fan round a centre, mapped onto a whole tile.
 * @param {!Object} m
 * @param {!Array<number>} p Centre.
 * @param {!Array<number>} e1 First radius vector.
 * @param {!Array<number>} e2 Second radius vector.
 * @param {number} n
 * @param {string} tile
 * @param {!Array<number>=} tint
 */
export function disc(m, p, e1, e2, n, tile, tint = WHITE) {
  const on = t => [0, 1, 2].map(a => p[a] + e1[a] * Math.cos(t) + e2[a] * Math.sin(t));
  for (let k = 0; k < n; k++) {
    const t0 = (k / n) * TAU;
    const t1 = ((k + 1) / n) * TAU;
    poly(
      m,
      [p, on(t0), on(t1)],
      [
        uvIn(tile, 0.5, 0.5),
        uvIn(tile, 0.5 + Math.cos(t0) / 2, 0.5 + Math.sin(t0) / 2),
        uvIn(tile, 0.5 + Math.cos(t1) / 2, 0.5 + Math.sin(t1) / 2),
      ],
      tint,
      0.95,
    );
  }
}

/**
 * A cylinder from a to b (scene points) with capped ends.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} rad
 * @param {number} n
 * @param {string} tile
 * @param {string} cap
 * @param {!Array<number>=} tint
 */
export function log(m, a, b, rad, n, tile, cap, tint = WHITE) {
  rod(m, a, b, rad * 2, rad * 2, n, tile, tint);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const h = Math.hypot(d[0], d[2]);
  const e1 = h / l < 0.1 ? [rad, 0, 0] : [(-d[2] / h) * rad, 0, (d[0] / h) * rad];
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]].map(v => v / l);
  for (const p of [a, b]) {
    disc(m, p, e1, e2, n, cap, tint);
  }
}

/**
 * A sign board on a post or two.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} a Which way the face looks, radians.
 * @param {string} tile
 * @param {number} w
 * @param {number} h
 * @param {number} z Height of the board's foot.
 * @param {number=} posts
 */
export function signPost(m, x, y, a, tile, w, h, z, posts = 1) {
  const g = groundAt(x, y);
  const n = [Math.cos(a), Math.sin(a)];
  const d = [-n[1], n[0]];
  for (const k of posts === 1 ? [0] : posts === 2 ? [-w * 0.35, w * 0.35] : []) {
    const px = x + d[0] * k - n[0] * 0.06;
    const py = y + d[1] * k - n[1] * 0.06;
    rod(m, [px, g - 0.2, py], [px, g + z + h, py], 0.08, 0.08, 4, 'steel', lin('#8a8c90'));
  }
  const P = (s, t, o) => [x + (d[0] * s * w) / 2 - n[0] * o, g + z + t * h, y + (d[1] * s * w) / 2 - n[1] * o];
  quadT(m, P(1, 0, 0), P(-1, 0, 0), P(-1, 1, 0), P(1, 1, 0), tile, WHITE, 1.05);
  quadT(m, P(-1, 0, 0.03), P(1, 0, 0.03), P(1, 1, 0.03), P(-1, 1, 0.03), 'steel', lin('#9a9a9e'), 0.8);
}

/**
 * A lamp head: a dark hood over a lit face looking down.
 * @param {!Object} m
 * @param {!Array<number>} p Scene point of the face.
 * @param {number} a
 * @param {number=} s Size.
 */
export function flood(m, p, a, s = 0.5) {
  cub(m, p[0], p[2], p[1], a, s * 1.2, s, s * 0.5, {side: 'iron'});
  const Q = (u, v) => at3(p[0], p[2], a, u, v, p[1] - 0.02);
  quadT(m, Q(-s * 0.55, -s * 0.45), Q(s * 0.55, -s * 0.45), Q(s * 0.55, s * 0.45), Q(-s * 0.55, s * 0.45), 'white', lin('#fff4d0'), GLOW);
}

/**
 * Timber spacers across a stack.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} h
 */
export function spacers(m, x, y, z, a, L, W, h) {
  for (const u of [-L * 0.3, L * 0.3]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(m, px, py, z, a + Math.PI / 2, W * 1.02, 0.12, h, {side: 'woodDark'});
  }
}

/**
 * A heap of sand or gravel: a lumpy cone of rings, the grain tile going
 * four times round so it stays fine on a big heap.
 * @param {function(): number} r
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 * @param {number=} stretch Longer along the angle by this factor.
 * @param {number=} a
 */
export function pile(r, m, x, y, rad, h, hex, stretch = 1, a = 0) {
  const n = 16;
  const rings = 5;
  const g = groundAt(x, y) - 0.3;
  const wob = Array.from({length: n}, () => 0.9 + r() * 0.2);
  const P = (k, j) => {
    const f = j / rings;
    const rr = j === rings ? 0 : rad * (1 - f) * wob[k % n] * (0.96 + 0.08 * Math.sin(k * 2.3 + j));
    const t = (k / n) * TAU;
    const [px, py] = off(x, y, a, Math.cos(t) * rr * stretch, Math.sin(t) * rr);
    // a cone at the angle of repose, its crest a little rounded
    const up = j === rings ? 1 : Math.min(0.97, f * (1 + 0.15 * f));
    return [px, (j ? g : Math.min(g, groundAt(px, py) - 0.2)) + h * up, py];
  };
  const tint = lin(hex);
  for (let j = 0; j < rings; j++) {
    const t0 = j / rings;
    const t1 = (j + 1) / rings;
    const lo = 0.8 + 0.04 * j;
    const hi = lo + 0.04;
    for (let k = 0; k < n; k++) {
      const s0 = (k % 4) / 4;
      if (j === rings - 1) {
        poly(
          m,
          [P(k, j), P(k + 1, j), P(k, rings)],
          [uvIn('heap', s0, t0), uvIn('heap', s0 + 0.25, t0), uvIn('heap', s0 + 0.125, 1)],
          tint,
          [lo, lo, hi],
        );
        continue;
      }
      quadT(m, P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1), 'heap', tint, [lo, lo, hi, hi], [s0, t0, s0 + 0.25, t1]);
    }
  }
}
