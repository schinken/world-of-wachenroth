/**
 * @fileoverview Röckelein's yards: what lies, stands and moves between the
 * works buildings (village-works.js builds the buildings and the plant).
 *
 * Laid out after the aerial photo and the surface model of the Bayerische
 * Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0): rows of wall
 * panels, slab stacks and rusty moulds on the north yard, floor slabs under
 * the west crane, beams and a heap of white chippings under the long crane,
 * a grid of block pallets in foil on the depot yard, sand and gravel on the
 * west yard. What Röckelein makes (floor and wall elements, double walls,
 * stairs, pipes and shafts, blocks, paving) is from its own pages; the rest
 * is made up, goblin fashion.
 *
 * Everything goes into a few meshes: per part of the yard a near and a far
 * mesh (a THREE.LOD), one mesh that shows from everywhere, the ground, the
 * see-through marks on it, the turning mixer drum, the swinging chain and
 * the puffs of steam, smoke and dust.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {GLOW, WHITE, drum, lin, list, meshOf, poly, quadT, rod, tintedMaterial, useTiles, uvIn} from './house-mesh.js';
import {TAU, cover} from './village-kit.js';
import {fileTrunk, groundAt, nearDoor, pip, rng} from '../world.js';
import {paintYard, puff} from './works-yard-paint.js';

const BLUE = '#2a5ab0';
const YELLOW = '#e8b818';
const ORANGE = '#e0702a';

// ------------------------------------------------------------------ data

// The parts of the yard, each with its own near and far mesh: a box.
const PARTS = [
  [1170, 1070, 1300, 1160],
  [1288, 1088, 1372, 1170],
  [1360, 1128, 1515, 1200],
  [1500, 1095, 1640, 1215],
  [1240, 1200, 1480, 1290],
];

// Ways that stay open, as segments with a half width: the mixer's run from
// the works to the depot, the footpath across the depot, the drive in.
const KEEP = [
  [1386, 1166, 1430, 1169, 3.4],
  [1430, 1169, 1474, 1170, 3.4],
  [1474, 1170, 1512, 1167, 3.4],
  [1520, 1161, 1579, 1144, 1.8],
  [1579, 1144, 1599, 1136, 2.2],
  [1599, 1136, 1607, 1128, 2.6],
  [1607, 1128, 1622, 1113, 2.6],
];
// Spots kept clear: the works and the depot (quest givers, workers) and
// where vehicles.js parks its mixers, dumper and trailer.
const CLEAR = [
  [1385.3, 1155.4, 6],
  [1514, 1164.3, 6],
  [1397, 1157, 5],
  [1410, 1161, 5],
  [1425, 1157, 6],
  [1506, 1158, 5.5],
  [1494, 1178, 5],
];

// Where the plant of village-works.js stands, so nothing lands on it:
// gantry runways (pillars every 8 m), heaps, the bunker, belts, the pylon.
const RUNWAYS = [
  [1296, 1137.5, 1361, 1144],
  [1294, 1158, 1359, 1164.5],
  [1365, 1150, 1500, 1164],
  [1362, 1176, 1497, 1190],
  [1540, 1150, 1604, 1132],
  [1546, 1171, 1610, 1153],
];
const PLANT = [
  [1466, 1170, 5],
  [1478, 1172, 5],
  [1488, 1174, 5],
  [1594, 1126.5, 2.6],
  [1432, 1166, 1],
  [1330, 1135, 1],
  [1574, 1166, 1],
  [1508, 1196, 1],
  [1300, 1240, 1],
];

// Heaps of sand and gravel on the west yard (DOM: low and wide, 2 to 4 m):
// x, y, radius, height, colour, stretch, turn.
const HEAPS = [
  [1192, 1086, 9, 5.2, '#d8c088', 1.3, 0.3],
  [1214, 1104, 10, 5.8, '#a8a49c', 1.2, -0.2],
  [1188, 1114, 8, 4.6, '#e0d4b8', 1.1, 0.8],
  [1236, 1092, 8, 4.8, '#c89a68', 1.4, 0.1],
  [1240, 1120, 9, 6.0, '#b8b4ac', 1.2, 0.5],
  [1262, 1100, 7, 4.2, '#d8c088', 1.3, -0.4],
  // 2 m west of the hall and smaller than it was: it lay before its door
  [1264, 1136, 5, 3.2, '#e8e4dc', 1.1, 0.2],
];
// Concrete aprons over the busiest yards: by the long hall, round the
// tower, west of the long hall.
const APRONS = [
  [
    [1365, 1127],
    [1500, 1145.5],
    [1496, 1182],
    [1361, 1164],
  ],
  [
    [1497, 1146],
    [1545, 1141],
    [1552, 1252],
    [1496, 1254],
  ],
  [
    [1288, 1100],
    [1363, 1110],
    [1361, 1164],
    [1286, 1160],
  ],
];
const LINES = [
  [1258, 1132, 1242, 1121, 1.2],
  [1484.4, 1192.5, 1489.9, 1232.6, 1.5],
  [1495.5, 1232, 1512, 1224.5, 1.5],
];

// ------------------------------------------------------------------ state

/** The parts: their lists. */
let parts = [];
/** The part things go into now. */
let C = null;
/** One list for what looks the same from everywhere. */
let MAIN = null;
/** Ground cover, and the see-through marks on it. */
let GROUND = null;
const MARKS = {p: [], u: [], c: []};
let GT = {};
/** Boxes taken: x, y, angle, half length, half width. */
const TAKEN = [];
/** The buildings near the yards, with their boxes. */
let HOUSES = [];
/** Turning drums, swinging chains, puff sources. */
const SPIN = [];
const SWING = [];
const PUFFS = [];
let points = null;
let clock = 0;
/** What could not be placed and why, for tools: x, y, reason. */
export const MISSES = [];
let why = '';
let R = Math.random;

// ------------------------------------------------------------------ build

/**
 * Builds the yard dressing into the scene. Called after the landmarks.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintYard();
  useTiles(atlas.tile);
  GT = atlas.ground.tile;
  R = rng(97);
  const mat = tintedMaterial(atlas.map);
  parts = PARTS.map(b => ({box: b, near: list(), far: list()}));
  MAIN = list();
  GROUND = list();
  HOUSES = [];
  for (const b of MAP.buildings) {
    const xs = b.p.filter((v, i) => i % 2 === 0);
    const ys = b.p.filter((v, i) => i % 2 === 1);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (box[2] > 1160 && box[0] < 1670 && box[3] > 1050 && box[1] < 1300) {
      HOUSES.push({p: b.p, box});
    }
  }
  reserve();
  for (const q of APRONS) {
    cover(GROUND, q, 'yardConc', '#c4c2bc', R, 4, 0.08);
  }
  for (const [x, y, rad, h, hex, st, a] of HEAPS) {
    pile(MAIN, x, y, rad, h, hex, st, a);
    fileTrunk(x, y, rad * 0.8);
    hold(x, y, rad * 0.75);
  }
  westYard();
  northYard();
  craneYard();
  midYard();
  gate();
  depotYard();
  southYard();
  masts();

  const group = new THREE.Group();
  group.name = 'worksYard';
  const tris = [];
  for (const P of parts) {
    const [x0, y0, x1, y1] = P.box;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const cz = groundAt(cx, cy);
    const lod = new THREE.LOD();
    lod.position.set(cx, cz, cy);
    for (const [m, d] of [
      [P.near, 0],
      [P.far, Math.hypot(x1 - x0, y1 - y0) / 2 + 70],
    ]) {
      const mesh = meshOf([m], mat) || new THREE.Group();
      mesh.position.set(-cx, -cz, -cy);
      lod.addLevel(mesh, d);
    }
    group.add(lod);
    tris.push([Math.round(P.near.n / 3), Math.round(P.far.n / 3)]);
  }
  const main = meshOf([MAIN], mat);
  if (main) {
    group.add(main);
  }
  const groundMat = tintedMaterial(atlas.map);
  groundMat.polygonOffset = true;
  groundMat.polygonOffsetFactor = -2;
  groundMat.polygonOffsetUnits = -4;
  const ground = meshOf([GROUND], groundMat, false);
  if (ground) {
    group.add(ground);
  }
  group.add(marks(atlas.ground.map));
  for (const S of [...SPIN, ...SWING]) {
    S.mesh = meshOf([S.m], mat, false) || new THREE.Group();
    S.pivot.add(S.mesh);
    group.add(S.pivot);
  }
  points = puffPoints();
  group.add(points);
  scene.add(group);
  console.log(
    `works yard: ${Math.round(performance.now() - t0)} ms, triangles near/far ${JSON.stringify(tris)} main ${MAIN.n / 3} ground ${GROUND.n / 3} marks ${MARKS.p.length / 9}`,
  );
}

/**
 * Called every frame: the mixer drum turns, the chain swings, steam, smoke
 * and dust rise.
 * @param {number} dt
 */
export function update(dt) {
  clock += Math.min(dt, 0.1);
  for (const S of SPIN) {
    S.mesh.rotation.y = clock * S.speed;
  }
  for (const S of SWING) {
    S.pivot.rotation.x = Math.sin(clock * S.speed + S.phase) * S.amp;
    S.pivot.rotation.z = Math.sin(clock * S.speed * 0.71 + S.phase * 2) * S.amp * 0.6;
  }
  if (!points) {
    return;
  }
  const pos = points.geometry.attributes.position;
  const per = points.userData.per;
  PUFFS.forEach((E, c) => {
    for (let k = 0; k < per; k++) {
      const t = (clock * E.rate + k / per + c * 0.37) % 1;
      const wob = Math.sin(t * 7 + c + k) * E.spread;
      pos.setXYZ(c * per + k, E.x + t * E.drift[0] + wob, E.z + t * E.rise, E.y + t * E.drift[1] + Math.cos(t * 5 + k) * E.spread);
    }
  });
  pos.needsUpdate = true;
}

// ------------------------------------------------------------------ room

/** Files the plant and the spots to keep clear as taken. */
function reserve() {
  for (const [ax, ay, bx, by] of RUNWAYS) {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 8);
    for (let k = 0; k <= n; k++) {
      hold(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, 0.8);
    }
  }
  for (const [x, y, r] of PLANT) {
    hold(x, y, r * 0.75);
  }
  for (const [x, y, r] of CLEAR) {
    hold(x, y, r);
  }
}

/**
 * How far a point is from a segment.
 * @param {number} x
 * @param {number} y
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @return {number}
 */
function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/**
 * Whether a circle is free of buildings, doors, the ways kept open, the
 * plant and what stands already.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number=} wall How close to a wall it may come.
 * @return {boolean}
 */
function room(x, y, r, wall = 0.8) {
  for (const H of HOUSES) {
    const [x0, y0, x1, y1] = H.box;
    if (x + r + wall < x0 || x - r - wall > x1 || y + r + wall < y0 || y - r - wall > y1) {
      continue;
    }
    why = 'house';
    if (pip(x, y, H.p)) {
      return false;
    }
    for (let i = 0; i < H.p.length; i += 2) {
      const j = (i + 2) % H.p.length;
      if (segDist(x, y, H.p[i], H.p[i + 1], H.p[j], H.p[j + 1]) < r + wall) {
        return false;
      }
    }
  }
  why = 'door';
  if (nearDoor(x, y, r)) {
    return false;
  }
  why = 'way';
  for (const [ax, ay, bx, by, w] of KEEP) {
    if (segDist(x, y, ax, ay, bx, by) < w + r) {
      return false;
    }
  }
  why = 'plant';
  for (const [ax, ay, bx, by, w] of LINES) {
    if (segDist(x, y, ax, ay, bx, by) < w + r) {
      return false;
    }
  }
  return true;
}

