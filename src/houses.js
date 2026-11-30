/**
 * @fileoverview The houses of Wachenroth, as a steppe town of earthen walls
 * and hide roofs.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {WOOD, beam, meshOf, quad, spike, tri} from './mesh.js';
import {clamp, fileHouse, groundAt, rng, tone} from './world.js';

// Earthen walls, red-brown and ochre, as in a dusty steppe town.
const WALLS = ['#a0603c', '#b07048', '#8e5434', '#b8804e', '#9a6a44', '#c08a58'];
const BARNS = ['#6b4a2e', '#5e3f26', '#7a5434', '#85603c'];
const STONE = ['#7a6a5c', '#6e6052', '#857565'];
// Roofs are stitched hides. The colour read off the aerial photo picks the
// kind: rust-red, dark leather or sun-bleached tan.
const HIDES = {
  r: ['#9a3a24', '#a8502e', '#8a3020', '#b0603a'],
  o: ['#a8502e', '#b8683a', '#9a4a2a', '#c07a44'],
  d: ['#5a3a2a', '#6a4a34', '#4a3226', '#74503a'],
  g: ['#6a5040', '#5a4436', '#7a5e48', '#4e3c30'],
  tan: ['#b8834e', '#a8703e', '#c49260', '#9a5e34', '#d0a070'],
};
const IRON = '#3a3a40';
const BONE = '#e6d8b8';
/**
 * The wall colour of a building by its kind.
 * @param {!Object} b
 * @param {function(): number} r
 * @return {string}
 */
function wallColor(b, r) {
  const list = b.k === 'y' || b.k === 'd' ? BARNS : 'iosmg'.includes(b.k) ? STONE : WALLS;
  return list[(r() * list.length) | 0];
}

/**
 * Adds a building: lumpy walls on the ground, timber at the corners and
 * along the eaves, and a steep, overhanging roof.
 * @param {!Object} m
 * @param {!Object} b
 * @param {function(): number} r
 */
function house(m, b, r) {
  const p = b.p;
  const n = p.length / 2;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const g = groundAt(p[2 * i], p[2 * i + 1]);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const top = hi + b.h;
  b.top = top + (b.r && b.r !== 'f' ? Math.min(b.x1 - b.x0, b.y1 - b.y0) * 0.6 + 1 : 1.2);
  const wall = tone(wallColor(b, r));
  const foot = wall.clone().multiplyScalar(0.45);
  const lift = Array.from({length: n}, () => (r() - 0.5) * 0.3);
  const timbered = b.k === 'h' || b.k === 'c' || b.k === 't';
  const wood = tone(WOOD, 0.8 + r() * 0.4);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = [p[2 * i], top + lift[i], p[2 * i + 1]];
    const c = [p[2 * j], top + lift[j], p[2 * j + 1]];
    quad(m, [a[0], lo - 0.6, a[2]], [c[0], lo - 0.6, c[2]], c, a, foot, foot, wall, wall);
    if (timbered) {
      beam(m, [a[0], lo - 0.3, a[2]], [a[0], a[1], a[2]], 0.32, wood);
      beam(m, [a[0], a[1] - 0.15, a[2]], [c[0], c[1] - 0.15, c[2]], 0.26, wood);
    }
  }
  roof(m, b, r, top, wall);
}

/**
 * The angle of the longest edge of an outline.
 * @param {!Array<number>} p
 * @return {number}
 */
function longest(p) {
  let best = 0;
  let angle = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    const d = (p[j] - p[i]) ** 2 + (p[j + 1] - p[i + 1]) ** 2;
    if (d > best) {
      best = d;
      angle = Math.atan2(p[j + 1] - p[i + 1], p[j] - p[i]);
    }
  }
  return angle;
}

/**
 * Adds a curved bone tusk.
 * @param {!Object} m
 * @param {function(number, number, number): !Array<number>} at Roof frame.
 * @param {number} u Where it starts along the ridge.
 * @param {number} v And across.
 * @param {number} z And how high.
 * @param {number} out Which way along the ridge it curls (+1 or -1).
 * @param {number} size
 */
