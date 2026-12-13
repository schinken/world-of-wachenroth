/**
 * @fileoverview Flo's house (hq), the house no14 and the Rathaus, modelled
 * after the real ones: sizes, roof faces and gardens from the state survey
 * and aerial photos (as Grand Theft Wachenroth measured them), facades from
 * photos; painted and built chunky like the rest of the Horde village.
 *
 * Each landmark is built in a frame of its own: u along its front, v to the
 * back, z up from the street in front. Walls and roofs use the landmark
 * atlas (landmark-homes-textures.js); trim, Horde touches and the insides
 * use the house atlas, so they match the other houses.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {paintHomes} from './landmark-homes-textures.js';
import {
  WHITE,
  beam,
  box,
  clipHalf,
  curve,
  drum,
  flame,
  lin,
  list,
  meshOf,
  pole,
  poly,
  quadT,
  rod,
  spike,
  tintedMaterial,
  uvIn,
} from './house-mesh.js';
import {CHUNKS, OPEN, POIat} from './houses.js';
import {furnish} from './interiors.js';
import {clamp, fileDoor, fileHouse, groundAt, pip, rng} from '../world.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['hq', 'no14', 'townhall'];

/**
 * The ground in front of every door, as circles [x, y, r], to be kept free
 * of trees and props (for world.fileDoor() once that is merged).
 */
export const DOORS = [];

const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
// Within NEAR metres the trim shows, within INSIDE the rooms; HYST keeps
// them from flipping at the edge.
const NEAR = 130;
const INSIDE = 45;
const HYST = 10;

// The frames: a corner, and the direction of u on the map; v turns a right
// angle from it towards the back. Read off the map outlines.
const FRAMES = {
  townhall: {o: [1492, 991.1], u: [21.5, -0.8]},
  hq: {o: [1735.8, 475], u: [10.9, 0.7]},
  no14: {o: [1795.5, 514.6], u: [9.3, 4.2]},
};

// Wall colours: the Rathaus cream white, the new houses white.
const WALL_TH = lin('#f4eedc');
const WALL_NEW = lin('#f6f4ee');
// Roof slates: Flo's blue grey like Elwynn, no14 anthracite.
const SLATE_HQ = lin('#5a6680');
const SLATE_14 = lin('#70747e');

/** The landmarks as built: meshes to show and hide, walk-in data. */
export const HOMES = [];
export let TILES = null;
// The garage of no14, claimed with it.
let GARAGE = null;
const eye = new THREE.Vector3(0, -999, 0);

// ------------------------------------------------------------------ frames

/**
 * A landmark's frame.
 * @param {string} name
 * @param {number} z Height of the street in front.
 * @return {!Object}
 */
function frameOf(name, z) {
  const {o, u} = FRAMES[name];
  const l = Math.hypot(u[0], u[1]);
  const ux = u[0] / l;
  const uy = u[1] / l;
  return {ox: o[0], oy: o[1], ux, uy, vx: uy, vy: -ux, z};
}

/**
 * A point of a frame in the scene.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} z Above the street.
 * @return {!Array<number>}
 */
const P = (F, u, v, z) => [F.ox + u * F.ux + v * F.vx, F.z + z, F.oy + u * F.uy + v * F.vy];

/**
 * A point of a frame on the map.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
const M = (F, u, v) => [F.ox + u * F.ux + v * F.vx, F.oy + u * F.uy + v * F.vy];

/**
 * A level direction of a frame in the scene.
 * @param {!Object} F
 * @param {number} du
 * @param {number} dv
 * @return {!Array<number>}
 */
const D = (F, du, dv) => [du * F.ux + dv * F.vx, 0, du * F.uy + dv * F.vy];

/**
 * A level direction of a frame on the map.
 * @param {!Object} F
 * @param {number} du
 * @param {number} dv
 * @return {!Array<number>}
 */
const D2 = (F, du, dv) => [du * F.ux + dv * F.vx, du * F.uy + dv * F.vy];

/**
 * The twist that squares a four-sided upright rod with a frame's walls.
 * @param {!Object} F
 * @return {number}
 */
const squareTo = F => Math.atan2(F.ux, -F.uy);

// ------------------------------------------------------------- the atlas

/**
 * Where a point of a landmark tile lies in the atlas.
 * @param {string} tile
 * @param {number} s Across, 0 left to 1 right.
 * @param {number} t Up, 0 bottom to 1 top.
 * @return {!Array<number>}
 */
function uvH(tile, s, t) {
  const r = TILES[tile];
  return [r[0] + s * (r[2] - r[0]), r[3] - t * (r[3] - r[1])];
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
function quadH(m, a, b, c, d, tile, tint = WHITE, shade = 1, st = [0, 0, 1, 1]) {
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
function boxH(m, c, ex, ey, ez, tile, tint = WHITE, size = 2) {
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
function face(m, pts, out, tile, cw, ch, tint = WHITE, shade = 1, org = null) {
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
function cap(m, a, b, w, tile, tint = WHITE) {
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

// ------------------------------------------------------------------ walls

/**
 * Shading painted on walls: darker at the foot and under the eaves.
 * @param {number} foot Height of the foot of the wall in the scene.
 * @param {number} top Height of the eaves in the scene.
 * @return {function(!Array<number>): number}
 */
const wallShade = (foot, top) => p => clamp(0.74 + ((p[1] - foot) / 1.6) * 0.26, 0.74, 1) * (1 - 0.22 * clamp(p[1] - (top - 1), 0, 1));

/**
 * One storey of a wall from a to b (u, v; the outside to the right looking
 * from a to b, as in a ring running anticlockwise in u, v), plaster between
 * bays that each show a whole tile.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<!Array>} list [s0, s1, tile or null for a gap] along the
 *     wall, in order.
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} shade
 */
function storey(m, F, a, b, z0, z1, list, tint, shade) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const du = (b[0] - a[0]) / len;
  const dv = (b[1] - a[1]) / len;
  const at = (s, z) => P(F, a[0] + du * s, a[1] + dv * s, z);
  const out = D(F, dv, -du);
  const plain = (s0, s1) =>
    s1 - s0 > 0.01 && face(m, [at(s0, z0), at(s1, z0), at(s1, z1), at(s0, z1)], out, 'plaster', 2, 2, tint, shade, at(0, z0));
  let s = 0;
  // in order along the wall, or the plaster between would run over windows
  for (const [r0, r1, tile] of [...list].sort((p, q) => p[0] - q[0])) {
    const b0 = Math.max(r0, s);
    const b1 = Math.min(r1, len);
    if (b1 - b0 < 0.3) {
      continue; // a bay that would not fit
    }
    plain(s, b0);
    if (tile) {
      const pts = [at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)];
      poly(m, pts, [uvH(tile, 0, 0), uvH(tile, 1, 0), uvH(tile, 1, 1), uvH(tile, 0, 1)], tint, pts.map(shade));
    }
    if (tile === 'thWin' || tile === 'thWinBars') {
      // a sandstone sill and a cap standing out of the painted frame
      const mid = (b0 + b1) / 2;
      const ex = D(F, du * 0.74, dv * 0.74);
      const ez = [out[0] * 0.07, 0, out[2] * 0.07];
      for (const [t, h, k] of [
        [0.245, 0.05, 0.95],
        [0.875, 0.045, 1],
      ]) {
        const c = at(mid, z0 + (z1 - z0) * t);
        // its back stays 5 cm off the window, or the two would flicker
        boxH(
          m,
          [c[0] + ez[0] * 1.7, c[1], c[2] + ez[2] * 1.7],
          ex.map(v => v * k),
          [0, h, 0],
          ez,
          'sand',
          WHITE,
          1,
        );
      }
    }
    s = b1;
  }
  plain(s, len);
}

// Where the painted frame of a modern window sits in its tile: its share
// of the bay across, and the heights of its lintel and sill in the storey.
const FRAMED = {modWin: [0.71, 0.806, 0.15], modTall: [0.71, 0.956, 0.02]};

/**
 * Chunky timber lintels and sills over the painted modern windows of a
 * storey, standing out of the wall.
 * @param {!Object} m House atlas list.
 * @param {!Object} F
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<!Array>} list The storey's bays.
 */
function frames(m, F, a, b, z0, z1, list) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const du = (b[0] - a[0]) / len;
  const dv = (b[1] - a[1]) / len;
  const at = (s, z, o) => P(F, a[0] + du * s + dv * o, a[1] + dv * s - du * o, z);
  const back = D(F, -dv, du);
  for (const [b0, b1, tile] of list) {
    const f = FRAMED[tile];
    if (!f) {
      continue;
    }
    const mid = (b0 + b1) / 2;
    const hw = ((b1 - b0) * f[0]) / 2 + 0.12;
    const zt = z0 + (z1 - z0) * f[1] + 0.06;
    beam(m, at(mid - hw - 0.1, zt, 0.1), at(mid + hw + 0.1, zt, 0.1), 0.24, 'woodDark', 1, back);
    if (f[2] > 0.05) {
      const zs = z0 + (z1 - z0) * f[2];
      beam(m, at(mid - hw, zs, 0.1), at(mid + hw, zs, 0.1), 0.16, 'woodLight', 1, back);
    }
  }
}

/**
 * Bays of width w round the given middles.
 * @param {!Array<number>} mids
 * @param {number} w
 * @param {?string} tile
 * @return {!Array<!Array>}
 */
const bays = (mids, w, tile) => mids.map(c => [c - w / 2, c + w / 2, tile]);

/**
 * A ring of u, v corners as map points, turned as houses.js turns
 * outlines: the outside to the right of each edge, normal (dy, -dx).
 * @param {!Object} F
 * @param {!Array<!Array<number>>} uv
 * @return {!Array<!Array<number>>}
 */
function ring(F, uv) {
  const q = uv.map(([u, v]) => M(F, u, v));
  let area = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * The door of a walk-in house on its outline, as houses.js keeps it.
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} c The door's middle on the map.
 * @param {number} w Its width.
 * @return {!Object}
 */
function doorOn(q, c, w) {
  let best = null;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const s = (c[0] - A[0]) * dir[0] + (c[1] - A[1]) * dir[1];
    const d = Math.abs((c[0] - A[0]) * dir[1] - (c[1] - A[1]) * dir[0]);
    if (s > 0 && s < len && (!best || d < best.d)) {
      best = {A, dir, nrm: [dir[1], -dir[0]], len, edge: i, s0: s - w / 2, s1: s + w / 2, d};
    }
  }
  return best;
}

/**
 * The walls of a walk-in house as segments, with a gap at the door.
 * @param {!Array<!Array<number>>} q
 * @param {!Object} door
 * @return {!Array<number>}
 */
function wallSegments(q, door) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    if (door.edge === i) {
      const p = s => [A[0] + door.dir[0] * s, A[1] + door.dir[1] * s];
      out.push(...A, ...p(door.s0 + 0.1), ...p(door.s1 - 0.1), ...B);
      continue;
    }
    out.push(...A, ...B);
  }
  return out;
}

/**
 * Keeps the ground before a door free: two circles out from its middle.
 * @param {!Array<number>} c Map point.
 * @param {!Array<number>} n Outwards, on the map.
 */
function keepFree(c, n) {
  for (const d of [1.2, 2.6]) {
    DOORS.push([c[0] + n[0] * d, c[1] + n[1] * d, 1.4]);
  }
}

// ------------------------------------------------------------- the ground

/**
 * Paving laid on the ground, cut along the triangles of the ground mesh so
 * it lies flat on them; the tile covers one cell of 2.5 m.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q Outline on the map.
 * @param {string} tile
 * @param {number=} shade
 */
