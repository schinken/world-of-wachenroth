/**
 * @fileoverview The houses of Wachenroth as a Horde village: Franconian
 * timber frames, adobe and log walls on stone plinths, stitched hide roofs on
 * ribs with spiked crests, painted windows and studded doors, banners,
 * shields, torches and tusks. A few houses can be walked into.
 *
 * Each wall is cut into bays, one storey high, and each bay is painted from
 * a tile of the WALLS atlas. Walls reach up under the roof, so gables come
 * out of the same bays. Everything else uses the THINGS atlas. Both atlases
 * share one texture and material.
 *
 * Houses are merged into chunks with four levels of detail by distance from
 * the hero: small things close by, walls, roofs and trim near, merged roof
 * patches far, and merged bays very far (see CHUNKS).
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {paintAtlases} from './house-textures.js';
import {
  GLOW,
  WHITE,
  barrel,
  beam,
  box,
  clipHalf,
  curve,
  flame,
  flicker,
  lin,
  list,
  meshOf,
  patches,
  pole,
  poly,
  quadT,
  rod,
  skull,
  spike,
  tintedMaterial,
  useTiles,
  uvIn,
} from './house-mesh.js';
import {furnish, inset} from './interiors.js';
import {HOUR, buildingAt, clamp, fileDoor, fileHouse, groundAt, pip, rng} from '../world.js';

const TAU = Math.PI * 2;
// Sides of rods that look this way are left out.
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];

// One warm palette. Plaster and adobe: ochre, clay, rust, cream.
const PLASTER = ['#f0d0a0', '#e8b888', '#d89870', '#f4e8d8', '#e0a878', '#c88060', '#ecc890', '#e8dcd8', '#dcd0d4', '#f0c080'];
const STONE = ['#e0d8d0', '#d0c4b8', '#c8c0c8', '#d8ccc0', '#c0b8c0'];
const PLANKS = ['#b08860', '#a07050', '#c09870', '#a86848', '#98887a', '#b89068'];
const LOGS = ['#c0a080', '#b09070', '#a88868', '#c8a888'];
// Hides by the roof colour seen from the air.
const HIDES = {
  r: ['#984434', '#8c3c2e', '#a0503c', '#843a2c'],
  o: ['#b8643c', '#a85a38', '#c07048', '#a05030'],
  d: ['#8a5a40', '#7a4a34', '#966a4c', '#6a4430'],
  b: ['#7a5038', '#6a4430', '#8a6048', '#5a3a2a'],
  g: ['#a08870', '#8a7462', '#b09a80', '#94806a'],
  l: ['#e0b888', '#d8a874', '#e8c49a', '#d0a070'],
  w: ['#f0dcc0', '#e8d0b0', '#f4e4cc', '#e0c8a4'],
};
const THATCH = ['#e0d0b0', '#d0c0a0', '#c8b490', '#e8d8b8'];
const BANNERS = ['#c02818', '#b02010', '#a01c14', '#c8401c', '#3a2a28'];
const SHIELDS = ['#c02818', '#e8d8b0', '#2a2a30', '#c08030'];

// Points of interest whose house you can walk into.
const ENTER = ['townhall', 'butcher', 'bakery', 'inn', 'hq', 'church', 'adler'];
/** Houses you can walk into, with their roof groups to hide. */
export const OPEN = [];
/** Chimneys that smoke: scene positions. */
const CHIMNEYS = [];

// ------------------------------------------------------------------ roads

const ROAD_CELL = 32;
const ROADS = new Map();

/** Files every road segment in buckets, for finding the street side. */
function fileRoads() {
  for (const road of MAP.roads) {
    if (['river', 'stream', 'drain', 'ditch', 'rail'].includes(road.t)) {
      continue;
    }
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const seg = road.p.slice(i, i + 4);
      const x0 = Math.floor(Math.min(seg[0], seg[2]) / ROAD_CELL);
      const x1 = Math.floor(Math.max(seg[0], seg[2]) / ROAD_CELL);
      const y0 = Math.floor(Math.min(seg[1], seg[3]) / ROAD_CELL);
      const y1 = Math.floor(Math.max(seg[1], seg[3]) / ROAD_CELL);
      for (let ix = x0; ix <= x1; ix++) {
        for (let iy = y0; iy <= y1; iy++) {
          const k = ix * 4096 + iy;
          if (!ROADS.has(k)) {
            ROADS.set(k, []);
          }
          ROADS.get(k).push(seg);
        }
      }
    }
  }
}

/**
 * How far the nearest road is, up to about 40 m.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function roadDist(x, y) {
  let best = 99;
  const cx = Math.floor(x / ROAD_CELL);
  const cy = Math.floor(y / ROAD_CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iy = cy - 1; iy <= cy + 1; iy++) {
      for (const [ax, ay, bx, by] of ROADS.get(ix * 4096 + iy) || []) {
        const dx = bx - ax;
        const dy = by - ay;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
      }
    }
  }
  return best;
}

// --------------------------------------------------------------- outlines

/**
 * The outline as points, without doubled or straight-through corners, turned
 * so the outside lies to the right of each edge: normal (dy, -dx).
 * @param {!Array<number>} p
 * @return {!Array<!Array<number>>}
 */
function outline(p) {
  let q = [];
  for (let i = 0; i < p.length; i += 2) {
    const last = q[q.length - 1];
    if (!last || Math.hypot(p[i] - last[0], p[i + 1] - last[1]) > 0.3) {
      q.push([p[i], p[i + 1]]);
    }
  }
  if (q.length > 3 && Math.hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < 0.3) {
    q.pop();
  }
  // drop corners where the wall runs on straight
  for (let pass = 0; pass < 2 && q.length > 3; pass++) {
    q = q.filter((c, i) => {
      const a = q[(i + q.length - 1) % q.length];
      const b = q[(i + 1) % q.length];
      const ax = c[0] - a[0];
      const ay = c[1] - a[1];
      const bx = b[0] - c[0];
      const by = b[1] - c[1];
      const cross = (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
      return Math.abs(cross) > 0.1 || ax * bx + ay * by < 0;
    });
  }
  let area = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

// ------------------------------------------------------------------- roofs

/**
 * The frame a roof is built in: u along the ridge, v across it, centred on
 * the outline; plus the kind of roof and its sizes.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {number} top Height of the eaves.
 * @param {function(): number} r
 * @return {!Object}
 */
function roofFrame(b, q, top, r) {
  let best = 0;
  let angle = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const d = Math.hypot(bx - ax, by - ay);
    if (d > best) {
      best = d;
      angle = Math.atan2(by - ay, bx - ax);
    }
  }
  const a = b.dir !== undefined ? (b.dir * Math.PI) / 180 : angle;
  const R = {ux: Math.cos(a), uy: Math.sin(a), cx: 0, cy: 0, u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity};
  for (const [x, y] of q) {
    R.cx += x / q.length;
    R.cy += y / q.length;
  }
  for (const [x, y] of q) {
    const [u, v] = local(R, x, y);
    R.u0 = Math.min(R.u0, u);
    R.u1 = Math.max(R.u1, u);
    R.v0 = Math.min(R.v0, v);
    R.v1 = Math.max(R.v1, v);
  }
  const area = (R.u1 - R.u0) * (R.v1 - R.v0);
  const half = (R.v1 - R.v0) / 2;
  R.vm = (R.v0 + R.v1) / 2;
  R.um = (R.u0 + R.u1) / 2;
  R.top = top;
  let type = b.r || (b.k === 'h' ? 'g' : 'f');
  if (b.k === 't' || b.k === 's') {
    type = 'cone';
  } else if (type === 'f' && q.length <= 6 && area < 260 && b.k !== 'o') {
    type = area < 120 && half < 5 ? 'mono' : 'g';
  } else if (type === 'f' && b.k === 'o' && area < 260) {
    type = 'mono';
  }
  R.type = type;
  R.o = b.k === 't' || b.k === 's' ? 0.5 : b.k === 'h' || b.k === 'c' ? 1 : 0.7;
  R.e = top - 0.25;
  R.run = half + R.o;
  switch (type) {
    case 'g':
    case 'p':
      R.rise = clamp(Math.max(b.t || 0, half * 1.1), 1.6, 10);
      break;
    case 'mono':
      R.rise = clamp((R.v1 - R.v0) * 0.32, 0.8, 3);
      break;
    case 'cone':
      R.rad = Math.max(R.u1 - R.u0, R.v1 - R.v0) / 2;
      R.ru = R.rv = R.rad * Math.SQRT2;
      R.rise = b.k === 't' ? 10 : R.rad * 2.2;
      break;
    default:
      R.rise = 0;
  }
  // a hip runs as steep along the ridge as across it
  R.r0 = R.u0 - R.o + (type === 'p' ? R.run : 0);
  R.r1 = R.u1 + R.o - (type === 'p' ? R.run : 0);
  if (R.r0 > R.r1) {
    R.r0 = R.r1 = R.um;
  }
  R.runU = R.r0 - (R.u0 - R.o);
  R.wobble = (r() - 0.5) * 0.3;
  return R;
}

/**
 * A map point in a roof's frame.
 * @param {!Object} R
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>} u, v
 */
function local(R, x, y) {
  const dx = x - R.cx;
  const dy = y - R.cy;
  return [dx * R.ux + dy * R.uy, dy * R.ux - dx * R.uy];
}

/**
 * A roof-frame point in the scene.
 * @param {!Object} R
 * @param {number} u
 * @param {number} v
 * @param {number} z Height.
 * @return {!Array<number>}
 */
function at(R, u, v, z) {
  return [R.cx + u * R.ux - v * R.uy, z, R.cy + u * R.uy + v * R.ux];
}

/**
 * The height of the underside of the roof above a map point.
 * @param {!Object} R
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function roofZ(R, x, y) {
  const [u, v] = local(R, x, y);
  switch (R.type) {
    case 'g':
      return R.e + R.rise * (1 - Math.abs(v - R.vm) / R.run);
    case 'p': {
      const along = R.runU > 0.1 ? Math.min(u - (R.u0 - R.o), R.u1 + R.o - u) / R.runU : 1;
      return R.e + R.rise * Math.min(1 - Math.abs(v - R.vm) / R.run, along);
    }
    case 'mono':
      return R.e + (R.rise * (v - (R.v0 - R.o))) / (R.v1 - R.v0 + 2 * R.o);
    case 'cone':
      return Math.max(R.top, R.e + R.rise * (1 - Math.hypot((u - R.um) / (R.ru + R.o), (v - R.vm) / (R.rv + R.o))));
    default:
      return R.top + 0.7;
  }
}

/**
 * Adds one slope of roof as a sagging grid of patches between ribs: hides
 * stitched together, or thatch, or shingles.
 * @param {!Object} m THINGS list.
 * @param {!Array<number>} a0 Eave, first end.
 * @param {!Array<number>} a1 Eave, other end.
 * @param {!Array<number>} b1 Ridge, other end.
 * @param {!Array<number>} b0 Ridge, first end.
 * @param {!Object} H House style.
 * @param {function(): number} r
 * @param {boolean} ribs Whether ribs show on top.
 * @return {!Array<!Array<!Array<number>>>} The grid.
 */
function slope(m, a0, a1, b1, b0, H, r, ribs) {
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
  const up = Math.hypot(...[0, 1, 2].map(i => (a0[i] + a1[i]) / 2 - (b0[i] + b1[i]) / 2));
  const nu = Math.max(1, Math.round(len / 2.6));
  const nv = Math.max(2, Math.round(up / 2.4));
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const s = i / nu;
    const row = [];
    for (let k = 0; k <= nv; k++) {
      const t = k / nv;
      const inner = i > 0 && i < nu && k > 0 && k < nv;
      const p = lerp(lerp(a0, a1, s + (inner ? ((r() - 0.5) * 0.2) / nu : 0)), lerp(b0, b1, s), t + (inner ? ((r() - 0.5) * 0.2) / nv : 0));
      if (k === 0) {
        p[1] -= H.roof === 'hide' ? r() * 0.3 : 0.1 + r() * 0.1;
      } else if (k < nv) {
        // bulge over the ribs, sag between them
        p[1] += Math.sin(Math.PI * t) * 0.22;
      }
      row.push(p);
    }
    grid.push(row);
  }
  const hide = H.roof === 'hide';
  // the roof's thick lower edge
  const rimTile = H.roof === 'hide' || H.roof === 'scales' ? 'hide0' : H.roof;
  const rimTint = lin(H.roof === 'thatch' || H.roof === 'shingles' ? H.roofTint : H.hide, 0.8);
  for (let i = 0; i < nu; i++) {
    const a = grid[i][0];
    const c = grid[i + 1][0];
    const drop = H.roof === 'thatch' ? 0.45 : 0.3;
    quadT(
      H.cast || m,
      [a[0], a[1] - drop, a[2]],
      [c[0], c[1] - drop, c[2]],
      c,
      a,
      rimTile,
      rimTint,
      [0.5, 0.5, 0.75, 0.75],
      [0, 0, 1, 0.15],
    );
  }
  const cells = [];
  for (let i = 0; i < nu; i++) {
    cells.push([]);
    for (let k = 0; k < nv; k++) {
      const tile = hide ? `hide${(r() * 8) | 0}` : H.roof;
      const base = hide && r() < 0.18 ? pick(H.hides, r) : H.hide;
      const tint = lin(hide ? base : H.roof === 'scales' ? H.hide : H.roofTint, 0.9 + r() * 0.16);
      cells[i].push([tile, tint]);
      // painted shadow low on the slope, light high up
      const lo = 0.7 + (0.25 * k) / nv;
      const hi = 0.7 + (0.25 * (k + 1)) / nv;
      quadT(H.cast || m, grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1], tile, tint, [lo, lo, hi, hi]);
    }
  }
  if (H.far) {
    farSlope(H.far, grid, cells, rimTile, rimTint, 2);
    farSlope(H.vfar, grid, cells, rimTile, rimTint, 4);
  }
  if (ribs) {
    // a cone's slopes meet at their sides, so each draws the rib at its start
    const last = b0 === b1 ? 0 : nu;
    for (let i = 0; i <= last; i += nu > 3 ? 2 : 1) {
      const col = grid[i];
      // a rib over the hide, poking out past the eave
      const past = lerp(col[nv], col[0], 1.07);
      past[1] -= 0.1;
      const mid = col[nv >> 1];
      const head = col[nv];
      rod(m, past, [mid[0], mid[1] + 0.14, mid[2]], 0.2, 0.2, 3, H.ribTile, WHITE, 1, Math.PI / 6, DOWN);
      rod(m, [mid[0], mid[1] + 0.14, mid[2]], [head[0], head[1] + 0.1, head[2]], 0.2, 0.2, 3, H.ribTile, WHITE, 1, Math.PI / 6, DOWN);
    }
  }
  return grid;
}

