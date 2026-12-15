import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, quadT, rod, spike} from '../house-mesh.js';
import {TEAL} from '../murk-paint.js';
import {bar, flat, outline, wall} from '../village-kit.js';
import {fileTrunk, groundAt} from '../../world.js';
import {M, G, P, PG, grow, own, boxOf} from './site.js';
import {cube, all, upright, pave, bin} from './shapes.js';

/**
 * The Tankautomat of ELO: the green canopy with the red stripe and the
 * plate, two white columns, the island with two goblin pumps and the card
 * machine, the price pylon, placards, the kiosk and four chargers.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed filling station.
 * @param {?Object} kioskBuilding
 * @return {?Array<number>} Paving rectangle to leave clear in the car park.
 */
export function buildFuel(s, r, b, kioskBuilding) {
  if (!b) {
    return null;
  }
  const {u, v, hu, hv} = boxOf(b);
  const g = G(u, v);
  const zc = g + 4.05;
  const zt = zc + 0.9;
  const o = 0.1;
  // the fascia all round, read from outside
  const C = [
    [u - hu - o, v + hv + o],
    [u + hu + o, v + hv + o],
    [u + hu + o, v - hv - o],
    [u - hu - o, v - hv - o],
  ];
  for (let i = 0; i < 4; i++) {
    const a = C[i];
    const c = C[(i + 1) % 4];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.round(len / 3));
    for (let k = 0; k < n; k++) {
      const p0 = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
      const p1 = [a[0] + ((c[0] - a[0]) * (k + 1)) / n, a[1] + ((c[1] - a[1]) * (k + 1)) / n];
      upright(s.main, p0, p1, zc, zt, 'eloFascia', WHITE, i % 2 ? 0.9 : 1);
    }
  }
  const R = C.map(([uu, vv]) => P(uu, vv, zt - 0.05));
  quadT(s.main, R[0], R[1], R[2], R[3], 'roofFlat', lin('#a8a8a4'), 1);
  const U = C.map(([uu, vv]) => P(uu, vv, zc + 0.02));
  quadT(s.main, U[3], U[2], U[1], U[0], 'canopyUnder', WHITE, 0.9);
  for (const du of [-4, -1.3, 1.3, 4]) {
    for (const dv of [-2, 2]) {
      const [pu, pv] = [u + du, v + dv];
      quadT(
        s.detail,
        P(pu - 0.3, pv + 0.3, zc - 0.03),
        P(pu + 0.3, pv + 0.3, zc - 0.03),
        P(pu + 0.3, pv - 0.3, zc - 0.03),
        P(pu - 0.3, pv - 0.3, zc - 0.03),
        'glow',
        lin('#fff4e0'),
        GLOW,
      );
    }
  }
  // the ELO plate at the west end of both long sides, standing proud
  for (const side of [1, -1]) {
    const vv = v + side * (hv + o + 0.06);
    const a = side > 0 ? [u - hu + 0.1, vv] : [u - hu + 2.7, vv];
    const c = side > 0 ? [u - hu + 2.7, vv] : [u - hu + 0.1, vv];
    upright(s.main, a, c, zc - 0.1, zt + 0.35, 'eloLogo', WHITE, 1.05);
  }
  // the island: a kerbed plinth with columns, pumps and the card machine
  cube(s.main, u, v, g - 0.1, hu - 1.2, 0.75, 0.28, ['hazard', 'hazard', 'kerb', 'kerb', 'paveGrey']);
  const zi = g + 0.18;
  for (const du of [-3.4, 3.4]) {
    cube(s.main, u + du, v, zi, 0.24, 0.24, zc - zi, all('white'), lin('#f4f2ee'));
    cube(s.detail, u + du, v, zi, 0.3, 0.3, 0.4, all('plinth'));
    cube(s.detail, u + du, v, zi + 1.2, 0.27, 0.27, 0.12, all('brass'));
    cube(s.detail, u + du, v, zc - 0.4, 0.27, 0.27, 0.12, all('brass'));
    upright(s.detail, [u + du - 0.22, v + 0.25], [u + du + 0.22, v + 0.25], zi + 1.4, zi + 1.95, 'placard');
  }
  for (const du of [-1.7, 1.8]) {
    pump(s, u + du, v, zi);
  }
  automat(s, u, v, zi);
  pylon(s, u - hu - 3.5, v + 5.5);
  for (const du of [-9, -6.5]) {
    const g0 = G(u + du, v + 7.2);
    for (const k of [-0.5, 0.5]) {
      rod(s.detail, PG(u + du + k, v + 7.2, -0.2), PG(u + du + k, v + 7.2, 1.85), 0.05, 0.05, 4, 'iron');
    }
    upright(s.detail, [u + du - 0.6, v + 7.25], [u + du + 0.6, v + 7.25], g0 + 0.35, g0 + 1.85, 'placard');
  }
  const paving = [u - hu - 1, v - hv - 1, u + hu + 1, v + hv + 1];
  pave(s.ground, ...paving, 'paveGrey', '#c8c4bc', r, 2.5, 2.5, 0.07);
  // only the island blocks the hero: the canopy is filed with walls round it
  own(b, zt, [
    [
      [u - hu + 1.2, v - 0.75],
      [u + hu - 1.2, v - 0.75],
      [u + hu - 1.2, v + 0.75],
      [u - hu + 1.2, v + 0.75],
      [u - hu + 1.2, v - 0.75],
    ],
  ]);
  for (const [cu, cv] of [
    [-57, 86.5],
    [-54, 86.5],
    [-57, 91.5],
    [-54, 91.5],
  ]) {
    charger(s, cu, cv);
  }
  kiosk(s, r, kioskBuilding);
  grow(s, [
    [u - hu - 6, v - hv - 4],
    [u + hu + 4, v + hv + 8],
    [-58, 85],
  ]);
  return paving;
}