function tusk(m, at, u, v, z, out, size) {
  const bone = tone(BONE);
  let prev = at(u, v, z);
  for (let k = 1; k <= 5; k++) {
    const t = k / 5;
    const next = at(u + out * size * 1.6 * t, v * (1 + t * 0.4), z + size * 1.8 * Math.sin(t * 1.9));
    beam(m, prev, next, size * 0.3 * (1.1 - t * 0.85), bone);
    prev = next;
  }
}

/**
 * Adds one slope of hide stretched over poles: patches of different hides,
 * sagging between the poles, with a ragged lower edge.
 * @param {!Object} m
 * @param {!Array<number>} a0 Eave, first end.
 * @param {!Array<number>} a1 Eave, other end.
 * @param {!Array<number>} b1 Ridge, other end.
 * @param {!Array<number>} b0 Ridge, first end.
 * @param {!Array<string>} hides
 * @param {function(): number} r
 * @param {boolean} poles Whether poles show through.
 */
function slope(m, a0, a1, b1, b0, hides, r, poles) {
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
  const nu = Math.max(1, Math.round(len / 1.6));
  const nv = 3;
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const s = i / nu;
    const rib = i % 2 === 0 || i === nu;
    const row = [];
    for (let k = 0; k <= nv; k++) {
      const t = k / nv;
      const p = lerp(lerp(a0, a1, s), lerp(b0, b1, s), t);
      if (k === 0) {
        p[1] -= r() * 0.35;
      } else if (k < nv) {
        p[1] -= Math.sin(Math.PI * t) * (rib ? 0.12 : 0.32);
      }
      row.push(p);
    }
    grid.push(row);
  }
  const wood = tone(WOOD);
  for (let i = 0; i < nu; i++) {
    for (let k = 0; k < nv; k++) {
      const c = tone(hides[(r() * hides.length) | 0], (k ? 1 : 0.78) * (0.9 + r() * 0.2));
      quad(m, grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1], c);
    }
    if (poles && i % 2 === 0) {
      // the pole under the hide pokes out past the eave
      const foot = grid[i][0];
      const head = grid[i][nv];
      const past = lerp(head, foot, 1.25);
      beam(m, [head[0], head[1] + 0.08, head[2]], past, 0.16, wood);
    }
  }
}

/**
 * Adds the roof of a building over the box that holds its outline, turned
 * along the ridge: hides over poles, iron spikes on the ridge, crossed poles
 * and bone tusks at the gables.
 * @param {!Object} m
 * @param {!Object} b
 * @param {function(): number} r
 * @param {number} top Height of the eaves.
 * @param {!THREE.Color} wall
 */