function paving(m, q, tile, shade = 0.95) {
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

// ------------------------------------------------------------------ kits

/**
 * The lists a landmark is built into: low (ground floor) and up (the rest)
 * on the landmark atlas, the same on the house atlas (t...), small things
 * (det, tDet), and the paving round it.
 * @return {!Object}
 */
const kit = () => ({low: list(), up: list(), tLow: list(), tUp: list(), det: list(), tDet: list(), ground: list()});

// ------------------------------------------------------------- the Rathaus

// The Rathaus: 21.5 by 9.3 m, eaves at 7 m, a mansard roof breaking at
// 10.3 m 1.2 m in, its hipped top up to 13.1 m. Seven window axes along the
// front, three on the ends; a passage in the south-west corner.
const TH = {L: 21.5, D: 9.3, eave: 7, brk: 10.3, inset: 1.2, ridge: 13.1, r0: 4.6, r1: 16.9};
const TH_AXES = [2.55, 5.3, 8.05, 10.75, 13.45, 16.2, 18.95];
const TH_END = [2.1, 4.65, 7.2];
// Floors: the ground floor 0.35 m above the street, the band between the
// floors, the upper floor up to the cornice.
const TH_G0 = 0.35;
const TH_G1 = 3.55;
const TH_U0 = 3.8;
const TH_U1 = 6.75;
// The passage: open to the south and the west in the corner.
const TH_PASS = {u: 4.0, v: 3.6, s: [1.45, 3.55], w: [1.2, 3.2], h: 2.75};

/**
 * Builds the Rathaus.
 * @param {!Object} b Its building on the map.
 * @param {!Object} K Lists.
 */
function rathaus(b, K) {
  const door = [TH_AXES[3], 0];
  const F = frameOf('townhall', groundAt(...M(frameOf('townhall', 0), door[0], -1.2)));
  const {L, D: DD} = TH;
  const sh = wallShade(F.z + TH_G0, F.z + TH.eave);
  const shU = wallShade(F.z + TH_G0, F.z + TH_U1);
  const tint = WALL_TH;
  const shift = ([a, c, t]) => [a - TH_PASS.u, c - TH_PASS.u, t];
  // ground floor: front (south), east, back, west
  storey(
    K.low,
    F,
    [TH_PASS.u, 0],
    [L, 0],
    TH_G0,
    TH_G1,
    [
      ...bays(TH_AXES.slice(1, 3), 2.6, 'thWin').map(shift),
      shift([TH_AXES[3] - 1.3, TH_AXES[3] + 1.3, null]),
      ...bays(TH_AXES.slice(4), 2.6, 'thWin').map(shift),
    ],
    tint,
    sh,
  );
  storey(K.low, F, [L, 0], [L, DD], TH_G0, TH_G1, bays(TH_END, 2.6, 'thWin'), tint, sh);
  storey(
    K.low,
    F,
    [L, DD],
    [0, DD],
    TH_G0,
    TH_G1,
    bays(
      TH_AXES.map(a => L - a),
      2.6,
      'thWinBars',
    ),
    tint,
    sh,
  );
  storey(K.low, F, [0, DD], [0, TH_PASS.v], TH_G0, TH_G1, bays([DD - 7.2, DD - 4.65], 2.6, 'thWinBars'), tint, sh);
  passage(K, F, tint, sh);
  portal(K, F, tint, sh);
  // the upper floor all round, and the strip behind the band
  storey(K.up, F, [0, 0], [L, 0], TH_U0, TH_U1, bays(TH_AXES, 2.6, 'thWin'), tint, shU);
  storey(K.up, F, [L, 0], [L, DD], TH_U0, TH_U1, bays(TH_END, 2.6, 'thWin'), tint, shU);
  storey(
    K.up,
    F,
    [L, DD],
    [0, DD],
    TH_U0,
    TH_U1,
    bays(
      TH_AXES.map(a => L - a),
      2.6,
      'thWin',
    ),
    tint,
    shU,
  );
  storey(
    K.up,
    F,
    [0, DD],
    [0, 0],
    TH_U0,
    TH_U1,
    bays(
      TH_END.map(v => DD - v),
      2.6,
      'thWin',
    ),
    tint,
    shU,
  );
  for (const [a, c] of [
    [
      [0, 0],
      [L, 0],
    ],
    [
      [L, 0],
      [L, DD],
    ],
    [
      [L, DD],
      [0, DD],
    ],
    [
      [0, DD],
      [0, 0],
    ],
  ]) {
    storey(K.up, F, a, c, TH_G1, TH_U0, [], tint, shU);
  }
  sandstone(K, F);
  mansard(K, F);
  rathausTrim(K, F);
  // the arms of Wachenroth on a long cloth in the hall, facing the door
  const zb = TH_G0 + 0.7;
  quadH(
    K.low,
    P(F, TH_AXES[3] + 0.75, DD - 0.3, zb),
    P(F, TH_AXES[3] - 0.75, DD - 0.3, zb),
    P(F, TH_AXES[3] - 0.75, DD - 0.3, zb + 2.6),
    P(F, TH_AXES[3] + 0.75, DD - 0.3, zb + 2.6),
    'armsBanner',
  );
  // walk in by the door; the hall leaves out the passage
  const q = ring(F, [
    [TH_PASS.u, 0],
    [L, 0],
    [L, DD],
    [0, DD],
    [0, TH_PASS.v],
    [TH_PASS.u, TH_PASS.v],
  ]);
  b.door = doorOn(q, M(F, ...door), 1.6);
  b.q = q;
  b.F = {base: F.z + TH_G0, n: 2, sh: TH_G1 - TH_G0};
  b.walls = wallSegments(q, b.door);
  // the passage's outer walls, with its two openings
  const pw = [
    [0, 0],
    [TH_PASS.s[0], 0],
    [TH_PASS.s[1], 0],
    [TH_PASS.u, 0],
    [0, 0],
    [0, TH_PASS.w[0]],
    [0, TH_PASS.w[1]],
    [0, TH_PASS.v],
  ];
  for (let i = 0; i < pw.length; i += 2) {
    b.walls.push(...M(F, ...pw[i]), ...M(F, ...pw[i + 1]));
  }
  b.top = F.z + TH.ridge + 2;
  b.eaveZ = F.z + TH.eave;
  keepFree(M(F, ...door), D2(F, 0, -1));
  keepFree(M(F, (TH_PASS.s[0] + TH_PASS.s[1]) / 2, 0), D2(F, 0, -1));
  keepFree(M(F, 0, (TH_PASS.w[0] + TH_PASS.w[1]) / 2), D2(F, -1, 0));
  // the paved square in front and along the west end
  paving(K.ground, [M(F, -4, -5.5), M(F, L + 3, -5.5), M(F, L + 3, 0.1), M(F, -0.1, 0.1), M(F, -0.1, DD + 1), M(F, -4, DD + 1)], 'cobble');
}

/**
 * The passage in the south-west corner: the corner pier, the lintels over
 * both openings, plaster inside, a plank ceiling and the notice board.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} sh
 */
function passage(K, F, tint, sh) {
  const {u, v, s, w, h} = TH_PASS;
  const m = K.low;
  const south = D(F, 0, -1);
  const west = D(F, -1, 0);
  // the walls of the corner beside and over the openings
  for (const [a, c, out] of [
    [[0, 0], [s[0], 0], south],
    [[s[1], 0], [u, 0], south],
    [[0, v], [0, w[1]], west],
    [[0, w[0]], [0, 0], west],
  ]) {
    face(m, [P(F, ...a, TH_G0), P(F, ...c, TH_G0), P(F, ...c, TH_G1), P(F, ...a, TH_G1)], out, 'plaster', 2, 2, tint, sh);
  }
  for (const [a, c, out] of [
    [[s[0], 0], [s[1], 0], south],
    [[0, w[1]], [0, w[0]], west],
  ]) {
    face(m, [P(F, ...a, h), P(F, ...c, h), P(F, ...c, TH_G1), P(F, ...a, TH_G1)], out, 'plaster', 2, 2, tint, sh);
  }
  // inside: the two walls of the hall, the reveals, the ceiling
  const inner = lin('#b8a890');
  face(m, [P(F, u, 0.25, -0.5), P(F, u, v, -0.5), P(F, u, v, h), P(F, u, 0.25, h)], D(F, -1, 0), 'plaster', 2, 2, inner, 0.7);
  face(m, [P(F, u, v, -0.5), P(F, 0.25, v, -0.5), P(F, 0.25, v, h), P(F, u, v, h)], D(F, 0, -1), 'plaster', 2, 2, inner, 0.7);
  face(m, [P(F, 0.25, 0.25, h), P(F, u, 0.25, h), P(F, u, v, h), P(F, 0.25, v, h)], DOWN, 'beam', 1.2, 0.6, WHITE, 0.45);
  // sandstone frames round both openings
  for (const [a, c, n] of [
    [s[0], s[1], [0, -1]],
    [w[1], w[0], [-1, 0]],
  ]) {
    const pt = (k, z) => (n[1] ? P(F, k, -0.02, z) : P(F, -0.02, k, z));
    const along = hw => (n[1] ? D(F, hw, 0) : D(F, 0, hw));
    const outw = D(F, n[0] * 0.07, n[1] * 0.07);
    for (const k of [a, c]) {
      boxH(m, pt(k, (h + 0.5) / 2), along(0.14), [0, (h - 0.5) / 2, 0], outw, 'sand', WHITE, 1);
    }
    boxH(m, pt((a + c) / 2, h + 0.12), along(Math.abs(c - a) / 2 + 0.2), [0, 0.14, 0], outw, 'sand', WHITE, 1);
  }
  for (const [a, c, out] of [
    [
      [s[0], 0],
      [s[0], 0.25],
      [1, 0],
    ],
    [
      [s[1], 0],
      [s[1], 0.25],
      [-1, 0],
    ],
    [
      [0, w[0]],
      [0.25, w[0]],
      [0, 1],
    ],
    [
      [0, w[1]],
      [0.25, w[1]],
      [0, -1],
    ],
  ]) {
    face(m, [P(F, ...a, -0.3), P(F, ...c, -0.3), P(F, ...c, h), P(F, ...a, h)], D(F, ...out), 'sand', 1, 1);
  }
  // the notice board on the back wall, like a quest board
  quadH(m, P(F, 1.2, v - 0.04, 1.0), P(F, 3.0, v - 0.04, 1.0), P(F, 3.0, v - 0.04, 2.35), P(F, 1.2, v - 0.04, 2.35), 'notice');
  paving(K.ground, [M(F, 0.2, 0.2), M(F, u, 0.2), M(F, u, v), M(F, 0.2, v)], 'cobble', 0.75);
}

/**
 * The portal: the door bay round an open doorway, the door leaves swung in,
 * the steps up to it with their rails and "Rathaus" on the wall.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} sh
 */
function portal(K, F, tint, sh) {
  const c = TH_AXES[3];
  const bw = 2.6;
  const a0 = c - bw / 2;
  // the doorway in the tile: 1.6 m of 2.6 across, 2.35 m of 3.2 up
  const f0 = 0.5 - 0.8 / bw;
  const f1 = 0.5 + 0.8 / bw;
  const top = TH_G0 + 2.35;
  const ft = 2.35 / (TH_G1 - TH_G0);
  const at = (s, z) => P(F, a0 + s * bw, 0, z);
  const piece = (s0, s1, z0, t0) => {
    const pts = [at(s0, z0), at(s1, z0), at(s1, TH_G1), at(s0, TH_G1)];
    poly(K.low, pts, [uvH('thDoor', s0, t0), uvH('thDoor', s1, t0), uvH('thDoor', s1, 1), uvH('thDoor', s0, 1)], tint, pts.map(sh));
  };
  piece(0, f0, TH_G0, 0);
  piece(f1, 1, TH_G0, 0);
  piece(f0, f1, top, ft);
  // the leaves, swung in against the reveals
  for (const [s, sgn] of [
    [f0, 1],
    [f1, -1],
  ]) {
    const hinge = P(F, a0 + s * bw, 0.3, 0);
    const tip = P(F, a0 + s * bw + sgn * 0.12, 1.05, 0);
    const z0 = F.z + TH_G0 - 0.3;
    const z1 = F.z + top - 0.02;
    quadH(
      K.low,
      [hinge[0], z0, hinge[2]],
      [tip[0], z0, tip[2]],
      [tip[0], z1, tip[2]],
      [hinge[0], z1, hinge[2]],
      'thDoor',
      WHITE,
      0.8,
      sgn > 0 ? [f0, 0, 0.5, ft * 0.98] : [f1, 0, 0.5, ft * 0.98],
    );
  }
  // two sandstone steps, the upper one level with the floor
  for (const [hw, out, z] of [
    [1.5, 1.0, 0.18],
    [1.25, 0.55, TH_G0],
  ]) {
    const g = -0.4;
    boxH(K.low, P(F, c, -out / 2, (g + z) / 2), D(F, hw, 0), [0, (z - g) / 2, 0], D(F, 0, out / 2), 'sand', WHITE, 1);
  }
  // iron rails either side
  for (const sgn of [-1, 1]) {
    const u = c + sgn * 1.2;
    rod(K.tLow, P(F, u, -1.0, 0.18), P(F, u, -1.0, 1.1), 0.05, 0.05, 4, 'iron');
    rod(K.tLow, P(F, u, -0.1, TH_G0), P(F, u, -0.1, 1.3), 0.05, 0.05, 4, 'iron');
    rod(K.tLow, P(F, u, -1.0, 1.1), P(F, u, -0.1, 1.3), 0.05, 0.05, 4, 'iron');
  }
  // "Rathaus" right of the door
  quadH(
    K.low,
    P(F, c + 1.02, -0.03, 2.05),
    P(F, c + 2.02, -0.03, 2.05),
    P(F, c + 2.02, -0.03, 2.3),
    P(F, c + 1.02, -0.03, 2.3),
    'thName',
    tint,
  );
}

/**
 * The sandstone: plinth, corner pilasters, the pilasters of the middle axis,
 * the band between the floors and the cornice under the eaves.
 * @param {!Object} K
 * @param {!Object} F
 */
function sandstone(K, F) {
  const {L, D: DD} = TH;
  const sides = [
    [
      [0, 0],
      [L, 0],
      [0, -1],
    ],
    [
      [L, 0],
      [L, DD],
      [1, 0],
    ],
    [
      [L, DD],
      [0, DD],
      [0, 1],
    ],
    [
      [0, DD],
      [0, 0],
      [-1, 0],
    ],
  ];
  for (const [a, c, n] of sides) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const d = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const mid = (s, o, z) => P(F, a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o, z);
    const along = hw => D(F, d[0] * hw, d[1] * hw);
    const outw = hw => D(F, n[0] * hw, n[1] * hw);
    // the plinth down into the ground, in pieces round the openings
    const gaps =
      n[1] === -1 ? [TH_PASS.s, [TH_AXES[3] - 0.8, TH_AXES[3] + 0.8]] : n[0] === -1 ? [[DD - TH_PASS.w[1], DD - TH_PASS.w[0]]] : [];
    let s = -0.12;
    for (const [g0, g1] of [...gaps, [len + 0.12, len + 0.12]]) {
      if (g0 > s + 0.05) {
        const lo =
          Math.min(...[s, (s + g0) / 2, g0].map(k => groundAt(...M(F, a[0] + d[0] * k + n[0] * 0.3, a[1] + d[1] * k + n[1] * 0.3)))) -
          F.z -
          0.3;
        boxH(K.low, mid((s + g0) / 2, 0.04, (lo + 0.62) / 2), along((g0 - s) / 2), [0, (0.62 - lo) / 2, 0], outw(0.1), 'sand', WHITE, 1.2);
      }
      s = g1;
    }
    // the band between the floors and the cornice, standing out
    boxH(K.up, mid(len / 2, 0.06, (TH_G1 + TH_U0) / 2), along(len / 2 + 0.16), [0, (TH_U0 - TH_G1) / 2, 0], outw(0.12), 'sand', WHITE, 1.5);
    boxH(K.up, mid(len / 2, 0.12, TH_U1 + 0.12), along(len / 2 + 0.3), [0, 0.13, 0], outw(0.24), 'sand', WHITE, 1.5);
    // corner pilasters, a metre wide on each face, storey by storey
    for (const k of [0.5, len - 0.5]) {
      for (const [z0, z1, m] of [
        [0.6, TH_G1, K.low],
        [TH_U0, TH_U1, K.up],
      ]) {
        boxH(m, mid(k, 0.05, (z0 + z1) / 2), along(0.5), [0, (z1 - z0) / 2, 0], outw(0.1), 'sand', WHITE, 1.2);
      }
    }
  }
  // the pilasters either side of the middle axis on the front
  for (const u of [TH_AXES[3] - 1.38, TH_AXES[3] + 1.38]) {
    for (const [z0, z1, m] of [
      [0.6, TH_G1, K.low],
      [TH_U0, TH_U1, K.up],
    ]) {
      boxH(m, P(F, u, -0.06, (z0 + z1) / 2), D(F, 0.14, 0), [0, (z1 - z0) / 2, 0], D(F, 0, 0.08), 'sand', WHITE, 1.2);
    }
  }
}

