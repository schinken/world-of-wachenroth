import {groundAt} from '../../world.js';
import {WHITE, beam, box, drum, flame, lin, pole, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {keepFree} from './doors.js';
import {D, D2, M, P, frameOf} from './frame.js';
import {UP, WALL_NEW, boxH, face, paving, quadH} from './geometry.js';
import {fireBowl} from './props.js';
import {roofByFaces} from './roof.js';
import {bays, frames, plinthRound, storey, timbers, wallShade} from './walls.js';

const SLATE_14 = lin('#70747e');

// The house no14 (from Grand Theft Wachenroth's roofs.js): a plain gable
// roof along u, the garage on its west side, the garden round it down to
// the pavement of the bend. u runs along the long side, v to the street at
// the back, where the front door is.
export const N14 = {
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
export function no14(K) {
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
  keepFree(K.doors, M(F, ...door), D2(F, 0, 1));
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
