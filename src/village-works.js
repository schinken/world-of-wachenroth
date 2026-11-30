/**
 * @fileoverview Röckelein Baustoffwerk and Werkshof on Kaspar-Röckelein-
 * Straße, the concrete works east of the village, as goblin engineering:
 * long halls of corrugated iron with the blue band under the eaves, the
 * white mixing tower with the red R, two slim blue silos on riveted legs,
 * the belt that carries sand and gravel up to the tower, gantry cranes on
 * rows of concrete pillars, bunkers and heaps of aggregate, stacks of
 * slabs, blocks, pipes and wall panels, and the offices by the gate.
 *
 * Where things stand comes from the LoD2 buildings, the surface model
 * (DOM20) and the aerial photo of the Bayerische Vermessungsverwaltung
 * (www.geodaten.bayern.de, CC BY 4.0); what the photo cannot tell is made
 * up.
 */

import {MAP} from '../map.js';
import {GLOW, WHITE, drum, lin, list, poly, quadT, rod, uvIn} from './house-mesh.js';
import {at, bar, block, cover, extent, flat, frame, gable, gableZ, groundRange, heap, local, outline, pairs, sign, TAU, vary, wall} from './village-kit.js';
import {fileTrunk, groundAt, pip} from './world.js';

// Röckelein's blue, the white of its halls, the grey of the concrete.
const BLUE = '#2a5ab0';
const SILO = '#2a6ad0';
const HALL = '#e8e8e2';
const ROOF = {l: '#e4e4dc', g: '#a4a6a2', w: '#f4f4ee', r: '#9a5444', b: '#7a5a48', d: '#6a6a6a', o: '#b07050'};

/**
 * The buildings of the works, by a point inside each, and what they are.
 * Kinds: hall, tower, office, open (a roof on posts).
 */
export const WORKS = [
  {at: [1380.5, 1114.8], kind: 'hall', skylights: 4, sign: [1430, 1090]},
  {at: [1302.5, 1192.5], kind: 'hall', skylights: 3},
  {at: [1283.3, 1186.5], kind: 'tower', top: 20, silos: [[1277.6, 1184.8], [1283.8, 1185.6]]},
  {at: [1337.2, 1190], kind: 'open'},
  {at: [1377.2, 1205], kind: 'hall', skylights: 0},
  {at: [1491, 1240], kind: 'tower', top: 21.5, logo: true},
  {at: [1481.9, 1242.5], kind: 'hall'},
  {at: [1408.8, 1261.8], kind: 'hall', skylights: 2},
  {at: [1466.8, 1275.6], kind: 'hall'},
  {at: [1484.5, 1271.3], kind: 'hall'},
  {at: [1550.7, 1212.3], kind: 'hall', skylights: 3},
  {at: [1595.8, 1223.4], kind: 'hall'},
  {at: [1623, 1206.8], kind: 'hall'},
  {at: [1614.2, 1210.7], kind: 'open'},
  {at: [1514.6, 1144.5], kind: 'office', sign: 'signDepot', front: [1515, 1165]},
  {at: [1503.2, 1141.8], kind: 'hall'},
  {at: [1531.5, 1130.3], kind: 'hall'},
  {at: [1525.3, 1130.3], kind: 'open'},
  {at: [1571.2, 1129.2], kind: 'office', sign: 'signWorks', front: [1585, 1150]},
  {at: [1608.1, 1173.7], kind: 'hall'},
  {at: [1613.3, 1182.6], kind: 'hall'},
  {at: [1628.8, 1198.8], kind: 'hall'},
  {at: [1637.3, 1184.2], kind: 'hall'},
  {at: [1610.2, 1176.5], kind: 'hall'},
  {at: [1626.8, 1162.8], kind: 'hall'},
];

// The batching plant round the tower, higher than the hall it stands in
// (LoD2): corners and height.
const PLANT = [
  [[1459.6, 1208.7], [1460.3, 1203.5], [1461.1, 1197.8], [1481.4, 1200.4], [1479.8, 1211.3]].reverse(),
  [[1465.5, 1232.9], [1467.2, 1220.8], [1486.3, 1223.2], [1484.7, 1234.2]].reverse(),
  [[1487, 1217.9], [1487.6, 1210.5], [1488.7, 1210.7], [1489.5, 1218.3], [1490.7, 1223.4], [1492.4, 1222.8], [1494.5, 1229.7], [1494.7, 1234.3], [1486.7, 1234.5]].reverse(),
];
const PLANT_TOP = [13.9, 12.8, 13.1];

// The two blue silos by the tower (DOM: about 30 m high).
const SILOS = [[1492.6, 1224.3, 2.0, 29], [1492.9, 1228.2, 2.0, 30]];

// The belt from the hopper up into the tower (DOM: 17.7 m where it enters).
const BELTS = [[1484.4, 1192.5, 1.2, 1489.9, 1232.6, 17.6], [1495.5, 1232, 11, 1512, 1224.5, 9.5]];

// Gantry cranes: two runways (a, b) of pillars, their height, and the
// stretch the bridge rides along.
const GANTRIES = [
  {a: [[1296, 1136.5], [1361, 1143]], b: [[1294, 1157], [1359, 1163.5]], h: 7.5},
  {a: [[1365, 1150], [1500, 1164]], b: [[1362, 1172], [1497, 1186]], h: 7.6},
  {a: [[1540, 1150], [1604, 1132]], b: [[1546, 1171], [1610, 1153]], h: 7.4},
];

// Heaps of sand and gravel on the west yard (DOM: low and wide, 2 to 4 m),
// a bunker of four bays by the belt.
const HEAPS = [
  [1192, 1086, 9, 5.2, '#d8c088', 1.3, 0.3],
  [1214, 1104, 10, 5.8, '#a8a49c', 1.2, -0.2],
  [1188, 1114, 8, 4.6, '#e0d4b8', 1.1, 0.8],
  [1236, 1092, 8, 4.8, '#c89a68', 1.4, 0.1],
  [1240, 1120, 9, 6.0, '#b8b4ac', 1.2, 0.5],
  [1262, 1100, 7, 4.2, '#d8c088', 1.3, -0.4],
  [1266, 1136, 6.5, 3.8, '#e8e4dc', 1.1, 0.2],
];
// A stacker belt that tips gravel onto the biggest heap.
const STACKER = [1258, 1132, 0.6, 1242, 1121, 7.6];
// Where odds and ends pile up: rebar, pallets, barrels, cable drums,
// crates; a point and how many.
const CLUTTER = [
  [1358, 1104, 5], [1402, 1176, 4], [1436, 1180, 5], [1466, 1184, 3],
  [1540, 1172, 5], [1602, 1192, 4], [1296, 1168, 4], [1322, 1172, 3], [1508, 1200, 4],
];

