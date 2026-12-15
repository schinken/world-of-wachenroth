import {groundAt} from '../../world.js';
import {lin, rod} from '../house-mesh.js';
import {cover} from '../village-kit.js';
import {barrow} from './equipment.js';
import {mark, tracks} from './markings.js';
import {pipes, slabStack} from './precast.js';
import {cub, flood} from './shapes.js';
import {mould, rebar, skip} from './supplies.js';

/**
 * The south yard by the field: slab stacks, cages and moulds under the
 * fourth crane of the photo.
 * @param {!Object} ctx
 */
export function southYard(ctx) {
  const a = (6 * Math.PI) / 180;
  for (const v of [1234, 1240]) {
    for (let u = 1300; u < 1352; u += 5 + ctx.r() * 1.5) {
      if (ctx.r() < 0.15) {
        continue;
      }
      slabStack(
        ctx,
        u,
        v + (u - 1300) * 0.1 + (ctx.r() - 0.5) * 0.6,
        a + (ctx.r() - 0.5) * 0.05,
        2 + Math.floor(ctx.r() * 6),
        3.6 + ctx.r() * 1.2,
        2 + ctx.r() * 0.5,
        ctx.r() < 0.5,
      );
    }
  }
  for (let u = 1300; u < 1340; u += 6 + ctx.r() * 3) {
    rebar(ctx, u, 1246.5 + (u - 1300) * 0.1 + (ctx.r() - 0.5), a + (ctx.r() - 0.5) * 0.08, 5 + ctx.r() * 2, true);
  }
  for (let u = 1302; u < 1350; u += 5.2 + ctx.r() * 1.6) {
    if (ctx.r() < 0.2) {
      continue;
    }
    mould(
      ctx,
      u,
      1252 + (u - 1300) * 0.1 + (ctx.r() - 0.5) * 0.8,
      a + (ctx.r() - 0.5) * 0.06,
      3.8 + ctx.r() * 1.4,
      2.2 + ctx.r() * 0.8,
      1.0 + ctx.r() * 0.9,
    );
  }
  cover(
    ctx.ground,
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
    ctx.r,
    3,
    0.05,
  );
  for (let k = 0; k < 3; k++) {
    pipes(ctx, 1294 + k * 3.4, 1228.5, a + Math.PI / 2, 0.55 + k * 0.1, 3);
  }
  skip(ctx, 1350, 1258, a, '#2a5ab0', 'rubble');
  const part = ctx.placement.take(1306, 1258, a, 1.6, 0.8, {loose: true});
  if (part) {
    barrow(part.near, 1306, 1258, a + 0.4, '#c8401c');
  }
  mark(ctx.marks, 'dust', 1325, 1243, a, 30, 14, 0.5);
  for (const [x, y, t, k] of [
    [1318, 1250, 'puddle', 4],
    [1340, 1236, 'puddle2', 3],
    [1300, 1244, 'oil', 1.5],
  ]) {
    mark(ctx.marks, t, x, y, ctx.r() * 3, k, k * 0.7);
  }
  tracks(
    ctx.marks,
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
 * @param {!Object} ctx
 */
export function masts(ctx) {
  for (const [x, y, a, n] of [
    [1240, 1138, -2.2, 3],
    [1312, 1100, 0.6, 2],
  ]) {
    if (!ctx.placement.take(x, y, 0, 1.0, 1.0)) {
      continue;
    }
    const g = groundAt(x, y);
    cub(ctx.main, x, y, g - 0.2, 0, 0.9, 0.9, 0.5, {side: 'conc'});
    rod(ctx.main, [x, g + 0.3, y], [x, g + 14, y], 0.4, 0.22, 6, 'steel', lin('#9a9ca0'));
    const c = Math.cos(a);
    const s = Math.sin(a);
    rod(ctx.main, [x - s * 1.4, g + 13.6, y + c * 1.4], [x + s * 1.4, g + 13.6, y - c * 1.4], 0.12, 0.12, 4, 'iron');
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0 : (k / (n - 1) - 0.5) * 2.4;
      flood(ctx.main, [x - s * t + c * 0.3, g + 13.3, y + c * t + s * 0.3], a, 0.6);
    }
  }
}
