import * as THREE from 'three';
import {rng} from '../world.js';
import {TAU, WHITE, at, bag, blob, box, face, isLow, lantern, lathe, log, put, rope, sweep, tint} from './prop-kit.js';
import {REP, T} from './prop-textures.js';

/**
 * A horned skull of some great beast.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
export function skull(b, m) {
  const s = bag();
  blob(s, at(0, 0, 0, 0, [0.42, 0.42, 0.5]), 1, 0.05, 3, T.BONE);
  // the face, with its sockets
  face(
    s,
    [
      [-0.36, 0.32, 0.44],
      [0.36, 0.32, 0.44],
      [0.3, -0.3, 0.52],
      [-0.3, -0.3, 0.52],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    T.SKULL,
  );
  blob(s, at(0, -0.15, 0.55, 0, [0.26, 0.22, 0.4]), 1, 0.03, 4, T.BONE);
  for (const side of [-1, 1]) {
    const path = [];
    const radii = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      path.push([side * (0.3 + t * 0.7), 0.15 + Math.sin(t * 2.4) * 0.45, 0.05 - t * 0.3 + t * t * 0.6]);
      radii.push(0.13 * (1 - t) + 0.005);
    }
    sweep(s, path, radii, 5, T.BONE);
  }
  put(b, s, m);
}

/**
 * The giant bleached bones of a beast lying in the grass: a ribcage arching
 * out of the ground along a spine, and its skull.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} size
 */
export function skeleton(b, seed, size) {
  const r = rng(seed);
  const len = 7 * size;
  const ribs = 6;
  const spine = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    spine.push([0, 0.15 * size + Math.sin(t * Math.PI) * 0.6 * size, -len / 2 + t * len]);
  }
  sweep(
    b,
    spine,
    spine.map((_, k) => (0.22 - Math.abs(k - 3) * 0.025) * size),
    6,
    T.BONE,
  );
  for (let k = 0; k <= 6; k++) {
    blob(b, at(spine[k][0], spine[k][1] + 0.12 * size, spine[k][2], 0, [0.3 * size, 0.25 * size, 0.18 * size]), 0, 0.03, seed + k, T.BONE);
  }
  for (let k = 0; k < ribs; k++) {
    const t = (k + 1) / (ribs + 1);
    const z = -len / 2 + len * (0.12 + t * 0.7);
    const h = (2.6 + Math.sin(t * Math.PI) * 1.4) * size;
    for (const side of [-1, 1]) {
      if (r() < 0.12) {
        continue;
      }
      const path = [];
      const radii = [];
      const spread = (1.7 + Math.sin(t * Math.PI) * 0.7) * size;
      // a rib rises out of the ground and bends in over the spine
      for (let j = 0; j <= 5; j++) {
        const u = j / 5;
        const th = u * 1.35;
        path.push([side * spread * Math.cos(th), -0.5 * size + h * Math.sin(th), z + u * u * 0.6 * size]);
        radii.push((0.24 - u * 0.17) * size);
      }
      sweep(b, path, radii, 5, T.BONE);
    }
  }
  skull(b, at((r() - 0.5) * 2, 0.45 * size, len / 2 + 1.4 * size, (r() - 0.5) * 1.2, 2.2 * size, 0.35, (r() - 0.5) * 0.5));
}

/**
 * A sharpened stake from a to b: a log with a pale cut point.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} r
 */
export function stake(b, a, e, r, bone = false) {
  const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
  const len = Math.hypot(...d);
  const t = 1 - (r * 3) / len;
  const mid = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
  const tip = 1 - (r * 1.1) / len;
  const cap = [a[0] + d[0] * tip, a[1] + d[1] * tip, a[2] + d[2] * tip];
  log(b, a, mid, r, r * 0.95, T.PALE, WHITE, 6, null);
  if (bone) {
    // a pale point carved like a tusk
    sweep(b, [mid, [e[0] + d[0] * 0.08, e[1] + d[1] * 0.08 + r, e[2] + d[2] * 0.08]], [r * 0.95, 0.004], 6, T.TUSK);
    return;
  }
  if (r < 0.1) {
    // too thin to show an iron tip: the cut runs to the point
    sweep(b, [mid, e], [r * 0.95, 0.004], 6, T.PALE, tint('#fff0d8', 1.15));
    return;
  }
  sweep(b, [mid, cap], [r * 0.95, r * 0.38], 6, T.PALE, tint('#fff0d8', 1.15));
  sweep(b, [cap, e], [r * 0.4, 0.004], 5, T.IRON);
}