/**
 * The red mansard roof: steep slopes kicking out over the cornice, a dark
 * band where it breaks, the hipped top, dormers, the arched gable over the
 * middle axis, hip and ridge tiles, the weather vane and the siren.
 * @param {!Object} K
 * @param {!Object} F
 */
function mansard(K, F) {
  const {L, D: DD, eave, brk, inset: i, ridge, r0, r1} = TH;
  const m = K.up;
  const roofShade = p => 0.78 + 0.22 * clamp((p[1] - F.z - eave) / (ridge - eave), 0, 1);
  // corners of the eaves, of the break and of the ridge, anticlockwise
  const E = [
    [0, 0],
    [L, 0],
    [L, DD],
    [0, DD],
  ];
  const B = [
    [i, i],
    [L - i, i],
    [L - i, DD - i],
    [i, DD - i],
  ];
  const R = [
    [r0, DD / 2],
    [r1, DD / 2],
    [r1, DD / 2],
    [r0, DD / 2],
  ];
  const k = 0.55;
  const out = [
    [-k, -k],
    [k, -k],
    [k, k],
    [-k, k],
  ];
  const o = 0.3;
  const bo = [
    [i - o, i - o],
    [L - i + o, i - o],
    [L - i + o, DD - i + o],
    [i - o, DD - i + o],
  ];
  const zb = brk - o * 0.6;
  const org = P(F, 0, 0, eave);
  for (let s = 0; s < 4; s++) {
    const t = (s + 1) % 4;
    const n = D(
      F,
      ...[
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][s],
    );
    const look = [n[0], 0.5, n[2]];
    face(
      m,
      [P(F, ...E[s], eave), P(F, ...E[t], eave), P(F, ...B[t], brk), P(F, ...B[s], brk)],
      look,
      'roofRed',
      1.6,
      1.6,
      WHITE,
      roofShade,
      org,
    );
    // the kick: a flatter skirt out over the cornice, with a thick edge
    const e0 = P(F, E[s][0] + out[s][0], E[s][1] + out[s][1], eave - 0.22);
    const e1 = P(F, E[t][0] + out[t][0], E[t][1] + out[t][1], eave - 0.22);
    face(m, [e0, e1, P(F, ...E[t], eave), P(F, ...E[s], eave)], look, 'roofRed', 1.6, 1.6, WHITE, 0.74, org);
    quadH(m, [e0[0], e0[1] - 0.18, e0[2]], [e1[0], e1[1] - 0.18, e1[2]], e1, e0, 'beam', WHITE, 0.7, [0, 0, 1, 1]);
    // the hipped top, overhanging the band a little
    const top =
      s % 2 === 0
        ? [P(F, ...bo[s], zb), P(F, ...bo[t], zb), P(F, ...R[t], ridge), P(F, ...R[s], ridge)]
        : [P(F, ...bo[s], zb), P(F, ...bo[t], zb), P(F, ...R[t], ridge)];
    face(m, top, look, 'roofRed', 1.6, 1.6, WHITE, roofShade, org);
    // the dark wooden band at the break
    const b0 = P(F, ...B[s], brk);
    const b1 = P(F, ...B[t], brk);
    beam(K.tUp, [b0[0], b0[1] - 0.14, b0[2]], [b1[0], b1[1] - 0.14, b1[2]], 0.34, 'woodDark');
    // hip tiles down the corners
    cap(m, P(F, ...E[s], eave), P(F, ...B[s], brk), 0.16, 'roofRed');
    cap(m, P(F, ...bo[s], zb + 0.05), P(F, ...R[s], ridge), 0.18, 'roofRed');
  }
  cap(m, P(F, r0, DD / 2, ridge), P(F, r1, DD / 2, ridge), 0.22, 'roofRed');
  // dormers: four to the front and the back, two on the east end
  for (const u of [3.1, 7.7, 13.8, 18.4]) {
    dormer(K, F, u, 0, 0, -1);
    dormer(K, F, L - u, DD, 0, 1);
  }
  for (const v of [3.0, 6.3]) {
    dormer(K, F, L, v, 1, 0);
  }
  archGable(K, F);
  // the weather vane at the west end of the ridge, the siren further east
  const vane = P(F, r0, DD / 2, ridge);
  rod(K.tUp, vane, [vane[0], vane[1] + 2.2, vane[2]], 0.08, 0.05, 4, 'iron');
  drum(K.tUp, [vane[0], vane[1] + 0.9, vane[2]], 0.14, 0.14, 0.28, 6, 'iron');
  quadT(
    K.tUp,
    [vane[0], vane[1] + 1.65, vane[2]],
    [vane[0] + F.ux * 0.7, vane[1] + 1.65, vane[2] + F.uy * 0.7],
    [vane[0] + F.ux * 0.7, vane[1] + 2.0, vane[2] + F.uy * 0.7],
    [vane[0], vane[1] + 2.05, vane[2]],
    'bannerSkull',
    lin('#b02018'),
  );
  const siren = P(F, 13.4, DD / 2, ridge);
  rod(K.tUp, siren, [siren[0], siren[1] + 1.7, siren[2]], 0.08, 0.06, 4, 'iron');
  drum(K.tUp, [siren[0], siren[1] + 1.55, siren[2]], 0.55, 0.15, 0.2, 10, 'iron', WHITE, 'iron');
  drum(K.tUp, [siren[0], siren[1] + 1.3, siren[2]], 0.15, 0.55, 0.25, 10, 'iron');
}

/**
 * How far in from the wall the lower mansard lies at a height.
 * @param {number} z
 * @return {number}
 */
const mansardIn = z => (TH.inset * (z - TH.eave)) / (TH.brk - TH.eave);

/**
 * A dormer in the lower mansard: a small window front, cheeks back into the
 * roof and a pointed roof.
 * @param {!Object} K
 * @param {!Object} F
 * @param {number} u
 * @param {number} v Where on the wall line its middle is.
 * @param {number} nu
 * @param {number} nv Which way it looks.
 */
