import * as THREE from 'three';
import {T} from '../prop-textures.js';
import {rng} from '../../world-math.js';
import {WHITE, at, bag, barrelBucket, beam, box, face, lathe, log, put, rope, sweep, tint} from '../prop-kit.js';
import {basket} from './parts.js';

/**
 * A trough of water: wooden on trestles, or hewn from sandstone.
 * @param {!Object} b
 * @param {number} v
 */
export function trough(b, v) {
  const len = 2.0;
  const d = 0.6;
  const y = v ? 0 : 0.25;
  const h = 0.5;
  const t = v ? 0.12 : 0.06;
  const tile = v ? T.SANDSTONE : T.PLANKS;
  box(b, at(0, y, 0), len, t, d, tile);
  for (const s of [-1, 1]) {
    box(b, at(0, y, (s * (d - t)) / 2), len, h, t, tile);
    box(b, at((s * (len - t)) / 2, y, 0), t, h, d, tile);
  }
  face(
    b,
    [
      [-len / 2 + t, y + h - 0.08, -d / 2 + t],
      [len / 2 - t, y + h - 0.08, -d / 2 + t],
      [len / 2 - t, y + h - 0.08, d / 2 - t],
      [-len / 2 + t, y + h - 0.08, d / 2 - t],
    ],
    [
      [0, 0],
      [1.2, 0],
      [1.2, 0.3],
      [0, 0.3],
    ],
    T.WATER,
  );
  if (!v) {
    for (const s of [-1, 1]) {
      beam(b, [s * 0.7, 0, -0.35], [s * 0.7, y, 0], 0.08, 0.08, T.BOARD);
      beam(b, [s * 0.7, 0, 0.35], [s * 0.7, y, 0], 0.08, 0.08, T.BOARD);
    }
  }
}

/**
 * A village pump: a wooden post with a long lever and an iron spout over a
 * sandstone trough.
 * @param {!Object} b
 */
export function pump(b) {
  box(b, at(0, 0, 0), 0.32, 1.55, 0.32, T.BOARD, tint('#8aa070'));
  lathe(
    b,
    at(0, 1.55, 0, Math.PI / 4),
    [
      [0.25, 0],
      [0.25, 0.06],
      [0.02, 0.3],
    ],
    4,
    T.ROOF_RED,
  );
  sweep(
    b,
    [
      [0, 1.0, 0.15],
      [0, 1.0, 0.45],
      [0, 0.88, 0.55],
    ],
    [0.05, 0.05, 0.04],
    5,
    T.IRON,
  );
  beam(b, [0, 1.35, 0.17], [0, 1.25, -0.9], 0.06, 0.08, T.IRON);
  log(b, [0, 1.25, -0.9], [0, 1.0, -1.05], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  const t = bag();
  trough(t, 1);
  put(b, t, at(0, 0, 0.75, 0, [0.6, 0.9, 1]));
}

/**
 * A bench: planks with a backrest, or a split log on two stumps.
 * @param {!Object} b
 * @param {number} v
 */
export function bench(b, v) {
  if (v === 0) {
    box(b, at(0, 0.42, 0.05), 1.7, 0.07, 0.42, T.BOARD);
    box(b, at(0, 0.62, -0.17, 0, 1, -0.15), 1.7, 0.3, 0.06, T.BOARD);
    for (const s of [-1, 1]) {
      box(b, at(s * 0.7, 0, 0.05), 0.08, 0.42, 0.38, T.BOARD);
      beam(b, [s * 0.7, 0.42, -0.14], [s * 0.7, 0.92, -0.22], 0.07, 0.07, T.BOARD);
    }
    return;
  }
  for (const s of [-1, 1]) {
    lathe(
      b,
      at(s * 0.65, 0, 0),
      [
        [0.2, -0.05],
        [0.18, 0.32],
      ],
      6,
      T.BARK,
      WHITE,
      T.RINGS,
    );
  }
  const p = bag();
  log(p, [-0.95, 0, 0], [0.95, 0, 0], 0.22, 0.22, T.BARK, WHITE, 6);
  for (let i = 0; i < p.pos.length; i += 3) {
    p.pos[i + 1] = Math.max(p.pos[i + 1], -0.02);
  }
  put(b, p, at(0, 0.34, 0));
}

/**
 * A table with two benches, a jug and mugs on it.
 * @param {!Object} b
 * @param {number} seed
 */
export function picnic(b, seed) {
  const r = rng(seed);
  box(b, at(0, 0.74, 0), 1.9, 0.07, 0.8, T.PLANKS);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      beam(b, [s * 0.7, 0, z * 0.7], [s * 0.7, 0.74, 0], 0.08, 0.08, T.BOARD);
    }
    box(b, at(0, 0.42, s * 0.7), 1.9, 0.06, 0.3, T.PLANKS);
    beam(b, [-0.7, 0.3, s * 0.68], [0.7, 0.3, s * 0.68], 0.06, 0.06, T.BOARD);
  }
  lathe(
    b,
    at(-0.3, 0.81, 0.1),
    [
      [0.1, 0],
      [0.13, 0.12],
      [0.08, 0.26],
      [0.09, 0.3],
    ],
    6,
    T.STONE,
    tint('#c88a5a', 1.3),
  );
  for (let k = 0; k < 3; k++) {
    lathe(
      b,
      at(0.1 + k * 0.3, 0.81, (r() - 0.5) * 0.4),
      [
        [0.05, 0],
        [0.055, 0.14],
      ],
      5,
      T.STAVES,
      WHITE,
      T.LINEN,
    );
  }
  basket(b, at(0.5, 0.81, -0.2, 0, 0.8));
}

