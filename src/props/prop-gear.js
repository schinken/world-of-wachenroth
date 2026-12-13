import * as THREE from 'three';
import {rng} from '../world.js';
import {lashing, shieldAt} from './prop-camp.js';
import {flame} from './prop-effects.js';
import {TAU, WHITE, at, beam, blob, box, face, lantern, lathe, log, rope, sweep, tint} from './prop-kit.js';
import {T} from './prop-textures.js';

/**
 * A brazier: three iron legs, a spiked bowl of glowing coals.
 * @param {!Object} b
 * @param {?Object} f Flames, or null to leave them out.
 */
export function brazierParts(b, f) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    sweep(
      b,
      [
        [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5],
        [Math.cos(a) * 0.36, 0.55, Math.sin(a) * 0.36],
        [Math.cos(a) * 0.22, 1.0, Math.sin(a) * 0.22],
      ],
      [0.05, 0.045, 0.04],
      5,
      T.IRON,
    );
  }
  const m = new THREE.Matrix4();
  lathe(
    b,
    m,
    [
      [0.12, 0.9],
      [0.3, 0.96],
      [0.48, 1.12],
      [0.55, 1.3],
      [0.5, 1.32],
    ],
    10,
    T.IRON,
  );
  blob(b, at(0, 1.24, 0, 0, [0.44, 0.12, 0.44]), 1, 0.04, 5, T.ASH, WHITE, 0.6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const p = [Math.cos(a) * 0.53, 1.28, Math.sin(a) * 0.53];
    sweep(b, [p, [p[0] * 1.15, 1.6, p[2] * 1.15]], [0.05, 0.001], 4, T.IRON);
  }
  if (f) {
    flame(f, 0, 1.25, 0, 0.8, 0.9);
  }
}

/**
 * A campfire: ash, a ring of stones, burning logs, log seats around it,
 * and a spit with a roast or a pot over it.
 * @param {!Object} b
 * @param {!Object} f Flames.
 * @param {number} seed
 * @param {boolean} seats
 */
export function campfire(b, f, seed, seats) {
  const r = rng(seed);
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [1.05, -0.05],
      [0.9, 0.04],
      [0.01, 0.06],
    ],
    12,
    T.ASH,
    WHITE,
    null,
    0.25,
  );
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + r() * 0.2;
    blob(b, at(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05, r() * 7, [0.24, 0.17, 0.2]), -1, 0.06, seed + k, T.STONE);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + r();
    log(
      b,
      [Math.cos(a) * 0.65, 0.02, Math.sin(a) * 0.65],
      [Math.cos(a) * 0.08, 0.75, Math.sin(a) * 0.08],
      0.09,
      0.07,
      T.BARK,
      tint('#b09080'),
      6,
    );
  }
  blob(b, at(0, 0.12, 0, 0, [0.4, 0.12, 0.4]), 1, 0.05, seed, T.ASH, WHITE, 1.2);
  flame(f, 0, 0.05, 0, 1.2, 1.2);
  flame(f, 0.25, 0.05, 0.15, 0.75, 0.8);
  // a spit on two forked sticks
  for (const s of [-1, 1]) {
    const x = s * 1.25;
    log(b, [x, -0.1, 0], [x, 1.2, 0], 0.05, 0.04, T.BOARD, WHITE, 5);
    log(b, [x, 1.0, 0], [x + s * 0.15, 1.38, 0], 0.035, 0.03, T.BOARD, WHITE, 5);
    log(b, [x, 1.0, 0], [x - s * 0.15, 1.38, 0], 0.035, 0.03, T.BOARD, WHITE, 5);
  }
  log(b, [-1.45, 1.25, 0], [1.45, 1.25, 0], 0.03, 0.03, T.IRON, WHITE, 5);
  if (r() < 0.6) {
    blob(b, at(0, 1.22, 0, 0, [0.55, 0.32, 0.36]), 1, 0.06, seed, T.MEAT);
    blob(b, at(0.55, 1.2, 0.05, 0, [0.15, 0.1, 0.1]), 0, 0.02, seed + 1, T.MEAT);
  } else {
    rope(b, [0, 1.25, 0], [0, 0.95, 0], 0, 0.02);
    lathe(
      b,
      at(0, 0.5, 0),
      [
        [0.2, 0],
        [0.34, 0.12],
        [0.36, 0.3],
        [0.3, 0.45],
        [0.32, 0.48],
      ],
      10,
      T.IRON,
      WHITE,
      T.MEAT,
    );
  }
  if (!seats) {
    return;
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + r() * 0.5 + 0.5;
    const cx = Math.cos(a) * 2.8;
    const cz = Math.sin(a) * 2.8;
    const tx = -Math.sin(a) * 1.0;
    const tz = Math.cos(a) * 1.0;
    log(b, [cx - tx, 0.22, cz - tz], [cx + tx, 0.25, cz + tz], 0.27, 0.25, T.BARK, WHITE, 8);
  }
}

