import * as THREE from 'three';
import {T} from '../prop-textures.js';
import {rng} from '../../world-math.js';
import {TAU, WHITE, at, bag, beam, blob, box, face, lantern, lathe, log, put, sweep, tint} from '../prop-kit.js';
import {gable, gableEnd} from './parts.js';

// Which picture of the SIGNS tile each shop sign shows: mug, pretzel, ham,
// basket; by the index of its name in NAMES.
const ICONS = [2, 1, 0, 0, 3, 0, 0, 0];

/**
 * A street lamp: a lantern on a post on a stone foot, or a tall post with
 * a hanging lantern on an iron arm and a Franconian pennant.
 * @param {!Object} b
 * @param {number} v
 */
export function streetLamp(b, v) {
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.28, -0.2],
      [0.26, 0.35],
      [0.14, 0.45],
    ],
    6,
    T.SANDSTONE,
  );
  if (v === 0) {
    log(b, [0, 0.3, 0], [0, 2.7, 0], 0.09, 0.08, T.BOARD, tint('#6a4a30'), 6, null);
    box(b, at(0, 2.65, 0), 0.24, 0.08, 0.24, T.IRON);
    lantern(b, at(0, 2.72, 0, 0, 1.45), '#ffc860');
    return;
  }
  const h = 3.9;
  log(b, [0, 0.3, 0], [0, h, 0], 0.09, 0.07, T.IRON, tint('#4a4c50'), 6, null);
  sweep(
    b,
    [
      [0, h, 0],
      [0, h + 0.3, 0],
    ],
    [0.08, 0.002],
    5,
    T.BRASS,
  );
  // the arm with a scroll under it
  sweep(
    b,
    [
      [0, h - 0.3, 0],
      [0.45, h - 0.2, 0],
      [0.9, h - 0.25, 0],
      [1.0, h - 0.35, 0],
    ],
    [0.04, 0.035, 0.03, 0.03],
    4,
    T.IRON,
  );
  sweep(
    b,
    [
      [0, h - 0.9, 0],
      [0.25, h - 0.6, 0],
      [0.5, h - 0.35, 0],
      [0.55, h - 0.22, 0],
    ],
    [0.03, 0.025, 0.025, 0.02],
    4,
    T.IRON,
  );
  lantern(b, at(1.0, h - 0.95, 0, 0, 1.2), '#ffc860');
  // the pennant on the other side
  beam(b, [0, h - 0.15, 0], [-0.75, h - 0.15, 0], 0.05, 0.05, T.IRON);
  const top = h - 0.18;
  face(
    b,
    [
      [-0.72, top - 1.35, 0],
      [-0.12, top - 1.45, 0],
      [-0.12, top, 0],
      [-0.72, top, 0],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.PENNANT,
  );
}

/**
 * A shop sign: a post with an arm, a picture board hanging from it and the
 * shop's name across the post.
 * @param {!Object} b
 * @param {number} v Index of the name in NAMES.
 */