/**
 * A ring of rope lashed around a post.
 * @param {!Object} b
 * @param {!Array<number>} p Centre.
 * @param {number} r Radius of the post.
 * @param {number=} h
 */
export function lashing(b, p, r, h = 0.16) {
  if (isLow()) {
    return;
  }
  lathe(
    b,
    at(...p),
    [
      [r + 0.03, -h / 2],
      [r + 0.03, h / 2],
    ],
    7,
    T.ROPE,
  );
}

/**
 * A watchtower on four log stilts: cross bracing, a plank platform with a
 * rim of sharpened stakes, a hide roof with its poles sticking out, spikes
 * and a ladder.
 * @param {!Object} b
 * @param {number} seed
 */
export function watchtower(b, seed) {
  const r = rng(seed);
  const P = 5.6;
  const top = P + 2.5;
  const legs = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const foot = 1.9;
  const head = 1.45;
  const legAt = (i, y) => {
    const t = y / top;
    const f = foot + (head - foot) * t;
    return [legs[i][0] * f, y, legs[i][1] * f];
  };
  for (let i = 0; i < 4; i++) {
    log(b, legAt(i, -0.3), legAt(i, top + 0.2), 0.22, 0.17);
    lashing(b, legAt(i, P - 0.2), 0.19);
    lashing(b, legAt(i, 1.2), 0.2);
    const j = (i + 1) % 4;
    // braces: an X between each pair of legs, and a rail at the knees
    log(b, legAt(i, 0.9), legAt(j, P - 0.5), 0.09, 0.09, T.BARK, WHITE, 5);
    log(b, legAt(j, 0.9), legAt(i, P - 0.5), 0.09, 0.09, T.BARK, WHITE, 5);
    log(b, legAt(i, 1.2), legAt(j, 1.2), 0.1, 0.1, T.BARK, WHITE, 5);
  }
  // platform with beams under it
  const half = head + (foot - head) * (1 - P / top) + 0.5;
  for (const z of [-half + 0.3, half - 0.3]) {
    log(b, [-half - 0.3, P - 0.25, z], [half + 0.3, P - 0.25, z], 0.13, 0.13, T.BARK, WHITE, 6);
  }
  for (let x = -half; x < half; x += 0.36) {
    box(
      b,
      at(x + 0.18, P - 0.12, 0, (r() - 0.5) * 0.03),
      0.33,
      0.12,
      half * 2 + (r() - 0.5) * 0.2,
      T.BOARD,
      tint('#ffffff', 0.85 + r() * 0.3),
    );
  }
  const hutTop = seed % 2 === 0;
  for (let side = 0; side < 4; side++) {
    const c0 = [
      [-half, half],
      [half, half],
      [half, -half],
      [-half, -half],
    ][side];
    const c1 = [
      [half, half],
      [half, -half],
      [-half, -half],
      [-half, half],
    ][side];
    if (hutTop) {
      // hide panels between the legs, a gap at the front for the ladder
      const parts =
        side === 0
          ? [
              [0, 0.38],
              [0.62, 1],
            ]
          : [[0, 1]];
      for (const [t0, t1] of parts) {
        const p = t => [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t];
        const [a0, a1] = [p(t0), p(t1)];
        const w = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / REP[T.HIDE_PAINT];
        face(
          b,
          [
            [a0[0], P - 0.05, a0[1]],
            [a1[0], P - 0.05, a1[1]],
            [a1[0], P + 1.15, a1[1]],
            [a0[0], P + 1.15, a0[1]],
          ],
          [
            [0, 0.75],
            [w, 0.75],
            [w, 0.3],
            [0, 0.3],
          ],
          T.HIDE_PAINT,
        );
      }
      log(b, [c0[0], P + 1.15, c0[1]], [c1[0], P + 1.15, c1[1]], 0.08, 0.08, T.PALE, WHITE, 5);
      continue;
    }
    for (let k = 0; k < 9; k++) {
      const t = -half + 0.15 + (k / 8) * (2 * half - 0.3);
      if (side === 0 && Math.abs(t) < 0.5) {
        continue;
      }
      const ca = [
        [t, half],
        [half, -t],
        [-t, -half],
        [-half, t],
      ][side];
      const h = 1.05 + r() * 0.35;
      stake(b, [ca[0], P - 0.1, ca[1]], [ca[0] * 1.06, P + h, ca[1] * 1.06], 0.08);
    }
    log(b, [c0[0], P + 0.65, c0[1]], [c1[0], P + 0.65, c1[1]], 0.07, 0.07, T.ROPE, WHITE, 5, null);
  }
  // a roof on the leg tops, bulging, with wide eaves and rafters sticking out
  const eave = legs.map((_, i) => legAt(i, top));
  const apex = [0, top + 2.1, 0];
  const over = hutTop ? 1.6 : 1.35;
  const roof = hutTop ? T.RED_HIDE : T.HIDE;
  for (let i = 0; i < 4; i++) {
    const p0 = eave[i].map((v, k) => (k === 1 ? v - 0.35 : v * over));
    const p1 = eave[(i + 1) % 4].map((v, k) => (k === 1 ? v - 0.35 : v * over));
    const mid = [(p0[0] + p1[0]) * 0.52, top + 0.75, (p0[2] + p1[2]) * 0.52];
    face(
      b,
      [p0, p1, mid, mid],
      [
        [0, 0],
        [1.6, 0],
        [0.8, -0.7],
        [0.8, -0.7],
      ],
      hutTop ? T.RED_HIDE : T.HIDE_PAINT,
    );
    face(
      b,
      [p0, mid, apex, apex],
      [
        [0, 0],
        [0.8, -0.7],
        [0.4, -1.4],
        [0.4, -1.4],
      ],
      roof,
    );
    face(
      b,
      [mid, p1, apex, apex],
      [
        [0.8, -0.7],
        [1.6, 0],
        [0.4, -1.4],
        [0.4, -1.4],
      ],
      roof,
    );
    // a rafter along the hip, out past the eave, with a horn on its end
    const out = [p0[0] * 1.12, p0[1] - 0.1, p0[2] * 1.12];
    log(b, [apex[0], apex[1] - 0.15, apex[2]], out, 0.09, 0.08, T.PALE, WHITE, 5);
    sweep(
      b,
      [out, [out[0] * 1.08, out[1] + 0.3, out[2] * 1.08], [out[0] * 1.1, out[1] + 0.65, out[2] * 1.1]],
      [0.08, 0.05, 0.003],
      5,
      T.TUSK,
    );
    if (hutTop) {
      const lx = p0[0] * 0.92;
      const lz2 = p0[2] * 0.92;
      rope(b, [lx, p0[1] + 0.05, lz2], [lx, p0[1] - 0.45, lz2], 0, 0.015);
      lantern(b, at(lx, p0[1] - 0.95, lz2));
    }
  }
  sweep(b, [apex, [0, apex[1] + 1.1, 0]], [0.12, 0.002], 6, T.IRON);
  // a ladder up the front
  const lz = half + 1.8;
  for (const x of [-0.32, 0.32]) {
    log(b, [x, -0.1, lz], [x, P + 1, half - 0.1], 0.06, 0.06, T.BOARD, WHITE, 5);
  }
  for (let y = 0.4; y < P; y += 0.42) {
    const z = lz + ((half - 0.1 - lz) * (y + 0.1)) / (P + 1.1);
    log(b, [-0.34, y, z], [0.34, y, z], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  }
  // shields and banners on the rim
  shieldAt(b, at(-half - 0.1, P + 0.55, 0.4, -Math.PI / 2), 0.42);
  shieldAt(b, at(half + 0.1, P + 0.55, -0.3, Math.PI / 2), 0.42);
  cloth(b, [-1.0, P + 0.9, half + 0.12], 0.8, 1.8, 0);
  cloth(b, [1.0, P + 0.9, half + 0.12], 0.8, 1.8, 1);
}

/**
 * A round wooden shield, facing +z.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} r
 */
export function shieldAt(b, m, r) {
  const s = bag();
  lathe(
    s,
    at(0, 0, 0, 0, 1, Math.PI / 2),
    [
      [r, 0],
      [r, 0.05],
      [r * 0.9, 0.07],
    ],
    12,
    T.IRON,
    WHITE,
    T.SHIELD,
  );
  put(b, s, m);
}

/**
 * A banner cloth hanging down from a point, swallow-tailed, a little
 * wavy, facing +z.
 * @param {!Object} b
 * @param {!Array<number>} p Top middle.
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 */
export function cloth(b, p, w, h, seed) {
  const nx = 2;
  const ny = isLow() ? 1 : 3;
  const pt = (i, j) => {
    const u = i / nx;
    const v = j / ny;
    // the bottom row is cut into a V
    const cut = j === ny ? Math.abs(u - 0.5) * 2 * 0.25 * h - 0.25 * h * 0.5 : 0;
    return [p[0] + (u - 0.5) * w, p[1] - v * h - cut, p[2] + Math.sin(u * 3 + v * 2 + seed) * 0.06 * v];
  };
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      face(
        b,
        [pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)],
        [
          [i / nx, (j + 1) / ny],
          [(i + 1) / nx, (j + 1) / ny],
          [(i + 1) / nx, j / ny],
          [i / nx, j / ny],
        ],
        T.BANNER,
      );
    }
  }
}

