// Furniture, displays and mannequins for the shop floor.

import {WHITE, drum, lin, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {vary} from '../village-kit.js';
import {fileTrunk} from '../../world.js';
import {A, M, G, P, PG} from './site.js';
import {cube, all, upright} from './shapes.js';
import {BACK_V} from './store-plan.js';

/**
 * A bench of planks on iron feet, along a direction in the frame.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} turn Angle in the frame the seat runs along.
 */
export function bench(m, u, v, turn) {
  const g = G(u, v);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  cube(m, u, v, g + 0.42, 0.9, 0.22, 0.08, all('woodLight', 'planks'), WHITE, turn);
  cube(m, u - s * 0.2, v + c * 0.2, g + 0.5, 0.9, 0.04, 0.45, all('woodLight'), WHITE, turn);
  for (const k of [-0.7, 0.7]) {
    cube(m, u + c * k, v + s * k, g - 0.1, 0.05, 0.22, 0.55, all('iron'), lin('#2a2c30'), turn);
  }
  fileTrunk(...M(u, v), 0.6);
}

/**
 * A few figures on a small dais, side by side.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {!Array<string>} kinds
 * @param {number} face
 * @param {number=} size
 */
export function group(m, u, v, kinds, face, size = 1) {
  const top = dais(m, u, v, 0.6 + kinds.length * 0.45);
  const c = Math.cos(face);
  const sn = Math.sin(face);
  kinds.forEach((kind, i) => {
    const k = (i - (kinds.length - 1) / 2) * 0.95;
    mannequin(m, u - sn * k, v + c * k, kind, face + k * 0.2, top, size);
  });
}

/**
 * The tailor's corner (Murk alters what it sells): a long cutting table
 * with a bolt of cloth, shears and spools, a sewing machine of brass and
 * iron, two dress forms with pinned work and a wall of thread.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {function(): number} r
 */
export function tailor(m, u, v, r) {
  const g = G(u, v);
  cube(m, u, v, g, 2.2, 0.7, 0.9, all('wood', 'planks'), lin('#c09868'));
  // cloth laid out, shears, spools
  cube(m, u - 0.6, v, g + 0.9, 1.0, 0.55, 0.02, all('cloth'), lin('#3a6ab0'));
  rod(m, P(u + 1.0, v - 0.4, g + 0.98), P(u + 1.0, v + 0.4, g + 0.98), 0.18, 0.18, 6, 'cloth', lin('#c83a3a'));
  for (let k = 0; k < 5; k++) {
    drum(
      m,
      P(u + 1.5 + (k % 2) * 0.2, v - 0.5 + k * 0.22, g + 0.9),
      0.06,
      0.06,
      0.12,
      6,
      'cloth',
      lin(['#e8c040', '#3a7a4a', '#f0f0f0', '#7a3a7a', '#2a2a2a'][k]),
      'woodLight',
    );
  }
  rod(m, P(u + 0.2, v + 0.2, g + 0.92), P(u + 0.55, v + 0.35, g + 0.92), 0.04, 0.02, 3, 'chrome');
  // the sewing machine: an iron arm on a brass bed with a wheel
  const su = u - 1.6;
  cube(m, su, v - 0.1, g + 0.9, 0.35, 0.18, 0.08, all('brass'));
  cube(m, su + 0.2, v - 0.1, g + 0.98, 0.07, 0.1, 0.35, all('iron'), lin('#1a1a1a'));
  cube(m, su - 0.05, v - 0.1, g + 1.26, 0.3, 0.08, 0.08, all('iron'), lin('#1a1a1a'));
  rod(m, P(su - 0.3, v - 0.1, g + 1.04), P(su - 0.3, v - 0.1, g + 1.26), 0.03, 0.03, 3, 'chrome');
  rod(m, P(su + 0.3, v + 0.02, g + 1.15), P(su + 0.3, v + 0.06, g + 1.15), 0.3, 0.3, 8, 'brass');
  // dress forms with pinned work, a wall of thread behind
  mannequin(m, u - 0.8, v - 1.6, 'gown', Math.PI / 2);
  mannequin(m, u + 0.8, v - 1.6, 'dirndl', Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const p = PG(u - 1.2 + k * 1.2, BACK_V + 0.25, 1.2);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 5; i++) {
        drum(
          m,
          [p[0] + (i - 2) * 0.16 * Math.cos(A), p[1] + j * 0.22, p[2] + (i - 2) * 0.16 * Math.sin(A)],
          0.05,
          0.05,
          0.12,
          5,
          'cloth',
          vary(['#c83a3a', '#2a4a8a', '#e8c040', '#3a7a4a', '#f0ece4', '#7a3a7a'][(i + j * 2 + k) % 6], r, 0.2),
        );
      }
    }
  }
  for (const du of [-1.4, 0, 1.4]) {
    fileTrunk(...M(u + du, v), 0.8);
  }
}