/**
 * Every step-th line of a grid, and the last.
 * @param {number} n
 * @param {number} step
 * @return {!Array<number>}
 */
function everyOther(n, step) {
  const out = [];
  for (let i = 0; i < n; i += step) {
    out.push(i);
  }
  out.push(n);
  return out;
}

/**
 * Adds the far version of a slope: patches step by step merged, the rim as
 * one strip.
 * @param {!Object} m FAR or VFAR list.
 * @param {!Array<!Array<!Array<number>>>} grid
 * @param {!Array<!Array<!Array>>} cells Tile and tint of each patch.
 * @param {string} rimTile
 * @param {!Array<number>} rimTint
 * @param {number} step
 */
function farSlope(m, grid, cells, rimTile, rimTint, step) {
  const nu = cells.length;
  const nv = cells[0].length;
  const a = grid[0][0];
  const c = grid[nu][0];
  quadT(m, [a[0], a[1] - 0.3, a[2]], [c[0], c[1] - 0.3, c[2]], c, a, rimTile, rimTint, [0.5, 0.5, 0.75, 0.75], [0, 0, 1, 0.15]);
  const us = everyOther(nu, step);
  const vs = everyOther(nv, step);
  for (let i = 0; i + 1 < us.length; i++) {
    for (let k = 0; k + 1 < vs.length; k++) {
      const [i0, i1, k0, k1] = [us[i], us[i + 1], vs[k], vs[k + 1]];
      const [tile, tint] = cells[i0][k0];
      const lo = 0.7 + (0.25 * k0) / nv;
      const hi = 0.7 + (0.25 * k1) / nv;
      quadT(m, grid[i0][k0], grid[i1][k0], grid[i1][k1], grid[i0][k1], tile, tint, [lo, lo, hi, hi]);
    }
  }
}

/**
 * Adds a hide or iron cone over a round tower or silo, with a crown of
 * spikes.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
function cone(m, b, q, R, H, r) {
  const tip = at(R, R.um, R.vm, R.e + R.rise);
  const n = q.length;
  const ring = q.map(([x, y]) => {
    const [u, v] = local(R, x, y);
    const d = Math.hypot(u - R.um, v - R.vm) || 1;
    const f = (d + R.o) / d;
    return at(R, R.um + (u - R.um) * f, R.vm + (v - R.vm) * f, R.e);
  });
  for (let i = 0; i < n; i++) {
    slope(m, ring[i], ring[(i + 1) % n], tip, tip, H, r, H.roof === 'hide');
  }
  if (H.hut) {
    // the ribs cross over the top and stick out like horns
    for (let i = 0; i < n; i += 2) {
      const foot = [ring[i][0], ring[i][1] + 0.1, ring[i][2]];
      const past = [tip[0] + (tip[0] - foot[0]) * 0.28, tip[1] + (tip[1] - foot[1]) * 0.28 + 0.2, tip[2] + (tip[2] - foot[2]) * 0.28];
      pole(m, [foot[0] + (foot[0] - tip[0]) * 0.1, foot[1] - 0.15, foot[2] + (foot[2] - tip[2]) * 0.1], past, 0.2, H.ribTile);
    }
    // a rope binding where they cross
    rod(m, [tip[0], tip[1] - 0.6, tip[2]], [tip[0], tip[1] + 0.1, tip[2]], 0.5, 0.35, 6, 'logRope');
    for (let i = 0; i < n; i++) {
      beam(m, ring[i], ring[(i + 1) % n], 0.2, 'log', 1, DOWN);
    }
    return;
  }
  // spike crown round the tip and a tall point
  const crownH = tip[1] - R.rise * 0.35;
  const cr = (R.rad + R.o) * 0.35;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const dir = [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8];
    spike(m, [tip[0] + Math.cos(a) * cr, crownH, tip[2] + Math.sin(a) * cr], dir, R.rad * 0.6 + 0.6, 0.22);
  }
  spike(m, [tip[0], tip[1] - 0.6, tip[2]], [0, 1, 0], 3 + R.rad * 0.4, 0.4);
  for (const far of [H.far, H.vfar]) {
    rod(far, [tip[0], tip[1] - 0.6, tip[2]], [tip[0], tip[1] + 2.4 + R.rad * 0.4, tip[2]], 0.4, 0, 4, 'iron', WHITE, 1.1);
  }
  // iron bands round the foot of the cone
  for (let i = 0; i < n; i++) {
    beam(m, ring[i], ring[(i + 1) % n], 0.22, 'woodDark', 1, DOWN);
  }
}

/**
 * Adds the roof of a building with its crest, ribs, horns and barge boards.
 * @param {!Object} m THINGS list.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
function roof(m, b, q, R, H, r) {
  const {o, e} = R;
  if (!H.d) {
    H.d = m;
  }
  switch (R.type) {
    case 'cone':
      cone(m, b, q, R, H, r);
      return;
    case 'f':
      flatRoof(m, b, q, R, H, r);
      return;
    case 'mono': {
      const lo = [at(R, R.u0 - o, R.v0 - o, e), at(R, R.u1 + o, R.v0 - o, e)];
      const hi = [at(R, R.u1 + o, R.v1 + o, e + R.rise), at(R, R.u0 - o, R.v1 + o, e + R.rise)];
      slope(m, lo[0], lo[1], hi[0], hi[1], H, r, H.roof === 'hide');
      pole(m, [hi[1][0], hi[1][1] + 0.1, hi[1][2]], [hi[0][0], hi[0][1] + 0.1, hi[0][2]], 0.3, H.ribTile);
      // barge boards up the sloping sides
      beam(m, lo[0], hi[1], 0.22, 'woodDark');
      beam(m, lo[1], hi[0], 0.22, 'woodDark');
      return;
    }
  }
  const hip = R.type === 'p';
  const zr = e + R.rise;
  const E = [at(R, R.u0 - o, R.v0 - o, e), at(R, R.u1 + o, R.v0 - o, e), at(R, R.u1 + o, R.v1 + o, e), at(R, R.u0 - o, R.v1 + o, e)];
  const R0 = at(R, R.r0, R.vm, zr + R.wobble);
  const R1 = at(R, R.r1, R.vm, zr - R.wobble);
  slope(m, E[0], E[1], R1, R0, H, r, H.roof === 'hide');
  slope(m, E[2], E[3], R0, R1, H, r, H.roof === 'hide');
  if (hip) {
    slope(m, E[3], E[0], R0, R0, H, r, false);
    slope(m, E[1], E[2], R1, R1, H, r, false);
  } else {
    // barge boards along the gables
    for (const [a, c] of [
      [E[0], R0],
      [E[3], R0],
      [E[1], R1],
      [E[2], R1],
    ]) {
      beam(m, [a[0], a[1] + 0.2, a[2]], [c[0], c[1] + 0.25, c[2]], 0.26, 'woodDark');
    }
  }
  // rafter ends under the eaves, from the wall top out to the edge
  if (b.k !== 'o') {
    const k = o / R.run;
    for (const [v, out] of [
      [R.v0, -1],
      [R.v1, 1],
    ]) {
      for (let u = R.u0 + 0.3; u < R.u1; u += 0.9) {
        // under the roof, which sags by up to 0.3 at the edge
        const z = e - 0.5;
        rod(
          H.dn,
          at(R, u, v + out * 0.05, z + R.rise * k * 0.85),
          at(R, u, v + out * (o - 0.1), z),
          0.18,
          0.18,
          3,
          H.ribTile === 'logDark' ? 'woodDark' : 'wood',
          WHITE,
          0.9,
          -Math.PI / 6,
          UP,
        );
      }
    }
  }
  // tusks out of the eave corners
  if (H.tusks) {
    for (const c of E) {
      const [u, v] = local(R, c[0], c[2]);
      const out = norm2(u - R.um, v - R.vm);
      curve(
        m,
        [c[0], c[1] - 0.2, c[2]],
        at(R, u + out[0] * 1.1, v + out[1] * 1.1, c[1] - 0.1),
        at(R, u + out[0] * 0.9, v + out[1] * 0.9, c[1] + 1.3),
        0.26,
        'bone',
        5,
      );
    }
  }
  // an ox skull high on each gable
  if (!hip && H.fancy > 0.55 && b.k !== 'o') {
    for (const [u, side] of [
      [R.u0, -1],
      [R.u1, 1],
    ]) {
      const zs = e + R.rise * 0.62;
      const D = {dir: [-R.uy * side, R.ux * side], nrm: [R.ux * side, R.uy * side]};
      skull(H.d, at(R, u + side * 0.05, R.vm, zs), D, 0.7);
    }
  }
  // the ridge: a thick log
  const lift = 0.3;
  const ridge = [
    [R0[0], R0[1] + lift, R0[2]],
    [R1[0], R1[1] + lift, R1[2]],
    H.roof === 'thatch' ? 0.5 : 0.36,
    H.roof === 'thatch' ? 'thatch' : H.ribTile,
  ];
  pole(m, ...ridge, 1, DOWN);
  for (const far of [H.far, H.vfar]) {
    rod(far, ridge[0], ridge[1], ridge[2], ridge[2], 3, ridge[3], WHITE, 1, Math.PI / 6, DOWN);
  }
  crest(m, R, R0, R1, H, r);
  // crossed horns of poles past both ends of the ridge
  if (H.horns) {
    for (const [ru, side, Rz] of [
      [R.r0, -1, R0[1]],
      [R.r1, 1, R1[1]],
    ]) {
      for (const s of [-1, 1]) {
        const a = at(R, ru - side * 0.2, R.vm + s * 1.2, Rz - 1.2);
        const c = at(R, ru + side * 0.4, R.vm - s * 0.4, Rz + 1.2);
        const tip = at(R, ru + side * 0.9, R.vm - s * 1.1, Rz + 2.3);
        curve(m, a, c, tip, 0.22, H.ribTile, 3);
      }
      if (H.tusks) {
        for (const s of [-1, 1]) {
          const a = at(R, ru + side * 0.3, R.vm + s * 0.5, Rz - 0.6);
          curve(m, a, at(R, ru + side * 1.6, R.vm + s * 0.9, Rz - 0.2), at(R, ru + side * 1.4, R.vm + s * 0.4, Rz + 1.4), 0.3, 'bone', 6);
        }
      }
    }
  }
}

/**
 * Adds a crest along the ridge: iron spikes, sharpened stakes or tusks.
 * @param {!Object} m
 * @param {!Object} R
 * @param {!Array<number>} R0
 * @param {!Array<number>} R1
 * @param {!Object} H
 * @param {function(): number} r
 */
function crest(m, R, R0, R1, H, r) {
  const len = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
  const count = Math.floor(len / (H.crest === 'stakes' ? 1 : 1.8));
  const across = [-R.uy, 0, R.ux];
  for (let k = 1; k <= count; k++) {
    const t = k / (count + 1);
    const p = [R0[0] + (R1[0] - R0[0]) * t, R0[1] + (R1[1] - R0[1]) * t + 0.45, R0[2] + (R1[2] - R0[2]) * t];
    switch (H.crest) {
      case 'spikes': {
        const h = 0.9 + r() * 0.5;
        spike(m, p, [0, 1, 0], h, 0.2);
        rod(H.far, p, [p[0], p[1] + h, p[2]], 0.2, 0, 3, 'iron', WHITE, 1.1);
        break;
      }
      case 'stakes': {
        const s = k % 2 ? 1 : -1;
        const tip = [p[0] + across[0] * s * 0.25, p[1] + 1 + r() * 0.3, p[2] + across[2] * s * 0.25];
        rod(m, [p[0] - across[0] * s * 0.15, p[1] - 0.5, p[2] - across[2] * s * 0.15], tip, 0.16, 0.14, 4, 'wood');
        rod(
          H.far,
          [p[0] - across[0] * s * 0.15, p[1] - 0.5, p[2] - across[2] * s * 0.15],
          [tip[0], tip[1] + 0.4, tip[2]],
          0.18,
          0,
          3,
          'wood',
        );
        spike(m, tip, [across[0] * s * 0.24, 0.97, across[2] * s * 0.24], 0.4, 0.15, 'woodLight');
        break;
      }
      case 'tusks':
        if (k % 2) {
          for (const s of [-1, 1]) {
            curve(
              m,
              p,
              [p[0] + across[0] * s * 0.9, p[1] + 0.3, p[2] + across[2] * s * 0.9],
              [p[0] + across[0] * s * 0.5, p[1] + 1.2, p[2] + across[2] * s * 0.5],
              0.16,
              'bone',
              4,
            );
          }
        }
        break;
    }
  }
}

/**
 * Adds a flat roof of stitched hides, cut into patches on a grid.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
function flatRoof(m, b, q, R, H, r) {
  const z = R.top;
  patches(q, 2.6, (cell, x0, y0) => {
    const tile = `hide${(r() * 8) | 0}`;
    const tint = lin(H.hides[(r() * H.hides.length) | 0], 0.85 + r() * 0.15);
    for (const [a, c, d] of cell) {
      poly(
        H.cast,
        [
          [a[0], z, a[1]],
          [c[0], z, c[1]],
          [d[0], z, d[1]],
        ],
        [a, c, d].map(([x, y]) => uvIn(tile, (x - x0) / 2.6, (y - y0) / 2.6)),
        tint,
        0.85,
      );
    }
  });
  // far away in cells twice and four times as big
  for (const [far, size] of [
    [H.far, 5.2],
    [H.vfar, 10.4],
  ]) {
    patches(q, size, (cell, x0, y0) => {
      const tile = `hide${((x0 * 7 + y0 * 13) / size) & 7}`;
      const tint = lin(H.hides[((x0 + y0) / size) & 3] || H.hide, 0.92);
      for (const [a, c, d] of cell) {
        poly(
          far,
          [
            [a[0], z, a[1]],
            [c[0], z, c[1]],
            [d[0], z, d[1]],
          ],
          [a, c, d].map(([x, y]) => uvIn(tile, (x - x0) / size, (y - y0) / size)),
          tint,
          0.85,
        );
      }
    });
  }
  // log ends sticking out under the parapet, spikes along its top
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    for (let s = 0.8; s < len - 0.4; s += 1.6) {
      const x = ax + ((bx - ax) * s) / len;
      const y = ay + ((by - ay) * s) / len;
      pole(H.d, [x - nx * 0.3, z - 0.25, y - ny * 0.3], [x + nx * 0.55, z - 0.3, y + ny * 0.55], 0.22, 'log');
      if (H.fancy < 0.7) {
        // a sharpened stake leaning out
        const top = [x + nx * 0.15, z + 0.9 + ((s * 7) % 1) * 0.3, y + ny * 0.15];
        pole(H.d, [x - nx * 0.05, z - 0.4, y - ny * 0.05], top, 0.18, 'wood');
        spike(H.d, top, [nx * 0.15, 0.99, ny * 0.15], 0.4, 0.17, 'woodLight');
      }
    }
  }
}

// ------------------------------------------------------------------- style

/**
 * Picks one of a list.
 * @param {!Array} a
 * @param {function(): number} r
 * @return {*}
 */
