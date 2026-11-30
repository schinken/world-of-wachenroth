/**
 * @fileoverview Röckelein Baustoffwerk and Werkshof on Kaspar-Röckelein-
 * Straße, the concrete works east of the village, as goblin engineering:
 * precast halls of pale cladding between concrete pillars, ribbon windows
 * and the blue fascia, roller gates with their numbers, roofs of fibre
 * cement in several spans with roof lights and ridge lanterns; the cream
 * mixing tower with the blue-red KR, its two slim blue silos and the belt
 * gallery that climbs to it; blue gantry cranes on rows of concrete
 * pillars; the head office with its ribbon windows, the "Kaspar Röckelein"
 * house with the bell in its steel triangle; floodlight masts and the fence.
 *
 * Where things stand, how high and in how many spans comes from the LoD2
 * buildings, the surface model (DOM20) and the aerial photo of the
 * Bayerische Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0);
 * the look from the company's photos and logo and from aerial photos on
 * Wikimedia Commons; what they cannot tell is made up.
 *
 * The plant paints with its own atlas (works-paint.js) into the `plant`
 * site; the loose stock of the yards stays in the village atlas.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {GLOW, WHITE, drum, lin, list, poly, quadT, rod, tintedMaterial, useTiles, uvIn} from './house-mesh.js';
import {at, bar, block, cover, extent, flat, frame, gable, groundRange, heap, local, mapAt, outline as kitOutline, pairs, sign, TAU, vary} from './village-kit.js';
import {KR_BLUE, paintWorks} from './works-paint.js';
import {fileTrunk, groundAt, pip} from './world.js';

const BLUE = KR_BLUE;
const SILO = '#5a94dc';
const CREAM = '#efe9dc';
const YELLOW = '#f2c414';
const IRON = '#4a4c54';
const CONC = '#d8d2c6';

/**
 * The buildings of the works, by a point inside each, and what they are.
 * Kinds: hall, tower, cabin, office, hq, front, open (a roof on posts).
 * Halls: roof fc (fibre cement) or mem (membrane), its tint, roof lights
 * in rows or lanterns on the ridge; spans across, from the surface model.
 */
export const WORKS = [
  {at: [1380.5, 1114.8], kind: 'hall', roof: 'mem', hex: '#f4f4f0', lights: 'lantern', n: 4, sign: [1430, 1090]},
  {at: [1302.5, 1192.5], kind: 'hall', roof: 'fc', hex: '#8e9296', lights: 'rows', spans: 3, wall: '#ece0c6', logo: [1200, 1200]},
  // inside the west hall's outline too: after it, so it finds its own
  {at: [1281.5, 1186.9], kind: 'silohouse'},
  {at: [1337.2, 1190], kind: 'open'},
  {at: [1377.2, 1205], kind: 'hall', roof: 'fc', hex: '#94989a', lights: 'rows', spans: 2, light: [0, 0.24], wall: '#f0e6d0'},
  {at: [1491, 1240], kind: 'tower'},
  {at: [1481.9, 1242.5], kind: 'cabin'},
  {at: [1408.8, 1261.8], kind: 'hall', roof: 'fc', hex: '#8a8e92', lights: 'rows', wall: '#e8dcc2', logo: [1300, 1255]},
  {at: [1466.8, 1275.6], kind: 'hall', roof: 'fc', hex: '#c8c8c4'},
  {at: [1484.5, 1271.3], kind: 'hall', roof: 'mem', hex: '#f2f4f4', lights: 'rows', wall: '#f2eee4'},
  {at: [1550.7, 1212.3], kind: 'hall', roof: 'fc', hex: '#8c9094', lights: 'rows', spans: 2, logo: [1640, 1200], wall: '#efe5d0'},
  {at: [1595.8, 1223.4], kind: 'hall', roof: 'fc', hex: '#868a8e', lights: 'rows', wall: '#e6ddca'},
  {at: [1623, 1206.8], kind: 'hall', roof: 'fc', hex: '#c8cac8'},
  {at: [1614.2, 1210.7], kind: 'open'},
  {at: [1514.6, 1144.5], kind: 'office', sign: 'signDepot', front: [1515, 1165], roof: '#6e7078'},
  {at: [1503.2, 1141.8], kind: 'hall', roof: 'fc', hex: '#a8aaa8'},
  {at: [1531.5, 1130.3], kind: 'hall', roof: 'fc', hex: '#8c8e90'},
  {at: [1525.3, 1130.3], kind: 'open'},
  {at: [1571.2, 1129.2], kind: 'office', sign: 'signWorks', front: [1560, 1160], roof: '#9a6a52'},
  {at: [1608.1, 1173.7], kind: 'hall', roof: 'fc', hex: '#a0a2a0'},
  {at: [1613.3, 1182.6], kind: 'hall', roof: 'fc', hex: '#9a9c9a'},
  {at: [1628.8, 1198.8], kind: 'hall', roof: 'fc', hex: '#9a7a6a'},
  {at: [1637.3, 1184.2], kind: 'hall', roof: 'fc', hex: '#7a7e7a'},
  {at: [1610.2, 1176.5], kind: 'hall', roof: 'fc', hex: '#8a8c8a'},
  {at: [1626.8, 1162.8], kind: 'hall', roof: 'fc', hex: '#8a8c8a'},
  {at: [1619.8, 1138.7], kind: 'hq'},
  {at: [1640, 1158], kind: 'front'},
];

// The head office (LoD2): the main block of five storeys under a hip roof,
// and the low wing at its north-west corner.
const HQ_MAIN = [[1627.9, 1143.6], [1628.4, 1144.3], [1625.6, 1146.4], [1625, 1145.7], [1613.5, 1153.6], [1604.4, 1141.7], [1612.2, 1135.3], [1620.4, 1129], [1624.6, 1125.8], [1634.5, 1138.2]];
const HQ_WING = [[1612.2, 1135.3], [1608.8, 1131], [1616.9, 1124.6], [1620.4, 1129]];
// The "Kaspar Röckelein" house: its hip-roofed east block (LoD2) and the
// low wing to the west.
const FRONT_EAST = [[1628.2, 1156], [1640.6, 1146.1], [1651.2, 1159.6], [1646.8, 1169.1], [1639.5, 1159.9], [1633.1, 1164.9], [1626.7, 1157.1]];
const FRONT_WEST = [[1626.7, 1157.1], [1617.6, 1164.3], [1610.8, 1155.8], [1621.9, 1148], [1628.2, 1156]];

// The batching plant round the tower, higher than the hall it stands in
// (DOM): corners and height above the ground.
const PLANT = [
  [[[1459.6, 1208.7], [1460.3, 1203.5], [1461.1, 1197.8], [1481.4, 1200.4], [1479.8, 1211.3]].reverse(), 13.9],
  [[[1465.5, 1232.9], [1467.2, 1220.8], [1486.3, 1223.2], [1484.7, 1234.2]].reverse(), 12.8],
  [[[1487, 1217.9], [1487.6, 1210.5], [1489.5, 1210.7], [1490.7, 1223.4], [1494.5, 1229.7], [1494.7, 1234.3], [1486.7, 1234.5]].reverse(), 13.1],
];

// The two slim silos by the tower (DOM: 30 and 31 m), and the two cement
// silos that stand out of the roof of the west hall (19 m).
const SILOS = [[1492.6, 1224.2, 1.95, 30], [1493.4, 1228.4, 1.95, 31]];
const WEST_SILOS = [[1275.5, 1184, 2.3, 19.2], [1286, 1185.2, 2.3, 19]];

// Belts: from the hopper up into the tower (DOM: 17.6 m where it enters),
// from the tower over to the precast hall, and the stacker on the heaps.
// Foot and head, each x, y, height; closed galleries or open lattice.
const BELTS = [
  {a: [1484.4, 1190.5, 1.4], b: [1489.6, 1232.4, 17.6], closed: true},
  {a: [1495.6, 1232, 11.2], b: [1512.6, 1224.4, 9.6], closed: true},
  {a: [1258, 1132, 0.8], b: [1242, 1121, 7.6], closed: false},
];

// Gantry cranes: two runways (a, b) of pillars, their height, and the
// stretch the bridge rides along (from the shadows in the aerial photo).
const GANTRIES = [
  {a: [[1296, 1137.5], [1361, 1144]], b: [[1294, 1158], [1359, 1164.5]], h: 7.5},
  {a: [[1365, 1150], [1500, 1164]], b: [[1362, 1176], [1497, 1190]], h: 7.6},
  {a: [[1540, 1150], [1604, 1132]], b: [[1546, 1171], [1610, 1153]], h: 7.4},
];

// Floodlight masts over the yards.
const MASTS = [[1432, 1166], [1330, 1135], [1574, 1166], [1508, 1196], [1300, 1240]];

// The fence along the fields, west and south.
const FENCE = [[1182, 1132], [1230, 1155], [1250, 1178], [1268, 1212], [1286, 1266], [1356, 1272], [1450, 1282], [1478, 1284]];

// Heaps of sand and gravel on the west yard (DOM: low and wide, 2 to 4 m).
const HEAPS = [
  [1192, 1086, 9, 5.2, '#d8c088', 1.3, 0.3],
  [1214, 1104, 10, 5.8, '#a8a49c', 1.2, -0.2],
  [1188, 1114, 8, 4.6, '#e0d4b8', 1.1, 0.8],
  [1236, 1092, 8, 4.8, '#c89a68', 1.4, 0.1],
  [1240, 1120, 9, 6.0, '#b8b4ac', 1.2, 0.5],
  [1262, 1100, 7, 4.2, '#d8c088', 1.3, -0.4],
  [1266, 1136, 6.5, 3.8, '#e8e4dc', 1.1, 0.2],
];
// Where odds and ends pile up: a point and how many.
const CLUTTER = [
  [1358, 1104, 5], [1402, 1176, 4], [1436, 1180, 5], [1466, 1184, 3],
  [1540, 1172, 5], [1602, 1192, 4], [1296, 1168, 4], [1322, 1172, 3], [1508, 1200, 4],
];
// Concrete aprons over the busiest yards.
const APRONS = [
  [[1365, 1127], [1500, 1145.5], [1496, 1182], [1361, 1164]],
  [[1497, 1146], [1545, 1141], [1552, 1252], [1496, 1254]],
  [[1288, 1100], [1363, 1110], [1361, 1164], [1286, 1160]],
];
const BUNKER = {x: 1462, y: 1166, w: 6.4, d: 7, n: 4, colors: ['#e0c080', '#a8a49c', '#ece8e0', '#c89060']};

/** Crane bridges, trolleys, belts and cogs that move: a list each and how. */
export const MOVERS = [];

/** Where steam rises: scene points. */
export const STEAM = [];

/** The plant's site, kept to show its moving things only close by. */
let PL = null;

/**
 * The far level of detail: shells of the halls, the tower and the silos in
 * the site's `inner` list, shown instead of the main list from afar.
 */
let FAR = null;

// Beyond this many metres from the works the far shells stand in.
const FAR_AT = 330;

/**
 * Builds the works into the sites' lists.
 * @param {!Object} s The village site: loose stock in the village atlas.
 * @param {{own: function(!Object, number), grow: function(number, number, number, number), keepDoor: function(!Array<number>, !Array<number>), plant: !Object, r: function(): number}} ctx
 * @return {!Array<!Array<!Array<number>>>} The yards, to pave.
 */
export function buildWorks(s, ctx) {
  const {r} = ctx;
  looseStock(s, r);
  // the rest in the works' own atlas
  const atlas = paintWorks();
  useTiles(atlas.tile);
  const p = ctx.plant;
  PL = p;
  FAR = p.inner;
  p.mat = tintedMaterial(atlas.map);
  p.groundMat = tintedMaterial(atlas.map);
  p.groundMat.polygonOffset = true;
  p.groundMat.polygonOffsetFactor = -2;
  p.groundMat.polygonOffsetUnits = -4;
  let gateNo = 1;
  for (const w of WORKS) {
    const b = MAP.buildings.find(o => pip(w.at[0], w.at[1], o.p) && o.claimed && !o.built);
    if (!b) {
      continue;
    }
    b.built = true;
    switch (w.kind) {
      case 'tower':
        tower(p, b, r, ctx);
        break;
      case 'cabin':
        cabin(p, b, ctx);
        break;
      case 'silohouse':
        plantBlock(p, outline(b.p), 13.2, r, -0.3);
        ctx.own(b, groundRange(outline(b.p))[1] + 20);
        break;
      case 'office':
        office(p, b, w, r, ctx);
        break;
      case 'hq':
        headOffice(p, b, r, ctx);
        break;
      case 'front':
        frontHouse(p, b, r, ctx);
        break;
      case 'open':
        shelter(p, b, r, ctx);
        break;
      default:
        gateNo = hall(p, b, w, r, ctx, gateNo);
    }
  }
  for (const [q, h] of PLANT) {
    plantBlock(p, q, h, r);
  }
  for (const [x, y, rad, h] of SILOS) {
    silo(p, x, y, rad, h, r);
  }
  for (const [x, y, rad, h] of WEST_SILOS) {
    roofSilo(p, x, y, rad, h);
  }
  screws(p);
  for (const B of BELTS) {
    belt(p, B);
  }
  GANTRIES.forEach((G, i) => gantry(p, G, i, r));
  bunker(p, r);
  for (const [x, y] of MASTS) {
    mast(p, x, y);
  }
  pylon(p, 1594, 1126.5, -0.8);
  fence(p);
  for (const M of MOVERS) {
    M.mat = p.mat;
  }
  // one box for both sites: the detail shows when the hero comes near
  p.box = s.box;
  const yard = MAP.areas.find(a => a.k === 'ind' && pip(1385, 1155, a.p));
  return yard ? [pairs(yard.p)] : [];
}

/**
 * Moves the works every frame: crane bridges ride their runways and their
 * trolleys cross, gravel rides the belts, the cogs turn.
 * @param {number} clock Seconds.
 * @param {number} x Hero.
 * @param {number} y Hero.
 */
export function animateWorks(clock, x, y) {
  const near = PL ? PL.close : true;
  let far = false;
  if (PL && PL.mainMesh) {
    const [x0, y0, x1, y1] = PL.box;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    far = d > FAR_AT + (PL.far ? -20 : 20);
    PL.far = far;
    PL.mainMesh.visible = !far;
    PL.innerMesh.visible = far;
  }
  for (const M of MOVERS) {
    M.mesh.visible = !far && (near || M.kind === 'ride');
    switch (M.kind) {
      case 'ride':
        M.k = rideAt(M, clock);
        M.mesh.position.set(M.d[0] * M.k, 0, M.d[1] * M.k);
        break;
      case 'trolley': {
        const k = M.bridge.k || 0;
        const c = Math.sin(clock * 0.13 * M.speed + M.phase) * M.reach;
        M.mesh.position.set(M.bridge.d[0] * k + M.a[0] * c, 0, M.bridge.d[1] * k + M.a[1] * c);
        break;
      }
      case 'belt': {
        const k = (clock * M.speed) % M.step;
        M.mesh.position.set(M.dir[0] * k, M.dir[1] * k, M.dir[2] * k);
        break;
      }
      default:
        M.mesh.position.set(...M.at);
        M.mesh.quaternion.setFromAxisAngle(M.axis, clock * M.speed);
    }
  }
}

/**
 * Where a crane bridge stands along its runway: back and forth slowly,
 * resting a moment at each end.
 * @param {!Object} M
 * @param {number} clock
 * @return {number}
 */