/**
 * A fuel pump as a goblin would build it: the steel cabinet with the ELO
 * panel on both faces, a riveted brass tank on top with glowing gauges,
 * hoses to nozzles in holsters.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {number} z
 */
function pump(s, u, v, z) {
  cube(s.main, u, v, z, 0.48, 0.3, 2.0, ['chrome', 'chrome', 'pump', 'pump', 'chrome']);
  rod(s.main, P(u - 0.42, v, z + 2.25), P(u + 0.42, v, z + 2.25), 0.5, 0.5, 8, 'brass');
  for (const k of [-0.25, 0.25]) {
    rod(s.detail, P(u + k - 0.03, v, z + 2.25), P(u + k + 0.03, v, z + 2.25), 0.54, 0.54, 8, 'iron', lin('#3a3a3a'));
  }
  for (const side of [1, -1]) {
    const gp = P(u, v + side * 0.27, z + 2.13);
    drum(s.detail, gp, 0.12, 0.12, 0.24, 6, 'glow', lin('#80ffb0'));
    const h0 = P(u + 0.5, v + side * 0.15, z + 1.7);
    const h1 = P(u + 0.75, v + side * 0.5, z + 0.9);
    const h2 = P(u + 0.52, v + side * 0.32, z + 1.25);
    rod(s.detail, h0, h1, 0.06, 0.06, 4, 'rubber');
    rod(s.detail, h1, h2, 0.06, 0.06, 4, 'rubber');
    cube(s.detail, u + 0.52, v + side * 0.32, z + 1.15, 0.06, 0.08, 0.25, all('brass'));
    quadT(
      s.detail,
      P(u - 0.3, v + side * 0.31, z + 1.62),
      P(u + 0.3, v + side * 0.31, z + 1.62),
      P(u + 0.3, v + side * 0.31, z + 1.85),
      P(u - 0.3, v + side * 0.31, z + 1.85),
      'glow',
      lin('#ffb040'),
      GLOW,
    );
  }
  spike(s.detail, P(u, v, z + 2.5), [0, 1, 0], 0.35, 0.1, 'brass');
}

/**
 * The card machine of the Tankautomat between the pumps, an amber lamp on
 * top.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {number} z
 */
function automat(s, u, v, z) {
  cube(s.main, u, v, z, 0.42, 0.32, 1.75, ['white', 'white', 'tankAuto', 'tankAuto', 'white'], lin('#ecebe6'));
  cube(s.detail, u, v, z + 1.75, 0.46, 0.36, 0.08, all('brass'));
  drum(s.detail, P(u, v, z + 1.83), 0.12, 0.1, 0.2, 6, 'glow', lin('#ffa020'), 'glow');
}

