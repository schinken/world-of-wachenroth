import {fileTrunk, groundAt} from '../../world.js';
import {WHITE, lin, quadT, rod} from '../house-mesh.js';
import {cover} from '../village-kit.js';
import {forklift, siteMixer} from './machines.js';
import {mark, tracks} from './markings.js';
import {lStone, pallet, pipes} from './precast.js';
import {BLUE, at3, cub, flood, foot, off, signPost} from './shapes.js';

/**
 * The depot yard: a grid of block pallets in foil and rows of paving,
 * kerbs and garden walls under the east crane, a forklift, the site mixer.
 * @param {!Object} ctx
 */
export function depotYard(ctx) {
  const a = (-15.5 * Math.PI) / 180;
  const F = (u, v) => off(1584, 1176, a, u, v);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4; j++) {
      for (const dv of [-0.55, 0.55]) {
        pallet(ctx, ...F(-4 + i * 2.6, -4.5 + j * 3.0 + dv), a, 'foil', 1 + (ctx.r() < 0.7 ? 1 : 0));
      }
    }
  }
  const kinds = [
    ['pavers', '#b86a4a'],
    ['pavers', '#7a7a80'],
    ['pavers', '#d4cfc4'],
    ['blocks', '#d8d4cc'],
    ['kerbs', '#d4d0c8'],
    ['blocks', '#e8e4d8'],
  ];
  for (let row = 0; row < 4; row++) {
    const [kind, hex] = kinds[(row * 2 + 1) % kinds.length];
    for (let k = 0; k < 7; k++) {
      const [kd, hx] = ctx.r() < 0.3 ? kinds[Math.floor(ctx.r() * kinds.length)] : [kind, hex];
      pallet(ctx, ...F(-22 + k * 1.35, -6 + row * 3), a, kd, 1 + (ctx.r() < 0.5 ? 1 : 0), lin(hx));
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 6; k++) {
      lStone(ctx, ...F(13 + row * 1.6, -6 + k * 1.05), a + Math.PI / 2, 0.8 + row * 0.4);
    }
  }
  // under the crane: rows of paving, blocks and kerbs, aisles between
  const G = (u, v) => off(1574, 1157, a, u, v);
  for (const v of [-1.6, 1.6, 4.8]) {
    for (let u = -26; u < 28; u += 1.3) {
      if (Math.abs(((u + 26) % 9.1) - 8.4) < 0.7) {
        continue;
      }
      const [kd, hx] = kinds[Math.floor(ctx.r() * kinds.length)];
      pallet(ctx, ...G(u, v), a, kd, 1 + (ctx.r() < 0.6 ? 1 : 0), lin(hx));
    }
  }
  forklift(ctx, ...F(-5.5, 8.5), a + Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    pipes(ctx, ...F(10 + k * 3.2, 9), a + Math.PI / 2, 0.5, 3);
  }
  siteMixer(ctx, 1538, 1172, a + Math.PI);
  for (const [u, v] of [
    [-8, 9.5],
    [-11, 9.5],
  ]) {
    pallet(ctx, ...F(u, v), a, 'empty', 1);
  }
  mark(ctx.marks, 'dust', ...F(-12, 0), a, 18, 10, 0.6);
  tracks(
    ctx.marks,
    [
      [1520, 1188],
      [1556, 1180],
      [1600, 1168],
      [1612, 1158],
    ],
    1.6,
    0.5,
  );
  mark(ctx.marks, 'slurry', 1536, 1170, 0.5, 4, 4);
  for (const [x, y, t, k] of [
    [1572, 1148, 'puddle2', 3.5],
    [1595, 1162, 'puddle', 3],
    [1560, 1186, 'oil', 1.5],
    [1576, 1185, 'oil', 1.2],
    [1588, 1150, 'cracks', 5],
    [1530, 1180, 'dust', 7],
  ]) {
    mark(ctx.marks, t, x, y, ctx.r() * 3, k, k * 0.75);
  }
}

/**
 * The drive in from the street: the gate, the weighbridge and its hut,
 * the barrier, signs, a sample garden of Röckelein's paving.
 * @param {!Object} ctx
 */
