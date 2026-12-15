// The Murk store exterior, including both porches, the loading bay and café terrace.

import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {FRAME, TEAL} from '../murk-paint.js';
import {bar, flat, wall} from '../village-kit.js';
import {fileTrunk} from '../../world.js';
import {A, M, G, P, PG, grow} from './site.js';
import {cube, all, upright, pave, kerb, bush, lantern, bin, disc} from './shapes.js';
import {HALL, ANNEX, PORCH, CORNER, storeLevels, registerStore} from './store-plan.js';
import {rack} from './fixtures.js';
import {furnish} from './interior.js';

// The oriels, from the notches of the outline: the middle at the wall and
// the outward normal.
const ORIELS = [
  [11.73, 18.3, 0, 1],
  [4.24, 18.3, 0, 1],
  [-10.74, 18.3, 0, 1],
  [-18.23, 18.3, 0, 1],
  [-33.12, 18.3, 0, 1],
  [-37.45, 13.48, -1, 0],
  [-37.45, 5.14, -1, 0],
  [47.27, 34.1, 0, 1],
  [41.03, 34.1, 0, 1],
  [34.76, 34.1, 0, 1],
  [28.48, 34.1, 0, 1],
  [24.9, 29.75, -1, 0],
];
const ORIEL_TILES = ['orielDirndl', 'orielLeder', 'orielTabard', 'orielGown'];
// Rooflights, read off the aerial photo.
const DOMES = [
  [-34, -21],
  [-25, -21],
  [-16, -21],
  [-6.5, -21],
  [5, -21],
  [14, -21],
  [23, -21],
  [-8, -9.5],
  [7, -9.5],
  [-33, -4.5],
  [-20, -4.5],
  [-7, -4.5],
  [7, -4.5],
  [18, -4.5],
  [31, -4.5],
  [-33, 8],
  [-20, 8],
  [-7, 8],
  [6, 8],
  [19, 8],
  [31, 8],
  [-2, -36],
  [0.5, -28],
  [43, 0],
  [43, 10],
  [33, 25],
  [44, 25],
];

/**
 * A wall of the store from a to b in the frame, outside on the side n,
 * cut into precast panels from a base aligned to the panel joints, a stone
 * plinth along its foot and the teal cornice under its top.
 * @param {!Object} s
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} n Outward normal in the frame.
 * @param {number} zBase Floor level the joints line up with.
 * @param {number} z0 Bottom of the panels here (an opening below).
 * @param {number} top
 * @param {boolean} plinthed
 */
function storeWall(s, a, b, n, zBase, z0, top, plinthed) {
  // outside must lie to the right of A→B for wall()
  const d = [b[0] - a[0], b[1] - a[1]];
  const [A0, B0] = d[1] * n[0] - d[0] * n[1] > 0 ? [a, b] : [b, a];
  const len = Math.hypot(d[0], d[1]);
  let lo = Infinity;
  for (let t = 0; t <= 1; t += 0.1) {
    lo = Math.min(lo, G(a[0] + d[0] * t, a[1] + d[1] * t));
  }
  // the first joint below the ground (or the lintel over an opening)
  const start = z0 > zBase + 0.5 ? z0 : zBase + 2.5 * Math.floor((lo - 0.35 - zBase) / 2.5);
  const cols = Math.max(1, Math.round(len / 5));
  wall(
    s.main,
    M(...A0),
    M(...B0),
    start,
    top,
    top,
    len / cols,
    2.5,
    (c, k) => (start + k * 2.5 < lo + 0.6 ? 'panelFoot' : 'panel'),
    lin('#f4f2ee'),
  );
  // the cornice, a little proud, its ends overlapping at the corners
  const e = [(B0[0] - A0[0]) / len, (B0[1] - A0[1]) / len];
  const A1 = [A0[0] - e[0] * 0.12, A0[1] - e[1] * 0.12];
  const B1 = [B0[0] + e[0] * 0.12, B0[1] + e[1] * 0.12];
  wall(s.main, M(...A1), M(...B1), top - 0.72, top, top, 5, 0.72, () => 'cornice', WHITE, 0.1);
  bar(
    s.main,
    P(A1[0] + n[0] * 0.05, A1[1] + n[1] * 0.05, top + 0.08),
    P(B1[0] + n[0] * 0.05, B1[1] + n[1] * 0.05, top + 0.08),
    0.32,
    'white',
    lin('#d8d6d0'),
  );
  if (!plinthed) {
    return;
  }
  // wooden corbels under the cornice, their backs 2 cm off the wall (on it, they flicker)
  for (let t = 1.25; t < len - 0.5; t += 2.5) {
    const c = [A0[0] + e[0] * t, A0[1] + e[1] * t];
    const tn = Math.atan2(n[1], n[0]);
    cube(s.detail, c[0] + n[0] * 0.2, c[1] + n[1] * 0.2, top - 1.15, 0.18, 0.07, 0.45, all('woodDark'), WHITE, tn);
    cube(s.detail, c[0] + n[0] * 0.12, c[1] + n[1] * 0.12, top - 1.45, 0.1, 0.07, 0.3, all('woodDark'), WHITE, tn);
  }
  const np = Math.max(1, Math.round(len / 2.5));
  for (let k = 0; k < np; k++) {
    const t0 = k / np;
    const t1 = (k + 1) / np;
    const p0 = [A0[0] + (B0[0] - A0[0]) * t0 + n[0] * 0.07, A0[1] + (B0[1] - A0[1]) * t0 + n[1] * 0.07];
    const p1 = [A0[0] + (B0[0] - A0[0]) * t1 + n[0] * 0.07, A0[1] + (B0[1] - A0[1]) * t1 + n[1] * 0.07];
    const g0 = G(...p0);
    const g1 = G(...p1);
    // read from outside: B0 lies on the left
    quadT(s.main, P(...p1, g1 - 0.3), P(...p0, g0 - 0.3), P(...p0, g0 + 0.55), P(...p1, g1 + 0.55), 'plinth', lin('#9a9892'), 0.9);
  }
}

