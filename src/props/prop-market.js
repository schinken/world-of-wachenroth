import * as THREE from 'three';
import {rng} from '../world.js';
import {skull} from './prop-camp.js';
import {TAU, WHITE, at, bag, barrelBucket, beam, blob, box, crate, face, lathe, log, put, rope, sack, sweep, tint} from './prop-kit.js';
import {REP, T} from './prop-textures.js';

// ----------------------------------------------------------------- props
// Each prop is built once in its own space (feet at the origin, front
// towards +z) and copied wherever it stands.

/**
 * A barrel: bulging staves, iron hoops and a lid of planks.
 * @param {!Object} b
 * @param {number} r Radius.
 * @param {number} h Height.
 */
export function barrel(b, r, h) {
  const m = new THREE.Matrix4();
  lathe(
    b,
    m,
    [
      [r * 0.82, 0],
      [r * 0.95, h * 0.25],
      [r, h * 0.5],
      [r * 0.95, h * 0.75],
      [r * 0.82, h],
    ],
    10,
    T.STAVES,
  );
  for (const t of [0.1, 0.32, 0.68, 0.9]) {
    const rr = r * (t < 0.2 || t > 0.8 ? 0.86 : 0.98) + 0.012;
    lathe(
      b,
      m,
      [
        [rr, h * t - 0.04],
        [rr, h * t + 0.04],
      ],
      8,
      T.IRON,
    );
  }
  lathe(
    b,
    m,
    [
      [r * 0.82, h],
      [r * 0.76, h],
      [r * 0.76, h - 0.03],
    ],
    10,
    T.STAVES,
    WHITE,
    T.PLANKS,
  );
}

/**
 * A wheel: rim, spokes and hub, standing in the y-z plane facing x.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} r
 */
function wheel(b, m, r) {
  const w = bag();
  const rim = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * TAU;
    rim.push([0, Math.cos(a) * r, Math.sin(a) * r]);
  }
  sweep(
    w,
    rim,
    rim.map(() => 0.07),
    4,
    T.BOARD,
  );
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    beam(w, [0, 0, 0], [0, Math.cos(a) * r, Math.sin(a) * r], 0.06, 0.06, T.BOARD);
  }
  log(w, [-0.14, 0, 0], [0.14, 0, 0], 0.12, 0.1, T.IRON, WHITE, 8, T.IRON);
  put(b, w, m);
}

/**
 * A two-wheeled cart, its shafts down on the ground in front.
 * @param {!Object} b
 * @param {boolean} hay Loaded with hay.
 * @param {number} seed
 */
export function cart(b, hay, seed) {
  const r = 0.62;
  const bed = r + 0.18;
  box(b, at(0, bed, 0), 1.6, 0.1, 2.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(s * 0.82, bed, 0), 0.08, 0.42, 2.4, T.BOARD);
    for (const z of [-1.1, 0, 1.1]) {
      beam(b, [s * 0.86, bed - 0.1, z], [s * 0.86, bed + 0.55, z], 0.08, 0.08, T.BOARD);
    }
    wheel(b, at(s * 0.95, r, -0.2), r);
    // the shafts
    beam(b, [s * 0.5, bed - 0.05, 1.1], [s * 0.42, 0.06, 3.2], 0.09, 0.09, T.BOARD);
  }
  box(b, at(0, bed + 0.1, -1.2), 1.6, 0.42, 0.08, T.BOARD);
  log(b, [-1.05, r, -0.2], [1.05, r, -0.2], 0.06, 0.06, T.IRON, WHITE, 5);
  if (hay) {
    blob(b, at(0, bed + 0.35, 0, 0, [0.85, 0.55, 1.25]), 1, 0.12, seed, T.STRAW);
    for (let k = 0; k < 2; k++) {
      box(b, at(0.3 - k * 0.5, bed + 0.75, -0.3 + k * 0.6, 0.3 + k), 0.7, 0.4, 0.45, T.STRAW);
    }
  } else {
    barrel(b, 0.3, 0.8);
    sack(b, at(0.4, bed + 0.05, 0.6), seed);
    sack(b, at(-0.35, bed + 0.05, 0.75), seed + 1);
    const c = bag();
    crate(c, 0.6);
    put(b, c, at(0.2, bed + 0.05, -0.7, 0.3));
  }
}

