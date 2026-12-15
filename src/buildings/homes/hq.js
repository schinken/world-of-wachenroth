import {groundAt} from '../../world.js';
import {WHITE, beam, box, flame, lin, pole, rod} from '../house-mesh.js';
import {doorOn, keepFree, ring, wallSegments} from './doors.js';
import {D, D2, M, P, frameOf, squareTo} from './frame.js';
import {WALL_NEW, boxH, face, paving, quadH} from './geometry.js';
import {fireBowl, warBanner} from './props.js';
import {roofByFaces} from './roof.js';
import {bays, frames, plinthRound, storey, timbers, wallShade} from './walls.js';

// Roof slates: Flo's blue grey like Elwynn, no14 anthracite.
const SLATE_HQ = lin('#5a6680');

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
export function floHouse(b, K) {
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
  keepFree(K.doors, M(F, ...door), D2(F, 0, -1));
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