/**
 * A row of crossed, sharpened stakes on a log: a spiked barricade, along
 * the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
export function barricade(b, len, seed) {
  const r = rng(seed);
  log(b, [-len / 2 - 0.3, 0.75, 0], [len / 2 + 0.3, 0.8, 0], 0.18, 0.17);
  const n = Math.max(2, Math.round(len / 0.9));
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len + (r() - 0.5) * 0.15;
    const lean = 0.85 + r() * 0.2;
    const l = 1.9 + r() * 0.4;
    stake(b, [x, -0.1, -0.9 * lean], [x + (r() - 0.5) * 0.2, l, 0.85 * lean], 0.09);
    stake(b, [x, -0.1, 0.9 * lean], [x + (r() - 0.5) * 0.2, l * 0.95, -0.85 * lean], 0.09);
    lashing(b, [x, 0.78, 0], 0.2, 0.2);
  }
}

/**
 * A tall tent of painted hide over long poles that cross at the top.
 * @param {!Object} b
 * @param {number} seed
 */
export function tepee(b, seed) {
  const r = rng(seed);
  const R = 2.5;
  const Hh = 5;
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [R, 0],
      [R * 0.72, Hh * 0.3],
      [R * 0.36, Hh * 0.65],
      [0.25, Hh * 0.95],
    ],
    9,
    T.HIDE_PAINT,
  );
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.3;
    const p0 = [Math.cos(a) * R * 1.02, -0.2, Math.sin(a) * R * 1.02];
    const p1 = [-Math.cos(a) * 0.5, Hh + 1.3 + r() * 0.5, -Math.sin(a) * 0.5];
    log(b, p0, p1, 0.07, 0.05, T.BARK, WHITE, 5);
  }
  lashing(b, [0, Hh * 0.95, 0], 0.27, 0.2);
  // the door: a dark opening and its flap pinned back
  const dz = R * 0.98;
  face(
    b,
    [
      [-0.6, 0.01, dz + 0.02],
      [0.6, 0.01, dz + 0.02],
      [0.05, 1.9, dz * 0.62 + 0.02],
      [-0.05, 1.9, dz * 0.62 + 0.02],
    ],
    [
      [0, 0],
      [0.4, 0],
      [0.4, 0.5],
      [0, 0.5],
    ],
    T.LEATHER,
    tint('#3a2418', 0.5),
  );
  face(
    b,
    [
      [0.6, 0.01, dz + 0.02],
      [1.3, 0.05, dz * 0.92],
      [0.1, 1.9, dz * 0.64 + 0.03],
      [0.1, 1.9, dz * 0.64 + 0.03],
    ],
    [
      [0, 0],
      [0.6, 0],
      [0.3, -0.8],
      [0.3, -0.8],
    ],
    T.HIDE_DARK,
  );
  // pegs round the foot
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    stake(b, [Math.cos(a) * (R + 0.3), -0.1, Math.sin(a) * (R + 0.3)], [Math.cos(a) * (R + 0.25), 0.35, Math.sin(a) * (R + 0.25)], 0.04);
  }
}