// Concrete aprons over the busiest yards: by the long hall, round the tower,
// west of the long hall.
const APRONS = [
  [[1365, 1127], [1500, 1145.5], [1496, 1182], [1361, 1164]],
  [[1497, 1146], [1545, 1141], [1552, 1252], [1496, 1254]],
  [[1288, 1100], [1363, 1110], [1361, 1164], [1286, 1160]],
];
const BUNKER = {x: 1462, y: 1166, w: 6.4, d: 7, n: 4, colors: ['#e0c080', '#a8a49c', '#ece8e0', '#c89060']};

/**
 * Builds the works into a site's lists.
 * @param {!Object} s The site: main, detail, ground lists.
 * @param {{own: function(!Object, number), grow: function(number, number, number, number), keepDoor: function(!Array<number>, !Array<number>), r: function(): number}} ctx
 * @return {!Array<!Array<!Array<number>>>} The yards, to pave.
 */
export function buildWorks(s, ctx) {
  const {r} = ctx;
  for (const w of WORKS) {
    const b = MAP.buildings.find(o => pip(w.at[0], w.at[1], o.p) && o.claimed && !o.built);
    if (!b) {
      continue;
    }
    b.built = true;
    switch (w.kind) {
      case 'tower':
        tower(s, b, w, r, ctx);
        break;
      case 'office':
        office(s, b, w, r, ctx);
        break;
      case 'open':
        shelter(s, b, r, ctx);
        break;
      default:
        hall(s, b, w, r, ctx);
    }
  }
  PLANT.forEach((q, i) => plantBlock(s, q, PLANT_TOP[i], r));
  for (const [x, y, rad, h] of SILOS) {
    silo(s, x, y, rad, h);
  }
  for (const [ax, ay, az, bx, by, bz] of [...BELTS, STACKER]) {
    belt(s, [ax, groundAt(ax, ay) + az, ay], [bx, groundAt(bx, by) + bz, by]);
  }
  for (const G of GANTRIES) {
    gantry(s, G, r);
  }
  for (const [x, y, rad, h, hex, st, a] of HEAPS) {
    heap(s.main, x, y, rad, h, hex, r, st, a);
    fileTrunk(x, y, rad * 0.8);
  }
  bunker(s, r);
  stockyard(s, r);
  pylon(s, 1594, 1126.5, -0.8);
  for (const [x, y, n] of CLUTTER) {
    clutter(s, x, y, n, r);
  }
  for (const q of APRONS) {
    cover(s.ground, q, 'yardConc', '#c4c2bc', r, 5, 0.06);
  }
  const yard = MAP.areas.find(a => a.k === 'ind' && pip(1385, 1155, a.p));
  return yard ? [pairs(yard.p)] : [];
}

// ------------------------------------------------------------------ halls

/**
 * A hall of the works: concrete below, corrugated iron above with a band
 * of windows, the blue band under the eaves and blue iron at the corners,
 * gates to the yard, a roof of grey or white sheets with skylights.
 * @param {!Object} s
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function hall(s, b, w, r, ctx) {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const base = hi;
  const e = base + Math.max(2.4, b.h || 4);
  const complex = q.length > 6;
  const F = frame(...centre(q), b.dir !== undefined ? b.dir : longestDir(q));
  const ext = extent(F, q);
  const gabled = b.r === 'g' && !complex;
  const rise = gabled ? Math.max(0.6, b.t || 1) : 0;
  const top = gabled ? (x, y) => gableZ(F, ext, e, rise, x, y) : () => e + 0.5;
  const big = b.a > 600;
  const qs = gabled ? splitQ(q, F, (ext[1] + ext[3]) / 2) : q;
  const wallHex = big ? HALL : '#d8d4cc';
  for (let i = 0; i < qs.length; i++) {
    const A = qs[i];
    const B = qs[(i + 1) % qs.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const gates = big && len > 14;
    wall(s.main, A, B, base, top(...A), top(...B), 3, 1.5, (c, k, nc) => {
      const z = base + k * 1.5;
      if (gates && c % 4 === 1 && c < nc - 1 && k < 3) {
        return ['gate', k / 3, (k + 1) / 3];
      }
      if (k < 2) {
        return ['conc', k / 2, (k + 1) / 2];
      }
      if (big && k === 2 && c % 2 === 0) {
        return 'bandWin';
      }
      return z >= e - 0.05 ? 'corr' : ['corr', (k % 2) / 2, (k % 2 + 1) / 2];
    }, lin(wallHex));
    // the blue band under the eaves, following the top of the wall
    band(s.main, A, B, top(...A), top(...B), big ? 1.0 : 0.6);
  }
  // blue iron at the corners and pilasters along the walls, gate lamps and
  // a pipe along the big walls
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const n = [d[1], -d[0]];
    const P = (t, out, z) => [A[0] + d[0] * t + n[0] * out, z, A[1] + d[1] * t + n[1] * out];
    const np = Math.max(1, Math.round(len / 6));
    for (let k = 0; k < np; k++) {
      const t = (len * k) / np;
      const [x, , y] = P(t, 0, 0);
      bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, top(x, y) + 0.05, y], k ? 0.3 : 0.45, 'iron', lin(BLUE));
      if (k) {
        block(s.detail, x + n[0] * 0.12, y + n[1] * 0.12, groundAt(x, y) - 0.1, 0.3, 0.35, 0.2, Math.atan2(d[1], d[0]), 'ironBand');
      }
    }
    if (big && len > 14) {
      const nc = Math.max(1, Math.round(len / 3));
      for (let c = 1; c < nc - 1; c += 4) {
        lamp(s.detail, P(((c + 0.5) * len) / nc, 0.1, base + 4.9), n);
      }
      bar(s.detail, P(0.3, 0.25, base + 3.4), P(len - 0.3, 0.25, base + 3.4), 0.22, 'iron', lin('#7a726a'), 6);
    }
  }
  const roofHex = ROOF[b.c] || ROOF.l;
  if (gabled) {
    const R = gable(s.main, F, ext, e, rise, 0.5, 'roofSheet', roofHex, r, {cell: 4});
    bar(s.main, [R.R0[0], R.R0[1] + 0.1, R.R0[2]], [R.R1[0], R.R1[1] + 0.1, R.R1[2]], 0.35, 'iron', lin(BLUE));
    skylights(s, F, ext, e, rise, w.skylights || 0);
  } else {
    flat(s.main, q, e + 0.3, 'roofSheet', roofHex, r, 4, 0.85);
    // skylight domes in rows on the big flat roofs
    if (w.skylights) {
      const [u0, v0, u1, v1] = ext;
      for (let u = u0 + 6; u < u1 - 4; u += 9) {
        for (let v = v0 + 5; v < v1 - 3; v += 8) {
          const [x, y] = mapOf(F, u, v);
          if (pip(x, y, b.p)) {
            block(s.main, x, y, e + 0.3, 1.2, 0.25, 0.8, angleOf(F), 'skylight', WHITE, 'skylight');
          }
        }
      }
    }
  }
  // vents and a stack or two on the big halls, the goblin way
  if (big) {
    for (let k = 0; k < Math.min(3, Math.floor(b.a / 1500)); k++) {
      const [x, y] = mapOf(F, ext[0] + (ext[2] - ext[0]) * (0.2 + 0.3 * k), ext[1] + (ext[3] - ext[1]) * 0.3);
      if (pip(x, y, b.p)) {
        stack(s, x, y, top(x, y) - 0.3, 3 + r() * 2, r);
      }
    }
  }
  if (w.sign) {
    const E = facingEdge(q, w.sign);
    const mid = E.len / 2;
    sign(s.main, along(E, mid, 0.15, e - 2.2), E.n, Math.min(16, E.len - 4), Math.min(16, E.len - 4) / 8, 'signWorks', 0.16);
    sign(s.main, along(E, mid - Math.min(16, E.len - 4) / 2 - 2.2, 0.15, e - 2.2), E.n, 3, 3, 'logoR', 0.16);
  }
  ctx.own(b, gabled ? e + rise : e + 0.5);
}

/**
 * A lamp on an iron bracket over a gate, its glass glowing.
 * @param {!Object} m
 * @param {!Array<number>} p At the wall.
 * @param {!Array<number>} n Outward map normal.
 */
