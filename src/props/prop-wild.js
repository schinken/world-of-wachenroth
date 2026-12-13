import * as THREE from 'three';
import {hash, rng} from '../world.js';
import {cloth, lashing, skull} from './prop-camp.js';
import {TAU, WHITE, at, bag, bale, blob, box, face, lathe, log, put, sweep, tint} from './prop-kit.js';
import {T} from './prop-textures.js';

/**
 * A boulder of red rock.
 * @param {!Object} b
 * @param {number} seed
 * @param {!Array<number>} c
 */
export function boulder(b, seed, c, detail = 1) {
  blob(b, at(0, 0.25, 0, 0, [1.2, 0.85, 1]), detail ? 2 : 0, 0.22, seed, T.ROCK, c);
}

/**
 * A tall spire of layered rock, leaning, with a ledge or two.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} h
 */
export function spire(b, seed, h) {
  const r = rng(seed);
  const needles = 1 + Math.floor(r() * 3);
  for (let j = 0; j < needles; j++) {
    const hh = h * (j ? 0.45 + r() * 0.35 : 1);
    const base = h * (j ? 0.09 : 0.13);
    const ox = j ? (r() - 0.5) * base * 4 : 0;
    const oz = j ? (r() - 0.5) * base * 4 : 0;
    needle(b, seed * 3 + j, hh, base, ox, oz, r);
  }
  // fallen chunks at the foot
  for (let k = 0; k < 4; k++) {
    const a = r() * TAU;
    blob(b, at(Math.cos(a) * h * 0.2, 0.02, Math.sin(a) * h * 0.2, r() * TAU, h * (0.03 + r() * 0.04)), 0, 0.2, seed + 9 + k, T.SPIRE);
  }
}

/**
 * One needle of rock: stacked, narrowing drums with ledges between them,
 * leaning a little.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} h
 * @param {number} base
 * @param {number} ox
 * @param {number} oz
 * @param {function(): number} r
 */
function needle(b, seed, h, base, ox, oz, r) {
  const n = 4 + Math.floor(r() * 2);
  const lx = (r() - 0.5) * 0.12;
  const lz = (r() - 0.5) * 0.12;
  const prof = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const rad = base * (1 - t * 0.72) * (0.9 + r() * 0.2);
    const y = t * h * 0.94 - h * 0.02;
    if (k) {
      // a ledge: the drum below ends wider than the one above starts
      prof.push([rad * 1.35, y - h * 0.02], [rad * 1.3, y], [rad * 0.92, y + h * 0.012]);
    } else {
      prof.push([rad * 1.25, y]);
    }
    prof.push([rad, y + (h / n) * 0.5]);
  }
  prof.push([base * 0.12, h], [0.002, h * 1.02]);
  const part = bag();
  lathe(part, new THREE.Matrix4(), prof, 7, T.SPIRE);
  // lean it: shift each corner by its height
  for (let i = 0; i < part.pos.length; i += 3) {
    const t = part.pos[i + 1] / h;
    part.pos[i] += lx * t * h;
    part.pos[i + 2] += lz * t * h;
  }
  jitter(part, base * 0.08, seed);
  put(b, part, at(ox, 0, oz, r() * TAU, [1, 1, 0.75 + r() * 0.3]));
}

/**
 * Pushes the corners of a bag about, the same way where corners coincide.
 * @param {!Object} b
 * @param {number} amount
 * @param {number} seed
 */
function jitter(b, amount, seed) {
  for (let i = 0; i < b.pos.length; i += 3) {
    const k = [b.pos[i], b.pos[i + 1], b.pos[i + 2]].map(v => Math.round(v * 100));
    for (let a = 0; a < 3; a++) {
      b.pos[i + a] += (hash(k[0] * 7 + k[1] * 13 + a + seed, k[2] * 3 + k[1]) - 0.5) * 2 * amount;
    }
  }
}

/**
 * A cluster of red toadstools.
 * @param {!Object} b
 * @param {number} seed
 */
export function mushrooms(b, seed) {
  const r = rng(seed);
  const n = 3 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const a = r() * TAU;
    const d = r() * 0.6;
    const s = 0.4 + r() * 0.8;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const lean = (r() - 0.5) * 0.3;
    log(b, [x, -0.05, z], [x + lean * 0.3 * s, 0.4 * s, z], 0.06 * s, 0.05 * s, T.BONE, WHITE, 6, null);
    lathe(
      b,
      at(x + lean * 0.3 * s, 0.36 * s, z, 0, s, lean, 0),
      [
        [0.05, -0.02],
        [0.24, 0.03],
        [0.18, 0.14],
        [0.01, 0.18],
      ],
      7,
      T.MUSHROOM,
    );
  }
}

