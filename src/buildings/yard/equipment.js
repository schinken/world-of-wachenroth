import {fileTrunk, groundAt} from '../../world.js';
import {drum, lin, quadT, rod} from '../house-mesh.js';
import {BLUE, ORANGE, YELLOW, at3, cub, flood, foot, log, off, signPost} from './shapes.js';

/**
 * A wheelbarrow, its tub to tint.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the wheel points.
 * @param {string} hex
 */
export function barrow(m, x, y, a, hex) {
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const tint = lin(hex);
  const b = [
    [-0.35, -0.25],
    [0.25, -0.2],
    [0.25, 0.2],
    [-0.35, 0.25],
  ];
  const t = [
    [-0.6, -0.35],
    [0.55, -0.3],
    [0.55, 0.3],
    [-0.6, 0.35],
  ];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quadT(m, Q(...b[i], 0.35), Q(...b[j], 0.35), Q(...t[j], 0.65), Q(...t[i], 0.65), 'steel', tint, 0.85);
  }
  quadT(m, Q(...b[0], 0.35), Q(...b[1], 0.35), Q(...b[2], 0.35), Q(...b[3], 0.35), 'steel', tint, 0.6);
  quadT(m, Q(-0.55, -0.3, 0.6), Q(0.5, -0.26, 0.6), Q(0.5, 0.26, 0.6), Q(-0.55, 0.3, 0.6), 'heap', lin('#b8b4aa'), 0.9);
  log(m, Q(0.55, -0.06, 0.2), Q(0.55, 0.06, 0.2), 0.2, 10, 'tyre', 'hub');
  for (const v of [-0.25, 0.25]) {
    rod(m, Q(0.55, v * 0.3, 0.2), Q(-1.1, v, 0.5), 0.05, 0.05, 4, 'woodDark');
    rod(m, Q(-0.3, v, 0.35), Q(-0.35, v, 0), 0.04, 0.04, 4, 'iron');
  }
}

/**
 * A shovel, a broom or a rake from its blade to its grip.
 * @param {!Object} m
 * @param {!Array<number>} a Blade end.
 * @param {!Array<number>} b Grip.
 * @param {string} kind
 */
export function tool(m, a, b, kind) {
  rod(m, a, b, 0.045, 0.04, 4, 'woodDark');
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const u = d.map(v => v / l);
  const h = Math.hypot(u[0], u[2]);
  // across: level and square to the handle
  const side = h > 0.1 ? [-u[2] / h, 0, u[0] / h] : [1, 0, 0];
  const P = (s, t) => [a[0] + side[0] * s - u[0] * t, a[1] + side[1] * s - u[1] * t, a[2] + side[2] * s - u[2] * t];
  switch (kind) {
    case 'broom':
      rod(m, P(-0.22, 0.04), P(0.22, 0.04), 0.1, 0.1, 4, 'dark');
      break;
    case 'rake':
      rod(m, P(-0.25, 0), P(0.25, 0), 0.04, 0.04, 4, 'iron');
      break;
    default:
      quadT(m, P(-0.13, 0), P(0.13, 0), P(0.11, 0.3), P(-0.11, 0.3), 'steel', lin('#6a6c70'), 0.9);
  }
}

/**
 * A rack of tools against a wall: shovels, a broom, a rake, hard hats on
 * pegs, a vest; a wheelbarrow beside it.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall; the rack looks towards +v.
 * @return {boolean}
 */