/**
 * A rack of axes and spears with a shield hung at its end.
 * @param {!Object} b
 * @param {number} seed
 */
export function weaponRack(b, seed) {
  const r = rng(seed);
  for (const x of [-1.1, 1.1]) {
    beam(b, [x, -0.1, -0.45], [x, 1.5, 0], 0.12, 0.12, T.BOARD);
    beam(b, [x, -0.1, 0.45], [x, 1.5, 0], 0.12, 0.12, T.BOARD);
    lashing(b, [x, 1.45, 0], 0.08);
  }
  log(b, [-1.3, 1.42, 0], [1.3, 1.42, 0], 0.07, 0.07, T.BARK, WHITE, 6);
  log(b, [-1.2, 0.35, 0.28], [1.2, 0.35, 0.28], 0.06, 0.06, T.BARK, WHITE, 6);
  for (let k = 0; k < 5; k++) {
    const x = -0.85 + k * 0.42;
    const lean = 0.25 + r() * 0.1;
    const foot = [x, 0.02, 0.5];
    const topP = [x + (r() - 0.5) * 0.1, 1.75, 0.5 - lean * 1.6];
    log(b, foot, topP, 0.035, 0.03, T.LEATHER, WHITE, 5, null);
    if (k % 2) {
      // a spear point
      sweep(b, [topP, [topP[0], topP[1] + 0.4, topP[2] - lean * 0.4]], [0.06, 0.002], 4, T.IRON);
      lashing(b, topP, 0.035, 0.1);
    } else {
      // an axe head: a crescent blade to one side of the haft
      axeHead(b, [topP[0], topP[1] - 0.22, topP[2] + 0.08], 0.42);
    }
  }
  shieldAt(b, at(1.25, 0.9, 0.1, Math.PI / 2), 0.45);
}

/**
 * A crescent axe blade in the x-y plane, its back at a point, its edge
 * towards +x.
 * @param {!Object} b
 * @param {!Array<number>} p
 * @param {number} s Size.
 */
function axeHead(b, p, s) {
  const n = 6;
  const edge = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n - 0.5) * 2.2;
    edge.push([p[0] + Math.cos(a) * s * 0.9, p[1] + Math.sin(a) * s * 0.75, p[2]]);
  }
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    const back = t => [p[0] + s * 0.12, p[1] + (t - 0.5) * s * 0.35, p[2]];
    face(
      b,
      [back(t0), edge[k], edge[k + 1], back(t1)],
      [
        [0.1, t0],
        [0.9, t0],
        [0.9, t1],
        [0.1, t1],
      ],
      T.IRON,
    );
  }
  box(b, at(p[0] + 0.04, p[1] - s * 0.22, p[2]), 0.12, s * 0.44, 0.1, T.IRON);
}

/**
 * A straw training dummy on a post.
 * @param {!Object} b
 * @param {number} seed
 */
export function dummy(b, seed) {
  const r = rng(seed);
  beam(b, [-0.6, 0.06, 0], [0.6, 0.06, 0], 0.14, 0.14, T.BOARD);
  beam(b, [0, 0.06, -0.6], [0, 0.06, 0.6], 0.14, 0.14, T.BOARD);
  log(b, [0, 0, 0], [0, 2.1, 0], 0.07, 0.06, T.BOARD);
  lathe(
    b,
    at(0, 0.75, 0),
    [
      [0.05, 0],
      [0.3, 0.08],
      [0.36, 0.4],
      [0.34, 0.75],
      [0.2, 0.9],
      [0.08, 0.95],
    ],
    9,
    T.BURLAP,
  );
  log(b, [-0.75, 1.5, 0], [0.75, 1.5, 0.05], 0.05, 0.05, T.BOARD);
  for (const s of [-1, 1]) {
    blob(b, at(s * 0.78, 1.5, 0, r(), [0.16, 0.13, 0.13]), 0, 0.05, seed + s, T.STRAW);
  }
  blob(b, at(0, 1.95, 0, 0, [0.24, 0.26, 0.24]), 1, 0.03, seed, T.BURLAP);
  blob(b, at(0, 2.18, 0, 0, [0.16, 0.08, 0.16]), 0, 0.05, seed + 2, T.STRAW);
  for (const y of [0.95, 1.4]) {
    lashing(b, [0, y, 0], 0.32, 0.08);
  }
  // a painted target on its chest
  shieldAt(b, at(0, 1.2, 0.35, 0, 1, -0.1), 0.18);
}