/**
 * Giant thorny vines curling out of the ground.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} size
 */
export function bramble(b, seed, size) {
  const r = rng(seed);
  const n = 5 + Math.floor(r() * 3);
  const vine = tint('#c8b080');
  for (let k = 0; k < n; k++) {
    let a = r() * TAU;
    let x = Math.cos(a) * r() * size;
    let z = Math.sin(a) * r() * size;
    let y = -0.3;
    const up = (1.5 + r() * 1.5) * size;
    const path = [];
    const turn = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.2);
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      path.push([x, y, z]);
      a += turn;
      const step = 0.35 * size;
      x += Math.cos(a) * step * (1 - t * 0.3);
      z += Math.sin(a) * step * (1 - t * 0.3);
      y += Math.sin((1 - t) * Math.PI * 0.6) * up * 0.16 - (t > 0.7 ? 0.25 * size : 0);
    }
    const radii = path.map((_, j) => (0.3 * (1 - j / 15) + 0.02) * size);
    // the vine through every other point: still round, half the faces
    const every = (_, j) => j % 2 === 0;
    sweep(b, path.filter(every), radii.filter(every), 5, T.BARK, vine);
    // thorns
    for (let j = 1; j < 14; j++) {
      const p = path[j];
      const ta = r() * TAU;
      const len = radii[j] * 2.6;
      const tip = [p[0] + Math.cos(ta) * len, p[1] + (r() - 0.3) * len, p[2] + Math.sin(ta) * len];
      sweep(b, [p, tip], [radii[j] * 0.45, 0.002], 3, T.BONE, tint('#c8b888'));
    }
  }
}

/**
 * A hut of the boar-men: a mound of hides and earth bristling with huge
 * thorns and tusks.
 * @param {!Object} b
 * @param {number} seed
 */
export function spikyHut(b, seed) {
  const r = rng(seed);
  const R = 2.6;
  lathe(
    b,
    new THREE.Matrix4(),
    [
      [R, -0.2],
      [R * 1.02, 0.6],
      [R * 0.85, 1.6],
      [R * 0.5, 2.5],
      [0.2, 2.9],
    ],
    11,
    T.HIDE_DARK,
    WHITE,
    T.FUR,
  );
  for (let k = 0; k < 16; k++) {
    const a = r() * TAU;
    const e = 0.2 + r() * 1.1;
    const p = [Math.cos(a) * Math.cos(e) * R * 0.9, 0.4 + Math.sin(e) * 2.3, Math.sin(a) * Math.cos(e) * R * 0.9];
    const len = 1 + r() * 1.3;
    const dir = [Math.cos(a) * Math.cos(e + 0.2), Math.sin(e + 0.2), Math.sin(a) * Math.cos(e + 0.2)];
    const tip = [p[0] + dir[0] * len, p[1] + dir[1] * len + 0.2, p[2] + dir[2] * len];
    const mid = [(p[0] + tip[0]) / 2, (p[1] + tip[1]) / 2 + 0.15, (p[2] + tip[2]) / 2];
    sweep(b, [p, mid, tip], [0.12, 0.07, 0.003], 5, k % 3 ? T.BONE : T.BARK, k % 3 ? tint('#e8dcc0') : tint('#c8b080'));
  }
  // a dark hole of a door with tusks
  face(
    b,
    [
      [-0.6, 0, R + 0.05],
      [0.6, 0, R + 0.05],
      [0.4, 1.4, R * 0.85],
      [-0.4, 1.4, R * 0.85],
    ],
    [
      [0, 0],
      [0.5, 0],
      [0.5, 0.6],
      [0, 0.6],
    ],
    T.LEATHER,
    tint('#ffffff', 0.25),
  );
  for (const s of [-1, 1]) {
    sweep(
      b,
      [
        [s * 0.8, -0.1, R + 0.2],
        [s * 0.85, 1.0, R + 0.6],
        [s * 0.55, 1.7, R + 0.55],
      ],
      [0.13, 0.09, 0.004],
      6,
      T.BONE,
    );
  }
}

