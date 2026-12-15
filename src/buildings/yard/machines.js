import * as THREE from 'three';
import {fileTrunk, groundAt} from '../../world.js';
import {drum, lin, list, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {TAU} from '../village-kit.js';
import {barrow, tool} from './equipment.js';
import {pallet} from './precast.js';
import {ORANGE, YELLOW, at3, cub, disc, foot, log, off, pile} from './shapes.js';

/**
 * A wheel: a tyre round a rim, its axle along a.
 * @param {!Object} m
 * @param {!Array<number>} p Centre.
 * @param {number} a Axle direction.
 * @param {number} rad
 * @param {number} w
 * @param {string} rim
 */
function wheel(m, p, a, rad, w, rim) {
  const c = (Math.cos(a) * w) / 2;
  const s = (Math.sin(a) * w) / 2;
  log(m, [p[0] - c, p[1], p[2] - s], [p[0] + c, p[1], p[2] + s], rad, 12, 'tyre', 'hub', lin(rim));
}

/**
 * A goblin wheel loader, parked with its bucket down: yellow iron, a stack
 * that smokes.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a The way it faces.
 * @return {boolean}
 */
export function loader(ctx, x, y, a) {
  if (!ctx.placement.take(x, y, a, 7.5, 2.8)) {
    return false;
  }
  const m = ctx.main;
  const g = foot(x, y, a, 7, 2.6);
  const tint = lin(YELLOW);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const F = (u, v) => off(x, y, a, u, v);
  for (const u of [-1.6, 1.4]) {
    for (const v of [-1.05, 1.05]) {
      wheel(m, Q(u, v, 0.8), a + Math.PI / 2, 0.8, 0.6, YELLOW);
    }
  }
  cub(m, ...F(-1.8, 0), g + 0.7, a, 2.6, 1.6, 1.3, {side: 'steel', tint});
  cub(m, ...F(-3.15, 0), g + 0.6, a, 0.3, 1.7, 1.0, {side: 'steel', end: 'grille', tint: lin('#5a5a5e')});
  cub(m, ...F(0.9, 0), g + 0.7, a, 2.2, 1.3, 0.6, {side: 'steel', tint});
  cub(m, ...F(-0.4, 0), g + 2.0, a, 1.5, 1.4, 1.5, {side: 'glass', top: 'steel'});
  cub(m, ...F(-0.4, 0), g + 3.5, a, 1.8, 1.6, 0.12, {side: 'steel', tint});
  for (const [u, v] of [
    [-1.15, -0.7],
    [0.35, -0.7],
    [-1.15, 0.7],
    [0.35, 0.7],
  ]) {
    rod(m, Q(u, v, 2.0), Q(u, v, 3.5), 0.1, 0.1, 4, 'steel', tint);
  }
  rod(m, Q(-2.6, 0.5, 2.0), Q(-2.6, 0.5, 3.1), 0.16, 0.14, 6, 'iron');
  const [sx, sy] = F(-2.6, 0.5);
  ctx.motion.puffs.push({x: sx, y: sy, z: g + 3.2, rise: 3, drift: [1.5, 0.8], spread: 0.25, rate: 0.35, hex: '#8a8680'});
  for (const v of [-0.55, 0.55]) {
    rod(m, Q(0.6, v, 1.4), Q(3.0, v, 0.7), 0.25, 0.22, 4, 'steel', tint);
  }
  rod(m, Q(0.8, 0, 1.6), Q(2.4, 0, 1.2), 0.22, 0.18, 6, 'iron');
  const B = (u, v, h) => Q(3.0 + u, v, h);
  const w = 1.35;
  quadT(m, B(0.2, -w, 0.05), B(0.2, w, 0.05), B(-0.2, w, 1.0), B(-0.2, -w, 1.0), 'steel', lin('#6a6a6a'), 0.8);
  quadT(m, B(0.2, -w, 0.05), B(1.1, -w, 0.05), B(1.1, w, 0.05), B(0.2, w, 0.05), 'steel', lin('#5a5a5a'), 0.7);
  for (const v of [-w, w]) {
    poly(
      m,
      [B(0.2, v, 0.05), B(1.1, v, 0.05), B(0.6, v, 0.6), B(-0.2, v, 1.0)],
      [uvIn('steel', 0, 0), uvIn('steel', 1, 0), uvIn('steel', 0.6, 0.6), uvIn('steel', 0, 1)],
      tint,
      0.8,
    );
  }
  quadT(m, B(0.3, -w + 0.05, 0.08), B(1.0, -w + 0.05, 0.08), B(1.0, w - 0.05, 0.25), B(0.3, w - 0.05, 0.4), 'heap', lin('#d8c088'), 0.9);
  return true;
}

/**
 * A forklift, its forks down under a pallet.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a The way it faces.
 * @return {boolean}
 */
export function forklift(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 3.6, 1.4);
  if (!part) {
    return false;
  }
  const m = part.near;
  const g = foot(x, y, a, 3.4, 1.3);
  const tint = lin('#d84a1c');
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const F = (u, v) => off(x, y, a, u, v);
  for (const [u, r] of [
    [0.55, 0.32],
    [-0.85, 0.28],
  ]) {
    for (const v of [-0.55, 0.55]) {
      wheel(m, Q(u, v, r), a + Math.PI / 2, r, 0.25, '#e8e8e4');
    }
  }
  cub(m, ...F(-0.1, 0), g + 0.25, a, 1.9, 1.1, 0.75, {side: 'steel', tint});
  log(m, Q(-1.15, -0.55, 0.75), Q(-1.15, 0.55, 0.75), 0.42, 10, 'steel', 'steel', lin('#3a3a3e'));
  cub(m, ...F(-0.3, 0), g + 1.0, a, 0.5, 0.5, 0.35, {side: 'dark'});
  for (const [u, v] of [
    [-0.9, -0.5],
    [0.5, -0.5],
    [-0.9, 0.5],
    [0.5, 0.5],
  ]) {
    rod(m, Q(u, v, 1.0), Q(u + (u > 0 ? 0.1 : 0), v, 2.15), 0.07, 0.07, 4, 'steel', lin('#2a2a2c'));
  }
  cub(m, ...F(-0.15, 0), g + 2.15, a, 1.6, 1.1, 0.06, {side: 'iron', top: 'mat'});
  for (const v of [-0.35, 0.35]) {
    rod(m, Q(0.95, v, 0.15), Q(0.95, v, 2.4), 0.12, 0.12, 4, 'iron');
  }
  for (const h of [0.4, 1.2, 2.3]) {
    rod(m, Q(0.97, -0.38, h), Q(0.97, 0.38, h), 0.08, 0.08, 4, 'iron');
  }
  for (const v of [-0.3, 0.3]) {
    cub(m, ...F(1.6, v), g + 0.05, a, 1.2, 0.12, 0.05, {side: 'iron'});
  }
  const [px, py] = F(1.7, 0);
  cub(m, px, py, g + 0.02, a, 1.2, 1.0, 0.14, {side: 'pallet', top: 'planks', tt: [0, 0, 0.5, 0.5]});
  cub(m, px, py, g + 0.16, a, 1.2, 1.0, 0.95, {side: 'foil', top: 'foilTop'});
  return true;
}