/**
 * The circles a box of length L along a and width W stands on.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @return {!Array<!Array<number>>}
 */
function circles(x, y, a, L, W) {
  if (W > L) {
    return circles(x, y, a + Math.PI / 2, W, L);
  }
  const n = Math.max(1, Math.round(L / W));
  const c = Math.cos(a);
  const s = Math.sin(a);
  const rr = (Math.hypot(L / n, W) / 2) * 0.92;
  return Array.from({length: n}, (_, k) => {
    const u = ((k + 0.5) / n - 0.5) * L;
    return [x + u * c, y + u * s, rr];
  });
}

/**
 * Whether two boxes overlap: centre x, y, angle, half length, half width
 * each (separating axes).
 * @param {!Array<number>} A
 * @param {!Array<number>} B
 * @return {boolean}
 */
export function overlap(A, B) {
  for (const a of [A[2], A[2] + Math.PI / 2, B[2], B[2] + Math.PI / 2]) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const reach = R => Math.abs(Math.cos(R[2] - a)) * R[3] + Math.abs(Math.sin(R[2] - a)) * R[4];
    if (Math.abs((B[0] - A[0]) * c + (B[1] - A[1]) * s) > reach(A) + reach(B)) {
      return false;
    }
  }
  return true;
}

/**
 * Takes the ground for a box if it is free, files it for collisions and
 * makes its part the current one.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {{wall: (number|undefined), loose: (boolean|undefined), gap: (number|undefined)}=} opt
 *     wall: how close to a wall; loose: walk through it; gap: room kept
 *     to its neighbours.
 * @return {boolean}
 */
function take(x, y, a, L, W, opt = {}) {
  const cs = circles(x, y, a, L, W);
  const gap = opt.gap === undefined ? 0.1 : opt.gap;
  const box = [x, y, a, L / 2 + gap, W / 2 + gap];
  const near = cs.every(([cx, cy, cr]) => room(cx, cy, cr, opt.wall === undefined ? 0.8 : opt.wall));
  const hit = near && TAKEN.find(T => overlap(T, box));
  if (!near || hit) {
    MISSES.push([Math.round(x), Math.round(y), hit ? `taken ${hit.map(v => Math.round(v * 10) / 10)}` : why]);
    return false;
  }
  TAKEN.push([x, y, a, L / 2, W / 2]);
  if (!opt.loose) {
    for (const [cx, cy, cr] of cs) {
      fileTrunk(cx, cy, cr * 0.85);
    }
  }
  go(x, y);
  return true;
}

/**
 * Files a circle as taken.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 */
function hold(x, y, r) {
  TAKEN.push([x, y, 0, r, r]);
}

/**
 * Makes the part round a point the current one.
 * @param {number} x
 * @param {number} y
 */
function go(x, y) {
  let d = Infinity;
  for (const P of parts) {
    const [x0, y0, x1, y1] = P.box;
    const e = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    if (e < d) {
      d = e;
      C = P;
    }
  }
}

/**
 * The lowest ground under a box, so no corner floats.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @return {number}
 */
function foot(x, y, a, L, W) {
  let z = groundAt(x, y);
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    z = Math.min(z, groundAt(...off(x, y, a, (u * L) / 2, (v * W) / 2)));
  }
  return z - 0.03;
}

/**
 * A point of a frame on the map: u along the angle, v across.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
function off(x, y, a, u, v) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x + u * c - v * s, y + u * s + v * c];
}

/**
 * A scene point in a frame on the map, at a height.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @return {!Array<number>}
 */
function at3(x, y, a, u, v, z) {
  const [px, py] = off(x, y, a, u, v);
  return [px, z, py];
}

// ------------------------------------------------------------------ shapes

/**
 * A box spanned from a corner by three scene vectors: U along, V up, W
 * across. The U-V faces take `side`, the V-W faces `end`, the top `top`.
 * @param {!Object} m
 * @param {!Array<number>} o
 * @param {!Array<number>} U
 * @param {!Array<number>} V
 * @param {!Array<number>} W
 * @param {!Object} k Look: side, end, top, tint, st, et, tt, noTop, noEnds.
 */
function para(m, o, U, V, W, k) {
  const P = (i, j, l) => [0, 1, 2].map(a => o[a] + U[a] * i + V[a] * j + W[a] * l);
  const tint = k.tint || WHITE;
  const end = k.end || k.side;
  const st = k.st || [0, 0, 1, 1];
  const et = k.et || [0, 0, 1, 1];
  quadT(m, P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), k.side, tint, 0.84, st);
  quadT(m, P(1, 0, 1), P(0, 0, 1), P(0, 1, 1), P(1, 1, 1), k.side, tint, 0.8, st);
  if (!k.noEnds) {
    quadT(m, P(0, 0, 1), P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), end, tint, 0.74, et);
    quadT(m, P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), end, tint, 0.7, et);
  }
  if (!k.noTop) {
    quadT(m, P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), k.top || k.side, tint, 1, k.tt || [0, 0, 1, 1]);
  }
}

/**
 * A box standing on its foot: length L along a, width W, height H.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} H
 * @param {!Object} k
 */
function cub(m, x, y, z, a, L, W, H, k) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const o = [x - (L / 2) * c + (W / 2) * s, z, y - (L / 2) * s - (W / 2) * c];
  para(m, o, [L * c, 0, L * s], [0, H, 0], [-W * s, 0, W * c], k);
}

/**
 * A flat round face: a fan round a centre, mapped onto a whole tile.
 * @param {!Object} m
 * @param {!Array<number>} p Centre.
 * @param {!Array<number>} e1 First radius vector.
 * @param {!Array<number>} e2 Second radius vector.
 * @param {number} n
 * @param {string} tile
 * @param {!Array<number>=} tint
 */
function disc(m, p, e1, e2, n, tile, tint = WHITE) {
  const on = t => [0, 1, 2].map(a => p[a] + e1[a] * Math.cos(t) + e2[a] * Math.sin(t));
  for (let k = 0; k < n; k++) {
    const t0 = (k / n) * TAU;
    const t1 = ((k + 1) / n) * TAU;
    poly(
      m,
      [p, on(t0), on(t1)],
      [
        uvIn(tile, 0.5, 0.5),
        uvIn(tile, 0.5 + Math.cos(t0) / 2, 0.5 + Math.sin(t0) / 2),
        uvIn(tile, 0.5 + Math.cos(t1) / 2, 0.5 + Math.sin(t1) / 2),
      ],
      tint,
      0.95,
    );
  }
}

/**
 * A cylinder from a to b (scene points) with capped ends.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} rad
 * @param {number} n
 * @param {string} tile
 * @param {string} cap
 * @param {!Array<number>=} tint
 */
function log(m, a, b, rad, n, tile, cap, tint = WHITE) {
  rod(m, a, b, rad * 2, rad * 2, n, tile, tint);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const h = Math.hypot(d[0], d[2]);
  const e1 = h / l < 0.1 ? [rad, 0, 0] : [(-d[2] / h) * rad, 0, (d[0] / h) * rad];
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]].map(v => v / l);
  for (const p of [a, b]) {
    disc(m, p, e1, e2, n, cap, tint);
  }
}

/**
 * A sign board on a post or two.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} a Which way the face looks, radians.
 * @param {string} tile
 * @param {number} w
 * @param {number} h
 * @param {number} z Height of the board's foot.
 * @param {number=} posts
 */
function signPost(m, x, y, a, tile, w, h, z, posts = 1) {
  const g = groundAt(x, y);
  const n = [Math.cos(a), Math.sin(a)];
  const d = [-n[1], n[0]];
  for (const k of posts === 1 ? [0] : posts === 2 ? [-w * 0.35, w * 0.35] : []) {
    const px = x + d[0] * k - n[0] * 0.06;
    const py = y + d[1] * k - n[1] * 0.06;
    rod(m, [px, g - 0.2, py], [px, g + z + h, py], 0.08, 0.08, 4, 'steel', lin('#8a8c90'));
  }
  const P = (s, t, o) => [x + (d[0] * s * w) / 2 - n[0] * o, g + z + t * h, y + (d[1] * s * w) / 2 - n[1] * o];
  quadT(m, P(1, 0, 0), P(-1, 0, 0), P(-1, 1, 0), P(1, 1, 0), tile, WHITE, 1.05);
  quadT(m, P(-1, 0, 0.03), P(1, 0, 0.03), P(1, 1, 0.03), P(-1, 1, 0.03), 'steel', lin('#9a9a9e'), 0.8);
}

/**
 * A lamp head: a dark hood over a lit face looking down.
 * @param {!Object} m
 * @param {!Array<number>} p Scene point of the face.
 * @param {number} a
 * @param {number=} s Size.
 */
function flood(m, p, a, s = 0.5) {
  cub(m, p[0], p[2], p[1], a, s * 1.2, s, s * 0.5, {side: 'iron'});
  const Q = (u, v) => at3(p[0], p[2], a, u, v, p[1] - 0.02);
  quadT(m, Q(-s * 0.55, -s * 0.45), Q(s * 0.55, -s * 0.45), Q(s * 0.55, s * 0.45), Q(-s * 0.55, s * 0.45), 'white', lin('#fff4d0'), GLOW);
}

// ------------------------------------------------------------------ goods

/**
 * Timber spacers across a stack.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} h
 */
function spacers(m, x, y, z, a, L, W, h) {
  for (const u of [-L * 0.3, L * 0.3]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(m, px, py, z, a + Math.PI / 2, W * 1.02, 0.12, h, {side: 'woodDark'});
  }
}

/**
 * A stack of slabs on timbers: solid slabs or lattice girder slabs.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n
 * @param {number} L
 * @param {number} W
 * @param {boolean} lattice
 * @return {boolean}
 */
function slabStack(x, y, a, n, L, W, lattice) {
  if (!take(x, y, a, L, W)) {
    return false;
  }
  const z0 = foot(x, y, a, L, W);
  let z = z0;
  const tint = lin('#e0dcd4', 0.92 + R() * 0.1);
  for (let k = 0; k < n; k++) {
    const gap = k === 0 ? 0.14 : lattice ? 0.02 : 0.07;
    spacers(C.near, x, y, z, a, L, W * 0.9, gap);
    z += gap;
    const [px, py] = off(x, y, a, (R() - 0.5) * 0.12, (R() - 0.5) * 0.08);
    const t = lattice ? 0.07 : 0.18 + R() * 0.06;
    const top = lattice && k === n - 1 ? 'lattice' : 'conc';
    cub(C.near, px, py, z, a + (R() - 0.5) * 0.025, L * (0.96 + R() * 0.04), W, t, {
      side: 'conc',
      top,
      tint,
      st: [0, 0, 1, 0.08],
      et: [0, 0, 0.5, 0.08],
    });
    z += t;
    if (lattice) {
      // the girders stand up between the slabs
      cub(C.near, px, py, z, a, L * 0.94, W * 0.86, 0.16, {side: 'latticeGap', top: 'lattice', noTop: k < n - 1, et: [0, 0, 0.6, 1]});
      z += 0.16;
    }
  }
  cub(C.far, x, y, z0, a, L, W, z - z0, {
    side: 'stack',
    top: lattice ? 'lattice' : 'conc',
    st: [0, 0, Math.min(1, L / 2), Math.min(1, z - z0)],
    et: [0, 0, 0.6, Math.min(1, z - z0)],
  });
  return true;
}