/**
 * The walls of the store: the hall, the annex, the strips of the hall
 * above the annex, the openings behind the porches, stone quoins.
 * @param {!Object} s
 * @param {!Object} L Levels.
 */
function storeWalls(s, L) {
  const {base, top, annex} = L;
  const porchTop = base + 3.45;
  const W = (a, b, n, z0, t, pl = true) => storeWall(s, a, b, n, base, z0, t, pl);
  W([-37.45, 18.3], [-7.55, 18.3], [0, 1], base, top);
  W([-7.55, 18.3], [1.05, 18.3], [0, 1], porchTop, top, false);
  W([1.05, 18.3], [17.08, 18.3], [0, 1], base, top);
  W([17.08, 18.3], [24.9, 18.3], [0, 1], porchTop, top, false);
  W([24.9, 18.3], [38.6, 18.3], [0, 1], annex, top, false);
  W([-37.45, -32.85], [-37.45, 18.3], [-1, 0], base, top);
  W([-37.45, -32.85], [-6.84, -32.85], [0, -1], base, top);
  W([-6.84, -38.5], [-6.84, -32.85], [-1, 0], base, top);
  W([-6.84, -38.5], [8.31, -38.5], [0, -1], base, top);
  W([8.31, -38.5], [8.31, -38], [1, 0], base, top);
  W([8.31, -38], [38.6, -38], [0, -1], base, top);
  W([38.6, -38], [38.6, -7.45], [1, 0], base, top);
  W([38.6, -7.45], [38.6, 18.3], [1, 0], annex, top, false);
  W([24.9, 18.3], [24.9, 26.3], [-1, 0], porchTop, annex, false);
  W([24.9, 26.3], [24.9, 34.1], [-1, 0], base, annex);
  W([24.9, 34.1], [50.9, 34.1], [0, 1], base, annex);
  W([50.9, -7.45], [50.9, 34.1], [1, 0], base, annex);
  W([38.6, -7.45], [50.9, -7.45], [0, -1], base, annex);
  for (const [u, v, t] of [
    [-37.45, 18.3, top],
    [-37.45, -32.85, top],
    [38.6, -38, top],
    [8.31, -38.5, top],
    [-6.84, -38.5, top],
    [50.9, 34.1, annex],
    [50.9, -7.45, annex],
    [24.9, 34.1, annex],
  ]) {
    bar(s.main, PG(u, v, -0.3), P(u, v, t - 0.7), 0.62, 'plinth', lin('#b8b4aa'));
  }
}

/**
 * A V-shaped oriel standing out of the wall: two faces of teal-framed glass
 * with a figure in the display window, a teal hood with a gilt finial.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {!Array<number>} n Outward normal.
 * @param {string} tile
 */