export function shopSign(b, v) {
  const h = 3.0;
  log(b, [0, -0.2, 0], [0, h, 0], 0.1, 0.09, T.BOARD, tint('#7a5432'), 6, null);
  beam(b, [-0.05, h - 0.15, 0], [1.25, h - 0.15, 0], 0.1, 0.1, T.BOARD, tint('#7a5432'));
  sweep(
    b,
    [
      [0, h - 0.8, 0],
      [0.4, h - 0.45, 0],
      [0.8, h - 0.22, 0],
    ],
    [0.03, 0.03, 0.025],
    4,
    T.IRON,
  );
  // the picture board, hanging on two rings
  const k = ICONS[v];
  const u0 = (k % 2) * 0.5;
  const v0 = Math.floor(k / 2) * 0.5;
  const x0 = 0.42;
  const x1 = 1.18;
  const y1 = h - 0.48;
  const y0 = y1 - 0.76;
  box(b, at((x0 + x1) / 2, y0 - 0.02, 0), x1 - x0 + 0.06, 0.8, 0.05, T.BOARD, tint('#3a2a1a'));
  for (const s of [-1, 1]) {
    const z = s * 0.03;
    const [a, e] = s > 0 ? [x0, x1] : [x1, x0];
    face(
      b,
      [
        [a, y0, z],
        [e, y0, z],
        [e, y1, z],
        [a, y1, z],
      ],
      [
        [u0, v0 + 0.5],
        [u0 + 0.5, v0 + 0.5],
        [u0 + 0.5, v0],
        [u0, v0],
      ],
      T.SIGNS,
    );
    sweep(
      b,
      [
        [s > 0 ? x0 + 0.08 : x1 - 0.08, y1, 0],
        [s > 0 ? x0 + 0.08 : x1 - 0.08, h - 0.2, 0],
      ],
      [0.02, 0.02],
      3,
      T.IRON,
    );
  }
  // the name across the post
  const tile = v < 4 ? T.NAMES_A : T.NAMES_B;
  const n0 = (v % 4) / 4;
  const n1 = n0 + 0.25;
  const w = 1.5;
  const ny0 = 1.75;
  const ny1 = ny0 + w / 4.3;
  box(b, at(0, ny0 - 0.02, 0.12), w + 0.06, ny1 - ny0 + 0.04, 0.06, T.BOARD, tint('#3a2a1a'));
  face(
    b,
    [
      [-w / 2, ny0, 0.155],
      [w / 2, ny0, 0.155],
      [w / 2, ny1, 0.155],
      [-w / 2, ny1, 0.155],
    ],
    [
      [0, n1],
      [1, n1],
      [1, n0],
      [0, n0],
    ],
    tile,
  );
  face(
    b,
    [
      [w / 2, ny0, 0.085],
      [-w / 2, ny0, 0.085],
      [-w / 2, ny1, 0.085],
      [w / 2, ny1, 0.085],
    ],
    [
      [0, n1],
      [1, n1],
      [1, n0],
      [0, n0],
    ],
    tile,
  );
}

/**
 * Flowers: a planter box, three clay pots, or half a barrel.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function flowerBox(b, v, seed) {
  const r = rng(seed);
  if (v === 0) {
    box(b, at(0, 0, 0), 1.2, 0.34, 0.34, T.PLANKS, tint('#7a9a6a'));
    blob(b, at(0, 0.34, 0, 0, [0.62, 0.2, 0.2]), 1, 0.05, seed, T.FLOWERS);
    return;
  }
  if (v === 1) {
    for (let k = 0; k < 3; k++) {
      const s = 0.8 + r() * 0.5;
      const x = (k - 1) * 0.42;
      const z = (r() - 0.5) * 0.2;
      lathe(
        b,
        at(x, 0, z, 0, s),
        [
          [0.11, 0],
          [0.16, 0.24],
          [0.18, 0.26],
          [0.18, 0.3],
        ],
        7,
        T.STONE,
        tint('#d86a3a', 1.3),
      );
      blob(b, at(x, 0.3 * s, z, r(), [0.2 * s, 0.14 * s, 0.2 * s]), 0, 0.03, seed + k, T.FLOWERS);
    }
    return;
  }
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.34, 0],
      [0.4, 0.42],
    ],
    8,
    T.STAVES,
  );
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.38, 0.3],
      [0.41, 0.34],
    ],
    8,
    T.IRON,
  );
  blob(b, at(0, 0.42, 0, 0, [0.42, 0.22, 0.42]), 1, 0.05, seed, T.FLOWERS);
}

/**
 * A sandstone milestone with a rounded top and a carved face.
 * @param {!Object} b
 */
export function milestone(b) {
  box(b, at(0, -0.1, 0), 0.5, 0.75, 0.26, T.SANDSTONE);
  log(b, [0, 0.65, -0.13], [0, 0.65, 0.13], 0.25, 0.25, T.SANDSTONE, WHITE, 8, T.SANDSTONE);
  face(
    b,
    [
      [-0.23, 0.05, 0.135],
      [0.23, 0.05, 0.135],
      [0.23, 0.82, 0.135],
      [-0.23, 0.82, 0.135],
    ],
    [
      [0.05, 0.95],
      [0.95, 0.95],
      [0.95, 0.05],
      [0.05, 0.05],
    ],
    T.MILESTONE,
  );
}

/**
 * A Franconian wayside cross: a wooden cross with the corpus under a tin
 * roof, on a sandstone base, flowers at its foot.
 * @param {!Object} b
 * @param {number} seed
 */