/**
 * A short wall of thorny branches bound to stakes, along x.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
export function thornWall(b, len, seed) {
  const r = rng(seed);
  const vine = tint('#b09070');
  // thick thorny vines twisted round each other along the wall
  for (let j = 0; j < 4; j++) {
    const path = [];
    const radii = [];
    const ph = r() * TAU;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const arch = Math.sin(t * Math.PI) * (1.2 + j * 0.25);
      path.push([-len / 2 + t * len, -0.2 + arch + Math.sin(t * 9 + ph) * 0.25, Math.cos(t * 7 + ph) * 0.35]);
      radii.push(0.16 - Math.abs(t - 0.5) * 0.12);
    }
    const every = (_, k) => k % 2 === 0;
    sweep(b, path.filter(every), radii.filter(every), 5, T.BARK, vine);
    for (let k = 1; k < 12; k++) {
      const p = path[k];
      const a = r() * TAU;
      const l = 0.35 + r() * 0.3;
      sweep(
        b,
        [p, [p[0] + Math.cos(a) * l, p[1] + (r() - 0.2) * l, p[2] + Math.sin(a) * l]],
        [radii[k] * 0.55, 0.003],
        3,
        T.TUSK,
        tint('#e0d0b0'),
      );
    }
  }
  // a few big thorns reaching up out of the tangle
  for (let k = 0; k < 4; k++) {
    const x = -len / 2 + ((k + 0.5) / 4) * len;
    sweep(
      b,
      [
        [x, 0.5, 0],
        [x + (r() - 0.5) * 0.4, 1.8, (r() - 0.5) * 0.6],
        [x + (r() - 0.5) * 0.8, 2.8 + r(), (r() - 0.5) * 0.8],
      ],
      [0.16, 0.09, 0.004],
      5,
      T.BARK,
      vine,
    );
  }
}

/**
 * A tall roost for flying beasts: four long legs, two platforms, a nest of
 * hay at the top under a crown of bent ribs, a ladder.
 * @param {!Object} b
 * @param {number} seed
 */
export function roost(b, seed) {
  const r = rng(seed);
  const top = 10;
  const legAt = (i, y) => {
    const f = 2.6 - (y / top) * 0.9;
    return [[-1, 1, 1, -1][i] * f, y, [-1, -1, 1, 1][i] * f];
  };
  for (let i = 0; i < 4; i++) {
    log(b, legAt(i, -0.3), legAt(i, top + 0.4), 0.24, 0.18);
    const j = (i + 1) % 4;
    for (const [y0, y1] of [
      [0.8, 5],
      [5, top - 0.4],
    ]) {
      log(b, legAt(i, y0), legAt(j, y1), 0.09, 0.09, T.BARK, WHITE, 5);
      log(b, legAt(j, y0), legAt(i, y1), 0.09, 0.09, T.BARK, WHITE, 5);
      lashing(b, legAt(i, y1), 0.2);
    }
  }
  for (const y of [5, top]) {
    const f = 2.6 - (y / top) * 0.9 + 0.7;
    for (let x = -f; x < f; x += 0.4) {
      box(b, at(x + 0.2, y - 0.12, 0, (r() - 0.5) * 0.03), 0.37, 0.14, 2 * f, T.BOARD, tint('#ffffff', 0.85 + r() * 0.3));
    }
  }
  const f = 2.6 - 0.9 + 0.7;
  // the nest
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    blob(b, at(Math.cos(a) * f * 0.75, top + 0.2, Math.sin(a) * f * 0.75, r() * 7, [0.8, 0.4, 0.6]), 1, 0.12, seed + k, T.STRAW);
  }
  // ribs bent up over the nest, meeting high above
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const path = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      path.push([
        Math.cos(a) * f * 1.2 * (1 - t * t * 0.85),
        top + Math.sin(t * Math.PI * 0.5) * 5,
        Math.sin(a) * f * 1.2 * (1 - t * t * 0.85),
      ]);
    }
    sweep(
      b,
      path,
      path.map((_, j) => 0.18 - j * 0.024),
      6,
      T.BONE,
    );
  }
  sweep(
    b,
    [
      [0, top + 4.8, 0],
      [0, top + 6.2, 0],
    ],
    [0.16, 0.002],
    6,
    T.IRON,
  );
  cloth(b, [0, top - 0.3, f + 0.05], 1.4, 2.6, 2);
  // a trough of food at the foot and hay bales
  box(b, at(3.5, 0, 0, 0.2), 0.8, 0.5, 2.2, T.PLANKS);
  blob(b, at(3.5, 0.5, 0, 0.2, [0.3, 0.15, 1]), 1, 0.05, seed, T.STRAW);
  bale(b, at(-3.6, 0, 1, 0.4));
  bale(b, at(-3.4, 0, -0.4, -0.2));
  bale(b, at(-3.5, 0.5, 0.3, 0.1));
  const lz = f + 2.6;
  for (const x of [-0.35, 0.35]) {
    log(b, [x, -0.1, lz], [x, 5.6, f - 0.2], 0.06, 0.06, T.BOARD, WHITE, 5);
  }
  for (let y = 0.4; y < 5.2; y += 0.42) {
    const z = lz + ((f - 0.2 - lz) * (y + 0.1)) / 5.7;
    log(b, [-0.37, y, z], [0.37, y, z], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  }
}