const pick = (a, r) => a[(r() * a.length) | 0];

/**
 * How a building looks: wall families per floor, colours, roof, crest and
 * ornaments, chosen by its kind and by chance.
 * @param {!Object} b
 * @param {function(): number} r
 * @return {!Object}
 */
function styleOf(b, r) {
  const H = {
    ground: 'fach',
    upper: 'fach',
    gable: 'fach',
    deco: pick(['cross', 'curved', 'mann', 'cross', 'plain'], r),
    win: pick(['winRed', 'winWood', 'winCross', 'winRed', 'winShut'], r),
    door: r() < 0.7 ? 'door' : 'doorHide',
    // which bays have windows, repeating from the corners inwards
    wins: pick(['w-', 'ww-', 'w', 'w-', 'w--', 'ww--'], r),
    plaster: lin(pick(PLASTER, r)),
    stone: lin(pick(STONE, r)),
    planks: lin(pick(PLANKS, r)),
    logs: lin(pick(LOGS, r)),
    hides: HIDES[b.c] || HIDES.l,
    hide: '',
    roof: 'hide',
    roofTint: pick(THATCH, r),
    ribTile: pick(['log', 'logDark', 'logDark', 'wood'], r),
    crest: pick(['spikes', 'stakes', 'spikes', 'tusks'], r),
    horns: true,
    tusks: false,
    jetty: 0,
    post: r() < 0.5 ? 'woodDark' : 'postIron',
    bayW: 1.7,
    fancy: r(),
    flowers: r() < 0.3,
    bands: r() < 0.5,
  };
  switch (b.k) {
    case 'h': {
      const f = r();
      if (f < 0.6) {
        H.ground = r() < 0.15 ? 'stone' : 'fach';
        H.jetty = 0.2;
      } else if (f < 0.85) {
        H.ground = H.upper = H.gable = 'adobe';
        H.post = 'logRope';
      } else {
        H.ground = H.upper = 'logs';
        H.gable = r() < 0.5 ? 'planks' : 'logs';
        H.post = 'logDark';
      }
      H.tusks = r() < 0.25;
      H.roof = r() < 0.3 ? 'scales' : 'hide';
      break;
    }
    case 'y':
    case 'd':
    case 'g':
    case 'i':
      H.ground = pick(['stone', 'adobe', 'adobe', 'planks', 'logs'], r);
      H.upper = H.gable = pick(['planks', 'fach', 'adobe', 'logs'], r);
      H.deco = pick(['cross', 'brace', 'mann'], r);
      H.roof = b.k === 'g' ? pick(['shingles', 'hide'], r) : pick(['thatch', 'thatch', 'hide', 'hide', 'shingles'], r);
      H.crest = H.roof === 'thatch' ? 'none' : pick(['spikes', 'stakes', 'none'], r);
      H.horns = r() < 0.5;
      H.bayW = 2.2;
      H.post = 'log';
      break;
    case 'o':
      // open shelters as pale hide pavilions on poles
      H.ground = H.upper = H.gable = 'none';
      H.roof = pick(['thatch', 'hide', 'hide'], r);
      H.hides = pick([HIDES.w, HIDES.l, HIDES.r], r);
      H.crest = 'none';
      H.horns = r() < 0.4;
      break;
    case 'c':
      H.ground = H.upper = H.gable = 'stone';
      H.roof = 'scales';
      H.deco = 'cross';
      H.slits = true;
      H.hides = HIDES.r;
      H.crest = 'spikes';
      H.tusks = true;
      H.bayW = 2.2;
      break;
    case 't':
    case 's':
      H.ground = H.upper = H.gable = b.k === 't' ? 'stone' : 'adobe';
      H.plaster = lin(pick(['#f4ece0', '#ece4d8', '#f0e0c8'], r));
      H.roof = b.k === 't' ? 'iron' : 'hide';
      H.hides = HIDES.r;
      H.bands = true;
      H.post = 'logRope';
      H.slits = true;
      H.bayW = 2.2;
      break;
    default:
      // big halls of stone with log bands, like a fortress
      H.ground = 'stone';
      H.upper = H.gable = pick(['adobe', 'planks'], r);
      H.bands = true;
      H.bayW = 2.4;
      H.post = 'logRope';
  }
  if (b.enter && b.k === 'h') {
    // the great houses: stone below, a rich timber frame above
    H.ground = 'stone';
    H.upper = H.gable = 'fach';
    H.deco = pick(['mann', 'curved'], r);
    H.wins = pick(['ww-', 'w-'], r);
    H.jetty = 0.25;
    H.post = 'postIron';
    H.flowers = true;
    H.tusks = true;
    H.roof = b.enter === 'townhall' || b.enter === 'hq' ? 'scales' : 'hide';
  }
  if (H.roof === 'scales') {
    H.hides = pick([HIDES.r, HIDES.r, HIDES.o, HIDES.d], r);
  }
  H.hide = pick(H.hides, r);
  return H;
}

/**
 * The tile of a bay by the family of its wall and its role there.
 * @param {!Object} H
 * @param {string} fam
 * @param {string} role 'door', 'barn', 'win', 'wall', 'end', 'gable' or 'gableWin'.
 * @return {string}
 */
function bayTile(H, fam, role) {
  if (role === 'barn') {
    return 'barn';
  }
  switch (fam) {
    case 'fach':
      switch (role) {
        case 'door':
          return H.door;
        case 'win':
          return H.win;
        case 'end':
          return 'brace';
        case 'gable':
          return 'attic';
        case 'gableWin':
          return 'atticWin';
        default:
          return H.deco;
      }
    case 'adobe':
      return role === 'door' ? (H.door === 'door' ? 'doorAdobe' : H.door) : role === 'win' || role === 'gableWin' ? 'adobeWin' : 'adobe';
    case 'logs':
      return role === 'door' ? 'doorLogs' : role === 'win' || role === 'gableWin' ? 'logsWin' : 'logs';
    case 'planks':
      return role === 'door' ? 'doorPlanks' : role === 'win' || role === 'gableWin' ? 'planksWin' : 'planks';
    default:
      return role === 'door' ? 'doorStone' : role === 'win' || role === 'gableWin' ? (H.slits ? 'stoneSlit' : 'stoneWin') : 'stone';
  }
}

/**
 * The tint of a wall family.
 * @param {!Object} H
 * @param {string} fam
 * @return {!Array<number>}
 */
function tintOf(H, fam) {
  switch (fam) {
    case 'stone':
      return H.stone;
    case 'planks':
      return H.planks;
    case 'logs':
      return H.logs;
    default:
      return H.plaster;
  }
}

// ------------------------------------------------------------------- walls

/**
 * The roof line over a wall as straight pieces: [s, z, slope] where the wall
 * must stay below z + slope * (s' - s).
 * @param {!Object} R
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off How far the wall stands out.
 * @param {number} s0
 * @param {number} s1
 * @return {!Array<!Array<number>>}
 */
function roofLine(R, A, dir, nrm, off, s0, s1) {
  const pts = [];
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.25));
  for (let k = 0; k <= n; k++) {
    const s = s0 + ((s1 - s0) * k) / n;
    pts.push([s, roofZ(R, A[0] + dir[0] * s + nrm[0] * off, A[1] + dir[1] * s + nrm[1] * off) - 0.08]);
  }
  const lines = [];
  for (let k = 0; k < n; k++) {
    const slope = (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]);
    const last = lines[lines.length - 1];
    if (last && Math.abs(last[2] - slope) < 1e-3) {
      continue;
    }
    lines.push([pts[k][0], pts[k][1], slope]);
  }
  return lines;
}

/**
 * How high the roof line is at s.
 * @param {!Array<!Array<number>>} lines
 * @param {number} s
 * @return {number}
 */
const lineAt = (lines, s) => Math.min(...lines.map(([ls, lz, k]) => lz + k * (s - ls)));

/**
 * Where the bays of a wall begin and end.
 * @param {number} L
 * @param {number} bayW
 * @param {number} door Width of a wide door bay in the middle, or 0.
 * @return {!Array<number>}
 */
function columns(L, bayW, door) {
  if (door && L > door + 1) {
    const side = (L - door) / 2;
    const k = Math.max(1, Math.round(side / bayW));
    const cols = [];
    for (let i = 0; i <= k; i++) {
      cols.push((side * i) / k);
    }
    for (let i = 0; i <= k; i++) {
      cols.push(side + door + (side * i) / k);
    }
    return cols;
  }
  const n = Math.max(1, Math.round(L / bayW));
  return Array.from({length: n + 1}, (_, i) => (L * i) / n);
}

/**
 * The role of a bay in a row.
 * @param {!Object} H
 * @param {!Object} b
 * @param {number} j
 * @param {number} nb
 * @param {number} row 0 for the ground floor.
 * @param {boolean} gable
 * @param {number} door Index of the door bay on this wall, or -1.
 * @param {boolean} barnDoor
 * @return {string}
 */
function roleOf(H, b, j, nb, row, gable, door, barnDoor) {
  if (row === 0 && door >= 0 && (j === door || (barnDoor && nb >= 4 && j === door - 1))) {
    return barnDoor ? 'barn' : 'door';
  }
  const k = Math.min(j, nb - 1 - j);
  if (gable) {
    return Math.abs(j - (nb - 1) / 2) < 0.6 && row === -1 ? 'gableWin' : 'gable';
  }
  const barnish = 'ydgim'.includes(b.k);
  if (barnish) {
    return row === 0 && k > 0 && k % 3 === 1 && nb >= 3 ? 'win' : 'wall';
  }
  if (nb >= 3 && k === 0) {
    return 'end';
  }
  const w = H.wins;
  return w[(k - (nb >= 3 ? 1 : 0) + row) % w.length] === 'w' ? 'win' : 'wall';
}

/**
 * How far wall ends reach past each corner per metre out from the wall, so
 * that faces standing out from two walls meet in a mitre.
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>}
 */
function cornerReach(q) {
  const n = q.length;
  return q.map((c, i) => {
    const a = q[(i + n - 1) % n];
    const d = q[(i + 1) % n];
    const e1 = [c[0] - a[0], c[1] - a[1]];
    const e2 = [d[0] - c[0], d[1] - c[1]];
    const turn = Math.atan2(e1[0] * e2[1] - e1[1] * e2[0], e1[0] * e2[0] + e1[1] * e2[1]);
    return clamp(Math.tan(turn / 2), -1.5, 1.5);
  });
}

/**
 * Adds all walls of a building, bay by bay, up under the roof, with corner
 * posts, storey beams and the joist ends of the jetties.
 * @param {!Object} L Lists: low (ground floor) and up (the rest).
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F Floors: base, top, n, sh.
 * @param {number} front Index of the street side.
 * @param {function(): number} r
 */