export function wayCross(b, seed) {
  const r = rng(seed);
  box(b, at(0, -0.2, 0), 0.7, 0.6, 0.6, T.SANDSTONE);
  box(b, at(0, 0.4, 0), 0.5, 0.15, 0.4, T.SANDSTONE);
  const wood = tint('#6a4628');
  box(b, at(0, 0.5, 0), 0.16, 3.1, 0.14, T.BOARD, wood);
  box(b, at(0, 2.75, 0), 1.4, 0.14, 0.12, T.BOARD, wood);
  // the corpus
  const skin = tint('#f0dcc0');
  box(b, at(0, 1.95, 0.1), 0.17, 0.5, 0.08, T.LINEN, skin);
  box(b, at(0, 1.78, 0.1), 0.2, 0.17, 0.09, T.LINEN, tint('#f4f0e6'));
  for (const s of [-1, 1]) {
    beam(b, [s * 0.07, 2.4, 0.1], [s * 0.58, 2.8, 0.1], 0.05, 0.05, T.LINEN, skin);
    beam(b, [s * 0.04, 1.8, 0.1], [s * 0.02, 1.35, 0.1], 0.06, 0.06, T.LINEN, skin);
  }
  blob(b, at(0, 2.55, 0.12, 0, [0.08, 0.1, 0.08]), 0, 0.01, seed, T.LINEN, skin);
  box(b, at(0, 3.05, 0.08), 0.3, 0.14, 0.03, T.PLASTER);
  // the little roof, its ridge along the arms
  const roof = bag();
  gable(roof, 1.6, 0.7, 0, 0.3, T.IRON, tint('#8a9098', 1.2));
  put(b, roof, at(0, 3.2, 0));
  for (const s of [-1, 1]) {
    lathe(
      b,
      at(s * 0.25, 0.55, 0.15),
      [
        [0.08, 0],
        [0.1, 0.14],
      ],
      6,
      T.STONE,
      tint('#d86a3a', 1.3),
    );
    blob(b, at(s * 0.25, 0.7, 0.15, r(), [0.12, 0.1, 0.12]), 0, 0.02, seed + s, T.FLOWERS);
  }
}

/**
 * A wayside shrine: a sandstone pillar carrying a little house with a
 * painted picture, a red roof and an iron cross.
 * @param {!Object} b
 */