/**
 * A small site mixer on its stand, its drum turning, tilted towards its
 * mouth; beside it cement, a heap of sand with a shovel, a wheelbarrow.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the mouth looks.
 * @return {boolean}
 */
export function siteMixer(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 2.2, 1.6);
  if (!part) {
    return false;
  }
  const m = part.near;
  const g = foot(x, y, a, 2, 1.4);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const tint = lin(ORANGE);
  for (const [u, v] of [
    [-0.6, -0.5],
    [-0.6, 0.5],
  ]) {
    rod(m, Q(u, v, 0), Q(0, 0, 1.05), 0.08, 0.08, 4, 'steel', tint);
  }
  rod(m, Q(0.5, 0, 0.3), Q(0, 0, 1.05), 0.08, 0.08, 4, 'steel', tint);
  wheel(m, Q(0.5, -0.45, 0.25), a + Math.PI / 2, 0.25, 0.12, '#e8e8e4');
  wheel(m, Q(0.5, 0.45, 0.25), a + Math.PI / 2, 0.25, 0.12, '#e8e8e4');
  rod(m, Q(0.5, -0.5, 0.25), Q(0.5, 0.5, 0.25), 0.05, 0.05, 4, 'iron');
  cub(m, ...off(x, y, a, -0.35, 0), g + 0.8, a, 0.4, 0.4, 0.35, {side: 'steel', tint: lin('#3a6aa8')});
  // the drum: its own mesh, turning about its axis, which leans to the mouth
  const pivot = new THREE.Group();
  const [px, py] = off(x, y, a, 0.05, 0);
  pivot.position.set(px, g + 1.15, py);
  pivot.rotation.order = 'YXZ';
  pivot.rotation.y = Math.PI / 2 - a;
  pivot.rotation.x = 0.95;
  const d = list();
  const prof = [
    [0, 0.18],
    [0.15, 0.45],
    [0.5, 0.48],
    [0.8, 0.3],
    [0.95, 0.26],
  ];
  for (let i = 0; i + 1 < prof.length; i++) {
    drum(d, [0, prof[i][0] - 0.3, 0], prof[i][1], prof[i + 1][1], prof[i + 1][0] - prof[i][0], 12, 'drum', tint, null, 2);
  }
  disc(d, [0, -0.3, 0], [0.18, 0, 0], [0, 0, 0.18], 12, 'drum', tint);
  disc(d, [0, 0.62, 0], [0.24, 0, 0], [0, 0, 0.24], 12, 'heap', lin('#7a7874'));
  ctx.motion.spin.push({m: d, pivot, speed: 1.6});
  const [mx, my] = off(x, y, a, 0.6, 0);
  ctx.motion.puffs.push({x: mx, y: my, z: g + 1.5, rise: 0.8, drift: [0.4, 0.2], spread: 0.15, rate: 0.2, hex: '#d8d4cc'});
  pallet(ctx, ...off(x, y, a, -0.2, -1.9), a, 'sacks', 1);
  const [hx, hy] = off(x, y, a, 0.4, 2.3);
  const sandPart = ctx.placement.take(hx, hy, 0, 2.2, 2.2, {loose: true});
  if (sandPart) {
    const hg = groundAt(hx, hy);
    pile(ctx.r, sandPart.near, hx, hy, 1.1, 0.7, '#d8c088', 1.2, a);
    tool(sandPart.near, [hx + 0.2, hg + 0.5, hy - 0.1], [hx + 0.35, hg + 1.55, hy - 0.4], 'shovel');
  }
  const [bx, by] = off(x, y, a, 2.5, -0.6);
  const barrowPart = ctx.placement.take(bx, by, a, 1.6, 0.8, {loose: true});
  if (barrowPart) {
    barrow(barrowPart.near, bx, by, a - 0.8, ORANGE);
  }
  return true;
}