export function gate(ctx) {
  // the weighbridge on the drive along the east crane, the hut beside it
  const a = Math.atan2(1161 - 1144, 1520 - 1579);
  const wx = 1556;
  const wy = 1150.6;
  const L = 16;
  const W = 3.3;
  const z = Math.max(...[-1, 0, 1].map(k => groundAt(...off(wx, wy, a, (k * L) / 2, 0)))) + 0.07;
  cub(ctx.main, wx, wy, z - 0.37, a, L, W, 0.37, {side: 'conc', top: 'checker', st: [0, 0, 1, 0.1]});
  for (const s of [-1, 1]) {
    const [rx, ry] = off(wx, wy, a, s * (L / 2 + 0.8), 0);
    const Q = (u, v, h) => at3(rx, ry, a, u, v, h);
    const lo = groundAt(rx, ry) + 0.02;
    quadT(ctx.main, Q(-s * 0.8, -W / 2, z), Q(-s * 0.8, W / 2, z), Q(s * 0.8, W / 2, lo), Q(s * 0.8, -W / 2, lo), 'checker', WHITE, 0.9);
  }
  for (let k = -4; k <= 4; k++) {
    ctx.placement.hold(...off(wx, wy, a, k * 2, 0), 1.6);
  }
  // the hut beside it
  const [hx, hy] = off(wx, wy, a, -2, -W / 2 - 2.2);
  if (ctx.placement.take(hx, hy, a, 3.2, 2.6, {wall: 0.3})) {
    const g = foot(hx, hy, a, 3, 2.5) + 0.1;
    cub(ctx.main, hx, hy, g, a, 3.0, 2.4, 2.6, {side: 'hutWin', end: 'hutDoor', top: 'steel', tint: lin('#e8e4dc')});
    const Q = (u, v, h) => at3(hx, hy, a, u, v, g + h);
    quadT(ctx.main, Q(-1.8, -1.5, 2.95), Q(1.8, -1.5, 2.95), Q(1.8, 1.6, 2.6), Q(-1.8, 1.6, 2.6), 'corr', lin(BLUE), 0.95);
    signPost(ctx.main, ...off(hx, hy, a, 0, 1.25), a + Math.PI / 2, 'signWaage', 1.6, 0.8, 2.75, 0);
    flood(ctx.main, Q(1.2, 1.4, 2.5), a + Math.PI / 2, 0.3);
  }
  signPost(ctx.main, ...off(wx, wy, a, L / 2 + 1, -W / 2 - 0.9), a + Math.PI, 'display', 1.6, 0.4, 2.2, 2);
  const [bx, by] = off(wx, wy, a, -L / 2 - 1.5, -W / 2 - 0.6);
  if (ctx.placement.take(bx, by, 0, 0.6, 0.6, {wall: 0.2})) {
    const g = groundAt(bx, by);
    cub(ctx.main, bx, by, g, a, 0.4, 0.4, 1.1, {side: 'steel', tint: lin('#f0f0ec')});
    // the boom stands up: open
    rod(ctx.main, [bx, g + 1.0, by], [bx + 0.3, g + 5.0, by + 0.2], 0.1, 0.08, 4, 'redWhite');
  }
  signPost(ctx.main, 1604, 1131.5, -Math.PI * 0.75, 'signSpeed', 0.7, 0.7, 1.6);
  signPost(ctx.main, 1611.5, 1123.5, -Math.PI * 0.75, 'signSafety', 1.2, 1.2, 1.0, 2);
  signPost(ctx.main, 1611, 1110.5, -Math.PI * 0.75, 'signGate', 3.2, 0.8, 2.2, 2);
  // the gate: two sliding wings pushed open beside their posts
  const ga = Math.atan2(1113 - 1128, 1622 - 1607);
  for (const s of [-1, 1]) {
    const [px, py] = off(1619, 1116, ga, 0, s * 4.4);
    if (!ctx.placement.take(px, py, 0, 0.5, 0.5, {wall: 0})) {
      continue;
    }
    const g = groundAt(px, py);
    const blue = lin(BLUE);
    cub(ctx.main, px, py, g - 0.1, ga, 0.3, 0.3, 2.4, {side: 'steel', tint: blue});
    flood(ctx.main, [px, g + 2.45, py], ga + Math.PI / 2, 0.3);
    const L2 = 4;
    const wa = ga + (s * Math.PI) / 2;
    const Q = (u, h) => at3(px, py, wa, 0.3 + u, 0, g + h);
    rod(ctx.main, Q(0, 0.15), Q(L2, 0.15), 0.08, 0.08, 4, 'steel', blue);
    rod(ctx.main, Q(0, 1.9), Q(L2, 1.9), 0.08, 0.08, 4, 'steel', blue);
    for (let k = 0; k <= 16; k++) {
      rod(ctx.main, Q((k * L2) / 16, 0.15), Q((k * L2) / 16, 1.95), 0.035, 0.035, 3, 'steel', blue);
    }
    for (const u of [0.3, 0.3 + L2 / 2, 0.3 + L2]) {
      const [tx, ty] = off(px, py, wa, u, 0);
      ctx.placement.hold(tx, ty, 0.3);
      fileTrunk(tx, ty, 0.25);
    }
  }
  // the paved square by the street, Röckelein's own stones
  cover(
    ctx.ground,
    [
      [1592, 1106],
      [1608, 1104.5],
      [1614, 1110],
      [1612, 1121],
      [1605, 1130],
      [1598, 1129],
      [1590, 1118],
    ],
    'paversTop',
    '#d8d2c8',
    ctx.r,
    1.6,
    0.05,
  );
  sampleGarden(ctx, 1603, 1113, -0.05);
}

/**
 * A little garden of Röckelein's paving and walls by the street: squares
 * of paving, a curved wall of blocks.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 */
function sampleGarden(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 9, 6, {wall: 0.3, loose: true});
  if (!part) {
    return;
  }
  const g = groundAt(x, y);
  for (const [hex, u, v] of [
    ['#b86a4a', -3, -1.2],
    ['#5a5a5e', 0, -1.2],
    ['#d4cfc4', 3, -1.2],
    ['#a89070', -1.5, 1.6],
    ['#7a7a80', 1.5, 1.6],
  ]) {
    const [px, py] = off(x, y, a, u, v);
    const z =
      Math.max(
        ...[
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => groundAt(...off(px, py, a, i * 1.3, j * 1.2))),
      ) + 0.1;
    cub(part.near, px, py, z - 0.4, a, 2.6, 2.4, 0.4, {side: 'conc', noTop: true, st: [0, 0, 1, 0.2]});
    // the top in squares, so the stones keep their size
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const Q = (di, dj) => at3(px, py, a, -1.3 + ((i + di) * 2.6) / 3, -1.2 + ((j + dj) * 2.4) / 3, z);
        quadT(part.near, Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1), 'paversTop', lin(hex), 1);
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const t = -0.9 + (k / 8) * 1.8;
    const [px, py] = off(x, y, a, Math.sin(t) * 4.6, -Math.cos(t) * 2.5 - 0.3);
    cub(ctx.main, px, py, g - 0.1, a + t, 1.0, 0.3, 0.7, {side: 'blocks', top: 'conc', tint: lin('#c8b8a0'), st: [0, 0, 0.5, 0.4]});
    fileTrunk(px, py, 0.4);
  }
}