/**
 * A crooked fence post with a stub of rope or rail.
 * @param {!Object} b
 * @param {number} seed
 */
export function fencePost(b, seed) {
  const r = rng(seed);
  log(b, [0, -0.3, 0], [(r() - 0.5) * 0.08, 1.15 + r() * 0.2, (r() - 0.5) * 0.08], 0.13, 0.11, T.PALE, WHITE, 5, null);
  sweep(
    b,
    [
      [0, 1.2, 0],
      [0, 1.4, 0],
    ],
    [0.11, 0.02],
    5,
    T.PALE,
  );
}

/**
 * A tree stump with roots, or a fallen log.
 * @param {!Object} b
 * @param {number} seed
 */
export function stump(b, seed) {
  const r = rng(seed);
  if (r() < 0.5) {
    lathe(
      b,
      new THREE.Matrix4(),
      [
        [0.55, -0.1],
        [0.42, 0.15],
        [0.36, 0.5],
        [0.35, 0.6],
      ],
      8,
      T.BARK,
      WHITE,
      T.RINGS,
    );
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + r();
      sweep(
        b,
        [
          [Math.cos(a) * 0.3, 0.25, Math.sin(a) * 0.3],
          [Math.cos(a) * 0.8, -0.05, Math.sin(a) * 0.8],
        ],
        [0.12, 0.03],
        5,
        T.BARK,
      );
    }
    return;
  }
  const len = 2.5 + r() * 2;
  log(b, [-len / 2, 0.25, 0], [len / 2, 0.2, 0.1], 0.3, 0.24, T.BARK, WHITE, 8);
  sweep(
    b,
    [
      [0.3, 0.4, 0],
      [0.6, 0.9, 0.3],
      [0.7, 1.1, 0.5],
    ],
    [0.08, 0.05, 0.01],
    5,
    T.BARK,
  );
  blob(b, at(-0.4, 0.5, 0, 0, [0.5, 0.1, 0.25]), 0, 0.04, seed, T.MOSS);
}

/**
 * A few pebbles.
 * @param {!Object} b
 * @param {number} seed
 */
export function pebbles(b, seed) {
  const r = rng(seed);
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const s = 0.08 + r() * 0.22;
    blob(
      b,
      at((r() - 0.5) * 1.4, s * 0.2, (r() - 0.5) * 1.4, r() * 7, [s * 1.2, s * 0.75, s]),
      -1,
      s * 0.15,
      seed + k,
      r() < 0.5 ? T.STONE : T.ROCK,
    );
  }
}

/**
 * Scattered bones: a few long bones and a small skull.
 * @param {!Object} b
 * @param {number} seed
 */
export function bones(b, seed) {
  const r = rng(seed);
  for (let k = 0; k < 3; k++) {
    const a = r() * TAU;
    const x = (r() - 0.5) * 1.2;
    const z = (r() - 0.5) * 1.2;
    const l = 0.4 + r() * 0.4;
    const p0 = [x - Math.cos(a) * l, 0.05, z - Math.sin(a) * l];
    const p1 = [x + Math.cos(a) * l, 0.05, z + Math.sin(a) * l];
    log(b, p0, p1, 0.05, 0.05, T.BONE, WHITE, 5, null);
    blob(b, at(...p0, 0, 0.08), 0, 0.02, seed + k, T.BONE);
    blob(b, at(...p1, 0, 0.08), 0, 0.02, seed + k + 9, T.BONE);
  }
  if (r() < 0.6) {
    skull(b, at(r() - 0.5, 0.15, r() - 0.5, r() * 7, 0.35, -0.3));
  }
}