function dormer(K, F, u, v, nu, nv) {
  const m = K.up;
  // along the wall, to the right seen from outside
  const au = -nv;
  const av = nu;
  const Q = (s, d, z) => P(F, u + au * s - nu * d, v + av * s - nv * d, z);
  const hw = 0.6;
  const z0 = 7.95;
  const z1 = 9.4;
  const zp = 10.0;
  const d0 = mansardIn(z0) - 0.02;
  const out = D(F, nu, nv);
  quadH(m, Q(-hw, d0, z0), Q(hw, d0, z0), Q(hw, d0, z1), Q(-hw, d0, z1), 'dormer', WALL_TH);
  face(m, [Q(-hw, d0, z1), Q(hw, d0, z1), Q(0, d0, zp)], out, 'plaster', 1.5, 1.5, WALL_TH, 0.85);
  // cheeks back to where they meet the roof
  for (const s of [-hw, hw]) {
    const side = D(F, au * Math.sign(s), av * Math.sign(s));
    face(m, [Q(s, d0, z0), Q(s, mansardIn(z1) + 0.05, z1), Q(s, d0, z1)], side, 'beam', 1, 0.5, WHITE, 0.7);
    face(m, [Q(s, d0, z0), Q(s, mansardIn(z0) + 0.02, z0), Q(s, mansardIn(z1) + 0.05, z1)], side, 'beam', 1, 0.5, WHITE, 0.7);
  }
  // its roof: two slopes from the eaves to the ridge, back into the mansard
  const back = mansardIn(zp) + 0.1;
  const o = 0.18;
  for (const s of [-1, 1]) {
    const side = D(F, au * s, av * s);
    face(
      m,
      [Q(s * (hw + o), d0 - o, z1 - 0.12), Q(s * (hw + o), back, z1 - 0.12), Q(0, back, zp + 0.08), Q(0, d0 - o, zp + 0.08)],
      [out[0] * 0.2 + side[0], 1, out[2] * 0.2 + side[2]],
      'roofRed',
      1.2,
      1.2,
      WHITE,
      0.92,
    );
  }
  cap(m, Q(0, d0 - o, zp + 0.08), Q(0, back, zp + 0.08), 0.12, 'roofRed');
  // dark barge boards and sill
  beam(K.tUp, Q(-hw - o, d0 - o - 0.02, z1 - 0.15), Q(0, d0 - o - 0.02, zp + 0.02), 0.12, 'woodDark');
  beam(K.tUp, Q(hw + o, d0 - o - 0.02, z1 - 0.15), Q(0, d0 - o - 0.02, zp + 0.02), 0.12, 'woodDark');
  beam(K.tUp, Q(-hw - 0.05, d0 + 0.02, z0 - 0.05), Q(hw + 0.05, d0 + 0.02, z0 - 0.05), 0.12, 'woodDark');
}

/**
 * The top of the arched gable at s across it, as a share of its height.
 * @param {number} s
 * @return {number}
 */
const archTop = s => 0.5 + 2 * s * (1 - s);

/**
 * The arched gable over the middle axis of the front, with the arms, and a
 * hood of tiles back into the roof.
 * @param {!Object} K
 * @param {!Object} F
 */
function archGable(K, F) {
  const m = K.up;
  const c = TH_AXES[3];
  const w = 2.9;
  const z0 = TH_U1 - 0.05;
  const h = 2.3;
  const at = (s, t, d = -0.08) => P(F, c - w / 2 + s * w, d, z0 + t * h);
  const n = 12;
  // a fan from the bottom middle keeps the arch whole
  const mid = at(0.5, 0);
  const rim = [[0, 0]];
  for (let k = 0; k <= n; k++) {
    rim.push([k / n, archTop(k / n)]);
  }
  rim.push([1, 0]);
  for (let k = 0; k + 1 < rim.length; k++) {
    const [a, b] = [rim[k], rim[k + 1]];
    poly(m, [mid, at(...a), at(...b)], [uvH('thArch', 0.5, 0), uvH('thArch', ...a), uvH('thArch', ...b)], WALL_TH, 0.95);
  }
  // the hood: tiles from the arch's edge back into the mansard
  for (let k = 0; k < n; k++) {
    const s0 = k / n;
    const s1 = (k + 1) / n;
    const z0b = z0 + archTop(s0) * h;
    const z1b = z0 + archTop(s1) * h;
    const a = at(s0, archTop(s0) + 0.03, -0.2);
    const b = at(s1, archTop(s1) + 0.03, -0.2);
    const a2 = P(F, c - w / 2 + s0 * w, mansardIn(z0b) + 0.3, z0b + 0.25);
    const b2 = P(F, c - w / 2 + s1 * w, mansardIn(z1b) + 0.3, z1b + 0.25);
    quadH(m, a, b, b2, a2, 'roofRed', WHITE, 0.9, [s0, 0, s1, 0.3]);
    quadH(m, [a[0], a[1] - 0.15, a[2]], [b[0], b[1] - 0.15, b[2]], b, a, 'beam', WHITE, 0.7, [s0, 0, s1, 1]);
  }
  // the sides of the arch, back to the roof
  for (const s of [0, 1]) {
    face(m, [at(s, 0, -0.08), at(s, 0, 0.5), at(s, archTop(s), 0.5), at(s, archTop(s), -0.08)], D(F, s ? 1 : -1, 0), 'sand', 1, 1);
  }
}

/**
 * What the Rathaus wears besides: flowers under the front windows, torches
 * by the door, red Horde banners and fire bowls by the steps, a bench and
 * the yellow post box.
 * @param {!Object} K
 * @param {!Object} F
 */
function rathausTrim(K, F) {
  const t = K.tLow;
  // window boxes with red geraniums under the ground floor front windows
  for (const u of [TH_AXES[1], TH_AXES[2], TH_AXES[4], TH_AXES[5], TH_AXES[6]]) {
    const z = TH_G0 + 0.82;
    box(t, P(F, u, -0.2, z), D(F, 0.62, 0), [0, 0.12, 0], D(F, 0, 0.16), 'crate', WHITE, 'flowers');
    quadT(
      t,
      P(F, u - 0.62, -0.37, z),
      P(F, u + 0.62, -0.37, z),
      P(F, u + 0.62, -0.4, z + 0.3),
      P(F, u - 0.62, -0.4, z + 0.3),
      'flowers',
      lin('#ff6050'),
    );
  }
  // torches either side of the door
  for (const sgn of [-1, 1]) {
    const p = P(F, TH_AXES[3] + sgn * 1.6, -0.08, 2.4);
    const tip = P(F, TH_AXES[3] + sgn * 1.6, -0.45, 2.55);
    beam(K.tDet, p, tip, 0.06, 'iron');
    rod(K.tDet, [tip[0], tip[1] - 0.3, tip[2]], [tip[0], tip[1] + 0.2, tip[2]], 0.08, 0.16, 5, 'woodDark');
    flame(K.tDet, [tip[0], tip[1] + 0.2, tip[2]], 0.18);
  }
  // war banners on poles and fire bowls flanking the steps
  for (const sgn of [-1, 1]) {
    fireBowl(K, F, TH_AXES[3] + sgn * 1.75, -1.15);
  }
  // war banners at the corners of the square, leaving the front free
  warBanner(t, F, -1.6, -3.6, -1);
  warBanner(t, F, TH.L + 1.6, -3.6, 1);
  // a bench east of the steps, the post box by the east corner
  bench(t, F, 14.8, -0.55);
  box(t, P(F, 20.15, -0.14, 1.25), D(F, 0.22, 0), [0, 0.22, 0], D(F, 0, 0.1), 'white', lin('#f0c020'), 'white');
  quadT(t, P(F, 20.0, -0.25, 1.3), P(F, 20.3, -0.25, 1.3), P(F, 20.3, -0.25, 1.36), P(F, 20.0, -0.25, 1.36), 'dark');
}

/**
 * A tall red Horde war banner on a pole with a cross bar.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} sgn Which side, for the sign on the cloth.
 */
function warBanner(m, F, u, v, sgn) {
  const g = groundAt(...M(F, u, v)) - F.z;
  const top = P(F, u, v, g + 5.6);
  pole(m, P(F, u, v, g - 0.3), top, 0.16, 'woodDark');
  spike(m, top, UP, 0.6, 0.14);
  const bar = 4.9 + g;
  pole(m, P(F, u - 0.75, v, bar), P(F, u + 0.75, v, bar), 0.1, 'woodDark');
  for (const s of [-1, 1]) {
    curve(m, P(F, u + s * 0.7, v, bar), P(F, u + s * 0.95, v, bar + 0.2), P(F, u + s * 0.95, v, bar + 0.55), 0.08, 'bone', 3);
  }
  quadT(
    m,
    P(F, u - 0.62, v - 0.08, bar - 2.6),
    P(F, u + 0.62, v - 0.08, bar - 2.6),
    P(F, u + 0.62, v - 0.08, bar - 0.05),
    P(F, u - 0.62, v - 0.08, bar - 0.05),
    sgn < 0 ? 'bannerSkull' : 'bannerAxes',
    lin('#b02018'),
    1,
    [0, 0.1, 1, 1],
  );
}

/**
 * An iron fire bowl on three legs, burning.
 * @param {!Object} K
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
function fireBowl(K, F, u, v) {
  const c = P(F, u, v, groundAt(...M(F, u, v)) - F.z);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    rod(
      K.tLow,
      [c[0] + Math.cos(a) * 0.32, c[1] - 0.1, c[2] + Math.sin(a) * 0.32],
      [c[0] + Math.cos(a) * 0.12, c[1] + 0.85, c[2] + Math.sin(a) * 0.12],
      0.06,
      0.05,
      4,
      'iron',
    );
  }
  drum(K.tLow, [c[0], c[1] + 0.8, c[2]], 0.18, 0.42, 0.28, 8, 'iron', WHITE, 'dark');
  flame(K.tDet, [c[0], c[1] + 0.95, c[2]], 0.28);
}

/**
 * A wooden bench along a wall.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
function bench(m, F, u, v) {
  const g = groundAt(...M(F, u, v)) - F.z;
  box(m, P(F, u, v, g + 0.45), D(F, 0.8, 0), [0, 0.04, 0], D(F, 0, 0.2), 'woodLight', WHITE, 'woodLight');
  box(m, P(F, u, v + 0.18, g + 0.75), D(F, 0.8, 0), [0, 0.12, 0], D(F, 0, 0.03), 'woodLight', WHITE, 'woodLight');
  for (const s of [-0.65, 0.65]) {
    box(m, P(F, u + s, v, g + 0.2), D(F, 0.05, 0), [0, 0.24, 0], D(F, 0, 0.18), 'iron');
  }
}

// ------------------------------------------------------- roofs by faces

/**
 * The height of a face's plane over a point, from three of its corners.
 * @param {!Array<number>} q Corners u, v, z, flat.
 * @return {function(number, number): number}
 */
function planeOf(q) {
  // the three corners that span the face best
  let best = [0, 3, 6];
  let size = 0;
  for (let i = 3; i < q.length; i += 3) {
    for (let j = i + 3; j < q.length; j += 3) {
      const s = Math.abs((q[i] - q[0]) * (q[j + 1] - q[1]) - (q[i + 1] - q[1]) * (q[j] - q[0]));
      if (s > size) {
        size = s;
        best = [0, i, j];
      }
    }
  }
  const [a, b, c] = best.map(k => q.slice(k, k + 3));
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  return (u, v) => a[2] - (n[0] * (u - a[0]) + n[1] * (v - a[1])) / n[2];
}

/**
 * A roof modelled face by face: slopes of slate over the eaves and verges,
 * thick edges, solar panels lying on them, the walls of the gables, caps on
 * the ridges. Corners as u, v, z in the frame, z above the street.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Object} spec eaves, slopes [[corners, ...panels]], gables
 *     [[du, dv, corners]], ridges [[u, v, z, u, v, z]], outline [[u, v]].
 * @param {!Array<number>} slate Tint of the slates.
 * @param {!Array<number>} wall Tint of the gables.
 */