/**
 * The price pylon: a tall board on two posts, the prices on both faces.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function pylon(s, u, v) {
  const g = G(u, v);
  for (const du of [-0.7, 0.7]) {
    cube(s.main, u + du, v, g - 0.2, 0.1, 0.1, 5.4, all('iron'), lin('#2a5a2a'));
  }
  const z0 = g + 1.0;
  const z1 = g + 5.4;
  upright(s.main, [u - 0.8, v + 0.12], [u + 0.8, v + 0.12], z0, z1, 'prices', WHITE, 1.05);
  upright(s.main, [u + 0.8, v - 0.12], [u - 0.8, v - 0.12], z0, z1, 'prices', WHITE, 1.05);
  cube(s.main, u, v, z1, 0.85, 0.15, 0.15, all('brass'));
  cube(s.detail, u, v, g - 0.1, 1.0, 0.35, 0.4, all('plinth'));
  fileTrunk(...M(u, v), 0.9);
}

/**
 * A charger for carts: a slim pillar with a glowing teal panel and a cable.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function charger(s, u, v) {
  const g = G(u, v);
  cube(s.detail, u, v, g - 0.1, 0.4, 0.4, 0.15, all('kerb'));
  cube(s.main, u, v, g, 0.2, 0.14, 1.6, all('white', 'iron'), lin('#e8eaec'));
  for (const side of [1, -1]) {
    const f = v + side * 0.16;
    quadT(
      s.detail,
      P(u - side * 0.12, f, g + 1.1),
      P(u + side * 0.12, f, g + 1.1),
      P(u + side * 0.12, f, g + 1.45),
      P(u - side * 0.12, f, g + 1.45),
      'glow',
      lin('#40e0f0'),
      GLOW,
    );
  }
  cube(s.detail, u, v, g + 1.6, 0.24, 0.18, 0.12, all('white'), lin(TEAL));
  rod(s.detail, P(u + 0.2, v + 0.05, g + 1.0), P(u + 0.35, v + 0.1, g + 0.6), 0.05, 0.05, 4, 'rubber');
  rod(s.detail, P(u + 0.35, v + 0.1, g + 0.6), P(u + 0.22, v + 0.1, g + 0.3), 0.05, 0.05, 4, 'rubber');
  spike(s.detail, P(u, v, g + 1.6), [0, 1, 0], 0.25, 0.08, 'brass');
  fileTrunk(...M(u, v), 0.35);
}

/**
 * The kiosk of the station: a small plastered house under a flat roof of
 * rusty sheet, a steel door, the ELO plate, an air post beside.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b
 */
function kiosk(s, r, b) {
  if (!b) {
    return;
  }
  const q = outline(b.p);
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, y] of q) {
    lo = Math.min(lo, groundAt(x, y));
    hi = Math.max(hi, groundAt(x, y));
  }
  const z = hi + 3.1;
  for (let i = 0; i < q.length; i++) {
    const A0 = q[i];
    const B0 = q[(i + 1) % q.length];
    const len = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]);
    wall(
      s.main,
      A0,
      B0,
      lo - 0.3,
      z,
      z,
      len / Math.max(1, Math.round(len / 2.5)),
      z - lo + 0.3,
      (c, k, nc) => (len > 4 && c === nc - 1 ? 'rollDoor' : 'panel'),
      lin('#e8e2d4'),
    );
  }
  flat(s.main, q, z, 'roofFlat', '#8a5a3a', r, 3, 0.85);
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.15, y], 0.2, 'woodDark');
  }
  const {u, v, hu, hv} = boxOf(b);
  upright(s.main, [u - hu - 0.08, v - 0.9], [u - hu - 0.08, v + 0.9], z - 1.0, z - 0.1, 'eloLogo', WHITE, 1);
  const ap = [u - hu - 1.2, v - hv + 0.8];
  cube(s.detail, ap[0], ap[1], G(...ap), 0.2, 0.2, 1.4, all('white', 'iron'), lin('#3a7ad8'));
  rod(s.detail, PG(ap[0] + 0.2, ap[1], 1.2), PG(ap[0] + 0.45, ap[1] + 0.2, 0.5), 0.05, 0.05, 4, 'rubber');
  fileTrunk(...M(...ap), 0.3);
  bin(s.detail, u - hu - 1.2, v + hv - 0.5);
  own(b, z);
}