function lamp(m, p, n) {
  const q = [p[0] + n[0] * 0.8, p[1] - 0.1, p[2] + n[1] * 0.8];
  bar(m, [p[0], p[1] + 0.25, p[2]], [q[0], q[1] + 0.25, q[2]], 0.08, 'dark');
  rod(m, [q[0], q[1] - 0.25, q[2]], [q[0], q[1] + 0.2, q[2]], 0.5, 0.15, 6, 'iron', lin('#3a3c44'));
  rod(m, [q[0], q[1] - 0.35, q[2]], [q[0], q[1] - 0.22, q[2]], 0.3, 0.3, 6, 'white', lin('#ffd080'), 1, 0);
  quadT(m, [q[0] - 0.15, q[1] - 0.36, q[2]], [q[0] + 0.15, q[1] - 0.36, q[2]], [q[0] + 0.15, q[1] - 0.36, q[2] + 0.15], [q[0] - 0.15, q[1] - 0.36, q[2] + 0.15], 'white', lin('#ffc860'), GLOW);
}

/**
 * The blue band at the top of a wall: a strip of blue iron.
 * @param {!Object} m
 * @param {!Array<number>} A
 * @param {!Array<number>} B
 * @param {number} zA
 * @param {number} zB
 * @param {number} h
 */
function band(m, A, B, zA, zB, h) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const nx = (B[1] - A[1]) / len;
  const ny = -(B[0] - A[0]) / len;
  const o = 0.08;
  const n = Math.max(1, Math.round(len / 4));
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    const P = (t, dz) => [A[0] + (B[0] - A[0]) * t + nx * o, zA + (zB - zA) * t + dz, A[1] + (B[1] - A[1]) * t + ny * o];
    quadT(m, P(t0, -h), P(t1, -h), P(t1, 0.05), P(t0, 0.05), 'corr', lin(BLUE), 0.95, [0, 0, 1, 0.5]);
  }
}

/**
 * Glazed strips down both slopes of a gable roof.
 * @param {!Object} s
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e
 * @param {number} rise
 * @param {number} n
 */
function skylights(s, F, ext, e, rise, n) {
  const [u0, v0, u1, v1] = ext;
  const vm = (v0 + v1) / 2;
  const half = (v1 - v0) / 2;
  const z = v => e + rise * (1 - Math.abs(v - vm) / half) + 0.18;
  const step = (u1 - u0) / (n + 1);
  for (let k = 1; k <= n; k++) {
    const uc = u0 + step * k;
    const ua = uc - step * 0.32;
    const ub = uc + step * 0.32;
    for (const side of [-1, 1]) {
      const va = vm + side * half * 0.15;
      const vb = vm + side * half * 0.55;
      const pts = [at(F, ua, vb, z(vb)), at(F, ub, vb, z(vb)), at(F, ub, va, z(va)), at(F, ua, va, z(va))];
      quadT(s.main, ...(side < 0 ? pts : [pts[1], pts[0], pts[3], pts[2]]), 'skylight', WHITE, 1.05, [0, 0, 1, 1]);
    }
  }
}

/**
 * A riveted iron stack on a roof, with a cap.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} z Foot.
 * @param {number} h
 * @param {function(): number} r
 */
function stack(s, x, y, z, h, r) {
  rod(s.main, [x, z, y], [x, z + h, y], 0.7, 0.6, 8, 'iron', lin('#6a625c'));
  rod(s.main, [x, z + h, y], [x, z + h + 0.5, y], 0.9, 0.2, 8, 'iron', lin('#3a3634'));
  for (const f of [0.3, 0.7]) {
    rod(s.detail, [x, z + h * f, y], [x, z + h * f + 0.2, y], 0.8, 0.8, 8, 'ironBand');
  }
  STEAM.push([x, z + h + 0.6, y]);
}

/** Where steam rises: scene points. */
export const STEAM = [];

/**
 * A higher block of the batching plant: corrugated iron to its top, the
 * blue band, a flat roof.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} q
 * @param {number} h
 * @param {function(): number} r
 */
function plantBlock(s, q, h, r) {
  const [, hi] = groundRange(q);
  const z = hi + h;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    wall(s.main, A, B, hi + 8, z, z, 3, 1.5, (c, k) => (k === 1 && c % 2 ? 'bandWin' : ['corr', (k % 2) / 2, (k % 2 + 1) / 2]), lin('#dcdcd6'));
    band(s.main, A, B, z, z, 0.9);
  }
  flat(s.main, q, z, 'roofSheet', '#9a9c98', r, 4, 0.85);
}