/**
 * A line of washing between two posts, a basket below.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function laundry(b, v, seed) {
  const r = rng(seed);
  const hw = v ? 2.6 : 1.9;
  for (const s of [-1, 1]) {
    log(b, [s * hw, -0.2, 0], [s * hw, 2.0, 0], 0.07, 0.06, T.BOARD, WHITE, 5, null);
    beam(b, [s * hw, 1.85, -0.3], [s * hw, 1.85, 0.3], 0.05, 0.05, T.BOARD);
  }
  for (const z of [-0.25, 0.25]) {
    rope(b, [-hw, 1.86, z], [hw, 1.86, z], 0.12, 0.012);
  }
  const colors = ['#ffffff', '#f4ecd8', '#7aa0d0', '#d86a5a', '#e8d070', '#a8c890', '#ffffff'];
  let x = -hw + 0.3;
  for (let k = 0; x < hw - 0.6; k++) {
    const w = 0.35 + r() * 0.55;
    const h = 0.4 + r() * 0.6;
    const z = k % 2 ? 0.25 : -0.25;
    const t = (x + w / 2 + hw) / (2 * hw);
    const y = 1.86 - 0.12 * 4 * t * (1 - t) - 0.02;
    const c = tint(colors[(r() * colors.length) | 0]);
    const sway = (r() - 0.5) * 0.15;
    face(
      b,
      [
        [x, y - h, z + sway],
        [x + w, y - h, z + sway],
        [x + w, y, z],
        [x, y, z],
      ],
      [
        [0, h],
        [w, h],
        [w, 0],
        [0, 0],
      ],
      T.LINEN,
      c,
    );
    x += w + 0.1 + r() * 0.2;
  }
  lathe(
    b,
    at(hw - 0.7, 0, 0.6),
    [
      [0.25, 0],
      [0.32, 0.25],
      [0.3, 0.28],
    ],
    7,
    T.STRAW,
    tint('#d8a860'),
    T.LINEN,
  );
}

/**
 * A ladder leaning on a wall: the wall at z = 0, the feet out towards +z.
 * @param {!Object} b
 */
export function ladder(b) {
  const top = 3.3;
  for (const s of [-1, 1]) {
    beam(b, [s * 0.24, 0, 0.95], [s * 0.22, top, 0.12], 0.07, 0.05, T.BOARD);
  }
  for (let y = 0.3; y < top - 0.1; y += 0.34) {
    const z = 0.95 - ((0.95 - 0.12) * y) / top;
    log(b, [-0.24, y, z], [0.24, y, z], 0.03, 0.03, T.BOARD, WHITE, 4, null);
  }
}

/**
 * An anvil on a stump with a hammer, and a bucket to quench in.
 * @param {!Object} b
 */
export function anvil(b) {
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.38, -0.1],
      [0.33, 0.55],
    ],
    7,
    T.BARK,
    WHITE,
    T.RINGS,
  );
  box(b, at(0, 0.55, 0), 0.36, 0.08, 0.3, T.IRON);
  box(b, at(0, 0.63, 0), 0.18, 0.14, 0.16, T.IRON);
  box(b, at(0.03, 0.77, 0), 0.5, 0.14, 0.2, T.IRON);
  sweep(
    b,
    [
      [0.28, 0.84, 0],
      [0.5, 0.82, 0],
    ],
    [0.08, 0.01],
    5,
    T.IRON,
  );
  log(b, [-0.15, 0.93, 0.06], [-0.05, 0.93, 0.4], 0.025, 0.025, T.BOARD, WHITE, 4, null);
  box(b, at(-0.15, 0.91, 0.04, 0, 1, Math.PI / 2), 0.08, 0.16, 0.08, T.IRON);
  barrelBucket(b, at(0.65, 0, 0.3, 0, 1.4));
}

/**
 * A grindstone in a wooden frame with a crank.
 * @param {!Object} b
 */
export function grindstone(b) {
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      beam(b, [s * 0.22, 0, z * 0.35], [s * 0.22, 0.6, 0], 0.07, 0.07, T.BOARD);
    }
  }
  log(b, [-0.08, 0.7, 0], [0.08, 0.7, 0], 0.42, 0.42, T.STONE, WHITE, 10, T.STONE);
  log(b, [-0.35, 0.7, 0], [0.35, 0.7, 0], 0.03, 0.03, T.IRON, WHITE, 4, null);
  sweep(
    b,
    [
      [0.35, 0.7, 0],
      [0.38, 0.7, 0.2],
      [0.48, 0.7, 0.2],
    ],
    [0.025, 0.025, 0.025],
    4,
    T.IRON,
  );
  box(b, at(0, 0.05, 0.05), 0.4, 0.22, 0.6, T.PLANKS);
}