const rideAt = (M, clock) => Math.max(-1, Math.min(1, Math.sin(clock * 0.08 * M.speed + M.phase) * 1.3)) * M.reach;

// ------------------------------------------------------------------ walls

/**
 * An edge of an outline: its ends, length, direction and outward normal.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {{A: !Array<number>, B: !Array<number>, len: number, d: !Array<number>, n: !Array<number>}}
 */
function edgeOf(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6;
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, B, len, d, n: [d[1], -d[0]]};
}

/**
 * A point along an edge, out from the wall, at a height, in the scene.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
const wp = (E, s, out, z) => [E.A[0] + E.d[0] * s + E.n[0] * out, z, E.A[1] + E.d[1] * s + E.n[1] * out];

/**
 * The ground under a point along an edge.
 * @param {!Object} E
 * @param {number} s
 * @return {number}
 */
const groundOf = (E, s) => groundAt(E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s);

/**
 * Painted light by which way a wall looks: towards the sun brighter.
 * @param {!Array<number>} n
 * @return {number}
 */
const lightOf = n => 0.84 + 0.12 * (-n[0] * 0.62 + n[1] * 0.56);

/**
 * A face on a wall from s0 to s1 along an edge, its foot and head at both
 * ends, mapped onto part of a tile so that it reads from outside.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {!Array<number>} z At s0 foot, head; at s1 foot, head.
 * @param {number} out
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {!Array<number>} st Tile: s at s1 (left), s at s0, and t at the
 *     four corners as foot0, head0, foot1, head1.
 */
function face(m, E, s0, s1, z, out, tile, tint, st) {
  const [u1, u0, f0, h0, f1, h1] = st;
  const L = lightOf(E.n);
  poly(
    m,
    [wp(E, s1, out, z[2]), wp(E, s0, out, z[0]), wp(E, s0, out, z[1]), wp(E, s1, out, z[3])],
    [uvIn(tile, u1, f1), uvIn(tile, u0, f0), uvIn(tile, u0, h0), uvIn(tile, u1, h1)],
    tint,
    [0.9 * L, 0.9 * L, L, L]
  );
}

/**
 * A band on a wall from s0 to s1 between two heights, cut into pieces of
 * about cell metres, each the whole tile across.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {number} z0
 * @param {number} z1
 * @param {number} out
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {number} cell
 */
function band(m, E, s0, s1, z0, z1, out, tile, tint, cell) {
  const n = Math.max(1, Math.round((s1 - s0) / cell));
  for (let k = 0; k < n; k++) {
    const a = s0 + ((s1 - s0) * k) / n;
    const b = s0 + ((s1 - s0) * (k + 1)) / n;
    face(m, E, a, b, [z0, z1, z0, z1], out, tile, tint, [0, 1, 0, 1, 0, 1]);
  }
}

/**
 * A box against a wall: centre along the edge, from the wall out to out,
 * between two heights.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s Middle.
 * @param {number} hw Half width along the wall.
 * @param {number} out
 * @param {number} z0
 * @param {number} z1
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {string=} top
 */
function boxOn(m, E, s, hw, out, z0, z1, tile, tint = WHITE, top = tile) {
  const c = wp(E, s, out / 2, (z0 + z1) / 2);
  const box = [E.d[0] * hw, 0, E.d[1] * hw];
  quadBox(m, c, box, [0, (z1 - z0) / 2, 0], [E.n[0] * (out / 2), 0, E.n[1] * (out / 2)], tile, tint, top);
}

/**
 * A box by its centre and three half axes, sides mapped whole onto a tile
 * up to 3 m, then repeated by stretching: four sides and a top.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {!Array<number>} ex
 * @param {!Array<number>} ey Up.
 * @param {!Array<number>} ez
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {string} top
 */
function quadBox(m, c, ex, ey, ez, tile, tint, top) {
  const P = (i, j, k) => [0, 1, 2].map(a => c[a] + i * ex[a] + j * ey[a] + k * ez[a]);
  quadT(m, P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), top, tint, 1);
  quadT(m, P(1, -1, 1), P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), tile, tint, 0.92);
  quadT(m, P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), tile, tint, 0.78);
  quadT(m, P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), tile, tint, 0.84);
  quadT(m, P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), tile, tint, 0.84);
}

/**
 * A precast hall's walls round an outline: concrete pillars every 6 m or
 * so, a plinth of concrete panels, pale cladding above with a ribbon of
 * windows, roller gates with numbers and lamps towards the yards, the blue
 * fascia at the top following the roof, downpipes.
 * @param {!Object} p The plant site.
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {function(number, number): number} top Wall top at a map point.
 * @param {!Array<number>} cuts Frame and v-values where the top bends.
 * @param {{big: boolean, wallHex: string, plinth: number, ribbon: ?number, gates: boolean, keepDoor: function(!Array<number>, !Array<number>), gateNo: number}} o
 * @return {number} The next gate number.
 */
function hallWalls(p, q, base, top, cuts, o) {
  const clad = lin(o.wallHex);
  const conc = lin(CONC);
  let no = o.gateNo;
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.3) {
      continue;
    }
    const topS = s => top(E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s);
    const nb = Math.max(1, Math.round(E.len / 6));
    const bw = E.len / nb;
    // where the top bends: the bays split there
    const bends = bendsOn(E, cuts);
    // gates on long walls that look onto open ground
    const gates = new Set();
    if (o.gates && E.len > 12 && bw > 4.5 && openBefore(E)) {
      for (let k = 1; k < nb - 1; k += 3) {
        gates.add(k);
      }
    }
    const gh = Math.min(4.6, (o.ribbon || topS(E.len / 2)) - base - 1.2);
    for (let k = 0; k < nb; k++) {
      const a = k * bw;
      const b = (k + 1) * bw;
      const cols = [a, ...bends.filter(s => s > a + 0.05 && s < b - 0.05), b];
      const gate = gates.has(k) && gh > 2.6;
      for (let c = 0; c + 1 < cols.length; c++) {
        const s0 = cols[c];
        const s1 = cols[c + 1];
        const t0 = topS(s0);
        const t1 = topS(s1);
        const u0 = (s0 - a) / bw;
        const u1 = (s1 - a) / bw;
        // zones: plinth, cladding in rows, the ribbon of windows
        const zp = base + o.plinth;
        const zones = [];
        if (!gate) {
          zones.push([Math.min(groundOf(E, s0), groundOf(E, s1)) - 0.3, zp, 'plinth']);
        }
        let z = gate ? base + gh : zp;
        const rib = o.ribbon && o.ribbon + 1.2 < Math.min(t0, t1) - 0.6 ? o.ribbon : null;
        if (rib && z < rib) {
          rows(zones, z, rib);
          zones.push([rib, rib + 1.2, 'ribbon']);
          z = rib + 1.2;
        }
        rows(zones, z, Math.max(t0, t1));
        for (const [lo, hi, tile] of zones) {
          const h0 = Math.min(hi, t0);
          const h1 = Math.min(hi, t1);
          if (lo >= Math.max(h0, h1) - 0.02) {
            continue;
          }
          const span = tile === 'plinth' ? zp - base : hi - lo;
          const T = zz => Math.max(0, Math.min(1, tile === 'plinth' ? (zz - base) / span : (zz - lo) / Math.max(span, 3)));
          const f0 = tile === 'plinth' ? groundOf(E, s0) - 0.3 : lo;
          const f1 = tile === 'plinth' ? groundOf(E, s1) - 0.3 : lo;
          face(p.main, E, s0, s1, [f0, Math.max(f0, h0), f1, Math.max(f1, h1)], 0, tile, tile === 'ribbon' ? WHITE : tile === 'plinth' ? conc : clad, [1 - u1, 1 - u0, T(f0), T(h0), T(f1), T(h1)]);
        }
      }
      if (gate) {
        no = gateIn(p, E, a + 0.35, b - 0.35, base, gh, no, o.keepDoor);
      } else if (o.big && E.len > 12) {
        // here and there a door, or a vent high up
        const mid = (a + b) / 2;
        if (k % 5 === 3 && bw > 3.5) {
          wallDoor(p, E, mid, base, o.keepDoor);
        } else if (k % 4 === 2 && o.ribbon && o.ribbon - 1.8 > base + o.plinth) {
          const zv = o.ribbon - 1.7;
          face(p.main, E, mid - 1, mid + 1, [zv, zv + 1, zv, zv + 1], 0.05, 'louvre', WHITE, [0, 1, 0, 1, 0, 1]);
        }
      }
    }
    // a pipe runs along the long walls that look onto the yards, on brackets
    if (o.big && gates.size && o.ribbon) {
      const zp = o.ribbon + 1.5;
      rod(p.detail, wp(E, 0.8, 0.6, zp), wp(E, E.len - 0.8, 0.6, zp), 0.3, 0.3, 6, 'iron', lin('#7a8696'));
      for (let k = 1; k < nb; k++) {
        bar(p.detail, wp(E, k * bw + 0.45, 0.25, zp - 0.2), wp(E, k * bw + 0.45, 0.6, zp - 0.2), 0.08, 'iron', lin(IRON));
        rod(p.detail, wp(E, k * bw + 0.45, 0.6, zp - 0.2), wp(E, k * bw + 0.45, 0.6, zp + 0.2), 0.38, 0.38, 6, 'brass');
      }
    }
    // pillars between the bays, a heavier one at the corner
    for (let k = 0; k < nb; k++) {
      const s = k * bw;
      const g = groundOf(E, s) - 0.3;
      const t = topS(s) - 0.5;
      if (k === 0) {
        const c = wp(E, -0.05, 0.12, (g + t) / 2);
        quadBox(p.main, c, [E.d[0] * 0.42, 0, E.d[1] * 0.42], [0, (t - g) / 2, 0], [E.n[0] * 0.42, 0, E.n[1] * 0.42], 'pillar', conc, 'conc');
        continue;
      }
      boxOn(p.main, E, s, 0.3, 0.32, g, t, 'pillar', conc, 'conc');
      // a downpipe by every third pillar of the long walls
      if (o.big && k % 3 === 1 && !gates.has(k) && !gates.has(k - 1)) {
        const ps = s + 0.55;
        const pt = topS(ps) - 0.7;
        rod(p.detail, wp(E, ps, 0.16, groundOf(E, ps) + 0.25), wp(E, ps, 0.16, pt), 0.16, 0.16, 6, 'iron', lin('#6a7488'));
        rod(p.detail, wp(E, ps, 0.16, groundOf(E, ps) + 0.25), wp(E, ps, 0.45, groundOf(E, ps) + 0.05), 0.16, 0.16, 6, 'iron', lin('#6a7488'));
      }
    }
    // the blue fascia along the top
    const ss = [0, ...bends, E.len + 0.38];
    for (let c = 0; c + 1 < ss.length; c++) {
      const s0 = ss[c];
      const s1 = ss[c + 1];
      const n = Math.max(1, Math.round((s1 - s0) / 6));
      for (let k = 0; k < n; k++) {
        const a = s0 + ((s1 - s0) * k) / n;
        const b = s0 + ((s1 - s0) * (k + 1)) / n;
        const ta = topS(Math.min(a, E.len));
        const tb = topS(Math.min(b, E.len));
        face(p.main, E, a, b, [ta - 0.8, ta + 0.12, tb - 0.8, tb + 0.12], 0.38, 'fascia', WHITE, [0, Math.min(1, (b - a) / 6), 0, 1, 0, 1]);
        poly(p.main, [wp(E, a, 0.38, ta + 0.12), wp(E, b, 0.38, tb + 0.12), wp(E, b, -0.1, tb + 0.12), wp(E, a, -0.1, ta + 0.12)], [uvIn('white', 0, 0), uvIn('white', 1, 0), uvIn('white', 1, 1), uvIn('white', 0, 1)], lin('#e8ecf4'), 1);
        poly(p.main, [wp(E, a, 0.38, ta - 0.8), wp(E, b, 0.38, tb - 0.8), wp(E, b, 0, tb - 0.8), wp(E, a, 0, ta - 0.8)], [uvIn('dark', 0, 0), uvIn('dark', 1, 0), uvIn('dark', 1, 1), uvIn('dark', 0, 1)], WHITE, 0.6);
      }
    }
  }
  return no;
}

/**
 * The far shell of a building's walls: one face an edge, the blue band on
 * top.
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {function(number, number): number} top
 * @param {string} hex
 * @param {string=} tile
 */
