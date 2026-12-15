import {fileTrunk, groundAt} from '../../world.js';
import {lin, quadT, rod} from '../house-mesh.js';
import {toolRack} from './equipment.js';
import {jibCrane} from './machines.js';
import {mark, tracks} from './markings.js';
import {aFrame, pallet, pipes, shaft, slabStack} from './precast.js';
import {BLUE, YELLOW, at3, cub, foot, off, spacers} from './shapes.js';
import {barrels, mould, skip} from './supplies.js';

/**
 * The north yard between the long hall and the railway: rows of wall
 * panels on A-frames, stacks of slabs, small goods, rusty moulds, white
 * insulation, shaft rings by the jib crane, a lean-to for the rebar.
 * @param {!Object} ctx
 */
export function northYard(ctx) {
  const a = (96 * Math.PI) / 180;
  for (let v = 1104; v < 1136; v += 6.6) {
    aFrame(ctx, 1318 + (v - 1104) * -0.1, v, a, 5.5);
  }
  for (let v = 1102; v < 1138; v += 4.6) {
    slabStack(ctx, 1329 + (v - 1102) * -0.1, v, a, 4 + Math.floor(ctx.r() * 7), 4 + ctx.r() * 0.4, 2.4, ctx.r() < 0.4);
  }
  const goods = ['kerbs', 'blocks', 'pavers', 'foil', 'kerbs', 'pavers'];
  for (let v = 1108; v < 1140; v += 2.2) {
    for (const du of [0, 1.4]) {
      const kind = goods[Math.floor(ctx.r() * goods.length)];
      pallet(
        ctx,
        1338.5 + du + (v - 1108) * -0.1,
        v,
        a,
        kind,
        1 + Math.floor(ctx.r() * 2),
        lin(['#d4d0c8', '#b86a4a', '#7a7a80'][Math.floor(ctx.r() * 3)]),
      );
    }
  }
  for (let v = 1112; v < 1146; v += 5) {
    mould(ctx, 1346.5 + (v - 1102) * -0.1, v, a, 4.4, 2.8, 1.4 + ctx.r() * 0.9);
  }
  // white insulation boards in foil
  for (let v = 1110; v < 1126; v += 6.5) {
    const x = 1355 + (v - 1110) * -0.1;
    if (ctx.placement.take(x, v, a, 6, 2)) {
      cub(ctx.main, x, v, foot(x, v, a, 6, 2), a, 6, 2, 1.2 + ctx.r() * 0.5, {side: 'foil', top: 'foilTop', st: [0, 0, 1, 0.5]});
    }
  }
  for (const [x, y] of [
    [1350, 1131],
    [1352.5, 1133.5],
    [1349.5, 1135],
    [1355, 1136],
  ]) {
    shaft(ctx, x, y, 0.85 + ctx.r() * 0.3, 1 + Math.floor(ctx.r() * 2));
  }
  jibCrane(ctx, 1358.5, 1130, Math.PI * 1.05);
  pipes(ctx, 1341, 1101.5, 0.1, 0.6, 3);
  pipes(ctx, 1335, 1101, 0.1, 0.45, 3);
  skip(ctx, 1340.6, 1146, 0.1, '#c8401c', 'scrap');
  rebarShed(ctx, 1349, 1100);
  toolRack(ctx, 1364.45, 1116, Math.atan2(-26, 3) + Math.PI);
  // the boneyard by the trees: old pallets, drums, broken pieces
  for (const [x, y] of [
    [1302, 1126],
    [1306, 1132],
    [1300, 1137],
  ]) {
    pallet(ctx, x, y, ctx.r() * 3, 'empty', 1);
  }
  barrels(ctx, 1307, 1121, 4);
  for (const [x, y] of [
    [1303, 1118],
    [1309, 1138],
  ]) {
    const a2 = ctx.r() * 3;
    const part = ctx.placement.take(x, y, a2, 2.4, 1.2);
    if (part) {
      cub(part.near, x, y, foot(x, y, a2, 2, 1) - 0.1, a2, 2.2, 1.0, 0.5, {side: 'conc', tint: lin('#b8b4aa')});
    }
  }
  tracks(
    ctx.marks,
    [
      [1312, 1146],
      [1336, 1146],
      [1362, 1148],
    ],
    2.2,
    0.5,
  );
  mark(ctx.marks, 'slurry', 1345, 1146, 0.3, 4, 3);
  mark(ctx.marks, 'oil', 1340, 1100, 0, 1.5, 1.5);
  for (const [x, y, t, k] of [
    [1334, 1120, 'puddle', 3],
    [1311, 1110, 'puddle2', 3.5],
    [1352, 1128, 'dust', 6],
    [1323, 1132, 'cracks', 5],
  ]) {
    mark(ctx.marks, t, x, y, ctx.r() * 3, k, k * 0.75);
  }
}