/**
 * A round orc hut: a wall of red planks under a dome of hide, ribs bent
 * over it that stick out at the top like horns, a door between two tusks.
 * @param {!Object} b
 */
export function hut(b) {
  const R = 3;
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [R, -0.2],
      [R * 1.02, 1.0],
      [R, 1.7],
    ],
    12,
    T.RED_WOOD,
  );
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [R + 0.25, 1.55],
      [R * 0.95, 2.4],
      [R * 0.75, 3.2],
      [R * 0.4, 3.9],
      [0.3, 4.15],
    ],
    12,
    T.HIDE,
    WHITE,
    T.HIDE_DARK,
  );
  // ribs bent up over the dome, their ends crossing above it like horns
  const dome = [
    [R + 0.3, 1.5],
    [R * 0.98, 2.4],
    [R * 0.78, 3.2],
    [R * 0.42, 3.95],
    [0, 4.3],
  ];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.25;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const path = dome.map(([rr, y]) => [c * (rr + 0.1), y + 0.08, s * (rr + 0.1)]);
    path.push([-c * 0.35, 4.9, -s * 0.35], [-c * 0.8, 5.5, -s * 0.8]);
    sweep(
      b,
      path,
      path.map((_, j) => (j < 5 ? 0.11 : j === 5 ? 0.08 : 0.01)),
      5,
      k % 2 ? T.TUSK : T.PALE,
    );
  }
  sweep(
    b,
    [
      [0, 4.1, 0],
      [0, 5.4, 0],
    ],
    [0.14, 0.002],
    6,
    T.IRON,
  );
  // a log band around the foot of the roof
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [R + 0.12, 1.5],
      [R + 0.22, 1.62],
      [R + 0.12, 1.74],
    ],
    12,
    T.BARK,
  );
  // door
  box(b, at(0, 0, R - 0.05), 1.3, 2.0, 0.3, T.LEATHER, tint('#ffffff', 0.4));
  box(b, at(0, 1.95, R + 0.05), 1.7, 0.22, 0.3, T.BARK);
  for (const s of [-1, 1]) {
    box(b, at(s * 0.75, 0, R + 0.05), 0.2, 2.0, 0.28, T.BOARD);
    const path = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      path.push([s * (1.0 + t * 0.4 - t * t * 0.7), -0.2 + t * 2.6, R + 0.35 + t * 0.6 - t * t * 0.5]);
    }
    sweep(
      b,
      path,
      path.map((_, j) => 0.16 * (1 - j / 7)),
      7,
      T.BONE,
    );
  }
  // an awning of hide on two poles over the door
  for (const s of [-1, 1]) {
    log(b, [s * 1.0, -0.2, R + 1.6], [s * 1.0, 2.35, R + 1.6], 0.07, 0.06);
  }
  face(
    b,
    [
      [-1.2, 2.25, R + 1.7],
      [1.2, 2.25, R + 1.7],
      [1.2, 2.7, R - 0.1],
      [-1.2, 2.7, R - 0.1],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0.8],
      [0, 0.8],
    ],
    T.HIDE_DARK,
  );
  skull(b, at(0, 2.45, R + 0.2, 0, 0.35, -0.2));
}