function walls(L, b, q, R, H, F, front, r) {
  const n = q.length;
  const reach = cornerReach(q);
  const barnDoor = 'ydgi'.includes(b.k);
  for (let i = 0; i < n; i++) {
    const A = q[i];
    const B = q[(i + 1) % n];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const back = [-nrm[0], 0, -nrm[1]];
    const isFront = i === front;
    const cols = columns(len, H.bayW, isFront && b.enter ? 2.4 : 0);
    const nb = cols.length - 1;
    let door = -1;
    if (isFront) {
      door = b.enter ? cols.findIndex(c => c > len / 2 - 0.1) - 1 : nb >> 1;
      b.door = {s0: cols[door], s1: cols[door + 1], A, dir, nrm, len, edge: i};
      // keep the way to the door free: 3 m out, as wide as the doorway
      const mid = (cols[door] + cols[door + 1]) / 2;
      for (const out of [1.2, 2.6]) {
        fileDoor(A[0] + dir[0] * mid + nrm[0] * out, A[1] + dir[1] * mid + nrm[1] * out, 1.4);
      }
    }
    const top = F.base + F.n * F.sh;
    const lines = roofLine(R, A, dir, nrm, H.jetty * (F.n - 1), -1, len + 1);
    const peak = Math.max(...lines.map(([s, z]) => z), lineAt(lines, len));
    // rows: the storeys, then rows of gable up to the peak
    const rows = [];
    for (let k = 0; k < F.n; k++) {
      rows.push({z0: F.base + k * F.sh, k, gable: false});
    }
    for (let z = top, g = -1; z < peak - 0.05; z += F.sh, g--) {
      rows.push({z0: z, k: g, gable: true});
    }
    const keep = [H.d, H.dn];
    for (const row of rows) {
      const off = H.jetty * (row.gable ? F.n - 1 : row.k);
      const z1 = row.z0 + F.sh;
      const fam = row.gable ? H.gable : row.k === 0 ? H.ground : H.upper;
      const out = row.k === 0 ? L.low : L.up;
      if (b.enter) {
        H.d = out.d;
        H.dn = out.n;
      }
      const tint = tintOf(H, fam);
      for (let j = 0; j < nb; j++) {
        const s0 = j === 0 ? -off * reach[i] : cols[j];
        const s1 = j === nb - 1 ? len + off * reach[(i + 1) % n] : cols[j + 1];
        const role = roleOf(H, b, j, nb, row.gable ? row.k : row.k, row.gable, door, barnDoor);
        const tile = bayTile(H, fam, role);
        const mirror = role === 'barn' ? j === door - 1 : j > (nb - 1) / 2;
        if (role === 'door' && b.enter) {
          // an open doorway: only the lintel part of the bay
          piece(
            out.wall,
            [
              [s0, row.z0 + 2.35],
              [s1, row.z0 + 2.35],
              [s1, z1],
              [s0, z1],
            ],
            lines,
            A,
            dir,
            nrm,
            off,
            cols[j],
            cols[j + 1],
            row.z0,
            F.sh,
            tile,
            tint,
            mirror,
            F.base,
          );
          continue;
        }
        piece(
          out.wall,
          [
            [s0, row.z0],
            [s1, row.z0],
            [s1, z1],
            [s0, z1],
          ],
          lines,
          A,
          dir,
          nrm,
          off,
          cols[j],
          cols[j + 1],
          row.z0,
          F.sh,
          tile,
          tint,
          mirror,
          F.base,
        );
        if (role === 'win' && !row.gable) {
          windowFrame(H, fam, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh);
          if (tile !== 'winShut' && tile !== 'planksWin' && r() < 0.22) {
            litPane(H, fam, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh, mirror);
          }
        }
        if (role === 'door') {
          doorFrame(H, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh);
        }
      }
      // very far away the bays merge in threes, painted like the middle one
      const groups = Math.ceil(nb / 3);
      for (let g = 0; g < groups; g++) {
        const j0 = Math.round((nb * g) / groups);
        const j1 = Math.round((nb * (g + 1)) / groups);
        const s0 = j0 === 0 ? -off * reach[i] : cols[j0];
        const s1 = j1 === nb ? len + off * reach[(i + 1) % n] : cols[j1];
        const role = roleOf(H, b, (j0 + j1 - 1) >> 1, nb, row.k, row.gable, door, barnDoor);
        const tile = bayTile(H, fam, role === 'door' || role === 'barn' ? 'wall' : role);
        piece(
          H.vfar,
          [
            [s0, row.z0],
            [s1, row.z0],
            [s1, z1],
            [s0, z1],
          ],
          lines,
          A,
          dir,
          nrm,
          off,
          cols[j0],
          cols[j1],
          row.z0,
          F.sh,
          tile,
          tint,
          false,
          F.base,
        );
      }
      if (row.gable || H.ground === 'none') {
        continue;
      }
      // the beam along the top of the storey, standing proud of the wall;
      // beams of neighbouring walls differ in thickness so their faces do not
      // fight where they cross at the corner
      const t = 0.32 + 0.07 * (n % 2 && i === n - 1 ? -1 : i % 2);
      const zb = z1 - 0.05;
      // the front 2.5 cm off a jetty of 0.2 or 0.25 above
      const bo = off + 0.225 - t / 2;
      if (zb < lineAt(lines, len / 2) + 0.1) {
        // past the corners, but not into the beams of the next house of a row
        const e0 = rowGoesOn(b, A, dir, nrm, -0.3) ? 0 : -off * reach[i] - 0.1;
        const e1 = rowGoesOn(b, A, dir, nrm, len + 0.3) ? len : len + off * reach[(i + 1) % n] + 0.1;
        const p0 = [A[0] + dir[0] * e0 + nrm[0] * bo, zb, A[1] + dir[1] * e0 + nrm[1] * bo];
        const p1 = [A[0] + dir[0] * e1 + nrm[0] * bo, zb, A[1] + dir[1] * e1 + nrm[1] * bo];
        const wood = H.post === 'postIron' ? 'woodDark' : H.post === 'logRope' ? 'log' : H.post;
        beam(out.t, p0, p1, t, wood, 1, back);
        beam(H.far, p0, p1, t, wood, 1, [back, UP, DOWN]);
      }
      // a log band lashed to stone and clay walls, held by iron brackets
      if (H.bands && (fam === 'stone' || fam === 'adobe') && len > 2) {
        const zl = row.z0 + F.sh * 0.84;
        // the brackets end 3.5 cm under the storey beam
        const zc = Math.min(zl, zb - t / 2 - 0.275);
        const q0 = [A[0] + nrm[0] * (off + 0.16), zl, A[1] + nrm[1] * (off + 0.16)];
        const q1 = [A[0] + dir[0] * len + nrm[0] * (off + 0.16), zl, A[1] + dir[1] * len + nrm[1] * (off + 0.16)];
        pole(out.t, q0, q1, 0.3, 'logRope', 1, back);
        for (let s = 0.8; s < len - 0.5; s += 2.2) {
          const c = [A[0] + dir[0] * s + nrm[0] * (off + 0.1), zc, A[1] + dir[1] * s + nrm[1] * (off + 0.1)];
          box(H.dn, c, [dir[0] * 0.09, 0, dir[1] * 0.09], [0, 0.24, 0], [nrm[0] * 0.13, 0, nrm[1] * 0.13], 'iron', WHITE, 'iron', back);
        }
      }
      // joist ends under a jetty
      if (H.jetty && row.k < F.n - 1) {
        for (let s = 0.5; s < len - 0.3; s += 0.9) {
          const x = A[0] + dir[0] * s;
          const y = A[1] + dir[1] * s;
          rod(
            H.dn,
            [x + nrm[0] * (off - 0.1), z1 - 0.15, y + nrm[1] * (off - 0.1)],
            [x + nrm[0] * (off + H.jetty + 0.12), z1 - 0.15, y + nrm[1] * (off + H.jetty + 0.12)],
            0.2,
            0.2,
            3,
            'woodDark',
            WHITE,
            1,
            -Math.PI / 6,
            UP,
          );
        }
      }
    }
    [H.d, H.dn] = keep;
  }
  corners(L, b, q, R, H, F, reach);
}

// Where the painted window sits in its bay, by wall family: half its width
// as part of the bay, and its foot and head as parts of the storey.
const PANES = {
  fach: [0.205, 0.355, 0.707],
  adobe: [0.227, 0.433, 0.707],
  logs: [0.176, 0.433, 0.668],
  planks: [0.176, 0.433, 0.648],
  stone: [0.188, 0.434, 0.688],
};

/**
 * Builds a chunky frame round a painted window: a heavy lintel, posts, a
 * sill, and on some houses a box of flowers.
 * @param {!Object} H
 * @param {string} fam
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0 Foot of the storey.
 * @param {number} sh Height of the storey.
 */
function windowFrame(H, fam, A, dir, nrm, off, c0, c1, z0, sh) {
  const [wf, f0, f1] = PANES[fam] || PANES.fach;
  if (fam === 'stone' && H.slits) {
    return;
  }
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * wf + 0.04;
  const zb = z0 + sh * f0 - 0.06;
  const zt = z0 + sh * f1 + 0.06;
  const p = (s, out, h) => [A[0] + dir[0] * s + nrm[0] * (off + out), h, A[1] + dir[1] * s + nrm[1] * (off + out)];
  const rough = fam === 'adobe' || fam === 'logs';
  const wood = rough ? 'log' : 'woodDark';
  const back = [-nrm[0], 0, -nrm[1]];
  // a lintel and a sill standing out of the wall; the posts are painted
  const over = rough ? 0.3 : 0.18;
  rod(H.d, p(sm - hw - over, 0.1, zt + 0.08), p(sm + hw + over, 0.1, zt + 0.08), 0.2, 0.2, 4, wood, WHITE, 1, 0, back);
  beam(H.d, p(sm - hw - 0.12, 0.12, zb - 0.02), p(sm + hw + 0.12, 0.12, zb - 0.02), 0.15, 'woodLight', 1, back);
  if (!H.flowers || rough || (sm * 7.3) % 1 < 0.4) {
    return;
  }
  const ex = [dir[0] * hw, 0, dir[1] * hw];
  const ez = [nrm[0] * 0.13, 0, nrm[1] * 0.13];
  box(H.d, p(sm, 0.25, zb - 0.1), ex, [0, 0.12, 0], ez, 'crate', WHITE, 'flowers', back);
  // flowers spilling over the edge
  quadT(H.d, p(sm - hw, 0.39, zb - 0.1), p(sm + hw, 0.39, zb - 0.1), p(sm + hw, 0.41, zb + 0.16), p(sm - hw, 0.41, zb + 0.16), 'flowers');
}

/**
 * Lays a pane of warm light over a painted window, as if a fire burned
 * inside.
 * @param {!Object} H
 * @param {string} fam
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0
 * @param {number} sh
 * @param {boolean} mirror
 */
function litPane(H, fam, A, dir, nrm, off, c0, c1, z0, sh, mirror) {
  const [wf, f0, f1] = PANES[fam] || PANES.fach;
  if (fam === 'stone' && H.slits) {
    return;
  }
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * (wf - 0.03);
  const zb = z0 + sh * (f0 + 0.015);
  const zt = z0 + sh * (f1 - 0.015);
  // 5 cm out: closer, the pane and the painted window flicker from afar
  const p = (s, h) => [A[0] + dir[0] * s + nrm[0] * (off + 0.05), h, A[1] + dir[1] * s + nrm[1] * (off + 0.05)];
  const a = mirror ? 1 : 0;
  quadT(H.lit, p(sm - hw, zb), p(sm + hw, zb), p(sm + hw, zt), p(sm - hw, zt), fam === 'adobe' ? 'litHole' : 'litPane', WHITE, GLOW, [
    a,
    0,
    1 - a,
    1,
  ]);
}

/**
 * Builds a heavy frame round a painted door: posts banded with iron, a
 * thick lintel with spiked ends.
 * @param {!Object} H
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0 Foot of the storey.
 * @param {number} sh Height of the storey.
 */
function doorFrame(H, A, dir, nrm, off, c0, c1, z0, sh) {
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * 0.3 + 0.05;
  const zt = z0 + sh * 0.766 + 0.08;
  const p = (s, out, h) => [A[0] + dir[0] * s + nrm[0] * (off + out), h, A[1] + dir[1] * s + nrm[1] * (off + out)];
  for (const s of [-hw, hw]) {
    rod(H.d, p(sm + s, 0.12, z0 - 0.3), p(sm + s, 0.12, zt), 0.24, 0.22, 4, 'postIron', WHITE, 1, -Math.atan2(nrm[1], nrm[0]), [
      -nrm[0],
      0,
      -nrm[1],
    ]);
  }
  rod(H.d, p(sm - hw - 0.45, 0.16, zt + 0.1), p(sm + hw + 0.45, 0.16, zt + 0.1), 0.32, 0.32, 6, 'log');
  for (const e of [-1, 1]) {
    spike(H.d, p(sm + e * (hw + 0.45), 0.16, zt + 0.1), [dir[0] * e, 0.25, dir[1] * e], 0.45, 0.2);
  }
}

/**
 * Adds one piece of wall: a bay cut to the roof line, mapped onto its tile.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} rect s, z corners.
 * @param {!Array<!Array<number>>} lines Roof line.
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0 Start of the bay, for the tile.
 * @param {number} c1 End of the bay.
 * @param {number} z0 Foot of the row.
 * @param {number} sh Height of a row.
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {boolean} mirror
 * @param {number} base Foot of the wall, for the painted shadow there.
 */
function piece(m, rect, lines, A, dir, nrm, off, c0, c1, z0, sh, tile, tint, mirror, base) {
  let pts = rect;
  for (const [ls, lz, k] of lines) {
    if (pts.length < 3) {
      return;
    }
    pts = clipHalf(pts, ([s, z]) => lz + k * (s - ls) - z);
  }
  if (pts.length < 3) {
    return;
  }
  const w = c1 - c0;
  poly(
    m,
    pts.map(([s, z]) => [A[0] + dir[0] * s + nrm[0] * off, z, A[1] + dir[1] * s + nrm[1] * off]),
    pts.map(([s, z]) => {
      const f = clamp((s - c0) / w, 0, 1);
      return uvIn(tile, mirror ? 1 - f : f, clamp((z - z0) / sh, 0, 1));
    }),
    tint,
    pts.map(([s, z]) => {
      const foot = clamp(0.68 + ((z - base) / 1.6) * 0.32, 0.68, 1);
      const eave = 1 - 0.3 * clamp((z - (lineAt(lines, s) - 1.4)) / 1.4, 0, 1);
      return foot * eave;
    }),
  );
}

/**
 * Adds the corner posts, storey by storey, following the jetties.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {!Array<number>} reach
 */
