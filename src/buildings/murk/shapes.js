// Shapes used across the Murk buildings and grounds, in the coordinates of site.js.

import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {bar, vary} from '../village-kit.js';
import {fileTrunk} from '../../world.js';
import {M, P, PG} from './site.js';

/**
 * A box in the frame, each face mapped onto a whole tile: foot middle,
 * half sizes along u and v, height, turned by an angle in the frame. Faces
 * are +u, -u, +v, -v and top; each a tile, [tile, s0, t0, s1, t1], or null.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @param {number} hu
 * @param {number} hv
 * @param {number} h
 * @param {!Array<?(string|!Array)>} faces
 * @param {!Array<number>=} tint
 * @param {number=} turn
 */
export function cube(m, u, v, z, hu, hv, h, faces, tint = WHITE, turn = 0) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const K = (i, j, k) => P(u + i * hu * c - j * hv * s, v + i * hu * s + j * hv * c, z + k * h);
  const corners = [
    [K(1, 1, 0), K(1, -1, 0), K(1, -1, 1), K(1, 1, 1), 0.78],
    [K(-1, -1, 0), K(-1, 1, 0), K(-1, 1, 1), K(-1, -1, 1), 0.78],
    [K(-1, 1, 0), K(1, 1, 0), K(1, 1, 1), K(-1, 1, 1), 0.88],
    [K(1, -1, 0), K(-1, -1, 0), K(-1, -1, 1), K(1, -1, 1), 0.88],
    [K(-1, 1, 1), K(1, 1, 1), K(1, -1, 1), K(-1, -1, 1), 1],
  ];
  faces.forEach((f, i) => {
    if (!f) {
      return;
    }
    const [tile, ...st] = Array.isArray(f) ? f : [f];
    const [a, b, cc, d, shade] = corners[i];
    quadT(m, a, b, cc, d, tile, tint, shade, st.length ? st : [0, 0, 1, 1]);
  });
}

/**
 * The same tile on the four sides and a top tile.
 * @param {string} side
 * @param {?string=} top
 * @return {!Array<?string>}
 */
export const all = (side, top = side) => [side, side, side, side, top];

/**
 * An upright face between two frame points, from z0 to z1, read from the
 * side where a lies on the left.
 * @param {!Object} m
 * @param {!Array<number>} a u, v
 * @param {!Array<number>} b u, v
 * @param {number} z0
 * @param {number} z1
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number=} shade
 * @param {!Array<number>=} st
 */
export function upright(m, a, b, z0, z1, tile, tint = WHITE, shade = 1, st = [0, 0, 1, 1]) {
  quadT(m, P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1), tile, tint, shade, st);
}

/**
 * Ground cover over a frame rectangle in cells that follow the land, each
 * cell one tile, a little varied in tint.
 * @param {!Object} m
 * @param {number} u0
 * @param {number} v0
 * @param {number} u1
 * @param {number} v1
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} cu Cell along u.
 * @param {number=} cv Cell along v.
 * @param {number=} lift
 */
export function pave(m, u0, v0, u1, v1, tile, hex, r, cu = 2.5, cv = 2.5, lift = 0.05) {
  for (let u = u0; u < u1 - 0.01; u += cu) {
    for (let v = v0; v < v1 - 0.01; v += cv) {
      const ue = Math.min(u1, u + cu);
      const ve = Math.min(v1, v + cv);
      const Q = (uu, vv) => PG(uu, vv, lift);
      quadT(m, Q(u, ve), Q(ue, ve), Q(ue, v), Q(u, v), tile, vary(hex, r, 0.1), 0.95, [0, 0, (ue - u) / cu, (ve - v) / cv]);
    }
  }
}

/**
 * A kerb of granite along the ground from a to b, in frame points.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number=} h Height above the ground.
 */
export function kerb(m, a, b, h = 0.14) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 4));
  for (let k = 0; k < n; k++) {
    const p0 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    const p1 = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
    bar(m, PG(...p0, h / 2 - 0.02), PG(...p1, h / 2 - 0.02), 0.16, 'kerb');
  }
}

/**
 * A round lumpy bush of leaves.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 * @param {function(): number} r
 */