/**
 * A carved totem pole: painted faces stacked up, spread wings, a beak on
 * top and stones round its foot.
 * @param {!Object} b
 * @param {number} seed
 */
export function totem(b, seed) {
  const r = rng(seed);
  const faces = [T.TOTEM, T.TOTEM_B, T.TOTEM];
  let y = -0.2;
  faces.forEach((t, k) => {
    const rad = 0.42 - k * 0.04;
    const h = 1.35 - k * 0.1;
    lathe(
      b,
      at(0, y, 0, (r() - 0.5) * 0.3),
      [
        [rad * 1.08, 0],
        [rad, 0.08],
        [rad, h - 0.08],
        [rad * 1.1, h],
      ],
      10,
      t,
      WHITE,
      T.RINGS,
    );
    y += h;
  });
  // wings: fans of long feathers, red and pale, spread out to the sides
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const len = 1.9 - k * 0.25;
      const ang = s * (Math.PI / 2 - 0.05 - k * 0.2);
      const m = at(s * 0.32, y - 0.35 - k * 0.07, -0.05 - k * 0.02, 0, 1, 0, -ang);
      const f = bag();
      face(
        f,
        [
          [-0.12, 0, 0],
          [0.12, 0, 0],
          [0.16, len * 0.8, 0],
          [0, len, 0],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0.2],
          [0.5, 0],
        ],
        k % 2 ? T.RED_WOOD : T.PALE,
      );
      put(b, f, m);
    }
  }
  // a beaked head with horns on top
  blob(b, at(0, y + 0.3, 0, 0, [0.42, 0.4, 0.45]), 1, 0.04, seed, T.RED_WOOD);
  sweep(
    b,
    [
      [0, y + 0.3, 0.3],
      [0, y + 0.2, 0.85],
    ],
    [0.17, 0.01],
    6,
    T.BRASS,
  );
  for (const s of [-1, 1]) {
    sweep(
      b,
      [
        [s * 0.3, y + 0.45, 0],
        [s * 0.8, y + 0.55, 0],
        [s * 1.1, y + 0.9, 0],
        [s * 1.15, y + 1.3, 0],
      ],
      [0.12, 0.09, 0.05, 0.004],
      6,
      T.TUSK,
    );
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    blob(b, at(Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75, r() * 7, [0.28, 0.2, 0.25]), -1, 0.06, seed + k, T.STONE);
  }
}