/**
 * Wall panels or double walls leaning on both sides of an A-frame rack.
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the rack.
 * @param {number} L
 * @return {boolean}
 */
function aFrame(x, y, a, L) {
  if (!take(x, y, a, L, 3.4)) {
    return false;
  }
  const g = foot(x, y, a, L, 3.4);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const H = 3.1;
  const iron = lin('#8a3a20');
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const u of [-L / 2 + 0.2, 0, L / 2 - 0.2]) {
    for (const v of [-1.5, 1.5]) {
      rod(C.near, Q(u, v, 0), Q(u, 0, H), 0.14, 0.14, 4, 'iron', iron);
    }
    rod(C.near, Q(u, -1.5, 0.3), Q(u, 1.5, 0.3), 0.12, 0.12, 4, 'iron', iron);
  }
  rod(C.near, Q(-L / 2, 0, H), Q(L / 2, 0, H), 0.16, 0.16, 4, 'iron', iron);
  // the panels: thin, tall, leaning in
  for (const side of [-1, 1]) {
    const k = 1 + Math.floor(R() * 3);
    for (let i = 0; i < k; i++) {
      const out = 0.3 + i * 0.32;
      const h = 2.5 + R() * 0.6;
      const lean = (1.5 - out) / H;
      const len = L - 0.3 - R() * 0.8;
      const dw = R() < 0.5;
      const o = off(x, y, a, -len / 2, side * (out + 0.25));
      const T = dw ? 0.3 : 0.2;
      const U = [len * c, 0, len * s];
      const V = [s * side * lean * h, h, -c * side * lean * h];
      const W = [-s * side * T, 0, c * side * T];
      para(C.near, [o[0], g, o[1]], U, V, W, {
        side: 'conc',
        end: dw ? 'dwall' : 'conc',
        top: dw ? 'dwall' : 'conc',
        tint: lin('#e2ded6', 0.9 + R() * 0.12),
        et: [0, 0, 1, 1],
      });
    }
    const o = off(x, y, a, -L / 2 + 0.2, side * 0.5);
    para(
      C.far,
      [o[0], g, o[1]],
      [(L - 0.4) * c, 0, (L - 0.4) * s],
      [s * side * 0.35, 2.8, -c * side * 0.35],
      [-s * side * 0.8, 0, c * side * 0.8],
      {side: 'conc', tint: lin('#d8d4cc')},
    );
  }
  return true;
}

/**
 * Concrete pipes lying in a pyramid on wedges.
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the pipes.
 * @param {number} rad
 * @param {number} rows
 * @return {boolean}
 */
function pipes(x, y, a, rad, rows) {
  const len = 2.5;
  const W = rad * 2.1 * rows;
  if (!take(x, y, a, len, W)) {
    return false;
  }
  const g = foot(x, y, a, len, W);
  const tint = lin('#dcd8d0', 0.92 + R() * 0.08);
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < rows - row; k++) {
      const v = (k - (rows - 1 - row) / 2) * rad * 2.05;
      const z = g + rad + row * rad * 1.75;
      log(C.near, at3(x, y, a, -len / 2, v, z), at3(x, y, a, len / 2, v, z), rad, 12, 'pipeSide', 'pipeEnd', tint);
    }
  }
  for (const u of [-len * 0.3, len * 0.3]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(C.near, px, py, g, a, 0.15, W, 0.12, {side: 'woodDark'});
  }
  cub(C.far, x, y, g, a, len, W * 0.9, rad * 1.7 * rows, {side: 'pipeSide', end: 'pipeEnd'});
  return true;
}

/**
 * Shaft rings standing, stacked, a cone on some.
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} n
 * @return {boolean}
 */
function shaft(x, y, rad, n) {
  if (!take(x, y, 0, rad * 2.1, rad * 2.1)) {
    return false;
  }
  const z0 = foot(x, y, 0, rad * 2, rad * 2);
  let z = z0;
  const tint = lin('#dad6ce', 0.92 + R() * 0.08);
  for (let k = 0; k < n; k++) {
    const h = 0.5 + Math.floor(R() * 2) * 0.25;
    drum(C.near, [x, z, y], rad, rad, h, 14, 'pipeSide', tint);
    z += h;
  }
  if (R() < 0.5) {
    drum(C.near, [x, z, y], rad, rad * 0.55, 0.6, 14, 'pipeSide', tint);
    drum(C.near, [x, z + 0.6, y], rad * 0.55, rad * 0.5, 0.02, 14, 'pipeSide', tint, 'pipeEnd');
  } else {
    disc(C.near, [x, z, y], [rad, 0, 0], [0, 0, rad], 14, 'pipeEnd', tint);
  }
  drum(C.far, [x, z0, y], rad, rad, z - z0, 6, 'pipeSide');
  return true;
}

/**
 * A pallet and what is on it, stacked once or twice.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} kind foil, blocks, pavers, kerbs, sacks or empty.
 * @param {number} high
 * @param {!Array<number>=} tint
 * @return {boolean}
 */
function pallet(x, y, a, kind, high, tint = WHITE) {
  if (!take(x, y, a, 1.22, 1.02, {loose: kind === 'empty', gap: 0.02})) {
    return false;
  }
  let z = foot(x, y, a, 1.2, 1.0);
  const z0 = z;
  for (let k = 0; k < high; k++) {
    const da = (R() - 0.5) * 0.06;
    cub(C.near, x, y, z, a + da, 1.2, 1.0, 0.14, {side: 'pallet', top: 'planks', tt: [0, 0, 0.5, 0.5]});
    z += 0.14;
    switch (kind) {
      case 'foil':
        cub(C.near, x, y, z, a + da, 1.22, 1.02, 0.95, {side: 'foil', top: 'foilTop'});
        z += 0.95;
        break;
      case 'blocks':
        cub(C.near, x, y, z, a + da, 1.18, 0.98, 0.95, {side: 'blocks', top: 'blocksTop', tint: lin('#e4e0d8')});
        z += 0.95;
        break;
      case 'pavers':
        cub(C.near, x, y, z, a + da, 1.18, 0.98, 0.8, {side: 'pavers', top: 'paversTop', tint});
        z += 0.8;
        break;
      case 'kerbs':
        cub(C.near, x, y, z, a + da, 1.18, 0.9, 0.6, {side: 'kerb', end: 'conc', top: 'conc', tint: lin('#e0dcd4'), et: [0, 0, 0.4, 0.3]});
        z += 0.6;
        break;
      case 'sacks':
        cub(C.near, x, y, z, a + da, 1.15, 0.95, 0.7, {side: 'sacks', top: 'sacks'});
        z += 0.7;
        break;
      default: {
        const n = 3 + Math.floor(R() * 6);
        for (let i = 0; i < n; i++) {
          cub(C.near, x, y, z, a + (R() - 0.5) * 0.12, 1.2, 1.0, 0.14, {side: 'pallet', top: 'planks', tt: [0, 0, 0.5, 0.5]});
          z += 0.14;
        }
      }
    }
  }
  if (z - z0 > 1) {
    cub(C.far, x, y, z0, a, 1.2, 1.0, z - z0, {side: kind === 'foil' ? 'foil' : 'conc', tint});
  }
  return true;
}

/**
 * A bundle of reinforcing bars on two timbers, or a cage of them.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {boolean} cage
 * @return {boolean}
 */
function rebar(x, y, a, L, cage) {
  const W = cage ? 0.7 : 0.6;
  if (!take(x, y, a, L, W + 0.3, {gap: 0})) {
    return false;
  }
  const g = foot(x, y, a, L, W);
  spacers(C.near, x, y, g, a, L, W + 0.2, 0.12);
  const z = g + 0.12;
  if (!cage) {
    for (let k = 0; k < 9; k++) {
      const v = ((k % 4) - 1.5) * 0.09 + (R() - 0.5) * 0.04;
      const h = Math.floor(k / 4) * 0.07 + 0.04;
      rod(
        C.near,
        at3(x, y, a, -L / 2 + R() * 0.2, v, z + h),
        at3(x, y, a, L / 2 - R() * 0.2, v * 1.2, z + h + (R() - 0.5) * 0.05),
        0.04,
        0.04,
        3,
        'rebar',
      );
    }
    return true;
  }
  const H = 0.6;
  for (const [v, h] of [
    [-W / 2, 0],
    [W / 2, 0],
    [-W / 2, H],
    [W / 2, H],
    [0, H],
    [0, 0],
  ]) {
    rod(C.near, at3(x, y, a, -L / 2, v, z + h), at3(x, y, a, L / 2, v, z + h), 0.04, 0.04, 3, 'rebar');
  }
  for (let u = -L / 2 + 0.15; u <= L / 2; u += 0.45) {
    const Q = (v, h) => at3(x, y, a, u, v, z + h);
    for (const [p, q] of [
      [Q(-W / 2, 0), Q(W / 2, 0)],
      [Q(W / 2, 0), Q(W / 2, H)],
      [Q(W / 2, H), Q(-W / 2, H)],
      [Q(-W / 2, H), Q(-W / 2, 0)],
    ]) {
      rod(C.near, p, q, 0.025, 0.025, 3, 'rebar');
    }
  }
  return true;
}

/**
 * A stack of welded mesh mats on timbers.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
function mats(x, y, a) {
  if (!take(x, y, a, 5, 2.2)) {
    return false;
  }
  const g = foot(x, y, a, 5, 2.2);
  spacers(C.near, x, y, g, a, 5, 2, 0.12);
  const h = 0.3 + R() * 0.4;
  cub(C.near, x, y, g + 0.12, a, 5, 2.15, h, {side: 'mat', top: 'mat', st: [0, 0, 1, h], et: [0, 0, 0.5, h]});
  return true;
}

/**
 * A rusty steel mould: an open box with ribs, oiled inside, lifting eyes
 * at the corners.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} H
 * @return {boolean}
 */