/**
 * A round rack: a ring of clothes round a chrome pole.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} tile
 */
export function roundRack(m, u, v, tile) {
  const g = G(u, v);
  const n = 8;
  const rad = 0.75;
  const Q = (a, rr, z) => P(u + Math.cos(a) * rr, v + Math.sin(a) * rr, g + z);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2;
    const a1 = ((k + 1) / n) * Math.PI * 2;
    const s0 = (k % 4) / 4;
    quadT(m, Q(a0, rad + 0.2, 0.35), Q(a1, rad + 0.2, 0.35), Q(a1, rad, 1.42), Q(a0, rad, 1.42), tile, WHITE, 0.95, [s0, 0, s0 + 0.25, 1]);
    poly(
      m,
      [Q(a0, rad, 1.42), Q(a1, rad, 1.42), Q(0, 0, 1.5)],
      [uvIn(tile, s0, 0.9), uvIn(tile, s0 + 0.25, 0.9), uvIn(tile, s0 + 0.12, 1)],
      WHITE,
      1,
    );
  }
  rod(m, Q(0, 0, 0), Q(0, 0, 1.6), 0.06, 0.06, 4, 'chrome');
  drum(m, Q(0, 0, 0), 0.4, 0.35, 0.05, 6, 'chrome');
  spike(m, Q(0, 0, 1.6), [0, 1, 0], 0.15, 0.08, 'brass');
  fileTrunk(...M(u, v), 0.9);
}

/**
 * A shelf island: two faces of shelves with boots, shoe boxes and hats, a
 * plank top; or a low round one under figures.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} turn
 * @param {boolean=} low
 */
export function gondola(m, u, v, turn, low = false) {
  const g = G(u, v);
  if (low) {
    drum(m, PG(u, v, -0.05), 0.7, 0.7, 0.75, 8, 'wallShelf', WHITE, 'planks');
    fileTrunk(...M(u, v), 0.8);
    return;
  }
  cube(m, u, v, g - 0.05, 1.2, 0.4, 1.7, ['woodDark', 'woodDark', 'shoeShelf', 'shoeShelf', 'planks'], lin('#d8b888'), turn);
  for (const du of [-0.8, 0, 0.8]) {
    fileTrunk(...M(u + du, v), 0.5);
  }
}

/**
 * A clothes rack: a chrome rail on two T-feet, the clothes hanging from it.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} tile
 * @param {number} turn
 * @param {number=} size
 */
export function rack(m, u, v, tile, turn, size = 1) {
  const g = G(u, v);
  const c = Math.cos(turn);
  const sn = Math.sin(turn);
  const hu = 1.0 * size;
  const h = 1.5 * size;
  cube(
    m,
    u,
    v,
    g + h - 1.1 * size,
    hu,
    0.24,
    1.05 * size,
    [[tile, 0, 0, 0.12, 1], [tile, 0.88, 0, 1, 1], tile, tile, 'rackTop'],
    WHITE,
    turn,
  );
  rod(m, P(u - c * (hu + 0.1), v - sn * (hu + 0.1), g + h), P(u + c * (hu + 0.1), v + sn * (hu + 0.1), g + h), 0.05, 0.05, 4, 'chrome');
  for (const k of [-1, 1]) {
    const pu = u + c * (hu + 0.1) * k;
    const pv = v + sn * (hu + 0.1) * k;
    rod(m, P(pu, pv, g), P(pu, pv, g + h), 0.05, 0.05, 4, 'chrome');
    rod(m, P(pu - sn * 0.35, pv + c * 0.35, g + 0.03), P(pu + sn * 0.35, pv - c * 0.35, g + 0.03), 0.05, 0.05, 4, 'chrome');
  }
}