function oriel(s, u, v, n, tile) {
  // d runs to the left seen from outside
  const d = [-n[1], n[0]];
  const W = 1.25;
  const D = 0.6;
  const Lf = [u + d[0] * W, v + d[1] * W];
  const Rt = [u - d[0] * W, v - d[1] * W];
  const T = [u + n[0] * D, v + n[1] * D];
  const g = Math.min(G(...Lf), G(...T), G(...Rt));
  const z0 = g + 0.4;
  const z1 = z0 + 7.0;
  upright(s.main, Lf, T, z0, z1, tile, WHITE, 0.95);
  upright(s.main, T, Rt, z0, z1, tile, WHITE, 0.95);
  upright(s.main, Lf, T, g - 0.3, z0, 'plinth', lin('#9a9892'), 0.85);
  upright(s.main, T, Rt, g - 0.3, z0, 'plinth', lin('#9a9892'), 0.85);
  for (const [a, b] of [
    [Lf, T],
    [T, Rt],
  ]) {
    bar(
      s.main,
      P(a[0] + n[0] * 0.05, a[1] + n[1] * 0.05, z0 - 0.02),
      P(b[0] + n[0] * 0.05, b[1] + n[1] * 0.05, z0 - 0.02),
      0.2,
      'plinth',
      lin('#b8b4aa'),
    );
  }
  // the hood: two sloped faces meeting at a ridge from the tip to the wall
  const o = 0.18;
  const Lo = [Lf[0] + d[0] * o, Lf[1] + d[1] * o];
  const Ro = [Rt[0] - d[0] * o, Rt[1] - d[1] * o];
  const To = [T[0] + n[0] * o, T[1] + n[1] * o];
  const apex = P(u + n[0] * 0.05, v + n[1] * 0.05, z1 + 1.35);
  const tip = P(To[0], To[1], z1 + 0.85);
  const teal = lin(TEAL);
  poly(
    s.main,
    [P(...Lo, z1 - 0.05), P(...To, z1 - 0.05), tip, apex],
    [uvIn('cap', 0, 0), uvIn('cap', 1, 0), uvIn('cap', 1, 0.8), uvIn('cap', 0, 1)],
    teal,
    1,
  );
  poly(
    s.main,
    [P(...To, z1 - 0.05), P(...Ro, z1 - 0.05), apex, tip],
    [uvIn('cap', 0, 0), uvIn('cap', 1, 0), uvIn('cap', 1, 1), uvIn('cap', 0, 0.8)],
    teal,
    0.9,
  );
  rod(s.main, P(...Lo, z1 - 0.02), P(...To, z1 - 0.02), 0.09, 0.09, 4, 'white');
  rod(s.main, P(...To, z1 - 0.02), P(...Ro, z1 - 0.02), 0.09, 0.09, 4, 'white');
  rod(s.main, P(...To, z1 - 0.02), tip, 0.07, 0.07, 4, 'white');
  spike(s.detail, [tip[0], tip[1] - 0.05, tip[2]], [0, 1, 0], 0.6, 0.12, 'brass');
  for (const p of [Lf, T, Rt]) {
    rod(
      s.detail,
      P(p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, z0),
      P(p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, z1),
      0.1,
      0.1,
      4,
      'white',
      lin(FRAME),
    );
  }
}

/**
 * A glass porch with gables along its front: teal frames, glass walls, a
 * pair of sliding doors in one bay, glass roofs and gilt finials.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} front Frame points along the front, left
 *     to right seen from outside.
 * @param {!Array<!Array<!Array<number>>>} sides Frame segments of the side
 *     walls.
 * @param {number} base
 * @param {number} eave
 * @param {number} gables
 * @param {number} door Which gable bay has the doors.
 * @param {number} rise
 */
function porch(s, front, sides, base, eave, gables, door, rise) {
  const [a, b] = front;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [-d[1], d[0]];
  const w = len / gables;
  const At = t => [a[0] + d[0] * t, a[1] + d[1] * t];
  const frameT = lin(FRAME);
  for (let k = 0; k < gables; k++) {
    const p0 = At(k * w);
    const p1 = At((k + 1) * w);
    const g = Math.min(G(...p0), G(...p1));
    upright(s.main, p0, p1, Math.min(g - 0.2, base), eave, k === door ? 'porchDoor' : 'porch', WHITE, 1, [0, 0, 1, 1]);
    // the gable: a glass triangle and two glass slopes back to the wall
    const mid = At((k + 0.5) * w);
    const top = P(mid[0] + n[0] * 0.02, mid[1] + n[1] * 0.02, eave + rise);
    poly(s.up, [P(...p0, eave), P(...p1, eave), top], [uvIn('porch', 0, 0.68), uvIn('porch', 1, 0.68), uvIn('porch', 0.5, 0.98)], WHITE, 1);
    const back = 2.2;
    const q0 = [p0[0] - n[0] * back, p0[1] - n[1] * back];
    const q1 = [p1[0] - n[0] * back, p1[1] - n[1] * back];
    const mb = [mid[0] - n[0] * back, mid[1] - n[1] * back];
    const o = 0.15;
    const E0 = P(p0[0] + n[0] * o - d[0] * o, p0[1] + n[1] * o - d[1] * o, eave - 0.06);
    const E1 = P(p1[0] + n[0] * o + d[0] * o, p1[1] + n[1] * o + d[1] * o, eave - 0.06);
    const R0 = P(mid[0] + n[0] * o, mid[1] + n[1] * o, eave + rise);
    const R1 = P(...mb, eave + rise);
    quadT(s.up, E0, P(...q0, eave - 0.06), R1, R0, 'glassRoof', WHITE, 1);
    quadT(s.up, P(...q1, eave - 0.06), E1, R0, R1, 'glassRoof', WHITE, 0.92);
    rod(s.up, R0, R1, 0.12, 0.12, 4, 'white', frameT);
    rod(s.up, E0, R0, 0.1, 0.1, 4, 'white', frameT);
    rod(s.up, E1, R0, 0.1, 0.1, 4, 'white', frameT);
    spike(s.detail, [R0[0], R0[1] + 0.05, R0[2]], [0, 1, 0], 0.7, 0.14, 'brass');
    rod(
      s.main,
      P(p0[0] + n[0] * 0.04, p0[1] + n[1] * 0.04, base - 0.2),
      P(p0[0] + n[0] * 0.04, p0[1] + n[1] * 0.04, eave),
      0.16,
      0.16,
      4,
      'white',
      frameT,
    );
  }
  rod(
    s.main,
    P(b[0] + n[0] * 0.04, b[1] + n[1] * 0.04, base - 0.2),
    P(b[0] + n[0] * 0.04, b[1] + n[1] * 0.04, eave),
    0.16,
    0.16,
    4,
    'white',
    frameT,
  );
  bar(s.main, P(...a, eave - 0.05), P(...b, eave - 0.05), 0.18, 'white');
  for (const [p, q] of sides) {
    upright(s.main, p, q, base - 0.3, eave, 'porch', WHITE, 0.9);
    rod(s.main, P(...p, base - 0.2), P(...p, eave), 0.16, 0.16, 4, 'white', frameT);
    bar(s.main, P(...p, eave - 0.05), P(...q, eave - 0.05), 0.18, 'white');
  }
}