function corners(L, b, q, R, H, F, reach) {
  const n = q.length;
  for (let i = 0; i < n; i++) {
    if (reach[i] < 0.2 || (H.round && i % 3)) {
      continue;
    }
    const c = q[i];
    const a = q[(i + n - 1) % n];
    const d = q[(i + 1) % n];
    const la = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const ld = Math.hypot(d[0] - c[0], d[1] - c[1]);
    // the corner's outward direction, as long as one metre of jetty needs
    const n1 = [(c[1] - a[1]) / la, -(c[0] - a[0]) / la];
    const n2 = [(d[1] - c[1]) / ld, -(d[0] - c[0]) / ld];
    // where a row of houses joins, the house before has the post
    if (rowGoesOn(b, c, [-n2[1], n2[0]], n2, -0.3)) {
      continue;
    }
    const mx = n1[0] + n2[0];
    const my = n1[1] + n2[1];
    const k = 1 / Math.max(0.3, mx * n1[0] + my * n1[1]);
    const twist = -Math.atan2(n2[1], n2[0]);
    const sq = H.post === 'woodDark' || H.post === 'postIron';
    if (!H.jetty && L.low.t === L.up.t) {
      // without jetties one post runs up all storeys
      const x = c[0] + mx * k * 0.06;
      const y = c[1] + my * k * 0.06;
      const z1 = Math.min(F.base + F.n * F.sh, roofZ(R, x, y) - 0.05);
      rod(L.low.t, [x, F.base - 0.3, y], [x, z1, y], sq ? 0.46 : 0.5, sq ? 0.46 : 0.42, sq ? 4 : 6, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      rod(H.far, [x, F.base - 0.3, y], [x, z1, y], 0.46, 0.44, 4, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      continue;
    }
    for (let s = 0; s < F.n; s++) {
      const off = H.jetty * s + 0.06;
      const x = c[0] + mx * k * off;
      const y = c[1] + my * k * off;
      const z0 = s === 0 ? F.base - 0.3 : F.base + s * F.sh;
      const z1 = Math.min(F.base + (s + 1) * F.sh, roofZ(R, x, y) - 0.05);
      const m = s === 0 ? L.low.t : L.up.t;
      rod(m, [x, z0, y], [x, z1, y], sq ? 0.46 : 0.5, sq ? 0.46 : 0.42, sq ? 4 : 6, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      if (s === F.n - 1) {
        // far away one post from the plinth up
        rod(H.far, [c[0] + mx * k * 0.06, F.base - 0.3, c[1] + my * k * 0.06], [x, z1, y], 0.46, 0.44, 4, H.post, WHITE, 1, twist, [
          -mx,
          0,
          -my,
        ]);
      }
    }
  }
}

/**
 * Adds the stone plinth all round, a little wider than the walls.
 * @param {!Object} m WALLS list.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {number} lo Lowest ground.
 * @param {number} base Top of the plinth.
 * @param {!Object} H
 * @param {?Object} door Leaves a gap there.
 */
function plinth(m, b, q, lo, base, H, door) {
  const n = q.length;
  const reach = cornerReach(q);
  for (let i = 0; i < n; i++) {
    const A = q[i];
    const B = q[(i + 1) % n];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const o = 0.14;
    // no reach past a corner into the next house of a row
    const ends = [rowGoesOn(b, A, dir, nrm, -0.3) ? 0 : reach[i], rowGoesOn(b, A, dir, nrm, len + 0.3) ? 0 : reach[(i + 1) % n]];
    for (let s = -o; s < len + o - 0.01; s += 6) {
      const s1 = Math.min(len + o, s + 6);
      if (door && door.edge === i && s1 > door.s0 && s < door.s1) {
        // leave the doorway open
        for (const [g0, g1] of [
          [s, door.s0 + 0.15],
          [door.s1 - 0.15, s1],
        ]) {
          if (g1 > g0 + 0.05) {
            plinthPiece(m, A, dir, nrm, o, g0, g1, lo, base, H, len, ends);
          }
        }
        continue;
      }
      plinthPiece(m, A, dir, nrm, o, s, s1, lo, base, H, len, ends);
    }
  }
}

/**
 * One stretch of plinth, in rows of a metre so the tile does not stretch.
 * @param {!Object} m
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} o
 * @param {number} s0
 * @param {number} s1
 * @param {number} lo
 * @param {number} base
 * @param {!Object} H
 * @param {number} len Length of the wall.
 * @param {!Array<number>} ends Corner reach at its start and end.
 */
function plinthPiece(m, A, dir, nrm, o, s0, s1, lo, base, H, len, ends) {
  const pt = (s, z, out) => [A[0] + dir[0] * s + nrm[0] * out, z, A[1] + dir[1] * s + nrm[1] * out];
  // down to the ground under this piece only, not the lowest of the house
  let ground = Infinity;
  for (let k = 0; k <= Math.ceil((s1 - s0) / 1.5); k++) {
    const s = Math.min(s1, s0 + k * 1.5);
    ground = Math.min(ground, groundAt(A[0] + dir[0] * s + nrm[0] * 0.4, A[1] + dir[1] * s + nrm[1] * 0.4));
  }
  lo = Math.max(lo, ground);
  // the plinth leans out towards its foot, battered like a fort wall
  const out = z => o + 0.32 * clamp((base - z) / 1.4, 0, 1);
  // at the corners, by how far out from the wall: mitred, so the plinths of
  // two walls meet instead of overlapping
  const a = d => (s0 <= -o + 1e-6 ? -d * ends[0] : s0);
  const b = d => (s1 >= len + o - 1e-6 ? len + d * ends[1] : s1);
  // rows of the metre-high tile, stretched to 1.3 m at most
  const rows = Math.ceil((base - lo + 0.6) / 1.3 - 0.01);
  for (let k = 0; k < rows; k++) {
    const z1 = base - k * 1.3;
    const z0 = Math.max(lo - 0.6, z1 - 1.3);
    quadT(
      m,
      pt(a(out(z0)), z0, out(z0)),
      pt(b(out(z0)), z0, out(z0)),
      pt(b(out(z1)), z1, out(z1)),
      pt(a(out(z1)), z1, out(z1)),
      'plinth',
      H.stone,
      [0.6, 0.6, 0.85, 0.85],
      [0, 0, (s1 - s0) / 6, Math.min(1, z1 - z0)],
    );
  }
  // the top, a ledge back to the wall
  quadT(m, pt(a(o), base, o), pt(b(o), base, o), pt(b(-0.05), base, -0.05), pt(a(-0.05), base, -0.05), 'plinth', H.stone, 1, [
    0,
    0.8,
    (s1 - s0) / 6,
    1,
  ]);
  // far away one face down to the ground
  const foot = lo - 0.6;
  for (const far of [H.far, H.vfar]) {
    quadT(
      far,
      pt(a(out(foot)), foot, out(foot)),
      pt(b(out(foot)), foot, out(foot)),
      pt(b(o), base, o),
      pt(a(o), base, o),
      'plinth',
      H.stone,
      [0.6, 0.6, 0.85, 0.85],
      [0, 0, (s1 - s0) / 6, Math.min(1, base - foot)],
    );
  }
}

// ----------------------------------------------------------------- trimmings

/**
 * A point on the front wall: s along it, out from it, z high.
 * @param {!Object} D Door info.
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
const onWall = (D, s, out, z) => [D.A[0] + D.dir[0] * s + D.nrm[0] * out, z, D.A[1] + D.dir[1] * s + D.nrm[1] * out];

/**
 * Adds what makes a doorway: a step, maybe an awning of hide on two poles,
 * torches, a skull or a pair of tusks arching over it.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
function doorway(L, b, H, F, r) {
  const D = b.door;
  if (!D) {
    return;
  }
  const m = L.low.t;
  const sm = (D.s0 + D.s1) / 2;
  const g = groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * sm + D.nrm[k] * 1.2));
  const w = D.s1 - D.s0;
  const big = 'ydgi'.includes(b.k);
  const across = [D.dir[0] * w * 0.42, 0, D.dir[1] * w * 0.42];
  if (!big && b.enter) {
    // walk-in houses have their floor on the ground: a flat stone sill
    const g0 = groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * sm));
    box(m, onWall(D, sm, 0.05, g0 - 0.04), across, [0, 0.1, 0], [D.nrm[0] * 0.35, 0, D.nrm[1] * 0.35], 'rock', H.stone);
  } else if (!big) {
    // stone steps of 20 cm down along the wall, off the street: from a
    // landing at the door, or from the end of the porch if there is one
    const top = Math.max(F.base, g + 0.1);
    const porch = H.fancy < 0.45;
    const deep = [D.nrm[0] * 0.45, 0, D.nrm[1] * 0.45];
    const groundOn = s => groundAt(...[0, 2].map(k => onWall(D, s, 0.55, 0)[k]));
    const edge = porch ? w / 2 + 0.6 : w * 0.42;
    if (!porch) {
      box(m, onWall(D, sm, 0.55, (top + g - 0.4) / 2), across, [0, (top - g + 0.4) / 2, 0], deep, 'rock', H.stone);
    }
    // towards where the ground comes up to meet them
    const side = groundOn(sm + edge + 1) > groundOn(sm - edge - 1) ? 1 : -1;
    for (let k = 0; ; k++) {
      const s = sm + side * (edge + 0.16 + 0.32 * k);
      const z = top - 0.2 * (k + 1);
      const gs = groundOn(s);
      if (z < gs + 0.05 || s < 0.3 || s > D.len - 0.3) {
        break;
      }
      box(
        m,
        onWall(D, s, 0.55, (z + gs - 0.4) / 2),
        [D.dir[0] * 0.16, 0, D.dir[1] * 0.16],
        [0, (z - gs + 0.4) / 2, 0],
        deep,
        'rock',
        H.stone,
      );
    }
  }
  const zTop = F.base + Math.min(F.sh, 3.2);
  if (!big && (H.fancy < 0.45 || b.enter)) {
    // hide awning on two poles
    const out = 1.9;
    const hw = w / 2 + 0.5;
    for (const s of [-1, 1]) {
      const foot = onWall(D, sm + s * hw, out, groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * (sm + s * hw) + D.nrm[k] * out)) - 0.2);
      const head = onWall(D, sm + s * hw, out, zTop - 0.3);
      pole(m, foot, [head[0], head[1] + 0.5, head[2]], 0.16, H.ribTile);
      spike(L.low.d, [head[0], head[1] + 0.5, head[2]], [0, 1, 0], 0.4, 0.14, 'iron');
    }
    const tile = `hide${(r() * 8) | 0}`;
    const tint = lin(pick(H.hides, r));
    quadT(
      m,
      onWall(D, sm + hw, out, zTop - 0.2),
      onWall(D, sm - hw, out, zTop - 0.2),
      onWall(D, sm - hw, 0.1, zTop + 0.4),
      onWall(D, sm + hw, 0.1, zTop + 0.4),
      tile,
      tint,
      0.95,
    );
    beam(m, onWall(D, sm - hw - 0.2, out, zTop - 0.25), onWall(D, sm + hw + 0.2, out, zTop - 0.25), 0.16, 'wood');
    // a plank porch under it, on log ends
    if (!b.enter) {
      const zp = Math.max(F.base, g + 0.1) - 0.05;
      box(
        m,
        onWall(D, sm, 1.15, zp),
        [D.dir[0] * (hw + 0.1), 0, D.dir[1] * (hw + 0.1)],
        [0, 0.08, 0],
        [D.nrm[0] * 0.95, 0, D.nrm[1] * 0.95],
        'woodLight',
        WHITE,
        'floor',
      );
      // posts down to the ground, wherever it falls away
      for (const s of [-1, 1]) {
        for (const o of [0.35, 2]) {
          const f = onWall(D, sm + s * (hw - 0.05), o, 0);
          pole(L.low.d, [f[0], groundAt(f[0], f[2]) - 0.3, f[2]], [f[0], zp, f[2]], 0.18, 'log');
        }
      }
      beam(m, onWall(D, sm - hw, 2.05, zp - 0.12), onWall(D, sm + hw, 2.05, zp - 0.12), 0.16, 'wood');
    }
  }
  // torches on brackets either side
  for (const s of H.fancy < 0.7 || b.enter ? [-1, 1] : []) {
    const p = onWall(D, sm + s * (w / 2 + 0.35), 0.15, F.base + 2.1);
    const tip = onWall(D, sm + s * (w / 2 + 0.35), 0.5, F.base + 2.25);
    beam(L.low.d, p, tip, 0.06, 'iron');
    rod(L.low.d, [tip[0], tip[1] - 0.3, tip[2]], [tip[0], tip[1] + 0.2, tip[2]], 0.08, 0.16, 5, 'woodDark');
    flame(L.low.g, [tip[0], tip[1] + 0.2, tip[2]], 0.18);
  }
  // a boar skull over the door, or tusks arching over it
  if (H.tusks || b.enter) {
    for (const s of [-1, 1]) {
      const root = onWall(D, sm + s * (w / 2 + 0.6), 1.1, g - 0.2);
      curve(m, root, onWall(D, sm + s * (w / 2 + 1.4), 1.4, g + 2.4), onWall(D, sm + s * 0.35, 1.0, zTop + 0.6), 0.32, 'bone', 7);
    }
  }
  if (H.fancy > 0.3 && zTop + 0.8 < F.base + F.sh * F.n) {
    skull(L.low.d, onWall(D, sm, 0.2, zTop + 0.25), D, 0.55);
  }
}

/**
 * Hangs banners and shields on the walls, and sets a chimney on the roof.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
function trimmings(L, b, q, R, H, F, r) {
  const D = b.door;
  if (D && b.k !== 'o') {
    const sm = (D.s0 + D.s1) / 2;
    const w = D.s1 - D.s0;
    // a red banner on a T pole by the door
    if (H.fancy > 0.5 || b.enter) {
      for (const s of b.enter ? [-1, 1] : [r() < 0.5 ? -1 : 1]) {
        const ss = sm + s * ('ydgi'.includes(b.k) ? w * 1.5 + 1 : w / 2 + 1.3);
        if (ss < 0.5 || ss > D.len - 0.5) {
          continue;
        }
        const zt = F.base + Math.min(F.sh * F.n, 4.5) - 0.2;
        hangBanner(L.low.t, D, ss, zt, r);
      }
    }
    // a round shield or two on the front wall
    if (H.fancy < 0.6 && F.n > 1 && 'hc'.includes(b.k)) {
      const ss = clamp(sm + (r() < 0.5 ? -1 : 1) * (w / 2 + 2.2), 0.8, D.len - 0.8);
      shieldOn(L.up.t, onWall(D, ss, H.jetty + 0.23, F.base + F.sh + 1.3), D, 0.55, r);
    }
  }
  // a chimney of stone through the roof
  if ('hc'.includes(b.k) && (R.type === 'g' || R.type === 'p') && H.fancy > 0.15) {
    const u = R.u0 + 1 + r() * Math.max(0.1, R.u1 - R.u0 - 2);
    const v = R.vm + (r() - 0.5) * 1.6;
    const foot = at(R, u, v, 0);
    const zr = roofZ(R, foot[0], foot[2]);
    const h = Math.max(R.e + R.rise + 0.9, zr + 1.6);
    const size = 0.5;
    const ex = [R.ux * size, 0, R.uy * size];
    const ez = [-R.uy * size, 0, R.ux * size];
    box(L.up.w, [foot[0], (zr - 1 + h) / 2, foot[2]], ex, [0, (h - zr + 1) / 2, 0], ez, 'rock', H.stone);
    box(
      L.up.t,
      [foot[0], h + 0.08, foot[2]],
      ex.map(v => v * 1.25),
      [0, 0.1, 0],
      ez.map(v => v * 1.25),
      'rock',
      H.stone,
    );
    // the smoke hole 3.5 cm over the cap
    quadT(
      L.up.t,
      [foot[0] - ex[0] * 0.7 - ez[0] * 0.7, h + 0.215, foot[2] - ex[2] * 0.7 - ez[2] * 0.7],
      [foot[0] + ex[0] * 0.7 - ez[0] * 0.7, h + 0.215, foot[2] + ex[2] * 0.7 - ez[2] * 0.7],
      [foot[0] + ex[0] * 0.7 + ez[0] * 0.7, h + 0.215, foot[2] + ex[2] * 0.7 + ez[2] * 0.7],
      [foot[0] - ex[0] * 0.7 + ez[0] * 0.7, h + 0.215, foot[2] - ex[2] * 0.7 + ez[2] * 0.7],
      'dark',
    );
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      spike(
        L.up.d,
        [foot[0] + (ex[0] * sx + ez[0] * sz) * 1.1, h + 0.15, foot[2] + (ex[2] * sx + ez[2] * sz) * 1.1],
        [((sx * ex[0]) / size) * 0.3 + ((sz * ez[0]) / size) * 0.3, 0.9, ((sx * ex[2]) / size) * 0.3 + ((sz * ez[2]) / size) * 0.3],
        0.5,
        0.1,
      );
    }
    CHIMNEYS.push([foot[0], h + 0.3, foot[2]]);
  }
}

/**
 * A wall of an outline as a frame: start, direction, outward normal, length.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {!Object}
 */
function edgeFrame(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, dir, nrm: [dir[1], -dir[0]], len, edge: i};
}

/**
 * What sets the great houses apart: long war banners from the eaves, a
 * crown of tusks on the ridge, a sign over the shop door; on the church
 * tower a crown of tusks and banners on every side.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
function landmark(L, b, q, R, H, F, r) {
  const up = L.up.t;
  const D = b.door;
  if (b.k === 't' || b.k === 's') {
    const zc = R.e - 0.2;
    for (let i = 0; i < q.length; i++) {
      const E = edgeFrame(q, i);
      if (b.k === 's' ? i % 3 === 0 : E.len > 3) {
        hangBanner(up, E, E.len / 2, zc - 0.6, r, Math.min(6, F.sh * 2), 0.9);
      }
      // a great tusk out of every corner
      const c = q[i];
      const [u, v] = local(R, c[0], c[1]);
      const out = norm2(u - R.um, v - R.vm);
      const root = at(R, u, v, zc);
      const mid = at(R, u + out[0] * 2.2, v + out[1] * 2.2, zc + 0.6);
      const tip = at(R, u + out[0] * 1.6, v + out[1] * 1.6, zc + 4);
      curve(up, root, mid, tip, 0.55, 'bone', 7);
    }
    return;
  }
  if (!D) {
    return;
  }
  const sm = (D.s0 + D.s1) / 2;
  const eave = F.base + F.sh * F.n;
  // long banners from under the eaves, either side of the door
  if (b.enter !== 'butcher' && b.enter !== 'bakery') {
    for (const f of [0.18, 0.82]) {
      const ss = D.len * f;
      if (Math.abs(ss - sm) > 2.2) {
        hangBanner(up, D, ss, eave - 0.3, r, Math.min(F.sh * F.n - 1.2, 5.5), 0.75);
      }
    }
  }
  // a hanging sign over the shop door
  const sign = {inn: 'signMug', adler: 'signMug', butcher: 'signMeat', bakery: 'signBread'}[b.enter];
  if (sign) {
    const ss = clamp(D.s1 + 0.9, 0.6, D.len - 0.6);
    const z = F.base + Math.min(F.sh, 3.2) + 0.3;
    beam(L.low.t, onWall(D, ss, 0, z), onWall(D, ss, 1.5, z), 0.12, 'woodDark');
    spike(L.low.t, onWall(D, ss, 1.5, z), [D.nrm[0], 0, D.nrm[1]], 0.3, 0.12);
    for (const o of [0.45, 1.25]) {
      beam(L.low.t, onWall(D, ss, o, z), onWall(D, ss, o, z - 0.35), 0.03, 'iron');
    }
    quadT(
      L.low.t,
      onWall(D, ss, 0.3, z - 1.15),
      onWall(D, ss, 1.4, z - 1.15),
      onWall(D, ss, 1.4, z - 0.35),
      onWall(D, ss, 0.3, z - 0.35),
      sign,
    );
  }
  // the chief's house and the town hall wear a crown of tusks
  if ((b.enter === 'townhall' || b.enter === 'hq') && (R.type === 'g' || R.type === 'p')) {
    const zr = R.e + R.rise;
    for (let u = R.r0; u <= R.r1 + 0.01; u += Math.max(1.5, (R.r1 - R.r0) / 4)) {
      for (const sgn of [-1, 1]) {
        const root = at(R, u, R.vm + sgn * 0.3, zr);
        curve(up, root, at(R, u, R.vm + sgn * 1.6, zr + 0.8), at(R, u, R.vm + sgn * 0.9, zr + 2.6), 0.32, 'bone', 5);
      }
    }
  }
}

/**
 * A unit vector in the plane.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
function norm2(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

/**
 * Hangs a banner from a T pole fixed to a wall.
 * @param {!Object} m
 * @param {!Object} D Wall frame.
 * @param {number} s Where along the wall.
 * @param {number} z Height of the cross bar.
 * @param {function(): number} r
 * @param {number=} len
 * @param {number=} hw Half its width.
 */
function hangBanner(m, D, s, z, r, len = 2.2, hw = 0.5) {
  const out = 0.45;
  const tile = pick(['bannerSkull', 'bannerAxes', 'bannerClaws'], r);
  const tint = lin(pick(BANNERS, r));
  beam(m, onWall(D, s, 0, z), onWall(D, s, out + 0.1, z), 0.1, 'iron');
  pole(m, onWall(D, s - hw - 0.15, out, z), onWall(D, s + hw + 0.15, out, z), 0.1, 'woodDark');
  for (const e of [-1, 1]) {
    spike(m, onWall(D, s + e * (hw + 0.15), out, z), [D.dir[0] * e, 0, D.dir[1] * e], 0.25, 0.1);
  }
  const sway = (r() - 0.5) * 0.15;
  // the cloth with a notched tail, in two strips so it can billow
  const rows = [
    [0, 0],
    [0.5, 0.08],
    [1, sway],
  ];
  for (let k = 0; k < 2; k++) {
    const [t0, b0] = rows[k];
    const [t1, b1] = rows[k + 1];
    quadT(
      m,
      onWall(D, s + hw, out + b1, z - len * t1),
      onWall(D, s - hw, out + b1, z - len * t1),
      onWall(D, s - hw, out + b0, z - len * t0),
      onWall(D, s + hw, out + b0, z - len * t0),
      tile,
      tint,
      1,
      [1, 1 - t1 * 0.9, 0, 1 - t0 * 0.9],
    );
  }
  const zb = z - len;
  poly(
    m,
    [
      onWall(D, s + hw, out + sway, zb),
      onWall(D, s - hw, out + sway, zb),
      onWall(D, s - hw, out + sway, zb - 0.45),
      onWall(D, s, out + sway, zb - 0.05),
    ],
    [uvIn(tile, 1, 0.1), uvIn(tile, 0, 0.1), uvIn(tile, 0, 0), uvIn(tile, 0.5, 0.05)],
    tint,
    0.9,
  );
  poly(
    m,
    [onWall(D, s + hw, out + sway, zb), onWall(D, s, out + sway, zb - 0.05), onWall(D, s + hw, out + sway, zb - 0.45)],
    [uvIn(tile, 1, 0.1), uvIn(tile, 0.5, 0.05), uvIn(tile, 1, 0)],
    tint,
    0.9,
  );
}

/**
 * Hangs a round shield on a wall.
 * @param {!Object} m
 * @param {!Array<number>} p Its middle.
 * @param {!Object} D Wall frame.
 * @param {number} rad
 * @param {function(): number} r
 */
function shieldOn(m, p, D, rad, r) {
  const tile = r() < 0.5 ? 'shield0' : 'shield1';
  const tint = lin(pick(SHIELDS, r));
  const n = 10;
  const ring = [];
  const uvs = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    ring.push([p[0] + D.dir[0] * Math.cos(a) * rad, p[1] + Math.sin(a) * rad, p[2] + D.dir[1] * Math.cos(a) * rad]);
    uvs.push(uvIn(tile, 0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49));
  }
  poly(m, ring, uvs, tint, 1);
  // crossed spears behind it, far enough not to flicker through
  for (const s of [-1, 1]) {
    const a = [p[0] + D.dir[0] * s * rad * 1.6 - D.nrm[0] * 0.09, p[1] - rad * 1.6, p[2] + D.dir[1] * s * rad * 1.6 - D.nrm[1] * 0.09];
    const c = [p[0] - D.dir[0] * s * rad * 1.6 - D.nrm[0] * 0.09, p[1] + rad * 1.6, p[2] - D.dir[1] * s * rad * 1.6 - D.nrm[1] * 0.09];
    pole(m, a, c, 0.07, 'woodDark');
    spike(m, c, [-D.dir[0] * s * 0.7, 0.7, -D.dir[1] * s * 0.7], 0.35, 0.09);
  }
}

/**
 * Sets barrels, crates and logs along the walls.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {function(): number} r
 */
function clutter(m, b, q, r) {
  const n = 2 + ((r() * 4) | 0);
  for (let k = 0; k < n; k++) {
    const i = (r() * q.length) | 0;
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 2.5) {
      continue;
    }
    const s = 0.9 + r() * (len - 1.8);
    if (b.door && b.door.edge === i && s > b.door.s0 - 1.5 && s < b.door.s1 + 1.5) {
      continue;
    }
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const f = {dir, nrm, x: A[0] + dir[0] * s + nrm[0] * 0.75, y: A[1] + dir[1] * s + nrm[1] * 0.75};
    f.g = groundAt(f.x, f.y) - 0.05;
    heap(m, f, (r() * 8) | 0, r);
  }
}

