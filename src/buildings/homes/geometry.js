import * as THREE from 'three';
import {groundAt} from '../../world.js';
import {WHITE, clipHalf, lin, poly, uvIn} from '../house-mesh.js';

export const UP = [0, 1, 0];

export const DOWN = [0, -1, 0];

// Wall colours: the Rathaus cream white, the new houses white.
export const WALL_TH = lin('#f4eedc');

export const WALL_NEW = lin('#f6f4ee');

/**
 * Where a point of a landmark tile lies in the atlas.
 * @param {string} tile
 * @param {number} s Across, 0 left to 1 right.
 * @param {number} t Up, 0 bottom to 1 top.
 * @return {!Array<number>}
 */
export function uvH(tile, s, t) {
  return uvIn(tile, s, t, 'homes');
}

/**
 * A four-cornered face on a landmark tile, corners from bottom left.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} c
 * @param {!Array<number>} d
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number|!Array<number>=} shade
 * @param {!Array<number>=} st Part of the tile: s0, t0, s1, t1.
 */
export function quadH(m, a, b, c, d, tile, tint = WHITE, shade = 1, st = [0, 0, 1, 1]) {
  poly(m, [a, b, c, d], [uvH(tile, st[0], st[1]), uvH(tile, st[2], st[1]), uvH(tile, st[2], st[3]), uvH(tile, st[0], st[3])], tint, shade);
}

/**
 * A box on a landmark tile, from its middle and three half axes, as much of
 * the tile on a side as `size` metres allow. It has no bottom.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {!Array<number>} ex
 * @param {!Array<number>} ey Up.
 * @param {!Array<number>} ez
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number=} size
 */
export function boxH(m, c, ex, ey, ez, tile, tint = WHITE, size = 2) {
  const at = (i, j, k) => [0, 1, 2].map(a => c[a] + i * ex[a] + j * ey[a] + k * ez[a]);
  const [lx, ly, lz] = [ex, ey, ez].map(e => Math.min(1, (2 * Math.hypot(...e)) / size));
  quadH(m, at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), tile, tint, 1, [0, 0, lx, lz]);
  quadH(m, at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), tile, tint, 0.82, [0, 0, lx, ly]);
  quadH(m, at(1, -1, 1), at(-1, -1, 1), at(-1, 1, 1), at(1, 1, 1), tile, tint, 0.82, [0, 0, lx, ly]);
  quadH(m, at(-1, -1, 1), at(-1, -1, -1), at(-1, 1, -1), at(-1, 1, 1), tile, tint, 0.74, [0, 0, lz, ly]);
  quadH(m, at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1), tile, tint, 0.74, [0, 0, lz, ly]);
}

/**
 * A flat polygon cut into cells of cw by ch metres that each show the whole
 * tile, so the tile repeats over big faces. The tile's s runs to the right
 * and t up, seen from where `out` points.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} pts Corners in the scene, in one plane.
 * @param {!Array<number>} out Roughly the way the face looks.
 * @param {string} tile
 * @param {number} cw
 * @param {number} ch
 * @param {!Array<number>=} tint
 * @param {number|function(!Array<number>): number=} shade
 * @param {?Array<number>=} org A point the cells line up with.
 */