function mould(x, y, a, L, W, H) {
  if (!take(x, y, a, L, W)) {
    return false;
  }
  const g = foot(x, y, a, L, W);
  const k = {
    side: 'rust',
    st: [0, 0, Math.min(1, L / 3), Math.min(1, H / 2)],
    et: [0, 0, Math.min(1, W / 3), Math.min(1, H / 2)],
    noTop: true,
  };
  cub(C.near, x, y, g, a, L, W, H, k);
  // the inside, a little in, and its oily floor
  cub(C.near, x, y, g + 0.25, a, L - 0.24, W - 0.24, H - 0.25, {...k, tint: lin('#8a7a6a')});
  cub(C.near, x, y, g + 0.25, a, L - 0.24, W - 0.24, 0.01, {side: 'rust', top: 'rust', tint: lin('#5a4a3a')});
  for (const [u, v, l, w] of [
    [0, W / 2 - 0.06, L, 0.12],
    [0, -W / 2 + 0.06, L, 0.12],
    [L / 2 - 0.06, 0, 0.12, W],
    [-L / 2 + 0.06, 0, 0.12, W],
  ]) {
    const [px, py] = off(x, y, a, u, v);
    cub(C.near, px, py, g + H, a, l, w, 0.06, {side: 'rust', top: 'iron'});
  }
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const p = at3(x, y, a, (u * L) / 2.2, (v * W) / 2.2, g + H);
    rod(C.near, p, [p[0], p[1] + 0.25, p[2]], 0.12, 0.08, 4, 'iron');
  }
  cub(C.far, x, y, g, a, L, W, H, {side: 'rust', top: 'rust'});
  return true;
}

/**
 * An IBC tank of form oil in its cage, on a steel pallet.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
function ibc(x, y, a) {
  if (!take(x, y, a, 1.2, 1.0, {gap: 0.02})) {
    return false;
  }
  const g = foot(x, y, a, 1.2, 1.0);
  cub(C.near, x, y, g, a, 1.2, 1.0, 0.15, {side: 'iron'});
  cub(C.near, x, y, g + 0.15, a, 1.2, 1.0, 1.0, {side: 'ibc', top: 'ibc', tt: [0.1, 0.1, 0.9, 0.9]});
  drum(C.near, [x, g + 1.15, y], 0.14, 0.14, 0.06, 8, 'plastic', lin(BLUE), 'plastic');
  return true;
}

/**
 * Steel drums standing in a cluster.
 * @param {number} x
 * @param {number} y
 * @param {number} n
 */
function barrels(x, y, n) {
  const colors = [BLUE, '#c8401c', '#3a3c44', '#2a7a3a', YELLOW];
  for (let i = 0; i < n; i++) {
    const px = x + (i % 3) * 0.7 + (R() - 0.5) * 0.1;
    const py = y + Math.floor(i / 3) * 0.7 + (R() - 0.5) * 0.1;
    if (!take(px, py, 0, 0.62, 0.62, {gap: 0.02})) {
      continue;
    }
    drum(
      C.near,
      [px, foot(px, py, 0, 0.6, 0.6), py],
      0.3,
      0.3,
      0.9,
      10,
      'barrel',
      lin(colors[Math.floor(R() * colors.length)]),
      'barrelTop',
    );
  }
}

/**
 * A cable drum standing on its rims.
 * @param {number} x
 * @param {number} y
 * @param {number} a The axle's direction.
 * @param {number} rad
 * @return {boolean}
 */
function cableDrum(x, y, a, rad) {
  if (!take(x, y, a, 1.0, rad * 2)) {
    return false;
  }
  const g = foot(x, y, a, 1, rad * 2);
  log(C.near, at3(x, y, a, -0.4, 0, g + rad), at3(x, y, a, 0.4, 0, g + rad), rad * 0.8, 12, 'cable', 'cable');
  for (const u of [-0.45, 0.45]) {
    log(C.near, at3(x, y, a, u - 0.04, 0, g + rad), at3(x, y, a, u + 0.04, 0, g + rad), rad, 12, 'planks', 'cableEnd');
  }
  return true;
}

/**
 * A skip: sloping ends, ribbed sides to tint, lugs, a load of rubble,
 * sand or scrap.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} hex
 * @param {string} load
 * @return {boolean}
 */
function skip(x, y, a, hex, load) {
  if (!take(x, y, a, 4.2, 2.0)) {
    return false;
  }
  const g = foot(x, y, a, 4.2, 2.0);
  const tint = lin(hex);
  const H = 1.4;
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const b = 1.4;
  const t = 2.05;
  for (const v of [-0.9, 0.9]) {
    poly(
      C.near,
      [Q(-b, v, 0.1), Q(b, v, 0.1), Q(t, v, H), Q(-t, v, H)],
      [uvIn('corr', 0.15, 0), uvIn('corr', 0.85, 0), uvIn('corr', 1, 1), uvIn('corr', 0, 1)],
      tint,
      0.84,
    );
  }
  for (const u of [-1, 1]) {
    quadT(C.near, Q(u * b, -0.9, 0.1), Q(u * b, 0.9, 0.1), Q(u * t, 0.9, H), Q(u * t, -0.9, H), 'steel', tint, 0.74);
  }
  quadT(C.near, Q(-b, -0.9, 0.1), Q(b, -0.9, 0.1), Q(b, 0.9, 0.1), Q(-b, 0.9, 0.1), 'rust', WHITE, 0.6);
  for (const u of [-b, b]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(C.near, px, py, g, a + Math.PI / 2, 2.0, 0.16, 0.12, {side: 'iron'});
  }
  for (const v of [-1, 1]) {
    for (const u of [-0.9, 0.9]) {
      rod(C.near, Q(u, v, 0.9), Q(u, v, 1.15), 0.16, 0.16, 6, 'iron');
    }
  }
  const fill = (h, tile, k) =>
    quadT(C.near, Q(-1.9, -0.85, H - h), Q(1.9, -0.85, H - h), Q(1.9, 0.85, H - h), Q(-1.9, 0.85, H - h), tile, k);
  switch (load) {
    case 'rubble':
      fill(0.25, 'rubble', WHITE);
      for (let k = 0; k < 5; k++) {
        const [px, py] = off(x, y, a, (R() - 0.5) * 3, (R() - 0.5) * 1.2);
        cub(C.near, px, py, g + H - 0.3, R() * 3, 0.4 + R() * 0.6, 0.3 + R() * 0.4, 0.25 + R() * 0.3, {side: 'conc', tint: lin('#c8c4bc')});
      }
      break;
    case 'scrap':
      fill(0.4, 'rust', WHITE);
      for (let k = 0; k < 7; k++) {
        rod(
          C.near,
          Q((R() - 0.5) * 3.4, (R() - 0.5) * 1.4, H - 0.3),
          Q((R() - 0.5) * 3.4, (R() - 0.5) * 1.4, H + 0.1 + R() * 0.4),
          0.05,
          0.05,
          3,
          'rebar',
        );
      }
      break;
    default:
      fill(0.2, 'heap', lin('#c8a878'));
  }
  cub(C.far, x, y, g, a, 3.6, 1.8, H, {side: 'steel', tint});
  return true;
}

/**
 * Stacked formwork panels, face up and face down, frames to tint.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n
 * @return {boolean}
 */
function formStack(x, y, a, n) {
  if (!take(x, y, a, 2.7, 1.35)) {
    return false;
  }
  let z = foot(x, y, a, 2.7, 1.35);
  const z0 = z;
  spacers(C.near, x, y, z, a, 2.7, 1.2, 0.1);
  z += 0.1;
  const tint = lin(R() < 0.7 ? YELLOW : '#c83a1c');
  for (let k = 0; k < n; k++) {
    const [px, py] = off(x, y, a, (R() - 0.5) * 0.1, (R() - 0.5) * 0.08);
    cub(C.near, px, py, z, a + (R() - 0.5) * 0.03, 2.7, 1.35, 0.12, {
      side: 'formBack',
      top: k % 2 ? 'formBack' : 'formFace',
      tint,
      st: [0, 0, 1, 0.06],
      et: [0, 0, 0.5, 0.06],
    });
    z += 0.12;
  }
  cub(C.far, x, y, z0, a, 2.7, 1.35, z - z0, {side: 'formBack', top: 'formFace', tint});
  return true;
}

/**
 * Formwork panels leaning against a wall.
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall; the panels lean towards -v.
 * @param {number} n
 * @return {boolean}
 */
function formLean(x, y, a, n) {
  if (!take(x, y, a, n * 1.0 + 0.4, 1.2, {wall: 0.15})) {
    return false;
  }
  const g = foot(x, y, a, n, 1.2);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const tint = lin(YELLOW);
  for (let k = 0; k < n; k++) {
    const u = (k - (n - 1) / 2) * 0.95;
    const o = off(x, y, a, u - 0.45, 0.5 - k * 0.03);
    para(C.near, [o[0], g, o[1]], [0.9 * c, 0, 0.9 * s], [s * 0.45, 2.7, -c * 0.45], [-s * 0.12, 0, c * 0.12], {
      side: k % 2 ? 'formFace' : 'formBack',
      tint,
      et: [0, 0, 0.05, 1],
    });
  }
  return true;
}

/**
 * Precast stairs on timbers, one or two stacked.
 * @param {number} x
 * @param {number} y
 * @param {number} a Up the flight.
 * @return {boolean}
 */
function stairs(x, y, a) {
  const n = 8;
  const run = 0.28;
  const rise = 0.18;
  if (!take(x, y, a, n * run + 0.3, 1.3)) {
    return false;
  }
  let z = foot(x, y, a, n * run, 1.3);
  const tint = lin('#dcd8d0', 0.92 + R() * 0.08);
  const layers = 1 + Math.floor(R() * 2);
  for (let layer = 0; layer < layers; layer++) {
    spacers(C.near, x, y, z, a, n * run, 1.2, 0.12);
    z += 0.12;
    for (let k = 0; k < n; k++) {
      const [px, py] = off(x, y, a, (k + 0.5 - n / 2) * run, 0);
      cub(C.near, px, py, z, a, run, 1.2, 0.16 + (k + 1) * rise * 0.55, {side: 'conc', tint, st: [0, 0, 0.2, 0.4], et: [0, 0, 0.8, 0.4]});
    }
    z += 0.16 + n * rise * 0.55;
  }
  return true;
}

/**
 * An L-shaped garden wall element standing on its foot.
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall.
 * @param {number} h
 * @return {boolean}
 */
function lStone(x, y, a, h) {
  if (!take(x, y, a, 1.0, 0.8, {gap: 0.01})) {
    return false;
  }
  const g = foot(x, y, a, 1, 0.8);
  const tint = lin('#d4cfc4', 0.95 + R() * 0.08);
  const [fx, fy] = off(x, y, a, 0, 0.1);
  cub(C.near, fx, fy, g, a, 0.99, 0.7, 0.12, {side: 'conc', tint, st: [0, 0, 0.5, 0.1]});
  const [wx, wy] = off(x, y, a, 0, -0.2);
  cub(C.near, wx, wy, g, a, 0.99, 0.12, h, {side: 'conc', tint, st: [0, 0, 0.5, h / 2], et: [0, 0, 0.1, h / 2]});
  return true;
}

/**
 * A big interlocking concrete block, with its knobs on top.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {!Array<number>} tint
 */
function legoBlock(m, x, y, z, a, tint) {
  cub(m, x, y, z, a, 1.6, 0.8, 0.8, {side: 'conc', tint, st: [0, 0, 1, 0.5], et: [0, 0, 0.5, 0.5]});
  for (const u of [-0.4, 0.4]) {
    const [px, py] = off(x, y, a, u, 0);
    drum(m, [px, z + 0.8, py], 0.22, 0.2, 0.1, 8, 'conc', tint, 'conc');
  }
}

/**
 * A wall of interlocking blocks between heaps.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n Blocks in a row.
 * @param {number} rows
 * @return {boolean}
 */