function farShell(q, base, top, hex, tile = 'clad') {
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const ta = top(...E.A);
    const tb = top(...E.B);
    const g = Math.min(groundOf(E, 0), groundOf(E, E.len)) - 0.3;
    face(FAR, E, 0, E.len, [g, ta - 0.8, g, tb - 0.8], 0, tile, lin(hex), [0, 1, 0, 1, 0, 1]);
    face(FAR, E, 0, E.len, [ta - 0.8, ta + 0.1, tb - 0.8, tb + 0.1], 0.2, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
}

/**
 * Cuts a span of wall into rows of at most 3.2 m of cladding.
 * @param {!Array} zones
 * @param {number} z0
 * @param {number} z1
 */
function rows(zones, z0, z1) {
  const n = Math.max(1, Math.ceil((z1 - z0) / 3.2));
  for (let k = 0; k < n; k++) {
    zones.push([z0 + ((z1 - z0) * k) / n, z0 + ((z1 - z0) * (k + 1)) / n, 'clad']);
  }
}

/**
 * Where along an edge the roof's spans bend: the edge crosses a line v = c.
 * @param {!Object} E
 * @param {{F: !Object, vs: !Array<number>}} cuts
 * @return {!Array<number>} Distances along the edge, sorted.
 */
function bendsOn(E, cuts) {
  if (!cuts) {
    return [];
  }
  const va = local(cuts.F, ...E.A)[1];
  const vb = local(cuts.F, ...E.B)[1];
  const out = [];
  for (const c of cuts.vs) {
    if ((va - c) * (vb - c) < 0) {
      out.push(((c - va) / (vb - va)) * E.len);
    }
  }
  return out.sort((a, b) => a - b);
}

/**
 * Whether open ground lies before an edge: no other building 8 m out.
 * @param {!Object} E
 * @return {boolean}
 */
function openBefore(E) {
  for (const f of [0.3, 0.5, 0.7]) {
    const x = E.A[0] + E.d[0] * E.len * f + E.n[0] * 8;
    const y = E.A[1] + E.d[1] * E.len * f + E.n[1] * 8;
    if (MAP.buildings.some(b => pip(x, y, b.p))) {
      return false;
    }
  }
  return true;
}

/**
 * A roller gate set into a wall: the gate in its reveal, a lintel, its
 * number on a blue plate, a lamp, two yellow bollards.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {number} base
 * @param {number} gh
 * @param {number} no
 * @param {function(!Array<number>, !Array<number>)} keepDoor
 * @return {number} The next number.
 */
function gateIn(p, E, s0, s1, base, gh, no, keepDoor) {
  const g0 = groundOf(E, s0) - 0.2;
  const g1 = groundOf(E, s1) - 0.2;
  const zt = base + gh;
  const deep = -0.3;
  face(p.main, E, s0, s1, [g0, zt, g1, zt], deep, 'gate', WHITE, [0, 1, 0, 1, 0, 1]);
  // the reveals and the lintel
  const conc = lin('#c8c2b6');
  for (const s of [s0, s1]) {
    const L = lightOf(E.d) * 0.8;
    const g = groundOf(E, s) - 0.2;
    poly(p.main, [wp(E, s, 0, g), wp(E, s, deep, g), wp(E, s, deep, zt), wp(E, s, 0, zt)], [uvIn('conc', 0, 0), uvIn('conc', 0.2, 0), uvIn('conc', 0.2, 1), uvIn('conc', 0, 1)], conc, L);
  }
  poly(p.main, [wp(E, s0, 0, zt), wp(E, s1, 0, zt), wp(E, s1, deep, zt), wp(E, s0, deep, zt)], [uvIn('conc', 0, 0), uvIn('conc', 1, 0), uvIn('conc', 1, 0.2), uvIn('conc', 0, 0.2)], conc, 0.6);
  boxOn(p.main, E, (s0 + s1) / 2, (s1 - s0) / 2 + 0.3, 0.2, zt, zt + 0.45, 'conc', lin('#d4cec2'));
  // the number, above the lintel and off it
  const mid = (s0 + s1) / 2;
  const digits = String(no);
  const dw = 0.55;
  for (let k = 0; k < digits.length; k++) {
    const d = Number(digits[k]);
    const sc = mid + ((digits.length - 1) / 2 - k) * dw;
    face(p.detail, E, sc - dw / 2, sc + dw / 2, [zt + 0.6, zt + 1.15, zt + 0.6, zt + 1.15], 0.06, 'digits', WHITE, [d / 10, (d + 1) / 10, 0, 1, 0, 1]);
  }
  lamp(p.detail, wp(E, mid + digits.length * dw / 2 + 0.9, 0.05, zt + 1.1), E.n);
  for (const s of [s0 - 0.2, s1 + 0.2]) {
    const [x, , y] = wp(E, s, 0.9, 0);
    const g = groundAt(x, y);
    rod(p.detail, [x, g - 0.1, y], [x, g + 1.1, y], 0.22, 0.22, 6, 'hazard', WHITE);
    rod(p.detail, [x, g + 1.1, y], [x, g + 1.22, y], 0.22, 0.05, 6, 'iron', lin('#2a2a2a'));
  }
  keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
  return no + 1;
}

/**
 * A steel door in a wall: blue, a little roof of iron over it, a warning
 * plate beside it and a lamp.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s Middle along the wall.
 * @param {number} base
 * @param {function(!Array<number>, !Array<number>)} keepDoor
 */
function wallDoor(p, E, s, base, keepDoor) {
  const g = groundOf(E, s);
  if (base - g > 0.6) {
    return;
  }
  face(p.main, E, s - 0.6, s + 0.6, [g - 0.1, g + 2.4, g - 0.1, g + 2.4], 0.04, 'door', WHITE, [0, 1, 0, 1, 0, 1]);
  boxOn(p.main, E, s, 0.9, 0.7, g + 2.55, g + 2.7, 'iron', lin(BLUE));
  face(p.detail, E, s + 0.9, s + 1.35, [g + 1.3, g + 1.75, g + 1.3, g + 1.75], 0.05, 'warn', WHITE, [0, 1, 0, 1, 0, 1]);
  face(p.detail, E, s + 0.9, s + 1.35, [g + 1.8, g + 2.25, g + 1.8, g + 2.25], 0.05, 'order', WHITE, [0, 1, 0, 1, 0, 1]);
  lamp(p.detail, wp(E, s, 0.05, g + 3.1), E.n);
  keepDoor([E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s], E.n);
}

/**
 * A lamp on an iron bracket, the goblin way: a brass hood and glowing glass.
 * @param {!Object} m
 * @param {!Array<number>} p At the wall.
 * @param {!Array<number>} n Outward map normal.
 */
function lamp(m, p, n) {
  const q = [p[0] + n[0] * 0.8, p[1] - 0.1, p[2] + n[1] * 0.8];
  bar(m, [p[0], p[1] + 0.25, p[2]], [q[0], q[1] + 0.25, q[2]], 0.08, 'dark');
  bar(m, [p[0], p[1] - 0.2, p[2]], [p[0] + n[0] * 0.5, p[1] + 0.25, p[2] + n[1] * 0.5], 0.06, 'dark');
  rod(m, [q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 0.25, q[2]], 0.6, 0.16, 8, 'brass', WHITE);
  rod(m, [q[0], q[1] - 0.36, q[2]], [q[0], q[1] - 0.2, q[2]], 0.34, 0.4, 8, 'glow', lin('#ffd890'), GLOW);
}

// ------------------------------------------------------------------ roofs

/**
 * A hall's roof in spans across its width, each a low gable with its ridge
 * along the hall: the height over a map point.
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e Eaves.
 * @param {number} rise
 * @param {number} n Spans.
 * @return {function(number, number): number}
 */
function spansZ(F, ext, e, rise, n) {
  const half = (ext[3] - ext[1]) / (2 * n);
  return (x, y) => {
    const t = Math.max(0, (local(F, x, y)[1] - ext[1]) / half);
    const f = t % 2;
    return e + rise * (f < 1 ? f : 2 - f);
  };
}

/**
 * Lays a roof over an outline in cells of a frame: cut at every bend of
 * the spans so each piece is flat, each cell the whole tile with its tint a
 * little varied, some sheets newer, some rusty.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {function(number, number): number} zAt
 * @param {!Array<number>} vs Where the spans bend, across.
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number} cell
 * @param {!Array<number>=} light A stretch along the hall, as parts of
 *     its length, where the sheets are new and light.
 */
function roofCells(m, q, F, ext, zAt, vs, tile, hex, r, cell, light) {
  const ql = q.map(([x, y]) => local(F, x, y));
  const [u0, v0, u1, v1] = ext;
  const vl = [v0];
  const lines = [...vs, v1].filter(v => v > v0 + 0.05);
  for (const v of lines) {
    const last = vl.at(-1);
    const k = Math.max(1, Math.round((v - last) / cell));
    for (let i = 1; i <= k; i++) {
      vl.push(last + ((v - last) * i) / k);
    }
  }
  const nu = Math.max(1, Math.round((u1 - u0) / cell));
  for (let i = 0; i < nu; i++) {
    const ua = u0 + ((u1 - u0) * i) / nu;
    const ub = u0 + ((u1 - u0) * (i + 1)) / nu;
    for (let j = 0; j + 1 < vl.length; j++) {
      const va = vl[j];
      const vb = vl[j + 1];
      let piece = ql;
      for (const [k, c, sgn] of [[0, ua, 1], [0, ub, -1], [1, va, 1], [1, vb, -1]]) {
        piece = clipLocal(piece, k, c, sgn);
        if (piece.length < 3) {
          break;
        }
      }
      if (piece.length < 3) {
        continue;
      }
      const roll = r();
      const f = ((ua + ub) / 2 - u0) / (u1 - u0);
      // now and then a newer sheet, or one gone rusty
      const tint = light && f > light[0] && f < light[1] ? vary('#e4e4e0', r, 0.06) : roll < 0.05 ? lin(hex, 1.14) : roll < 0.08 ? lin(hex).map((v, i) => v * [1.04, 0.94, 0.84][i]) : vary(hex, r, 0.1);
      const contour = piece.map(([u, v]) => new THREE.Vector2(u, v));
      for (const tri of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const pts = tri.map(k => piece[k]);
        poly(
          m,
          pts.map(([u, v]) => {
            const [x, y] = mapAt(F, u, v);
            return [x, zAt(x, y), y];
          }),
          pts.map(([u, v]) => uvIn(tile, (u - ua) / (ub - ua), (v - va) / (vb - va))),
          tint,
          0.95
        );
      }
    }
  }
}

/**
 * Keeps the part of a local polygon where its coordinate k is on one side.
 * @param {!Array<!Array<number>>} pts
 * @param {number} k 0 for u, 1 for v.
 * @param {number} c
 * @param {number} sgn 1 keeps above c, -1 below.
 * @return {!Array<!Array<number>>}
 */
function clipLocal(pts, k, c, sgn) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const fa = (a[k] - c) * sgn;
    const fb = (b[k] - c) * sgn;
    if (fa >= 0) {
      out.push(a);
    }
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/**
 * Where a line v = c of a frame runs inside an outline: pairs of u.
 * @param {!Array<!Array<number>>} ql The outline in the frame.
 * @param {number} c
 * @return {!Array<!Array<number>>}
 */
function inside(ql, c) {
  const us = [];
  for (let i = 0; i < ql.length; i++) {
    const [ua, va] = ql[i];
    const [ub, vb] = ql[(i + 1) % ql.length];
    if ((va - c) * (vb - c) < 0) {
      us.push(ua + ((c - va) / (vb - va)) * (ub - ua));
    }
  }
  us.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < us.length; i += 2) {
    out.push([us[i], us[i + 1]]);
  }
  return out;
}

/**
 * A low box lying on a roof, following its slope: sides of one tile, a top
 * of another.
 * @param {!Object} m
 * @param {!Object} F
 * @param {function(number, number): number} zAt
 * @param {number} u
 * @param {number} v
 * @param {number} hu Half length along u.
 * @param {number} hv Half width along v.
 * @param {number} h
 * @param {string} side
 * @param {!Array<number>} sideTint
 * @param {string} top
 */
function roofBox(m, F, zAt, u, v, hu, hv, h, side, sideTint, top) {
  const C = [[u - hu, v - hv], [u + hu, v - hv], [u + hu, v + hv], [u - hu, v + hv]].map(([a, b]) => {
    const [x, y] = mapAt(F, a, b);
    return [x, zAt(x, y), y];
  });
  const lo = c => [c[0], c[1] - 0.06, c[2]];
  const hi = c => [c[0], c[1] + h, c[2]];
  quadT(m, hi(C[0]), hi(C[1]), hi(C[2]), hi(C[3]), top, WHITE, 1);
  for (let i = 0; i < 4; i++) {
    const a = C[i];
    const b = C[(i + 1) % 4];
    quadT(m, lo(a), lo(b), hi(b), hi(a), side, sideTint, 0.8, [0, 0, 1, 0.3]);
  }
}

/**
 * Whether a frame rectangle lies inside an outline, with a margin.
 * @param {!Object} F
 * @param {!Array<number>} p Flat outline.
 * @param {number} u
 * @param {number} v
 * @param {number} hu
 * @param {number} hv
 * @return {boolean}
 */
function fits(F, p, u, v, hu, hv) {
  return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([a, b]) => pip(...mapAt(F, u + a * hu, v + b * hv), p));
}

/**
 * The roof of a hall and what stands on it: sheets in spans, ridge caps,
 * the gutters in the valleys, lanterns on the ridge or roof lights in rows,
 * vents, fans and a stack or two.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e
 * @param {number} rise
 * @param {number} n Spans.
 * @param {!Object} w
 * @param {function(): number} r
 * @return {function(number, number): number} The roof's height.
 */
function hallRoof(p, b, q, F, ext, e, rise, n, w, r) {
  const zAt = spansZ(F, ext, e, rise, n);
  const half = (ext[3] - ext[1]) / (2 * n);
  const vs = Array.from({length: 2 * n - 1}, (_, k) => ext[1] + half * (k + 1));
  const tile = w.roof === 'mem' ? 'roofMem' : 'roofFc';
  roofCells(p.main, q, F, ext, zAt, vs, tile, w.hex || '#b0b2b0', r, w.roof === 'mem' ? 6 : 8, w.light);
  const ql = q.map(([x, y]) => local(F, x, y));
  const grey = lin('#8a8c90');
  for (let k = 0; k < 2 * n - 1; k++) {
    const c = ext[1] + half * (k + 1);
    const ridge = k % 2 === 0;
    for (const [ua, ub] of inside(ql, c)) {
      if (ridge) {
        // the ridge cap
        rod(p.main, at(F, ua, c, e + rise + 0.04), at(F, ub, c, e + rise + 0.04), 0.4, 0.4, 3, 'iron', lin('#9a9c9e'), 1, Math.PI / 2);
      } else {
        // the valley gutter, dark and wet
        quadT(p.main, at(F, ua, c - 0.35, zAt(...mapAt(F, ua, c - 0.35)) + 0.07), at(F, ub, c - 0.35, zAt(...mapAt(F, ub, c - 0.35)) + 0.07), at(F, ub, c + 0.35, zAt(...mapAt(F, ub, c + 0.35)) + 0.07), at(F, ua, c + 0.35, zAt(...mapAt(F, ua, c + 0.35)) + 0.07), 'dark', WHITE, 0.8);
      }
      if (ridge && w.lights === 'lantern') {
        lanterns(p, F, ua, ub, c, e + rise, w.n || 3);
      }
    }
  }
  if (w.lights === 'rows') {
    // roof lights down each slope, as dark squares in the aerial photo
    for (let k = 0; k < 2 * n; k++) {
      const v = ext[1] + half * (k + 0.5);
      for (let u = ext[0] + 5; u < ext[2] - 4; u += 6.5) {
        if (fits(F, b.p, u, v, 1.6, 1.8)) {
          roofBox(p.main, F, zAt, u, v, 1.2, 1.5, 0.3, 'iron', grey, 'roofLight');
        }
      }
    }
  }
  // on the big roofs: fans, vents, boxes of the air handling, stacks
  const area = b.a || 600;
  const things = Math.min(14, Math.floor(area / 450));
  for (let k = 0; k < things; k++) {
    const u = ext[0] + 3 + r() * (ext[2] - ext[0] - 6);
    const v = ext[1] + half * (Math.floor(r() * 2 * n) + 0.25 + r() * 0.5);
    if (!fits(F, b.p, u, v, 1.5, 1.5)) {
      continue;
    }
    const [x, y] = mapAt(F, u, v);
    const z = zAt(x, y);
    roofThing(p, x, y, z, k, angleOf(F), r);
  }
  return zAt;
}

/**
 * One thing on a roof by its number: a turning fan vent, a box of the air
 * handling, a riveted stack that steams, a mushroom vent.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} k
 * @param {number} a
 * @param {function(): number} r
 */
function roofThing(p, x, y, z, k, a, r) {
  switch (k % 4) {
    case 0:
      // a fan vent: a drum with a striped cap
      drum(p.main, [x, z - 0.1, y], 0.55, 0.55, 0.7, 8, 'iron', lin('#9a9ca2'));
      drum(p.main, [x, z + 0.6, y], 0.7, 0.2, 0.45, 8, 'iron', lin('#c8cacc'), 'white');
      drum(p.detail, [x, z + 0.3, y], 0.58, 0.58, 0.12, 8, 'ironBand', WHITE);
      break;
    case 1:
      // an air handling box with its fan grate on top
      block(p.main, x, y, z - 0.2, 1.4, 0.65, 0.8, a, 'iron', lin('#a8acb2'), 'grate');
      bar(p.detail, [x - Math.cos(a) * 1.4, z + 0.6, y - Math.sin(a) * 1.4], [x - Math.cos(a) * 3, z + 0.3, y - Math.sin(a) * 3], 0.4, 'iron', lin('#8a8c90'));
      break;
    case 2:
      stack(p, x, y, z - 0.2, 3 + r() * 2.5);
      break;
    default:
      rod(p.main, [x, z - 0.1, y], [x, z + 0.9, y], 0.4, 0.4, 6, 'iron', lin('#7a7c82'));
      drum(p.main, [x, z + 0.9, y], 0.5, 0.05, 0.35, 6, 'iron', lin('#5a5c62'));
  }
}

/**
 * A riveted iron stack: brass bands, a cap, steam.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} z Foot.
 * @param {number} h
 */
