import * as THREE from 'three';
import {T} from '../prop-textures.js';
import {WHITE, at, bag, beam, blob, box, face, lathe, log, put, sweep, tint} from '../prop-kit.js';

/**
 * A gable roof, its ridge along x.
 * @param {!Object} b
 * @param {number} w Length of the ridge.
 * @param {number} d Depth from eave to eave.
 * @param {number} y Height of the eaves.
 * @param {number} rise
 * @param {number} tile
 * @param {!Array<number>=} c
 */
export function gable(b, w, d, y, rise, tile, c = WHITE) {
  const slope = Math.hypot(d / 2, rise);
  for (const s of [-1, 1]) {
    face(
      b,
      [
        [-w / 2, y, (s * d) / 2],
        [w / 2, y, (s * d) / 2],
        [w / 2, y + rise, 0],
        [-w / 2, y + rise, 0],
      ],
      [
        [0, 0],
        [w, 0],
        [w, slope],
        [0, slope],
      ],
      tile,
      c,
    );
  }
}

/**
 * The triangle under a gable, as a face with its last corner doubled.
 * @param {!Object} b
 * @param {number} x
 * @param {number} d
 * @param {number} y
 * @param {number} rise
 * @param {number} tile
 */
export function gableEnd(b, x, d, y, rise, tile) {
  face(
    b,
    [
      [x, y, -d / 2],
      [x, y, d / 2],
      [x, y + rise, 0],
      [x, y + rise, 0],
    ],
    [
      [0, 0],
      [d, 0],
      [d / 2, rise],
      [d / 2, rise],
    ],
    tile,
  );
}

/**
 * A wicker basket full of apples.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number=} s
 */
export function basket(b, m, s = 1) {
  lathe(
    b,
    m,
    [
      [0.16 * s, 0],
      [0.24 * s, 0.08 * s],
      [0.27 * s, 0.22 * s],
      [0.25 * s, 0.24 * s],
    ],
    7,
    T.STRAW,
    tint('#d8a860'),
    T.APPLES,
  );
}

/**
 * A crate with apples heaped in it.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} s
 */
export function appleCrate(b, m, s) {
  const c = bag();
  box(c, new THREE.Matrix4(), s, s * 0.7, s, T.CRATE);
  blob(c, at(0, s * 0.66, 0, 0, [s * 0.46, s * 0.12, s * 0.46]), 0, 0.02, 7, T.APPLES);
  put(b, c, m);
}

/**
 * A hay fork leaning, its foot at the origin of the matrix.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
export function hayfork(b, m) {
  const f = bag();
  log(f, [0, 0, 0], [0, 1.5, 0], 0.03, 0.03, T.BOARD, WHITE, 5, null);
  for (const x of [-0.1, 0, 0.1]) {
    sweep(
      f,
      [
        [x * 0.4, 1.45, 0],
        [x, 1.6, 0.02],
        [x, 1.9, 0.06],
      ],
      [0.016, 0.014, 0.004],
      3,
      T.IRON,
    );
  }
  beam(f, [-0.11, 1.55, 0.02], [0.11, 1.55, 0.02], 0.04, 0.04, T.IRON);
  put(b, f, m);
}