/**
 * A table of dark wood with stacks of folded clothes on it.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
export function table(m, u, v) {
  const g = G(u, v);
  cube(m, u, v, g, 0.85, 0.5, 0.78, all('wood', 'planks'), lin('#a07850'));
  cube(m, u, v, g + 0.78, 0.8, 0.42, 0.24, [['folded', 0, 0, 0.5, 1], ['folded', 0.5, 0, 1, 1], 'folded', 'folded', 'folded']);
  fileTrunk(...M(u, v), 0.7);
}

/**
 * A round dais of wood for figures.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} rad
 * @return {number} The height of its top.
 */
export function dais(m, u, v, rad) {
  const p = PG(u, v, -0.1);
  drum(m, p, rad, rad, 0.4, 12, 'wood', WHITE, 'planks');
  drum(m, [p[0], p[1] + 0.34, p[2]], rad + 0.05, rad + 0.05, 0.06, 12, 'brass');
  fileTrunk(...M(u, v), rad * 0.8);
  return p[1] + 0.4;
}

/**
 * A mannequin of wood on a stand, dressed: a Dirndl, Lederhosen, a tabard
 * over mail, or a white gown.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} kind
 * @param {number} face Angle in the frame it looks along.
 * @param {?number=} foot Height it stands on, else the ground.
 * @param {number=} size
 */
export function mannequin(m, u, v, kind, face, foot = null, size = 1) {
  const g0 = foot === null ? G(u, v) : foot;
  const c = Math.cos(face);
  const sn = Math.sin(face);
  // f forward, sd sideways
  const k = size;
  const Q = (f, sd, z) => P(u + (c * f - sn * sd) * k, v + (sn * f + c * sd) * k, g0 + z * k);
  const box = (f, sd, z, hf, hs, h, tile, tint) =>
    cube(m, u + (c * f - sn * sd) * k, v + (sn * f + c * sd) * k, g0 + z * k, hf * k, hs * k, h * k, all(tile), tint, face);
  const dr = (p, r0, r1, h, n, tile, tint = WHITE, top = null) => drum(m, p, r0 * k, r1 * k, h * k, n, tile, tint, top);
  const skin = lin('#d8b48a');
  dr(Q(0, 0, 0), 0.25, 0.25, 0.05, 6, 'woodDark');
  rod(m, Q(0, 0, 0.05), Q(0, 0, 0.9), 0.05, 0.05, 4, 'woodDark');
  rod(m, Q(0, 0, 1.45), Q(0, 0, 1.55), 0.1, 0.1, 4, 'white', skin);
  rod(m, Q(0, 0, 1.55), Q(0, 0, 1.8), 0.22, 0.18, 6, 'white', skin);
  switch (kind) {
    case 'dirndl':
      dr(Q(0, 0, 0.35), 0.42, 0.2, 0.6, 8, 'cloth', lin('#c8302a'));
      box(0.13, 0, 0.45, 0.03, 0.16, 0.5, 'cloth', lin('#3a6ab0'));
      box(0, 0, 0.95, 0.11, 0.17, 0.32, 'cloth', lin('#2a6a3a'));
      box(0, 0, 1.22, 0.12, 0.2, 0.22, 'white', lin('#f4f0e8'));
      for (const sd of [-0.24, 0.24]) {
        rod(m, Q(0, sd, 1.4), Q(0.08, sd * 1.1, 1.0), 0.08, 0.06, 4, 'white', lin('#f4f0e8'));
      }
      break;
    case 'leder':
      box(0, 0, 0.82, 0.12, 0.19, 0.6, 'cloth', lin('#d84a3a'));
      box(0, 0, 0.55, 0.13, 0.2, 0.32, 'leather', WHITE);
      for (const sd of [-0.1, 0.1]) {
        rod(m, Q(0, sd, 0.05), Q(0, sd, 0.55), 0.09, 0.09, 4, 'white', lin('#e8dcc4'));
      }
      for (const sd of [-0.26, 0.26]) {
        rod(m, Q(0, sd, 1.38), Q(0.06, sd * 1.1, 0.95), 0.08, 0.06, 4, 'cloth', lin('#d84a3a'));
      }
      dr(Q(0, 0, 1.78), 0.2, 0.2, 0.03, 8, 'cloth', lin('#2a5a2a'));
      dr(Q(0, 0, 1.8), 0.12, 0.1, 0.13, 8, 'cloth', lin('#2a5a2a'), 'cloth');
      break;
    case 'tabard':
      box(0, 0, 0.4, 0.13, 0.21, 1.05, 'mail', lin('#c8ccd4'));
      box(0, 0, 0.3, 0.15, 0.17, 1.12, 'cloth', lin(Math.round(u) % 2 ? '#2a4a9a' : '#9a2a2a'));
      for (const sd of [-0.27, 0.27]) {
        dr(Q(0, sd, 1.3), 0.15, 0.06, 0.16, 6, 'iron', lin('#b8bcc4'));
        rod(m, Q(0, sd, 1.32), Q(0.06, sd * 1.1, 0.95), 0.08, 0.07, 4, 'mail', lin('#c8ccd4'));
      }
      break;
    default:
      dr(Q(0, 0, 0.05), 0.6, 0.22, 0.95, 10, 'cloth', lin('#f8f6f2'));
      box(0, 0, 0.95, 0.11, 0.17, 0.48, 'cloth', lin('#f8f6f2'));
      dr(Q(0, 0, 1.55), 0.3, 0.12, 0.4, 6, 'white', lin('#ffffff'));
  }
  fileTrunk(...M(u, v), 0.3);
}