/**
 * Shifts what a bag holds up off the bed: used to stand a barrel in a cart.
 * Here only as a building block for piles.
 * @param {!Object} b
 * @param {number} seed
 */
export function pile(b, seed) {
  const r = rng(seed);
  const parts = bag();
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + r();
    const d = 0.55 + r() * 0.3;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const pick = r();
    const one = bag();
    if (pick < 0.4) {
      const s = 0.6 + r() * 0.3;
      crate(one, s, tint('#ffffff', 0.85 + r() * 0.3));
      put(parts, one, at(x, 0, z, r() * TAU));
      if (r() < 0.5) {
        const two = bag();
        crate(two, s * 0.8);
        put(parts, two, at(x, s, z, r() * TAU));
      }
    } else if (pick < 0.75) {
      barrel(one, 0.3, 0.85);
      put(parts, one, r() < 0.2 ? at(x, 0.3, z, r() * TAU, 1, Math.PI / 2) : at(x, 0, z));
    } else {
      sack(parts, at(x, 0, z), seed + k);
    }
  }
  put(b, parts, new THREE.Matrix4());
}

/**
 * A haystack: a lumpy golden mound with a pole through it.
 * @param {!Object} b
 * @param {number} seed
 */
export function haystack(b, seed) {
  blob(b, at(0, 0.6, 0, 0, [1.5, 1.4, 1.5]), 1, 0.15, seed, T.STRAW);
  blob(b, at(0, 1.6, 0, 0, [0.9, 0.8, 0.9]), 1, 0.1, seed + 1, T.STRAW);
  log(b, [0, 0, 0], [0.05, 2.9, 0], 0.06, 0.04, T.BOARD);
}

/**
 * A wooden post with a pointed top, a sign board per direction and a
 * skull on top.
 * @param {!Object} b
 * @param {!Array<number>} ways Directions in the map, radians.
 * @param {number} seed
 */
export function signpost(b, ways, seed) {
  const r = rng(seed);
  log(b, [0, -0.3, 0], [0.04, 3.1, 0.02], 0.13, 0.1);
  sweep(
    b,
    [
      [0.04, 3.1, 0.02],
      [0.04, 3.45, 0.02],
    ],
    [0.1, 0.001],
    6,
    T.BOARD,
  );
  ways.slice(0, 4).forEach((a, k) => {
    const y = 2.55 - k * 0.42;
    const len = 1.1 + r() * 0.25;
    const s = bag();
    // a board with an arrow point, along +x
    const h = 0.32;
    const d = 0.05;
    box(s, at(len / 2, -h / 2, 0), len, h, d, T.SIGN);
    face(
      s,
      [
        [len, -h / 2, d / 2],
        [len + 0.22, 0, d / 2],
        [len + 0.22, 0, -d / 2],
        [len, -h / 2, -d / 2],
      ],
      [
        [0, 0],
        [0.2, 0],
        [0.2, 0.1],
        [0, 0.1],
      ],
      T.BOARD,
    );
    face(
      s,
      [
        [len, h / 2, -d / 2],
        [len + 0.22, 0, -d / 2],
        [len + 0.22, 0, d / 2],
        [len, h / 2, d / 2],
      ],
      [
        [0, 0],
        [0.2, 0],
        [0.2, 0.1],
        [0, 0.1],
      ],
      T.BOARD,
    );
    face(
      s,
      [
        [len, -h / 2, d / 2],
        [len, h / 2, d / 2],
        [len + 0.22, 0, d / 2],
        [len + 0.22, 0, d / 2],
      ],
      [
        [0, 0.9],
        [0, 0.1],
        [0.2, 0.5],
        [0.2, 0.5],
      ],
      T.SIGN,
    );
    face(
      s,
      [
        [len, h / 2, -d / 2],
        [len, -h / 2, -d / 2],
        [len + 0.22, 0, -d / 2],
        [len + 0.22, 0, -d / 2],
      ],
      [
        [0, 0.1],
        [0, 0.9],
        [0.2, 0.5],
        [0.2, 0.5],
      ],
      T.SIGN,
    );
    // in the map, angle a points along (cos a, sin a) = scene (x, z)
    put(b, s, at(0.12 * Math.cos(a), y, 0.12 * Math.sin(a), -a, 1, 0, (r() - 0.5) * 0.12));
    rope(b, [Math.cos(a) * 0.08, y + 0.05, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, y + 0.05, Math.sin(a) * 0.2], 0.02, 0.03);
  });
  skull(b, at(0.04, 3.0, 0.15, 0, 0.45, -0.2));
}