function roof(m, b, r, top, wall) {
  const hides = HIDES[b.c] || HIDES.tan;
  if (b.k !== 't' && b.k !== 's' && (!b.r || b.r === 'f')) {
    flat(m, b.p, top, hides, r);
    return;
  }
  const a = b.dir !== undefined ? (b.dir * Math.PI) / 180 : longest(b.p);
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  let cx = 0;
  let cy = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) {
    cx += b.p[i] / n;
    cy += b.p[i + 1] / n;
  }
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    const dx = b.p[i] - cx;
    const dy = b.p[i + 1] - cy;
    const u = dx * ux + dy * uy;
    const v = dy * ux - dx * uy;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const at = (u, v, z) => [cx + u * ux - v * uy, z, cy + u * uy + v * ux];
  const jit = () => (r() - 0.5) * 0.35;
  const tower = b.k === 't' || b.k === 's';
  const o = tower ? 0.4 : 0.9;
  const half = (v1 - v0) / 2;
  const e = top - 0.4;
  const E = [
    at(u0 - o, v0 - o, e + jit()),
    at(u1 + o, v0 - o, e + jit()),
    at(u1 + o, v1 + o, e + jit()),
    at(u0 - o, v1 + o, e + jit()),
  ];
  const vm = (v0 + v1) / 2;
  const um = (u0 + u1) / 2;
  const iron = tone(IRON);
  if (tower) {
    // a tall hide spire with an iron point
    const h = Math.max(b.t || 0, 3) * 1.2;
    const tip = at(um, vm, top + h);
    for (let i = 0; i < 4; i++) {
      slope(m, E[i], E[(i + 1) % 4], tip, tip, hides, r, true);
    }
    spike(m, [tip[0], tip[1] - 0.3, tip[2]], 2.2, 0.25, iron);
    return;
  }
  const rise = clamp(Math.max(b.t || 0, half * 1.05), 1.5, 10);
  const hip = b.r === 'p';
  let r0 = u0 - o + (hip ? half + o : 0);
  let r1 = u1 + o - (hip ? half + o : 0);
  if (r0 > r1) {
    r0 = r1 = um;
  }
  const R0 = at(r0, vm, top + rise + jit());
  const R1 = at(r1, vm, top + rise + jit());
  const big = (u1 - u0) * (v1 - v0) > 60;
  slope(m, E[0], E[1], R1, R0, hides, r, true);
  slope(m, E[2], E[3], R0, R1, hides, r, true);
  if (hip) {
    slope(m, E[3], E[0], R0, R0, hides, r, false);
    slope(m, E[1], E[2], R1, R1, hides, r, false);
  } else {
    tri(m, at(u0, v0, top), at(u0, v1, top), at(u0, vm, top + rise - 0.2), wall);
    tri(m, at(u1, v0, top), at(u1, v1, top), at(u1, vm, top + rise - 0.2), wall);
  }
  const wood = tone(WOOD);
  beam(m, [R0[0], R0[1] + 0.05, R0[2]], [R1[0], R1[1] + 0.05, R1[2]], 0.34, wood);
  // crossed poles far past both ends of the ridge
  for (const [R, ru, side] of [
    [R0, r0, -1],
    [R1, r1, 1],
  ]) {
    for (const s of [-1, 1]) {
      beam(m, at(ru - side * 0.3, vm + s * 0.9, R[1] - 1.1), at(ru + side * 0.5, vm - s * 1.1, R[1] + 1.8), 0.2, wood);
    }
    if (big && b.k !== 'y' && b.k !== 'd' && r() < 0.7) {
      for (const s of [-1, 1]) {
        tusk(m, at, ru, vm + s * 0.7, R[1] - 0.9, side, 1 + r() * 0.6);
      }
    }
  }
  // iron spikes along the ridge
  const ridge = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
  const count = Math.floor(ridge / 2.2);
  for (let k = 1; k <= count; k++) {
    const t = k / (count + 1);
    const p = [R0[0] + (R1[0] - R0[0]) * t, R0[1] + (R1[1] - R0[1]) * t + 0.1, R0[2] + (R1[2] - R0[2]) * t];
    spike(m, p, 0.7 + r() * 0.4, 0.14, iron);
  }
}

/**
 * Adds a flat roof of patched hides, with a spiked post at every corner.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {number} top
 * @param {!Array<string>} hides
 * @param {function(): number} r
 */
function flat(m, p, top, hides, r) {
  const contour = [];
  for (let i = 0; i < p.length; i += 2) {
    contour.push(new THREE.Vector2(p[i], p[i + 1]));
  }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const col = tone(hides[(r() * hides.length) | 0], 0.7 + r() * 0.15);
    tri(m, [p[2 * a], top, p[2 * a + 1]], [p[2 * b], top, p[2 * b + 1]], [p[2 * c], top, p[2 * c + 1]], col);
  }
  if (p.length > 16) {
    return;
  }
  const wood = tone(WOOD);
  const iron = tone(IRON);
  for (let i = 0; i < p.length; i += 2) {
    beam(m, [p[i], top - 0.5, p[i + 1]], [p[i], top + 1, p[i + 1]], 0.22, wood);
    spike(m, [p[i], top + 1, p[i + 1]], 0.7, 0.13, iron);
  }
}

/**
 * All houses as one mesh; also files them for collisions.
 * @return {!THREE.Mesh}
 */
function houses() {
  const m = {pos: [], col: []};
  const r = rng(11);
  for (const b of MAP.buildings) {
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    fileHouse(b);
    house(m, b, r);
  }
  return meshOf(m);
}

/**
 * Builds all houses into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  scene.add(houses());
}

/**
 * Called every frame with where the hero is, e.g. to lift the roof off the
 * house they are in.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {}