function stack(p, x, y, z, h) {
  rod(p.main, [x, z, y], [x, z + h, y], 0.8, 0.62, 8, 'iron', lin('#6a625c'));
  rod(p.main, [x, z + h, y], [x, z + h + 0.55, y], 1.0, 0.3, 8, 'iron', lin('#3a3634'));
  for (const f of [0.25, 0.6]) {
    rod(p.detail, [x, z + h * f, y], [x, z + h * f + 0.22, y], 0.86, 0.84, 8, 'brass');
  }
  STEAM.push([x, z + h + 0.6, y]);
}

/**
 * Ridge lanterns: long glazed prisms along a ridge, as on the north hall.
 * @param {!Object} p
 * @param {!Object} F
 * @param {number} ua
 * @param {number} ub
 * @param {number} v
 * @param {number} z Ridge height.
 * @param {number} n
 */
function lanterns(p, F, ua, ub, v, z, n) {
  const len = ub - ua;
  const each = (len * 0.62) / n;
  const gap = (len - each * n) / (n + 1);
  const hw = 1.6;
  const h = 0.9;
  for (let k = 0; k < n; k++) {
    const a = ua + gap * (k + 1) + each * k;
    const b = a + each;
    const pieces = Math.max(1, Math.round(each / 4));
    for (let i = 0; i < pieces; i++) {
      const s0 = a + (each * i) / pieces;
      const s1 = a + (each * (i + 1)) / pieces;
      for (const side of [-1, 1]) {
        const lo0 = at(F, s0, v + side * hw, z - 0.12);
        const lo1 = at(F, s1, v + side * hw, z - 0.12);
        const up0 = at(F, s0, v + side * hw, z + 0.35);
        const up1 = at(F, s1, v + side * hw, z + 0.35);
        const top0 = at(F, s0, v, z + h);
        const top1 = at(F, s1, v, z + h);
        // the upstand of iron, then the glazed slope
        quadT(p.main, lo0, lo1, up1, up0, 'iron', lin('#8a8c90'), 0.85, [0, 0, 1, 0.2]);
        quadT(p.main, up0, up1, top1, top0, 'glazing', WHITE, side < 0 ? 1 : 0.85);
      }
    }
    // the gable ends
    for (const s of [a, b]) {
      poly(p.main, [at(F, s, v - hw, z - 0.12), at(F, s, v + hw, z - 0.12), at(F, s, v + hw, z + 0.35), at(F, s, v, z + h), at(F, s, v - hw, z + 0.35)], [0, 1, 1, 0.5, 0].map((t, i) => uvIn('iron', t, [0, 0, 0.3, 0.6, 0.3][i])), lin('#8a8c90'), 0.8);
    }
    rod(p.detail, at(F, a, v, z + h + 0.05), at(F, b, v, z + h + 0.05), 0.2, 0.2, 4, 'iron', lin(BLUE));
  }
}

/**
 * The angle of a frame's u axis, in radians.
 * @param {!Object} F
 * @return {number}
 */
const angleOf = F => Math.atan2(F.uy, F.ux);

// ------------------------------------------------------------------ halls

/**
 * A hall of the works: precast walls round its outline, a roof in spans
 * (gables across, a flat roof behind a parapet for the plain ones), signs.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 * @param {number} gateNo
 * @return {number} The next gate number.
 */
function hall(p, b, w, r, ctx, gateNo) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const base = hi;
  const big = b.a > 600;
  const F = frame(...centre(q), b.dir !== undefined ? b.dir : longestDir(q));
  const ext = extent(F, q);
  const width = ext[3] - ext[1];
  const n = w.spans || (big ? Math.max(1, Math.round(width / 21)) : 1);
  const pitched = b.r === 'g' || b.r === 'p';
  const rise = pitched ? Math.max(0.5, b.t || 1) * (n > 1 ? 0.9 : 1) : big ? 0.9 : 0.4;
  const h = Math.max(2.4, b.h || 4);
  const e = base + (pitched ? h - rise * 0.5 : h - 0.6);
  const half = width / (2 * n);
  const vs = Array.from({length: 2 * n - 1}, (_, k) => ext[1] + half * (k + 1));
  const zAt = hallRoof(p, b, q, F, ext, e, rise, n, w, r);
  // pitched: the walls follow the roof; plain: a parapet hides it
  const parapet = !pitched;
  const zp = e + rise + 0.55;
  const top = parapet ? () => zp : zAt;
  farShell(q, base, top, '#e8e4da');
  roofCells(FAR, q, F, ext, zAt, vs, w.roof === 'mem' ? 'roofMem' : 'roofFc', w.hex || '#b0b2b0', r, 24);
  gateNo = hallWalls(p, q, base, top, parapet ? null : {F, vs}, {
    big,
    wallHex: w.wall || (big ? '#f2ede2' : '#e2dccc'),
    plinth: big ? Math.min(2.6, (e - base) * 0.3) : Math.min(1.2, (e - base) * 0.3),
    ribbon: big && e - base > 6.5 ? e - 2.6 : null,
    gates: big || b.a > 150,
    keepDoor: ctx.keepDoor,
    gateNo,
  });
  if (parapet) {
    parapetInside(p, q, e + rise * 0.5, zp);
  }
  if (w.sign) {
    const E = facingEdge(q, w.sign);
    const sw = Math.min(18, E.len - 6);
    const zs = e - 1.8;
    signOn(p.main, E, E.len / 2 + 2.6, zs, sw, sw / 6.4, 'signWorks');
    signOn(p.main, E, E.len / 2 - sw / 2 - 1.2, zs, 3.6, 2.7, 'kr');
  }
  if (w.logo) {
    const E = facingEdge(q, w.logo);
    signOn(p.main, E, E.len / 2, e - 3.2, 5.6, 4.9, 'krWord');
  }
  ctx.own(b, zp);
  return gateNo;
}

/**
 * The inside of a parapet seen from above: a dark iron face, a light coping.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} z0
 * @param {number} z1
 */
function parapetInside(p, q, z0, z1) {
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    band(p.main, E, 0, E.len, z0, z1, -0.3, 'ironBand', lin('#9a9ca4'), 8);
  }
}

/**
 * A sign standing off a wall, its front read from outside.
 * @param {!Object} m
 * @param {!Object} E
 * @param {number} s Middle along the edge.
 * @param {number} z Middle.
 * @param {number} w
 * @param {number} h
 * @param {string} tile
 */
function signOn(m, E, s, z, w, h, tile) {
  sign(m, wp(E, s, 0.5, z), E.n, w, h, tile, 0.14);
  // brackets back to the wall
  for (const k of [-0.35, 0.35]) {
    bar(m, wp(E, s + k * w, 0.42, z + h * 0.3), wp(E, s + k * w, 0, z + h * 0.3), 0.1, 'dark');
  }
}

/**
 * A higher block of the batching plant on the hall's roof: cream cladding
 * with a ribbon of windows, the blue fascia, a gravel roof behind it, the
 * air handling and a dust filter on top.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} h
 * @param {function(): number} r
 * @param {number=} from Where its walls start, over the ground.
 */
function plantBlock(p, q, h, r, from = 7.4) {
  const [, hi] = groundRange(q);
  const z = hi + h;
  const z0 = hi + from;
  farShell(q, z0, () => z, CREAM, 'tclad');
  flat(FAR, q, z - 0.3, 'gravel', '#b4ab98', r, 12, 0.95);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const n = Math.max(1, Math.round(E.len / 4));
    for (let k = 0; k < n; k++) {
      const a = (E.len * k) / n;
      const b = (E.len * (k + 1)) / n;
      face(p.main, E, a, b, [z0, z - 2.6, z0, z - 2.6], 0, 'tclad', lin(CREAM), [0, 1, 0, 0.6, 0, 0.6]);
      face(p.main, E, a, b, [z - 2.6, z - 1.4, z - 2.6, z - 1.4], 0, 'ribbon', WHITE, [0, 1, 0, 1, 0, 1]);
      face(p.main, E, a, b, [z - 1.4, z, z - 1.4, z], 0, 'tclad', lin(CREAM), [0, 1, 0.6, 0.8, 0.6, 0.8]);
    }
    face(p.main, E, 0, E.len + 0.3, [z - 0.6, z + 0.25, z - 0.6, z + 0.25], 0.3, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
    band(p.main, E, 0, E.len, z - 0.35, z + 0.25, -0.25, 'ironBand', lin('#a0a2a8'), 8);
    boxOn(p.main, E, 0, 0.3, 0.3, z0, z + 0.25, 'iron', lin(BLUE));
  }
  flat(p.main, q, z - 0.3, 'gravel', '#b4ab98', r, 6, 0.95);
  const [cx, cy] = centre(q);
  const F = frame(cx, cy, longestDir(q));
  block(p.main, cx, cy, z - 0.35, 1.8, 0.8, 1.1, angleOf(F), 'iron', lin('#b0b4ba'), 'grate');
  // a dust filter: a riveted box on legs, its brass vent and steam
  const [fx, fy] = mapAt(F, 3, 0);
  if (pip(fx, fy, q.flat())) {
    block(p.main, fx, fy, z + 0.6, 0.9, 0.9, 0.9, angleOf(F), 'iron', lin('#8a8e98'), 'iron');
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [lx, ly] = mapAt(F, 3 + a * 0.8, c * 0.8);
      bar(p.detail, [lx, z - 0.3, ly], [lx, z + 0.7, ly], 0.12, 'iron', lin(IRON));
    }
    rod(p.main, [fx, z + 2.4, fy], [fx, z + 3.6, fy], 0.5, 0.36, 8, 'brass');
    STEAM.push([fx, z + 3.7, fy]);
  }
}

// ------------------------------------------------------------------ tower

/**
 * The mixing tower: a bay below where the mixers load, cream cladding
 * between blue iron corners, ribbons of windows, riveted bands, the KR over
 * RÖCKELEIN high up towards the village and the fields, a catwalk, a winch
 * house on the roof with the steaming stack and a red light, and a great
 * brass cog that turns on its east face.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function tower(p, b, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + b.h;
  const bay = hi + 4.6;
  const cream = lin(CREAM);
  farShell(q, hi, () => z, CREAM, 'tclad');
  flat(FAR, q, z - 0.15, 'gravel', '#a8a090', r, 12, 0.95);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.5) {
      continue;
    }
    // the loading bay: the mixers drive in from north and south
    const open = Math.abs(E.n[1]) > 0.7 && E.len > 5;
    if (open) {
      face(p.main, E, 0.4, E.len - 0.4, [groundOf(E, 0.4) - 0.2, bay, groundOf(E, E.len - 0.4) - 0.2, bay], -0.4, 'gate', WHITE, [0, 1, 0, 1, 0, 1]);
      band(p.main, E, 0, E.len, bay - 0.7, bay, 0.05, 'hazard', WHITE, 2.2);
    } else {
      band(p.main, E, 0, E.len, hi - 0.3, bay, 0, 'plinth', lin(CONC), 4);
    }
    // the body in storeys: cladding, a ribbon every second storey
    let k = 0;
    for (let zz = bay; zz < z - 0.1; zz += 3.4, k++) {
      const top = Math.min(z, zz + 3.4);
      const n = Math.max(1, Math.round(E.len / 4.5));
      for (let c = 0; c < n; c++) {
        const a = (E.len * c) / n;
        const bb = (E.len * (c + 1)) / n;
        if (k % 2 === 1 && top - zz > 2) {
          face(p.main, E, a, bb, [zz, zz + 1.6, zz, zz + 1.6], 0, 'tclad', cream, [0, 1, 0, 0.36, 0, 0.36]);
          face(p.main, E, a, bb, [zz + 1.6, zz + 2.8, zz + 1.6, zz + 2.8], 0, 'ribbon', WHITE, [0, 1, 0, 1, 0, 1]);
          face(p.main, E, a, bb, [zz + 2.8, top, zz + 2.8, top], 0, 'tclad', cream, [0, 1, 0.6, 0.72, 0.6, 0.72]);
        } else {
          face(p.main, E, a, bb, [zz, top, zz, top], 0, 'tclad', cream, [0, 1, 0, (top - zz) / 7, 0, (top - zz) / 7]);
        }
      }
      band(p.detail, E, -0.1, E.len + 0.1, zz - 0.22, zz + 0.22, 0.1, 'ironBand', WHITE, 4);
    }
    face(p.main, E, -0.2, E.len + 0.45, [z - 1, z + 0.3, z - 1, z + 0.3], 0.45, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
    band(p.main, E, 0, E.len, z - 0.2, z + 0.3, -0.25, 'ironBand', WHITE, 4);
  }
  for (const [x, y] of q) {
    bar(p.main, [x, hi - 0.3, y], [x, z + 0.3, y], 0.5, 'iron', lin(BLUE));
  }
  flat(p.main, q, z - 0.15, 'gravel', '#a8a090', r, 4, 0.95);
  const F = frame(...centre(q), longestDir(q));
  const [u0, v0, u1, v1] = extent(F, q);
  // the KR over RÖCKELEIN towards the village and the fields
  for (const toward of [[1440, 1150], [1491, 1320]]) {
    const E = facingEdge(q, toward);
    const pw = Math.min(7.6, E.len + 0.4);
    signOn(p.main, E, E.len / 2, z - 4.4, pw, pw / 1.14, 'krWord');
    sign(FAR, wp(E, E.len / 2, 0.5, z - 4.4), E.n, pw, pw / 1.14, 'krWord', 0.14);
  }
  // the catwalk round the top with a yellow rail
  const [cx, cy] = centre(q);
  const out = pt => {
    const dd = Math.hypot(pt[0] - cx, pt[1] - cy);
    return [pt[0] + ((pt[0] - cx) / dd) * 1.1, pt[1] + ((pt[1] - cy) / dd) * 1.1];
  };
  const zc = z - 8.2;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const [ax, ay] = out(A);
    const [bx, by] = out(B);
    quadT(p.main, [A[0], zc, A[1]], [B[0], zc, B[1]], [bx, zc, by], [ax, zc, ay], 'grate', WHITE, 0.9);
    bar(p.detail, [ax, zc + 1.1, ay], [bx, zc + 1.1, by], 0.08, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc + 0.55, ay], [bx, zc + 0.55, by], 0.06, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc, ay], [ax, zc + 1.1, ay], 0.08, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc - 0.1, ay], [A[0], zc - 0.9, A[1]], 0.1, 'iron', lin(IRON));
    // the roof rail
    bar(p.detail, [A[0], z + 1.3, A[1]], [B[0], z + 1.3, B[1]], 0.07, 'iron', lin(YELLOW));
    bar(p.detail, [A[0], z + 0.3, A[1]], [A[0], z + 1.3, A[1]], 0.07, 'iron', lin(YELLOW));
  }
  // the winch house on the roof, its stack and the red light
  const [wx, wy] = mapAt(F, (u0 + u1) / 2 + 0.6, (v0 + v1) / 2);
  block(p.main, wx, wy, z - 0.1, 2.2, 1.3, 1.8, angleOf(F), 'iron', lin('#b8bcc4'), 'iron');
  block(p.main, wx, wy, z + 2.5, 2.4, 0.15, 2.0, angleOf(F), 'iron', lin(BLUE), 'roofFc');
  const [sx, sy] = mapAt(F, u0 + 1.2, v0 + 1.2);
  stack(p, sx, sy, z - 0.1, 5);
  rod(p.main, [wx, z + 2.8, wy], [wx, z + 6.5, wy], 0.12, 0.06, 4, 'iron', lin(IRON));
  drum(p.main, [wx, z + 6.5, wy], 0.22, 0.22, 0.3, 6, 'glow', lin('#ff3020'), null);
  rod(p.main, [wx, z + 6.45, wy], [wx, z + 6.85, wy], 0.5, 0.5, 6, 'glow', lin('#ff3020'), GLOW);
  // floodlights on the corners
  for (const [x, y] of [q[0], q[Math.floor(q.length / 2)]]) {
    const [ox, oy] = out([x, y]);
    const g = [ox - x, oy - y];
    lamp(p.detail, [x, z - 1.3, y], [g[0] / 1.1, g[1] / 1.1]);
  }
  // the great cog on the east face, turning; a little one beside it
  const E = facingEdge(q, [1560, 1240]);
  const c = wp(E, 2.9, 0.55, hi + 8.6);
  cogMover(c, [E.n[0], 0, E.n[1]], 2.4, 0.35);
  const c2 = wp(E, 3.4, 0.5, hi + 12.3);
  cogMover(c2, [E.n[0], 0, E.n[1]], 1.25, -0.67);
  rod(p.main, wp(E, 2.9, 0, hi + 8.6), wp(E, 2.9, 0.5, hi + 8.6), 1.2, 1.2, 8, 'iron', lin(IRON));
  rod(p.main, wp(E, 3.4, 0, hi + 12.3), wp(E, 3.4, 0.45, hi + 12.3), 0.8, 0.8, 8, 'iron', lin(IRON));
  // gauges by the cog
  for (const [s, zz] of [[0.8, hi + 5.6], [1.6, hi + 5.6]]) {
    face(p.detail, E, s - 0.35, s + 0.35, [zz - 0.35, zz + 0.35, zz - 0.35, zz + 0.35], 0.08, 'gauge', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  // a steel stair zigzags up the east face to the catwalk
  stairs(p, E, 6.1, E.len - 0.3, hi, zc);
  // pipes up the north-east corner, flanged in brass, into the top storey
  for (const [s, t] of [[0.35, 0.34], [0.95, 0.26]]) {
    const foot = wp(E, s, 0.35, hi - 0.2);
    const head = wp(E, s, 0.35, z - 2);
    rod(p.main, foot, head, t, t, 6, 'iron', lin('#8a8e96'));
    rod(p.main, head, wp(E, s, -0.1, z - 2), t, t, 6, 'iron', lin('#8a8e96'));
    for (let zz = hi + 1.5; zz < z - 2.5; zz += 3) {
      rod(p.detail, wp(E, s, 0.35, zz), wp(E, s, 0.35, zz + 0.16), t + 0.12, t + 0.12, 6, 'brass');
    }
  }
  // a hoist beam over the south edge, its chain and hook
  const S = facingEdge(q, [1491, 1320]);
  const hb0 = wp(S, S.len / 2, -2.5, z + 2.9);
  const hb1 = wp(S, S.len / 2, 2.2, z + 2.9);
  bar(p.main, hb0, hb1, 0.4, 'iron', lin(YELLOW));
  bar(p.main, wp(S, S.len / 2, -2.5, z), hb0, 0.3, 'iron', lin(IRON));
  rod(p.main, wp(S, S.len / 2, 1.9, z + 2.75), wp(S, S.len / 2, 1.9, z - 3.6), 0.07, 0.07, 3, 'dark');
  block(p.main, ...xyOf(wp(S, S.len / 2, 1.9, 0)), z - 4.1, 0.22, 0.25, 0.15, 0, 'hazard', WHITE, 'iron');
  rod(p.main, wp(S, S.len / 2, 1.9, z - 4.1), wp(S, S.len / 2, 1.9, z - 4.6), 0.14, 0.06, 6, 'brass');
  ctx.own(b, z + 3);
}

/**
 * A cog that turns: a brass wheel facing along an axis, built round its hub.
 * @param {!Array<number>} c Hub, scene point.
 * @param {!Array<number>} axis Unit, the way it faces.
 * @param {number} rad
 * @param {number} speed Radians a second.
 */