// ------------------------------------------------------------------ tower

/**
 * A tower of the plant: white corrugated iron in riveted iron bands, a
 * lean-to roof, a catwalk round the top, Röckelein's red R high up, a
 * steaming stack and a great cog. The west tower carries two silo heads.
 * @param {!Object} s
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function tower(s, b, w, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + w.top;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    wall(s.main, A, B, hi + 8, z, z, 3, 3, (c, k) => (k % 3 === 1 && c % 2 ? ['bandWin', 0, 1] : 'corr'), lin('#f0f0ea'));
    band(s.main, A, B, z, z, 1.2);
    // riveted bands round the tower every 4.5 m
    for (let h = hi + 9; h < z - 1; h += 4.5) {
      band2(s.main, A, B, h);
    }
  }
  for (const [x, y] of q) {
    bar(s.main, [x, hi + 8, y], [x, z + 0.1, y], 0.45, 'iron', lin(BLUE));
  }
  const F = frame(...centre(q), longestDir(q));
  const ext = extent(F, q);
  // a lean-to roof rising to the south, as LoD2 has it
  const [u0, v0, u1, v1] = ext;
  const zr = v => z + 0.1 + ((v - v0) / (v1 - v0)) * 1.6;
  quadT(s.main, at(F, u0 - 0.3, v0 - 0.3, zr(v0 - 0.3)), at(F, u1 + 0.3, v0 - 0.3, zr(v0 - 0.3)), at(F, u1 + 0.3, v1 + 0.3, zr(v1 + 0.3)), at(F, u0 - 0.3, v1 + 0.3, zr(v1 + 0.3)), 'roofSheet', lin('#8a8c88'), 0.9);
  // the catwalk: a railing round the top on brackets
  const rail = q.map(([x, y]) => {
    const [cx, cy] = centre(q);
    const d = Math.hypot(x - cx, y - cy);
    return [x + ((x - cx) / d) * 0.9, y + ((y - cy) / d) * 0.9];
  });
  for (let i = 0; i < rail.length; i++) {
    const [ax, ay] = rail[i];
    const [bx, by] = rail[(i + 1) % rail.length];
    quadT(s.detail, [q[i][0], z - 1.3, q[i][1]], [q[(i + 1) % q.length][0], z - 1.3, q[(i + 1) % q.length][1]], [bx, z - 1.3, by], [ax, z - 1.3, ay], 'iron', lin('#5a5c62'), 0.9);
    bar(s.detail, [ax, z - 0.2, ay], [bx, z - 0.2, by], 0.07, 'iron', lin('#e8b818'));
    bar(s.detail, [ax, z - 1.3, ay], [ax, z - 0.2, ay], 0.07, 'iron', lin('#e8b818'));
  }
  if (w.logo) {
    // the R on the faces towards the village and the yard
    for (const p of [[1491, 1200], [1440, 1240]]) {
      const E = facingEdge(q, p);
      sign(s.main, along(E, E.len / 2, 0.25, z - 3.6), E.n, 5.2, 5.2, 'logoR', 0.2);
    }
    // a great cog on the east face, and the steaming stack
    const E = facingEdge(q, [1530, 1240]);
    const c = along(E, E.len / 2, 0.3, z - 9);
    rod(s.main, c, along(E, E.len / 2, 0.75, z - 9), 4.2, 4.2, 12, 'iron', lin('#8a6a3a'));
    const cap = along(E, E.len / 2, 0.78, z - 9);
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * TAU;
      const a1 = ((k + 1) / 12) * TAU;
      const P = a => [cap[0] + E.d[0] * Math.cos(a) * 2.1, cap[1] + Math.sin(a) * 2.1, cap[2] + E.d[1] * Math.cos(a) * 2.1];
      poly(s.main, [cap, P(a0), P(a1)], [uvIn('cog', 0.5, 0.5), uvIn('cog', 0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2), uvIn('cog', 0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2)], WHITE, 1);
    }
    const [sx, sy] = mapOf(F, u0 + 1.5, v0 + 1.5);
    stack(s, sx, sy, zr(v0 + 1.5) - 0.3, 4.5, r);
    // hazard stripes round the foot where the trucks pass under
    for (let i = 0; i < q.length; i++) {
      const A = q[i];
      const B = q[(i + 1) % q.length];
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const nx = (B[1] - A[1]) / len;
      const ny = -(B[0] - A[0]) / len;
      const P = (t, zz) => [A[0] + (B[0] - A[0]) * t + nx * 0.1, zz, A[1] + (B[1] - A[1]) * t + ny * 0.1];
      quadT(s.detail, P(0, hi + 7.4), P(1, hi + 7.4), P(1, hi + 8), P(0, hi + 8), 'hazard', WHITE, 1, [0, 0, len / 4, 1]);
    }
  }
  for (const [x, y] of w.silos || []) {
    drumStack(s.main, [x, z, y], 1.6, 3.5, SILO);
    rod(s.main, [x, z + 3.5, y], [x, z + 4.6, y], 3.3, 0.5, 12, 'iron', lin('#1a4a98'));
  }
  ctx.own(b, z + 1.6);
}

/**
 * A dark riveted iron band round a wall at a height.
 * @param {!Object} m
 * @param {!Array<number>} A
 * @param {!Array<number>} B
 * @param {number} z
 */
function band2(m, A, B, z) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const nx = (B[1] - A[1]) / len;
  const ny = -(B[0] - A[0]) / len;
  const P = (t, dz) => [A[0] + (B[0] - A[0]) * t + nx * 0.12, z + dz, A[1] + (B[1] - A[1]) * t + ny * 0.12];
  quadT(m, P(0, -0.25), P(1, -0.25), P(1, 0.25), P(0, 0.25), 'ironBand', WHITE, 1, [0, 0, Math.max(1, len / 4), 1]);
}

/**
 * A stack of riveted drum sections, the tile repeating every few metres.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 */
function drumStack(m, p, rad, h, hex) {
  const n = Math.max(1, Math.round(h / 3.2));
  for (let k = 0; k < n; k++) {
    drum(m, [p[0], p[1] + (h * k) / n, p[2]], rad, rad, h / n, 12, 'iron', lin(hex), null, 2);
  }
}