export function marterl(b) {
  box(b, at(0, -0.2, 0), 0.6, 0.35, 0.6, T.SANDSTONE);
  lathe(
    b,
    at(0, 0.1, 0, Math.PI / 4),
    [
      [0.24, 0],
      [0.2, 0.1],
      [0.18, 1.25],
      [0.24, 1.35],
    ],
    4,
    T.SANDSTONE,
  );
  box(b, at(0, 1.42, 0), 0.6, 0.75, 0.42, T.SANDSTONE);
  face(
    b,
    [
      [-0.25, 1.48, 0.215],
      [0.25, 1.48, 0.215],
      [0.25, 2.1, 0.215],
      [-0.25, 2.1, 0.215],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.MARTERL,
  );
  const roof = bag();
  gable(roof, 0.55, 0.72, 0, 0.3, T.ROOF_RED);
  gableEnd(roof, 0.28, 0.72, 0, 0.3, T.SANDSTONE);
  gableEnd(roof, -0.28, 0.72, 0, 0.3, T.SANDSTONE);
  put(b, roof, at(0, 2.17, 0, Math.PI / 2));
  box(b, at(0, 2.45, 0), 0.04, 0.4, 0.04, T.IRON);
  box(b, at(0, 2.7, 0), 0.22, 0.04, 0.04, T.IRON);
  lathe(
    b,
    at(0.15, 0.15, 0.32),
    [
      [0.08, 0],
      [0.1, 0.14],
    ],
    6,
    T.STONE,
    tint('#d86a3a', 1.3),
  );
  blob(b, at(0.15, 0.3, 0.32, 0, [0.12, 0.1, 0.12]), 0, 0.02, 3, T.FLOWERS);
}

/**
 * A letterbox on a post, green or red, with a sloping lid.
 * @param {!Object} b
 * @param {number} v
 */
export function mailbox(b, v) {
  const c = tint(v ? '#a8402e' : '#3a6a4a', 1.1);
  log(b, [0, -0.2, 0], [0, 1.0, 0], 0.06, 0.06, T.BOARD, WHITE, 5, null);
  box(b, at(0, 1.0, 0), 0.45, 0.32, 0.28, T.PLANKS, c);
  box(b, at(0, 1.35, 0.02, 0, 1, 0.2), 0.5, 0.05, 0.36, T.PLANKS, c);
  box(b, at(0, 1.22, 0.142), 0.26, 0.03, 0.01, T.IRON, tint('#000000'));
}

/**
 * A maypole: a tall peeled trunk with wreaths, ribbons, guild signs up its
 * sides and a green crown.
 * @param {!Object} b
 * @param {number} seed
 */
export function maypole(b, seed) {
  const r = rng(seed);
  const h = 20;
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.6, -0.2],
      [0.55, 0.5],
      [0.28, 0.6],
    ],
    8,
    T.SANDSTONE,
  );
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.24, 0.3],
      [0.2, h * 0.5],
      [0.1, h],
    ],
    8,
    T.PALE,
  );
  // spiral stripes of white and blue paint up the lower half
  for (let k = 0; k < 2; k++) {
    const path = [];
    for (let t = 0; t <= 16; t++) {
      const a = t * 0.9 + k * Math.PI;
      const y = 0.8 + t * 0.55;
      const rad = 0.24 - (0.04 * y) / (h * 0.5) + 0.005;
      path.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
    }
    sweep(
      b,
      path,
      path.map(() => 0.05),
      4,
      T.LINEN,
      tint(k ? '#3a6ab0' : '#ffffff'),
    );
  }
  // guild signs on short arms, both sides, going up
  for (let k = 0; k < 4; k++) {
    const y = 6 + k * 2.4;
    const s = k % 2 ? 1 : -1;
    const rad = 0.2 - (0.1 * y) / h;
    beam(b, [s * rad, y, 0], [s * 0.9, y, 0], 0.06, 0.06, T.BOARD);
    const ic = k % 4;
    const u0 = (ic % 2) * 0.5;
    const v0 = Math.floor(ic / 2) * 0.5;
    const x0 = s * 0.4;
    const x1 = s * 0.95;
    for (const z of [0.03, -0.03]) {
      const [a, e] = z * s > 0 ? [x0, x1] : [x1, x0];
      face(
        b,
        [
          [a, y - 0.6, z],
          [e, y - 0.6, z],
          [e, y - 0.05, z],
          [a, y - 0.05, z],
        ],
        [
          [u0, v0 + 0.5],
          [u0 + 0.5, v0 + 0.5],
          [u0 + 0.5, v0],
          [u0, v0],
        ],
        T.SIGNS,
      );
    }
  }
  // the wreath with ribbons hanging from it
  const wy = h - 4.5;
  const ring = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * TAU;
    ring.push([Math.cos(a) * 1.0, wy, Math.sin(a) * 1.0]);
  }
  sweep(
    b,
    ring,
    ring.map(() => 0.14),
    5,
    T.LEAVES,
  );
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    log(b, [0, wy + 0.9, 0], [Math.cos(a), wy, Math.sin(a)], 0.02, 0.02, T.ROPE, WHITE, 3, null);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const x = Math.cos(a);
    const z = Math.sin(a);
    const c = tint(k % 2 ? '#3a6ab0' : '#ffffff');
    const len = 2 + r() * 1.5;
    face(
      b,
      [
        [x * 0.98, wy, z * 0.98],
        [x * 1.02 + 0.08 * z, wy, z * 1.02 - 0.08 * x],
        [x * 1.05 + 0.08 * z, wy - len, z * 1.05 - 0.08 * x],
        [x * 1.01, wy - len, z * 1.01],
      ],
      [
        [0, 0],
        [0.2, 0],
        [0.2, 1],
        [0, 1],
      ],
      T.LINEN,
      c,
    );
  }
  // the crown: a young birch, its leaves still on
  blob(b, at(0, h + 0.8, 0, 0, [0.9, 1.6, 0.9]), 1, 0.25, seed, T.LEAVES, tint('#a8d080'));
  blob(b, at(0.2, h + 2.2, 0.1, 0, [0.5, 0.9, 0.5]), 0, 0.15, seed + 1, T.LEAVES, tint('#a8d080'));
}