function cogMover(c, axis, rad, speed) {
  const m = list();
  const ax = new THREE.Vector3(...axis);
  const s = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(s, ax).normalize();
  const n = 20;
  const P = (a, rr, off) => [s.x * Math.cos(a) * rr + u.x * Math.sin(a) * rr + ax.x * off, s.y * Math.cos(a) * rr + u.y * Math.sin(a) * rr + ax.y * off, s.z * Math.cos(a) * rr + u.z * Math.sin(a) * rr + ax.z * off];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    // the face, mapped onto the painted cog
    poly(m, [P(0, 0, 0.2), P(a0, rad, 0.2), P(a1, rad, 0.2)], [uvIn('cog', 0.5, 0.5), uvIn('cog', 0.5 + Math.cos(a0) * 0.41, 0.5 + Math.sin(a0) * 0.41), uvIn('cog', 0.5 + Math.cos(a1) * 0.41, 0.5 + Math.sin(a1) * 0.41)], WHITE, 1);
    // the rim and a tooth on every other step
    quadT(m, P(a0, rad, -0.2), P(a1, rad, -0.2), P(a1, rad, 0.2), P(a0, rad, 0.2), 'brass', WHITE, 0.8);
    if (k % 2 === 0) {
      const t0 = a0 + 0.05;
      const t1 = a1 - 0.05;
      const R = rad + 0.32;
      quadT(m, P(t0, R, 0.2), P(t1, R, 0.2), P(t1, rad, 0.2), P(t0, rad, 0.2), 'brass', WHITE, 1);
      quadT(m, P(t0, R, -0.2), P(t1, R, -0.2), P(t1, R, 0.2), P(t0, R, 0.2), 'brass', WHITE, 0.9);
      quadT(m, P(t0, rad, -0.2), P(t0, R, -0.2), P(t0, R, 0.2), P(t0, rad, 0.2), 'brass', WHITE, 0.7);
      quadT(m, P(t1, R, -0.2), P(t1, rad, -0.2), P(t1, rad, 0.2), P(t1, R, 0.2), 'brass', WHITE, 0.7);
    }
  }
  MOVERS.push({kind: 'spin', m, at: c, axis: ax, speed});
}

/**
 * A steel stair against a wall, zigzagging up in flights of half a storey
 * between landings: grating treads, yellow rails, dark stringers and posts.
 * @param {!Object} p
 * @param {!Object} E The wall.
 * @param {number} s0 Where the flights start along it.
 * @param {number} s1 Where they turn.
 * @param {number} g The ground.
 * @param {number} top Where they end.
 */
function stairs(p, E, s0, s1, g, top) {
  const n = Math.max(1, Math.round((top - g) / 1.7));
  const rise = (top - g) / n;
  const yellow = lin(YELLOW);
  const dark = lin(IRON);
  const lw = 0.7;
  for (let k = 0; k < n; k++) {
    const up = k % 2 === 0;
    const a = up ? s0 + lw : s1 - lw;
    const b = up ? s1 - lw : s0 + lw;
    const za = g + k * rise;
    const zb = za + rise;
    // the flight, its treads as a sloping grating
    quadT(p.detail, wp(E, a, 0.35, za), wp(E, b, 0.35, zb), wp(E, b, 1.45, zb), wp(E, a, 1.45, za), 'grate', WHITE, 0.9);
    quadT(p.main, wp(E, a, 0.3, za - 0.15), wp(E, b, 0.3, zb - 0.15), wp(E, b, 1.5, zb - 0.15), wp(E, a, 1.5, za - 0.15), 'iron', dark, 0.6, [0, 0, 1, 0.2]);
    bar(p.main, wp(E, a, 1.5, za - 0.1), wp(E, b, 1.5, zb - 0.1), 0.1, 'iron', dark);
    bar(p.detail, wp(E, a, 1.5, za + 1), wp(E, b, 1.5, zb + 1), 0.07, 'iron', yellow);
    bar(p.detail, wp(E, a, 1.5, za + 0.5), wp(E, b, 1.5, zb + 0.5), 0.05, 'iron', yellow);
    // the landing at its head, on a post
    const land = up ? [s1 - lw, s1] : [s0, s0 + lw];
    quadT(p.main, wp(E, land[0], 0.3, zb), wp(E, land[1], 0.3, zb), wp(E, land[1], 1.5, zb), wp(E, land[0], 1.5, zb), 'grate', WHITE, 0.9);
    const ps = up ? s1 : s0;
    const [px, , py] = wp(E, ps, 1.5, 0);
    bar(p.main, [px, groundAt(px, py) - 0.2, py], [px, zb + 1.05, py], 0.12, 'iron', dark);
    bar(p.detail, wp(E, land[0], 1.5, zb + 1), wp(E, land[1], 1.5, zb + 1), 0.07, 'iron', yellow);
    bar(p.detail, wp(E, ps, 0.3, zb + 1), wp(E, ps, 1.5, zb + 1), 0.07, 'iron', yellow);
  }
  const [fx, , fy] = wp(E, (s0 + s1) / 2, 0.9, 0);
  fileTrunk(fx, fy, 1);
}

/**
 * A scene point as a map point.
 * @param {!Array<number>} pt
 * @return {!Array<number>}
 */
const xyOf = pt => [pt[0], pt[2]];

/**
 * The control cabin of the batching plant by the tower: windows all round,
 * a KR plate, an aerial.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} ctx
 */
function cabin(p, b, ctx) {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const z = hi + Math.max(2.8, b.h || 2.8);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    band(p.main, E, 0, E.len, lo - 0.3, hi + 1.1, 0, 'plinth', lin(CONC), 3);
    band(p.main, E, 0, E.len, hi + 1.1, z - 0.5, 0, 'ribbon', WHITE, 2.2);
    face(p.main, E, -0.1, E.len + 0.3, [z - 0.5, z + 0.15, z - 0.5, z + 0.15], 0.3, 'fascia', WHITE, [0, 0.5, 0, 1, 0, 1]);
  }
  flat(p.main, q, z, 'iron', '#9a9ca2', () => 0.5, 3, 0.9);
  const E = facingEdge(q, [1470, 1245]);
  signOn(p.main, E, E.len / 2, z - 1.3, 1.2, 0.9, 'kr');
  const [cx, cy] = centre(q);
  rod(p.detail, [cx, z, cy], [cx, z + 3, cy], 0.06, 0.03, 4, 'iron', lin(IRON));
  ctx.own(b, z);
}

// ------------------------------------------------------------------ silos

/**
 * A slim blue silo on a frame of riveted legs: a cone below with a gauge
 * and a valve wheel, riveted bands round the body, a cone lid with a yellow
 * rail and a dust filter, a caged ladder up the west side, a red light on
 * the higher one.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 * @param {function(): number} r
 */
function silo(p, x, y, rad, h, r) {
  const g = groundAt(x, y);
  rod(FAR, [x, g + 3, y], [x, g + h - 2, y], rad * 2, rad * 2, 8, 'iron', lin(SILO));
  rod(FAR, [x, g + h - 2, y], [x, g + h, y], rad * 2, 0.8, 8, 'iron', lin('#244a90'));
  const legs = 6.5;
  for (const a of [0.8, 2.4, 3.9, 5.5]) {
    const lx = x + Math.cos(a) * rad * 0.9;
    const ly = y + Math.sin(a) * rad * 0.9;
    bar(p.main, [lx, g - 0.2, ly], [lx, g + legs + 0.6, ly], 0.38, 'iron', lin(IRON));
    block(p.detail, lx, ly, g - 0.1, 0.4, 0.15, 0.4, a, 'conc', lin(CONC));
  }
  drum(p.main, [x, g + legs - 0.1, y], rad + 0.15, rad + 0.15, 0.5, 12, 'ironBand', WHITE);
  rod(p.main, [x, g + legs - 3, y], [x, g + legs + 0.6, y], 0.7, rad * 2, 12, 'iron', lin('#2a5aa8'));
  drumStack(p.main, [x, g + legs + 0.6, y], rad, h - legs - 2.6, SILO);
  for (let z = g + legs + 2.5; z < g + h - 2.5; z += 4.5) {
    drum(p.detail, [x, z, y], rad + 0.07, rad + 0.07, 0.4, 12, 'ironBand', WHITE, null, 3);
  }
  rod(p.main, [x, g + h - 2, y], [x, g + h - 0.5, y], rad * 2, 0.9, 12, 'iron', lin('#244a90'));
  // the dust filter on top, its brass vent
  block(p.main, x, y, g + h - 0.9, 0.55, 0.5, 0.55, 0.3, 'iron', lin('#9aa0aa'), 'grate');
  rod(p.main, [x, g + h + 0.1, y], [x, g + h + 0.9, y], 0.32, 0.22, 6, 'brass');
  // a yellow rail round the lid
  for (let k = 0; k < 10; k++) {
    const a0 = (k / 10) * TAU;
    const a1 = ((k + 1) / 10) * TAU;
    const R = rad * 0.8;
    bar(p.detail, [x + Math.cos(a0) * R, g + h - 0.2, y + Math.sin(a0) * R], [x + Math.cos(a1) * R, g + h - 0.2, y + Math.sin(a1) * R], 0.06, 'iron', lin(YELLOW));
    bar(p.detail, [x + Math.cos(a0) * R, g + h - 1.15, y + Math.sin(a0) * R], [x + Math.cos(a0) * R, g + h - 0.2, y + Math.sin(a0) * R], 0.06, 'iron', lin(YELLOW));
  }
  // the ladder with its cage, up the west side
  const lx = x - rad - 0.4;
  for (const dy of [-0.3, 0.3]) {
    bar(p.detail, [lx, g + legs, y + dy], [lx, g + h - 1.5, y + dy], 0.06, 'iron', lin(YELLOW));
  }
  for (let z = g + legs + 0.3; z < g + h - 1.5; z += 0.6) {
    bar(p.detail, [lx, z, y - 0.3], [lx, z, y + 0.3], 0.04, 'iron', lin(YELLOW));
  }
  for (let z = g + legs + 2.5; z < g + h - 1.5; z += 1.5) {
    for (let k = 0; k < 6; k++) {
      const a0 = Math.PI / 2 + (k / 6) * Math.PI;
      const a1 = Math.PI / 2 + ((k + 1) / 6) * Math.PI;
      bar(p.detail, [lx + Math.cos(a0) * 0.45 - 0.1, z, y + Math.sin(a0) * 0.45], [lx + Math.cos(a1) * 0.45 - 0.1, z, y + Math.sin(a1) * 0.45], 0.05, 'iron', lin(YELLOW));
    }
  }
  // a gauge and a valve wheel at the cone
  const gz = g + legs - 1.2;
  quadT(p.detail, [x + rad * 0.55, gz - 0.3, y - 0.3], [x + rad * 0.55, gz - 0.3, y + 0.3], [x + rad * 0.55, gz + 0.3, y + 0.3], [x + rad * 0.55, gz + 0.3, y - 0.3], 'gauge');
  wheel(p.detail, [x - rad * 0.4, gz - 1.6, y + 0.6], 0.4);
  if (h > 30.5) {
    rod(p.main, [x, g + h + 0.9, y], [x, g + h + 1.3, y], 0.4, 0.4, 6, 'glow', lin('#ff3020'), GLOW);
  } else {
    // the emblem towards the village
    const n = [-0.94, -0.34];
    sign(p.main, [x + n[0] * (rad + 0.25), g + h - 6, y + n[1] * (rad + 0.25)], n, 2.6, 1.95, 'kr', 0.12);
  }
  fileTrunk(x, y, rad);
}

/**
 * A valve wheel: a ring of iron with four spokes, lying flat.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {number} rad
 */