function blockWall(x, y, a, n, rows) {
  if (!take(x, y, a, n * 1.6, 0.9)) {
    return false;
  }
  const g = foot(x, y, a, n * 1.6, 0.8);
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < n - (j % 2); k++) {
      const [px, py] = off(x, y, a, (k - (n - 1) / 2 + (j % 2) * 0.5) * 1.6, 0);
      legoBlock(MAIN, px, py, g + j * 0.8, a + (R() - 0.5) * 0.02, lin('#d6d2c8', 0.9 + R() * 0.12));
    }
  }
  return true;
}

/**
 * A heap of sand or gravel: a lumpy cone of rings, the grain tile going
 * four times round so it stays fine on a big heap.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 * @param {number=} stretch Longer along the angle by this factor.
 * @param {number=} a
 */
function pile(m, x, y, rad, h, hex, stretch = 1, a = 0) {
  const n = 16;
  const rings = 5;
  const g = groundAt(x, y) - 0.3;
  const wob = Array.from({length: n}, () => 0.9 + R() * 0.2);
  const P = (k, j) => {
    const f = j / rings;
    const rr = j === rings ? 0 : rad * (1 - f) * wob[k % n] * (0.96 + 0.08 * Math.sin(k * 2.3 + j));
    const t = (k / n) * TAU;
    const [px, py] = off(x, y, a, Math.cos(t) * rr * stretch, Math.sin(t) * rr);
    // a cone at the angle of repose, its crest a little rounded
    const up = j === rings ? 1 : Math.min(0.97, f * (1 + 0.15 * f));
    return [px, (j ? g : Math.min(g, groundAt(px, py) - 0.2)) + h * up, py];
  };
  const tint = lin(hex);
  for (let j = 0; j < rings; j++) {
    const t0 = j / rings;
    const t1 = (j + 1) / rings;
    const lo = 0.8 + 0.04 * j;
    const hi = lo + 0.04;
    for (let k = 0; k < n; k++) {
      const s0 = (k % 4) / 4;
      if (j === rings - 1) {
        poly(
          m,
          [P(k, j), P(k + 1, j), P(k, rings)],
          [uvIn('heap', s0, t0), uvIn('heap', s0 + 0.25, t0), uvIn('heap', s0 + 0.125, 1)],
          tint,
          [lo, lo, hi],
        );
        continue;
      }
      quadT(m, P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1), 'heap', tint, [lo, lo, hi, hi], [s0, t0, s0 + 0.25, t1]);
    }
  }
}

// ------------------------------------------------------------------ workers' things

/**
 * A wheelbarrow, its tub to tint.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the wheel points.
 * @param {string} hex
 */
function barrow(m, x, y, a, hex) {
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
function tool(m, a, b, kind) {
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
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall; the rack looks towards +v.
 * @return {boolean}
 */
function toolRack(x, y, a) {
  if (!take(x, y, a, 2.4, 0.8, {wall: 0.1})) {
    return false;
  }
  const m = C.near;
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
  if (take(bx, by, a, 1.6, 0.8, {wall: 0.1, loose: true})) {
    barrow(C.near, bx, by, a + 2.6, '#2a7a3a');
  }
  return true;
}

/**
 * A smoking shelter: a roof on posts, a bench, an ash stand, a bin, the
 * sign.
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the bench; it faces +v.
 * @return {boolean}
 */
function smokers(x, y, a) {
  if (!take(x, y, a, 3.2, 2.2, {wall: 0.3, loose: true})) {
    return false;
  }
  const m = C.near;
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const [u, v] of [
    [-1.5, -0.9],
    [1.5, -0.9],
    [-1.5, 0.9],
    [1.5, 0.9],
  ]) {
    rod(MAIN, Q(u, v, -0.1), Q(u, v, v < 0 ? 2.5 : 2.25), 0.1, 0.1, 4, 'steel', lin('#3a6a3a'));
    fileTrunk(...off(x, y, a, u, v), 0.12);
  }
  quadT(MAIN, Q(-1.7, -1.1, 2.55), Q(1.7, -1.1, 2.55), Q(1.7, 1.15, 2.25), Q(-1.7, 1.15, 2.25), 'corr', lin('#4a8a4a'), 0.95);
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
 * @param {number} x
 * @param {number} y
 * @param {number} a Along it; the door and window look towards +v.
 * @param {string} hex
 * @return {boolean}
 */
function container(x, y, a, hex) {
  if (!take(x, y, a, 6.1, 2.5, {wall: 0.3})) {
    return false;
  }
  const g = foot(x, y, a, 6, 2.4) + 0.15;
  cub(MAIN, x, y, g, a, 6.0, 2.4, 2.6, {side: 'corr', top: 'steel', tint: lin(hex), et: [0, 0, 0.5, 1]});
  for (const [u, v] of [
    [-2.9, -1.1],
    [2.9, -1.1],
    [2.9, 1.1],
    [-2.9, 1.1],
  ]) {
    const [px, py] = off(x, y, a, u, v);
    cub(MAIN, px, py, g - 0.15, a, 0.22, 0.22, 2.8, {side: 'iron'});
  }
  const Q = (u, h) => at3(x, y, a, u, 1.22, g + h);
  quadT(C.near, Q(-2.3, 1.0), Q(-0.7, 1.0), Q(-0.7, 2.0), Q(-2.3, 2.0), 'glass');
  quadT(C.near, Q(-2.38, 0.92), Q(-0.62, 0.92), Q(-0.62, 0.98), Q(-2.38, 0.98), 'iron');
  quadT(C.near, Q(1.0, 0.0), Q(2.0, 0.0), Q(2.0, 2.1), Q(1.0, 2.1), 'hutDoor', lin('#f0f0ec'));
  const [sx, sy] = off(x, y, a, 1.5, 1.6);
  cub(C.near, sx, sy, g - 0.2, a, 1.3, 0.7, 0.2, {side: 'checker', top: 'checker'});
  flood(C.near, Q(1.5, 2.4), a + Math.PI / 2, 0.3);
  return true;
}

/**
 * Gas bottles in a cage.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
function gasCage(x, y, a) {
  if (!take(x, y, a, 1.6, 0.8, {wall: 0.2})) {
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
    rod(C.near, Q(u, v, 0), Q(u, v, 1.8), 0.06, 0.06, 4, 'steel', grey);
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
      rod(C.near, Q(...p, h), Q(...q, h), 0.04, 0.04, 3, 'steel', grey);
    }
  }
  ['#8a8c90', '#c8281c', BLUE, '#8a8c90', '#3a7a3a', '#8a8c90'].forEach((hex, i) => {
    const p = Q(-0.55 + (i % 3) * 0.55, -0.15 + Math.floor(i / 3) * 0.3, 0);
    drum(C.near, p, 0.12, 0.12, 1.3, 8, 'barrel', lin(hex));
    drum(C.near, [p[0], p[1] + 1.3, p[2]], 0.12, 0.04, 0.15, 8, 'barrel', lin(hex), 'iron');
  });
  return true;
}

/**
 * A traffic cone.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 */
function cone(m, x, y) {
  const g = groundAt(x, y);
  cub(m, x, y, g, 0.3, 0.4, 0.4, 0.04, {side: 'plastic', tint: lin('#2a2a2a')});
  drum(m, [x, g + 0.04, y], 0.17, 0.03, 0.55, 8, 'plastic', lin(ORANGE));
  drum(m, [x, g + 0.25, y], 0.115, 0.08, 0.1, 8, 'plastic', lin('#ffffff'));
}

// ------------------------------------------------------------------ machines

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
 * @param {number} x
 * @param {number} y
 * @param {number} a The way it faces.
 * @return {boolean}
 */
function loader(x, y, a) {
  if (!take(x, y, a, 7.5, 2.8)) {
    return false;
  }
  const m = MAIN;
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
  PUFFS.push({x: sx, y: sy, z: g + 3.2, rise: 3, drift: [1.5, 0.8], spread: 0.25, rate: 0.35, hex: '#8a8680'});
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
 * @param {number} x
 * @param {number} y
 * @param {number} a The way it faces.
 * @return {boolean}
 */
function forklift(x, y, a) {
  if (!take(x, y, a, 3.6, 1.4)) {
    return false;
  }
  const m = C.near;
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
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the mouth looks.
 * @return {boolean}
 */
function siteMixer(x, y, a) {
  if (!take(x, y, a, 2.2, 1.6)) {
    return false;
  }
  const m = C.near;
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
  SPIN.push({m: d, pivot, speed: 1.6});
  const [mx, my] = off(x, y, a, 0.6, 0);
  PUFFS.push({x: mx, y: my, z: g + 1.5, rise: 0.8, drift: [0.4, 0.2], spread: 0.15, rate: 0.2, hex: '#d8d4cc'});
  pallet(...off(x, y, a, -0.2, -1.9), a, 'sacks', 1);
  const [hx, hy] = off(x, y, a, 0.4, 2.3);
  if (take(hx, hy, 0, 2.2, 2.2, {loose: true})) {
    const hg = groundAt(hx, hy);
    pile(C.near, hx, hy, 1.1, 0.7, '#d8c088', 1.2, a);
    tool(C.near, [hx + 0.2, hg + 0.5, hy - 0.1], [hx + 0.35, hg + 1.55, hy - 0.4], 'shovel');
  }
  const [bx, by] = off(x, y, a, 2.5, -0.6);
  if (take(bx, by, a, 1.6, 0.8, {loose: true})) {
    barrow(C.near, bx, by, a - 0.8, ORANGE);
  }
  return true;
}

/**
 * A pillar jib crane: a yellow column, an arm, a trolley, and its chain
 * swinging with a shaft ring on the hook.
 * @param {number} x
 * @param {number} y
 * @param {number} a The arm's direction.
 * @return {boolean}
 */
function jibCrane(x, y, a) {
  if (!take(x, y, 0, 1.2, 1.2)) {
    return false;
  }
  const g = groundAt(x, y);
  const tint = lin(YELLOW);
  const Q = (u, h) => at3(x, y, a, u, 0, g + h);
  cub(MAIN, x, y, g - 0.1, a, 1.2, 1.2, 0.4, {side: 'conc'});
  rod(MAIN, Q(0, 0.3), Q(0, 5.2), 0.45, 0.4, 8, 'steel', tint);
  cub(MAIN, ...off(x, y, a, 2.3, 0), g + 4.6, a, 5.0, 0.35, 0.45, {side: 'steel', tint});
  rod(MAIN, Q(0, 3.6), Q(2.5, 4.6), 0.15, 0.15, 4, 'steel', tint);
  cub(MAIN, ...off(x, y, a, 3.6, 0), g + 4.15, a, 0.6, 0.6, 0.45, {side: 'hazard', top: 'iron'});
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
  SWING.push({m: d, pivot, speed: 1.3, amp: 0.06, phase: R() * 6});
  hold(hx, hy, 0.8);
  fileTrunk(hx, hy, 0.7);
  return true;
}

// ------------------------------------------------------------------ ground

/**
 * A see-through mark on the ground: a tile laid as a rectangle, following
 * the land.
 * @param {string} tile
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number=} alpha
 */
function mark(tile, x, y, a, L, W, alpha = 1) {
  const n = Math.max(1, Math.ceil(L / 3));
  const k = Math.max(1, Math.ceil(W / 3));
  const r = GT[tile];
  const P = (i, j) => {
    const [px, py] = off(x, y, a, (i / n - 0.5) * L, (j / k - 0.5) * W);
    return [px, groundAt(px, py) + 0.09, py];
  };
  const U = (i, j) => [r[0] + (j / k) * (r[2] - r[0]), r[3] - (i / n) * (r[3] - r[1])];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < k; j++) {
      for (const [a0, b0] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        MARKS.p.push(...P(i + a0, j + b0));
        MARKS.u.push(...U(i + a0, j + b0));
        MARKS.c.push(1, 1, 1, alpha);
      }
    }
  }
}

/**
 * Tyre tracks along a line of map points.
 * @param {!Array<!Array<number>>} line
 * @param {number} w Gauge.
 * @param {number=} alpha
 */
function tracks(line, w, alpha = 0.8) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const a = Math.atan2(by - ay, bx - ax);
    const n = Math.ceil(len / 4);
    for (let k = 0; k < n; k++) {
      mark('tracks', ax + ((bx - ax) * (k + 0.5)) / n, ay + ((by - ay) * (k + 0.5)) / n, a, len / n + 0.05, w, alpha);
    }
  }
}