/**
 * Adds one heap of things against a wall.
 * @param {!Object} m
 * @param {!Object} f Frame: x, y, g (ground), dir along the wall, nrm out.
 * @param {number} kind
 * @param {function(): number} r
 */
function heap(m, f, kind, r) {
  const {dir, nrm} = f;
  const P = (s, o, z) => [f.x + dir[0] * s + nrm[0] * o, f.g + z, f.y + dir[1] * s + nrm[1] * o];
  const E = (s, o) => [dir[0] * s + nrm[0] * o, 0, dir[1] * s + nrm[1] * o];
  switch (kind) {
    case 0:
      barrel(m, P(0, 0, 0), r);
      if (r() < 0.6) {
        barrel(m, P(0.8, -0.05, 0), r);
      }
      if (r() < 0.4) {
        barrel(m, P(0.4, -0.1, 0.95), r);
      }
      break;
    case 1: {
      const c = 0.35 + r() * 0.15;
      box(m, P(0, 0, c), E(c, 0), [0, c, 0], E(0, c), 'crate');
      if (r() < 0.6) {
        box(m, P(0.15, 0, c * 2.7), E(c * 0.7, 0.1), [0, c * 0.7, 0], E(-0.1, c * 0.7), 'crate');
      }
      box(m, P(c * 2.2, 0.1, c * 0.7), E(c * 0.7, -0.15), [0, c * 0.7, 0], E(0.15, c * 0.7), 'crate');
      break;
    }
    case 2:
      // split logs stacked under a little roof of hide
      for (let row = 0; row < 4; row++) {
        const n = 4 - (row >> 1);
        for (let c = 0; c < n; c++) {
          // only the logs in front and on top of the pile show
          if (c < n - 1 && row < 3 && !(row === 1 && c === 3)) {
            continue;
          }
          const o = (c - 1.5) * 0.24;
          pole(m, P(-1, o - 0.15, 0.13 + row * 0.24), P(1, o - 0.15, 0.13 + row * 0.24), 0.24, 'log', 1, E(0, -1));
        }
      }
      for (const s of [-1.1, 1.1]) {
        beam(m, P(s, 0.45, 0), P(s, 0.45, 1.3), 0.1, 'wood');
      }
      quadT(m, P(1.25, 0.65, 1.25), P(-1.25, 0.65, 1.25), P(-1.25, -0.6, 1.65), P(1.25, -0.6, 1.65), 'hide0', lin(pick(HIDES.d, r)), 0.9);
      break;
    case 3:
      // grain sacks
      for (let c = 0; c < 4; c++) {
        const o = c < 3 ? 0 : 0.1;
        const z = c < 3 ? 0 : 0.42;
        const sx = c < 3 ? (c - 1) * 0.5 : -0.25;
        rod(m, P(sx, o, z), P(sx + 0.05, o + 0.05, z + 0.6), 0.48, 0.25, 6, 'fur', lin('#d8c090', 0.9 + r() * 0.2));
      }
      break;
    case 4: {
      // a boar skull on a stake
      pole(m, P(0, 0.3, -0.2), P(0, 0.3, 1.9), 0.12, 'woodDark');
      spike(m, P(0, 0.3, 1.9), [0, 1, 0], 0.4, 0.12, 'woodLight');
      skull(m, P(0, 0.4, 1.4), {dir, nrm}, 0.45);
      break;
    }
    case 5:
      // a rack of spears against the wall
      beam(m, P(-0.8, 0.1, 1.2), P(0.8, 0.1, 1.2), 0.1, 'woodDark');
      for (const s of [-0.8, 0.8]) {
        beam(m, P(s, 0.1, 0), P(s, 0.1, 1.4), 0.12, 'woodDark');
      }
      for (let c = 0; c < 4; c++) {
        const s = -0.55 + c * 0.37;
        rod(m, P(s, 0.3, 0), P(s, 0, 2), 0.06, 0.05, 3, 'wood');
        spike(m, P(s, 0, 2), [0, 0.99, -0.1], 0.4, 0.09);
      }
      break;
    case 6: {
      // a water trough hewn from a log
      box(m, P(0, 0.1, 0.3), E(0.9, 0), [0, 0.3, 0], E(0, 0.32), 'log');
      quadT(m, P(-0.8, -0.15, 0.58), P(0.8, -0.15, 0.58), P(0.8, 0.35, 0.58), P(-0.8, 0.35, 0.58), 'white', lin('#3a7a9a'), 1);
      break;
    }
    default: {
      // a cart wheel leaning on the wall, and a sack
      const c = P(0, 0.15, 0.62);
      const k = 10;
      for (let i = 0; i < k; i++) {
        const a0 = (i / k) * TAU;
        const a1 = ((i + 1) / k) * TAU;
        const p0 = [c[0] + dir[0] * Math.cos(a0) * 0.6, c[1] + Math.sin(a0) * 0.6, c[2] + dir[1] * Math.cos(a0) * 0.6];
        const p1 = [c[0] + dir[0] * Math.cos(a1) * 0.6, c[1] + Math.sin(a1) * 0.6, c[2] + dir[1] * Math.cos(a1) * 0.6];
        beam(m, p0, p1, 0.1, 'woodDark', 1, E(0, -1));
        if (i % 2 === 0) {
          beam(m, c, p0, 0.06, 'wood', 1, E(0, -1));
        }
      }
      rod(m, P(0.9, 0, 0), P(0.92, 0.05, 0.6), 0.48, 0.25, 6, 'fur', lin('#c8b080'));
    }
  }
}

// ------------------------------------------------------------------ houses

/**
 * Builds one building into the lists.
 * @param {!Object} L
 * @param {!Object} b
 * @param {function(): number} r
 */