/**
 * A well: a round stone wall, two posts with a little plank roof, a crank
 * with a rope and a bucket.
 * @param {!Object} b
 */
export function well(b) {
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [1.15, -0.2],
      [1.2, 0.5],
      [1.12, 0.85],
      [1.0, 0.95],
      [0.85, 0.9],
      [0.85, 0.55],
    ],
    14,
    T.MASONRY,
  );
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [0.86, 0.5],
      [0.86, 0.55],
    ],
    14,
    T.STONE,
    tint('#3a6a8a', 0.6),
    T.STONE,
  );
  for (const s of [-1, 1]) {
    log(b, [s * 1.0, 0.3, 0], [s * 0.98, 2.6, 0], 0.11, 0.1, T.BARK, WHITE, 6);
  }
  log(b, [-1.25, 2.1, 0], [1.25, 2.1, 0], 0.08, 0.08, T.BOARD, WHITE, 6);
  for (const s of [-1, 1]) {
    // roof boards
    face(
      b,
      [
        [-1.45, 2.55, s * 1.05],
        [1.45, 2.55, s * 1.05],
        [1.45, 3.25, 0],
        [-1.45, 3.25, 0],
      ],
      [
        [0, 0],
        [2.4, 0],
        [2.4, 1],
        [0, 1],
      ],
      T.GREY_WOOD,
    );
  }
  log(b, [-1.5, 3.25, 0], [1.5, 3.25, 0], 0.07, 0.07, T.BARK, WHITE, 5);
  beam(b, [1.1, 2.1, 0], [1.1, 1.75, 0.0], 0.05, 0.05, T.BOARD);
  beam(b, [1.1, 1.75, 0], [1.1, 1.75, 0.35], 0.05, 0.05, T.BOARD);
  rope(b, [0.1, 2.05, 0], [0.1, 1.2, 0], 0, 0.02);
  barrelBucket(b, at(0.1, 0.9, 0));
}

/**
 * A market stall: posts, a counter laden with goods, a striped awning
 * with a scalloped edge.
 * @param {!Object} b
 * @param {number} seed
 */