/**
 * The flat roofs of the store with their rooflights, the glass lantern over
 * the middle of the hall and the plant on the annex.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function storeRoofs(s, L, r) {
  const {top, annex} = L;
  flat(
    s.up,
    HALL.map(p => M(...p)),
    top - 0.05,
    'roofFlat',
    '#e4e2dc',
    r,
    6,
    0.9,
  );
  flat(
    s.up,
    ANNEX.map(p => M(...p)),
    annex - 0.05,
    'roofFlat',
    '#d8d6d0',
    r,
    6,
    0.9,
  );
  for (const [u, v] of DOMES) {
    const z = v > 18.3 || u > 38.6 ? annex : top;
    cube(s.up, u, v, z - 0.05, 0.55, 0.8, 0.35, ['white', 'white', 'white', 'white', 'dome'], lin('#c8ccce'));
  }
  // the glass lantern: a hipped roof of glass on a low curb
  const [u0, v0, u1, v1] = [-0.5, -13, 3.5, -1];
  cube(s.up, (u0 + u1) / 2, (v0 + v1) / 2, top - 0.05, (u1 - u0) / 2, (v1 - v0) / 2, 0.5, all('white'), lin('#e0e0dc'));
  const z = top + 0.45;
  const rise = 1.6;
  const um = (u0 + u1) / 2;
  const R0 = P(um, v0 + 2, z + rise);
  const R1 = P(um, v1 - 2, z + rise);
  const C = [P(u0, v0, z), P(u1, v0, z), P(u1, v1, z), P(u0, v1, z)];
  const frameT = lin(FRAME);
  quadT(s.up, C[3], C[0], R0, R1, 'glassRoof', WHITE, 1);
  quadT(s.up, C[1], C[2], R1, R0, 'glassRoof', WHITE, 0.9);
  poly(s.up, [C[0], C[1], R0], [uvIn('glassRoof', 0, 0), uvIn('glassRoof', 1, 0), uvIn('glassRoof', 0.5, 1)], WHITE, 0.95);
  poly(s.up, [C[2], C[3], R1], [uvIn('glassRoof', 0, 0), uvIn('glassRoof', 1, 0), uvIn('glassRoof', 0.5, 1)], WHITE, 0.95);
  rod(s.up, R0, R1, 0.14, 0.14, 4, 'white', frameT);
  for (const [c, rr] of [
    [C[0], R0],
    [C[1], R0],
    [C[2], R1],
    [C[3], R1],
  ]) {
    rod(s.up, c, rr, 0.12, 0.12, 4, 'white', frameT);
  }
  spike(s.up, R0, [0, 1, 0], 0.9, 0.16, 'brass');
  spike(s.up, R1, [0, 1, 0], 0.9, 0.16, 'brass');
  // the plant on the annex: boxes with fans
  for (const [u, v, hu, hv, h] of [
    [44, 4, 2.2, 1.4, 1.4],
    [44.5, -3, 1.6, 1.2, 1.1],
    [30, 28, 1.4, 1.0, 0.9],
  ]) {
    cube(s.up, u, v, annex - 0.05, hu, hv, h, ['panel', 'panel', 'panel', 'panel', 'iron'], lin('#c8c8c4'));
    drum(s.up, P(u, v, annex + h - 0.05), 0.55, 0.55, 0.12, 8, 'iron', lin('#3a3a3a'), 'dark');
  }
  // a stair house and a flue on the hall
  cube(s.up, -30, -28, top - 0.05, 1.6, 1.8, 2.2, ['panel', 'panel', 'panel', 'panel', 'roofFlat']);
  rod(s.up, P(-28, -10, top - 0.05), P(-28, -10, top + 2.2), 0.45, 0.4, 8, 'chrome');
}

/**
 * A banner hanging from a rod off the wall, its foot cut in a swallowtail.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {!Array<number>} n
 * @param {number} z Top.
 */