function wheel(m, c, rad) {
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * TAU;
    const a1 = ((k + 1) / 8) * TAU;
    bar(m, [c[0] + Math.cos(a0) * rad, c[1], c[2] + Math.sin(a0) * rad], [c[0] + Math.cos(a1) * rad, c[1], c[2] + Math.sin(a1) * rad], 0.07, 'iron', lin('#c81a10'));
  }
  bar(m, [c[0] - rad, c[1], c[2]], [c[0] + rad, c[1], c[2]], 0.05, 'iron', lin('#c81a10'));
  bar(m, [c[0], c[1], c[2] - rad], [c[0], c[1], c[2] + rad], 0.05, 'iron', lin('#c81a10'));
  bar(m, [c[0], c[1] - 1, c[2]], [c[0], c[1], c[2]], 0.08, 'iron', lin(IRON));
}

/**
 * A cement silo standing out of a hall's roof: its body, a cone lid, a
 * filter and rail.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 */
function roofSilo(p, x, y, rad, h) {
  const g = groundAt(x, y);
  drumStack(p.main, [x, g + 12.6, y], rad, h - 14, '#c8ccd0');
  for (let z = g + 14; z < g + h - 2; z += 3) {
    drum(p.detail, [x, z, y], rad + 0.06, rad + 0.06, 0.35, 12, 'ironBand', WHITE, null, 3);
  }
  rod(p.main, [x, g + h - 1.4, y], [x, g + h - 0.2, y], rad * 2, 0.8, 12, 'iron', lin('#8a8e96'));
  block(p.main, x, y, g + h - 0.5, 0.5, 0.45, 0.5, 0.2, 'iron', lin('#9aa0aa'), 'grate');
  rod(p.main, [x, g + h + 0.4, y], [x, g + h + 1.1, y], 0.3, 0.2, 6, 'brass');
  STEAM.push([x, g + h + 1.2, y]);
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
 * The screw conveyors from the silos' cones up into the tower: grey tubes
 * with flanges and a brass motor at the head.
 * @param {!Object} p
 */
function screws(p) {
  for (const [x, y] of SILOS) {
    const g = groundAt(x, y);
    const a = [x, g + 3.6, y + 0.4];
    const b = [x - 1.2, g + 13.6, 1234.2];
    rod(p.main, a, b, 0.5, 0.5, 6, 'iron', lin('#9aa0a8'));
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      const c = a.map((v, i) => v + (b[i] - v) * t);
      const d = a.map((v, i) => v + (b[i] - v) * (t + 0.02));
      rod(p.detail, c, d, 0.66, 0.66, 6, 'ironBand');
    }
    drum(p.main, [b[0], b[1] - 0.4, b[2] - 0.6], 0.4, 0.4, 0.8, 8, 'brass', WHITE);
  }
}

// ------------------------------------------------------------------ belts

/**
 * A belt from a to b on iron trestles. A closed gallery: pale cladding with
 * windows, a roof of sheets; an open one: lattice sides of blue iron, the
 * belt with gravel riding on it. A hopper at a foot on the ground.
 * @param {!Object} p
 * @param {{a: !Array<number>, b: !Array<number>, closed: boolean}} B
 */
function belt(p, B) {
  const a = [B.a[0], groundAt(B.a[0], B.a[1]) + B.a[2], B.a[1]];
  const b = [B.b[0], groundAt(B.b[0], B.b[1]) + B.b[2], B.b[1]];
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const dx = (b[0] - a[0]) / len;
  const dy = (b[2] - a[2]) / len;
  const nx = -dy;
  const ny = dx;
  const w = B.closed ? 1.25 : 0.75;
  const n = Math.max(1, Math.round(len / 3));
  const P = (t, side, dz) => [a[0] + (b[0] - a[0]) * t + nx * w * side, a[1] + (b[1] - a[1]) * t + dz, a[2] + (b[2] - a[2]) * t + ny * w * side];
  const grey = lin('#4a4c52');
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    if (B.closed) {
      for (const side of [-1, 1]) {
        const pts = [P(t0, side, -0.3), P(t1, side, -0.3), P(t1, side, 0.75), P(t0, side, 0.75)];
        quadT(p.main, ...(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]]), 'clad', lin('#dcdcd8'), 1, [0, 0, 1, 0.35]);
        const win = [P(t0, side, 0.75), P(t1, side, 0.75), P(t1, side, 1.6), P(t0, side, 1.6)];
        quadT(p.main, ...(side > 0 ? win : [win[1], win[0], win[3], win[2]]), k % 2 ? 'ribbon' : 'clad', k % 2 ? WHITE : lin('#dcdcd8'), 1, k % 2 ? [0, 0, 0.5, 1] : [0, 0.35, 1, 0.7]);
      }
      quadT(p.main, P(t0, -1.15, 1.6), P(t1, -1.15, 1.6), P(t1, 0, 1.95), P(t0, 0, 1.95), 'roofFc', lin('#b4b6b4'), 1, [0, 0, 0.4, 0.3]);
      quadT(p.main, P(t0, 0, 1.95), P(t1, 0, 1.95), P(t1, 1.15, 1.6), P(t0, 1.15, 1.6), 'roofFc', lin('#a8aaa8'), 1, [0, 0, 0.4, 0.3]);
      quadT(p.main, P(t0, -1, -0.3), P(t1, -1, -0.3), P(t1, 1, -0.3), P(t0, 1, -0.3), 'iron', grey, 0.6);
    } else {
      quadT(p.main, P(t0, -1, 0), P(t1, -1, 0), P(t1, 1, 0), P(t0, 1, 0), 'belt', WHITE, 1);
      quadT(p.main, P(t0, -1, -0.25), P(t1, -1, -0.25), P(t1, 1, -0.25), P(t0, 1, -0.25), 'iron', grey, 0.6);
      // lattice sides: chords and a diagonal each way
      for (const side of [-1.15, 1.15]) {
        bar(p.main, P(t0, side, -0.3), P(t1, side, -0.3), 0.12, 'iron', lin(BLUE));
        bar(p.main, P(t0, side, 0.9), P(t1, side, 0.9), 0.1, 'iron', lin(BLUE));
        bar(p.detail, P(t0, side, -0.3), P(t0, side, 0.9), 0.08, 'iron', lin(BLUE));
        bar(p.detail, P(t0, side, -0.3), P(t1, side, 0.9), 0.07, 'iron', lin(BLUE));
      }
    }
  }
  // trestles every 8 m or so, A-shaped, with a cross tie
  const nt = Math.max(1, Math.floor(len / 8));
  for (let k = 1; k <= nt; k++) {
    const t = k / (nt + 1);
    const mid = P(t, 0, -0.3);
    if (mid[1] - groundAt(mid[0], mid[2]) < 2) {
      continue;
    }
    const legs = [];
    for (const side of [-1, 1]) {
      const top = P(t, side * 1.05, -0.3);
      const fx = mid[0] + nx * side * 2.4;
      const fy = mid[2] + ny * side * 2.4;
      const foot = [fx, groundAt(fx, fy) - 0.2, fy];
      bar(p.main, foot, top, 0.32, 'iron', lin(IRON));
      block(p.detail, fx, fy, foot[1], 0.35, 0.25, 0.35, Math.atan2(dy, dx), 'conc', lin(CONC));
      legs.push([foot, top]);
      fileTrunk(fx, fy, 0.35);
    }
    bar(p.main, P(t, -1.5, -0.4), P(t, 1.5, -0.4), 0.3, 'iron', lin(IRON));
    const tie = legs.map(([f, tp]) => f.map((v, i) => v + (tp[i] - v) * 0.45));
    bar(p.detail, tie[0], tie[1], 0.14, 'iron', lin(IRON));
  }
  // a hopper at a foot on the ground: a riveted funnel on a concrete base
  if (a[1] - groundAt(a[0], a[2]) < 3) {
    const g = groundAt(a[0], a[2]);
    rod(p.main, [a[0], g + 1.1, a[2]], [a[0], g + 3.4, a[2]], 1.1, 3.6, 4, 'iron', lin('#6a6e78'), 1, Math.PI / 4);
    bar(p.main, [a[0], g - 0.2, a[2]], [a[0], g + 1.2, a[2]], 1.4, 'conc', lin(CONC));
    rod(p.detail, [a[0], g + 3.4, a[2]], [a[0], g + 3.55, a[2]], 3.7, 3.7, 4, 'hazard', WHITE, 1, Math.PI / 4);
    fileTrunk(a[0], a[2], 1.8);
  }
  if (!B.closed) {
    beltLumps(a, b, P);
  }
}

/**
 * Gravel riding up a belt: lumps every so far, moved along by one spacing
 * and back again, so the belt seems to run on.
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {function(number, number, number): !Array<number>} P
 */
function beltLumps(a, b, P) {
  const m = list();
  const full = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const step = 1.2;
  for (let s = 0.4; s < full - step; s += step) {
    const t = s / full;
    const c = P(t, 0, 0.05);
    drum(m, c, 0.32, 0.05, 0.22, 5, 'heap', lin('#b8a078'), null);
  }
  MOVERS.push({kind: 'belt', m, dir: [(b[0] - a[0]) / full, (b[1] - a[1]) / full, (b[2] - a[2]) / full], step, speed: 0.9});
}

// ------------------------------------------------------------------ cranes

/**
 * A gantry crane: two rows of numbered concrete pillars with corbels and a
 * runway beam on each; a double box girder of blue across them on yellow
 * end carriages, the yellow festoon cable hanging from its side; and the
 * trolley with its hoist, ropes and hook block, which crosses while the
 * bridge rides.
 * @param {!Object} p
 * @param {!Object} G
 * @param {number} no
 * @param {function(): number} r
 */
function gantry(p, G, no, r) {
  let pillarNo = 1;
  for (const [[ax, ay], [bx, by]] of [G.a, G.b]) {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / 8);
    const top = Math.max(groundAt(ax, ay), groundAt(bx, by)) + G.h;
    const ang = Math.atan2(by - ay, bx - ax);
    const across = [G.b[0][0] - G.a[0][0], G.b[0][1] - G.a[0][1]];
    const al = Math.hypot(...across);
    const inward = [across[0] / al, across[1] / al];
    const sideA = G.a[0][0] === ax ? 1 : -1;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      const g = groundAt(x, y);
      block(p.main, x, y, g - 0.3, 0.38, (top - 0.7 - g + 0.3) / 2, 0.38, ang, 'pillar', lin(CONC), 'conc');
      block(p.main, x + inward[0] * sideA * 0.35, y + inward[1] * sideA * 0.35, top - 1.5, 0.4, 0.4, 0.45, ang, 'conc', lin('#ccc6ba'));
      // the pillar's number on a blue plate, facing in
      const nrm = [inward[0] * sideA, inward[1] * sideA];
      const digits = String(pillarNo++);
      for (let i = 0; i < digits.length; i++) {
        const d = Number(digits[i]);
        const off = ((digits.length - 1) / 2 - i) * 0.32;
        const c = [x + nrm[0] * 0.4 - nrm[1] * off, g + 3.2, y + nrm[1] * 0.4 + nrm[0] * off];
        const dd = [-nrm[1] * 0.16, nrm[0] * 0.16];
        quadT(p.detail, [c[0] + dd[0], c[1] - 0.2, c[2] + dd[1]], [c[0] - dd[0], c[1] - 0.2, c[2] - dd[1]], [c[0] - dd[0], c[1] + 0.2, c[2] - dd[1]], [c[0] + dd[0], c[1] + 0.2, c[2] + dd[1]], 'digits', WHITE, 1, [d / 10, 0, (d + 1) / 10, 1]);
      }
      if (k % 3 === 1) {
        // hazard stripes where the trucks pass
        block(p.detail, x, y, g + 0.2, 0.41, 0.5, 0.41, ang, 'hazard', WHITE, 'conc');
      }
      fileTrunk(x, y, 0.5);
    }
    bar(p.main, [ax, top - 0.4, ay], [bx, top - 0.4, by], 0.8, 'conc', lin('#c8c2b6'));
    bar(p.detail, [ax, top + 0.06, ay], [bx, top + 0.06, by], 0.16, 'iron', lin('#4a4440'));
  }
  // the bridge, in a list of its own: it rides up and down the runways
  const t = 0.5;
  const A = [G.a[0][0] + (G.a[1][0] - G.a[0][0]) * t, G.a[0][1] + (G.a[1][1] - G.a[0][1]) * t];
  const B = [G.b[0][0] + (G.b[1][0] - G.b[0][0]) * t, G.b[0][1] + (G.b[1][1] - G.b[0][1]) * t];
  const z = Math.max(groundAt(...G.a[0]), groundAt(...G.a[1])) + G.h + 0.9;
  const dx = G.a[1][0] - G.a[0][0];
  const dy = G.a[1][1] - G.a[0][1];
  const l = Math.hypot(dx, dy);
  const d = [dx / l, dy / l];
  const M = {kind: 'ride', m: list(), d, reach: l * 0.38, speed: 0.6 + r() * 0.3, phase: r() * 10};
  const span = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const c = [(B[0] - A[0]) / span, (B[1] - A[1]) / span];
  const blue = lin(BLUE);
  for (const off of [-0.85, 0.85]) {
    const o = [d[0] * off, d[1] * off];
    girderBox(M.m, [A[0] + o[0] - c[0] * 0.6, z, A[1] + o[1] - c[1] * 0.6], [B[0] + o[0] + c[0] * 0.6, z, B[1] + o[1] + c[1] * 0.6], 0.55, 1.2, blue);
  }
  for (const P of [A, B]) {
    block(M.m, P[0], P[1], z - 0.75, 0.6, 0.45, 1.6, Math.atan2(c[1], c[0]), 'hazard', WHITE, 'iron');
    for (const s of [-1.2, 1.2]) {
      rod(M.m, [P[0] + d[0] * s - c[0] * 0.5, z - 0.62, P[1] + d[1] * s - c[1] * 0.5], [P[0] + d[0] * s + c[0] * 0.5, z - 0.62, P[1] + d[1] * s + c[1] * 0.5], 0.5, 0.5, 8, 'iron', lin(IRON));
    }
  }
  // the festoon: a wire along the outer girder, cable loops hanging off it
  const side = [d[0] * 1.5, d[1] * 1.5];
  const w0 = [A[0] + side[0], z + 0.95, A[1] + side[1]];
  const w1 = [B[0] + side[0], z + 0.95, B[1] + side[1]];
  bar(M.m, w0, w1, 0.04, 'dark');
  const loops = Math.max(4, Math.round(span / 4));
  for (let k = 0; k < loops; k++) {
    const f = 0.08 + (k / loops) * 0.3;
    const s0 = w0.map((v, i) => v + (w1[i] - v) * f);
    const s1 = w0.map((v, i) => v + (w1[i] - v) * (f + 0.03));
    const sag = 0.9 + (k % 2) * 0.3;
    bar(M.m, s0, [s0[0], s0[1] - sag, s0[2]], 0.09, 'iron', lin('#1a1a1a'));
    bar(M.m, [s0[0], s0[1] - sag, s0[2]], [s1[0], s1[1] - sag, s1[2]], 0.09, 'iron', lin('#1a1a1a'));
    bar(M.m, [s1[0], s1[1] - sag, s1[2]], s1, 0.09, 'iron', lin('#1a1a1a'));
    block(M.m, s0[0], s0[2], s0[1] - 0.12, 0.12, 0.08, 0.12, 0, 'iron', lin(YELLOW));
  }
  // a nameplate on the girder: the crane's number and the KR
  const mid = [(A[0] + B[0]) / 2 + d[0] * 1.45, z + 0.3, (A[1] + B[1]) / 2 + d[1] * 1.45];
  sign(M.m, mid, d, 2.2, 1.0, 'signWorks', 0.06);
  MOVERS.push(M);
  // the trolley, riding with the bridge and across it
  const T = {kind: 'trolley', m: list(), bridge: M, a: c, reach: span * 0.32, speed: 0.7 + r() * 0.5, phase: r() * 10};
  const ctr = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const ta = Math.atan2(c[1], c[0]);
  block(T.m, ctr[0], ctr[1], z + 0.6, 1.3, 0.55, 1.4, ta, 'iron', lin('#b8bcc4'), 'iron');
  rod(T.m, [ctr[0] - c[0] * 0.9, z + 1.15, ctr[1] - c[1] * 0.9], [ctr[0] + c[0] * 0.9, z + 1.15, ctr[1] + c[1] * 0.9], 0.8, 0.8, 10, 'iron', lin(YELLOW));
  block(T.m, ctr[0] + d[0] * 1.0, ctr[1] + d[1] * 1.0, z + 1.6, 0.5, 0.35, 0.4, ta, 'brass', WHITE, 'brass');
  const hookZ = z - 4.2 - no * 0.6;
  for (const o of [-0.25, 0.25]) {
    rod(T.m, [ctr[0] + d[0] * o, z + 0.6, ctr[1] + d[1] * o], [ctr[0] + d[0] * o, hookZ + 0.6, ctr[1] + d[1] * o], 0.05, 0.05, 3, 'dark');
  }
  block(T.m, ctr[0], ctr[1], hookZ, 0.45, 0.32, 0.22, ta, 'hazard', WHITE, 'iron');
  rod(T.m, [ctr[0], hookZ, ctr[1]], [ctr[0], hookZ - 0.6, ctr[1]], 0.16, 0.08, 6, 'iron', lin('#5a5c62'));
  MOVERS.push(T);
}