/**
 * A slim blue silo on four riveted legs: a cone below, iron bands round
 * the body, a cone lid with a rail, a ladder up the side and a pipe over
 * to the tower.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 */
function silo(s, x, y, rad, h) {
  const g = groundAt(x, y);
  const legs = 6;
  for (const a of [0.8, 2.4, 3.9, 5.5]) {
    const lx = x + Math.cos(a) * rad * 0.85;
    const ly = y + Math.sin(a) * rad * 0.85;
    bar(s.main, [lx, g - 0.2, ly], [lx, g + legs + 1, ly], 0.35, 'iron', lin('#3a3c44'));
  }
  rod(s.main, [x, g + legs - 2.4, y], [x, g + legs + 0.6, y], 0.6, rad * 2, 12, 'iron', lin('#1e4a9a'));
  drumStack(s.main, [x, g + legs + 0.6, y], rad, h - legs - 2.6, SILO);
  for (let z = g + legs + 3; z < g + h - 2; z += 5) {
    drum(s.detail, [x, z, y], rad + 0.08, rad + 0.08, 0.35, 12, 'ironBand', WHITE, null, 3);
  }
  rod(s.main, [x, g + h - 2, y], [x, g + h - 0.4, y], rad * 2, 0.7, 12, 'iron', lin('#1a3a80'));
  rod(s.main, [x, g + h - 0.4, y], [x, g + h + 0.3, y], 0.7, 0.5, 8, 'iron', lin('#e8b818'));
  // a ladder up the west side
  const lx = x - rad - 0.35;
  for (const dy of [-0.3, 0.3]) {
    bar(s.detail, [lx, g + legs, y + dy], [lx, g + h - 1.5, y + dy], 0.06, 'iron', lin('#e8b818'));
  }
  for (let z = g + legs + 0.3; z < g + h - 1.5; z += 0.6) {
    bar(s.detail, [lx, z, y - 0.3], [lx, z, y + 0.3], 0.04, 'iron', lin('#e8b818'));
  }
  fileTrunk(x, y, rad);
}

/**
 * A belt in a covered gallery from a to b on iron trestles: lattice sides,
 * a roof of corrugated iron, the belt with gravel on it.
 * @param {!Object} s
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 */
function belt(s, a, b) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const dx = (b[0] - a[0]) / len;
  const dy = (b[2] - a[2]) / len;
  const nx = -dy;
  const ny = dx;
  const w = 0.9;
  const n = Math.max(1, Math.round(len / 4));
  const P = (t, side, dz) => [a[0] + (b[0] - a[0]) * t + nx * w * side, a[1] + (b[1] - a[1]) * t + dz, a[2] + (b[2] - a[2]) * t + ny * w * side];
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    for (const side of [-1, 1]) {
      const pts = [P(t0, side, -0.6), P(t1, side, -0.6), P(t1, side, 0.9), P(t0, side, 0.9)];
      quadT(s.main, ...(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]]), 'truss', lin(BLUE), 1);
    }
    quadT(s.main, P(t0, -1, 0), P(t1, -1, 0), P(t1, 1, 0), P(t0, 1, 0), 'belt', WHITE, 1);
    // a ridged cover of iron sheets
    quadT(s.main, P(t0, -1.15, 0.85), P(t1, -1.15, 0.85), P(t1, 0, 1.35), P(t0, 0, 1.35), 'corr', lin('#c8c8c4'), 1, [0, 0, 1, 0.5]);
    quadT(s.main, P(t0, 0, 1.35), P(t1, 0, 1.35), P(t1, 1.15, 0.85), P(t0, 1.15, 0.85), 'corr', lin('#c8c8c4'), 1, [0, 0, 1, 0.5]);
    quadT(s.main, P(t0, -1, -0.6), P(t1, -1, -0.6), P(t1, 1, -0.6), P(t0, 1, -0.6), 'iron', lin('#4a4c52'), 0.7);
  }
  // trestles every 9 m or so, A-shaped
  const nt = Math.max(1, Math.floor(len / 9));
  for (let k = 1; k <= nt; k++) {
    const t = k / (nt + 1);
    const mid = P(t, 0, -0.6);
    if (mid[1] - groundAt(mid[0], mid[2]) < 2) {
      continue;
    }
    for (const side of [-1, 1]) {
      const top = P(t, side, -0.6);
      const fx = mid[0] + nx * side * 2.2;
      const fy = mid[2] + ny * side * 2.2;
      bar(s.main, [fx, groundAt(fx, fy) - 0.2, fy], top, 0.35, 'iron', lin('#3a3c44'));
    }
    bar(s.main, P(t, -1.4, -0.6), P(t, 1.4, -0.6), 0.3, 'iron', lin('#3a3c44'));
  }
  // a hopper at the foot
  if (a[1] - groundAt(a[0], a[2]) < 3) {
    const g = groundAt(a[0], a[2]);
    rod(s.main, [a[0], g + 0.6, a[2]], [a[0], g + 3, a[2]], 1.0, 3.2, 4, 'iron', lin('#5a5c62'), 1, Math.PI / 4);
    bar(s.main, [a[0], g - 0.2, a[2]], [a[0], g + 0.8, a[2]], 1.0, 'conc');
    fileTrunk(a[0], a[2], 1.6);
  }
}

// ------------------------------------------------------------------ yard

/**
 * A gantry crane: two rows of concrete pillars with corbels, a runway beam
 * on each, and a blue bridge with its trolley and hook across both.
 * @param {!Object} s
 * @param {!Object} G
 * @param {function(): number} r
 */
