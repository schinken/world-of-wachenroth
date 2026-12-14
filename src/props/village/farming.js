import * as THREE from 'three';
import {T} from '../prop-textures.js';
import {rng} from '../../world-math.js';
import {
  TAU,
  WHITE,
  at,
  bag,
  bale,
  barrelBucket,
  beam,
  blob,
  box,
  crate,
  face,
  lathe,
  log,
  put,
  rope,
  sack,
  sweep,
  tint,
} from '../prop-kit.js';
import {basket, appleCrate, hayfork} from './parts.js';

/**
 * A barrel lying or standing, cheap: a bulging tube with two hoops.
 * @param {!Object} b
 * @param {!Array<number>} a One end.
 * @param {!Array<number>} e The other end.
 * @param {number} r
 */
function keg(b, a, e, r) {
  const p = t => a.map((v, i) => v + (e[i] - v) * t);
  sweep(b, [p(0), p(0.3), p(0.7), p(1)], [r * 0.84, r, r, r * 0.84], 8, T.KEG, WHITE, T.PLANKS);
}

/**
 * Round bales of hay: one lying, three in a pyramid, or one on its end.
 * @param {!Object} b
 * @param {number} v
 */
export function roundBale(b, v) {
  const r = 0.72;
  const one = (x, y, z) => log(b, [x - 0.6, y, z], [x + 0.6, y, z], r, r, T.STRAW, WHITE, 10, T.HAY_END);
  if (v === 0) {
    one(0, r, 0);
  } else if (v === 1) {
    one(-0.75, r, 0);
    one(0.75, r, 0.1);
    one(0, r + r * 1.6, 0.05);
  } else {
    log(b, [0, 0, 0], [0, 1.2, 0], r, r, T.STRAW, WHITE, 10, T.HAY_END);
  }
}

/**
 * Square bales stacked, a hay fork leaning on them.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function baleStack(b, v, seed) {
  const r = rng(seed);
  const rows = v ? [3, 2, 1] : [2, 2, 1];
  rows.forEach((n, j) => {
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 1.12 + (r() - 0.5) * 0.08;
      bale(b, at(x, j * 0.5, (r() - 0.5) * 0.1 + (j === 1 && !v ? 0.3 : 0), (r() - 0.5) * 0.08));
      if (!v && j === 0) {
        bale(b, at(x, 0, 0.62, (r() - 0.5) * 0.08));
      }
    }
  });
  blob(b, at(1.3, 0, 0.6, 0, [0.5, 0.12, 0.4]), 0, 0.04, seed, T.STRAW);
  hayfork(b, at(1.5, 0, 0.3, 1.4, 1, 0, 0.28));
}

/**
 * Sacks of grain, one open with its grain heaped out, and a scoop.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function grain(b, v, seed) {
  const r = rng(seed);
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.02, 0],
      [0.3, 0.04],
      [0.36, 0.3],
      [0.32, 0.5],
      [0.38, 0.58],
    ],
    7,
    T.BURLAP,
    WHITE,
    T.GRAIN,
  );
  blob(b, at(0, 0.58, 0, 0, [0.3, 0.1, 0.3]), 0, 0.02, seed, T.GRAIN);
  blob(b, at(0.75, 0, 0.3, 0, [0.55, 0.28, 0.5]), 1, 0.04, seed + 1, T.GRAIN);
  box(b, at(0.7, 0.2, 0.45, 0.6, 1, 0.3), 0.18, 0.08, 0.26, T.BOARD);
  for (let k = 0; k < 2 + v; k++) {
    const a = 2.2 + k * 1.3;
    sack(b, at(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7, r() * TAU), seed + k);
  }
  if (v) {
    sack(b, at(-0.45, 0.5, -0.2, r(), 0.9, 0.2, 1.4), seed + 9);
  }
}

/**
 * Barrels lying in a pyramid, or two lying and one standing.
 * @param {!Object} b
 * @param {number} v
 */