/**
 * A pillar jib crane: a yellow column, an arm, a trolley, and its chain
 * swinging with a shaft ring on the hook.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a The arm's direction.
 * @return {boolean}
 */
export function jibCrane(ctx, x, y, a) {
  if (!ctx.placement.take(x, y, 0, 1.2, 1.2)) {
    return false;
  }
  const g = groundAt(x, y);
  const tint = lin(YELLOW);
  const Q = (u, h) => at3(x, y, a, u, 0, g + h);
  cub(ctx.main, x, y, g - 0.1, a, 1.2, 1.2, 0.4, {side: 'conc'});
  rod(ctx.main, Q(0, 0.3), Q(0, 5.2), 0.45, 0.4, 8, 'steel', tint);
  cub(ctx.main, ...off(x, y, a, 2.3, 0), g + 4.6, a, 5.0, 0.35, 0.45, {side: 'steel', tint});
  rod(ctx.main, Q(0, 3.6), Q(2.5, 4.6), 0.15, 0.15, 4, 'steel', tint);
  cub(ctx.main, ...off(x, y, a, 3.6, 0), g + 4.15, a, 0.6, 0.6, 0.45, {side: 'hazard', top: 'iron'});
  const [hx, hy] = off(x, y, a, 3.6, 0);
  // what hangs and swings about the trolley
  const pivot = new THREE.Group();
  pivot.position.set(hx, g + 4.15, hy);
  const d = list();
  const links = 12;
  for (let k = 0; k < links; k++) {
    const y0 = -k * 0.2;
    const tw = k % 2 ? Math.PI / 2 : 0;
    const cx = Math.cos(tw) * 0.05;
    const cz = Math.sin(tw) * 0.05;
    rod(d, [-cx, y0, -cz], [-cx, y0 - 0.22, -cz], 0.03, 0.03, 3, 'iron');
    rod(d, [cx, y0, cz], [cx, y0 - 0.22, cz], 0.03, 0.03, 3, 'iron');
  }
  const hz = -links * 0.2;
  rod(d, [0, hz, 0], [0, hz - 0.3, 0], 0.14, 0.1, 6, 'steel', tint);
  rod(d, [0, hz - 0.3, 0], [0.12, hz - 0.45, 0], 0.07, 0.07, 4, 'iron');
  rod(d, [0.12, hz - 0.45, 0], [0, hz - 0.55, 0], 0.07, 0.07, 4, 'iron');
  const ring = hz - 1.6;
  for (let k = 0; k < 3; k++) {
    const t = (k / 3) * TAU;
    rod(d, [0, hz - 0.5, 0], [Math.cos(t) * 0.55, ring + 0.5, Math.sin(t) * 0.55], 0.03, 0.03, 3, 'iron');
  }
  drum(d, [0, ring, 0], 0.6, 0.6, 0.5, 12, 'pipeSide', lin('#dad6ce'));
  disc(d, [0, ring + 0.5, 0], [0.6, 0, 0], [0, 0, 0.6], 12, 'pipeEnd', lin('#dad6ce'));
  ctx.motion.swing.push({m: d, pivot, speed: 1.3, amp: 0.06, phase: ctx.r() * 6});
  ctx.placement.hold(hx, hy, 0.8);
  fileTrunk(hx, hy, 0.7);
  return true;
}