/**
 * A big war drum on a stand, laced with rope, two bone beaters leaning on it.
 * @param {!Object} b
 */
export function drum(b) {
  const y0 = 0.45;
  const R = 0.8;
  const prof = [
    [R * 0.9, y0],
    [R, y0 + 0.4],
    [R * 1.04, y0 + 0.65],
    [R, y0 + 0.9],
    [R * 0.92, y0 + 1.25],
  ];
  lathe(b, new THREE.Matrix4(), prof, 12, T.RED_WOOD);
  lathe(
    b,
    at(0, y0 + 1.25, 0),
    [
      [R * 0.98, -0.1],
      [R * 0.98, 0.02],
      [R * 0.93, 0.03],
    ],
    12,
    T.IRON,
    WHITE,
    T.DRUM,
  );
  lathe(
    b,
    at(0, y0, 0),
    [
      [R * 0.96, -0.06],
      [R * 0.96, 0.08],
    ],
    12,
    T.IRON,
  );
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * TAU;
    const a1 = ((k + 0.5) / 12) * TAU;
    const top = [Math.cos(a0) * R * 0.97, y0 + 1.15, Math.sin(a0) * R * 0.97];
    const bot = [Math.cos(a1) * R * 0.95, y0 + 0.1, Math.sin(a1) * R * 0.95];
    const mid = [Math.cos((a0 + a1) / 2) * R * 1.07, y0 + 0.65, Math.sin((a0 + a1) / 2) * R * 1.07];
    sweep(b, [top, mid, bot], [0.025, 0.025, 0.025], 3, T.ROPE);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    log(b, [Math.cos(a) * 0.9, -0.1, Math.sin(a) * 0.9], [Math.cos(a) * 0.6, y0 + 0.3, Math.sin(a) * 0.6], 0.08, 0.07);
  }
  for (const s of [-1, 1]) {
    sweep(
      b,
      [
        [s * 0.4, 0, R + 0.4],
        [s * 0.3, 1.1, R + 0.05],
      ],
      [0.04, 0.035],
      5,
      T.BONE,
    );
    blob(b, at(s * 0.3, 1.15, R + 0.05, 0, 0.11), 0, 0.02, 3 + s, T.LEATHER);
  }
}

/**
 * A stake with a skull on it and a couple of smaller ones below.
 * @param {!Object} b
 * @param {number} seed
 */
export function skullPole(b, seed) {
  const r = rng(seed);
  stake(b, [0, -0.3, 0], [(r() - 0.5) * 0.2, 2.6, 0], 0.08);
  skull(b, at(0, 2.0, 0.08, 0, 0.55, -0.1));
  lashing(b, [0, 1.5, 0], 0.08);
  for (let k = 0; k < 2; k++) {
    rope(b, [0.1, 1.5, 0.05], [0.25 - k * 0.5, 1.0, 0.15], 0.02, 0.015);
    blob(b, at(0.25 - k * 0.5, 0.92, 0.15, 0, [0.12, 0.13, 0.14]), 1, 0.01, seed + k, T.BONE);
  }
}

/**
 * The banner itself: red cloth with claw marks, horns at the ends of the
 * bar, a spike on top.
 * @param {!Object} b
 */