export function toolRack(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 2.4, 0.8, {wall: 0.1});
  if (!part) {
    return false;
  }
  const m = part.near;
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const u of [-1.1, 1.1]) {
    rod(m, Q(u, -0.25, 0), Q(u, -0.25, 1.9), 0.1, 0.1, 4, 'woodDark');
  }
  for (const h of [0.5, 1.3, 1.8]) {
    rod(m, Q(-1.15, -0.2, h), Q(1.15, -0.2, h), 0.08, 0.08, 4, 'woodDark');
  }
  ['shovel', 'shovel', 'broom', 'rake', 'shovel'].forEach((k, i) => {
    const u = -0.9 + i * 0.32;
    tool(m, Q(u + 0.05, -0.05, 0.05), Q(u, -0.18, 1.85), k);
  });
  [YELLOW, '#f4f4f0', ORANGE, BLUE].forEach((hex, i) => {
    const u = 0.65 + (i % 2) * 0.32;
    const h = 1.42 + Math.floor(i / 2) * 0.32;
    const p = Q(u, -0.05, h);
    rod(m, Q(u, -0.2, h - 0.04), p, 0.03, 0.03, 3, 'iron');
    drum(m, p, 0.16, 0.05, 0.13, 8, 'plastic', lin(hex), 'plastic');
    drum(m, [p[0], p[1] - 0.01, p[2]], 0.2, 0.19, 0.02, 8, 'plastic', lin(hex));
  });
  // a hi-vis vest on a hook
  quadT(m, Q(-1.0, -0.12, 0.95), Q(-0.5, -0.12, 0.95), Q(-0.5, -0.12, 1.55), Q(-1.0, -0.12, 1.55), 'plastic', lin(ORANGE), 1);
  const [bx, by] = off(x, y, a, 2.4, 0.6);
  const barrowPart = ctx.placement.take(bx, by, a, 1.6, 0.8, {wall: 0.1, loose: true});
  if (barrowPart) {
    barrow(barrowPart.near, bx, by, a + 2.6, '#2a7a3a');
  }
  return true;
}

/**
 * A smoking shelter: a roof on posts, a bench, an ash stand, a bin, the
 * sign.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the bench; it faces +v.
 * @return {boolean}
 */
export function smokers(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 3.2, 2.2, {wall: 0.3, loose: true});
  if (!part) {
    return false;
  }
  const m = part.near;
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const [u, v] of [
    [-1.5, -0.9],
    [1.5, -0.9],
    [-1.5, 0.9],
    [1.5, 0.9],
  ]) {
    rod(ctx.main, Q(u, v, -0.1), Q(u, v, v < 0 ? 2.5 : 2.25), 0.1, 0.1, 4, 'steel', lin('#3a6a3a'));
    fileTrunk(...off(x, y, a, u, v), 0.12);
  }
  quadT(ctx.main, Q(-1.7, -1.1, 2.55), Q(1.7, -1.1, 2.55), Q(1.7, 1.15, 2.25), Q(-1.7, 1.15, 2.25), 'corr', lin('#4a8a4a'), 0.95);
  const [sx, sy] = off(x, y, a, 0, -0.55);
  cub(m, sx, sy, g + 0.42, a, 2.4, 0.4, 0.06, {side: 'planks', st: [0, 0, 1, 0.1]});
  const [rx, ry] = off(x, y, a, 0, -0.8);
  cub(m, rx, ry, g + 0.7, a, 2.4, 0.05, 0.35, {side: 'planks', st: [0, 0, 1, 0.3]});
  for (const u of [-1, 1]) {
    const [px, py] = off(x, y, a, u, -0.55);
    cub(m, px, py, g, a, 0.08, 0.4, 0.42, {side: 'iron'});
  }
  const [ax, ay] = off(x, y, a, 1.25, 0.3);
  drum(m, [ax, g, ay], 0.06, 0.06, 0.9, 6, 'steel', lin('#8a8c90'));
  drum(m, [ax, g + 0.9, ay], 0.16, 0.16, 0.18, 8, 'steel', lin('#8a8c90'), 'dark');
  const [cx, cy] = off(x, y, a, -1.25, 0.4);
  drum(m, [cx, g, cy], 0.28, 0.3, 0.9, 8, 'plastic', lin('#2a6a2a'), 'plastic');
  const [kx, ky] = off(x, y, a, 0.4, 0.4);
  cub(m, kx, ky, g, a + 0.3, 0.5, 0.4, 0.4, {side: 'planks', st: [0, 0, 0.4, 0.4]});
  drum(m, [kx, g + 0.4, ky], 0.05, 0.05, 0.1, 6, 'plastic', lin('#c8281c'), 'dark');
  signPost(m, ...off(x, y, a, 0, -1.0), a + Math.PI / 2, 'signSmoke', 0.9, 0.45, 1.5);
  return true;
}