function hangBanner(s, u, v, n, z) {
  const d = [-n[1], n[0]];
  const w = 0.55;
  const h = 3.6;
  const c = [u + n[0] * 0.25, v + n[1] * 0.25];
  const Lp = [c[0] + d[0] * w, c[1] + d[1] * w];
  const Rp = [c[0] - d[0] * w, c[1] - d[1] * w];
  upright(s.detail, Lp, Rp, z - h, z, 'banner', WHITE, 1, [0, 0.2, 1, 1]);
  // the point over the banner's foot, a centimetre in front of it (in its plane, it flickers)
  const F1 = q => [q[0] + n[0] * 0.01, q[1] + n[1] * 0.01];
  poly(
    s.detail,
    [P(...F1(Lp), z - h), P(...F1(Rp), z - h), P(...F1(c), z - h + 0.5)],
    [uvIn('banner', 0, 0.2), uvIn('banner', 1, 0.2), uvIn('banner', 0.5, 0.05)],
    WHITE,
    1,
  );
  poly(
    s.detail,
    [P(...Lp, z - h), P(...c, z - h + 0.5), P(...Lp, z - h - 0.6)],
    [uvIn('banner', 0, 0.2), uvIn('banner', 0.5, 0.05), uvIn('banner', 0, 0)],
    WHITE,
    1,
  );
  poly(
    s.detail,
    [P(...c, z - h + 0.5), P(...Rp, z - h), P(...Rp, z - h - 0.6)],
    [uvIn('banner', 0.5, 0.05), uvIn('banner', 1, 0.2), uvIn('banner', 1, 0)],
    WHITE,
    1,
  );
  rod(
    s.detail,
    P(Lp[0] + d[0] * 0.15, Lp[1] + d[1] * 0.15, z + 0.05),
    P(Rp[0] - d[0] * 0.15, Rp[1] - d[1] * 0.15, z + 0.05),
    0.08,
    0.08,
    6,
    'brass',
  );
  for (const p of [Lp, Rp]) {
    rod(s.detail, P(p[0] - n[0] * 0.25, p[1] - n[1] * 0.25, z + 0.3), P(...p, z + 0.05), 0.04, 0.04, 3, 'dark');
  }
}