/**
 * A box girder from a to b: tall sides of the girder tile, a lit top and a
 * dark underside, tinted.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} hw Half width.
 * @param {number} h
 * @param {!Array<number>} tint
 */
function girderBox(m, a, b, hw, h, tint) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const d = [(b[0] - a[0]) / len, (b[2] - a[2]) / len];
  const n = [-d[1] * hw, d[0] * hw];
  const pieces = Math.max(1, Math.round(len / 6));
  for (let k = 0; k < pieces; k++) {
    const t0 = k / pieces;
    const t1 = (k + 1) / pieces;
    const P = (t, s, z) => [a[0] + (b[0] - a[0]) * t + n[0] * s, a[1] + z, a[2] + (b[2] - a[2]) * t + n[1] * s];
    quadT(m, P(t0, 1, -h / 2), P(t1, 1, -h / 2), P(t1, 1, h / 2), P(t0, 1, h / 2), 'girder', tint, 0.95);
    quadT(m, P(t1, -1, -h / 2), P(t0, -1, -h / 2), P(t0, -1, h / 2), P(t1, -1, h / 2), 'girder', tint, 0.8);
    quadT(m, P(t0, -1, h / 2), P(t1, -1, h / 2), P(t1, 1, h / 2), P(t0, 1, h / 2), 'iron', tint, 1.05, [0, 0, 1, 0.3]);
    quadT(m, P(t0, -1, -h / 2), P(t1, -1, -h / 2), P(t1, 1, -h / 2), P(t0, 1, -h / 2), 'iron', tint, 0.55, [0, 0, 1, 0.3]);
  }
}

// ------------------------------------------------------------------ yard plant

/**
 * The bunker of aggregates by the belt: bays between concrete walls topped
 * with iron, each heaped with another sand or gravel, a number on each wall.
 * @param {!Object} p
 * @param {function(): number} r
 */
function bunker(p, r) {
  const {x, y, w, d, n, colors} = BUNKER;
  const a = (6 * Math.PI) / 180;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
  for (let k = 0; k <= n; k++) {
    const [px, py] = P(k * w, d / 2);
    block(p.main, px, py, groundAt(px, py) - 0.3, 0.3, 1.6, d / 2, a, 'conc', lin(CONC));
    block(p.detail, px, py, groundAt(px, py) + 2.9, 0.34, 0.08, d / 2 + 0.04, a, 'ironBand', WHITE, 'iron');
    fileTrunk(px, py, 0.4);
  }
  const [bx, by] = P((n * w) / 2, d + 0.3);
  block(p.main, bx, by, groundAt(bx, by) - 0.3, (n * w) / 2 + 0.3, 1.6, 0.3, a, 'conc', lin(CONC));
  for (let k = 0; k < n; k++) {
    const [hx, hy] = P(k * w + w / 2, d * 0.55);
    heap(p.main, hx, hy, w * 0.62, 3.4, colors[k], r, 1.15, a + Math.PI / 2);
    fileTrunk(hx, hy, w * 0.4);
    // the bay's number on the back wall
    const [nx, ny] = P(k * w + w / 2, d - 0.02);
    const z = groundAt(nx, ny) + 2.3;
    quadT(p.detail, [nx - c * 0.3, z, ny - sn * 0.3], [nx + c * 0.3, z, ny + sn * 0.3], [nx + c * 0.3, z + 0.6, ny + sn * 0.3], [nx - c * 0.3, z + 0.6, ny - sn * 0.3], 'digits', WHITE, 1, [(k + 1) / 10, 0, (k + 2) / 10, 1]);
  }
}

/**
 * A floodlight mast: a riveted iron pole on a concrete foot, a ring at the
 * top with four glowing lamps, a ladder.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 */
function mast(p, x, y) {
  const g = groundAt(x, y);
  const h = 16;
  block(p.main, x, y, g - 0.2, 0.7, 0.45, 0.7, 0.3, 'conc', lin(CONC));
  rod(p.main, [x, g, y], [x, g + h, y], 0.6, 0.32, 8, 'iron', lin('#6a6e78'));
  for (const f of [0.2, 0.5, 0.8]) {
    rod(p.detail, [x, g + h * f, y], [x, g + h * f + 0.2, y], 0.62 - f * 0.25, 0.62 - f * 0.25, 8, 'brass');
  }
  drum(p.main, [x, g + h - 0.1, y], 1.3, 1.3, 0.15, 8, 'iron', lin(IRON), 'grate');
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    const c = [x + Math.cos(a) * 1.1, g + h + 0.5, y + Math.sin(a) * 1.1];
    const o = [Math.cos(a), Math.sin(a)];
    block(p.main, c[0], c[2], c[1] - 0.35, 0.35, 0.3, 0.35, a, 'iron', lin('#3a3c44'), 'iron');
    quadT(p.main, [c[0] + o[0] * 0.37 - o[1] * 0.3, c[1] - 0.3, c[2] + o[1] * 0.37 + o[0] * 0.3], [c[0] + o[0] * 0.37 + o[1] * 0.3, c[1] - 0.3, c[2] + o[1] * 0.37 - o[0] * 0.3], [c[0] + o[0] * 0.37 + o[1] * 0.3, c[1] + 0.2, c[2] + o[1] * 0.37 - o[0] * 0.3], [c[0] + o[0] * 0.37 - o[1] * 0.3, c[1] + 0.2, c[2] + o[1] * 0.37 + o[0] * 0.3], 'glow', lin('#fff0c8'), GLOW);
  }
  for (let z = g + 2.5; z < g + h - 0.5; z += 0.5) {
    bar(p.detail, [x + 0.35, z, y - 0.2], [x + 0.35, z, y + 0.2], 0.04, 'iron', lin(YELLOW));
  }
  fileTrunk(x, y, 0.8);
}

/**
 * The sign at the gate on Kaspar-Röckelein-Straße: two blue iron legs, the
 * KR over RÖCKELEIN on top, the works' name below, lit by lamps.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a Which way the board faces, in radians.
 */
function pylon(p, x, y, a) {
  const g = groundAt(x, y);
  const d = [-Math.sin(a), Math.cos(a)];
  const n = [Math.cos(a), Math.sin(a)];
  for (const k of [-2.1, 2.1]) {
    bar(p.main, [x + d[0] * k, g - 0.3, y + d[1] * k], [x + d[0] * k, g + 9.2, y + d[1] * k], 0.5, 'iron', lin(BLUE));
    block(p.main, x + d[0] * k, y + d[1] * k, g - 0.2, 0.5, 0.4, 0.5, a, 'conc', lin(CONC));
    for (const z of [g + 2, g + 5, g + 8]) {
      rod(p.detail, [x + d[0] * k, z, y + d[1] * k], [x + d[0] * k, z + 0.18, y + d[1] * k], 0.62, 0.62, 4, 'brass', WHITE, 1, Math.PI / 4);
    }
  }
  // back to back, each board a little off the other so they never fight
  for (const k of [1, -1]) {
    const m = [n[0] * k, n[1] * k];
    sign(p.main, [x + m[0] * 0.14, g + 3.0, y + m[1] * 0.14], m, 4.4, 0.69, 'signWorks', 0.2);
    sign(p.main, [x + m[0] * 0.19, g + 6.6, y + m[1] * 0.19], m, 4.2, 3.7, 'krWord', 0.3);
  }
  block(p.main, x, y, g + 8.5, 2.5, 0.12, 0.3, a + Math.PI / 2, 'iron', lin(BLUE), 'iron');
  lamp(p.detail, [x + n[0] * 0.2, g + 8.6, y + n[1] * 0.2], n);
  lamp(p.detail, [x - n[0] * 0.2, g + 8.6, y - n[1] * 0.2], [-n[0], -n[1]]);
  fileTrunk(x + d[0] * 2.1, y + d[1] * 2.1, 0.4);
  fileTrunk(x - d[0] * 2.1, y - d[1] * 2.1, 0.4);
}

/**
 * The fence along the fields: iron posts, rails, barbed wire on outriggers,
 * left out where a building or a track stands.
 * @param {!Object} p
 */
function fence(p) {
  const grey = lin('#5a5e66');
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const [ax, ay] = FENCE[i];
    const [bx, by] = FENCE[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / 3));
    let last = null;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      const clear = !MAP.buildings.some(b => pip(x, y, b.p)) && !MAP.roads.some(rd => nearLine(rd.p, x, y, rd.w / 2 + 1));
      if (!clear) {
        last = null;
        continue;
      }
      const g = groundAt(x, y);
      const post = [x, g + 2.1, y];
      bar(p.main, [x, g - 0.2, y], post, 0.09, 'iron', grey);
      if (last) {
        for (const z of [0.15, 1.1, 2.05]) {
          bar(p.main, [last[0], last[1] - 2.1 + z, last[2]], [x, g + z, y], 0.045, 'iron', grey);
        }
        bar(p.detail, [last[0], last[1] + 0.35, last[2]], [x, g + 2.45, y], 0.025, 'dark');
      }
      last = post;
    }
  }
}

/**
 * Whether a point lies within a distance of a polyline.
 * @param {!Array<number>} pts Flat.
 * @param {number} x
 * @param {number} y
 * @param {number} dist
 * @return {boolean}
 */
function nearLine(pts, x, y, dist) {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, ay, bx, by] = pts.slice(i, i + 4);
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < dist) {
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------------ offices

/**
 * Plaster walls round an outline in storeys, each bay a tile from pick().
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {number} e Eaves.
 * @param {number} storey
 * @param {number} bayW
 * @param {function(!Object, number, number, number): string} pick Edge,
 *     bay, storey, bays.
 * @param {string} hex
 */
function storeys(m, q, base, e, storey, bayW, pick, hex) {
  const tint = lin(hex);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.4) {
      continue;
    }
    const nb = Math.max(1, Math.round(E.len / bayW));
    const ns = Math.max(1, Math.round((e - base) / storey));
    const sh = (e - base) / ns;
    for (let c = 0; c < nb; c++) {
      const s0 = (E.len * c) / nb;
      const s1 = (E.len * (c + 1)) / nb;
      // a plinth into the ground
      const g0 = groundOf(E, s0) - 0.4;
      const g1 = groundOf(E, s1) - 0.4;
      face(m, E, s0, s1, [g0, base, g1, base], 0, 'plinth', lin('#c8c4ba'), [0, 1, Math.max(0, 1 - (base - g0) / 2.5), 1, Math.max(0, 1 - (base - g1) / 2.5), 1]);
      for (let k = 0; k < ns; k++) {
        const tile = pick(E, c, k, nb);
        const z0 = base + k * sh;
        face(m, E, s0, s1, [z0, z0 + sh, z0, z0 + sh], 0, tile, tile === 'entrance' ? WHITE : tint, [0, 1, 0, 1, 0, 1]);
      }
    }
  }
}

/**
 * A hip roof of tiles over a part of a building: eaves a little out, a
 * ridge cap, gutters.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} e
 * @param {number} rise
 * @param {string} hex
 * @param {function(): number} r
 * @return {!Object} The roof's eaves and ridge.
 */
function hipRoof(p, q, e, rise, hex, r) {
  const F = frame(...centre(q), longestDir(q));
  const ext = extent(F, q);
  const R = gable(p.main, F, ext, e, rise, 0.6, 'tiles', hex, r, {hip: true, cell: 3});
  gable(FAR, F, ext, e, rise, 0.6, 'tiles', hex, r, {hip: true, cell: 12});
  rod(p.main, [R.R0[0], R.R0[1] + 0.05, R.R0[2]], [R.R1[0], R.R1[1] + 0.05, R.R1[2]], 0.3, 0.3, 4, 'tiles', lin(hex, 0.8), 1, Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    const a = R.E[i];
    const b = R.E[(i + 1) % 4];
    rod(p.detail, [a[0], a[1] - 0.08, a[2]], [b[0], b[1] - 0.08, b[2]], 0.18, 0.18, 6, 'iron', lin('#8a8e94'));
  }
  // the eaves' underside, so the roof has a thickness from below
  flat(p.main, q, e - 0.05, 'plaster', '#d8d4ca', r, 6, 0.6);
  return {F, ext, R};
}

/**
 * The head office: five storeys of ribbon windows in blue frames under a
 * hip roof of red tiles, the low wing at its corner with the door, the KR
 * high on the street front.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function headOffice(p, b, r, ctx) {
  const all = outline(b.p);
  const [, hi] = groundRange(all);
  const base = hi + 0.2;
  const main = outline(HQ_MAIN.flat());
  const wing = outline(HQ_WING.flat());
  const e = hi + 16;
  storeys(p.main, main, base, e, 3.1, 3, (E, c, k) => (k === 0 && E.len > 14 && c % 4 === 1 ? 'entrance' : 'hqBay'), '#f2ecdc');
  storeys(FAR, main, base, e, 3.1, 6, () => 'hqBay', '#f2ecdc');
  hipRoof(p, main, e, 5.4, '#b0624a', r);
  const ew = hi + 8.8;
  storeys(p.main, wing, base, ew, 3.1, 3, (E, c, k) => (k === 0 && c === 1 && E.len > 6 ? 'entrance' : 'hqBay'), '#f2ecdc');
  hipRoof(p, wing, ew, 1.5, '#b0624a', r);
  // the KR towards the street, high on the front
  const E = facingEdge(main, [1660, 1110]);
  signOn(p.main, E, E.len / 2, e - 2.2, 4.4, 3.3, 'kr');
  const W = facingEdge(wing, [1590, 1120]);
  canopy(p, W, W.len / 2, base + 3, 3.4, 2.2);
  ctx.keepDoor([W.A[0] + W.d[0] * W.len / 2, W.A[1] + W.d[1] * W.len / 2], W.n);
  ctx.own(b, e + 5.4);
}

/**
 * A flat canopy over a door: a white slab on two thin posts.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s
 * @param {number} z
 * @param {number} w
 * @param {number} deep
 */
