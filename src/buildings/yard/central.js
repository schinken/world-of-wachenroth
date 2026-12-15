import {fileTrunk, groundAt} from '../../world.js';
import {drum, lin, rod} from '../house-mesh.js';
import {container, gasCage, smokers, tool, toolRack} from './equipment.js';
import {mark, tracks} from './markings.js';
import {aFrame, pallet, slabStack, stairs} from './precast.js';
import {BLUE, cub, foot, pile, signPost, spacers} from './shapes.js';
import {barrels, cableDrum, formLean, formStack, ibc, mats, rebar, skip} from './supplies.js';

/**
 * Under the west crane: rows of floor slabs and lattice girder slabs.
 * @param {!Object} ctx
 */
export function craneYard(ctx) {
  const a = (5.7 * Math.PI) / 180;
  for (const v of [1145.5, 1150.2, 1154.9]) {
    for (let u = 1300; u < 1360; u += 5.2 + ctx.r() * 1.5) {
      const L = 3.5 + ctx.r() * 1.4;
      slabStack(ctx, u + L / 2, v + (u - 1300) * 0.1, a, 2 + Math.floor(ctx.r() * 8), L, 1.8 + ctx.r() * 0.8, ctx.r() < 0.5);
    }
  }
  mark(ctx.marks, 'dust', 1330, 1152, a, 12, 8, 0.7);
}

/**
 * The yard between the long hall and the batching plant, under the long
 * crane: the site office and the smokers by the hall, oil, formwork and
 * stairs along its wall; south of the mixers' run, beams, cages and a heap
 * of white chippings.
 * @param {!Object} ctx
 */