/**
 * A site container office: corrugated walls to tint, a window, a door with
 * a step, a lamp over it.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along it; the door and window look towards +v.
 * @param {string} hex
 * @return {boolean}
 */
export function container(ctx, x, y, a, hex) {
  const part = ctx.placement.take(x, y, a, 6.1, 2.5, {wall: 0.3});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 6, 2.4) + 0.15;
  cub(ctx.main, x, y, g, a, 6.0, 2.4, 2.6, {side: 'corr', top: 'steel', tint: lin(hex), et: [0, 0, 0.5, 1]});
  for (const [u, v] of [
    [-2.9, -1.1],
    [2.9, -1.1],
    [2.9, 1.1],
    [-2.9, 1.1],
  ]) {
    const [px, py] = off(x, y, a, u, v);
    cub(ctx.main, px, py, g - 0.15, a, 0.22, 0.22, 2.8, {side: 'iron'});
  }
  const Q = (u, h) => at3(x, y, a, u, 1.22, g + h);
  quadT(part.near, Q(-2.3, 1.0), Q(-0.7, 1.0), Q(-0.7, 2.0), Q(-2.3, 2.0), 'glass');
  quadT(part.near, Q(-2.38, 0.92), Q(-0.62, 0.92), Q(-0.62, 0.98), Q(-2.38, 0.98), 'iron');
  quadT(part.near, Q(1.0, 0.0), Q(2.0, 0.0), Q(2.0, 2.1), Q(1.0, 2.1), 'hutDoor', lin('#f0f0ec'));
  const [sx, sy] = off(x, y, a, 1.5, 1.6);
  cub(part.near, sx, sy, g - 0.2, a, 1.3, 0.7, 0.2, {side: 'checker', top: 'checker'});
  flood(part.near, Q(1.5, 2.4), a + Math.PI / 2, 0.3);
  return true;
}

/**
 * Gas bottles in a cage.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
export function gasCage(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 1.6, 0.8, {wall: 0.2});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 1.6, 0.8);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const grey = lin('#8a8c90');
  for (const [u, v] of [
    [-0.8, -0.4],
    [0.8, -0.4],
    [0.8, 0.4],
    [-0.8, 0.4],
  ]) {
    rod(part.near, Q(u, v, 0), Q(u, v, 1.8), 0.06, 0.06, 4, 'steel', grey);
  }
  for (const h of [0.1, 1.0, 1.8]) {
    for (const [p, q] of [
      [
        [-0.8, 0.4],
        [0.8, 0.4],
      ],
      [
        [-0.8, -0.4],
        [0.8, -0.4],
      ],
      [
        [0.8, -0.4],
        [0.8, 0.4],
      ],
      [
        [-0.8, -0.4],
        [-0.8, 0.4],
      ],
    ]) {
      rod(part.near, Q(...p, h), Q(...q, h), 0.04, 0.04, 3, 'steel', grey);
    }
  }
  ['#8a8c90', '#c8281c', BLUE, '#8a8c90', '#3a7a3a', '#8a8c90'].forEach((hex, i) => {
    const p = Q(-0.55 + (i % 3) * 0.55, -0.15 + Math.floor(i / 3) * 0.3, 0);
    drum(part.near, p, 0.12, 0.12, 1.3, 8, 'barrel', lin(hex));
    drum(part.near, [p[0], p[1] + 1.3, p[2]], 0.12, 0.04, 0.15, 8, 'barrel', lin(hex), 'iron');
  });
  return true;
}

/**
 * A traffic cone.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 */
export function cone(m, x, y) {
  const g = groundAt(x, y);
  cub(m, x, y, g, 0.3, 0.4, 0.4, 0.04, {side: 'plastic', tint: lin('#2a2a2a')});
  drum(m, [x, g + 0.04, y], 0.17, 0.03, 0.55, 8, 'plastic', lin(ORANGE));
  drum(m, [x, g + 0.25, y], 0.115, 0.08, 0.1, 8, 'plastic', lin('#ffffff'));
}