export function bannerParts(b) {
  log(b, [0, -0.3, 0], [0, 6.2, 0], 0.11, 0.08);
  sweep(
    b,
    [
      [0, 6.2, 0],
      [0, 6.9, 0],
    ],
    [0.09, 0.002],
    5,
    T.IRON,
  );
  log(b, [-1.0, 5.6, 0.05], [1.0, 5.6, 0.05], 0.07, 0.07, T.BARK, WHITE, 6);
  lashing(b, [0, 5.6, 0], 0.11, 0.25);
  lashing(b, [0, 1.2, 0], 0.11);
  for (const s of [-1, 1]) {
    sweep(
      b,
      [
        [s * 0.95, 5.6, 0.05],
        [s * 1.2, 5.85, 0.05],
        [s * 1.25, 6.25, 0],
      ],
      [0.08, 0.05, 0.003],
      5,
      T.BONE,
    );
  }
  cloth(b, [0, 5.55, 0.12], 1.5, 3, 0);
  for (const s of [-1, 1]) {
    rope(b, [s * 0.72, 5.6, 0.1], [s * 0.72, 4.9, 0.14], 0, 0.02);
    blob(b, at(s * 0.72, 4.8, 0.14, 0, [0.06, 0.12, 0.06]), 0, 0.01, 3, T.FUR);
  }
}

// -------------------------------------------------------- horde walls

/**
 * A row of thick stakes with cut points and iron tips, bound with rope,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
export function spikeRow(b, len, seed) {
  const r = rng(seed);
  const n = Math.max(2, Math.round(len / 0.36));
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len;
    const h = (k % 4 === 0 ? 2.7 : 2.1) + r() * 0.35;
    const lean = 0.1 + r() * 0.12;
    stake(b, [x, -0.3, 0], [x + (r() - 0.5) * 0.1, h, lean], 0.19 + r() * 0.03, k % 4 === 0);
  }
  for (const y of [0.6, 1.5]) {
    log(b, [-len / 2 - 0.1, y, 0.24], [len / 2 + 0.1, y + 0.03, 0.24], 0.045, 0.045, T.ROPE, WHITE, 4, null);
  }
  // bone spikes jutting out at the foot
  for (let x = -len / 2 + 0.6; x < len / 2; x += 1.4 + r()) {
    sweep(
      b,
      [
        [x, 0.6, 0.15],
        [x + (r() - 0.5) * 0.3, 1.1, 1.0 + r() * 0.3],
      ],
      [0.09, 0.004],
      5,
      T.TUSK,
    );
  }
}

/**
 * Posts painted with an X and bands, sheets of hide hung between them,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
export function hideWall(b, len, seed) {
  const r = rng(seed);
  const n = Math.max(1, Math.round(len / 3.2));
  const hides = [T.HIDE, T.HIDE_DARK, T.HIDE];
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len;
    lathe(
      b,
      at(x, -0.2, 0, Math.PI / 2 + (r() - 0.5) * 0.3),
      [
        [0.3, 0],
        [0.27, 0.3],
        [0.27, 2.55],
        [0.29, 2.7],
        [0.16, 2.95],
        [0.04, 3.1],
      ],
      8,
      T.POST,
      WHITE,
      null,
    );
    if (k === n) {
      continue;
    }
    // a sheet sagging between this post and the next, its foot in the dirt
    const x1 = -len / 2 + ((k + 1) / n) * len;
    const cols = 6;
    const pt = (i, j) => {
      const u = i / cols;
      const xx = x + 0.25 + (x1 - x - 0.5) * u;
      const top = 2.2 - Math.sin(u * Math.PI) * 0.3;
      const y = top - (j * (top + 0.05)) / 2;
      return [xx, y, 0.06 + Math.sin(u * Math.PI) * 0.08 * j + Math.sin(u * 7 + j) * 0.03];
    };
    const tile = hides[k % 3];
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < 2; j++) {
        const w = (x1 - x) / REP[tile];
        face(
          b,
          [pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)],
          [
            [(i / cols) * w, (j + 1) / 2],
            [((i + 1) / cols) * w, (j + 1) / 2],
            [((i + 1) / cols) * w, j / 2],
            [(i / cols) * w, j / 2],
          ],
          tile,
        );
      }
    }
    rope(b, [x + 0.2, 2.3, 0.05], [x1 - 0.2, 2.3, 0.05], 0.35, 0.03);
  }
}

/**
 * A pair of great ivory tusks planted in the ground, curving towards each
 * other over the local x axis.
 * @param {!Object} b
 * @param {number} gap Distance between their feet.
 */