export function midYard(ctx) {
  const a = (6 * Math.PI) / 180;
  // along the long hall's south wall, west to east
  const h = Math.atan(0.1324);
  const W = (x, d) => [x, 1126 + (x - 1364) * 0.1324 + d];
  container(ctx, ...W(1378, 3.2), h, BLUE);
  smokers(ctx, ...W(1387.5, 3.4), h);
  toolRack(ctx, ...W(1393.5, 0.9), h);
  gasCage(ctx, ...W(1400, 1.1), h);
  for (let k = 0; k < 4; k++) {
    ibc(ctx, ...W(1403.5 + k * 1.25, 1.5), h);
  }
  for (let k = 0; k < 3; k++) {
    pallet(ctx, ...W(1410 + k * 1.3, 1.5), h, 'empty', 1);
  }
  formLean(ctx, ...W(1420, 0.9), h, 6);
  for (let k = 0; k < 3; k++) {
    formStack(ctx, ...W(1429 + k * 3.0, 3.2), h, 4 + Math.floor(ctx.r() * 6));
  }
  for (let k = 0; k < 3; k++) {
    stairs(ctx, ...W(1443 + k * 3.0, 3.0), h + Math.PI);
  }
  cableDrum(ctx, ...W(1454, 2.5), h, 0.9);
  cableDrum(ctx, ...W(1456.5, 2.5), h, 0.7);
  barrels(ctx, ...W(1459, 1.7), 5);
  for (let k = 0; k < 4; k++) {
    rebar(ctx, ...W(1468, 2.2 + k * 1.0), h, 6, k % 2 === 0);
  }
  pallet(ctx, ...W(1477, 1.8), h, 'sacks', 1);
  pallet(ctx, ...W(1478.3, 1.8), h, 'sacks', 1);
  pallet(ctx, ...W(1477.6, 3.1), h, 'sacks', 1);
  for (let x = 1372; x < 1494; x += 4) {
    mark(ctx.marks, 'lineY', ...W(x + 2, 5.6), h, 4, 0.25, 0.9);
  }
  // two rows of stock between the walkway and the crane
  for (const d of [8.2, 12.2]) {
    for (let x = 1374; x < 1494; x += 4.6 + ctx.r() * 1.6) {
      const L = 3.4 + ctx.r() * 1.2;
      switch (Math.floor(ctx.r() * 5)) {
        case 0:
          formStack(ctx, ...W(x, d), h, 3 + Math.floor(ctx.r() * 8));
          break;
        case 1:
          stairs(ctx, ...W(x, d), h);
          break;
        default:
          slabStack(ctx, ...W(x + L / 2, d), h, 2 + Math.floor(ctx.r() * 7), L, 1.9 + ctx.r() * 0.6, ctx.r() < 0.5);
      }
    }
  }
  // south of the run
  for (let k = 0; k < 3; k++) {
    rebar(ctx, 1378 + k * 0.1, 1174.5 + k * 1.0, a, 5, true);
  }
  skip(ctx, 1356, 1175.5, a, '#c8401c', 'rubble');
  for (let k = 0; k < 3; k++) {
    mats(ctx, 1383 + k * 0.4, 1177.5 + k * 2.6, a);
  }
  for (let k = 0; k < 4; k++) {
    slabStack(ctx, 1397 + k * 5.4, 1179 + k * 0.55, a, 3 + Math.floor(ctx.r() * 5), 4.2, 2.2, k % 2 === 1);
  }
  aFrame(ctx, 1420, 1182, a, 6);
  const pilePart = ctx.placement.take(1440, 1178, 0.1, 6.4, 5.4, {loose: true, wall: 0.4, gap: 0});
  if (pilePart) {
    pile(ctx.r, ctx.main, 1440, 1178, 2.7, 1.8, '#ecebe6', 1.2, 0.1);
    fileTrunk(1440, 1178, 2.1);
    const hg = groundAt(1437.6, 1179.6);
    tool(pilePart.near, [1437.6, hg + 0.8, 1179.6], [1437.1, hg + 1.8, 1180.2], 'shovel');
  }
  // long beams lying north to south on timbers
  for (let k = 0; k < 8; k++) {
    const x = 1443.5 + k * 2.1;
    const y = 1179.5 + k * 0.2;
    const part = ctx.placement.take(x, y, a + Math.PI / 2, 11, 0.8);
    if (!part) {
      continue;
    }
    const g = foot(x, y, a + Math.PI / 2, 11, 0.7);
    spacers(part.near, x, y, g, a + Math.PI / 2, 11, 0.8, 0.14);
    cub(ctx.main, x, y, g + 0.14, a + Math.PI / 2, 11, 0.5, 0.7, {
      side: 'conc',
      tint: lin('#e4e0d8', 0.95 + ctx.r() * 0.06),
      st: [0, 0, 1, 0.25],
      et: [0, 0, 0.3, 0.25],
    });
  }
  mark(ctx.marks, 'dust', 1478, 1180, 0, 14, 10, 0.8);
  ctx.motion.puffs.push({
    x: 1474,
    y: 1171,
    z: groundAt(1474, 1171) + 1.5,
    rise: 2.5,
    drift: [1.2, 0.6],
    spread: 0.8,
    rate: 0.18,
    hex: '#e4dcc8',
  });
  mark(ctx.marks, 'spill', 1468, 1180, 0.4, 6, 5);
  for (const [x, y] of [
    [1397, 1157],
    [1425, 1157],
    [1506, 1158],
  ]) {
    mark(ctx.marks, 'oil', x + 1, y, ctx.r() * 3, 2, 1.6, 0.8);
  }
  tracks(
    ctx.marks,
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
    ctx.marks,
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
    mark(ctx.marks, t, x, y, ctx.r() * 3, k, k * 0.75);
  }
  signPost(ctx.main, 1366, 1166, Math.PI, 'signStock', 1.4, 0.7, 1.4, 2);
  steamVent(ctx, 1380, 1181.9);
}

/**
 * A pipe from the curing chamber up the wall of a hall, its top bent, steam
 * coming out.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 */
function steamVent(ctx, x, y) {
  if (!ctx.placement.take(x, y, 0, 0.6, 0.6, {wall: 0})) {
    return;
  }
  const g = groundAt(x, y);
  const grey = lin('#9a9a9e');
  rod(ctx.main, [x, g, y], [x, g + 5.5, y], 0.35, 0.35, 8, 'steel', grey);
  rod(ctx.main, [x, g + 5.5, y], [x + 0.5, g + 6.1, y - 0.3], 0.35, 0.3, 8, 'steel', grey);
  for (const h of [1, 3, 5]) {
    drum(ctx.main, [x, g + h, y], 0.21, 0.21, 0.08, 8, 'iron');
  }
  ctx.motion.puffs.push({x: x + 0.6, y: y - 0.4, z: g + 6.2, rise: 6, drift: [2.2, -1.4], spread: 0.4, rate: 0.28, hex: '#f4f4f4'});
}