function roofByFaces(K, F, spec, slate, wall) {
  const m = K.up;
  const ol = spec.outline;
  // whether a point lies on the outline, and the outward normal there
  const onEdge = (u, v) => {
    for (let i = 0; i < ol.length; i++) {
      const [au, av] = ol[i];
      const [bu, bv] = ol[(i + 1) % ol.length];
      const len = Math.hypot(bu - au, bv - av);
      const t = ((u - au) * (bu - au) + (v - av) * (bv - av)) / (len * len);
      const d = Math.abs((u - au) * (bv - av) - (v - av) * (bu - au)) / len;
      if (t > -0.01 && t < 1.01 && d < 0.08) {
        return [(bv - av) / len, -(bu - au) / len];
      }
    }
    return null;
  };
  const shade = p => 0.8 + 0.2 * clamp((p[1] - F.z - spec.eaves) / 5, 0, 1);
  for (const [q, ...panels] of spec.slopes) {
    const z = planeOf(q);
    const pts = [];
    for (let i = 0; i < q.length; i += 3) {
      pts.push(P(F, q[i], q[i + 1], q[i + 2]));
    }
    // which way the face falls: down its slope, on the map
    const gu = z(1, 0) - z(0, 0);
    const gv = z(0, 1) - z(0, 0);
    const gl = Math.hypot(gu, gv) || 1;
    const fall = [-gu / gl, -gv / gl];
    const look = [...D(F, fall[0] * 0.5, fall[1] * 0.5)];
    look[1] = 1;
    face(m, pts, look, 'roofSlate', 1.6, 1.6, slate, shade, P(F, 0, 0, spec.eaves));
    // overhangs past the eaves and the verges, with a thick edge
    const n = q.length / 3;
    for (let i = 0; i < n; i++) {
      const a = q.slice(i * 3, i * 3 + 3);
      const b = q.slice(((i + 1) % n) * 3, ((i + 1) % n) * 3 + 3);
      const na = onEdge(a[0], a[1]);
      const nb = onEdge(b[0], b[1]);
      if (!na || !nb || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) {
        continue;
      }
      const eave = Math.abs(a[2] - spec.eaves) < 0.05 && Math.abs(b[2] - spec.eaves) < 0.05;
      // the edge's own outward normal, square to it on the map
      const el = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let o = [(b[1] - a[1]) / el, -(a[0] - b[0]) / el];
      if (o[0] * na[0] + o[1] * na[1] < 0) {
        o = [-o[0], -o[1]];
      }
      const over = eave ? 0.55 : 0.35;
      const a2 = [a[0] + o[0] * over, a[1] + o[1] * over];
      const b2 = [b[0] + o[0] * over, b[1] + o[1] * over];
      const strip = [P(F, ...a2, z(...a2)), P(F, ...b2, z(...b2)), P(F, b[0], b[1], b[2]), P(F, a[0], a[1], a[2])];
      face(m, strip, look, 'roofSlate', 1.6, 1.6, slate, 0.72, P(F, 0, 0, spec.eaves));
      const lo = strip.slice(0, 2).map(p => [p[0], p[1] - 0.22, p[2]]);
      quadH(m, lo[0], lo[1], strip[1], strip[0], 'beam', WHITE, 0.75, [0, 0, Math.min(1, el / 3), 1]);
      if (!eave) {
        // a barge board under the verge
        beam(K.tUp, [lo[0][0], lo[0][1] - 0.02, lo[0][2]], [lo[1][0], lo[1][1] - 0.02, lo[1][2]], 0.2, 'woodDark');
      }
    }
    for (const [u0, v0, u1, v1] of panels) {
      const c = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ].map(([u, v]) => P(F, u, v, z(u, v) + 0.12));
      face(K.up, c, look, 'solar', 1.05, 1.7);
      // the frame's thickness at the foot
      const foot = c.map(p => [p[0], p[1] - 0.1, p[2]]);
      for (let k = 0; k < 4; k++) {
        quadH(K.up, foot[k], foot[(k + 1) % 4], c[(k + 1) % 4], c[k], 'beam', lin('#90949a'), 0.7, [0, 0, 1, 0.2]);
      }
    }
  }
  for (const [du, dv, q] of spec.gables) {
    const pts = [];
    for (let i = 0; i < q.length; i += 3) {
      pts.push(P(F, q[i], q[i + 1], q[i + 2]));
    }
    face(m, pts, D(F, du, dv), 'plaster', 2, 2, wall, wallShade(F.z, F.z + 99), P(F, 0, 0, spec.eaves));
  }
  for (const r of spec.ridges) {
    cap(
      m,
      P(F, r[0], r[1], r[2] + 0.04),
      P(F, r[3], r[4], r[5] + 0.04),
      0.2,
      'roofSlate',
      slate.map(c => c * 0.7),
    );
  }
}

/**
 * A stone plinth all round, from below the ground up to a height, in the
 * house atlas's stone like the other houses.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<!Array<number>>} ol Outline u, v, anticlockwise.
 * @param {number} top
 * @param {!Array<!Array<number>>=} gaps [edge, s0, s1] to leave open.
 */
function plinthRound(m, F, ol, top, gaps = []) {
  const tint = lin('#c8c0b8');
  for (let i = 0; i < ol.length; i++) {
    const a = ol[i];
    const b = ol[(i + 1) % ol.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n = [d[1], -d[0]];
    const cuts = [[-0.1, -0.1], ...gaps.filter(g => g[0] === i).map(g => [g[1], g[2]]), [len + 0.1, len + 0.1]];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const s0 = cuts[k][1];
      const s1 = cuts[k + 1][0];
      for (let s = s0; s < s1 - 0.01; s += 3) {
        const e = Math.min(s1, s + 3);
        const at = (t, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o];
        const lo = Math.min(groundAt(...M(F, ...at(s, 0.4))), groundAt(...M(F, ...at(e, 0.4)))) - F.z - 0.4;
        const p = (t, z, o) => P(F, ...at(t, o), z);
        const h = top - lo;
        quadT(
          m,
          p(s, lo, 0.18),
          p(e, lo, 0.18),
          p(e, top, 0.1),
          p(s, top, 0.1),
          'plinth',
          tint,
          [0.65, 0.65, 0.9, 0.9],
          [0, 0, (e - s) / 6, Math.min(1, h)],
        );
        quadT(m, p(s, top, 0.1), p(e, top, 0.1), p(e, top, -0.02), p(s, top, -0.02), 'plinth', tint, 1, [0, 0.8, (e - s) / 6, 1]);
      }
    }
  }
}

/**
 * Dark timber posts at the outer corners and a beam round the house at a
 * height, as WoW frames its plastered houses.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<!Array<number>>} ol Outline u, v, anticlockwise.
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<number>} beams Heights of beams round the house.
 */
function timbers(m, F, ol, z0, z1, beams) {
  const n = ol.length;
  for (let i = 0; i < n; i++) {
    const a = ol[(i + n - 1) % n];
    const c = ol[i];
    const b = ol[(i + 1) % n];
    const turn = (c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0]);
    const len = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const d = [(b[0] - c[0]) / len, (b[1] - c[1]) / len];
    const o = [d[1], -d[0]];
    for (const z of beams) {
      beam(
        m,
        P(F, c[0] + o[0] * 0.1 - d[0] * 0.1, c[1] + o[1] * 0.1 - d[1] * 0.1, z),
        P(F, b[0] + o[0] * 0.1 + d[0] * 0.1, b[1] + o[1] * 0.1 + d[1] * 0.1, z),
        0.26,
        'woodDark',
        1,
        D(F, -o[0], -o[1]),
      );
    }
    if (turn <= 0) {
      continue;
    }
    // an outer corner: a post standing out of both walls
    const ip = [c[0] - a[0], c[1] - a[1]];
    const il = Math.hypot(...ip);
    const out = [o[0] + ip[0] / il, o[1] + ip[1] / il];
    rod(
      m,
      P(F, c[0] + out[0] * 0.08, c[1] + out[1] * 0.08, z0),
      P(F, c[0] + out[0] * 0.08, c[1] + out[1] * 0.08, z1),
      0.4,
      0.4,
      4,
      'woodDark',
      WHITE,
      1,
      squareTo(F),
    );
  }
}

// ---------------------------------------------------------- Flo's house

// Flo's house, Johann-Philipp-Ring 9 (from Grand Theft Wachenroth's
// roofs.js, measured on the survey and the aerial photo): a main block and a
// lower wing to the east, each with a cross gable to the street and one to
// the garden, the garden one of the main block on a bay; solar panels on the
// street side. u runs east along the front from the south-west corner, v
// north to the garden.
const HQ = {
  eaves: 5.1,
  outline: [
    [0, 0],
    [10.92, 0],
    [10.92, 1.94],
    [19.35, 1.94],
    [19.35, 9.95],
    [8, 9.95],
    [8, 11.35],
    [2.9, 11.35],
    [2.9, 9.93],
    [0, 9.93],
  ],
  slopes: [
    [
      [0, 0, 5.1, 2.15, 0, 5.1, 5.45, 4.35, 10, 8.75, 0, 5.1, 10.92, 0, 5.1, 10.92, 4.97, 10.7, 0, 4.97, 10.7],
      [0.3, 2.2, 3.3, 4.4],
      [0.3, 0.5, 2.3, 2.2],
      [7, 3.3, 10.6, 4.5],
      [9, 0.4, 10.6, 3.3],
    ],
    [
      [
        0, 4.97, 10.7, 10.92, 4.97, 10.7, 10.92, 9.93, 5.1, 8, 9.93, 5.1, 8, 7.89, 7.4, 5.45, 5.32, 10.3, 2.9, 7.89, 7.4, 2.9, 9.93, 5.1, 0,
        9.93, 5.1,
      ],
    ],
    [
      [10.92, 1.94, 5.1, 13.25, 1.94, 5.1, 15.4, 4.75, 8.25, 17.55, 1.94, 5.1, 19.35, 1.94, 5.1, 19.35, 5.95, 9.6, 10.92, 5.95, 9.6],
      [16.7, 3.9, 19, 5.4],
      [17.9, 2.3, 19, 3.9],
    ],
    [
      [
        10.92, 5.95, 9.6, 19.35, 5.95, 9.6, 19.35, 9.95, 5.1, 17.2, 9.95, 5.1, 17.2, 8.26, 7, 15.3, 6.31, 9.2, 13.4, 8.26, 7, 13.4, 9.95,
        5.1, 10.92, 9.95, 5.1,
      ],
    ],
    [[5.45, 4.35, 10, 5.45, 0, 10, 2.15, 0, 5.1]],
    [
      [5.45, 4.35, 10, 8.75, 0, 5.1, 5.45, 0, 10],
      [6.2, 0.5, 8, 2.4],
    ],
    [[5.45, 5.32, 10.3, 2.9, 7.89, 7.4, 2.9, 11.35, 7.4, 5.45, 11.35, 10.3]],
    [[5.45, 5.32, 10.3, 5.45, 11.35, 10.3, 8, 11.35, 7.4, 8, 7.89, 7.4]],
    [[15.4, 4.75, 8.25, 15.4, 1.94, 8.25, 13.25, 1.94, 5.1]],
    [[15.4, 4.75, 8.25, 17.55, 1.94, 5.1, 15.4, 1.94, 8.25]],
    [[15.3, 6.31, 9.2, 13.4, 8.26, 7, 13.4, 9.95, 7, 15.3, 9.95, 9.2]],
    [[15.3, 6.31, 9.2, 15.3, 9.95, 9.2, 17.2, 9.95, 7, 17.2, 8.26, 7]],
  ],
  gables: [
    [-1, 0, [0, 9.93, 5.1, 0, 0, 5.1, 0, 4.97, 10.7]],
    [1, 0, [10.92, 0, 5.1, 10.92, 9.93, 5.1, 10.92, 4.97, 10.7]],
    [1, 0, [19.35, 1.94, 5.1, 19.35, 9.95, 5.1, 19.35, 5.95, 9.6]],
    [0, -1, [2.15, 0, 5.1, 8.75, 0, 5.1, 5.45, 0, 10]],
    [0, -1, [13.25, 1.94, 5.1, 17.55, 1.94, 5.1, 15.4, 1.94, 8.25]],
    [0, 1, [8, 11.35, 5.1, 2.9, 11.35, 5.1, 2.9, 11.35, 7.4, 5.45, 11.35, 10.3, 8, 11.35, 7.4]],
    [-1, 0, [2.9, 7.89, 7.4, 2.9, 9.93, 5.1, 2.9, 11.35, 5.1, 2.9, 11.35, 7.4]],
    [1, 0, [8, 7.89, 7.4, 8, 11.35, 7.4, 8, 11.35, 5.1, 8, 9.93, 5.1]],
    [0, 1, [17.2, 9.95, 5.1, 13.4, 9.95, 5.1, 13.4, 9.95, 7, 15.3, 9.95, 9.2, 17.2, 9.95, 7]],
    [-1, 0, [13.4, 8.26, 7, 13.4, 9.95, 5.1, 13.4, 9.95, 7]],
    [1, 0, [17.2, 8.26, 7, 17.2, 9.95, 7, 17.2, 9.95, 5.1]],
  ],
  ridges: [
    [0, 4.97, 10.7, 10.92, 4.97, 10.7],
    [10.92, 5.95, 9.6, 19.35, 5.95, 9.6],
    [5.45, 0, 10, 5.45, 4.35, 10],
    [15.4, 1.94, 8.25, 15.4, 4.75, 8.25],
    [5.45, 5.32, 10.3, 5.45, 11.35, 10.3],
    [15.3, 6.31, 9.2, 15.3, 9.95, 9.2],
  ],
};
// Floors: the ground floor a little above the street, the beam between the
// floors, the eaves.
const HQ_G0 = 0.25;
const HQ_G1 = 2.65;