export function tusks(b, gap) {
  const inward = gap * 0.34;
  const h = 3.2 + gap * 0.32;
  const r0 = 0.28 + gap * 0.02;
  for (const s of [-1, 1]) {
    const path = [];
    const radii = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      path.push([s * (gap / 2 + 0.45 * Math.sin(t * Math.PI * 0.8) - inward * t * t), -0.5 + h * t - 0.15 * h * t * t, 0.5 * t * t]);
      radii.push(r0 * (1 - t) ** 0.7 + 0.01);
    }
    sweep(b, path, radii, 8, T.TUSK);
    lashing(b, path[2], radii[2], 0.3);
  }
}

/**
 * Two poles with a rope between them and banners hanging off the rope,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 */
export function bannerLine(b, len) {
  for (const s of [-1, 1]) {
    stake(b, [(s * len) / 2, -0.3, 0], [(s * len) / 2, 5.4, 0], 0.13);
    lashing(b, [(s * len) / 2, 4.6, 0], 0.13);
  }
  rope(b, [-len / 2, 4.6, 0], [len / 2, 4.6, 0], 0.9, 0.035);
  const n = Math.max(1, Math.round(len / 4));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const x = -len / 2 + t * len;
    const y = 4.6 - 0.9 * 4 * t * (1 - t);
    cloth(b, [x, y + 0.02, 0.04], 1.1, 1.7, k);
  }
}

/**
 * A sunshade of red hide on a pole: a round canopy on ribs whose ends
 * stick out as spikes.
 * @param {!Object} b
 * @param {number} seed
 */
export function pavilion(b, seed) {
  const r = rng(seed);
  const R = 2.4 + r() * 0.5;
  const h = 2.9;
  log(b, [0, -0.3, 0], [0, h + 0.7, 0], 0.11, 0.09, T.PALE);
  lathe(
    b,
    at(0, h, 0),
    [
      [R, -0.35],
      [R * 0.85, -0.1],
      [R * 0.5, 0.35],
      [0.15, 0.6],
      [0.05, 0.7],
    ],
    10,
    T.RED_HIDE,
  );
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    // a rib along the canopy, out past its edge into a spike
    sweep(
      b,
      [
        [c * 0.15, h + 0.62, s2 * 0.15],
        [c * R * 0.5, h + 0.4, s2 * R * 0.5],
        [c * R * 0.86, h - 0.1, s2 * R * 0.86],
        [c * (R + 0.45), h - 0.32, s2 * (R + 0.45)],
      ],
      [0.05, 0.05, 0.045, 0.004],
      4,
      k % 2 ? T.TUSK : T.PALE,
    );
  }
  sweep(
    b,
    [
      [0, h + 0.65, 0],
      [0, h + 1.4, 0],
    ],
    [0.08, 0.003],
    5,
    T.TUSK,
  );
  // ropes down to pegs
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3;
    const p = [Math.cos(a) * (R + 0.9), 0.05, Math.sin(a) * (R + 0.9)];
    rope(b, [Math.cos(a) * R * 0.95, h - 0.3, Math.sin(a) * R * 0.95], p, 0.05, 0.02);
    stake(b, [p[0], -0.2, p[2]], [p[0], 0.3, p[2]], 0.05);
  }
}

/**
 * A gravestone: a rounded slab, a cross or a small obelisk, a bit
 * sunken and askew.
 * @param {!Object} b
 * @param {number} v
 */
export function grave(b, v) {
  const stone = tint('#f0f0ff', 1.35);
  if (v === 0) {
    box(b, at(0, -0.2, 0), 0.7, 1.1, 0.18, T.STONE, stone);
    lathe(
      b,
      at(0, 0.9, 0, 0, [1, 1, 0.26], Math.PI / 2),
      [
        [0.35, -0.35],
        [0.35, 0.35],
      ],
      8,
      T.STONE,
      stone,
      null,
    );
  } else if (v === 1) {
    box(b, at(0, -0.2, 0), 0.16, 1.5, 0.14, T.STONE, stone);
    box(b, at(0, 0.85, 0), 0.7, 0.16, 0.14, T.STONE, stone);
  } else {
    box(b, at(0, -0.1, 0), 0.6, 0.3, 0.6, T.STONE, stone);
    lathe(
      b,
      at(0, 0.2, 0),
      [
        [0.24, 0],
        [0.2, 1.0],
        [0.01, 1.3],
      ],
      4,
      T.STONE,
      stone,
    );
  }
  // the mound of the grave in front
  blob(b, at(0, -0.15, 0.9, 0, [0.45, 0.25, 0.85]), 0, 0.03, v, T.MOSS);
}