function canopy(p, E, s, z, w, deep) {
  const c = wp(E, s, deep / 2, z);
  quadBox(p.main, c, [E.d[0] * w / 2, 0, E.d[1] * w / 2], [0, 0.15, 0], [E.n[0] * deep / 2, 0, E.n[1] * deep / 2], 'white', lin('#f4f4f0'), 'white');
  for (const k of [-1, 1]) {
    const f = wp(E, s + k * (w / 2 - 0.2), deep - 0.2, 0);
    bar(p.detail, [f[0], groundAt(f[0], f[2]), f[2]], [f[0], z, f[2]], 0.1, 'iron', lin('#c8ccd2'));
  }
}

/**
 * The "Kaspar Röckelein" house: white plaster under grey louvres and a hip
 * roof, a glass door up a flight of steps under a canopy, the name in blue
 * script above it, a low wing to the west; before it a paved square with
 * Röckelein's bell hanging in a steel triangle, behind a wall of blocks.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function frontHouse(p, b, r, ctx) {
  const all = outline(b.p);
  const [, hi] = groundRange(all);
  const base = hi + 0.6;
  const east = outline(FRONT_EAST.flat());
  const west = outline(FRONT_WEST.flat());
  const e = hi + 10.6;
  // the front looks onto the forecourt it shares with the head office
  const front = facingEdge(east, [1630, 1140]);
  storeys(p.main, east, base, e, 3.3, 2.8, (E, c, k, nb) => (E.A === front.A && k === 0 && c === Math.floor(nb / 2) ? 'entrance' : 'frontBay'), '#f6f4ee');
  storeys(FAR, all, base, e, 3.3, 6, () => 'frontBay', '#f6f4ee');
  hipRoof(p, east, e, 3.6, '#7a6a5e', r);
  const ew = hi + 10.2;
  storeys(p.main, west, base, ew, 3.3, 2.8, () => 'frontBay', '#f2f0ea');
  // a green roof on the wing, as the aerial photo shows
  flat(p.main, west, ew + 0.3, 'gravel', '#7a9a48', r, 4, 0.95);
  for (let i = 0; i < west.length; i++) {
    const E = edgeOf(west, i);
    face(p.main, E, 0, E.len + 0.3, [ew - 0.2, ew + 0.6, ew - 0.2, ew + 0.6], 0.3, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  // the door: steps up, the canopy, the name above
  const mid = front.len / 2;
  canopy(p, front, mid, base + 3.1, 5.2, 2.8);
  signOn(p.main, front, mid, base + 4.6, 8.6, 1.48, 'script');
  for (let k = 0; k < 4; k++) {
    const c = wp(front, mid, 0.6 + k * 0.35, 0);
    const g = groundAt(c[0], c[2]);
    block(p.main, c[0], c[2], g - 0.3, 2.2, (base - g + 0.3 - k * 0.15) / 2, 0.18 + (3 - k) * 0.18, Math.atan2(front.d[1], front.d[0]), 'conc', lin('#c8c4bc'));
  }
  ctx.keepDoor([front.A[0] + front.d[0] * mid, front.A[1] + front.d[1] * mid], front.n);
  // the square, the low wall of blocks and the bell
  const sq = wp(front, mid + 4.2, 4.4, 0);
  bell(p, sq[0], sq[2], Math.atan2(front.d[1], front.d[0]));
  const corners = [wp(front, -1, 0.5, 0), wp(front, front.len + 1, 0.5, 0), wp(front, front.len + 1, 7.6, 0), wp(front, -1, 7.6, 0)].map(c => [c[0], c[2]]);
  cover(p.ground, corners, 'paving', '#d8d4cc', r, 3, 0.05);
  // a low wall of blocks towards the road
  for (let k = 0; k < 3; k++) {
    const [x, , y] = wp(front, front.len + 0.8, 1.9 + k * 2.2, 0);
    block(p.main, x, y, groundAt(x, y) - 0.3, 1.1, 0.55, 0.22, Math.atan2(front.n[1], front.n[0]), 'stoneWall', lin('#c4c0b6'), 'conc');
  }
  // flags of the firm by the road
  for (const t of [0.5, 0.57, 0.64]) {
    const x = 1622 + 34 * t - 0.76 * 3.2;
    const y = 1113 + 40 * t + 0.65 * 3.2;
    if (!MAP.buildings.some(o => pip(x, y, o.p))) {
      flagpole(p, x, y, 0.86);
    }
  }
  ctx.own(b, e + 3.6);
}

/**
 * A white flagpole with a brass knob, the firm's banner hanging from its
 * crossbar, a little blown out.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the banner faces, in radians.
 */
function flagpole(p, x, y, a) {
  const g = groundAt(x, y);
  const h = 9;
  rod(p.main, [x, g - 0.2, y], [x, g + h, y], 0.16, 0.1, 6, 'white', lin('#f0f0ee'));
  rod(p.main, [x, g + h, y], [x, g + h + 0.25, y], 0.24, 0.24, 6, 'brass');
  block(p.detail, x, y, g - 0.1, 0.3, 0.12, 0.3, a, 'conc', lin(CONC));
  const d = [Math.cos(a), Math.sin(a)];
  bar(p.detail, [x - d[0] * 0.05, g + h - 0.3, y - d[1] * 0.05], [x + d[0] * 1.3, g + h - 0.3, y + d[1] * 1.3], 0.05, 'white', lin('#e0e0e0'));
  // three strips, each a little out of line: the cloth moves in the wind
  const n = [-d[1], d[0]];
  const waves = [0, 0.18, -0.08, 0.12];
  for (let k = 0; k < 3; k++) {
    const s0 = 0.1 + k * 0.4;
    const s1 = s0 + 0.4;
    const P = (s, z, wv) => [x + d[0] * s + n[0] * wv, g + h - 0.3 - z, y + d[1] * s + n[1] * wv];
    quadT(p.main, P(s0, 3.6, waves[k] * 1.4), P(s1, 3.6, waves[k + 1] * 1.4), P(s1, 0, waves[k + 1]), P(s0, 0, waves[k]), 'flag', WHITE, 1, [k / 3, 0, (k + 1) / 3, 1]);
  }
  fileTrunk(x, y, 0.3);
}

/**
 * Röckelein's bell: bronze, hanging in a tall triangle of grey steel on a
 * plinth in a bed of white gravel with clipped box balls.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the triangle.
 */
function bell(p, x, y, a) {
  const g = groundAt(x, y);
  const d = [Math.cos(a), Math.sin(a)];
  const steel = lin('#8a9098');
  block(p.main, x, y, g - 0.2, 3.4, 0.25, 1.0, a, 'conc', lin('#d4d0c6'));
  const half = 2.8;
  const h = 5.4;
  const L = [x - d[0] * half, g + 0.3, y - d[1] * half];
  const R = [x + d[0] * half, g + 0.3, y + d[1] * half];
  const T = [x, g + 0.3 + h, y];
  for (const [u, v] of [[L, T], [R, T], [L, R]]) {
    rod(p.main, u, v, 0.42, 0.42, 4, 'iron', steel, 1, Math.PI / 4);
  }
  // a small plate at the apex
  block(p.main, x, y, g + h + 0.4, 0.35, 0.22, 0.12, a, 'brass', WHITE, 'brass');
  // the bell: a lathe of bronze rings, the crown, the clapper
  const top = g + h - 0.35;
  const prof = [[0, 0.18], [0.12, 0.36], [0.35, 0.42], [0.7, 0.48], [1.0, 0.62], [1.18, 0.78], [1.25, 0.8]];
  for (let k = 0; k + 1 < prof.length; k++) {
    rod(p.main, [x, top - prof[k][0], y], [x, top - prof[k + 1][0], y], prof[k][1] * 2, prof[k + 1][1] * 2, 12, 'bronze', WHITE);
  }
  rod(p.main, [x, top - 1.25, y], [x, top - 1.26, y], 1.6, 0.2, 12, 'dark');
  rod(p.main, [x, top, y], [x, top + 0.3, y], 0.18, 0.18, 6, 'iron', lin(IRON));
  rod(p.detail, [x, top - 0.9, y], [x, top - 1.45, y], 0.08, 0.2, 6, 'iron', lin(IRON));
  // the gravel bed and the box balls
  const n = [-d[1], d[0]];
  cover(p.ground, [[x - d[0] * 4 - n[0] * 1.8, y - d[1] * 4 - n[1] * 1.8], [x + d[0] * 4 - n[0] * 1.8, y + d[1] * 4 - n[1] * 1.8], [x + d[0] * 4 + n[0] * 1.8, y + d[1] * 4 + n[1] * 1.8], [x - d[0] * 4 + n[0] * 1.8, y - d[1] * 4 + n[1] * 1.8]], 'heap', '#f4f2ec', () => 0.5, 2, 0.07);
  for (const [s, o] of [[-3.4, 1.1], [-1.6, -1.2], [1.2, 1.3], [3.3, -1], [0, 1.5], [-3.2, -1.1]]) {
    const bx = x + d[0] * s + n[0] * o;
    const by = y + d[1] * s + n[1] * o;
    drum(p.main, [bx, groundAt(bx, by) - 0.05, by], 0.32, 0.42, 0.35, 7, 'white', lin('#3a6a2a'));
    drum(p.main, [bx, groundAt(bx, by) + 0.3, by], 0.42, 0.1, 0.32, 7, 'white', lin('#4a7a34'));
  }
  fileTrunk(x, y, 1.2);
  fileTrunk(x - d[0] * half, y - d[1] * half, 0.4);
  fileTrunk(x + d[0] * half, y + d[1] * half, 0.4);
}

/**
 * An office of the works: plaster in storeys with windows in blue frames,
 * a hip or gable roof of tiles, the sign, a door with a canopy.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function office(p, b, w, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const base = hi + 0.15;
  const rise = Math.min(4.5, Math.max(2.2, b.t || 3));
  const e = base + Math.max(3, (b.h || 6) - (b.r === 'p' ? 1.2 : 0));
  const E0 = facingEdge(q, w.front);
  const mid = E0.len / 2;
  storeys(p.main, q, base, e, 3.1, 2.8, (E, c, k, nb) => (E.A === E0.A && k === 0 && c === Math.floor(nb / 2) ? 'entrance' : k === 0 ? 'frontBay' : 'hqBay'), '#f2eee2');
  storeys(FAR, q, base, e, 3.1, 6, () => 'hqBay', '#f2eee2');
  hipRoof(p, q, e, rise, w.roof, r);
  const size = w.sign === 'signWorks' ? Math.min(9, E0.len - 2) : Math.min(7, E0.len - 2);
  signOn(p.main, E0, mid, e - 0.7, size, size / (w.sign === 'signWorks' ? 6.4 : 6), w.sign);
  canopy(p, E0, mid, base + 2.7, 2.6, 1.6);
  ctx.keepDoor([E0.A[0] + E0.d[0] * mid, E0.A[1] + E0.d[1] * mid], E0.n);
  ctx.own(b, e + rise);
}

/**
 * An open shelter: a roof of sheets on blue iron posts with knee braces.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
function shelter(p, b, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + Math.max(3, b.h || 4);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const n = Math.max(1, Math.round(E.len / 6));
    for (let k = 0; k < n; k++) {
      const [x, , y] = wp(E, (E.len * k) / n, 0, 0);
      bar(p.main, [x, groundAt(x, y) - 0.2, y], [x, z, y], 0.35, 'iron', lin(BLUE));
      block(p.detail, x, y, groundAt(x, y) - 0.1, 0.35, 0.2, 0.35, 0, 'conc', lin(CONC));
      fileTrunk(x, y, 0.3);
      bar(p.detail, [x, z - 1.2, y], wp(E, (E.len * k) / n + 1.2, 0, z), 0.12, 'iron', lin(BLUE));
    }
    face(p.main, E, 0, E.len, [z - 0.5, z + 0.25, z - 0.5, z + 0.25], 0.05, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  flat(p.main, q, z + 0.2, 'roofFc', '#b0b2b0', r, 6, 0.95);
  flat(p.main, q, z + 0.15, 'iron', '#6a6c70', r, 6, 0.55);
  // open: the hero walks under it, so it is not filed as a house
  ctx.grow(...q.reduce((e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)], [Infinity, Infinity, -Infinity, -Infinity]));
}

// ------------------------------------------------------------------ loose stock

/**
 * The loose stock of the yards, in the village atlas: heaps of sand and
 * gravel, stacks of slabs, wall panels on A-frames, pallets of blocks,
 * pipes, odds and ends, the concrete aprons.
 * ponytail: the yard dressing moves to works-yard.js; drop this call once
 * that file builds its own stock.
 * @param {!Object} s
 * @param {function(): number} r
 */
function looseStock(s, r) {
  for (const [x, y, rad, h, hex, st, a] of HEAPS) {
    heap(s.main, x, y, rad, h, hex, r, st, a);
    fileTrunk(x, y, rad * 0.8);
  }
  stockyard(s, r);
  for (const [x, y, n] of CLUTTER) {
    clutter(s, x, y, n, r);
  }
  for (const q of APRONS) {
    cover(s.ground, q, 'yardConc', '#c4c2bc', r, 5, 0.06);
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
  for (let x = 1372; x < 1450; x += 7) {
    for (const y of [1157, 1164]) {
      if (r() < 0.75) {
        slabs(s, x + r(), y + (x - 1372) * 0.1, a, 3 + Math.floor(r() * 5), r);
      }
    }
  }
  for (let x = 1305; x < 1350; x += 6.5) {
    aframe(s, x, 1105 + (x - 1305) * 0.1, a, r);
    aframe(s, x + 1, 1120 + (x - 1305) * 0.1, a, r);
  }
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 5; j++) {
      if (r() < 0.85) {
        const x = 1562 + i * 2.4 - j * 0.7;
        const y = 1167 + j * 2.5 - i * 0.65;
        palletBlocks(s, x, y, -0.27, r() < 0.6, r);
      }
    }
  }
  pipes(s, 1528, 1160, -0.27, r);
  pipes(s, 1440, 1150, a, r);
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

// ------------------------------------------------------------------ helpers

/**
 * The outline of a building, its corners on a straight run dropped, so a
 * long wall is one edge.
 * @param {!Array<number>} p Flat x, y pairs.
 * @return {!Array<!Array<number>>}
 */
function outline(p) {
  const q = kitOutline(p);
  for (let i = 0; i < q.length && q.length > 3; i++) {
    const a = q[(i + q.length - 1) % q.length];
    const b = q[i];
    const c = q[(i + 1) % q.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) || 1) < 0.05) {
      q.splice(i--, 1);
    }
  }
  return q;
}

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
    const E = edgeOf(q, i);
    if (E.len > best) {
      best = E.len;
      deg = (Math.atan2(E.d[1], E.d[0]) * 180) / Math.PI;
    }
  }
  return deg;
}

/**
 * The edge of an outline facing a point best (of those 3 m or longer).
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} pt
 * @return {!Object}
 */
function facingEdge(q, pt) {
  let best = null;
  let score = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 3) {
      continue;
    }
    const mx = E.A[0] + (E.d[0] * E.len) / 2;
    const my = E.A[1] + (E.d[1] * E.len) / 2;
    const dist = Math.hypot(pt[0] - mx, pt[1] - my);
    const k = ((pt[0] - mx) * E.n[0] + (pt[1] - my) * E.n[1]) / dist + E.len / 400;
    if (k > score) {
      score = k;
      best = E;
    }
  }
  return best;
}