/**
 * A lean-to by the railway fence: a sloping roof on posts over racks of
 * reinforcing bars, mesh mats and a cage beside it.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 */
function rebarShed(ctx, x, y) {
  const a = (6 * Math.PI) / 180;
  const part = ctx.placement.take(x, y, a, 15, 7, {loose: true});
  if (!part) {
    return;
  }
  const g = groundAt(x, y);
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const u of [-7.5, -2.5, 2.5, 7.5]) {
    for (const [v, h] of [
      [-3.2, 4.2],
      [3.2, 3.2],
    ]) {
      rod(ctx.main, Q(u, v, -0.2), Q(u, v, h), 0.22, 0.22, 4, 'steel', lin(BLUE));
      fileTrunk(...off(x, y, a, u, v), 0.2);
    }
    rod(ctx.main, Q(u, -3.3, 4.2), Q(u, 3.3, 3.2), 0.2, 0.2, 4, 'steel', lin(BLUE));
  }
  quadT(ctx.main, Q(-8.2, -3.6, 4.35), Q(8.2, -3.6, 4.35), Q(8.2, 3.7, 3.25), Q(-8.2, 3.7, 3.25), 'corr', lin('#b8bcc0'), 0.95);
  quadT(ctx.main, Q(8.2, -3.6, 4.35), Q(-8.2, -3.6, 4.35), Q(-8.2, -3.6, 1.2), Q(8.2, -3.6, 1.2), 'corr', lin('#a8acb0'), 0.8);
  // cantilever racks with bundles on their arms
  for (const u of [-6, -2, 2, 6]) {
    rod(part.near, Q(u, -2.6, 0), Q(u, -2.6, 2.6), 0.2, 0.2, 4, 'steel', lin(YELLOW));
    for (const h of [0.5, 1.3, 2.1]) {
      rod(part.near, Q(u, -2.6, h), Q(u, -0.6, h + 0.08), 0.1, 0.1, 4, 'steel', lin(YELLOW));
    }
  }
  for (const h of [0.6, 1.4, 2.2]) {
    for (const v of [-2.2, -1.7, -1.2]) {
      if (ctx.r() < 0.25) {
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const dv = (k - 1.5) * 0.07;
        const dh = h + 0.05 + (k % 2) * 0.05;
        rod(part.near, Q(-7.5, v + dv, dh), Q(7.5, v + dv, dh), 0.05, 0.05, 3, 'rebar');
      }
    }
  }
  // what lies in front of it: the shed already occupies this space, so place by hand
  const [mx, my] = off(x, y, a, -3, 1.8);
  const matPart = ctx.placement.partAt(mx, my);
  const mg = foot(mx, my, a, 5, 2.2);
  spacers(matPart.near, mx, my, mg, a, 5, 2, 0.12);
  cub(matPart.near, mx, my, mg + 0.12, a, 5, 2.15, 0.5, {side: 'mat', top: 'mat', st: [0, 0, 1, 0.5], et: [0, 0, 0.5, 0.5]});
  fileTrunk(mx - 1.2, my, 1.1);
  fileTrunk(mx + 1.2, my, 1.1);
}