/**
 * The lettering, the poster, the banners, lanterns, the diamond window,
 * the round signs, the terrace and the beds along the front.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function storeDress(s, L, r) {
  const {base, top, annex} = L;
  // MURK over the main porch, 9 m wide
  const zs = base + 7.7;
  upright(s.main, [-7.75, 18.36], [1.25, 18.36], zs - 1.125, zs + 1.125, 'signMurk', lin('#f4f2ee'), 1);
  // the poster in its frame of tubes, standing off the wall
  const pu = -25.67;
  const pv = 18.75;
  const [z0, z1] = [base + 1.6, base + 8.4];
  upright(s.main, [pu - 1.7, pv + 0.05], [pu + 1.7, pv + 0.05], z0, z1, 'poster', WHITE, 1);
  const fr = [
    [pu - 1.85, z0 - 0.15],
    [pu + 1.85, z0 - 0.15],
    [pu + 1.85, z1 + 0.15],
    [pu - 1.85, z1 + 0.15],
  ];
  for (let i = 0; i < 4; i++) {
    const [ua, za] = fr[i];
    const [ub, zb] = fr[(i + 1) % 4];
    rod(s.main, P(ua, pv + 0.1, za), P(ub, pv + 0.1, zb), 0.11, 0.11, 4, 'chrome');
  }
  for (const u of [pu - 1.85, pu + 1.85]) {
    for (const z of [z0, (z0 + z1) / 2, z1]) {
      rod(s.detail, P(u, pv + 0.1, z), P(u, 18.32, z), 0.09, 0.09, 6, 'chrome');
    }
  }
  for (const u of [pu - 1.1, pu + 1.1]) {
    cube(s.detail, u, pv + 0.55, z1 + 0.15, 0.15, 0.2, 0.25, all('iron'), lin('#2a2a2a'));
    quadT(
      s.detail,
      P(u - 0.12, pv + 0.76, z1 + 0.17),
      P(u + 0.12, pv + 0.76, z1 + 0.17),
      P(u + 0.12, pv + 0.76, z1 + 0.38),
      P(u - 0.12, pv + 0.76, z1 + 0.38),
      'glow',
      WHITE,
      GLOW,
    );
    rod(s.detail, P(u, pv + 0.35, z1 + 0.27), P(u, pv + 0.1, z1 + 0.15), 0.06, 0.06, 4, 'iron');
  }
  // banners of the house between the oriels, hung under the cornice
  for (const [u, v, n] of [
    [-14.5, 18.3, [0, 1]],
    [-29.4, 18.3, [0, 1]],
    [8.0, 18.3, [0, 1]],
    [31.6, 34.1, [0, 1]],
    [44.15, 34.1, [0, 1]],
    [-37.45, 9.3, [-1, 0]],
  ]) {
    hangBanner(s, u, v, n, (v > 30 ? annex : top) - 0.85);
  }
  // lanterns beside the porches and along the annex
  for (const [u, v] of [
    [-8.3, 18.3],
    [1.8, 18.3],
    [26.2, 34.1],
    [37.9, 34.1],
    [44.9, 34.1],
  ]) {
    lantern(s.detail, P(u, v + 0.45, base + 3.0));
    bar(s.detail, P(u, v + 0.02, base + 3.62), P(u, v + 0.48, base + 3.62), 0.06, 'iron');
  }
  // the diamond window above the corner porch
  const dz = base + 6.0;
  const du = 21;
  const k = 0.75;
  poly(
    s.main,
    [P(du, 18.36, dz - k), P(du + k, 18.36, dz), P(du, 18.36, dz + k), P(du - k, 18.36, dz)],
    [uvIn('porch', 0.5, 0.1), uvIn('porch', 0.9, 0.5), uvIn('porch', 0.5, 0.9), uvIn('porch', 0.1, 0.5)],
    WHITE,
    1,
  );
  const dk = [
    [du, dz - k - 0.1],
    [du + k + 0.1, dz],
    [du, dz + k + 0.1],
    [du - k - 0.1, dz],
  ];
  for (let i = 0; i < 4; i++) {
    rod(s.main, P(dk[i][0], 18.4, dk[i][1]), P(dk[(i + 1) % 4][0], 18.4, dk[(i + 1) % 4][1]), 0.12, 0.12, 4, 'white', lin(FRAME));
  }
  // the café's round sign up on the corner of the annex, the logo on the ends
  disc(s.main, [48.6, 34.1], [0, 1], annex - 1.55, 1.05, 'signBack');
  disc(s.main, [24.9, 31.4], [-1, 0], annex - 1.55, 0.9, 'signBack');
  disc(s.main, [-37.45, -10], [-1, 0], top - 2.4, 1.6, 'logo');
  disc(s.main, [50.9, 12], [1, 0], annex - 2.4, 1.5, 'logo');
  terrace(s, r);
  entrance(s, L, r);
  loading(s, L, r);
  // beds of shrubs along the front, clear of the doors
  for (const [u0, u1] of [
    [-37, -9],
    [2.5, 16.5],
    [26, 49.5],
  ]) {
    const v0 = u0 > 20 ? 34.15 : 18.35;
    pave(s.ground, u0, v0, u1, v0 + 0.9, 'mulch', '#ffffff', r, 2.5, 0.9, 0.1);
    kerb(s.detail, [u0, v0 + 0.95], [u1, v0 + 0.95], 0.2);
    for (let u = u0 + 0.7; u < u1 - 0.5; u += 1.2 + r() * 0.6) {
      if (ORIELS.some(([ou, ov]) => Math.abs(ou - u) < 1.5 && Math.abs(ov - v0) < 1) || Math.abs(u + 25.67) < 2.2) {
        continue;
      }
      bush(s.detail, PG(u, v0 + 0.45), 0.5 + r() * 0.2, 0.8 + r() * 0.5, r() < 0.3 ? '#a8c060' : '#80b048', r);
    }
  }
  for (const [u, v] of [
    [-9.2, 23.4],
    [2.6, 23.4],
    [16.2, 21.6],
  ]) {
    bin(s.detail, u, v);
  }
}

/**
 * Before the main porch: the hanging sign of the house on an iron arm, a
 * rack of bargains, a handcart with bolts of cloth.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function entrance(s, L, r) {
  const {base} = L;
  const z = base + 3.25;
  const iron = lin('#2a2420');
  rod(s.detail, P(-7.55, 22.75, z), P(-9.25, 22.75, z), 0.09, 0.09, 4, 'iron', iron);
  rod(s.detail, P(-7.55, 22.75, z - 0.7), P(-8.2, 22.75, z), 0.05, 0.05, 4, 'iron', iron);
  spike(s.detail, P(-9.25, 22.75, z), [-Math.cos(A), 0, -Math.sin(A)], 0.25, 0.1, 'brass');
  const [su, sv, sz] = [-8.4, 22.75, z - 0.7];
  for (const du of [-0.45, 0.45]) {
    rod(s.detail, P(su + du, sv, z), P(su + du, sv, sz + 0.41), 0.03, 0.03, 3, 'dark');
  }
  upright(s.detail, [su - 0.55, sv + 0.04], [su + 0.55, sv + 0.04], sz - 0.41, sz + 0.41, 'hangSign', WHITE, 1.05);
  upright(s.detail, [su + 0.55, sv - 0.04], [su - 0.55, sv - 0.04], sz - 0.41, sz + 0.41, 'hangSign', WHITE, 1.05);
  cube(s.detail, su, sv, sz - 0.41, 0.56, 0.04, 0.82, ['dark', 'dark', null, null, 'dark']);
  // bargains on a rack, the cart of cloth
  rack(s.detail, -8.5, 20.4, 'rackMixed', Math.PI / 2);
  fileTrunk(...M(-8.5, 20.4), 0.6);
  fileTrunk(...M(-8.5, 21.4), 0.6);
  const cu = 1.8;
  const cv = 20.9;
  const g = G(cu, cv);
  cube(s.detail, cu, cv, g + 0.45, 0.48, 0.85, 0.12, all('planks'), lin('#b08860'));
  for (const side of [-1, 1]) {
    cube(s.detail, cu + side * 0.46, cv, g + 0.57, 0.03, 0.85, 0.18, all('woodDark'));
    rod(s.detail, P(cu + side * 0.5, cv + 0.25, g + 0.33), P(cu + side * 0.56, cv + 0.25, g + 0.33), 0.66, 0.66, 8, 'woodDark');
  }
  rod(s.detail, P(cu - 0.3, cv - 0.85, g + 0.55), P(cu - 0.35, cv - 1.5, g + 0.75), 0.06, 0.06, 4, 'wood');
  rod(s.detail, P(cu + 0.3, cv - 0.85, g + 0.55), P(cu + 0.35, cv - 1.5, g + 0.75), 0.06, 0.06, 4, 'wood');
  const bolts = ['#c83a3a', '#2a6a5a', '#e8d8a0', '#3a5aa8', '#7a3a7a', '#d89030', '#f0ece4'];
  for (let k = 0; k < 7; k++) {
    const row = k < 4 ? 0 : 1;
    const dv = row ? (k - 5) * 0.4 : (k - 1.5) * 0.4;
    const zz = g + 0.7 + row * 0.2;
    rod(s.detail, P(cu - 0.42, cv + dv, zz), P(cu + 0.42, cv + dv, zz), 0.2, 0.2, 6, 'cloth', lin(bolts[k]));
  }
  fileTrunk(...M(cu, cv), 0.7);
  fileTrunk(...M(cu, cv - 0.8), 0.6);
  void r;
}

/**
 * The working sides: roller doors for the goods on the east and the back,
 * an apron of asphalt before the east ones, the lane on the west.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function loading(s, L, r) {
  const doors = [
    [38.6, -28, 1, 0],
    [38.6, -19.5, 1, 0],
    [22, -38, 0, -1],
    [30, -38, 0, -1],
  ];
  for (const [u, v, nu, nv] of doors) {
    const d = [-nv, nu];
    const g = G(u + nu, v + nv);
    const L0 = [u + nu * 0.06 + d[0] * 1.8, v + nv * 0.06 + d[1] * 1.8];
    const R0 = [u + nu * 0.06 - d[0] * 1.8, v + nv * 0.06 - d[1] * 1.8];
    upright(s.main, L0, R0, g - 0.2, g + 3.8, 'rollDoor', lin('#a8b0b4'), 0.95, [0, 0, 2, 2]);
    for (const p of [L0, R0]) {
      bar(s.detail, P(p[0] + nu * 0.08, p[1] + nv * 0.08, g - 0.2), P(p[0] + nu * 0.08, p[1] + nv * 0.08, g + 4.0), 0.22, 'hazard');
    }
    cube(
      s.detail,
      u + nu * 0.4,
      v + nv * 0.4,
      g + 4.0,
      Math.abs(nv) * 2.1 + 0.4 * Math.abs(nu),
      Math.abs(nu) * 2.1 + 0.4 * Math.abs(nv),
      0.25,
      all('iron'),
      lin('#3a3c40'),
    );
  }
  pave(s.ground, 38.6, -36, 47.5, -8, 'asphalt', '#ffffff', r, 2.5, 2.5, 0.05);
  pave(s.ground, -45, -6, -37.5, 18.4, 'asphalt', '#ffffff', r, 2.5, 2.44, 0.05);
  void L;
}

/**
 * The terrace of the café before the annex: pavers, tables under red
 * parasols, chairs, planters and a board with the cakes of the day.
 * @param {!Object} s
 * @param {function(): number} r
 */