/**
 * A torch on a tall pole: an iron basket with a fire in it.
 * @param {!Object} b
 * @param {!Object} f
 * @param {number} seed
 */
export function torch(b, f, seed) {
  const r = rng(seed);
  const h = 2.8 + r() * 0.4;
  const lean = (r() - 0.5) * 0.12;
  log(b, [0, -0.3, 0], [lean, h, 0], 0.09, 0.07);
  lashing(b, [lean * 0.4, h * 0.4, 0], 0.08);
  lathe(
    b,
    at(lean, h - 0.05, 0),
    [
      [0.07, 0],
      [0.18, 0.1],
      [0.24, 0.32],
      [0.22, 0.34],
    ],
    6,
    T.IRON,
  );
  blob(b, at(lean, h + 0.22, 0, 0, [0.17, 0.1, 0.17]), 0, 0.03, seed, T.ASH, WHITE, 1);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    sweep(
      b,
      [
        [lean + Math.cos(a) * 0.22, h + 0.3, Math.sin(a) * 0.22],
        [lean + Math.cos(a) * 0.3, h + 0.6, Math.sin(a) * 0.3],
      ],
      [0.03, 0.002],
      4,
      T.IRON,
    );
  }
  flame(f, lean, h + 0.2, 0, 0.55, 0.9);
}

/**
 * A troll torch: a thin pole with a carved mask, feathers and a fire on top.
 * @param {!Object} b
 * @param {!Object} f
 * @param {number} seed
 */
export function tiki(b, f, seed) {
  const r = rng(seed);
  const h = 2.6 + r() * 0.3;
  log(b, [0, -0.3, 0], [0, h, 0], 0.06, 0.06, T.BOARD, tint('#d8c090'), 6);
  for (let y = 0.4; y < h; y += 0.55) {
    lashing(b, [0, y, 0], 0.06, 0.06);
  }
  // the mask: a carved board with a long chin, facing +z
  box(b, at(0, h - 1.2, 0.07), 0.5, 0.75, 0.08, T.TOTEM_B);
  box(b, at(0, h - 1.38, 0.07), 0.3, 0.2, 0.1, T.RED_WOOD);
  for (const s of [-1, 1]) {
    sweep(
      b,
      [
        [s * 0.25, h - 0.55, 0.06],
        [s * 0.45, h - 0.2, 0.0],
        [s * 0.5, h + 0.05, -0.05],
      ],
      [0.06, 0.04, 0.002],
      4,
      T.CLOTH,
      tint(s > 0 ? '#2a8a8a' : '#ffffff'),
    );
  }
  lathe(
    b,
    at(0, h, 0),
    [
      [0.05, 0],
      [0.15, 0.08],
      [0.17, 0.2],
    ],
    6,
    T.STRAW,
    WHITE,
    T.ASH,
    0,
  );
  flame(f, 0, h + 0.15, 0, 0.45, 0.8);
}

/**
 * A crooked post with an arm and a hanging lantern that glows.
 * @param {!Object} b
 * @param {number} seed
 */
export function lanternPost(b, seed, spooky = false) {
  const r = rng(seed);
  const h = 3.2;
  if (spooky) {
    // a dark iron lamp post with a cold purple light
    lathe(
      b,
      new THREE.Matrix4(),
      [
        [0.18, -0.2],
        [0.16, 0.3],
        [0.07, 0.45],
        [0.06, h - 0.9],
        [0.09, h - 0.8],
      ],
      6,
      T.IRON,
    );
    lantern(b, at(0, h - 0.8, 0, 0.4), '#c070ff');
    sweep(
      b,
      [
        [0, h - 0.18, 0],
        [0, h + 0.25, 0],
      ],
      [0.04, 0.002],
      4,
      T.IRON,
    );
    return;
  }
  log(b, [0, -0.3, 0], [0.08, h, 0], 0.1, 0.08);
  beam(b, [0.0, h - 0.2, 0], [1.0, h - 0.15, 0], 0.09, 0.09, T.BOARD);
  beam(b, [0.05, h - 0.95, 0], [0.6, h - 0.2, 0], 0.07, 0.07, T.BOARD);
  lashing(b, [0.06, h - 0.2, 0], 0.09);
  const lx = 0.85;
  rope(b, [lx, h - 0.15, 0], [lx, h - 0.55, 0], 0, 0.02);
  lantern(b, at(lx, h - 1.05, 0, r()), '#ffd080');
}