export function stall(b, seed) {
  const r = rng(seed);
  const stripes = r() < 0.5 ? T.AWNING : T.AWNING_BLUE;
  const w = 3;
  const d = 2;
  for (const [x, z, h] of [
    [-w / 2, d / 2, 2.4],
    [w / 2, d / 2, 2.4],
    [-w / 2, -d / 2, 2.9],
    [w / 2, -d / 2, 2.9],
  ]) {
    log(b, [x, -0.2, z], [x, h + 0.1, z], 0.08, 0.07, T.BOARD, WHITE, 6);
  }
  // the awning slopes from back to front and over the counter
  const back = [-d / 2 - 0.1, 3.0];
  const front = [d / 2 + 0.7, 2.25];
  face(
    b,
    [
      [-w / 2 - 0.2, front[1], front[0]],
      [w / 2 + 0.2, front[1], front[0]],
      [w / 2 + 0.2, back[1], back[0]],
      [-w / 2 - 0.2, back[1], back[0]],
    ],
    [
      [0, 0],
      [w / REP[stripes] + 0.2, 0],
      [w / REP[stripes] + 0.2, 1],
      [0, 1],
    ],
    stripes,
  );
  for (let k = 0; k < 8; k++) {
    const x0 = -w / 2 - 0.2 + ((w + 0.4) * k) / 8;
    const x1 = x0 + (w + 0.4) / 8;
    const u0 = (x0 + w / 2 + 0.2) / REP[stripes];
    const u1 = (x1 + w / 2 + 0.2) / REP[stripes];
    face(
      b,
      [
        [x0, front[1] - 0.3, front[0]],
        [x1, front[1] - 0.3, front[0]],
        [x1, front[1], front[0]],
        [x0, front[1], front[0]],
      ],
      [
        [u0, 0.2],
        [u1, 0.2],
        [u1, 0],
        [u0, 0],
      ],
      stripes,
    );
    face(
      b,
      [
        [x0, front[1] - 0.3, front[0]],
        [(x0 + x1) / 2, front[1] - 0.45, front[0]],
        [x1, front[1] - 0.3, front[0]],
        [x1, front[1] - 0.3, front[0]],
      ],
      [
        [u0, 0.2],
        [(u0 + u1) / 2, 0.3],
        [u1, 0.2],
        [u1, 0.2],
      ],
      stripes,
    );
  }
  log(b, [-w / 2 - 0.2, front[1], front[0]], [w / 2 + 0.2, front[1], front[0]], 0.05, 0.05, T.BOARD, WHITE, 5);
  for (const s of [-1, 1]) {
    beam(b, [(s * w) / 2, 2.35, d / 2], [(s * w) / 2, front[1], front[0]], 0.06, 0.06, T.BOARD);
  }
  // the counter and the goods on it
  box(b, at(0, 0, d / 2 - 0.35), w - 0.1, 0.95, 0.7, T.PLANKS);
  box(b, at(0, 0.95, d / 2 - 0.3), w + 0.1, 0.08, 0.85, T.BOARD);
  const top = 1.03;
  for (let k = 0; k < 4; k++) {
    const x = -1.1 + k * 0.72 + (r() - 0.5) * 0.1;
    const z = d / 2 - 0.3;
    const pick = (k + seed) % 4;
    if (pick === 0) {
      // a basket of fruit
      lathe(
        b,
        at(x, top, z),
        [
          [0.18, 0],
          [0.28, 0.16],
          [0.3, 0.2],
        ],
        9,
        T.STRAW,
        WHITE,
        T.STRAW,
      );
      const fruit = [tint('#e03a20'), tint('#f0a020'), tint('#8ac030')][(r() * 3) | 0];
      for (let j = 0; j < 5; j++) {
        blob(b, at(x + (r() - 0.5) * 0.3, top + 0.24 + r() * 0.06, z + (r() - 0.5) * 0.25, 0, 0.09), 0, 0.01, seed + j, T.BONE, fruit);
      }
    } else if (pick === 1) {
      blob(b, at(x, top + 0.12, z, r(), [0.3, 0.14, 0.2]), 1, 0.03, seed + k, T.MEAT);
    } else if (pick === 2) {
      sack(b, at(x, top, z, r(), 0.6), seed + k);
    } else {
      lathe(
        b,
        at(x, top, z),
        [
          [0.1, 0],
          [0.18, 0.1],
          [0.16, 0.24],
          [0.08, 0.3],
          [0.09, 0.36],
        ],
        8,
        T.STAVES,
        tint('#c08050'),
      );
    }
  }
  // hams hanging from the front beam
  for (let k = 0; k < 3; k++) {
    const x = -1 + k + (r() - 0.5) * 0.3;
    rope(b, [x, front[1] - 0.05, front[0] - 0.2], [x, front[1] - 0.45, front[0] - 0.2], 0, 0.012);
    blob(b, at(x, front[1] - 0.62, front[0] - 0.2, 0, [0.12, 0.2, 0.12]), 0, 0.02, seed + k, T.MEAT);
  }
  // stock behind
  const p = bag();
  pile(p, seed + 7);
  put(b, p, at(0.6, 0, -0.5, r(), 0.8));
}