function terrace(s, r) {
  pave(s.ground, 25, 35.05, 50.5, 39.5, 'paveGrey', '#d8d0c4', r, 2.5, 2.2, 0.08);
  for (const u of [28.5, 34.5, 40.5, 46.5]) {
    const v = 37.2;
    const p = PG(u, v);
    rod(s.detail, [p[0], p[1] - 0.1, p[2]], [p[0], p[1] + 2.9, p[2]], 0.08, 0.08, 4, 'woodLight');
    // the parasol: eight panels of red cloth
    const n = 8;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + 0.2;
      const a1 = ((k + 1) / n) * Math.PI * 2 + 0.2;
      const Q = (a, rr, z) => [p[0] + Math.cos(a) * rr, p[1] + z, p[2] + Math.sin(a) * rr];
      poly(
        s.main,
        [Q(a0, 1.7, 2.2), Q(a1, 1.7, 2.2), Q(0, 0, 2.85)],
        [uvIn('parasol', 0, 0), uvIn('parasol', 1, 0), uvIn('parasol', 0.5, 1)],
        WHITE,
        k % 2 ? 1 : 0.88,
      );
    }
    drum(s.detail, p, 0.08, 0.08, 0.72, 4, 'iron', lin('#2a2a2a'));
    drum(s.detail, [p[0], p[1] + 0.72, p[2]], 0.45, 0.45, 0.05, 8, 'white', lin('#e8e4dc'), 'white');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.6;
      const cu = u + Math.cos(a) * 0.85;
      const cv = v + Math.sin(a) * 0.85;
      cube(s.detail, cu, cv, G(cu, cv) + 0.42, 0.2, 0.2, 0.05, all('wood'), WHITE, a);
      cube(s.detail, cu + Math.cos(a) * 0.2, cv + Math.sin(a) * 0.2, G(cu, cv) + 0.42, 0.03, 0.2, 0.45, all('wood'), WHITE, a);
    }
    fileTrunk(...M(u, v), 0.9);
  }
  for (const u of [25.6, 49.8]) {
    cube(s.detail, u, 37.2, G(u, 37.2) - 0.1, 0.4, 1.0, 0.6, all('wood', 'mulch'));
    bush(s.detail, PG(u, 36.7, 0.5), 0.35, 0.8, '#78a840', r);
    bush(s.detail, PG(u, 37.7, 0.5), 0.35, 0.7, '#98c050', r);
    fileTrunk(...M(u, 37.2), 0.6);
  }
  const bp = [37.5, 34.9];
  const g = G(...bp);
  quadT(
    s.detail,
    P(bp[0] - 0.4, bp[1] + 0.05, g),
    P(bp[0] + 0.4, bp[1] + 0.05, g),
    P(bp[0] + 0.35, bp[1] + 0.35, g + 1.1),
    P(bp[0] - 0.35, bp[1] + 0.35, g + 1.1),
    'deptCafe',
    WHITE,
    1,
  );
}