function gantry(s, G, r) {
  for (const [[ax, ay], [bx, by]] of [G.a, G.b]) {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / 8);
    const g0 = groundAt(ax, ay);
    const g1 = groundAt(bx, by);
    const top = Math.max(g0, g1) + G.h;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      bar(s.main, [x, groundAt(x, y) - 0.3, y], [x, top - 0.7, y], 0.7, 'conc', lin('#d0ccc4'));
      block(s.detail, x, y, top - 1.3, 0.55, 0.3, 0.55, Math.atan2(by - ay, bx - ax), 'conc', lin('#c8c4bc'));
      fileTrunk(x, y, 0.45);
    }
    bar(s.main, [ax, top - 0.35, ay], [bx, top - 0.35, by], 0.75, 'conc', lin('#c4c0b8'));
    bar(s.detail, [ax, top + 0.08, ay], [bx, top + 0.08, by], 0.14, 'iron', lin('#4a4440'));
  }
  // the bridge, in a list of its own: it rides up and down the runways
  const t = 0.5;
  const A = [G.a[0][0] + (G.a[1][0] - G.a[0][0]) * t, G.a[0][1] + (G.a[1][1] - G.a[0][1]) * t];
  const B = [G.b[0][0] + (G.b[1][0] - G.b[0][0]) * t, G.b[0][1] + (G.b[1][1] - G.b[0][1]) * t];
  const z = Math.max(groundAt(...G.a[0]), groundAt(...G.a[1])) + G.h + 0.6;
  const dx = G.a[1][0] - G.a[0][0];
  const dy = G.a[1][1] - G.a[0][1];
  const l = Math.hypot(dx, dy);
  const M = {m: list(), d: [dx / l, dy / l], reach: l * 0.38, speed: 0.6 + r() * 0.3, phase: r() * 10, at: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]};
  for (const off of [-0.7, 0.7]) {
    const ox = (dx / l) * off;
    const oy = (dy / l) * off;
    bar(M.m, [A[0] + ox, z, A[1] + oy], [B[0] + ox, z, B[1] + oy], 0.6, 'iron', lin(BLUE));
  }
  for (const P of [A, B]) {
    block(M.m, P[0], P[1], z - 0.6, 1.4, 0.5, 0.6, Math.atan2(dy, dx), 'hazard', WHITE, 'iron');
  }
  const c = [(A[0] + B[0]) / 2 + (B[0] - A[0]) * 0.15, (A[1] + B[1]) / 2 + (B[1] - A[1]) * 0.15];
  block(M.m, c[0], c[1], z + 0.2, 1.1, 0.5, 1.1, Math.atan2(dy, dx), 'iron', lin('#e8b818'), 'iron');
  rod(M.m, [c[0] - 0.2, z, c[1]], [c[0] - 0.2, z - 4, c[1]], 0.05, 0.05, 3, 'dark');
  rod(M.m, [c[0] + 0.2, z, c[1]], [c[0] + 0.2, z - 4, c[1]], 0.05, 0.05, 3, 'dark');
  block(M.m, c[0], c[1], z - 4.6, 0.35, 0.3, 0.25, 0, 'hazard', WHITE, 'iron');
  MOVERS.push(M);
}

/** Crane bridges that ride their runways: a list each and how they move. */
export const MOVERS = [];

/**
 * The bunker of aggregates by the belt: bays between concrete walls, each
 * heaped with another sand or gravel.
 * @param {!Object} s
 * @param {function(): number} r
 */
function bunker(s, r) {
  const {x, y, w, d, n, colors} = BUNKER;
  const a = (6 * Math.PI) / 180;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
  for (let k = 0; k <= n; k++) {
    const [px, py] = P(k * w, d / 2);
    block(s.main, px, py, groundAt(px, py) - 0.3, 0.3, 1.45, d / 2, a, 'conc', lin('#d4d0c8'));
  }
  const [bx, by] = P((n * w) / 2, d + 0.3);
  block(s.main, bx, by, groundAt(bx, by) - 0.3, (n * w) / 2 + 0.3, 1.45, 0.3, a, 'conc', lin('#d4d0c8'));
  for (let k = 0; k < n; k++) {
    const [hx, hy] = P(k * w + w / 2, d * 0.55);
    heap(s.main, hx, hy, w * 0.62, 3.4, colors[k], r, 1.15, a + Math.PI / 2);
    fileTrunk(hx, hy, w * 0.4);
  }
}

/**
 * The stock: rows of slab stacks, pallets of blocks in white foil, wall
 * panels on A-frames, concrete pipes in pyramids.
 * @param {!Object} s
 * @param {function(): number} r
 */
function stockyard(s, r) {
  const a = (6 * Math.PI) / 180;
  // slabs between the halls, under the second crane
  for (let x = 1372; x < 1450; x += 7) {
    for (const y of [1157, 1164]) {
      if (r() < 0.75) {
        slabs(s, x + r(), y + (x - 1372) * 0.1, a, 3 + Math.floor(r() * 5), r);
      }
    }
  }
  // wall panels on A-frames west of the long hall
  for (let x = 1305; x < 1350; x += 6.5) {
    aframe(s, x, 1105 + (x - 1305) * 0.1, a, r);
    aframe(s, x + 1, 1120 + (x - 1305) * 0.1, a, r);
  }
  // pallets of blocks in white foil on the depot yard, in a grid
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 5; j++) {
      if (r() < 0.85) {
        const x = 1562 + i * 2.4 - j * 0.7;
        const y = 1167 + j * 2.5 - i * 0.65;
        palletBlocks(s, x, y, -0.27, r() < 0.6, r);
      }
    }
  }
  // pipes in pyramids
  pipes(s, 1528, 1160, -0.27, r);
  pipes(s, 1440, 1150, a, r);
  // more slabs under the east crane
  for (let k = 0; k < 6; k++) {
    slabs(s, 1550 + k * 8, 1158 - k * 2.2, -0.27, 2 + Math.floor(r() * 5), r);
  }
}

/**
 * A stack of slabs on timber spacers.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n
 * @param {function(): number} r
 */
function slabs(s, x, y, a, n, r) {
  const g = groundAt(x, y);
  const len = 2.2 + r() * 2;
  for (let k = 0; k < n; k++) {
    block(s.detail, x, y, g + 0.08 + k * 0.3, len, 0.11, 1.2, a + (r() - 0.5) * 0.04, 'conc', vary('#d4d2cc', r), 'slab');
  }
  // seen from afar: one block
  block(s.main, x, y, g, len, 0.15 * n, 1.15, a, 'conc', lin('#c8c6c0'), 'slab');
  fileTrunk(x, y, 1.3);
}

/**
 * Wall panels leaning on an A-frame of iron.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {function(): number} r
 */
function aframe(s, x, y, a, r) {
  const g = groundAt(x, y);
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const len = 2.6;
  for (const u of [-len, len]) {
    const px = x + u * c;
    const py = y + u * sn;
    bar(s.detail, [px - sn * 1.2, g, py + c * 1.2], [px, g + 3.2, py], 0.15, 'iron', lin('#8a3a20'));
    bar(s.detail, [px + sn * 1.2, g, py - c * 1.2], [px, g + 3.2, py], 0.15, 'iron', lin('#8a3a20'));
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2 + Math.floor(r() * 2); k++) {
      const o = 0.35 + k * 0.22;
      const foot = [x - sn * side * (o + 0.4), y + c * side * (o + 0.4)];
      const lean = 0.12 * side;
      const h = 2.8 + r() * 0.5;
      const P = (u, z) => [foot[0] + u * c - sn * lean * z, g + z, foot[1] + u * sn + c * lean * z];
      quadT(s.main, P(-len + 0.2, 0), P(len - 0.2, 0), P(len - 0.2, h), P(-len + 0.2, h), 'conc', vary('#d8d4cc', r), 0.95, [0, 0, 1, 1]);
    }
  }
  fileTrunk(x, y, 1.6);
}