export function bush(m, p, rad, h, hex, r) {
  const tint = vary(hex, r, 0.2);
  const a = r() * Math.PI * 2;
  ball(m, [p[0], p[1] + h * 0.45, p[2]], rad, tint);
  ball(m, [p[0] + Math.cos(a) * rad * 0.6, p[1] + h * 0.35, p[2] + Math.sin(a) * rad * 0.6], rad * 0.7, vary(hex, r, 0.3));
}

/**
 * A lump of leaves: two drums, wide in the middle.
 * @param {!Object} m
 * @param {!Array<number>} c Middle.
 * @param {number} rad
 * @param {!Array<number>} tint
 */
export function ball(m, c, rad, tint) {
  drum(m, [c[0], c[1] - rad * 0.65, c[2]], rad * 0.45, rad, rad * 0.65, 7, 'leaves', tint);
  drum(m, c, rad, rad * 0.3, rad * 0.75, 7, 'leaves', tint, 'leaves');
}

/**
 * A hanging lantern whose glass glows.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {number=} k Size.
 */
export function lantern(m, p, k = 1) {
  rod(m, [p[0], p[1] + 0.6 * k, p[2]], [p[0], p[1] + 0.25 * k, p[2]], 0.04 * k, 0.04 * k, 3, 'dark');
  rod(m, [p[0], p[1] + 0.18 * k, p[2]], [p[0], p[1] + 0.34 * k, p[2]], 0.36 * k, 0.06 * k, 6, 'dark');
  rod(m, [p[0], p[1] - 0.26 * k, p[2]], [p[0], p[1] - 0.18 * k, p[2]], 0.3 * k, 0.3 * k, 6, 'dark');
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 1) / 6) * Math.PI * 2;
    const Q = (ang, z) => [p[0] + Math.cos(ang) * 0.14 * k, p[1] + z * k, p[2] + Math.sin(ang) * 0.14 * k];
    quadT(m, Q(a0, -0.18), Q(a1, -0.18), Q(a1, 0.18), Q(a0, 0.18), 'glow', lin('#ffb850'), GLOW);
  }
}

/**
 * A litter bin: an iron drum with brass hoops and a lid.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
export function bin(m, u, v) {
  const p = PG(u, v, -0.05);
  drum(m, p, 0.3, 0.32, 0.9, 8, 'iron', lin('#3a5a4a'));
  drum(m, [p[0], p[1] + 0.9, p[2]], 0.34, 0.2, 0.15, 8, 'iron', lin('#2a3a34'), 'iron');
  drum(m, [p[0], p[1] + 0.25, p[2]], 0.33, 0.33, 0.06, 8, 'brass');
  drum(m, [p[0], p[1] + 0.7, p[2]], 0.33, 0.33, 0.06, 8, 'brass');
  fileTrunk(...M(u, v), 0.35);
}

/**
 * A round sign on a wall: a disc of 12 sides with the painted face, a dark
 * rim behind it.
 * @param {!Object} m
 * @param {!Array<number>} c Frame point at the wall.
 * @param {!Array<number>} n Outward normal.
 * @param {number} z Middle height.
 * @param {number} rad
 * @param {string} tile
 */
export function disc(m, c, n, z, rad, tile) {
  const d = [-n[1], n[0]];
  const k = 12;
  const out = 0.12;
  // seen from outside d runs to the left, so -d to the right
  const Q = (a, rr, o) => P(c[0] - d[0] * Math.cos(a) * rr + n[0] * o, c[1] - d[1] * Math.cos(a) * rr + n[1] * o, z + Math.sin(a) * rr);
  for (let i = 0; i < k; i++) {
    const a0 = (i / k) * Math.PI * 2;
    const a1 = ((i + 1) / k) * Math.PI * 2;
    poly(
      m,
      [Q(0, 0, out), Q(a0, rad, out), Q(a1, rad, out)],
      [
        uvIn(tile, 0.5, 0.5),
        uvIn(tile, 0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2),
        uvIn(tile, 0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2),
      ],
      WHITE,
      1.05,
    );
    quadT(m, Q(a0, rad, 0.03), Q(a1, rad, 0.03), Q(a1, rad, out), Q(a0, rad, out), 'dark', WHITE, 1);
  }
}