/**
 * A tall mirror in a gilt frame on feet.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} face Angle in the frame of the way it looks.
 */
export function mirrorStand(m, u, v, face) {
  const g = G(u, v);
  const c = Math.cos(face);
  const sn = Math.sin(face);
  cube(m, u, v, g, 0.06, 0.55, 2.1, all('brass'), WHITE, face);
  const f = 0.075;
  // seen from the front (along the face), the left lies at +90°
  upright(
    m,
    [u + c * f - sn * 0.5, v + sn * f + c * 0.5],
    [u + c * f + sn * 0.5, v + sn * f - c * 0.5],
    g + 0.05,
    g + 2.05,
    'mirror',
    WHITE,
    1.1,
  );
  fileTrunk(...M(u, v), 0.4);
}

/**
 * A changing booth: two wooden walls, a curtain on a brass rod.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
export function booth(m, u, v) {
  const g = G(u, v);
  for (const du of [-1.05, 1.05]) {
    cube(m, u + du, v, g, 0.05, 1.0, 2.3, all('wood', 'woodDark'), lin('#c8a070'));
  }
  upright(m, [u - 1.0, v + 1.0], [u + 1.0, v + 1.0], g + 0.15, g + 2.2, 'curtain');
  rod(m, P(u - 1.05, v + 1.02, g + 2.25), P(u + 1.05, v + 1.02, g + 2.25), 0.05, 0.05, 4, 'brass');
  fileTrunk(...M(u, v), 1.0);
}

/**
 * The till by the door: a counter with the logo, a brass till, a bowl.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
export function till(m, u, v) {
  const g = G(u, v);
  cube(m, u, v, g, 1.8, 0.5, 1.0, ['wood', 'wood', 'counter', 'counter', 'planks'], lin('#b08860'));
  cube(m, u + 0.6, v - 0.1, g + 1.0, 0.25, 0.2, 0.25, all('brass', 'dark'));
  cube(m, u - 0.8, v - 0.1, g + 1.0, 0.3, 0.2, 0.06, all('folded'));
  drum(m, P(u - 0.1, v, g + 1.0), 0.15, 0.2, 0.12, 8, 'brass', WHITE, 'cloth');
  for (const du of [-1.2, 0, 1.2]) {
    fileTrunk(...M(u + du, v), 0.55);
  }
}