/**
 * A stack of split firewood, cut ends showing.
 * @param {!Object} b
 * @param {number} seed
 */
export function woodpile(b, seed) {
  const r = rng(seed);
  const rows = 3 + Math.floor(r() * 2);
  for (let j = 0; j < rows; j++) {
    const n = rows + 1 - j;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.34 + (r() - 0.5) * 0.05;
      const y = 0.16 + j * 0.29;
      const z = (r() - 0.5) * 0.15;
      log(b, [x, y, z - 0.7], [x + (r() - 0.5) * 0.06, y, z + 0.7], 0.15, 0.15, T.BARK, WHITE, 6);
    }
  }
  // the chopping block with an axe in it
  const cx = 1.1;
  lathe(
    b,
    at(cx, 0, 0.3),
    [
      [0.32, -0.1],
      [0.3, 0.55],
    ],
    8,
    T.BARK,
    WHITE,
    T.RINGS,
  );
  log(b, [cx - 0.05, 0.55, 0.3], [cx - 0.35, 1.2, 0.35], 0.035, 0.03, T.LEATHER, WHITE, 5, null);
  face(
    b,
    [
      [cx, 0.5, 0.3],
      [cx + 0.18, 0.62, 0.3],
      [cx - 0.02, 0.82, 0.3],
      [cx - 0.15, 0.7, 0.3],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.IRON,
  );
}

/**
 * A rowing boat with two benches and an oar, bow towards +z.
 * @param {!Object} b
 */
export function boat(b) {
  const L = 3.6;
  const ns = 8;
  const nr = 4;
  const pt = (i, j) => {
    const t = i / ns;
    const z = (t - 0.5) * L;
    const w = 0.72 * Math.pow(Math.sin(Math.PI * Math.min(Math.max(t, 0.02), 0.98)), 0.7);
    const a = (j / nr) * Math.PI;
    const sheer = 0.55 + 0.25 * Math.pow(2 * Math.abs(t - 0.5), 2);
    return [-Math.cos(a) * w, sheer - Math.sin(a) * 0.5 * (0.4 + (0.6 * w) / 0.72), z];
  };
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nr; j++) {
      face(
        b,
        [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)],
        [
          [(i / ns) * 3, (j / nr) * 1],
          [((i + 1) / ns) * 3, (j / nr) * 1],
          [((i + 1) / ns) * 3, ((j + 1) / nr) * 1],
          [(i / ns) * 3, ((j + 1) / nr) * 1],
        ],
        T.GREY_WOOD,
      );
    }
  }
  // gunwales
  for (const j of [0, nr]) {
    const path = [];
    for (let i = 0; i <= ns; i++) {
      path.push(pt(i, j));
    }
    sweep(
      b,
      path,
      path.map(() => 0.04),
      4,
      T.BOARD,
    );
  }
  for (const z of [-0.6, 0.5]) {
    box(b, at(0, 0.4, z), 1.25, 0.05, 0.28, T.BOARD);
  }
  log(b, [-0.5, 0.45, -1.2], [0.55, 0.6, 1.1], 0.03, 0.03, T.BOARD, WHITE, 5);
  box(b, at(0.52, 0.55, 1.15, 0.3), 0.18, 0.04, 0.5, T.BOARD);
}