/**
 * Builds Flo's house: white walls with big dark-framed windows, the door
 * under the cross gable, the garage in the wing, a slate roof with solar
 * panels, the paved drive with a cart and Flo's sign.
 * @param {!Object} b
 * @param {!Object} K
 */
function floHouse(b, K) {
  const door = [5.45, 0];
  const F = frameOf('hq', groundAt(...M(frameOf('hq', 0), door[0], -1.2)));
  const tint = WALL_NEW;
  const sh = wallShade(F.z + HQ_G0, F.z + HQ.eaves);
  const w = 1.8;
  const ol = HQ.outline;
  // [edge, ground floor bays, upper floor bays], s along the edge
  const plan = [
    [
      0,
      [
        [1.0, 2.8, 'modWin'],
        [4.65, 6.25, null],
        [8.0, 9.8, 'modWin'],
      ],
      bays([1.9, 5.45, 8.9], w, 'modWin'),
    ],
    [1, [], []],
    [2, [...bays([1.2], w, 'modWin'), [2.98, 5.98, 'garage']], bays([1.2, 4.48, 7.2], w, 'modWin')],
    [3, bays([2.0, 6.0], w, 'modWin'), bays([2.0, 6.0], w, 'modWin')],
    [
      4,
      [
        [1.15, 2.95, 'modWin'],
        [3.15, 4.95, 'modTall'],
        [7.15, 8.95, 'modWin'],
      ],
      bays([2.05, 4.05, 8.05], w, 'modWin'),
    ],
    [5, [], []],
    [6, bays([1.3, 3.8], w, 'modTall'), bays([2.55], w, 'modWin')],
    [7, [], []],
    [8, bays([1.45], w, 'modWin'), bays([1.45], w, 'modWin')],
    [9, bays([2.5, 7.4], w, 'modWin'), bays([2.5, 7.4], w, 'modWin')],
  ];
  for (const [i, low, up] of plan) {
    const a = ol[i];
    const c = ol[(i + 1) % ol.length];
    storey(K.low, F, a, c, HQ_G0, HQ_G1, low, tint, sh);
    storey(K.up, F, a, c, HQ_G1, HQ.eaves, up, tint, sh);
    frames(K.tLow, F, a, c, HQ_G0, HQ_G1, low);
    frames(K.tUp, F, a, c, HQ_G1, HQ.eaves, up);
  }
  // the bay's walls run up to its own eaves
  plinthRound(K.tLow, F, ol, HQ_G0 + 0.05, [[0, 4.65, 6.25]]);
  timbers(K.tUp, F, ol, -0.3, HQ.eaves, [HQ_G1]);
  roofByFaces(K, F, HQ, SLATE_HQ, tint);
  // windows high in the cross gables
  for (const [u, v, du, dv, z] of [
    [5.45, 0, 1, 0, 5.4],
    [15.4, 1.94, 1, 0, 5.3],
    [5.45, 11.35, -1, 0, 5.6],
    [15.3, 9.95, -1, 0, 5.3],
  ]) {
    const n = [dv, -du];
    const a = [u - du * 0.75 + n[0] * 0.03, v - dv * 0.75 + n[1] * 0.03];
    const c = [u + du * 0.75 + n[0] * 0.03, v + dv * 0.75 + n[1] * 0.03];
    quadH(K.up, P(F, ...a, z), P(F, ...c, z), P(F, ...c, z + 2.0), P(F, ...a, z + 2.0), 'modWin', tint, 0.95, [0.1, 0.15, 0.9, 1]);
  }
  hqDoor(K, F, tint, sh);
  // Flo's map of the village on the wall inside, opposite the door
  const zm = HQ_G0 + 0.55;
  quadH(
    K.low,
    P(F, 4.5, 11.35 - 0.3, zm),
    P(F, 3.1, 11.35 - 0.3, zm),
    P(F, 3.1, 11.35 - 0.3, zm + 0.93),
    P(F, 4.5, 11.35 - 0.3, zm + 0.93),
    'villageMap',
  );
  hqYard(K, F);
  // walk in by the door
  const q = ring(F, ol);
  b.door = doorOn(q, M(F, ...door), 1.6);
  b.q = q;
  b.F = {base: F.z + HQ_G0, n: 2, sh: HQ_G1 - HQ_G0};
  b.walls = wallSegments(q, b.door);
  b.top = F.z + 12.5;
  b.eaveZ = F.z + HQ.eaves;
  keepFree(M(F, ...door), D2(F, 0, -1));
}

/**
 * The front door of Flo's house: an open doorway framed in dark timber, the
 * door swung in, a slate canopy on brackets, torches and a red banner.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} sh
 */
function hqDoor(K, F, tint, sh) {
  const c = 5.45;
  const top = HQ_G0 + 2.35;
  // the wall over the doorway
  face(
    K.low,
    [P(F, c - 0.8, 0, top), P(F, c + 0.8, 0, top), P(F, c + 0.8, 0, HQ_G1), P(F, c - 0.8, 0, HQ_G1)],
    D(F, 0, -1),
    'plaster',
    2,
    2,
    tint,
    sh,
  );
  // posts and lintel
  for (const s of [-0.85, 0.85]) {
    rod(K.tLow, P(F, c + s, -0.08, -0.3), P(F, c + s, -0.08, top + 0.1), 0.26, 0.26, 4, 'postIron', WHITE, 1, squareTo(F));
  }
  beam(K.tLow, P(F, c - 1.25, -0.12, top + 0.15), P(F, c + 1.25, -0.12, top + 0.15), 0.32, 'woodDark');
  // the leaf, swung in
  const hinge = P(F, c - 0.8, 0.25, 0);
  const tip = P(F, c - 0.62, 1.15, 0);
  quadH(
    K.low,
    [hinge[0], F.z + HQ_G0 - 0.25, hinge[2]],
    [tip[0], F.z + HQ_G0 - 0.25, tip[2]],
    [tip[0], F.z + top, tip[2]],
    [hinge[0], F.z + top, hinge[2]],
    'modDoor',
    WHITE,
    0.8,
    [0.2, 0.02, 0.6, 0.76],
  );
  // a canopy of slates on two iron brackets
  const z = top + 0.55;
  const front = [P(F, c - 1.3, -1.2, z - 0.35), P(F, c + 1.3, -1.2, z - 0.35)];
  const back = [P(F, c + 1.3, 0, z + 0.1), P(F, c - 1.3, 0, z + 0.1)];
  face(K.low, [...front, ...back], [0, 1, -0.3], 'roofSlate', 1.2, 1.2, SLATE_HQ, 0.9);
  quadH(
    K.low,
    [front[0][0], front[0][1] - 0.15, front[0][2]],
    [front[1][0], front[1][1] - 0.15, front[1][2]],
    front[1],
    front[0],
    'beam',
    WHITE,
    0.7,
  );
  for (const s of [-1.1, 1.1]) {
    beam(K.tLow, P(F, c + s, -0.05, top - 0.4), P(F, c + s, -1.1, z - 0.4), 0.08, 'iron');
  }
  // two steps up, and the path to the drive
  boxH(K.low, P(F, c, -0.5, -0.2), D(F, 1.1, 0), [0, 0.38, 0], D(F, 0, 0.5), 'slabs', WHITE, 1.2);
  for (const sgn of [-1, 1]) {
    const p = P(F, c + sgn * 1.25, -0.06, 2.2);
    const t = P(F, c + sgn * 1.25, -0.42, 2.35);
    beam(K.tDet, p, t, 0.06, 'iron');
    rod(K.tDet, [t[0], t[1] - 0.3, t[2]], [t[0], t[1] + 0.2, t[2]], 0.08, 0.16, 5, 'woodDark');
    flame(K.tDet, [t[0], t[1] + 0.2, t[2]], 0.18);
  }
}

/**
 * The yard of Flo's house: the paved drive in front of the wing and the path
 * to the door, a cart where the car stands on the aerial photo, Flo's sign by
 * the street and a war banner.
 * @param {!Object} K
 * @param {!Object} F
 */
function hqYard(K, F) {
  paving(K.ground, [M(F, 11.2, 1.9), M(F, 19.6, 1.9), M(F, 19.9, -13), M(F, 11.0, -13)], 'pavers');
  paving(K.ground, [M(F, 4.3, -0.05), M(F, 11.2, -0.05), M(F, 11.2, -1.6), M(F, 4.3, -1.6)], 'slabs');
  cart(K.tLow, F, 15.3, -3.2);
  // Flo's sign on two posts by the street
  const g = groundAt(...M(F, 9.3, -11.5)) - F.z;
  for (const u of [8.1, 10.5]) {
    pole(K.tLow, P(F, u, -11.5, g - 0.3), P(F, u, -11.5, g + 2.3), 0.14, 'logDark');
  }
  const z = g + 1.4;
  quadH(K.low, P(F, 7.9, -11.58, z), P(F, 10.7, -11.58, z), P(F, 10.7, -11.58, z + 0.7), P(F, 7.9, -11.58, z + 0.7), 'hqSign');
  quadH(K.low, P(F, 10.7, -11.42, z), P(F, 7.9, -11.42, z), P(F, 7.9, -11.42, z + 0.7), P(F, 10.7, -11.42, z + 0.7), 'beam');
  warBanner(K.tLow, F, 3.0, -2.9, -1);
  fireBowl(K, F, 7.0, -1.9);
}