export function barrelStack(b, v) {
  const r = 0.34;
  const h = 0.95;
  const lying = (x, y) => keg(b, [x, y, -h / 2], [x, y, h / 2], r);
  if (v === 0) {
    for (const x of [-0.7, 0, 0.7]) {
      lying(x, r);
    }
    for (const x of [-0.35, 0.35]) {
      lying(x, r + r * 1.75);
    }
    lying(0, r + r * 3.5);
    // wedges under the bottom row
    for (const x of [-1.08, 1.08]) {
      box(b, at(x, 0, 0, 0, 1, 0, x > 0 ? -0.4 : 0.4), 0.12, 0.16, 0.8, T.BOARD);
    }
    return;
  }
  lying(-0.36, r);
  lying(0.36, r);
  lying(0, r + r * 1.75);
  keg(b, [1.2, 0, 0.1], [1.2, h, 0.1], r);
  barrelBucket(b, at(1.25, h, 0.1));
}

/**
 * Crates stacked, the top ones under a canvas tied down with rope.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function crateStack(b, v, seed) {
  const r = rng(seed);
  const s = 0.8;
  const base = v
    ? [
        [-0.85, 0],
        [0, 0],
        [0.85, 0],
      ]
    : [
        [-0.42, 0],
        [0.42, 0],
      ];
  for (const [x, z] of base) {
    const c = bag();
    crate(c, s, tint('#ffffff', 0.85 + r() * 0.3));
    put(b, c, at(x, 0, z + (r() - 0.5) * 0.1, (r() - 0.5) * 0.15));
  }
  const top = v
    ? [
        [-0.42, 0],
        [0.42, 0],
      ]
    : [[0, 0]];
  for (const [x, z] of top) {
    const c = bag();
    crate(c, s);
    put(b, c, at(x, s, z, (r() - 0.5) * 0.1));
  }
  // the tarp: a top over the upper crates and skirts hanging down
  const hw = top.length * 0.42 + 0.06;
  const hd = s / 2 + 0.06;
  const y = 2 * s + 0.03;
  const c = tint(['#ffffff', '#c8d0a0', '#b8c0d8'][v]);
  face(
    b,
    [
      [-hw, y, -hd],
      [hw, y, -hd],
      [hw, y, hd],
      [-hw, y, hd],
    ],
    [
      [0, 0],
      [hw, 0],
      [hw, hd],
      [0, hd],
    ],
    T.CANVAS,
    c,
  );
  for (const [ax, az, bx, bz] of [
    [-hw, hd, hw, hd],
    [hw, -hd, -hw, -hd],
    [hw, hd, hw, -hd],
    [-hw, -hd, -hw, hd],
  ]) {
    const ox = Math.sign(ax + bx) * 0.08;
    const oz = Math.sign(az + bz) * 0.08;
    const drop = 0.45 + r() * 0.2;
    face(
      b,
      [
        [ax, y, az],
        [bx, y, bz],
        [bx + ox, y - drop, bz + oz],
        [ax + ox, y - drop * 0.8, az + oz],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 0.4],
        [0, 0.4],
      ],
      T.CANVAS,
      c,
    );
  }
  rope(b, [-hw, y + 0.02, 0], [hw, y + 0.02, 0], 0, 0.025);
  rope(b, [0, y + 0.02, -hd], [0, y + 0.02, hd], 0, 0.025);
}

/**
 * Crates of apples and a basket.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function appleCrates(b, v, seed) {
  const r = rng(seed);
  appleCrate(b, at(0, 0, 0, r() * 0.3), 0.62);
  appleCrate(b, at(0.7, 0, 0.1, r() * 0.3), 0.62);
  if (v) {
    appleCrate(b, at(0.35, 0.44, 0.05, r() * 0.3), 0.6);
  }
  basket(b, at(-0.6, 0, 0.45), 1.2);
}

/**
 * Firewood stacked along a wall under a plank roof, a chopping block with
 * an axe in front.
 * @param {!Object} b
 * @param {number} v Longer.
 */
