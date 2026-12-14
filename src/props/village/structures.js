import {T} from '../prop-textures.js';
import {rng} from '../../world-math.js';
import {WHITE, at, bag, beam, blob, box, face, lathe, log, put, tint} from '../prop-kit.js';
import {gable, gableEnd} from './parts.js';

/**
 * A gate of rails with a brace, closed or open, or a stile of steps. It
 * spans three metres between two fence posts, along x.
 * @param {!Object} b
 * @param {number} v
 */
export function gate(b, v) {
  if (v === 2) {
    for (const s of [-1, 1]) {
      box(b, at(0, 0.3, s * 0.35), 0.9, 0.06, 0.28, T.PALE);
      box(b, at(0, 0, s * 0.35), 0.06, 0.3, 0.3, T.PALE);
      box(b, at(0, 0.62, s * 0.15), 0.8, 0.05, 0.25, T.PALE);
    }
    for (const h of [0.45, 0.95]) {
      beam(b, [-1.5, h, 0], [1.5, h, 0], 0.1, 0.17, T.PALE);
    }
    return;
  }
  const leaf = bag();
  for (const h of [0.3, 0.7, 1.1]) {
    box(leaf, at(1.4, h, 0), 2.8, 0.12, 0.06, T.PALE);
  }
  for (const x of [0.05, 2.75]) {
    box(leaf, at(x, 0.2, 0), 0.1, 1.05, 0.08, T.PALE);
  }
  beam(leaf, [0.1, 0.32, 0.05], [2.7, 1.12, 0.05], 0.1, 0.05, T.PALE);
  put(b, leaf, at(-1.4, 0, 0, v ? -1.2 : 0));
  // the latch post
  log(b, [1.45, -0.2, 0.1], [1.45, 1.25, 0.1], 0.05, 0.05, T.PALE, WHITE, 5, null);
}

/**
 * A chicken coop on stilts with a ramp up to its door.
 * @param {!Object} b
 */
export function coop(b) {
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.4, 0.4]) {
      beam(b, [x, 0, z], [x, 0.6, z], 0.08, 0.08, T.BOARD);
    }
  }
  box(b, at(0, 0.6, 0), 1.3, 0.9, 0.95, T.PLANKS, tint('#c8b090'));
  gable(b, 1.5, 1.25, 1.48, 0.45, T.GREY_WOOD);
  for (const s of [-1, 1]) {
    gableEnd(b, s * 0.65, 0.95, 1.48, 0.38, T.PLANKS);
  }
  face(
    b,
    [
      [-0.15, 0.62, 0.48],
      [0.15, 0.62, 0.48],
      [0.15, 0.95, 0.48],
      [-0.15, 0.95, 0.48],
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
  beam(b, [0, 0.62, 0.5], [0, 0, 1.4], 0.32, 0.04, T.BOARD);
  for (let k = 1; k < 4; k++) {
    const t = k / 4;
    box(b, at(0, 0.62 * (1 - t) + 0.02, 0.5 + 0.9 * t), 0.32, 0.03, 0.04, T.BOARD);
  }
}

/**
 * A dog house with a bowl.
 * @param {!Object} b
 */
export function doghouse(b) {
  box(b, at(0, 0, 0), 0.75, 0.6, 0.95, T.PLANKS, tint('#b89870'));
  const roof = bag();
  gable(roof, 1.1, 0.95, 0, 0.35, T.ROOF_RED);
  gableEnd(roof, 0.48, 0.75, 0, 0.3, T.PLANKS);
  put(b, roof, at(0, 0.6, 0, Math.PI / 2));
  face(
    b,
    [
      [-0.18, 0.02, 0.48],
      [0.18, 0.02, 0.48],
      [0.14, 0.45, 0.48],
      [-0.14, 0.45, 0.48],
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
  lathe(
    b,
    at(0.5, 0, 0.75),
    [
      [0.12, 0],
      [0.16, 0.08],
    ],
    6,
    T.IRON,
    tint('#a04030'),
    T.MEAT,
  );
}

/**
 * An outhouse with a heart in its door.
 * @param {!Object} b
 */
export function outhouse(b) {
  box(b, at(0, 0, 0), 1.0, 2.1, 1.0, T.GREY_WOOD);
  face(
    b,
    [
      [-0.4, 0.05, 0.505],
      [0.4, 0.05, 0.505],
      [0.4, 1.9, 0.505],
      [-0.4, 1.9, 0.505],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.OUTHOUSE,
  );
  box(b, at(0, 2.08, 0.05, 0, 1, 0.2), 1.3, 0.06, 1.4, T.GREY_WOOD);
}

/**
 * A dry stone wall, its top uneven, moss on it.
 * @param {!Object} b
 * @param {number} v Longer.
 * @param {number} seed
 */
export function stoneWall(b, v, seed) {
  const r = rng(seed);
  const n = v ? 6 : 4;
  for (let k = 0; k < n; k++) {
    const h = 0.75 + r() * 0.25;
    box(b, at(k - (n - 1) / 2, -0.15, (r() - 0.5) * 0.06, (r() - 0.5) * 0.05), 1.04, h + 0.15, 0.6, T.DRYSTONE);
    if (r() < 0.4) {
      blob(b, at(k - (n - 1) / 2, h, 0, r(), [0.3, 0.06, 0.28]), 0, 0.02, seed + k, T.MOSS);
    }
  }
}