/**
 * The see-through marks as one mesh.
 * @param {!THREE.Texture} map
 * @return {!THREE.Mesh}
 */
function marks(map) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(MARKS.p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(MARKS.u, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(MARKS.c, 4));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    map,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * The puffs of steam, smoke and dust as one Points.
 * @return {!THREE.Points}
 */
function puffPoints() {
  const per = 8;
  const geo = new THREE.BufferGeometry();
  const col = [];
  for (const E of PUFFS) {
    const c = new THREE.Color(E.hex);
    for (let k = 0; k < per; k++) {
      col.push(c.r, c.g, c.b);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS.length * per * 3), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: puff(), size: 2.4, transparent: true, depthWrite: false, opacity: 0.6, vertexColors: true}),
  );
  p.frustumCulled = false;
  p.userData.per = per;
  return p;
}

// ------------------------------------------------------------------ yards

/**
 * The west yard: sand and gravel on pale packed ground, walls of big
 * blocks between the heaps, tyre tracks and puddles, a loader.
 */
function westYard() {
  const yard = [
    [1186, 1080],
    [1250, 1076],
    [1292, 1084],
    [1297, 1100],
    [1293, 1138],
    [1262, 1146],
    [1238, 1152],
    [1214, 1144],
    [1196, 1130],
    [1182, 1104],
  ];
  cover(GROUND, yard, 'sandGround', '#e4dccb', R, 3, 0.05);
  cover(
    GROUND,
    [
      [1290, 1086],
      [1339, 1083],
      [1366, 1090],
      [1363, 1110],
      [1288, 1100],
    ],
    'sandGround',
    '#d4d0c4',
    R,
    4,
    0.05,
  );
  // under the edge of the plant's apron a little, lower than it
  cover(
    GROUND,
    [
      [1361, 1163.6],
      [1496, 1181.6],
      [1494, 1195],
      [1477, 1196],
      [1477, 1189],
      [1468, 1191],
      [1467, 1194],
      [1447, 1192],
      [1373, 1182],
      [1374, 1178],
      [1369, 1177],
      [1368, 1181],
      [1352, 1179],
    ],
    'yardConc',
    '#cfccc4',
    R,
    3,
    0.05,
  );
  // the depot yard, from the edge of the plant's apron to the offices
  const depot = [
    [1545.07, 1150],
    [1544.8, 1147.8],
    [1552.2, 1144.9],
    [1551.7, 1143.6],
    [1566.4, 1137.7],
    [1567.4, 1140.2],
    [1582.8, 1134.2],
    [1598, 1129],
    [1604.4, 1135],
    [1604.4, 1141.7],
    [1607, 1150],
    [1606, 1158],
    [1602, 1170],
    [1601, 1182],
    [1594, 1181],
    [1547.9, 1195],
  ];
  cover(GROUND, depot, 'yardConc', '#cfccc4', R, 3, 0.05);
  blockWall(1225, 1098, 1.3, 7, 3);
  blockWall(1251, 1110, 1.2, 6, 3);
  blockWall(1202, 1122, 0.4, 6, 3);
  blockWall(1276, 1124, 0.2, 5, 2);
  loader(1226, 1139, -0.9);
  PUFFS.push({x: 1238, y: 1123, z: groundAt(1238, 1123) + 0.6, rise: 2, drift: [1, 0.5], spread: 0.6, rate: 0.2, hex: '#e0d8c0'});
  PUFFS.push({x: 1242, y: 1121, z: groundAt(1242, 1121) + 6.5, rise: -4, drift: [0.5, 0.3], spread: 0.5, rate: 0.3, hex: '#d8d0c0'});
  tracks(
    [
      [1240, 1148],
      [1232, 1132],
      [1222, 1116],
      [1218, 1100],
      [1226, 1086],
    ],
    2.1,
  );
  tracks(
    [
      [1236, 1146],
      [1246, 1128],
      [1258, 1118],
      [1278, 1112],
      [1292, 1118],
    ],
    2.1,
  );
  tracks(
    [
      [1205, 1135],
      [1220, 1128],
      [1240, 1130],
    ],
    2.1,
    0.6,
  );
  for (const [x, y, s, t] of [
    [1228, 1123, 5, 'puddle'],
    [1252, 1131, 3.5, 'puddle2'],
    [1213, 1112, 4, 'puddle2'],
    [1270, 1118, 3, 'puddle'],
  ]) {
    mark(t, x, y, R() * 3, s, s * 0.7);
  }
  for (const [x, y, s] of [
    [1222, 1104, 8],
    [1246, 1106, 7],
    [1258, 1124, 6],
    [1200, 1098, 7],
  ]) {
    mark('sand', x, y, R() * 3, s, s, 0.9);
  }
  signPost(MAIN, 1236, 1150, Math.PI * 0.75, 'signParents', 1.6, 0.8, 1.0, 2);
  for (const [x, y] of [
    [1280, 1124],
    [1282, 1123],
    [1284, 1122],
  ]) {
    if (take(x, y, 0, 0.5, 0.5, {loose: true})) {
      cone(C.near, x, y);
    }
  }
}

/**
 * The north yard between the long hall and the railway: rows of wall
 * panels on A-frames, stacks of slabs, small goods, rusty moulds, white
 * insulation, shaft rings by the jib crane, a lean-to for the rebar.
 */
function northYard() {
  const a = (96 * Math.PI) / 180;
  for (let v = 1104; v < 1136; v += 6.6) {
    aFrame(1318 + (v - 1104) * -0.1, v, a, 5.5);
  }
  for (let v = 1102; v < 1138; v += 4.6) {
    slabStack(1329 + (v - 1102) * -0.1, v, a, 4 + Math.floor(R() * 7), 4 + R() * 0.4, 2.4, R() < 0.4);
  }
  const goods = ['kerbs', 'blocks', 'pavers', 'foil', 'kerbs', 'pavers'];
  for (let v = 1108; v < 1140; v += 2.2) {
    for (const du of [0, 1.4]) {
      const kind = goods[Math.floor(R() * goods.length)];
      pallet(
        1338.5 + du + (v - 1108) * -0.1,
        v,
        a,
        kind,
        1 + Math.floor(R() * 2),
        lin(['#d4d0c8', '#b86a4a', '#7a7a80'][Math.floor(R() * 3)]),
      );
    }
  }
  for (let v = 1112; v < 1146; v += 5) {
    mould(1346.5 + (v - 1102) * -0.1, v, a, 4.4, 2.8, 1.4 + R() * 0.9);
  }
  // white insulation boards in foil
  for (let v = 1110; v < 1126; v += 6.5) {
    const x = 1355 + (v - 1110) * -0.1;
    if (take(x, v, a, 6, 2)) {
      cub(MAIN, x, v, foot(x, v, a, 6, 2), a, 6, 2, 1.2 + R() * 0.5, {side: 'foil', top: 'foilTop', st: [0, 0, 1, 0.5]});
    }
  }
  for (const [x, y] of [
    [1350, 1131],
    [1352.5, 1133.5],
    [1349.5, 1135],
    [1355, 1136],
  ]) {
    shaft(x, y, 0.85 + R() * 0.3, 1 + Math.floor(R() * 2));
  }
  jibCrane(1358.5, 1130, Math.PI * 1.05);
  pipes(1341, 1101.5, 0.1, 0.6, 3);
  pipes(1335, 1101, 0.1, 0.45, 3);
  skip(1340.6, 1146, 0.1, '#c8401c', 'scrap');
  rebarShed(1349, 1100);
  toolRack(1364.45, 1116, Math.atan2(-26, 3) + Math.PI);
  // the boneyard by the trees: old pallets, drums, broken pieces
  for (const [x, y] of [
    [1302, 1126],
    [1306, 1132],
    [1300, 1137],
  ]) {
    pallet(x, y, R() * 3, 'empty', 1);
  }
  barrels(1307, 1121, 4);
  for (const [x, y] of [
    [1303, 1118],
    [1309, 1138],
  ]) {
    const a2 = R() * 3;
    if (take(x, y, a2, 2.4, 1.2)) {
      cub(C.near, x, y, foot(x, y, a2, 2, 1) - 0.1, a2, 2.2, 1.0, 0.5, {side: 'conc', tint: lin('#b8b4aa')});
    }
  }
  tracks(
    [
      [1312, 1146],
      [1336, 1146],
      [1362, 1148],
    ],
    2.2,
    0.5,
  );
  mark('slurry', 1345, 1146, 0.3, 4, 3);
  mark('oil', 1340, 1100, 0, 1.5, 1.5);
  for (const [x, y, t, k] of [
    [1334, 1120, 'puddle', 3],
    [1311, 1110, 'puddle2', 3.5],
    [1352, 1128, 'dust', 6],
    [1323, 1132, 'cracks', 5],
  ]) {
    mark(t, x, y, R() * 3, k, k * 0.75);
  }
}

/**
 * A lean-to by the railway fence: a sloping roof on posts over racks of
 * reinforcing bars, mesh mats and a cage beside it.
 * @param {number} x
 * @param {number} y
 */