/**
 * A pallet of hollow blocks, bare or wrapped in white foil.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {boolean} foil
 * @param {function(): number} r
 */
function palletBlocks(s, x, y, a, foil, r) {
  const g = groundAt(x, y);
  block(s.detail, x, y, g, 0.6, 0.07, 0.5, a, 'pallet', WHITE, 'planks');
  if (foil) {
    block(s.main, x, y, g + 0.14, 0.58, 0.6, 0.48, a, 'cloth', lin('#f4f4f0'), 'cloth');
  } else {
    block(s.main, x, y, g + 0.14, 0.58, 0.6, 0.48, a, 'blocks', vary('#d8d4cc', r), 'slab');
  }
  fileTrunk(x, y, 0.6);
}

/**
 * Concrete pipes lying in a pyramid, their ends showing the hole.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {function(): number} r
 */
function pipes(s, x, y, a, r) {
  const g = groundAt(x, y);
  const rad = 0.6;
  const len = 2.5;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 3 - row; k++) {
      const v = (k - (2 - row) / 2) * rad * 2.05;
      const z = g + rad + row * rad * 1.75;
      const p0 = [x - sn * v - c * len / 2, z, y + c * v - sn * len / 2];
      const p1 = [x - sn * v + c * len / 2, z, y + c * v + sn * len / 2];
      rod(s.main, p0, p1, rad * 2, rad * 2, 10, 'conc', vary('#d0ccc4', r));
      for (const [p, side] of [[p0, -1], [p1, 1]]) {
        for (let i = 0; i < 10; i++) {
          const a0 = (i / 10) * TAU;
          const a1 = ((i + 1) / 10) * TAU;
          const E = ang => [p[0] - sn * Math.cos(ang) * rad, p[1] + Math.sin(ang) * rad, p[2] + c * Math.cos(ang) * rad];
          const tri = side > 0 ? [p, E(a0), E(a1)] : [p, E(a1), E(a0)];
          poly(s.detail, tri, [uvIn('pipeEnd', 0.5, 0.5), uvIn('pipeEnd', 0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2), uvIn('pipeEnd', 0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2)], lin('#d0ccc4'), 1);
        }
      }
    }
  }
  fileTrunk(x, y, 2);
}

/**
 * Odds and ends heaped round a point, each kept out of the buildings:
 * bundles of rusty rebar, stacks of empty pallets, barrels, cable drums
 * and crates.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} n
 * @param {function(): number} r
 */
function clutter(s, x, y, n, r) {
  for (let k = 0; k < n; k++) {
    const px = x + (r() - 0.5) * 9;
    const py = y + (r() - 0.5) * 6;
    if (MAP.buildings.some(b => pip(px, py, b.p))) {
      continue;
    }
    const g = groundAt(px, py);
    const a = r() * TAU;
    switch (k % 5) {
      case 0:
        for (let i = 0; i < 6; i++) {
          const o = (i - 2.5) * 0.12;
          const h = (i % 2) * 0.1;
          rod(s.detail, [px - Math.cos(a) * 3 - Math.sin(a) * o, g + 0.1 + h, py - Math.sin(a) * 3 + Math.cos(a) * o], [px + Math.cos(a) * 3 - Math.sin(a) * o, g + 0.1 + h, py + Math.sin(a) * 3 + Math.cos(a) * o], 0.08, 0.08, 4, 'iron', lin('#8a4a24'));
        }
        break;
      case 1:
        for (let i = 0; i < 3 + Math.floor(r() * 5); i++) {
          block(s.detail, px, py, g + i * 0.15, 0.6, 0.07, 0.5, a + (r() - 0.5) * 0.1, 'pallet', WHITE, 'planks');
        }
        break;
      case 2:
        for (let i = 0; i < 3; i++) {
          const bx = px + Math.cos(a + i * 2.1) * 0.6;
          const by = py + Math.sin(a + i * 2.1) * 0.6;
          drum(s.detail, [bx, groundAt(bx, by), by], 0.33, 0.33, 0.95, 8, 'iron', lin(['#2a5ab0', '#c8401c', '#3a3c44'][i]), 'barrelTop');
        }
        break;
      case 3: {
        // a cable drum on its side
        const c = Math.cos(a);
        const sn = Math.sin(a);
        rod(s.detail, [px - c * 0.45, g + 0.8, py - sn * 0.45], [px + c * 0.45, g + 0.8, py + sn * 0.45], 1.6, 1.6, 10, 'barrelTop');
        rod(s.detail, [px - c * 0.4, g + 0.8, py - sn * 0.4], [px + c * 0.4, g + 0.8, py + sn * 0.4], 1.1, 1.1, 8, 'white', lin('#2a2a2e'));
        break;
      }
      default:
        block(s.detail, px, py, g, 0.5, 0.45, 0.5, a, 'crate', WHITE, 'crate');
        block(s.detail, px, py, g + 0.9, 0.4, 0.35, 0.4, a + 0.4, 'crate', WHITE, 'crate');
    }
    fileTrunk(px, py, 0.8);
  }
}

/**
 * The sign at the gate on Kaspar-Röckelein-Straße: two blue iron legs, the
 * name on a board and the red R on top, lit by a lamp.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} a Which way the board faces, in radians.
 */