function building(L, b, r) {
  let q = outline(b.p);
  if (q.length < 3) {
    return;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, y] of q) {
    const g = groundAt(x, y);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const H = styleOf(b, r);
  H.d = L.up.d;
  // small things in the shade of the eaves cast no shadow of their own
  H.dn = L.up.n;
  H.lit = L.low.lit;
  H.far = L.far;
  H.vfar = L.vfar;
  H.cast = L.up.c;
  const base = hi + (b.k === 'o' ? 0 : 0.35);
  const top = Math.max(base + 2.4, hi + b.h);
  const n = b.k === 't' ? Math.round((top - base) / 3.5) : clamp(Math.round((top - base) / 3), 1, 4);
  const F = {base, n, sh: (top - base) / n};
  if (n < 2) {
    H.jetty = 0;
  }
  if (q.length > 8) {
    H.jetty = 0;
  }
  let R = roofFrame(b, q, top, r);
  if (b.k === 's') {
    // silos become round towers of white clay
    q = ellipse(R, 12);
    R = roofFrame(b, q, top, r);
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = R.rad * 1.4 + 1;
    R.o = 0.4;
    H.round = true;
    H.wins = 'w---';
    H.bayW = 1.2;
    H.bands = r() < 0.5;
  }
  if (b.k === 'd' && b.a < 22 && q.length <= 5 && r() < 0.25) {
    b.look = 'watch';
    watchtower(L, b, R, lo, r);
    return;
  }
  if (b.k === 'o' && b.a < 45 && q.length <= 6 && r() < 0.6) {
    // small open shelters become tents of pale hide, with a totem in front
    q = ellipse(R, 10);
    R = roofFrame(b, q, top, r);
    Object.assign(H, {hut: true, roof: 'hide', hides: pick([HIDES.w, HIDES.l, HIDES.w], r), tent: true});
    b.look = 'tent';
    H.hide = pick(H.hides, r);
    R.type = 'cone';
    R.o = 0.5;
    R.e = R.top = lo + 0.1;
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = clamp(R.rad * 2.4, 4, 9);
    b.top = R.e + R.rise + 1.5;
    roof(L.up.t, b, q, R, H, r);
    const [x, y] = q[(r() * q.length) | 0];
    const out = norm2(x - R.cx, y - R.cy);
    totem(H.d, x + out[0] * 1.6, y + out[1] * 1.6, r);
    return;
  }
  if (!b.enter && 'hdy'.includes(b.k) && b.a < 70 && q.length <= 6 && r() < 0.45) {
    q = hut(b, R, H, r);
    b.look = 'hut';
    R = roofFrame(b, q, top, r);
    R.type = 'cone';
    R.o = 0.8;
    R.e = top - 0.2;
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = clamp(R.rad * 1.6, 3, 7);
  }
  b.top = R.e + R.rise + 1.5;
  // the outline under the eaves, for keeping the camera out from under them
  b.eave = inset(q, -R.o).flat();
  // the street side: the long wall nearest a road
  let front = -1;
  let best = Infinity;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < (b.enter ? 4 : H.hut ? 1 : 2.6)) {
      continue;
    }
    const nx = (B[1] - A[1]) / len;
    const ny = -(B[0] - A[0]) / len;
    const mx = (A[0] + B[0]) / 2 + nx * 4;
    const my = (A[1] + B[1]) / 2 + ny * 4;
    // a door must not open against the next building
    const shut = [1.2, 2.6].some(out => otherAt(b, (A[0] + B[0]) / 2 + nx * out, (A[1] + B[1]) / 2 + ny * out));
    const d = roadDist(mx, my) - len * 0.15 + (shut ? 1000 : 0);
    if (d < best) {
      best = d;
      front = i;
    }
  }
  if (b.k === 'o') {
    shelter(L, b, q, R, H, F);
  } else {
    walls(L, b, q, R, H, F, front, r);
    plinth(L.low.t, b, q, lo, base, H, b.enter ? b.door : null);
  }
  roof(L.up.t, b, q, R, H, r);
  doorway(L, b, H, F, r);
  trimmings(L, b, q, R, H, F, r);
  if (b.enter || b.k === 't' || b.k === 's' || b.k === 'c') {
    landmark(L, b, q, R, H, F, r);
  }
  if (b.k !== 'o' && !b.enter) {
    clutter(H.d, b, q, r);
  }
  if (b.enter) {
    b.walls = wallSegments(q, b.door);
    b.open = true;
    b.R = R;
    b.F = F;
    b.q = q;
  }
}

/**
 * Turns a small house into a round hut inside its outline: an ellipse of
 * clay or log walls for a cone of hides on crossed ribs.
 * @param {!Object} b
 * @param {!Object} R Its roof frame.
 * @param {!Object} H Its style, changed to a hut's.
 * @param {function(): number} r
 * @return {!Array<!Array<number>>} The new outline.
 */
function hut(b, R, H, r) {
  H.hut = true;
  H.ground = H.upper = H.gable = pick(['adobe', 'adobe', 'planks', 'logs'], r);
  H.roof = r() < 0.75 ? 'hide' : 'thatch';
  H.hides = pick([HIDES.r, HIDES.o, HIDES.l, HIDES.w, HIDES.d], r);
  H.hide = pick(H.hides, r);
  H.jetty = 0;
  H.bayW = 1.4;
  H.post = 'log';
  H.bands = false;
  H.wins = 'w--';
  return ellipse(R, 10);
}

/**
 * The ellipse inside the box of a roof frame, as an outline.
 * @param {!Object} R
 * @param {number} n Corners.
 * @return {!Array<!Array<number>>}
 */
function ellipse(R, n) {
  const ru = (R.u1 - R.u0) / 2;
  const rv = (R.v1 - R.v0) / 2;
  const q = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    q.push(at(R, R.um + Math.cos(a) * ru, R.vm + Math.sin(a) * rv, 0).filter((_, i) => i !== 1));
  }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % n];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * A watchtower on four thick stilts with cross braces and a ladder, a
 * platform with a spiked rim and a flared roof of red hide.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Object} R Roof frame of the outline.
 * @param {number} lo Lowest ground.
 * @param {function(): number} r
 */
function watchtower(L, b, R, lo, r) {
  const m = L.low.t;
  const hu = Math.max(1.4, (R.u1 - R.u0) / 2);
  const hv = Math.max(1.4, (R.v1 - R.v0) / 2);
  const deck = lo + 5.5 + r() * 1.5;
  const legs = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const foot = ([a, c]) => at(R, R.um + a * (hu + 0.3), R.vm + c * (hv + 0.3), 0);
  const head = ([a, c]) => at(R, R.um + a * hu * 0.85, R.vm + c * hv * 0.85, deck + 3);
  b.walls = [];
  for (const leg of legs) {
    const f = foot(leg);
    f[1] = groundAt(f[0], f[2]) - 0.3;
    pole(L.low.w, f, head(leg), 0.4, 'logRope');
    b.walls.push(f[0], f[2], f[0], f[2]);
  }
  // cross braces between the legs, two tiers
  for (let i = 0; i < 4; i++) {
    const a = legs[i];
    const c = legs[(i + 1) % 4];
    for (const [z0, z1] of [
      [lo + 0.6, deck - 0.3],
      [deck - 0.3, lo + 0.6],
    ]) {
      const pa = at(
        R,
        R.um + a[0] * (hu + 0.3 - 0.3 * ((z0 - lo) / (deck - lo))),
        R.vm + a[1] * (hv + 0.3 - 0.3 * ((z0 - lo) / (deck - lo))),
        z0,
      );
      const pc = at(
        R,
        R.um + c[0] * (hu + 0.3 - 0.3 * ((z1 - lo) / (deck - lo))),
        R.vm + c[1] * (hv + 0.3 - 0.3 * ((z1 - lo) / (deck - lo))),
        z1,
      );
      pole(m, pa, pc, 0.16, 'log');
    }
  }
  // the platform with a rim of stakes
  const ex = [R.ux * (hu + 0.7), 0, R.uy * (hu + 0.7)];
  const ez = [-R.uy * (hv + 0.7), 0, R.ux * (hv + 0.7)];
  const mid = at(R, R.um, R.vm, deck);
  box(L.low.w, mid, ex, [0, 0.15, 0], ez, 'floor', WHITE, 'floor');
  const rim = legs.map(([a, c]) => at(R, R.um + a * (hu + 0.6), R.vm + c * (hv + 0.6), deck + 0.15));
  for (let i = 0; i < 4; i++) {
    const a = rim[i];
    const c = rim[(i + 1) % 4];
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    beam(m, [a[0], deck + 0.9, a[2]], [c[0], deck + 0.9, c[2]], 0.14, 'woodDark');
    for (let s = 0; s < len; s += 0.45) {
      const p = [a[0] + ((c[0] - a[0]) * s) / len, deck, a[2] + ((c[2] - a[2]) * s) / len];
      const out = norm2(p[0] - mid[0], p[2] - mid[2]);
      const t = [p[0] + out[0] * 0.2, deck + 1.2 + ((s * 3.7) % 0.35), p[2] + out[1] * 0.2];
      // a sharpened stake, one long point
      const tip = [t[0] + out[0] * 0.06, t[1] + 0.3, t[2] + out[1] * 0.06];
      rod(m, p, tip, 0.14, 0, 4, 'wood');
    }
  }
  // a ladder up one side
  const la = foot([-1, -1]);
  const lb = foot([1, -1]);
  const lm = [(la[0] + lb[0]) / 2, 0, (la[2] + lb[2]) / 2];
  const out = norm2(lm[0] - mid[0], lm[2] - mid[2]);
  const side = norm2(lb[0] - la[0], lb[2] - la[2]);
  const g = groundAt(lm[0] + out[0] * 1.2, lm[2] + out[1] * 1.2);
  for (const s of [-0.3, 0.3]) {
    pole(
      L.low.d,
      [lm[0] + out[0] * 1.2 + side[0] * s, g - 0.2, lm[2] + out[1] * 1.2 + side[1] * s],
      [lm[0] + out[0] * 0.3 + side[0] * s, deck + 0.8, lm[2] + out[1] * 0.3 + side[1] * s],
      0.08,
      'wood',
    );
  }
  for (let z = g + 0.3; z < deck; z += 0.4) {
    const f = (z - g + 0.2) / (deck + 1 - g);
    const o = 1.2 - 0.9 * f;
    beam(
      L.low.d,
      [lm[0] + out[0] * o - side[0] * 0.3, z, lm[2] + out[1] * o - side[1] * 0.3],
      [lm[0] + out[0] * o + side[0] * 0.3, z, lm[2] + out[1] * o + side[1] * 0.3],
      0.06,
      'woodLight',
    );
  }
  // a flared roof of red hide on the legs
  const H = {roof: 'hide', hides: HIDES.r, hide: pick(HIDES.r, r), ribTile: 'log', d: L.low.d, far: L.far, vfar: L.vfar, horns: false};
  const eave = legs.map(([a, c]) => at(R, R.um + a * (hu + 1.4), R.vm + c * (hv + 1.4), deck + 2.7));
  const tip = at(R, R.um, R.vm, deck + 5.2);
  const knee = legs.map(([a, c]) => at(R, R.um + a * (hu * 0.5), R.vm + c * (hv * 0.5), deck + 4));
  for (let i = 0; i < 4; i++) {
    slope(m, eave[i], eave[(i + 1) % 4], knee[(i + 1) % 4], knee[i], H, r, true);
    slope(m, knee[i], knee[(i + 1) % 4], tip, tip, H, r, false);
  }
  spike(m, [tip[0], tip[1] - 0.3, tip[2]], [0, 1, 0], 1.6, 0.25);
  for (const e of eave) {
    curve(
      m,
      [e[0], e[1] - 0.1, e[2]],
      [e[0] + (e[0] - mid[0]) * 0.25, e[1] + 0.2, e[2] + (e[2] - mid[2]) * 0.25],
      [e[0] + (e[0] - mid[0]) * 0.2, e[1] + 1.1, e[2] + (e[2] - mid[2]) * 0.2],
      0.2,
      'bone',
      4,
    );
  }
  b.open = true;
  b.top = deck + 5;
}

/**
 * A carved totem pole: painted blocks with faces, wings and horns on top.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {function(): number} r
 */
function totem(m, x, y, r) {
  const g = groundAt(x, y) - 0.2;
  const a = r() * TAU;
  const d = [Math.cos(a), 0, Math.sin(a)];
  const n = [-Math.sin(a), 0, Math.cos(a)];
  const colours = ['#c84a2a', '#e8d8b0', '#3a8a8a', '#2a2020', '#d8a040'];
  let z = g;
  for (let k = 0; k < 4; k++) {
    const h = 0.6 + r() * 0.3;
    const w = 0.32 - k * 0.02;
    box(
      m,
      [x, z + h / 2, y],
      d.map(v => v * w),
      [0, h / 2, 0],
      n.map(v => v * w),
      'woodLight',
      lin(colours[(k + ((r() * 5) | 0)) % 5]),
      'woodLight',
    );
    // a face: eyes and a mouth in dark wood
    for (const s of [-1, 1]) {
      box(
        m,
        [x + d[0] * s * w * 0.45 + n[0] * w, z + h * 0.65, y + d[2] * s * w * 0.45 + n[2] * w],
        d.map(v => v * 0.07),
        [0, 0.05, 0],
        n.map(v => v * 0.04),
        'dark',
      );
    }
    box(
      m,
      [x + n[0] * w, z + h * 0.3, y + n[2] * w],
      d.map(v => v * w * 0.6),
      [0, 0.04, 0],
      n.map(v => v * 0.04),
      'dark',
    );
    z += h;
  }
  // spread wings and a pair of horns
  for (const s of [-1, 1]) {
    const root = [x + d[0] * s * 0.3, z - 0.3, y + d[2] * s * 0.3];
    const tip = [x + d[0] * s * 1.4, z + 0.3, y + d[2] * s * 1.4];
    box(
      m,
      [(root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2, (root[2] + tip[2]) / 2],
      [(tip[0] - root[0]) / 2, (tip[1] - root[1]) / 2, (tip[2] - root[2]) / 2],
      [0, 0.18, 0],
      n.map(v => v * 0.05),
      'woodLight',
      lin(colours[s > 0 ? 0 : 2]),
    );
    curve(
      m,
      [x + d[0] * s * 0.15, z, y + d[2] * s * 0.15],
      [x + d[0] * s * 0.7, z + 0.2, y + d[2] * s * 0.7],
      [x + d[0] * s * 0.5, z + 0.8, y + d[2] * s * 0.5],
      0.14,
      'bone',
      4,
    );
  }
}

/**
 * Adds the posts of an open shelter, and files them as what blocks.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 */
function shelter(L, b, q, R, H, F) {
  const posts = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const k = Math.max(1, Math.round(len / 3.5));
    for (let j = 0; j < k; j++) {
      posts.push([A[0] + ((B[0] - A[0]) * j) / k, A[1] + ((B[1] - A[1]) * j) / k]);
    }
  }
  b.walls = [];
  for (const [x, y] of posts) {
    const g = groundAt(x, y);
    pole(L.low.w, [x, g - 0.3, y], [x, roofZ(R, x, y) + 0.1, y], 0.32, H.ribTile);
    b.walls.push(x, y, x, y);
  }
}