function rebarShed(x, y) {
  const a = (6 * Math.PI) / 180;
  if (!take(x, y, a, 15, 7, {loose: true})) {
    return;
  }
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const u of [-7.5, -2.5, 2.5, 7.5]) {
    for (const [v, h] of [
      [-3.2, 4.2],
      [3.2, 3.2],
    ]) {
      rod(MAIN, Q(u, v, -0.2), Q(u, v, h), 0.22, 0.22, 4, 'steel', lin(BLUE));
      fileTrunk(...off(x, y, a, u, v), 0.2);
    }
    rod(MAIN, Q(u, -3.3, 4.2), Q(u, 3.3, 3.2), 0.2, 0.2, 4, 'steel', lin(BLUE));
  }
  quadT(MAIN, Q(-8.2, -3.6, 4.35), Q(8.2, -3.6, 4.35), Q(8.2, 3.7, 3.25), Q(-8.2, 3.7, 3.25), 'corr', lin('#b8bcc0'), 0.95);
  quadT(MAIN, Q(8.2, -3.6, 4.35), Q(-8.2, -3.6, 4.35), Q(-8.2, -3.6, 1.2), Q(8.2, -3.6, 1.2), 'corr', lin('#a8acb0'), 0.8);
  // cantilever racks with bundles on their arms
  for (const u of [-6, -2, 2, 6]) {
    rod(C.near, Q(u, -2.6, 0), Q(u, -2.6, 2.6), 0.2, 0.2, 4, 'steel', lin(YELLOW));
    for (const h of [0.5, 1.3, 2.1]) {
      rod(C.near, Q(u, -2.6, h), Q(u, -0.6, h + 0.08), 0.1, 0.1, 4, 'steel', lin(YELLOW));
    }
  }
  for (const h of [0.6, 1.4, 2.2]) {
    for (const v of [-2.2, -1.7, -1.2]) {
      if (R() < 0.25) {
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const dv = (k - 1.5) * 0.07;
        const dh = h + 0.05 + (k % 2) * 0.05;
        rod(C.near, Q(-7.5, v + dv, dh), Q(7.5, v + dv, dh), 0.05, 0.05, 3, 'rebar');
      }
    }
  }
  // what lies in front of it: TAKEN already holds the shed, so place by hand
  const [mx, my] = off(x, y, a, -3, 1.8);
  go(mx, my);
  const mg = foot(mx, my, a, 5, 2.2);
  spacers(C.near, mx, my, mg, a, 5, 2, 0.12);
  cub(C.near, mx, my, mg + 0.12, a, 5, 2.15, 0.5, {side: 'mat', top: 'mat', st: [0, 0, 1, 0.5], et: [0, 0, 0.5, 0.5]});
  fileTrunk(mx - 1.2, my, 1.1);
  fileTrunk(mx + 1.2, my, 1.1);
}

/**
 * Under the west crane: rows of floor slabs and lattice girder slabs.
 */
function craneYard() {
  const a = (5.7 * Math.PI) / 180;
  for (const v of [1145.5, 1150.2, 1154.9]) {
    for (let u = 1300; u < 1360; u += 5.2 + R() * 1.5) {
      const L = 3.5 + R() * 1.4;
      slabStack(u + L / 2, v + (u - 1300) * 0.1, a, 2 + Math.floor(R() * 8), L, 1.8 + R() * 0.8, R() < 0.5);
    }
  }
  mark('dust', 1330, 1152, a, 12, 8, 0.7);
}

/**
 * The yard between the long hall and the batching plant, under the long
 * crane: the site office and the smokers by the hall, oil, formwork and
 * stairs along its wall; south of the mixers' run, beams, cages and a heap
 * of white chippings.
 */
function midYard() {
  const a = (6 * Math.PI) / 180;
  // along the long hall's south wall, west to east
  const h = Math.atan(0.1324);
  const W = (x, d) => [x, 1126 + (x - 1364) * 0.1324 + d];
  container(...W(1378, 3.2), h, BLUE);
  smokers(...W(1387.5, 3.4), h);
  toolRack(...W(1393.5, 0.9), h);
  gasCage(...W(1400, 1.1), h);
  for (let k = 0; k < 4; k++) {
    ibc(...W(1403.5 + k * 1.25, 1.5), h);
  }
  for (let k = 0; k < 3; k++) {
    pallet(...W(1410 + k * 1.3, 1.5), h, 'empty', 1);
  }
  formLean(...W(1420, 0.9), h, 6);
  for (let k = 0; k < 3; k++) {
    formStack(...W(1429 + k * 3.0, 3.2), h, 4 + Math.floor(R() * 6));
  }
  for (let k = 0; k < 3; k++) {
    stairs(...W(1443 + k * 3.0, 3.0), h + Math.PI);
  }
  cableDrum(...W(1454, 2.5), h, 0.9);
  cableDrum(...W(1456.5, 2.5), h, 0.7);
  barrels(...W(1459, 1.7), 5);
  for (let k = 0; k < 4; k++) {
    rebar(...W(1468, 2.2 + k * 1.0), h, 6, k % 2 === 0);
  }
  pallet(...W(1477, 1.8), h, 'sacks', 1);
  pallet(...W(1478.3, 1.8), h, 'sacks', 1);
  pallet(...W(1477.6, 3.1), h, 'sacks', 1);
  for (let x = 1372; x < 1494; x += 4) {
    mark('lineY', ...W(x + 2, 5.6), h, 4, 0.25, 0.9);
  }
  // two rows of stock between the walkway and the crane
  for (const d of [8.2, 12.2]) {
    for (let x = 1374; x < 1494; x += 4.6 + R() * 1.6) {
      const L = 3.4 + R() * 1.2;
      switch (Math.floor(R() * 5)) {
        case 0:
          formStack(...W(x, d), h, 3 + Math.floor(R() * 8));
          break;
        case 1:
          stairs(...W(x, d), h);
          break;
        default:
          slabStack(...W(x + L / 2, d), h, 2 + Math.floor(R() * 7), L, 1.9 + R() * 0.6, R() < 0.5);
      }
    }
  }
  // south of the run
  for (let k = 0; k < 3; k++) {
    rebar(1378 + k * 0.1, 1174.5 + k * 1.0, a, 5, true);
  }
  skip(1356, 1175.5, a, '#c8401c', 'rubble');
  for (let k = 0; k < 3; k++) {
    mats(1383 + k * 0.4, 1177.5 + k * 2.6, a);
  }
  for (let k = 0; k < 4; k++) {
    slabStack(1397 + k * 5.4, 1179 + k * 0.55, a, 3 + Math.floor(R() * 5), 4.2, 2.2, k % 2 === 1);
  }
  aFrame(1420, 1182, a, 6);
  if (take(1440, 1178, 0.1, 6.4, 5.4, {loose: true, wall: 0.4, gap: 0})) {
    pile(MAIN, 1440, 1178, 2.7, 1.8, '#ecebe6', 1.2, 0.1);
    fileTrunk(1440, 1178, 2.1);
    const hg = groundAt(1437.6, 1179.6);
    tool(C.near, [1437.6, hg + 0.8, 1179.6], [1437.1, hg + 1.8, 1180.2], 'shovel');
  }
  // long beams lying north to south on timbers
  for (let k = 0; k < 8; k++) {
    const x = 1443.5 + k * 2.1;
    const y = 1179.5 + k * 0.2;
    if (!take(x, y, a + Math.PI / 2, 11, 0.8)) {
      continue;
    }
    const g = foot(x, y, a + Math.PI / 2, 11, 0.7);
    spacers(C.near, x, y, g, a + Math.PI / 2, 11, 0.8, 0.14);
    cub(MAIN, x, y, g + 0.14, a + Math.PI / 2, 11, 0.5, 0.7, {
      side: 'conc',
      tint: lin('#e4e0d8', 0.95 + R() * 0.06),
      st: [0, 0, 1, 0.25],
      et: [0, 0, 0.3, 0.25],
    });
  }
  mark('dust', 1478, 1180, 0, 14, 10, 0.8);
  PUFFS.push({x: 1474, y: 1171, z: groundAt(1474, 1171) + 1.5, rise: 2.5, drift: [1.2, 0.6], spread: 0.8, rate: 0.18, hex: '#e4dcc8'});
  mark('spill', 1468, 1180, 0.4, 6, 5);
  for (const [x, y] of [
    [1397, 1157],
    [1425, 1157],
    [1506, 1158],
  ]) {
    mark('oil', x + 1, y, R() * 3, 2, 1.6, 0.8);
  }
  tracks(
    [
      [1380, 1166],
      [1430, 1170],
      [1475, 1172],
      [1510, 1168],
    ],
    2.0,
    0.55,
  );
  tracks(
    [
      [1366, 1160],
      [1400, 1163],
      [1440, 1166],
      [1470, 1166],
    ],
    2.3,
    0.35,
  );
  for (const [x, y, t, k] of [
    [1415, 1166, 'puddle', 4],
    [1452, 1171, 'puddle2', 3.5],
    [1488, 1168, 'puddle', 3],
    [1392, 1176, 'oil', 1.6],
    [1462, 1160, 'slurry', 4],
    [1405, 1150, 'dust', 8],
    [1445, 1158, 'cracks', 5],
    [1380, 1160, 'cracks', 5],
  ]) {
    mark(t, x, y, R() * 3, k, k * 0.75);
  }
  signPost(MAIN, 1366, 1166, Math.PI, 'signStock', 1.4, 0.7, 1.4, 2);
  steamVent(1380, 1181.9);
}

/**
 * A pipe from the curing chamber up the wall of a hall, its top bent, steam
 * coming out.
 * @param {number} x
 * @param {number} y
 */
function steamVent(x, y) {
  if (!take(x, y, 0, 0.6, 0.6, {wall: 0})) {
    return;
  }
  const g = groundAt(x, y);
  const grey = lin('#9a9a9e');
  rod(MAIN, [x, g, y], [x, g + 5.5, y], 0.35, 0.35, 8, 'steel', grey);
  rod(MAIN, [x, g + 5.5, y], [x + 0.5, g + 6.1, y - 0.3], 0.35, 0.3, 8, 'steel', grey);
  for (const h of [1, 3, 5]) {
    drum(MAIN, [x, g + h, y], 0.21, 0.21, 0.08, 8, 'iron');
  }
  PUFFS.push({x: x + 0.6, y: y - 0.4, z: g + 6.2, rise: 6, drift: [2.2, -1.4], spread: 0.4, rate: 0.28, hex: '#f4f4f4'});
}

/**
 * The depot yard: a grid of block pallets in foil and rows of paving,
 * kerbs and garden walls under the east crane, a forklift, the site mixer.
 */
function depotYard() {
  const a = (-15.5 * Math.PI) / 180;
  const F = (u, v) => off(1584, 1176, a, u, v);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4; j++) {
      for (const dv of [-0.55, 0.55]) {
        pallet(...F(-4 + i * 2.6, -4.5 + j * 3.0 + dv), a, 'foil', 1 + (R() < 0.7 ? 1 : 0));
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
      const [kd, hx] = R() < 0.3 ? kinds[Math.floor(R() * kinds.length)] : [kind, hex];
      pallet(...F(-22 + k * 1.35, -6 + row * 3), a, kd, 1 + (R() < 0.5 ? 1 : 0), lin(hx));
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 6; k++) {
      lStone(...F(13 + row * 1.6, -6 + k * 1.05), a + Math.PI / 2, 0.8 + row * 0.4);
    }
  }
  // under the crane: rows of paving, blocks and kerbs, aisles between
  const G = (u, v) => off(1574, 1157, a, u, v);
  for (const v of [-1.6, 1.6, 4.8]) {
    for (let u = -26; u < 28; u += 1.3) {
      if (Math.abs(((u + 26) % 9.1) - 8.4) < 0.7) {
        continue;
      }
      const [kd, hx] = kinds[Math.floor(R() * kinds.length)];
      pallet(...G(u, v), a, kd, 1 + (R() < 0.6 ? 1 : 0), lin(hx));
    }
  }
  forklift(...F(-5.5, 8.5), a + Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    pipes(...F(10 + k * 3.2, 9), a + Math.PI / 2, 0.5, 3);
  }
  siteMixer(1538, 1172, a + Math.PI);
  for (const [u, v] of [
    [-8, 9.5],
    [-11, 9.5],
  ]) {
    pallet(...F(u, v), a, 'empty', 1);
  }
  mark('dust', ...F(-12, 0), a, 18, 10, 0.6);
  tracks(
    [
      [1520, 1188],
      [1556, 1180],
      [1600, 1168],
      [1612, 1158],
    ],
    1.6,
    0.5,
  );
  mark('slurry', 1536, 1170, 0.5, 4, 4);
  for (const [x, y, t, k] of [
    [1572, 1148, 'puddle2', 3.5],
    [1595, 1162, 'puddle', 3],
    [1560, 1186, 'oil', 1.5],
    [1576, 1185, 'oil', 1.2],
    [1588, 1150, 'cracks', 5],
    [1530, 1180, 'dust', 7],
  ]) {
    mark(t, x, y, R() * 3, k, k * 0.75);
  }
}