/**
 * A two-wheeled wooden cart with crates, standing in the drive.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
function cart(m, F, u, v) {
  const g = groundAt(...M(F, u, v)) - F.z;
  // the bed along v, towards the street
  box(m, P(F, u, v, g + 0.95), D(F, 0.85, 0), [0, 0.12, 0], D(F, 0, 1.4), 'floor', WHITE, 'floor');
  for (const s of [-1, 1]) {
    box(m, P(F, u + s * 0.82, v, g + 1.3), D(F, 0.05, 0), [0, 0.25, 0], D(F, 0, 1.4), 'wood');
    // the wheel: a flat drum on its side, as spokes and a rim
    const c = P(F, u + s * 1.0, v + 0.3, g + 0.6);
    const k = 10;
    for (let i = 0; i < k; i++) {
      const a0 = (i / k) * Math.PI * 2;
      const a1 = ((i + 1) / k) * Math.PI * 2;
      const at = a => [c[0] + F.vx * Math.cos(a) * 0.6, c[1] + Math.sin(a) * 0.6, c[2] + F.vy * Math.cos(a) * 0.6];
      beam(m, at(a0), at(a1), 0.12, 'woodDark');
      if (i % 2 === 0) {
        beam(m, c, at(a0), 0.06, 'wood');
      }
    }
  }
  // shafts to the front, resting on the ground
  for (const s of [-0.5, 0.5]) {
    pole(m, P(F, u + s, v - 1.3, g + 0.9), P(F, u + s * 0.7, v - 3.1, g + 0.1), 0.1, 'wood');
  }
  box(m, P(F, u - 0.3, v + 0.5, g + 1.45), D(F, 0.35, 0), [0, 0.35, 0], D(F, 0, 0.35), 'crate');
  box(m, P(F, u + 0.35, v - 0.3, g + 1.35), D(F, 0.3, 0.05), [0, 0.28, 0], D(F, -0.05, 0.3), 'crate');
}

// ---------------------------------------------------------------- no14

// The house no14 (from Grand Theft Wachenroth's roofs.js): a plain gable
// roof along u, the garage on its west side, the garden round it down to
// the pavement of the bend. u runs along the long side, v to the street at
// the back, where the front door is.
const N14 = {
  eaves: 5.7,
  outline: [
    [0, 0],
    [10.2, 0],
    [10.2, 8.55],
    [0, 8.55],
  ],
  slopes: [[[0, 0, 5.7, 10.2, 0, 5.7, 10.2, 4.27, 8.7, 0, 4.27, 8.7]], [[0, 8.55, 5.7, 0, 4.27, 8.7, 10.2, 4.27, 8.7, 10.2, 8.55, 5.7]]],
  gables: [
    [1, 0, [10.2, 0, 5.7, 10.2, 8.55, 5.7, 10.2, 4.27, 8.7]],
    [-1, 0, [0, 8.55, 5.7, 0, 0, 5.7, 0, 4.27, 8.7]],
  ],
  ridges: [[0, 4.27, 8.7, 10.2, 4.27, 8.7]],
  // the garden: trees [u, v, height], fences and hedges as lines, the plot
  trees: [
    [16.4, 3.6, 6],
    [11.8, -8.5, 6],
    [-4.6, -19.5, 6.5],
  ],
  fences: [
    [5.5, 11.4, 6.2, 11.4, 21.5, 8.2, 19.1, 3.2, -8, -24.5],
    [0.4, 11.4, 4.1, 11.4],
  ],
  hedges: [[-8.1, -24.2, -8.1, -2.7]],
  plot: [
    [-9.5, -26.5],
    [-9.5, 13],
    [7, 13],
    [23, 9.5],
    [20.5, 2.5],
    [-6.5, -26.5],
  ],
};
// The garage, and a lobby between it and the house.
const N14_GARAGE = [
  [-8.5, -2.4],
  [0, -2.4],
  [0, 4.6],
  [-8.5, 4.6],
];
const N14_LOBBY = [
  [-2.6, 4.6],
  [0, 4.6],
  [0, 7.0],
  [-2.6, 7.0],
];

/**
 * Builds the house no14 with its garage, terrace, sun sail and the path to
 * the front door.
 * @param {!Object} K
 */
function no14(K) {
  const door = [4.8, 8.55];
  const F = frameOf('no14', groundAt(...M(frameOf('no14', 0), door[0], door[1] + 1.2)));
  // the floor sits just above the highest ground under the house
  const hi = Math.max(...N14.outline.map(p => groundAt(...M(F, ...p)))) - F.z;
  const G0 = Math.max(0.25, hi + 0.12);
  const G1 = G0 + 2.6;
  const tint = WALL_NEW;
  const sh = wallShade(F.z + G0, F.z + N14.eaves);
  const w = 1.8;
  const ol = N14.outline;
  const plan = [
    [[[1.3, 3.1, 'modTall'], [4.0, 5.8, 'modTall'], ...bays([8.3], w, 'modWin')], bays([2.2, 4.9, 8.3], w, 'modWin')],
    [bays([2.2, 6.3], w, 'modWin'), bays([2.2, 6.3], w, 'modWin')],
    [[...bays([2.0], w, 'modWin'), [4.4, 6.4, 'modDoor'], ...bays([8.2], 1.4, 'modWin')], bays([2.0, 5.4, 8.2], w, 'modWin')],
    [[], bays([4.27], w, 'modWin')],
  ];
  plan.forEach(([low, up], i) => {
    storey(K.low, F, ol[i], ol[(i + 1) % 4], G0, G1, low, tint, sh);
    storey(K.up, F, ol[i], ol[(i + 1) % 4], G1, N14.eaves, up, tint, sh);
    frames(K.tLow, F, ol[i], ol[(i + 1) % 4], G0, G1, low);
    frames(K.tUp, F, ol[i], ol[(i + 1) % 4], G1, N14.eaves, up);
  });
  plinthRound(K.tLow, F, ol, G0 + 0.05);
  timbers(K.tUp, F, ol, -0.3, N14.eaves, [G1]);
  roofByFaces(K, F, N14, SLATE_14, tint);
  // a window high in the east gable
  quadH(
    K.up,
    P(F, 10.23, 3.45, 6.0),
    P(F, 10.23, 5.1, 6.0),
    P(F, 10.23, 5.1, 7.9),
    P(F, 10.23, 3.45, 7.9),
    'modWin',
    tint,
    0.95,
    [0.1, 0.15, 0.9, 1],
  );
  // steps and a canopy at the front door, torches either side
  const steps = Math.max(1, Math.round(G0 / 0.18));
  for (let k = 0; k < steps; k++) {
    const z = G0 - k * 0.18;
    const o = 0.35 + k * 0.35;
    boxH(K.low, P(F, door[0], door[1] + o / 2, (z - 0.6) / 2), D(F, 1.0, 0), [0, (z + 0.6) / 2, 0], D(F, 0, o / 2), 'slabs', WHITE, 1.2);
  }
  const zc = G0 + 2.55;
  const front = [P(F, door[0] + 1.2, door[1] + 1.1, zc - 0.3), P(F, door[0] - 1.2, door[1] + 1.1, zc - 0.3)];
  const back = [P(F, door[0] - 1.2, door[1], zc + 0.1), P(F, door[0] + 1.2, door[1], zc + 0.1)];
  face(K.low, [...front, ...back], [0, 1, 0.3], 'roofSlate', 1.2, 1.2, SLATE_14, 0.9);
  for (const s of [-1, 1]) {
    beam(K.tLow, P(F, door[0] + s, door[1] + 0.05, zc - 0.6), P(F, door[0] + s, door[1] + 1.0, zc - 0.35), 0.08, 'iron');
    const p = P(F, door[0] + s * 1.35, door[1] + 0.06, G0 + 2.0);
    const t = P(F, door[0] + s * 1.35, door[1] + 0.42, G0 + 2.15);
    beam(K.tDet, p, t, 0.06, 'iron');
    rod(K.tDet, [t[0], t[1] - 0.3, t[2]], [t[0], t[1] + 0.2, t[2]], 0.08, 0.16, 5, 'woodDark');
    flame(K.tDet, [t[0], t[1] + 0.2, t[2]], 0.18);
  }
  keepFree(M(F, ...door), D2(F, 0, 1));
  garage(K, F);
  // the garden: terrace, sun sail of hide, the path and the drive
  paving(K.ground, [M(F, 1, -0.05), M(F, 10.4, -0.05), M(F, 10.4, -3.6), M(F, 1, -3.6)], 'slabs');
  paving(K.ground, [M(F, 4.0, 8.6), M(F, 5.6, 8.6), M(F, 5.6, 14.5), M(F, 4.0, 14.5)], 'slabs');
  paving(K.ground, [M(F, -8.7, 4.6), M(F, -2.6, 4.6), M(F, -2.6, 7.0), M(F, 0, 7.0), M(F, 0.4, 14.5), M(F, -9.0, 14.5)], 'pavers');
  sunSail(K, F, [
    [-5.4, -2.9],
    [1.4, -3.3],
    [-1.6, -8.2],
  ]);
  // on the terrace a table with benches and a fire bowl to grill on
  terraceTable(K.tLow, F, 6.6, -1.9);
  fireBowl(K, F, 9.4, -2.6);
  // a round shield with crossed spears on the east gable
  shield(K.tUp, F, 10.25, 4.27, 8.6 - 0.5, 1, 0);
}

/**
 * A table with two benches, mugs and a roast on it.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
function terraceTable(m, F, u, v) {
  const g = groundAt(...M(F, u, v)) - F.z;
  box(m, P(F, u, v, g + 0.8), D(F, 1.0, 0), [0, 0.05, 0], D(F, 0, 0.45), 'floor', WHITE, 'floor');
  for (const s of [-0.8, 0.8]) {
    for (const o of [-0.3, 0.3]) {
      beam(m, P(F, u + s, v + o, g - 0.2), P(F, u + s, v + o, g + 0.78), 0.1, 'wood');
    }
  }
  for (const o of [-0.85, 0.85]) {
    box(m, P(F, u, v + o, g + 0.45), D(F, 0.95, 0), [0, 0.04, 0], D(F, 0, 0.17), 'floor', WHITE, 'floor');
    for (const s of [-0.75, 0.75]) {
      beam(m, P(F, u + s, v + o, g - 0.2), P(F, u + s, v + o, g + 0.43), 0.08, 'wood');
    }
  }
  for (let k = 0; k < 3; k++) {
    drum(m, P(F, u - 0.6 + k * 0.55, v + (k % 2 ? 0.2 : -0.2), g + 0.85), 0.07, 0.08, 0.18, 6, 'woodLight', WHITE, 'dark');
  }
  box(m, P(F, u + 0.1, v, g + 0.93), D(F, 0.22, 0.04), [0, 0.08, 0], D(F, -0.03, 0.13), 'white', lin('#a85a30'));
}

/**
 * A round shield with two crossed spears behind it, on a wall.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @param {number} nu
 * @param {number} nv Which way the wall looks.
 */
function shield(m, F, u, v, z, nu, nv) {
  const au = -nv;
  const av = nu;
  const at = (s, h, o) => P(F, u + au * s + nu * o, v + av * s + nv * o, z + h);
  for (const s of [-1, 1]) {
    pole(m, at(s * 0.9, -0.9, 0.04), at(-s * 0.9, 0.9, 0.04), 0.07, 'woodDark');
    spike(
      m,
      at(-s * 0.9, 0.9, 0.04),
      [...D(F, -s * au * 0.6, -s * av * 0.6)].map((x, i) => (i === 1 ? 0.8 : x)),
      0.35,
      0.09,
    );
  }
  const ring = [];
  const uvs = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    ring.push(at(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.1));
    uvs.push([0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49]);
  }
  poly(
    m,
    ring,
    uvs.map(([s, t]) => uvIn('shield0', s, t)),
    lin('#c02818'),
    1,
  );
}

/**
 * The garage west of no14: white walls, a plank gate to the drive, a low
 * gable roof, and the lobby between it and the house.
 * @param {!Object} K
 * @param {!Object} F
 */
