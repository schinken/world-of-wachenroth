import {groundAt} from '../../world.js';
import {cover} from '../village-kit.js';
import {cone} from './equipment.js';
import {loader} from './machines.js';
import {mark, tracks} from './markings.js';
import {blockWall} from './precast.js';
import {signPost} from './shapes.js';

/**
 * The west yard: sand and gravel on pale packed ground, walls of big
 * blocks between the heaps, tyre tracks and puddles, a loader.
 * @param {!Object} ctx
 */
export function westYard(ctx) {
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
  cover(ctx.ground, yard, 'sandGround', '#e4dccb', ctx.r, 3, 0.05);
  cover(
    ctx.ground,
    [
      [1290, 1086],
      [1339, 1083],
      [1366, 1090],
      [1363, 1110],
      [1288, 1100],
    ],
    'sandGround',
    '#d4d0c4',
    ctx.r,
    4,
    0.05,
  );
  // under the edge of the plant's apron a little, lower than it
  cover(
    ctx.ground,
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
    ctx.r,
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
  cover(ctx.ground, depot, 'yardConc', '#cfccc4', ctx.r, 3, 0.05);
  blockWall(ctx, 1225, 1098, 1.3, 7, 3);
  blockWall(ctx, 1251, 1110, 1.2, 6, 3);
  blockWall(ctx, 1202, 1122, 0.4, 6, 3);
  blockWall(ctx, 1276, 1124, 0.2, 5, 2);
  loader(ctx, 1226, 1139, -0.9);
  ctx.motion.puffs.push({
    x: 1238,
    y: 1123,
    z: groundAt(1238, 1123) + 0.6,
    rise: 2,
    drift: [1, 0.5],
    spread: 0.6,
    rate: 0.2,
    hex: '#e0d8c0',
  });
  ctx.motion.puffs.push({
    x: 1242,
    y: 1121,
    z: groundAt(1242, 1121) + 6.5,
    rise: -4,
    drift: [0.5, 0.3],
    spread: 0.5,
    rate: 0.3,
    hex: '#d8d0c0',
  });
  tracks(
    ctx.marks,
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
    ctx.marks,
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
    ctx.marks,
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
    mark(ctx.marks, t, x, y, ctx.r() * 3, s, s * 0.7);
  }
  for (const [x, y, s] of [
    [1222, 1104, 8],
    [1246, 1106, 7],
    [1258, 1124, 6],
    [1200, 1098, 7],
  ]) {
    mark(ctx.marks, 'sand', x, y, ctx.r() * 3, s, s, 0.9);
  }
  signPost(ctx.main, 1236, 1150, Math.PI * 0.75, 'signParents', 1.6, 0.8, 1.0, 2);
  for (const [x, y] of [
    [1280, 1124],
    [1282, 1123],
    [1284, 1122],
  ]) {
    const part = ctx.placement.take(x, y, 0, 0.5, 0.5, {loose: true});
    if (part) {
      cone(part.near, x, y);
    }
  }
}