export function face(m, pts, out, tile, cw, ch, tint = WHITE, shade = 1, org = null) {
  const n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const nl = Math.hypot(...n);
  if (nl < 1e-6) {
    return;
  }
  const sign = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1;
  const N = n.map(v => (v * sign) / nl);
  const level = Math.hypot(N[0], N[2]);
  const eu = level > 0.05 ? [N[2] / level, 0, -N[0] / level] : [1, 0, 0];
  const ev = [N[1] * eu[2] - N[2] * eu[1], N[2] * eu[0] - N[0] * eu[2], N[0] * eu[1] - N[1] * eu[0]];
  const O = pts[0];
  const dot = (p, e) => (p[0] - O[0]) * e[0] + (p[1] - O[1]) * e[1] + (p[2] - O[2]) * e[2];
  const st = pts.map(p => [dot(p, eu), dot(p, ev)]);
  const off = pts.reduce((sum, p) => sum + dot(p, N), 0) / pts.length;
  const ss = st.map(p => p[0]);
  const ts = st.map(p => p[1]);
  const s0 = org ? dot(org, eu) : Math.min(...ss);
  const t0 = org ? dot(org, ev) : Math.min(...ts);
  const back = ([s, t]) => [0, 1, 2].map(k => O[k] + s * eu[k] + t * ev[k] + off * N[k]);
  const sh = p => (typeof shade === 'number' ? shade : shade(p));
  const smax = Math.max(...ss);
  const tmax = Math.max(...ts);
  for (let i = Math.floor((Math.min(...ss) - s0) / cw + 1e-6); s0 + i * cw < smax - 1e-6; i++) {
    for (let j = Math.floor((Math.min(...ts) - t0) / ch + 1e-6); t0 + j * ch < tmax - 1e-6; j++) {
      const cs = s0 + i * cw;
      const ct = t0 + j * ch;
      let piece = st;
      for (const [k, v, d] of [
        [0, cs, 1],
        [0, cs + cw, -1],
        [1, ct, 1],
        [1, ct + ch, -1],
      ]) {
        piece = clipHalf(piece, p => (p[k] - v) * d);
        if (piece.length < 3) {
          break;
        }
      }
      if (piece.length < 3) {
        continue;
      }
      const tris = THREE.ShapeUtils.triangulateShape(
        piece.map(([s, t]) => new THREE.Vector2(s, t)),
        [],
      );
      for (const tri of tris) {
        const q = tri.map(k => piece[k]);
        const p3 = q.map(back);
        poly(
          m,
          p3,
          q.map(([s, t]) => uvH(tile, (s - cs) / cw, (t - ct) / ch)),
          tint,
          p3.map(sh),
        );
      }
    }
  }
}

/**
 * A ridge or hip cap: a low triangular roll along a line, on a tile.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} w Half its width.
 * @param {string} tile
 * @param {!Array<number>=} tint
 */
export function cap(m, a, b, w, tile, tint = WHITE) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(...d);
  const level = Math.hypot(d[0], d[2]) || 1;
  const x = [-d[2] / level, 0, d[0] / level];
  const edge = (p, s) => [p[0] + x[0] * w * s, p[1] + (s ? -w * 0.5 : w * 0.4), p[2] + x[2] * w * s];
  const reps = Math.max(1, Math.round(len / 1.5));
  for (const s of [-1, 1]) {
    quadH(m, edge(a, s), edge(b, s), edge(b, 0), edge(a, 0), tile, tint, s < 0 ? 0.8 : 1, [0, 0, Math.min(1, reps * 0.2), 0.3]);
  }
}

/**
 * Paving laid on the ground, cut along the triangles of the ground mesh so
 * it lies flat on them; the tile covers one cell of 2.5 m.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q Outline on the map.
 * @param {string} tile
 * @param {number=} shade
 */
export function paving(m, q, tile, shade = 0.95) {
  const step = 2.5;
  const xs = q.map(p => p[0]);
  const ys = q.map(p => p[1]);
  for (let x = Math.floor(Math.min(...xs) / step) * step; x < Math.max(...xs); x += step) {
    for (let y = Math.floor(Math.min(...ys) / step) * step; y < Math.max(...ys); y += step) {
      let cell = q;
      for (const [px, py, dx, dy] of [
        [x, 0, 1, 0],
        [x + step, 0, -1, 0],
        [0, y, 0, 1],
        [0, y + step, 0, -1],
      ]) {
        cell = clipHalf(cell, ([a, b]) => (a - px) * dx + (b - py) * dy);
        if (cell.length < 3) {
          break;
        }
      }
      if (cell.length < 3) {
        continue;
      }
      // the two triangles of the ground cell, split where groundAt() splits
      for (const side of [1, -1]) {
        const half = clipHalf(cell, ([a, b]) => side * (x + y + step - a - b));
        if (half.length < 3) {
          continue;
        }
        const pts = half.map(([a, b]) => [a, groundAt(a, b) + 0.04, b]);
        poly(
          m,
          pts,
          half.map(([a, b]) => uvH(tile, (a - x) / step, 1 - (b - y) / step)),
          WHITE,
          shade,
        );
      }
    }
  }
}