function garage(K, F) {
  const G0 = groundAt(...M(F, -5.3, 5.8)) - F.z + 0.1;
  const eave = G0 + 2.8;
  const tint = WALL_NEW;
  const sh = wallShade(F.z + G0, F.z + eave);
  const ol = N14_GARAGE;
  const plan = [bays([4.2], 1.8, 'modWin'), [], [[1.6, 4.9, 'garage']], bays([3.5], 1.4, 'modWin')];
  plan.forEach((list, i) => storey(K.low, F, ol[i], ol[(i + 1) % 4], G0, eave, list, tint, sh));
  plinthRound(K.tLow, F, ol, G0 + 0.05);
  roofByFaces(
    K,
    F,
    {
      eaves: eave,
      outline: ol,
      slopes: [
        [[-8.5, -2.4, eave, 0, -2.4, eave, 0, 1.1, eave + 1.3, -8.5, 1.1, eave + 1.3]],
        [[-8.5, 4.6, eave, -8.5, 1.1, eave + 1.3, 0, 1.1, eave + 1.3, 0, 4.6, eave]],
      ],
      gables: [[-1, 0, [-8.5, 4.6, eave, -8.5, -2.4, eave, -8.5, 1.1, eave + 1.3]]],
      ridges: [[-8.5, 1.1, eave + 1.3, 0, 1.1, eave + 1.3]],
    },
    SLATE_14,
    tint,
  );
  // the lobby: walls and a flat roof with a dark rim
  const lob = N14_LOBBY;
  for (let i = 0; i < 3; i++) {
    storey(K.low, F, lob[i], lob[(i + 1) % 4], G0, eave - 0.2, i === 1 ? bays([1.3], 1.2, 'modWin') : [], tint, sh);
  }
  boxH(K.low, P(F, -1.3, 5.8, eave - 0.05), D(F, 1.45, 0), [0, 0.15, 0], D(F, 0, 1.35), 'beam', WHITE, 1);
  timbers(K.tUp, F, ol, G0 - 0.4, eave, []);
}

/**
 * A sun sail of stretched hide on three spears.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<!Array<number>>} corners u, v
 */
function sunSail(K, F, corners) {
  const tops = corners.map(([u, v], k) => {
    const g = groundAt(...M(F, u, v)) - F.z;
    const top = P(F, u, v, g + 2.6 + k * 0.35);
    pole(K.tLow, P(F, u, v, g - 0.3), [top[0], top[1] + 0.3, top[2]], 0.12, 'woodDark');
    spike(K.tDet, [top[0], top[1] + 0.3, top[2]], UP, 0.45, 0.12);
    return top;
  });
  // the hide, sagging a little in the middle
  const mid = [0, 1, 2].map(i => (tops[0][i] + tops[1][i] + tops[2][i]) / 3);
  mid[1] -= 0.35;
  for (let k = 0; k < 3; k++) {
    quadT(K.tLow, tops[k], tops[(k + 1) % 3], mid, mid, 'hide0', lin('#f0e4cc'));
  }
}

// ------------------------------------------------------------- the map

/**
 * Whether a line passes through an outline: a point along it every half
 * metre lies inside.
 * @param {!Array<number>} line Flat x, y.
 * @param {!Array<number>} p Outline, flat x, y.
 * @return {boolean}
 */
function crosses(line, p) {
  for (let i = 0; i + 3 < line.length; i += 2) {
    const len = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    for (let d = 0; d <= len; d += 0.5) {
      const t = len ? d / len : 0;
      if (pip(line[i] + (line[i + 2] - line[i]) * t, line[i + 1] + (line[i + 3] - line[i + 1]) * t, p)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Drops the fences and hedges of the map that run through the outlines,
 * and the trees standing in them.
 * @param {!Array<!Array<number>>} outlines Flat x, y each.
 */
function clearMap(outlines) {
  for (const key of ['fences', 'hedges']) {
    MAP[key] = MAP[key].filter(line => !outlines.some(p => crosses(line, p)));
  }
  const t = MAP.trees;
  const keep = [];
  for (let i = 0; i < t.length; i += 3) {
    if (!outlines.some(p => pip(t[i], t[i + 1], p))) {
      keep.push(t[i], t[i + 1], t[i + 2]);
    }
  }
  MAP.trees = keep;
}

// ------------------------------------------------------------- claim/build

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  const flat = (F, uv) => uv.flatMap(([u, v]) => M(F, u, v));
  const clear = [];
  for (const name of CLAIMS) {
    const b = POIat(name);
    if (b) {
      b.claimed = true;
      clear.push(grownBox(b.p, 1));
    }
  }
  const th = frameOf('townhall', 0);
  clear.push(
    flat(th, [
      [-4, -5.5],
      [TH.L + 3, -5.5],
      [TH.L + 3, 0],
      [-4, 0],
    ]),
  );
  const hq = frameOf('hq', 0);
  clear.push(
    flat(hq, [
      [11, 2],
      [19.9, 2],
      [19.9, -13],
      [4, -13],
      [4, 0],
    ]),
  );
  // no14's garage, and its garden replaced by the one measured
  const n14 = frameOf('no14', 0);
  const gb = MAP.buildings.find(b => pip(...M(n14, -4, 1), b.p));
  if (gb) {
    gb.claimed = true;
    GARAGE = gb;
  }
  clear.push(flat(n14, N14.plot));
  clearMap(clear);
  MAP.fences.push(
    ...N14.fences.map(line =>
      flat(
        n14,
        line.reduce((out, v, i) => (i % 2 ? out : [...out, [v, line[i + 1]]]), []),
      ),
    ),
  );
  MAP.hedges.push(
    ...N14.hedges.map(line =>
      flat(n14, [
        [line[0], line[1]],
        [line[2], line[3]],
      ]),
    ),
  );
  for (const [u, v, h] of N14.trees) {
    MAP.trees.push(...M(n14, u, v), h);
  }
}

/**
 * The box round an outline grown by d metres, as an outline.
 * @param {!Array<number>} p Flat x, y.
 * @param {number} d
 * @return {!Array<number>}
 */
function grownBox(p, d) {
  const xs = p.filter((_, i) => i % 2 === 0);
  const ys = p.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs) - d, Math.max(...xs) + d, Math.min(...ys) - d, Math.max(...ys) + d];
  return [x0, y0, x1, y0, x1, y1, x0, y1];
}

/**
 * Turns lists into a mesh, or an empty group.
 * @param {!Array<!Object>} lists
 * @param {!THREE.Material} mat
 * @param {boolean=} shadows
 * @return {!THREE.Object3D}
 */
const meshOr = (lists, mat, shadows = true) => meshOf(lists, mat, shadows) || new THREE.Group();

/**
 * The material of the houses, so the trim matches them.
 * @return {!THREE.Material}
 */
function houseMaterial() {
  const chunk = CHUNKS.find(c => c.far.isMesh);
  return chunk ? chunk.far.material : OPEN.find(o => o.inner.isMesh).inner.material;
}

/**
 * Builds the claimed buildings, inside and out, and files them for
 * collisions with fileHouse(). Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  buildHomes(scene);
  // keep the ground in front of the doors free of trees and props
  for (const [x, y, r] of DOORS) {
    fileDoor(x, y, r);
  }
}

/**
 * Builds the landmarks and collects their doors in DOORS.
 * @param {!THREE.Scene} scene
 */
function buildHomes(scene) {
  const atlas = paintHomes();
  TILES = atlas.tile;
  const mine = tintedMaterial(atlas.map);
  const flat = tintedMaterial(atlas.map);
  flat.polygonOffset = true;
  flat.polygonOffsetFactor = -2;
  flat.polygonOffsetUnits = -2;
  const theirs = houseMaterial();
  const group = new THREE.Group();
  const r = rng(41);
  for (const name of CLAIMS) {
    const b = POIat(name);
    if (!b || !b.claimed) {
      continue;
    }
    const K = kit();
    const H = {name, b, hit: false, walk: false, near: false};
    switch (name) {
      case 'townhall':
        rathaus(b, K);
        H.walk = true;
        break;
      case 'hq':
        floHouse(b, K);
        H.walk = true;
        break;
      case 'no14':
        no14(K);
        if (GARAGE) {
          H.also = GARAGE;
        }
        break;
      default:
        continue;
    }
    if (!b.top) {
      b.top = groundAt(b.p[0], b.p[1]) + 12;
    }
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    if (H.walk) {
      b.enter = name;
      b.open = true;
      const inner = list();
      // furnish() frames the doorway outside in dark timber; set back into
      // the reveal, the frame stays inside and the portal shows
      const door = b.door;
      b.door = {...door, A: [door.A[0] - door.nrm[0] * 0.32, door.A[1] - door.nrm[1] * 0.32]};
      furnish({w: inner, t: inner, g: inner}, b, r);
      b.door = door;
      H.inside = meshOr([inner], theirs);
      H.inside.visible = false;
      group.add(H.inside);
    }
    fileHouse(b);
    H.box = [b.x0 - 6, b.y0 - 6, b.x1 + 6, b.y1 + 6];
    if (H.also) {
      const g = H.also;
      const xs = g.p.filter((_, i) => i % 2 === 0);
      const ys = g.p.filter((_, i) => i % 2 === 1);
      [g.x0, g.x1, g.y0, g.y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      g.top = b.top;
      fileHouse(g);
    }
    // few draw calls: what never hides apart goes into one mesh
    const lift = H.walk ? [] : [K.up];
    const tLift = H.walk ? [] : [K.tUp];
    H.low = meshOr([K.low, K.det, ...lift], mine);
    H.up = meshOr(H.walk ? [K.up] : [], mine);
    H.tLow = meshOr([K.tLow, K.tDet, ...tLift], theirs);
    H.tUp = meshOr(H.walk ? [K.tUp] : [], theirs);
    H.ground = meshOr([K.ground], flat, false);
    for (const k of ['low', 'up', 'tLow', 'tUp', 'ground', 'inside']) {
      if (H[k]) {
        H[k].name = `${name}.${k}`;
        group.add(H[k]);
      }
    }
    HOMES.push(H);
  }
  scene.add(group);
  const tris = {};
  group.traverse(o => o.isMesh && (tris[o.name] = o.geometry.attributes.position.count / 3));
  console.log(`landmark homes: triangles ${JSON.stringify(tris)}`);
}

/**
 * Shows each landmark's parts by distance, and lifts the upper floors off a
 * walk-in house while the hero or the camera is inside. Called every frame.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  for (const H of HOMES) {
    const [x0, y0, x1, y1] = H.box;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    H.near = d < NEAR + (H.near ? HYST : 0);
    const b = H.b;
    H.hit =
      H.walk &&
      ((x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p)) ||
        (eye.x > b.x0 && eye.x < b.x1 && eye.z > b.y0 && eye.z < b.y1 && eye.y < b.eaveZ && pip(eye.x, eye.z, b.p)));
    H.up.visible = !H.hit;
    H.tUp.visible = H.near && !H.hit;
    H.tLow.visible = H.near;
    if (H.inside) {
      H.inside.visible = d < INSIDE;
      H.inside.castShadow = H.hit;
    }
  }
}

/**
 * Keeps the camera inside a claimed building the hero has walked into, and
 * in front of its walls from outside. Called every frame with the camera.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  for (const H of HOMES) {
    const b = H.b;
    if (!H.walk) {
      continue;
    }
    if (
      Math.max(head.x, pos.x) < b.x0 ||
      Math.min(head.x, pos.x) > b.x1 ||
      Math.max(head.z, pos.z) < b.y0 ||
      Math.min(head.z, pos.z) > b.y1
    ) {
      continue;
    }
    const top = H.hit ? b.F.base + b.F.sh : b.top;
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
  // remember where the camera is, to lift the roof when it slips inside
  eye.copy(pos);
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