/**
 * The walls of a house you can walk into, as segments with a gap at the
 * door.
 * @param {!Array<!Array<number>>} q
 * @param {?Object} door
 * @return {!Array<number>}
 */
function wallSegments(q, door) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    if (door && door.edge === i) {
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const p = s => [A[0] + ((B[0] - A[0]) * s) / len, A[1] + ((B[1] - A[1]) * s) / len];
      out.push(...A, ...p(door.s0 + 0.1), ...p(door.s1 - 0.1), ...B);
      continue;
    }
    out.push(...A, ...B);
  }
  return out;
}

// Houses are merged into chunks of SUPER metres, each cut into sub chunks of
// SUB metres. Far away a chunk is one coarse mesh, beyond VFAR a coarser
// one. Within NEAR metres its sub chunks show full walls and roofs, and
// within DETAIL metres also the small things: clutter, window frames,
// rafter ends, torches. HYST keeps a chunk from flipping at the edge.
const SUPER = 120;
const SUB = 60;
const NEAR = 130;
const VFAR = 330;
const DETAIL = 45;
const HYST = 15;
// Beyond this the sun's shadow map has little room left; chunks this far
// cast no shadows.
const SHADOW = 100;
// Insides show only this close to their house.
const INSIDE = 45;

/** Chunks: {far, vfar: meshes, box, close, wide, subs: [{mid, detail: meshes, box}]}. */
export const CHUNKS = [];

/**
 * The lists of a sub chunk.
 * @return {!Object}
 */
const subLists = () => ({
  mid: list(),
  cast: list(),
  detail: list(),
  shadeless: list(),
  both: list(),
  wall: list(),
  far: list(),
  vfar: list(),
  box: [Infinity, Infinity, -Infinity, -Infinity],
});

/**
 * Where a building's parts go: big pieces and lit panes (w, lit) to every
 * distance, the bays of the walls (wall) near and far, roof patches (c) and
 * beams, posts and trim (t) near, small things (d) only close by, and among
 * them flames and things under the eaves (g, n) without shadows.
 * @param {!Object} C Lists: mid, cast, both, wall, detail, shadeless.
 * @return {!Object}
 */
const target = C => ({w: C.both, wall: C.wall, c: C.cast, t: C.mid, g: C.shadeless, d: C.detail, n: C.shadeless, lit: C.both});

/**
 * Grows a box [x0, y0, x1, y1] round a building, with room to spare.
 * @param {!Array<number>} box
 * @param {!Object} b
 */
function grow(box, b) {
  box[0] = Math.min(box[0], b.x0 - 5);
  box[1] = Math.min(box[1], b.y0 - 5);
  box[2] = Math.max(box[2], b.x1 + 5);
  box[3] = Math.max(box[3], b.y1 + 5);
}

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

let MAT = null;

/**
 * Turns lists into a mesh of the house material, or an empty group if
 * there is nothing in them.
 * @param {!Array<!Object>} lists
 * @param {boolean=} shadows
 * @return {!THREE.Object3D}
 */
const meshOr = (lists, shadows = true) => meshOf(lists, MAT, shadows) || new THREE.Group();

/**
 * A mesh whose shadow comes only from its first lists, the walls and roof
 * patches, and not from the beams, posts and trim after them.
 * ponytail: needs Object3D.onBeforeShadow (three r163+); without it the
 * whole mesh casts, which only costs triangles.
 * @param {!Array<!Object>} casting
 * @param {!Array<!Object>} rest
 * @return {!THREE.Object3D}
 */
function shadowFirst(casting, rest) {
  const mesh = meshOr([...casting, ...rest]);
  if (!mesh.isMesh) {
    return mesh;
  }
  const n = casting.reduce((sum, m) => sum + m.n, 0);
  const range = mesh.geometry.drawRange;
  mesh.onBeforeShadow = () => (range.count = n);
  mesh.onAfterShadow = () => (range.count = Infinity);
  return mesh;
}

let smoke = null;
let light = null;

/**
 * Builds all houses into the scene, in chunks with a level of detail for
 * every distance.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const atlas = paintAtlases();
  useTiles(atlas.tile);
  MAT = tintedMaterial(atlas.map);
  fileRoads();
  for (const poi of ENTER) {
    const b = POIat(poi);
    if (b && !b.claimed) {
      b.enter = poi;
    }
  }
  const r = rng(11);
  const supers = new Map();
  const opens = [];
  const group = new THREE.Group();
  for (const b of MAP.buildings) {
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    if (b.claimed) {
      continue; // a landmark builds this one itself
    }
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const k = Math.floor(cx / SUPER) * 1000 + Math.floor(cy / SUPER);
    if (!supers.has(k)) {
      supers.set(k, {subs: new Map(), ups: [], box: [Infinity, Infinity, -Infinity, -Infinity]});
    }
    const S = supers.get(k);
    const j = Math.floor(cx / SUB) * 1000 + Math.floor(cy / SUB);
    if (!S.subs.has(j)) {
      S.subs.set(j, subLists());
    }
    const C = S.subs.get(j);
    const low = target(C);
    // the floors above of a house you can walk into hide while you are in
    const up = b.enter ? {mid: list(), cast: list(), both: list(), wall: list(), detail: list(), shadeless: list()} : null;
    const L = {low, up: up ? target(up) : low, far: C.far, vfar: C.vfar};
    building(L, b, r);
    fileHouse(b);
    grow(S.box, b);
    grow(C.box, b);
    if (up) {
      S.ups.push(up);
      opens.push({b, up, S});
    }
  }
  for (const S of supers.values()) {
    const subs = [...S.subs.values()];
    const chunk = {
      far: meshOr([...subs.flatMap(C => [C.far, C.wall, C.both]), ...S.ups.flatMap(up => [up.wall, up.both])], false),
      vfar: meshOr([...subs.flatMap(C => [C.vfar, C.both]), ...S.ups.map(up => up.both)], false),
      box: S.box,
      close: false,
      wide: false,
      subs: [],
    };
    chunk.far.name = 'far';
    chunk.vfar.name = 'vfar';
    group.add(chunk.far, chunk.vfar);
    for (const C of subs) {
      const sub = {
        mid: shadowFirst([C.wall, C.both, C.cast], [C.mid]),
        detail: shadowFirst([C.detail], [C.shadeless]),
        box: C.box,
        close: false,
      };
      sub.mid.visible = sub.detail.visible = false;
      sub.mid.name = 'mid';
      sub.detail.name = 'detail';
      group.add(sub.mid, sub.detail);
      chunk.subs.push(sub);
    }
    CHUNKS.push(chunk);
    S.chunk = chunk;
  }
  for (const {b, up, S} of opens) {
    const inner = list();
    furnish(target({mid: inner, cast: inner, both: inner, wall: inner, detail: inner, shadeless: inner}), b, r);
    const o = {
      b,
      chunk: S.chunk,
      up: meshOr([up.mid, up.cast, up.wall, up.both, up.detail, up.shadeless]),
      inner: meshOr([inner]),
      hit: false,
    };
    o.up.visible = o.inner.visible = false;
    o.up.name = 'up';
    o.inner.name = 'inner';
    group.add(o.up, o.inner);
    OPEN.push(o);
  }
  scene.add(group);
  smoke = smokePuffs();
  scene.add(smoke);
  light = new THREE.PointLight('#ffa040', 0, 14, 1.5);
  scene.add(light);
  // learn where the camera is, to lift the roof when it slips into a house
  smoke.onBeforeRender = (renderer, scene, camera) => eye.copy(camera.position);
  const tris = {};
  group.traverse(o => o.isMesh && (tris[o.name] = (tris[o.name] || 0) + o.geometry.attributes.position.count / 3));
  console.log(`houses: ${CHUNKS.length} chunks, triangles ${JSON.stringify(tris)}`);
}

// Building outlines in buckets of 32 m, to tell whether a door would open
// against another building.
const OUTLINES = new Map();

/**
 * Whether a point lies inside a building other than b.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
function otherAt(b, x, y) {
  if (!OUTLINES.size) {
    for (const o of MAP.buildings) {
      const xs = o.p.filter((_, i) => i % 2 === 0);
      const ys = o.p.filter((_, i) => i % 2 === 1);
      for (let j = Math.floor(Math.min(...ys) / 32); j <= Math.floor(Math.max(...ys) / 32); j++) {
        for (let i = Math.floor(Math.min(...xs) / 32); i <= Math.floor(Math.max(...xs) / 32); i++) {
          const k = i * 4096 + j;
          OUTLINES.set(k, [...(OUTLINES.get(k) || []), o]);
        }
      }
    }
  }
  const list = OUTLINES.get(Math.floor(x / 32) * 4096 + Math.floor(y / 32)) || [];
  return list.some(o => o !== b && pip(x, y, o.p));
}

/**
 * Whether the next house of a row stands just past an end of a wall: at s
 * along it, a little behind its face.
 * @param {!Object} b
 * @param {!Array<number>} A Start of the wall.
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} s
 * @return {boolean}
 */
function rowGoesOn(b, A, dir, nrm, s) {
  return otherAt(b, A[0] + dir[0] * s - nrm[0] * 0.2, A[1] + dir[1] * s - nrm[1] * 0.2);
}

/**
 * The building of a point of interest.
 * @param {string} name
 * @return {?Object}
 */
export function POIat(name) {
  const p = MAP.pois[name];
  return p ? buildingAt(p[0], p[1]) : null;
}

/**
 * Smoke from the chimneys: soft puffs that rise, grow and fade.
 * @return {!THREE.Points}
 */
function smokePuffs() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235,230,220,0.55)');
  grad.addColorStop(0.6, 'rgba(200,195,190,0.25)');
  grad.addColorStop(1, 'rgba(180,180,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const per = 6;
  const pos = new Float32Array(CHIMNEYS.length * per * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 2.2, transparent: true, depthWrite: false, opacity: 0.8});
  // smoke is as bright as the hour
  mat.color = HOUR.shade;
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.per = per;
  return points;
}

const eye = new THREE.Vector3(0, -999, 0);
let clock = 0;
let last = performance.now();

/**
 * Called every frame with where the hero is: lifts the roof off the house
 * they are in, lets the torches flicker and the chimneys smoke.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const c of CHUNKS) {
    const d = away(c.box, x, y);
    c.close = d < NEAR + (c.close ? HYST : 0);
    c.wide = d > VFAR - (c.wide ? HYST : 0);
    c.far.visible = !c.close && !c.wide;
    c.vfar.visible = c.wide;
    for (const sub of c.subs) {
      const d = away(sub.box, x, y);
      sub.close = c.close && d < DETAIL + (sub.close ? HYST : 0);
      sub.mid.castShadow = d < SHADOW;
      sub.mid.visible = c.close;
      sub.detail.visible = sub.close;
    }
  }
  let inside = null;
  for (const o of OPEN) {
    const b = o.b;
    o.hit =
      (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p)) ||
      (eye.x > b.x0 && eye.x < b.x1 && eye.z > b.y0 && eye.z < b.y1 && eye.y < roofZ(b.R, eye.x, eye.z) + 0.4 && pip(eye.x, eye.z, b.p));
    o.up.visible = o.chunk.close && !o.hit;
    o.inner.visible = away([b.x0, b.y0, b.x1, b.y1], x, y) < INSIDE;
    // under its roof the inside lies in shade anyway
    o.inner.castShadow = o.hit;
    if (o.hit) {
      inside = b;
    }
  }
  if (light) {
    light.intensity = inside ? 30 * (0.9 + Math.random() * 0.2) : 0;
    if (inside) {
      light.position.set(inside.hearth[0], inside.hearth[1] + 1.5, inside.hearth[2]);
    }
  }
  flicker.value = 0.85 + Math.random() * 0.2;
  if (smoke) {
    // puffs only near the hero, the rest wait
    const pos = smoke.geometry.attributes.position;
    const per = smoke.userData.per;
    for (let c = 0; c < CHIMNEYS.length; c++) {
      const [cx, cy, cz] = CHIMNEYS[c];
      const near = Math.abs(cx - x) < 200 && Math.abs(cz - y) < 200;
      for (let k = 0; k < per; k++) {
        const i = c * per + k;
        if (!near) {
          pos.setXYZ(i, 0, -999, 0);
          continue;
        }
        const t = (clock * 0.25 + k / per + c * 0.37) % 1;
        pos.setXYZ(i, cx + t * 1.5 + Math.sin(t * 6 + c) * 0.3, cy + t * 5, cz + t * 0.8);
      }
    }
    pos.needsUpdate = true;
  }
}

/**
 * Pulls the camera in front of the walls of the houses you can walk into,
 * which the camera otherwise passes through. Only the ground floor counts
 * while the hero is inside, as the floors above are hidden then.
 * @param {!THREE.Vector3} head Where the camera looks at.
 * @param {!THREE.Vector3} pos The camera, moved in place.
 */
export function clampCamera(head, pos) {
  for (const {b, hit} of OPEN) {
    const x0 = Math.min(head.x, pos.x);
    const x1 = Math.max(head.x, pos.x);
    const z0 = Math.min(head.z, pos.z);
    const z1 = Math.max(head.z, pos.z);
    if (x1 < b.x0 || x0 > b.x1 || z1 < b.y0 || z0 > b.y1 || !b.F) {
      continue;
    }
    const top = hit ? b.F.base + b.F.sh : b.top;
    const w = b.walls;
    let best = 1;
    for (let i = 0; i < w.length; i += 4) {
      const t = crossAt(head.x, head.z, pos.x, pos.z, w[i], w[i + 1], w[i + 2], w[i + 3]);
      if (t < best && head.y + (pos.y - head.y) * t < top) {
        best = t;
      }
    }
    if (best < 1) {
      pos.lerpVectors(head, pos, Math.max(0.05, best - 0.4 / head.distanceTo(pos)));
    }
  }
}

/**
 * Where along a→b the segment c→d is crossed, as a fraction, or 1.
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {number} cx
 * @param {number} cy
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
function crossAt(ax, ay, bx, by, cx, cy, dx, dy) {
  const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (!den) {
    return 1;
  }
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : 1;
}