/**
 * The Bekleidungshaus: walls, oriels, porches, roofs, signs; filed as a
 * house you walk into through either porch.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed building.
 * @return {?Object} The walkable store.
 */
export function buildStore(s, r, b) {
  if (!b) {
    return null;
  }
  const L = storeLevels();
  storeWalls(s, L);
  ORIELS.forEach(([u, v, nu, nv], i) => oriel(s, u, v, [nu, nv], ORIEL_TILES[i % ORIEL_TILES.length]));
  const porchEave = L.base + 3.45;
  // the main porch: three gables, the doors in the middle one
  porch(
    s,
    [
      [-7.55, 22.7],
      [1.05, 22.7],
    ],
    [
      [
        [-7.55, 18.3],
        [-7.55, 22.7],
      ],
      [
        [1.05, 22.7],
        [1.05, 18.3],
      ],
    ],
    L.base,
    porchEave,
    3,
    1,
    1.3,
  );
  // the corner porch: three small gables along the slant, doors in the middle
  porch(
    s,
    [
      [17.08, 20.23],
      [22.65, 25.88],
    ],
    [
      [
        [17.08, 18.3],
        [17.08, 20.23],
      ],
      [
        [22.65, 25.88],
        [24.9, 26.3],
      ],
    ],
    L.base,
    L.base + 3.3,
    3,
    1,
    0.95,
  );
  flat(
    s.up,
    PORCH.map(p => M(...p)),
    porchEave + 0.02,
    'glassRoof',
    '#ffffff',
    r,
    3,
    0.95,
  );
  flat(
    s.up,
    CORNER.map(p => M(...p)),
    L.base + 3.32,
    'glassRoof',
    '#ffffff',
    r,
    3,
    0.95,
  );
  storeRoofs(s, L, r);
  storeDress(s, L, r);
  const store = registerStore(b, s, L);
  furnish(s, L, r);
  grow(s, [...HALL, ...ANNEX, [-40, 40], [53, 40]]);
  return store;
}