function pylon(s, x, y, a) {
  const g = groundAt(x, y);
  const d = [-Math.sin(a), Math.cos(a)];
  const n = [Math.cos(a), Math.sin(a)];
  for (const k of [-1.8, 1.8]) {
    bar(s.main, [x + d[0] * k, g - 0.3, y + d[1] * k], [x + d[0] * k, g + 8.6, y + d[1] * k], 0.45, 'iron', lin(BLUE));
    block(s.detail, x + d[0] * k, y + d[1] * k, g - 0.2, 0.5, 0.4, 0.5, a, 'conc', lin('#c8c4bc'));
  }
  sign(s.main, [x, g + 3.4, y], n, 4.4, 0.55, 'signWorks', 0.2);
  sign(s.main, [x, g + 3.4, y], [-n[0], -n[1]], 4.4, 0.55, 'signWorks', 0.2);
  sign(s.main, [x, g + 6.4, y], n, 3.6, 3.6, 'logoR', 0.3);
  sign(s.main, [x, g + 6.4, y], [-n[0], -n[1]], 3.6, 3.6, 'logoR', 0.3);
  rod(s.main, [x, g + 8.2, y], [x, g + 9.2, y], 0.9, 0.2, 6, 'iron', lin('#3a3c44'));
  lamp(s.detail, [x + n[0] * 0.2, g + 8.2, y + n[1] * 0.2], n);
  lamp(s.detail, [x - n[0] * 0.2, g + 8.2, y - n[1] * 0.2], [-n[0], -n[1]]);
  fileTrunk(x + d[0] * 1.8, y + d[1] * 1.8, 0.4);
  fileTrunk(x - d[0] * 1.8, y - d[1] * 1.8, 0.4);
}

// ------------------------------------------------------------------ offices

/**
 * An office of the works: plaster with a timber frame, a hip roof of
 * slates, the sign and banners towards the road.
 * @param {!Object} s
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function office(s, b, w, r, ctx) {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const base = hi + 0.1;
  const e = base + Math.max(3, (b.h || 6) - 0.5);
  const F = frame(...centre(q), longestDir(q));
  const ext = extent(F, q);
  const E0 = facingEdge(q, w.front);
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const front = A === E0.A;
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const cols = Math.max(1, Math.round(len / 2.6));
    wall(s.main, A, B, lo - 0.3, e, e, len / cols, 2.9, (c, k) => {
      if (k === 0 && front && c === Math.floor(cols / 2)) {
        return 'doorGlass';
      }
      return (c + k) % 2 ? 'fachWin' : 'fach';
    }, lin('#f2ead8'));
  }
  const rise = Math.min(4.5, Math.max(2.4, b.t || 3));
  gable(s.main, F, ext, e, rise, 0.6, 'slate', b.c === 'r' ? '#b0705a' : '#8a94a8', r, {hip: true, cell: 2.6});
  const mid = E0.len / 2;
  const size = w.sign === 'signWorks' ? 9 : 5.5;
  sign(s.main, along(E0, mid, 0.25, e - 0.55), E0.n, Math.min(size, E0.len - 1), Math.min(size, E0.len - 1) / (w.sign === 'signWorks' ? 8 : 4), w.sign, 0.14);
  ctx.keepDoor([E0.A[0] + E0.d[0] * mid, E0.A[1] + E0.d[1] * mid], E0.n);
  for (const t of [mid - 2.2, mid + 2.2]) {
    const p = along(E0, t, 0.2, e - 1.3);
    quadT(s.detail, [p[0] + E0.d[0] * 0.5, p[1] - 2.2, p[2] + E0.d[1] * 0.5], [p[0] - E0.d[0] * 0.5, p[1] - 2.2, p[2] - E0.d[1] * 0.5], [p[0] - E0.d[0] * 0.5, p[1], p[2] - E0.d[1] * 0.5], [p[0] + E0.d[0] * 0.5, p[1], p[2] + E0.d[1] * 0.5], 'bannerR', lin(BLUE), 1);
  }
  ctx.own(b, e + rise);
}

/**
 * An open shelter: a roof of sheets on iron posts.
 * @param {!Object} s
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function shelter(s, b, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + Math.max(3, b.h || 4);
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z, y], 0.35, 'iron', lin(BLUE));
    const [bx, by] = q[(i + 1) % q.length];
    bar(s.main, [x, z, y], [bx, z, by], 0.4, 'iron', lin('#5a5c62'));
    fileTrunk(x, y, 0.3);
  }
  flat(s.main, q, z + 0.2, 'roofSheet', '#b4b4ae', r, 4, 0.85);
  // underneath, seen from below
  flat(s.main, q, z + 0.18, 'iron', '#6a6c70', r, 4, 0.6);
  // open: the hero walks under it, so it is not filed as a house
  ctx.grow(...q.reduce((e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)], [Infinity, Infinity, -Infinity, -Infinity]));
}

// ------------------------------------------------------------------ helpers

/**
 * The middle of an outline.
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>}
 */
function centre(q) {
  return [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length];
}

/**
 * The direction of the longest edge, in degrees.
 * @param {!Array<!Array<number>>} q
 * @return {number}
 */
function longestDir(q) {
  let best = 0;
  let deg = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const d = Math.hypot(bx - ax, by - ay);
    if (d > best) {
      best = d;
      deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    }
  }
  return deg;
}

/**
 * A frame point on the map.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
function mapOf(F, u, v) {
  return [F.cx + u * F.ux - v * F.uy, F.cy + u * F.uy + v * F.ux];
}

/**
 * The angle of a frame's u axis, in radians.
 * @param {!Object} F
 * @return {number}
 */
const angleOf = F => Math.atan2(F.uy, F.ux);

/**
 * Inserts the points where an outline crosses v = c of a frame.
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {number} c
 * @return {!Array<!Array<number>>}
 */
function splitQ(q, F, c) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    out.push(A);
    const a = local(F, ...A)[1] - c;
    const b = local(F, ...B)[1] - c;
    if (a * b < 0 && Math.abs(a) > 0.05 && Math.abs(b) > 0.05) {
      const t = a / (a - b);
      out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
  }
  return out;
}

/**
 * The edge of an outline facing a point best (of those 3 m or longer).
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} p
 * @return {{A: !Array<number>, d: !Array<number>, n: !Array<number>, len: number}}
 */
function facingEdge(q, p) {
  let best = null;
  let score = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 3) {
      continue;
    }
    const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const n = [d[1], -d[0]];
    const mx = A[0] + (d[0] * len) / 2;
    const my = A[1] + (d[1] * len) / 2;
    const dist = Math.hypot(p[0] - mx, p[1] - my);
    const k = ((p[0] - mx) * n[0] + (p[1] - my) * n[1]) / dist + len / 400;
    if (k > score) {
      score = k;
      best = {A, d, n, len};
    }
  }
  return best;
}

/**
 * A point along an edge, out from the wall, in the scene.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
const along = (E, s, out, z) => [E.A[0] + E.d[0] * s + E.n[0] * out, z, E.A[1] + E.d[1] * s + E.n[1] * out];