/**
 * The drive in from the street: the gate, the weighbridge and its hut,
 * the barrier, signs, a sample garden of Röckelein's paving.
 */
function gate() {
  // the weighbridge on the drive along the east crane, the hut beside it
  const a = Math.atan2(1161 - 1144, 1520 - 1579);
  const wx = 1556;
  const wy = 1150.6;
  const L = 16;
  const W = 3.3;
  const z = Math.max(...[-1, 0, 1].map(k => groundAt(...off(wx, wy, a, (k * L) / 2, 0)))) + 0.07;
  cub(MAIN, wx, wy, z - 0.37, a, L, W, 0.37, {side: 'conc', top: 'checker', st: [0, 0, 1, 0.1]});
  for (const s of [-1, 1]) {
    const [rx, ry] = off(wx, wy, a, s * (L / 2 + 0.8), 0);
    const Q = (u, v, h) => at3(rx, ry, a, u, v, h);
    const lo = groundAt(rx, ry) + 0.02;
    quadT(MAIN, Q(-s * 0.8, -W / 2, z), Q(-s * 0.8, W / 2, z), Q(s * 0.8, W / 2, lo), Q(s * 0.8, -W / 2, lo), 'checker', WHITE, 0.9);
  }
  for (let k = -4; k <= 4; k++) {
    hold(...off(wx, wy, a, k * 2, 0), 1.6);
  }
  // the hut beside it
  const [hx, hy] = off(wx, wy, a, -2, -W / 2 - 2.2);
  if (take(hx, hy, a, 3.2, 2.6, {wall: 0.3})) {
    const g = foot(hx, hy, a, 3, 2.5) + 0.1;
    cub(MAIN, hx, hy, g, a, 3.0, 2.4, 2.6, {side: 'hutWin', end: 'hutDoor', top: 'steel', tint: lin('#e8e4dc')});
    const Q = (u, v, h) => at3(hx, hy, a, u, v, g + h);
    quadT(MAIN, Q(-1.8, -1.5, 2.95), Q(1.8, -1.5, 2.95), Q(1.8, 1.6, 2.6), Q(-1.8, 1.6, 2.6), 'corr', lin(BLUE), 0.95);
    signPost(MAIN, ...off(hx, hy, a, 0, 1.25), a + Math.PI / 2, 'signWaage', 1.6, 0.8, 2.75, 0);
    flood(MAIN, Q(1.2, 1.4, 2.5), a + Math.PI / 2, 0.3);
  }
  signPost(MAIN, ...off(wx, wy, a, L / 2 + 1, -W / 2 - 0.9), a + Math.PI, 'display', 1.6, 0.4, 2.2, 2);
  const [bx, by] = off(wx, wy, a, -L / 2 - 1.5, -W / 2 - 0.6);
  if (take(bx, by, 0, 0.6, 0.6, {wall: 0.2})) {
    const g = groundAt(bx, by);
    cub(MAIN, bx, by, g, a, 0.4, 0.4, 1.1, {side: 'steel', tint: lin('#f0f0ec')});
    // the boom stands up: open
    rod(MAIN, [bx, g + 1.0, by], [bx + 0.3, g + 5.0, by + 0.2], 0.1, 0.08, 4, 'redWhite');
  }
  signPost(MAIN, 1604, 1131.5, -Math.PI * 0.75, 'signSpeed', 0.7, 0.7, 1.6);
  signPost(MAIN, 1611.5, 1123.5, -Math.PI * 0.75, 'signSafety', 1.2, 1.2, 1.0, 2);
  signPost(MAIN, 1611, 1110.5, -Math.PI * 0.75, 'signGate', 3.2, 0.8, 2.2, 2);
  // the gate: two sliding wings pushed open beside their posts
  const ga = Math.atan2(1113 - 1128, 1622 - 1607);
  for (const s of [-1, 1]) {
    const [px, py] = off(1619, 1116, ga, 0, s * 4.4);
    if (!take(px, py, 0, 0.5, 0.5, {wall: 0})) {
      continue;
    }
    const g = groundAt(px, py);
    const blue = lin(BLUE);
    cub(MAIN, px, py, g - 0.1, ga, 0.3, 0.3, 2.4, {side: 'steel', tint: blue});
    flood(MAIN, [px, g + 2.45, py], ga + Math.PI / 2, 0.3);
    const L2 = 4;
    const wa = ga + (s * Math.PI) / 2;
    const Q = (u, h) => at3(px, py, wa, 0.3 + u, 0, g + h);
    rod(MAIN, Q(0, 0.15), Q(L2, 0.15), 0.08, 0.08, 4, 'steel', blue);
    rod(MAIN, Q(0, 1.9), Q(L2, 1.9), 0.08, 0.08, 4, 'steel', blue);
    for (let k = 0; k <= 16; k++) {
      rod(MAIN, Q((k * L2) / 16, 0.15), Q((k * L2) / 16, 1.95), 0.035, 0.035, 3, 'steel', blue);
    }
    for (const u of [0.3, 0.3 + L2 / 2, 0.3 + L2]) {
      const [tx, ty] = off(px, py, wa, u, 0);
      hold(tx, ty, 0.3);
      fileTrunk(tx, ty, 0.25);
    }
  }
  // the paved square by the street, Röckelein's own stones
  cover(
    GROUND,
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
    R,
    1.6,
    0.05,
  );
  sampleGarden(1603, 1113, -0.05);
}

/**
 * A little garden of Röckelein's paving and walls by the street: squares
 * of paving, a curved wall of blocks.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 */
function sampleGarden(x, y, a) {
  if (!take(x, y, a, 9, 6, {wall: 0.3, loose: true})) {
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
    cub(C.near, px, py, z - 0.4, a, 2.6, 2.4, 0.4, {side: 'conc', noTop: true, st: [0, 0, 1, 0.2]});
    // the top in squares, so the stones keep their size
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const Q = (di, dj) => at3(px, py, a, -1.3 + ((i + di) * 2.6) / 3, -1.2 + ((j + dj) * 2.4) / 3, z);
        quadT(C.near, Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1), 'paversTop', lin(hex), 1);
      }
    }
  }
  for (let k = 0; k < 9; k++) {
    const t = -0.9 + (k / 8) * 1.8;
    const [px, py] = off(x, y, a, Math.sin(t) * 4.6, -Math.cos(t) * 2.5 - 0.3);
    cub(MAIN, px, py, g - 0.1, a + t, 1.0, 0.3, 0.7, {side: 'blocks', top: 'conc', tint: lin('#c8b8a0'), st: [0, 0, 0.5, 0.4]});
    fileTrunk(px, py, 0.4);
  }
}

/**
 * The south yard by the field: slab stacks, cages and moulds under the
 * fourth crane of the photo.
 */
function southYard() {
  const a = (6 * Math.PI) / 180;
  for (const v of [1234, 1240]) {
    for (let u = 1300; u < 1352; u += 5 + R() * 1.5) {
      if (R() < 0.15) {
        continue;
      }
      slabStack(
        u,
        v + (u - 1300) * 0.1 + (R() - 0.5) * 0.6,
        a + (R() - 0.5) * 0.05,
        2 + Math.floor(R() * 6),
        3.6 + R() * 1.2,
        2 + R() * 0.5,
        R() < 0.5,
      );
    }
  }
  for (let u = 1300; u < 1340; u += 6 + R() * 3) {
    rebar(u, 1246.5 + (u - 1300) * 0.1 + (R() - 0.5), a + (R() - 0.5) * 0.08, 5 + R() * 2, true);
  }
  for (let u = 1302; u < 1350; u += 5.2 + R() * 1.6) {
    if (R() < 0.2) {
      continue;
    }
    mould(u, 1252 + (u - 1300) * 0.1 + (R() - 0.5) * 0.8, a + (R() - 0.5) * 0.06, 3.8 + R() * 1.4, 2.2 + R() * 0.8, 1.0 + R() * 0.9);
  }
  cover(
    GROUND,
    [
      [1283, 1222],
      [1294, 1222],
      [1336, 1226],
      [1347, 1221],
      [1357, 1222.5],
      [1357, 1231],
      [1355.5, 1245],
      [1355, 1264],
      [1292, 1259.5],
      [1284, 1240],
    ],
    'yardConc',
    '#c8c5bc',
    R,
    3,
    0.05,
  );
  for (let k = 0; k < 3; k++) {
    pipes(1294 + k * 3.4, 1228.5, a + Math.PI / 2, 0.55 + k * 0.1, 3);
  }
  skip(1350, 1258, a, '#2a5ab0', 'rubble');
  if (take(1306, 1258, a, 1.6, 0.8, {loose: true})) {
    barrow(C.near, 1306, 1258, a + 0.4, '#c8401c');
  }
  mark('dust', 1325, 1243, a, 30, 14, 0.5);
  for (const [x, y, t, k] of [
    [1318, 1250, 'puddle', 4],
    [1340, 1236, 'puddle2', 3],
    [1300, 1244, 'oil', 1.5],
  ]) {
    mark(t, x, y, R() * 3, k, k * 0.7);
  }
  tracks(
    [
      [1290, 1226],
      [1330, 1229],
      [1356, 1236],
    ],
    2.2,
    0.5,
  );
}

/**
 * Light masts over the heaps and the north yard, where the plant has none.
 */
function masts() {
  for (const [x, y, a, n] of [
    [1240, 1138, -2.2, 3],
    [1312, 1100, 0.6, 2],
  ]) {
    if (!take(x, y, 0, 1.0, 1.0)) {
      continue;
    }
    const g = groundAt(x, y);
    cub(MAIN, x, y, g - 0.2, 0, 0.9, 0.9, 0.5, {side: 'conc'});
    rod(MAIN, [x, g + 0.3, y], [x, g + 14, y], 0.4, 0.22, 6, 'steel', lin('#9a9ca0'));
    const c = Math.cos(a);
    const s = Math.sin(a);
    rod(MAIN, [x - s * 1.4, g + 13.6, y + c * 1.4], [x + s * 1.4, g + 13.6, y - c * 1.4], 0.12, 0.12, 4, 'iron');
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0 : (k / (n - 1) - 0.5) * 2.4;
      flood(MAIN, [x - s * t + c * 0.3, g + 13.3, y + c * t + s * 0.3], a, 0.6);
    }
  }
}