export function firewood(b, v) {
  const len = v ? 3.6 : 2.4;
  const h = 1.4;
  box(b, at(0, 0.08, 0), len, h, 0.55, T.LOG_ENDS);
  box(b, at(0, 0, 0), len + 0.1, 0.08, 0.6, T.BOARD);
  for (const s of [-1, 1]) {
    log(b, [s * (len / 2 + 0.08), 0, 0], [s * (len / 2 + 0.08), h + 0.25, 0], 0.06, 0.06, T.BOARD, WHITE, 5, null);
  }
  box(b, at(0, h + 0.2, 0.02, 0, 1, 0.2), len + 0.4, 0.06, 0.9, T.GREY_WOOD);
  // the block and axe
  const cx = len / 2 - 0.4;
  lathe(
    b,
    at(cx, 0, 1.0),
    [
      [0.3, -0.1],
      [0.28, 0.5],
    ],
    7,
    T.BARK,
    WHITE,
    T.RINGS,
  );
  log(b, [cx - 0.05, 0.5, 1.0], [cx - 0.3, 1.05, 1.1], 0.035, 0.03, T.BOARD, WHITE, 5, null);
  face(
    b,
    [
      [cx, 0.45, 1.0],
      [cx + 0.18, 0.57, 1.0],
      [cx - 0.02, 0.77, 1.0],
      [cx - 0.15, 0.65, 1.0],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.IRON,
  );
  for (let k = 0; k < 3; k++) {
    log(b, [cx + 0.5 + k * 0.15, 0.08, 0.8 + k * 0.2], [cx + 0.2 + k * 0.1, 0.08, 1.2 + k * 0.15], 0.08, 0.08, T.BARK, WHITE, 5);
  }
}

/**
 * Three straw skeps on a bench under a little roof.
 * @param {!Object} b
 */
export function beehives(b) {
  box(b, at(0, 0.45, 0), 2.0, 0.07, 0.6, T.PLANKS);
  for (const s of [-1, 1]) {
    for (const z of [-0.25, 0.25]) {
      beam(b, [s * 0.9, 0, z], [s * 0.9, 0.45, z], 0.07, 0.07, T.BOARD);
    }
    log(b, [s * 1.0, 0, -0.35], [s * 1.0, 1.55, -0.35], 0.06, 0.06, T.BOARD, WHITE, 5, null);
  }
  box(b, at(0, 1.5, 0, 0, 1, 0.25), 2.4, 0.06, 1.1, T.ROOF_RED);
  for (const x of [-0.6, 0, 0.6]) {
    lathe(
      b,
      at(x, 0.52, 0),
      [
        [0.27, 0],
        [0.29, 0.14],
        [0.26, 0.3],
        [0.16, 0.45],
        [0.02, 0.5],
      ],
      7,
      T.ROPE,
      tint('#f0c070', 1.2),
    );
    face(
      b,
      [
        [x - 0.07, 0.53, 0.29],
        [x + 0.07, 0.53, 0.29],
        [x + 0.05, 0.62, 0.28],
        [x - 0.05, 0.62, 0.28],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      T.IRON,
      tint('#000000'),
    );
  }
}

/**
 * A scarecrow: a shirt and a straw hat on a cross of poles, straw sticking
 * out of the sleeves.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function scarecrow(b, v, seed) {
  const shirt = tint(v ? '#a84a3a' : '#5a7aa8');
  log(b, [0, -0.3, 0], [0, 2.1, 0], 0.06, 0.05, T.BOARD, WHITE, 5, null);
  log(b, [-0.85, 1.6, 0], [0.85, 1.62, 0], 0.045, 0.045, T.BOARD, WHITE, 5, null);
  box(b, at(0, 0.95, 0), 0.5, 0.7, 0.26, T.LINEN, shirt);
  for (const s of [-1, 1]) {
    log(b, [s * 0.22, 1.56, 0], [s * 0.7, 1.58, 0], 0.11, 0.09, T.LINEN, shirt, 6, null);
    sweep(
      b,
      [
        [s * 0.7, 1.58, 0],
        [s * 0.88, 1.5, 0],
      ],
      [0.08, 0.02],
      5,
      T.STRAW,
    );
  }
  sweep(
    b,
    [
      [0, 0.98, 0],
      [0.05, 0.6, 0.02],
    ],
    [0.2, 0.06],
    6,
    T.STRAW,
  );
  blob(b, at(0, 1.92, 0, 0, [0.2, 0.22, 0.19]), 1, 0.03, seed, T.BURLAP);
  lathe(
    b,
    at(0, 2.04, 0, 0, 1, 0.12),
    [
      [0.4, 0],
      [0.38, 0.04],
      [0.17, 0.05],
      [0.16, 0.22],
      [0.02, 0.24],
    ],
    8,
    T.STRAW,
    tint('#b89050'),
  );
  for (const s of [-1, 1]) {
    box(b, at(s * 0.07, 1.95, 0.19), 0.06, 0.06, 0.02, T.IRON, tint('#000000'));
  }
  // a crow on the arm
  blob(b, at(0.6, 1.72, 0, 0, [0.09, 0.08, 0.14]), 0, 0.01, seed, T.IRON, tint('#202024', 0.6));
}

/**
 * A hay rack on trestles with a trough under it.
 * @param {!Object} b
 */
export function feeder(b) {
  const len = 2.4;
  for (const s of [-1, 1]) {
    beam(b, [(s * len) / 2, 0, -0.55], [(s * len) / 2, 1.45, 0.25], 0.08, 0.08, T.BOARD);
    beam(b, [(s * len) / 2, 0, 0.55], [(s * len) / 2, 1.45, -0.25], 0.08, 0.08, T.BOARD);
  }
  for (const s of [-1, 1]) {
    for (let x = -len / 2 + 0.2; x < len / 2; x += 0.25) {
      beam(b, [x, 0.6, s * 0.05], [x, 1.35, s * 0.42], 0.035, 0.035, T.BOARD);
    }
    log(b, [-len / 2, 1.35, s * 0.42], [len / 2, 1.35, s * 0.42], 0.05, 0.05, T.BOARD, WHITE, 5, null);
  }
  blob(b, at(0, 1.1, 0, 0, [len * 0.45, 0.35, 0.36]), 1, 0.06, 5, T.STRAW);
  box(b, at(0, 0.15, 0), len, 0.4, 0.4, T.PLANKS);
  blob(b, at(0, 0.5, 0, 0, [len * 0.44, 0.08, 0.16]), 0, 0.02, 6, T.STRAW);
}

/**
 * A patch of pumpkins among their leaves.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function pumpkins(b, v, seed) {
  const r = rng(seed);
  const n = 3 + v * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + r();
    const d = 0.3 + r() * 0.7;
    const s = 0.7 + r() * 0.8;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    lathe(
      b,
      at(x, 0, z, r(), [s, s * (0.75 + r() * 0.2), s]),
      [
        [0.02, 0],
        [0.22, 0.03],
        [0.3, 0.13],
        [0.25, 0.25],
        [0.04, 0.29],
      ],
      7,
      T.PUMPKIN,
    );
    log(b, [x, 0.27 * s, z], [x + 0.03, 0.36 * s, z + 0.02], 0.03, 0.02, T.MOSS, WHITE, 4, null);
    const la = r() * TAU;
    const lx = x + Math.cos(la) * 0.35 * s;
    const lz = z + Math.sin(la) * 0.35 * s;
    face(
      b,
      [
        [lx - 0.25, 0.04, lz - 0.25],
        [lx + 0.25, 0.05, lz - 0.25],
        [lx + 0.25, 0.08, lz + 0.25],
        [lx - 0.25, 0.06, lz + 0.25],
      ],
      [
        [0, 0],
        [0.6, 0],
        [0.6, 0.6],
        [0, 0.6],
      ],
      T.LEAVES,
    );
  }
}
