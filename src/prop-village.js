/**
 * @fileoverview The props of a lived-in village and its fields, in the
 * style of Goldshire and Lakeshire: wagons and carts, hay, barrels and
 * crates, firewood, troughs and a pump, street lamps and shop signs, flower
 * boxes, benches, laundry, beehives, scarecrows, gates, milestones, wayside
 * crosses and shrines, a maypole, coops, dog houses and outhouses.
 *
 * Built from the kit in prop-kit.js, out of the same atlas, and placed by
 * dress(): at house fronts, in yards, on the square, at farms, on fields and
 * by the ways.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {T} from './prop-textures.js';
import {POI, fileTrunk, groundAt, pip, rng} from './world.js';
import {
  WHITE, at, bag, bale, barrelBucket, beam, blob, box, crate, face, isLow, lantern, lathe,
  log, put, rope, sack, sweep, tint,
} from './prop-kit.js';
import {along, built, claim, facing, free, nearestRoad, place, pointsIn} from './props.js';

const TAU = Math.PI * 2;

// Every village prop by name, with how many variants of it are built.
export const VILLAGE_KINDS = [
  ['wagon', 3],
  ['carriage', 2],
  ['brokenCart', 1],
  ['handcart', 4],
  ['wheelbarrow', 2],
  ['roundBale', 3],
  ['baleStack', 2],
  ['grain', 2],
  ['barrelStack', 2],
  ['crateStack', 2],
  ['appleCrates', 2],
  ['firewood', 2],
  ['trough', 2],
  ['pump', 1],
  ['streetLamp', 2],
  ['shopSign', 8],
  ['flowerBox', 3],
  ['bench', 2],
  ['picnic', 1],
  ['laundry', 2],
  ['beehives', 1],
  ['scarecrow', 2],
  ['feeder', 1],
  ['gate', 3],
  ['milestone', 1],
  ['wayCross', 1],
  ['marterl', 1],
  ['mailbox', 2],
  ['ladder', 1],
  ['anvil', 1],
  ['grindstone', 1],
  ['coop', 1],
  ['doghouse', 1],
  ['outhouse', 1],
  ['stoneWall', 2],
  ['pumpkins', 2],
  ['maypole', 1],
];

// How far off, in metres, the small ones are still drawn.
export const VILLAGE_CLUTTER = [
  ['wagon', 260],
  ['carriage', 260],
  ['brokenCart', 200],
  ['baleStack', 220],
  ['roundBale', 320],
  ['scarecrow', 260],
  ['wayCross', 300],
  ['marterl', 260],
  ['streetLamp', 240],
  ['coop', 200],
  ['feeder', 180],
  ['outhouse', 180],
  ['stoneWall', 220],
  ['flowerBox', 70],
  ['pumpkins', 80],
  ['mailbox', 90],
  ['appleCrates', 90],
  ['grain', 100],
  ['anvil', 90],
  ['grindstone', 100],
  ['ladder', 110],
  ['wheelbarrow', 100],
  ['bench', 110],
  ['picnic', 120],
  ['doghouse', 110],
  ['milestone', 130],
  ['handcart', 130],
  ['beehives', 120],
  ['laundry', 130],
  ['trough', 130],
  ['pump', 140],
  ['shopSign', 150],
  ['barrelStack', 150],
  ['crateStack', 150],
  ['firewood', 150],
  ['gate', 160],
];

// Which picture of the SIGNS tile each shop sign shows: mug, pretzel, ham,
// basket; by the index of its name in NAMES.
const ICONS = [2, 1, 0, 0, 3, 0, 0, 0];
// The shops: their place on the map and the index of their name.
const SHOPS = [
  ['butcher', 0],
  ['bakery', 1],
  ['inn', 2],
  ['adler', 3],
  ['shop', 4],
  ['maras', 5],
  ['club', 6],
];

// ------------------------------------------------------------- the kit

/**
 * A solid wheel of planks with an iron tyre, its axis along x.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} r
 * @param {number=} w Thickness.
 */
function disc(b, x, y, z, r, w = 0.14) {
  log(b, [x - w / 2, y, z], [x + w / 2, y, z], r, r, T.IRON, WHITE, 10, T.WHEEL);
}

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
function gable(b, w, d, y, rise, tile, c = WHITE) {
  const slope = Math.hypot(d / 2, rise);
  for (const s of [-1, 1]) {
    face(b, [[-w / 2, y, (s * d) / 2], [w / 2, y, (s * d) / 2], [w / 2, y + rise, 0], [-w / 2, y + rise, 0]], [[0, 0], [w, 0], [w, slope], [0, slope]], tile, c);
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
function gableEnd(b, x, d, y, rise, tile) {
  face(b, [[x, y, -d / 2], [x, y, d / 2], [x, y + rise, 0], [x, y + rise, 0]], [[0, 0], [d, 0], [d / 2, rise], [d / 2, rise]], tile);
}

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
 * A wicker basket full of apples.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number=} s
 */
function basket(b, m, s = 1) {
  lathe(b, m, [[0.16 * s, 0], [0.24 * s, 0.08 * s], [0.27 * s, 0.22 * s], [0.25 * s, 0.24 * s]], 7, T.STRAW, tint('#d8a860'), T.APPLES);
}

/**
 * A crate with apples heaped in it.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} s
 */
function appleCrate(b, m, s) {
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
function hayfork(b, m) {
  const f = bag();
  log(f, [0, 0, 0], [0, 1.5, 0], 0.03, 0.03, T.BOARD, WHITE, 5, null);
  for (const x of [-0.1, 0, 0.1]) {
    sweep(f, [[x * 0.4, 1.45, 0], [x, 1.6, 0.02], [x, 1.9, 0.06]], [0.016, 0.014, 0.004], 3, T.IRON);
  }
  beam(f, [-0.11, 1.55, 0.02], [0.11, 1.55, 0.02], 0.04, 0.04, T.IRON);
  put(b, f, m);
}

// ------------------------------------------------------------- props

/**
 * A wagon on four solid wheels with a shaft, by variant covered with a
 * canvas tilt, loaded with apples and crates, or with hay.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function wagon(b, v, seed) {
  const r = rng(seed);
  const y = 1.0;
  const w = 1.5;
  const len = 3.4;
  box(b, at(0, y - 0.16, 0), 0.5, 0.16, len + 0.2, T.BOARD);
  box(b, at(0, y, 0), w, 0.1, len, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at((s * (w - 0.08)) / 2, y + 0.1, 0), 0.08, 0.42, len, T.PLANKS);
    box(b, at(0, y + 0.1, (s * (len - 0.08)) / 2), w, 0.42, 0.08, T.PLANKS);
    disc(b, s * (w / 2 + 0.12), 0.7, -len * 0.3, 0.7);
    disc(b, s * (w / 2 + 0.12), 0.5, len * 0.3, 0.5);
  }
  log(b, [-w / 2 - 0.1, 0.7, -len * 0.3], [w / 2 + 0.1, 0.7, -len * 0.3], 0.07, 0.07, T.IRON, WHITE, 5, null);
  log(b, [-w / 2 - 0.1, 0.5, len * 0.3], [w / 2 + 0.1, 0.5, len * 0.3], 0.07, 0.07, T.IRON, WHITE, 5, null);
  // the shaft resting on the ground, a cross bar at its end
  beam(b, [0, 0.55, len / 2], [0, 0.08, len / 2 + 2.3], 0.12, 0.12, T.BOARD);
  beam(b, [-0.45, 0.1, len / 2 + 2.1], [0.45, 0.1, len / 2 + 2.1], 0.08, 0.08, T.BOARD);
  if (v === 0) {
    // the canvas tilt over hoops
    const y0 = y + 0.48;
    const arch = [];
    const segs = isLow() ? 3 : 6;
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI;
      arch.push([Math.cos(a) * (w / 2 + 0.02), y0 + Math.sin(a) * 1.05]);
    }
    const z0 = -len / 2 + 0.05;
    const z1 = len / 2 - 0.25;
    let u = 0;
    for (let k = 0; k < segs; k++) {
      const [x0, y1] = arch[k];
      const [x1, y2] = arch[k + 1];
      const du = Math.hypot(x1 - x0, y2 - y1) / 1.6;
      face(b, [[x0, y1, z0], [x0, y1, z1], [x1, y2, z1], [x1, y2, z0]], [[u, 0], [u, (z1 - z0) / 1.6], [u + du, (z1 - z0) / 1.6], [u + du, 0]], T.CANVAS);
      // the back, drawn together; the front, open and dark inside
      face(b, [[0, y0 + 0.25, z0 - 0.06], [x0, y1, z0], [x1, y2, z0], [x1, y2, z0]], [[0.5, 0.5], [0, 1], [1, 1], [1, 1]], T.CANVAS);
      face(b, [[0, y0 + 0.2, z1 - 0.3], [x0, y1, z1 - 0.02], [x1, y2, z1 - 0.02], [x1, y2, z1 - 0.02]], [[0.5, 0.5], [0, 1], [1, 1], [1, 1]], T.CANVAS, tint('#3a2a1a', 0.5));
      u += du;
    }
    for (const z of [z0 + 0.02, 0, z1 + 0.02]) {
      sweep(b, arch.map(([x, yy]) => [x * 1.03, yy + 0.02, z]), arch.map(() => 0.045), 4, T.BOARD);
    }
    return;
  }
  if (v === 1) {
    // apples in crates and baskets
    for (let k = 0; k < 3; k++) {
      appleCrate(b, at(-0.35 + (k % 2) * 0.7, y + 0.1, -1.0 + k * 0.9, (r() - 0.5) * 0.3), 0.6);
    }
    for (let k = 0; k < 3; k++) {
      basket(b, at(0.4 - (k % 2) * 0.8, y + 0.1, -0.6 + k * 0.85, r()), 1.1);
    }
    sack(b, at(0, y + 0.1, 1.2, r(), 0.8), seed);
    return;
  }
  // hay piled high between ladder sides
  for (const s of [-1, 1]) {
    for (const h of [0.75, 1.25]) {
      log(b, [s * (w / 2 + 0.1), y + h, -len / 2 - 0.2], [s * (w / 2 + 0.1), y + h, len / 2 + 0.2], 0.05, 0.05, T.BOARD, WHITE, 5, null);
    }
    for (const z of [-1.4, -0.45, 0.5, 1.4]) {
      beam(b, [(s * w) / 2, y, z], [s * (w / 2 + 0.12), y + 1.35, z], 0.07, 0.07, T.BOARD);
    }
  }
  blob(b, at(0, y + 0.55, 0, 0, [w * 0.62, 0.9, len * 0.56]), 1, 0.12, seed, T.STRAW);
  blob(b, at(0.1, y + 1.3, -0.2, 0.3, [w * 0.45, 0.5, len * 0.4]), 1, 0.1, seed + 1, T.STRAW);
  hayfork(b, at(0.3, y + 1.0, 1.0, 0.4, 1, -0.6, 0.2));
}

/**
 * An old coach: a painted cabin with windows and a door on springs, a
 * driver's bench, lanterns, a trunk on the roof, big wheels behind.
 * @param {!Object} b
 * @param {number} v Green or red paint.
 */
function carriage(b, v) {
  const paint = tint(v ? '#3a5a3a' : '#7a2a20', 1.2);
  const trim = tint('#d8b050');
  for (const s of [-1, 1]) {
    beam(b, [s * 0.45, 0.85, -1.7], [s * 0.45, 0.85, 1.7], 0.12, 0.12, T.BOARD, tint('#4a3020'));
    disc(b, s * 0.88, 0.78, -1.1, 0.78, 0.12);
    disc(b, s * 0.82, 0.55, 1.15, 0.55, 0.12);
    // springs under the cabin
    for (const z of [-0.9, 0.6]) {
      sweep(b, [[s * 0.45, 0.9, z - 0.2], [s * 0.45, 1.02, z], [s * 0.45, 0.9, z + 0.2]], [0.03, 0.03, 0.03], 4, T.IRON);
    }
  }
  log(b, [-0.95, 0.78, -1.1], [0.95, 0.78, -1.1], 0.06, 0.06, T.IRON, WHITE, 5, null);
  log(b, [-0.9, 0.55, 1.15], [0.9, 0.55, 1.15], 0.06, 0.06, T.IRON, WHITE, 5, null);
  // the cabin, a little wider at the top
  const y0 = 1.0;
  const y1 = 2.3;
  box(b, at(0, y0, -0.25), 1.3, 0.5, 1.7, T.PLANKS, paint);
  box(b, at(0, y0 + 0.5, -0.25), 1.42, y1 - y0 - 0.5, 1.8, T.PLANKS, paint);
  box(b, at(0, y0 + 0.46, -0.25), 1.46, 0.06, 1.84, T.BRASS, trim);
  box(b, at(0, y1, -0.25), 1.56, 0.1, 1.95, T.BOARD, tint('#2a1a10'));
  const roof = bag();
  gable(roof, 1.95, 1.56, 0, 0.16, T.LEATHER);
  put(b, roof, at(0, y1 + 0.1, -0.25, Math.PI / 2));
  for (const s of [-1, 1]) {
    const x = s * 0.715;
    // a window either side of the door, and the door
    for (const [z0, z1] of [[-1.0, -0.6], [0.1, 0.5]]) {
      const [a, e] = s > 0 ? [z1, z0] : [z0, z1];
      face(b, [[x, 1.6, a], [x, 1.6, e], [x, 2.1, e], [x, 2.1, a]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.IRON, tint('#1a2030', 0.7));
    }
    const [a, e] = s > 0 ? [0.0, -0.5] : [-0.5, 0.0];
    face(b, [[x * 1.01, 1.0, a], [x * 1.01, 1.0, e], [x * 1.01, 2.15, e], [x * 1.01, 2.15, a]], [[0, 1], [0.5, 1], [0.5, 0], [0, 0]], T.PLANKS, tint(v ? '#2a4a2a' : '#5a1a14', 1.2));
    face(b, [[x * 1.02, 1.62, a - s * 0.08], [x * 1.02, 1.62, e + s * 0.08], [x * 1.02, 2.05, e + s * 0.08], [x * 1.02, 2.05, a - s * 0.08]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.IRON, tint('#1a2030', 0.7));
    box(b, at(x * 1.04, 1.4, -0.4), 0.04, 0.04, 0.12, T.BRASS, trim);
    lantern(b, at(s * 0.8, 1.95, 0.62, 0, 0.7), '#ffc860');
  }
  // the back window and the driver's bench in front
  face(b, [[0.35, 1.65, -1.155], [-0.35, 1.65, -1.155], [-0.35, 2.05, -1.155], [0.35, 2.05, -1.155]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.IRON, tint('#1a2030', 0.7));
  box(b, at(0, 1.0, 0.95), 1.1, 0.75, 0.5, T.PLANKS, paint);
  box(b, at(0, 1.75, 0.95), 1.2, 0.1, 0.55, T.BOARD);
  box(b, at(0, 1.85, 0.72), 1.2, 0.3, 0.06, T.BOARD);
  beam(b, [-0.5, 1.15, 1.25], [0.5, 1.15, 1.25], 0.06, 0.3, T.BOARD);
  // a trunk and a bag on the roof behind a rail
  box(b, at(0, y1 + 0.2, -0.6, 0.1), 0.9, 0.42, 0.55, T.LEATHER, tint('#8a5a30', 1.2));
  box(b, at(0, y1 + 0.38, -0.6, 0.1), 0.94, 0.06, 0.59, T.IRON);
  sack(b, at(0.35, y1 + 0.2, 0.05, 1, 0.7, 0, 1.4), 5);
  for (const s of [-1, 1]) {
    log(b, [s * 0.72, y1 + 0.35, -1.15], [s * 0.72, y1 + 0.35, 0.65], 0.03, 0.03, T.BRASS, trim, 4, null);
  }
  // the shaft resting on the ground
  beam(b, [0, 0.6, 1.5], [0, 0.08, 3.6], 0.12, 0.12, T.BOARD);
  beam(b, [-0.5, 0.1, 3.4], [0.5, 0.1, 3.4], 0.08, 0.08, T.BOARD);
}

/**
 * A cart that lost a wheel: its bed tipped onto one corner, the wheel lying
 * beside it, sacks spilled.
 * @param {!Object} b
 * @param {number} seed
 */
function brokenCart(b, seed) {
  const r = rng(seed);
  const c = bag();
  box(c, at(0, 0, 0), 1.5, 0.1, 2.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(c, at((s * 0.71), 0.1, 0), 0.08, 0.4, 2.4, T.PLANKS);
  }
  box(c, at(0, 0.1, -1.16), 1.5, 0.4, 0.08, T.PLANKS);
  disc(c, 0.9, -0.2, -0.2, 0.62);
  log(c, [-0.9, -0.2, -0.2], [0.95, -0.2, -0.2], 0.06, 0.06, T.IRON, WHITE, 5, null);
  beam(c, [0.4, -0.05, 1.1], [0.35, -0.3, 2.6], 0.09, 0.09, T.BOARD);
  beam(c, [-0.4, -0.05, 1.1], [-0.45, -0.15, 1.9], 0.09, 0.09, T.BOARD);
  // tipped to the side that lost its wheel
  put(b, c, at(0, 0.42, 0, 0, 1, 0.06, -0.32));
  const w = bag();
  disc(w, 0, 0, 0, 0.62);
  put(b, w, at(-1.6, 0.08, 0.7, 0.4, 1, 0, Math.PI / 2));
  beam(b, [-1.0, 0.05, 2.2], [-0.2, 0.05, 3.0], 0.09, 0.09, T.BOARD);
  sack(b, at(-1.1, 0, -0.6, r(), 1, 0, 1.3), seed);
  sack(b, at(-1.3, 0, -1.3, r()), seed + 1);
  blob(b, at(-1.6, 0.02, -0.2, 0, [0.5, 0.08, 0.4]), 0, 0.03, seed, T.GRAIN);
  const k = bag();
  crate(k, 0.6);
  put(b, k, at(1.3, 0, 1.4, 0.5));
}

/**
 * A hand cart on two wheels with long handles, loaded by variant with
 * sacks, pumpkins, apples or milk cans.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function handcart(b, v, seed) {
  const r = rng(seed);
  const y = 0.55;
  box(b, at(0, y, 0), 0.95, 0.07, 1.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at((s * 0.45), y + 0.07, 0), 0.05, 0.3, 1.4, T.BOARD);
    box(b, at(0, y + 0.07, (s * 0.68)), 0.95, 0.3, 0.05, T.BOARD);
    disc(b, s * 0.56, 0.42, 0.15, 0.42, 0.1);
    // handles reaching forward, legs at the back
    beam(b, [s * 0.32, y - 0.02, 0.6], [s * 0.3, 0.85, 1.75], 0.06, 0.06, T.BOARD);
    beam(b, [s * 0.38, y, -0.55], [s * 0.38, 0, -0.6], 0.06, 0.06, T.BOARD);
  }
  beam(b, [-0.3, 0.85, 1.72], [0.3, 0.85, 1.72], 0.05, 0.05, T.BOARD);
  log(b, [-0.6, 0.42, 0.15], [0.6, 0.42, 0.15], 0.04, 0.04, T.IRON, WHITE, 5, null);
  const top = y + 0.07;
  switch (v) {
    case 0:
      for (let k = 0; k < 3; k++) {
        sack(b, at(-0.2 + (k % 2) * 0.4, top, -0.35 + k * 0.35, r(), 0.85, 0.3), seed + k);
      }
      break;
    case 1:
      for (let k = 0; k < 4; k++) {
        lathe(b, at(-0.2 + (k % 2) * 0.4, top, -0.4 + k * 0.28, r()), [[0.02, 0], [0.2, 0.04], [0.26, 0.13], [0.2, 0.24], [0.05, 0.27]], 7, T.PUMPKIN);
      }
      break;
    case 2:
      appleCrate(b, at(-0.18, top, -0.25, 0.1), 0.55);
      basket(b, at(0.22, top, 0.35, 0), 1);
      basket(b, at(-0.2, top, 0.38, 1), 0.9);
      break;
    default:
      for (let k = 0; k < 3; k++) {
        const x = -0.22 + (k % 2) * 0.44;
        const z = -0.35 + k * 0.33;
        lathe(b, at(x, top, z), [[0.14, 0], [0.15, 0.4], [0.07, 0.5], [0.06, 0.58], [0.08, 0.6]], 7, T.IRON, tint('#c8ccd0', 1.4), T.IRON);
      }
  }
}

/**
 * A wheelbarrow: a tray of planks over one wheel, handles and legs.
 * @param {!Object} b
 * @param {number} v With a load of firewood.
 */
function wheelbarrow(b, v) {
  const y = 0.38;
  const tray = [[-0.3, 0.45], [0.3, 0.45], [0.42, -0.5], [-0.42, -0.5]];
  // bottom, sides flaring out to a rim
  face(b, tray.map(([x, z]) => [x, y, z]), [[0, 0], [0.6, 0], [0.84, 0.95], [0, 0.95]], T.PLANKS);
  for (let k = 0; k < 4; k++) {
    const [x0, z0] = tray[k];
    const [x1, z1] = tray[(k + 1) % 4];
    const f = 1.35;
    face(b, [[x0, y, z0], [x1, y, z1], [x1 * f, y + 0.32, z1 * 1.15], [x0 * f, y + 0.32, z0 * 1.15]], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], T.PLANKS);
  }
  disc(b, 0, 0.22, 0.72, 0.22, 0.09);
  for (const s of [-1, 1]) {
    beam(b, [s * 0.08, 0.22, 0.75], [s * 0.36, 0.55, -1.15], 0.05, 0.05, T.BOARD);
    beam(b, [s * 0.32, 0.42, -0.45], [s * 0.34, 0, -0.5], 0.05, 0.05, T.BOARD);
  }
  if (v) {
    for (let k = 0; k < 5; k++) {
      log(b, [-0.25 + k * 0.12, y + 0.12 + (k % 2) * 0.12, -0.5], [-0.25 + k * 0.12, y + 0.1 + (k % 2) * 0.12, 0.45], 0.07, 0.07, T.BARK, WHITE, 5);
    }
  } else {
    blob(b, at(0, y + 0.08, 0, 0, [0.34, 0.12, 0.45]), 0, 0.04, 3, T.STRAW);
  }
}

/**
 * Round bales of hay: one lying, three in a pyramid, or one on its end.
 * @param {!Object} b
 * @param {number} v
 */
function roundBale(b, v) {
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
function baleStack(b, v, seed) {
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
function grain(b, v, seed) {
  const r = rng(seed);
  lathe(b, new THREE.Matrix4(), [[0.02, 0], [0.3, 0.04], [0.36, 0.3], [0.32, 0.5], [0.38, 0.58]], 7, T.BURLAP, WHITE, T.GRAIN);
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
function barrelStack(b, v) {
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
function crateStack(b, v, seed) {
  const r = rng(seed);
  const s = 0.8;
  const base = v ? [[-0.85, 0], [0, 0], [0.85, 0]] : [[-0.42, 0], [0.42, 0]];
  for (const [x, z] of base) {
    const c = bag();
    crate(c, s, tint('#ffffff', 0.85 + r() * 0.3));
    put(b, c, at(x, 0, z + (r() - 0.5) * 0.1, (r() - 0.5) * 0.15));
  }
  const top = v ? [[-0.42, 0], [0.42, 0]] : [[0, 0]];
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
  face(b, [[-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd]], [[0, 0], [hw, 0], [hw, hd], [0, hd]], T.CANVAS, c);
  for (const [ax, az, bx, bz] of [[-hw, hd, hw, hd], [hw, -hd, -hw, -hd], [hw, hd, hw, -hd], [-hw, -hd, -hw, hd]]) {
    const ox = Math.sign(ax + bx) * 0.08;
    const oz = Math.sign(az + bz) * 0.08;
    const drop = 0.45 + r() * 0.2;
    face(b, [[ax, y, az], [bx, y, bz], [bx + ox, y - drop, bz + oz], [ax + ox, y - drop * 0.8, az + oz]], [[0, 0], [1, 0], [1, 0.4], [0, 0.4]], T.CANVAS, c);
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
function appleCrates(b, v, seed) {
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
function firewood(b, v) {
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
  lathe(b, at(cx, 0, 1.0), [[0.3, -0.1], [0.28, 0.5]], 7, T.BARK, WHITE, T.RINGS);
  log(b, [cx - 0.05, 0.5, 1.0], [cx - 0.3, 1.05, 1.1], 0.035, 0.03, T.BOARD, WHITE, 5, null);
  face(b, [[cx, 0.45, 1.0], [cx + 0.18, 0.57, 1.0], [cx - 0.02, 0.77, 1.0], [cx - 0.15, 0.65, 1.0]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.IRON);
  for (let k = 0; k < 3; k++) {
    log(b, [cx + 0.5 + k * 0.15, 0.08, 0.8 + k * 0.2], [cx + 0.2 + k * 0.1, 0.08, 1.2 + k * 0.15], 0.08, 0.08, T.BARK, WHITE, 5);
  }
}

/**
 * A trough of water: wooden on trestles, or hewn from sandstone.
 * @param {!Object} b
 * @param {number} v
 */
function trough(b, v) {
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
  face(b, [[-len / 2 + t, y + h - 0.08, -d / 2 + t], [len / 2 - t, y + h - 0.08, -d / 2 + t], [len / 2 - t, y + h - 0.08, d / 2 - t], [-len / 2 + t, y + h - 0.08, d / 2 - t]], [[0, 0], [1.2, 0], [1.2, 0.3], [0, 0.3]], T.WATER);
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
function pump(b) {
  box(b, at(0, 0, 0), 0.32, 1.55, 0.32, T.BOARD, tint('#8aa070'));
  lathe(b, at(0, 1.55, 0, Math.PI / 4), [[0.25, 0], [0.25, 0.06], [0.02, 0.3]], 4, T.ROOF_RED);
  sweep(b, [[0, 1.0, 0.15], [0, 1.0, 0.45], [0, 0.88, 0.55]], [0.05, 0.05, 0.04], 5, T.IRON);
  beam(b, [0, 1.35, 0.17], [0, 1.25, -0.9], 0.06, 0.08, T.IRON);
  log(b, [0, 1.25, -0.9], [0, 1.0, -1.05], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  const t = bag();
  trough(t, 1);
  put(b, t, at(0, 0, 0.75, 0, [0.6, 0.9, 1]));
}

/**
 * A street lamp: a lantern on a post on a stone foot, or a tall post with
 * a hanging lantern on an iron arm and a Franconian pennant.
 * @param {!Object} b
 * @param {number} v
 */
function streetLamp(b, v) {
  lathe(b, new THREE.Matrix4(), [[0.28, -0.2], [0.26, 0.35], [0.14, 0.45]], 6, T.SANDSTONE);
  if (v === 0) {
    log(b, [0, 0.3, 0], [0, 2.7, 0], 0.09, 0.08, T.BOARD, tint('#6a4a30'), 6, null);
    box(b, at(0, 2.65, 0), 0.24, 0.08, 0.24, T.IRON);
    lantern(b, at(0, 2.72, 0, 0, 1.45), '#ffc860');
    return;
  }
  const h = 3.9;
  log(b, [0, 0.3, 0], [0, h, 0], 0.09, 0.07, T.IRON, tint('#4a4c50'), 6, null);
  sweep(b, [[0, h, 0], [0, h + 0.3, 0]], [0.08, 0.002], 5, T.BRASS);
  // the arm with a scroll under it
  sweep(b, [[0, h - 0.3, 0], [0.45, h - 0.2, 0], [0.9, h - 0.25, 0], [1.0, h - 0.35, 0]], [0.04, 0.035, 0.03, 0.03], 4, T.IRON);
  sweep(b, [[0, h - 0.9, 0], [0.25, h - 0.6, 0], [0.5, h - 0.35, 0], [0.55, h - 0.22, 0]], [0.03, 0.025, 0.025, 0.02], 4, T.IRON);
  lantern(b, at(1.0, h - 0.95, 0, 0, 1.2), '#ffc860');
  // the pennant on the other side
  beam(b, [0, h - 0.15, 0], [-0.75, h - 0.15, 0], 0.05, 0.05, T.IRON);
  const top = h - 0.18;
  face(b, [[-0.72, top - 1.35, 0], [-0.12, top - 1.45, 0], [-0.12, top, 0], [-0.72, top, 0]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.PENNANT);
}

/**
 * A shop sign: a post with an arm, a picture board hanging from it and the
 * shop's name across the post.
 * @param {!Object} b
 * @param {number} v Index of the name in NAMES.
 */
function shopSign(b, v) {
  const h = 3.0;
  log(b, [0, -0.2, 0], [0, h, 0], 0.1, 0.09, T.BOARD, tint('#7a5432'), 6, null);
  beam(b, [-0.05, h - 0.15, 0], [1.25, h - 0.15, 0], 0.1, 0.1, T.BOARD, tint('#7a5432'));
  sweep(b, [[0, h - 0.8, 0], [0.4, h - 0.45, 0], [0.8, h - 0.22, 0]], [0.03, 0.03, 0.025], 4, T.IRON);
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
    face(b, [[a, y0, z], [e, y0, z], [e, y1, z], [a, y1, z]], [[u0, v0 + 0.5], [u0 + 0.5, v0 + 0.5], [u0 + 0.5, v0], [u0, v0]], T.SIGNS);
    sweep(b, [[s > 0 ? x0 + 0.08 : x1 - 0.08, y1, 0], [s > 0 ? x0 + 0.08 : x1 - 0.08, h - 0.2, 0]], [0.02, 0.02], 3, T.IRON);
  }
  // the name across the post
  const tile = v < 4 ? T.NAMES_A : T.NAMES_B;
  const n0 = (v % 4) / 4;
  const n1 = n0 + 0.25;
  const w = 1.5;
  const ny0 = 1.75;
  const ny1 = ny0 + w / 4.3;
  box(b, at(0, ny0 - 0.02, 0.12), w + 0.06, ny1 - ny0 + 0.04, 0.06, T.BOARD, tint('#3a2a1a'));
  face(b, [[-w / 2, ny0, 0.155], [w / 2, ny0, 0.155], [w / 2, ny1, 0.155], [-w / 2, ny1, 0.155]], [[0, n1], [1, n1], [1, n0], [0, n0]], tile);
  face(b, [[w / 2, ny0, 0.085], [-w / 2, ny0, 0.085], [-w / 2, ny1, 0.085], [w / 2, ny1, 0.085]], [[0, n1], [1, n1], [1, n0], [0, n0]], tile);
}

/**
 * Flowers: a planter box, three clay pots, or half a barrel.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function flowerBox(b, v, seed) {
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
      lathe(b, at(x, 0, z, 0, s), [[0.11, 0], [0.16, 0.24], [0.18, 0.26], [0.18, 0.3]], 7, T.STONE, tint('#d86a3a', 1.3));
      blob(b, at(x, 0.3 * s, z, r(), [0.2 * s, 0.14 * s, 0.2 * s]), 0, 0.03, seed + k, T.FLOWERS);
    }
    return;
  }
  lathe(b, new THREE.Matrix4(), [[0.34, 0], [0.4, 0.42]], 8, T.STAVES);
  lathe(b, new THREE.Matrix4(), [[0.38, 0.3], [0.41, 0.34]], 8, T.IRON);
  blob(b, at(0, 0.42, 0, 0, [0.42, 0.22, 0.42]), 1, 0.05, seed, T.FLOWERS);
}

/**
 * A bench: planks with a backrest, or a split log on two stumps.
 * @param {!Object} b
 * @param {number} v
 */
function bench(b, v) {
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
    lathe(b, at(s * 0.65, 0, 0), [[0.2, -0.05], [0.18, 0.32]], 6, T.BARK, WHITE, T.RINGS);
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
function picnic(b, seed) {
  const r = rng(seed);
  box(b, at(0, 0.74, 0), 1.9, 0.07, 0.8, T.PLANKS);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      beam(b, [s * 0.7, 0, z * 0.7], [s * 0.7, 0.74, 0], 0.08, 0.08, T.BOARD);
    }
    box(b, at(0, 0.42, s * 0.7), 1.9, 0.06, 0.3, T.PLANKS);
    beam(b, [-0.7, 0.3, s * 0.68], [0.7, 0.3, s * 0.68], 0.06, 0.06, T.BOARD);
  }
  lathe(b, at(-0.3, 0.81, 0.1), [[0.1, 0], [0.13, 0.12], [0.08, 0.26], [0.09, 0.3]], 6, T.STONE, tint('#c88a5a', 1.3));
  for (let k = 0; k < 3; k++) {
    lathe(b, at(0.1 + k * 0.3, 0.81, (r() - 0.5) * 0.4), [[0.05, 0], [0.055, 0.14]], 5, T.STAVES, WHITE, T.LINEN);
  }
  basket(b, at(0.5, 0.81, -0.2, 0, 0.8));
}

/**
 * A line of washing between two posts, a basket below.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function laundry(b, v, seed) {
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
    face(b, [[x, y - h, z + sway], [x + w, y - h, z + sway], [x + w, y, z], [x, y, z]], [[0, h], [w, h], [w, 0], [0, 0]], T.LINEN, c);
    x += w + 0.1 + r() * 0.2;
  }
  lathe(b, at(hw - 0.7, 0, 0.6), [[0.25, 0], [0.32, 0.25], [0.3, 0.28]], 7, T.STRAW, tint('#d8a860'), T.LINEN);
}

/**
 * Three straw skeps on a bench under a little roof.
 * @param {!Object} b
 */
function beehives(b) {
  box(b, at(0, 0.45, 0), 2.0, 0.07, 0.6, T.PLANKS);
  for (const s of [-1, 1]) {
    for (const z of [-0.25, 0.25]) {
      beam(b, [s * 0.9, 0, z], [s * 0.9, 0.45, z], 0.07, 0.07, T.BOARD);
    }
    log(b, [s * 1.0, 0, -0.35], [s * 1.0, 1.55, -0.35], 0.06, 0.06, T.BOARD, WHITE, 5, null);
  }
  box(b, at(0, 1.5, 0, 0, 1, 0.25), 2.4, 0.06, 1.1, T.ROOF_RED);
  for (const x of [-0.6, 0, 0.6]) {
    lathe(b, at(x, 0.52, 0), [[0.27, 0], [0.29, 0.14], [0.26, 0.3], [0.16, 0.45], [0.02, 0.5]], 7, T.ROPE, tint('#f0c070', 1.2));
    face(b, [[x - 0.07, 0.53, 0.29], [x + 0.07, 0.53, 0.29], [x + 0.05, 0.62, 0.28], [x - 0.05, 0.62, 0.28]], [[0, 0], [1, 0], [1, 1], [0, 1]], T.IRON, tint('#000000'));
  }
}

/**
 * A scarecrow: a shirt and a straw hat on a cross of poles, straw sticking
 * out of the sleeves.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function scarecrow(b, v, seed) {
  const shirt = tint(v ? '#a84a3a' : '#5a7aa8');
  log(b, [0, -0.3, 0], [0, 2.1, 0], 0.06, 0.05, T.BOARD, WHITE, 5, null);
  log(b, [-0.85, 1.6, 0], [0.85, 1.62, 0], 0.045, 0.045, T.BOARD, WHITE, 5, null);
  box(b, at(0, 0.95, 0), 0.5, 0.7, 0.26, T.LINEN, shirt);
  for (const s of [-1, 1]) {
    log(b, [s * 0.22, 1.56, 0], [s * 0.7, 1.58, 0], 0.11, 0.09, T.LINEN, shirt, 6, null);
    sweep(b, [[s * 0.7, 1.58, 0], [s * 0.88, 1.5, 0]], [0.08, 0.02], 5, T.STRAW);
  }
  sweep(b, [[0, 0.98, 0], [0.05, 0.6, 0.02]], [0.2, 0.06], 6, T.STRAW);
  blob(b, at(0, 1.92, 0, 0, [0.2, 0.22, 0.19]), 1, 0.03, seed, T.BURLAP);
  lathe(b, at(0, 2.04, 0, 0, 1, 0.12), [[0.4, 0], [0.38, 0.04], [0.17, 0.05], [0.16, 0.22], [0.02, 0.24]], 8, T.STRAW, tint('#b89050'));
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
function feeder(b) {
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
 * A gate of rails with a brace, closed or open, or a stile of steps. It
 * spans three metres between two fence posts, along x.
 * @param {!Object} b
 * @param {number} v
 */
function gate(b, v) {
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
 * A sandstone milestone with a rounded top and a carved face.
 * @param {!Object} b
 */
function milestone(b) {
  box(b, at(0, -0.1, 0), 0.5, 0.75, 0.26, T.SANDSTONE);
  log(b, [0, 0.65, -0.13], [0, 0.65, 0.13], 0.25, 0.25, T.SANDSTONE, WHITE, 8, T.SANDSTONE);
  face(b, [[-0.23, 0.05, 0.135], [0.23, 0.05, 0.135], [0.23, 0.82, 0.135], [-0.23, 0.82, 0.135]], [[0.05, 0.95], [0.95, 0.95], [0.95, 0.05], [0.05, 0.05]], T.MILESTONE);
}

/**
 * A Franconian wayside cross: a wooden cross with the corpus under a tin
 * roof, on a sandstone base, flowers at its foot.
 * @param {!Object} b
 * @param {number} seed
 */
function wayCross(b, seed) {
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
    lathe(b, at(s * 0.25, 0.55, 0.15), [[0.08, 0], [0.1, 0.14]], 6, T.STONE, tint('#d86a3a', 1.3));
    blob(b, at(s * 0.25, 0.7, 0.15, r(), [0.12, 0.1, 0.12]), 0, 0.02, seed + s, T.FLOWERS);
  }
}

/**
 * A wayside shrine: a sandstone pillar carrying a little house with a
 * painted picture, a red roof and an iron cross.
 * @param {!Object} b
 */
function marterl(b) {
  box(b, at(0, -0.2, 0), 0.6, 0.35, 0.6, T.SANDSTONE);
  lathe(b, at(0, 0.1, 0, Math.PI / 4), [[0.24, 0], [0.2, 0.1], [0.18, 1.25], [0.24, 1.35]], 4, T.SANDSTONE);
  box(b, at(0, 1.42, 0), 0.6, 0.75, 0.42, T.SANDSTONE);
  face(b, [[-0.25, 1.48, 0.215], [0.25, 1.48, 0.215], [0.25, 2.1, 0.215], [-0.25, 2.1, 0.215]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.MARTERL);
  const roof = bag();
  gable(roof, 0.55, 0.72, 0, 0.3, T.ROOF_RED);
  gableEnd(roof, 0.28, 0.72, 0, 0.3, T.SANDSTONE);
  gableEnd(roof, -0.28, 0.72, 0, 0.3, T.SANDSTONE);
  put(b, roof, at(0, 2.17, 0, Math.PI / 2));
  box(b, at(0, 2.45, 0), 0.04, 0.4, 0.04, T.IRON);
  box(b, at(0, 2.7, 0), 0.22, 0.04, 0.04, T.IRON);
  lathe(b, at(0.15, 0.15, 0.32), [[0.08, 0], [0.1, 0.14]], 6, T.STONE, tint('#d86a3a', 1.3));
  blob(b, at(0.15, 0.3, 0.32, 0, [0.12, 0.1, 0.12]), 0, 0.02, 3, T.FLOWERS);
}

/**
 * A letterbox on a post, green or red, with a sloping lid.
 * @param {!Object} b
 * @param {number} v
 */
function mailbox(b, v) {
  const c = tint(v ? '#a8402e' : '#3a6a4a', 1.1);
  log(b, [0, -0.2, 0], [0, 1.0, 0], 0.06, 0.06, T.BOARD, WHITE, 5, null);
  box(b, at(0, 1.0, 0), 0.45, 0.32, 0.28, T.PLANKS, c);
  box(b, at(0, 1.35, 0.02, 0, 1, 0.2), 0.5, 0.05, 0.36, T.PLANKS, c);
  box(b, at(0, 1.22, 0.142), 0.26, 0.03, 0.01, T.IRON, tint('#000000'));
}

/**
 * A ladder leaning on a wall: the wall at z = 0, the feet out towards +z.
 * @param {!Object} b
 */
function ladder(b) {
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
function anvil(b) {
  lathe(b, new THREE.Matrix4(), [[0.38, -0.1], [0.33, 0.55]], 7, T.BARK, WHITE, T.RINGS);
  box(b, at(0, 0.55, 0), 0.36, 0.08, 0.3, T.IRON);
  box(b, at(0, 0.63, 0), 0.18, 0.14, 0.16, T.IRON);
  box(b, at(0.03, 0.77, 0), 0.5, 0.14, 0.2, T.IRON);
  sweep(b, [[0.28, 0.84, 0], [0.5, 0.82, 0]], [0.08, 0.01], 5, T.IRON);
  log(b, [-0.15, 0.93, 0.06], [-0.05, 0.93, 0.4], 0.025, 0.025, T.BOARD, WHITE, 4, null);
  box(b, at(-0.15, 0.91, 0.04, 0, 1, Math.PI / 2), 0.08, 0.16, 0.08, T.IRON);
  barrelBucket(b, at(0.65, 0, 0.3, 0, 1.4));
}

/**
 * A grindstone in a wooden frame with a crank.
 * @param {!Object} b
 */
function grindstone(b) {
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      beam(b, [s * 0.22, 0, z * 0.35], [s * 0.22, 0.6, 0], 0.07, 0.07, T.BOARD);
    }
  }
  log(b, [-0.08, 0.7, 0], [0.08, 0.7, 0], 0.42, 0.42, T.STONE, WHITE, 10, T.STONE);
  log(b, [-0.35, 0.7, 0], [0.35, 0.7, 0], 0.03, 0.03, T.IRON, WHITE, 4, null);
  sweep(b, [[0.35, 0.7, 0], [0.38, 0.7, 0.2], [0.48, 0.7, 0.2]], [0.025, 0.025, 0.025], 4, T.IRON);
  box(b, at(0, 0.05, 0.05), 0.4, 0.22, 0.6, T.PLANKS);
}

/**
 * A chicken coop on stilts with a ramp up to its door.
 * @param {!Object} b
 */
function coop(b) {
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
  face(b, [[-0.15, 0.62, 0.48], [0.15, 0.62, 0.48], [0.15, 0.95, 0.48], [-0.15, 0.95, 0.48]], [[0, 0], [1, 0], [1, 1], [0, 1]], T.IRON, tint('#000000'));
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
function doghouse(b) {
  box(b, at(0, 0, 0), 0.75, 0.6, 0.95, T.PLANKS, tint('#b89870'));
  const roof = bag();
  gable(roof, 1.1, 0.95, 0, 0.35, T.ROOF_RED);
  gableEnd(roof, 0.48, 0.75, 0, 0.3, T.PLANKS);
  put(b, roof, at(0, 0.6, 0, Math.PI / 2));
  face(b, [[-0.18, 0.02, 0.48], [0.18, 0.02, 0.48], [0.14, 0.45, 0.48], [-0.14, 0.45, 0.48]], [[0, 0], [1, 0], [1, 1], [0, 1]], T.IRON, tint('#000000'));
  lathe(b, at(0.5, 0, 0.75), [[0.12, 0], [0.16, 0.08]], 6, T.IRON, tint('#a04030'), T.MEAT);
}

/**
 * An outhouse with a heart in its door.
 * @param {!Object} b
 */
function outhouse(b) {
  box(b, at(0, 0, 0), 1.0, 2.1, 1.0, T.GREY_WOOD);
  face(b, [[-0.4, 0.05, 0.505], [0.4, 0.05, 0.505], [0.4, 1.9, 0.505], [-0.4, 1.9, 0.505]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.OUTHOUSE);
  box(b, at(0, 2.08, 0.05, 0, 1, 0.2), 1.3, 0.06, 1.4, T.GREY_WOOD);
}

/**
 * A dry stone wall, its top uneven, moss on it.
 * @param {!Object} b
 * @param {number} v Longer.
 * @param {number} seed
 */
function stoneWall(b, v, seed) {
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

/**
 * A patch of pumpkins among their leaves.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
function pumpkins(b, v, seed) {
  const r = rng(seed);
  const n = 3 + v * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + r();
    const d = 0.3 + r() * 0.7;
    const s = 0.7 + r() * 0.8;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    lathe(b, at(x, 0, z, r(), [s, s * (0.75 + r() * 0.2), s]), [[0.02, 0], [0.22, 0.03], [0.3, 0.13], [0.25, 0.25], [0.04, 0.29]], 7, T.PUMPKIN);
    log(b, [x, 0.27 * s, z], [x + 0.03, 0.36 * s, z + 0.02], 0.03, 0.02, T.MOSS, WHITE, 4, null);
    const la = r() * TAU;
    const lx = x + Math.cos(la) * 0.35 * s;
    const lz = z + Math.sin(la) * 0.35 * s;
    face(b, [[lx - 0.25, 0.04, lz - 0.25], [lx + 0.25, 0.05, lz - 0.25], [lx + 0.25, 0.08, lz + 0.25], [lx - 0.25, 0.06, lz + 0.25]], [[0, 0], [0.6, 0], [0.6, 0.6], [0, 0.6]], T.LEAVES);
  }
}

/**
 * A maypole: a tall peeled trunk with wreaths, ribbons, guild signs up its
 * sides and a green crown.
 * @param {!Object} b
 * @param {number} seed
 */
function maypole(b, seed) {
  const r = rng(seed);
  const h = 20;
  lathe(b, new THREE.Matrix4(), [[0.6, -0.2], [0.55, 0.5], [0.28, 0.6]], 8, T.SANDSTONE);
  lathe(b, new THREE.Matrix4(), [[0.24, 0.3], [0.2, h * 0.5], [0.1, h]], 8, T.PALE);
  // spiral stripes of white and blue paint up the lower half
  for (let k = 0; k < 2; k++) {
    const path = [];
    for (let t = 0; t <= 16; t++) {
      const a = t * 0.9 + k * Math.PI;
      const y = 0.8 + t * 0.55;
      const rad = 0.24 - (0.04 * y) / (h * 0.5) + 0.005;
      path.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
    }
    sweep(b, path, path.map(() => 0.05), 4, T.LINEN, tint(k ? '#3a6ab0' : '#ffffff'));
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
      face(b, [[a, y - 0.6, z], [e, y - 0.6, z], [e, y - 0.05, z], [a, y - 0.05, z]], [[u0, v0 + 0.5], [u0 + 0.5, v0 + 0.5], [u0 + 0.5, v0], [u0, v0]], T.SIGNS);
    }
  }
  // the wreath with ribbons hanging from it
  const wy = h - 4.5;
  const ring = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * TAU;
    ring.push([Math.cos(a) * 1.0, wy, Math.sin(a) * 1.0]);
  }
  sweep(b, ring, ring.map(() => 0.14), 5, T.LEAVES);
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
    face(b, [[x * 0.98, wy, z * 0.98], [x * 1.02 + 0.08 * z, wy, z * 1.02 - 0.08 * x], [x * 1.05 + 0.08 * z, wy - len, z * 1.05 - 0.08 * x], [x * 1.01, wy - len, z * 1.01]], [[0, 0], [0.2, 0], [0.2, 1], [0, 1]], T.LINEN, c);
  }
  // the crown: a young birch, its leaves still on
  blob(b, at(0, h + 0.8, 0, 0, [0.9, 1.6, 0.9]), 1, 0.25, seed, T.LEAVES, tint('#a8d080'));
  blob(b, at(0.2, h + 2.2, 0.1, 0, [0.5, 0.9, 0.5]), 0, 0.15, seed + 1, T.LEAVES, tint('#a8d080'));
}

/**
 * Builds a village prop's template.
 * @param {string} name
 * @param {number} v
 * @param {!Object} b
 * @param {number} seed
 * @return {boolean} Whether the name was one of these.
 */
export function villageProp(name, v, b, seed) {
  switch (name) {
    case 'carriage':
      carriage(b, v);
      return true;
    case 'wagon':
      wagon(b, v, seed);
      return true;
    case 'brokenCart':
      brokenCart(b, seed);
      return true;
    case 'handcart':
      handcart(b, v, seed);
      return true;
    case 'wheelbarrow':
      wheelbarrow(b, v);
      return true;
    case 'roundBale':
      roundBale(b, v);
      return true;
    case 'baleStack':
      baleStack(b, v, seed);
      return true;
    case 'grain':
      grain(b, v, seed);
      return true;
    case 'barrelStack':
      barrelStack(b, v);
      return true;
    case 'crateStack':
      crateStack(b, v, seed);
      return true;
    case 'appleCrates':
      appleCrates(b, v, seed);
      return true;
    case 'firewood':
      firewood(b, v);
      return true;
    case 'trough':
      trough(b, v);
      return true;
    case 'pump':
      pump(b);
      return true;
    case 'streetLamp':
      streetLamp(b, v);
      return true;
    case 'shopSign':
      shopSign(b, v);
      return true;
    case 'flowerBox':
      flowerBox(b, v, seed);
      return true;
    case 'bench':
      bench(b, v);
      return true;
    case 'picnic':
      picnic(b, seed);
      return true;
    case 'laundry':
      laundry(b, v, seed);
      return true;
    case 'beehives':
      beehives(b);
      return true;
    case 'scarecrow':
      scarecrow(b, v, seed);
      return true;
    case 'feeder':
      feeder(b);
      return true;
    case 'gate':
      gate(b, v);
      return true;
    case 'milestone':
      milestone(b);
      return true;
    case 'wayCross':
      wayCross(b, seed);
      return true;
    case 'marterl':
      marterl(b);
      return true;
    case 'mailbox':
      mailbox(b, v);
      return true;
    case 'ladder':
      ladder(b);
      return true;
    case 'anvil':
      anvil(b);
      return true;
    case 'grindstone':
      grindstone(b);
      return true;
    case 'coop':
      coop(b);
      return true;
    case 'doghouse':
      doghouse(b);
      return true;
    case 'outhouse':
      outhouse(b);
      return true;
    case 'stoneWall':
      stoneWall(b, v, seed);
      return true;
    case 'pumpkins':
      pumpkins(b, v, seed);
      return true;
    case 'maypole':
      maypole(b, seed);
      return true;
  }
  return false;
}

// ------------------------------------------------------------ placement

// Ground kept clear in front of each door, by cells of 16 m: x, y, r.
const DOORWAYS = new Map();
const CELL = 16;
// The square between the church and the town hall.
const SQUARE = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];
const VILLAGE_WAYS = ['residential', 'living_street', 'tertiary', 'secondary', 'unclassified'];
const MAIN_WAYS = ['secondary', 'tertiary'];
const TRACKS = ['track', 'unclassified', 'tertiary', 'secondary'];

/**
 * Whether a circle touches the ground in front of a door.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
function doorway(x, y, r) {
  const list = DOORWAYS.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)) || [];
  return list.some(([dx, dy, dr]) => Math.hypot(dx - x, dy - y) < dr + r);
}

/**
 * Whether circles of radius r fit along a line: free and clear of doors.
 * @param {number} x Middle.
 * @param {number} y
 * @param {!Array<number>} u Unit direction of the line.
 * @param {number} half Half its length.
 * @param {number} r
 * @param {number} gap Room to keep from roads.
 * @return {boolean}
 */
function fits(x, y, u, half, r, gap) {
  const n = Math.max(1, Math.ceil(half / Math.max(r, 0.4)));
  for (let k = -n; k <= n; k++) {
    const px = x + (u[0] * half * k) / n;
    const py = y + (u[1] * half * k) / n;
    if (!free(px, py, r, gap) || doorway(px, py, r)) {
      return false;
    }
  }
  return true;
}

/**
 * Takes the ground along a line; solid ground also blocks the hero.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} u
 * @param {number} half
 * @param {number} r
 * @param {boolean} solid
 */
function take(x, y, u, half, r, solid) {
  const n = Math.max(1, Math.ceil(half / Math.max(r, 0.4)));
  for (let k = -n; k <= n; k++) {
    const px = x + (u[0] * half * k) / n;
    const py = y + (u[1] * half * k) / n;
    claim(px, py, r);
    if (solid) {
      fileTrunk(px, py, r * 0.8);
    }
  }
}

/**
 * Stands a prop if it fits, and takes its ground.
 * @param {string} name
 * @param {number} v
 * @param {number} x
 * @param {number} y
 * @param {number} turn
 * @param {!Object} o Its footprint: r, half (along its local x, or z if
 *     z is set), gap, solid, scale.
 * @return {boolean}
 */
function stand(name, v, x, y, turn, o) {
  const u = o.z ? [Math.sin(turn), Math.cos(turn)] : [Math.cos(turn), -Math.sin(turn)];
  const half = o.half || 0;
  const gap = o.gap ?? 0.3;
  if (!fits(x, y, u, half, o.r, gap)) {
    return false;
  }
  place(name, v, x, y, turn, o.scale || 1);
  take(x, y, u, half, o.r, !!o.solid);
  return true;
}

/**
 * The walls of a building with their outward normals.
 * @param {!Object} b
 * @return {!Array<!Object>} A, dir, nrm, len per wall.
 */
function wallsOf(b) {
  const n = b.p.length / 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    const A = [b.p[2 * i], b.p[2 * i + 1]];
    const j = (i + 1) % n;
    const len = Math.hypot(b.p[2 * j] - A[0], b.p[2 * j + 1] - A[1]);
    if (len < 0.5) {
      continue;
    }
    const dir = [(b.p[2 * j] - A[0]) / len, (b.p[2 * j + 1] - A[1]) / len];
    let nrm = [dir[1], -dir[0]];
    if (pip(A[0] + dir[0] * len * 0.5 + nrm[0] * 0.3, A[1] + dir[1] * len * 0.5 + nrm[1] * 0.3, b.p)) {
      nrm = [-nrm[0], -nrm[1]];
    }
    out.push({A, dir, nrm, len});
  }
  return out;
}

/**
 * A point by a wall: s along it, out from it.
 * @param {!Object} w
 * @param {number} s
 * @param {number} out
 * @return {!Array<number>}
 */
const by = (w, s, out) => [w.A[0] + w.dir[0] * s + w.nrm[0] * out, w.A[1] + w.dir[1] * s + w.nrm[1] * out];

/** Files the ground in front of every door. */
function fileDoors() {
  for (const b of MAP.buildings) {
    const D = b.door;
    if (!D) {
      continue;
    }
    const sm = (D.s0 + D.s1) / 2;
    const hw = (D.s1 - D.s0) / 2;
    for (const out of [0.4, 1.4, 2.4]) {
      const [x, y] = by(D, sm, out);
      // filed in every cell it might reach, with room for what asks
      for (let i = Math.floor((x - 5) / CELL); i <= Math.floor((x + 5) / CELL); i++) {
        for (let j = Math.floor((y - 5) / CELL); j <= Math.floor((y + 5) / CELL); j++) {
          const k = i * 4096 + j;
          DOORWAYS.set(k, [...(DOORWAYS.get(k) || []), [x, y, hw + 0.9]]);
        }
      }
    }
  }
}

/**
 * Flower boxes under the windows, a bench or flowers by the door, a
 * letterbox at the road.
 * @param {function(): number} r
 */
function fronts(r) {
  for (const b of MAP.buildings) {
    const D = b.door;
    if (!D || !'hd'.includes(b.k)) {
      continue;
    }
    const sm = (D.s0 + D.s1) / 2;
    const hw = (D.s1 - D.s0) / 2;
    const out = facing(D.nrm[0], D.nrm[1]);
    for (const side of [-1, 1]) {
      const roll = r();
      const s = sm + side * (hw + 1.7 + r() * 1.5);
      if (s < 0.8 || s > D.len - 0.8) {
        continue;
      }
      if (roll < 0.4) {
        const [x, y] = by(D, s, 0.42);
        stand('flowerBox', r() < 0.7 ? 0 : 1, x, y, out, {r: 0.25, half: 0.5, gap: 0.1});
      } else if (roll < 0.6) {
        const [x, y] = by(D, sm + side * (hw + 1.9), 0.55);
        stand('bench', r() < 0.75 ? 0 : 1, x, y, out, {r: 0.35, half: 0.7, gap: 0.2, solid: true});
      } else if (roll < 0.8) {
        const [x, y] = by(D, s, 0.5);
        stand('flowerBox', 2, x, y, r() * TAU, {r: 0.45, gap: 0.1});
      } else if (roll < 0.9) {
        const [x, y] = by(D, s, 0.9);
        stand(r() < 0.5 ? 'appleCrates' : 'barrelStack', 1, x, y, out + Math.PI / 2, {r: 0.6, half: 0.4, gap: 0.1, solid: true});
      }
    }
    if (r() < 0.3) {
      // walk out from the door to the road, a letterbox to one side
      for (let d = 2.5; d < 14; d += 0.5) {
        const [x, y] = by(D, sm + 1.6, d);
        const t = nearestRoad(x, y);
        if (Math.hypot(t[0] - x, t[1] - y) > 4.6) {
          continue;
        }
        stand('mailbox', r() < 0.5 ? 0 : 1, x, y, facing(t[0] - x, t[1] - y), {r: 0.3, gap: 0.3});
        break;
      }
    }
  }
}

/**
 * A sign with its name in front of each shop and inn.
 */
function shopSigns() {
  for (const [poi, v] of SHOPS) {
    const [px, py] = POI[poi];
    let best = null;
    let bd = 35;
    for (const b of MAP.buildings) {
      if (!b.door) {
        continue;
      }
      const D = b.door;
      const sm = (D.s0 + D.s1) / 2;
      const [dx, dy] = by(D, sm, 0);
      const d = pip(px, py, b.p) ? 0 : Math.hypot(dx - px, dy - py);
      if (d < bd) {
        bd = d;
        best = D;
      }
    }
    const tries = [];
    if (best) {
      const sm = (best.s0 + best.s1) / 2;
      const hw = (best.s1 - best.s0) / 2;
      for (const out of [1.1, 1.8, 2.6]) {
        for (const side of [-1, 1]) {
          // the arm reaches away from the door
          tries.push([...by(best, sm + side * (hw + 1.0), out), facing(best.nrm[0], best.nrm[1]) + (side > 0 ? Math.PI : 0)]);
        }
      }
    }
    // else by the road in front of the shop, a little to either side
    const t = nearestRoad(px, py);
    const len = Math.hypot(t[0] - px, t[1] - py) || 1;
    const [ux, uy] = [(t[0] - px) / len, (t[1] - py) / len];
    for (let d = len - 3; d > 0; d -= 1) {
      for (const side of [0, 2, -2, 4, -4, 6, -6]) {
        tries.push([px + ux * d - uy * side, py + uy * d + ux * side, facing(ux, uy)]);
      }
    }
    for (const [x, y, turn] of tries) {
      // the post, and the board at the end of the arm
      const ax = x + Math.cos(turn) * 0.9;
      const ay = y - Math.sin(turn) * 0.9;
      if (free(x, y, 0.3, 0.2) && !doorway(x, y, 0.3) && !doorway(ax, ay, 0.2)) {
        place('shopSign', v, x, y, turn);
        claim(x, y, 0.4);
        claim(ax, ay, 0.4);
        fileTrunk(x, y, 0.15);
        break;
      }
    }
  }
}

/**
 * A coach waiting at the road in front of each inn.
 */
function coaches() {
  ['inn', 'adler', 'maras'].forEach((poi, i) => {
    const [px, py] = POI[poi];
    const t = nearestRoad(px, py);
    const len = Math.hypot(t[0] - px, t[1] - py) || 1;
    const [ux, uy] = [(t[0] - px) / len, (t[1] - py) / len];
    for (let d = len - 2; d > 2; d -= 0.5) {
      for (const side of [5, -5, 8, -8, 11, -11]) {
        const x = px + ux * d - uy * side;
        const y = py + uy * d + ux * side;
        if (stand('carriage', i % 2, x, y, facing(-uy, ux), {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.4})) {
          return;
        }
      }
    }
  });
}

// What may stand behind and beside a house, by weight: name, variants,
// out from the wall, footprint, how it turns ('wall' with the wall, 'out'
// facing out, 'any').
const BACK = [
  ['ladder', 1, 0.05, {r: 0.4}, 'out', 8],
  ['firewood', 2, 0.9, {r: 0.7, solid: true}, 'out', 14],
  ['laundry', 2, 4.5, {r: 0.4}, 'out', 9],
  ['wheelbarrow', 2, 2.0, {r: 0.7, solid: true}, 'any', 7],
  ['handcart', 4, 2.4, {r: 1.0, solid: true}, 'any', 6],
  ['doghouse', 1, 1.4, {r: 0.7, solid: true}, 'any', 5],
  ['coop', 1, 2.5, {r: 1.0, solid: true}, 'any', 5],
  ['outhouse', 1, 2.5, {r: 0.8, solid: true}, 'any', 3],
  ['beehives', 1, 3.0, {r: 0.9, half: 0.6, solid: true}, 'out', 4],
  ['pumpkins', 2, 2.5, {r: 0.9}, 'any', 7],
  ['anvil', 1, 1.6, {r: 0.6, solid: true}, 'any', 3],
  ['grindstone', 1, 1.6, {r: 0.6, solid: true}, 'any', 2],
  ['barrelStack', 2, 1.3, {r: 0.6, half: 0.6, solid: true}, 'out', 5],
  ['crateStack', 2, 1.3, {r: 0.6, half: 0.5, solid: true}, 'out', 5],
  ['grain', 2, 1.6, {r: 0.9}, 'any', 3],
  ['appleCrates', 2, 1.4, {r: 0.7, solid: true}, 'any', 5],
  ['picnic', 1, 3.5, {r: 1.0, half: 0.5, solid: true}, 'out', 3],
  ['bench', 2, 0.6, {r: 0.35, half: 0.7, solid: true}, 'out', 4],
];
// And by a barn.
const FARM = [
  ['wagon', 3, 4.5, {r: 1.3, half: 2.2, z: true, solid: true}, 'along', 10],
  ['roundBale', 3, 2.2, {r: 1.0, half: 0.6, solid: true}, 'any', 10],
  ['baleStack', 2, 1.6, {r: 0.8, half: 1.0, solid: true}, 'out', 8],
  ['feeder', 1, 2.5, {r: 0.7, half: 1.1, solid: true}, 'wall', 5],
  ['trough', 2, 2.0, {r: 0.5, half: 0.8, solid: true}, 'wall', 5],
  ['pump', 1, 1.0, {r: 0.6, solid: true}, 'out', 3],
  ['grain', 2, 1.6, {r: 0.9}, 'any', 5],
  ['brokenCart', 1, 3.5, {r: 1.8, solid: true}, 'any', 3],
  ['handcart', 4, 2.4, {r: 1.0, solid: true}, 'any', 5],
  ['ladder', 1, 0.05, {r: 0.4}, 'out', 8],
  ['firewood', 2, 0.9, {r: 0.7, solid: true}, 'out', 6],
  ['barrelStack', 2, 1.3, {r: 0.6, half: 0.6, solid: true}, 'out', 5],
  ['crateStack', 2, 1.3, {r: 0.6, half: 0.5, solid: true}, 'out', 4],
  ['wheelbarrow', 2, 2.0, {r: 0.7, solid: true}, 'any', 5],
  ['coop', 1, 2.5, {r: 1.0, solid: true}, 'any', 3],
];
// And at the edges of the fields, by the tracks.
const EDGE = [
  ['roundBale', 3, 0, {r: 1.0, half: 0.6, solid: true}, '', 8],
  ['haystack', 2, 0, {r: 1.5, solid: true}, '', 4],
  ['baleStack', 2, 0, {r: 0.8, half: 1.0, solid: true}, '', 3],
  ['handcart', 4, 0, {r: 1.0, solid: true}, '', 2],
  ['wagon', 3, 0, {r: 1.3, half: 2.2, z: true, solid: true}, '', 2],
  ['woodpile', 3, 0, {r: 1.2, solid: true}, '', 2],
  ['feeder', 1, 0, {r: 0.7, half: 1.1, solid: true}, '', 2],
  ['trough', 2, 0, {r: 0.5, half: 0.8, solid: true}, '', 1],
  ['beehives', 1, 0, {r: 0.9, half: 0.6, solid: true}, '', 1],
];
// Room the long ones need along their local x.
const HALF = [['firewood', 1.4], ['laundry', 2.2], ['wagon', 2.2]];

/**
 * One pick from a weighted table.
 * @param {!Array<!Array>} table
 * @param {function(): number} r
 * @return {!Array}
 */
function pick(table, r) {
  let w = r() * table.reduce((s, t) => s + t[5], 0);
  for (const t of table) {
    w -= t[5];
    if (w <= 0) {
      return t;
    }
  }
  return table[0];
}

/**
 * The things of daily life behind and beside the houses and by the barns.
 * @param {function(): number} r
 */
function yards(r) {
  for (const b of MAP.buildings) {
    if (b.claimed || !'hdy'.includes(b.k)) {
      continue;
    }
    const table = b.k === 'y' ? FARM : BACK;
    const D = b.door;
    for (const w of wallsOf(b)) {
      // the front wall belongs to the door
      if (w.len < 3 || (D && Math.abs(w.nrm[0] - D.nrm[0]) < 0.2 && Math.abs(w.nrm[1] - D.nrm[1]) < 0.2 && Math.hypot(...by(w, 0, 0).map((v, i) => v - D.A[i])) < D.len + 1)) {
        continue;
      }
      for (let k = Math.floor(w.len / 6); k >= 0; k--) {
        if (r() < 0.65) {
          backyard(w, table, r);
        }
      }
    }
  }
}

/**
 * How a thing by a wall turns: 'any' way, its x along the 'wall', its z
 * 'along' the wall, or its front facing out.
 * @param {string} how
 * @param {!Object} w
 * @param {function(): number} r
 * @return {number}
 */
function turnBy(how, w, r) {
  switch (how) {
    case 'any':
      return r() * TAU;
    case 'wall':
      return along(w.dir[0], w.dir[1]);
    case 'along':
      return facing(w.dir[0], w.dir[1]) + (r() < 0.5 ? Math.PI : 0);
  }
  return facing(w.nrm[0], w.nrm[1]);
}

/**
 * One thing by a wall, if it fits.
 * @param {!Object} w
 * @param {!Array<!Array>} table
 * @param {function(): number} r
 */
function backyard(w, table, r) {
  const [name, n, out, foot, how] = pick(table, r);
  const s = 1 + r() * (w.len - 2);
  const [x, y] = by(w, s, out);
  const turn = turnBy(how, w, r);
  const half = (HALF.find(([k]) => k === name) || [0, foot.half || 0])[1];
  const v = Math.floor(r() * n);
  if (name === 'ladder') {
    // check the foot, stand it at the wall
    const [fx, fy] = by(w, s, 0.7);
    if (fits(fx, fy, w.dir, 0.2, 0.35, 0.3)) {
      place('ladder', 0, x, y, turn);
      claim(fx, fy, 0.5);
    }
    return;
  }
  stand(name, v, x, y, turn, {...foot, half});
}

/**
 * The square: a maypole in the middle, benches round it, a wagon of
 * apples, barrels and crates by the stalls, a pump, flowers and lamps.
 * @param {function(): number} r
 */
function square(r) {
  const [mx, my] = SQUARE;
  const spots = [];
  for (let ring = 0; ring < 18; ring++) {
    for (let k = 0; k < Math.max(1, ring * 6); k++) {
      const a = (k / Math.max(1, ring * 6)) * TAU + ring;
      spots.push([mx + Math.cos(a) * ring * 1.6, my + Math.sin(a) * ring * 1.6]);
    }
  }
  let pole = null;
  for (const [x, y] of spots) {
    if (free(x, y, 1.2, 1) && !doorway(x, y, 1.2)) {
      place('maypole', 0, x, y, 0.3);
      claim(x, y, 1.6);
      fileTrunk(x, y, 0.7);
      pole = [x, y];
      break;
    }
  }
  if (pole) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.5;
      const x = pole[0] + Math.cos(a) * 3.2;
      const y = pole[1] + Math.sin(a) * 3.2;
      stand('bench', 0, x, y, facing(pole[0] - x, pole[1] - y), {r: 0.35, half: 0.75, gap: 0.3, solid: true});
    }
  }
  const wants = [
    ['carriage', 0, {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.5}],
    ['wagon', 1, {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.5}],
    ['pump', 0, {r: 0.7, solid: true, gap: 0.4}],
    ['barrelStack', 0, {r: 0.6, half: 0.7, solid: true}],
    ['barrelStack', 1, {r: 0.6, half: 0.8, solid: true}],
    ['crateStack', 1, {r: 0.6, half: 0.9, solid: true}],
    ['crateStack', 0, {r: 0.6, half: 0.5, solid: true}],
    ['appleCrates', 1, {r: 0.7, solid: true}],
    ['handcart', 2, {r: 1.0, solid: true}],
    ['picnic', 0, {r: 1.0, half: 0.6, solid: true}],
    ['flowerBox', 2, {r: 0.45}],
    ['flowerBox', 2, {r: 0.45}],
    ['flowerBox', 1, {r: 0.45}],
    ['grain', 1, {r: 0.9}],
    ['streetLamp', 1, {r: 0.4}],
    ['streetLamp', 1, {r: 0.4}],
    ['streetLamp', 1, {r: 0.4}],
  ];
  let i = 0;
  for (const [x, y] of spots.slice(30)) {
    if (i >= wants.length) {
      break;
    }
    const [name, v, foot] = wants[i];
    const t = nearestRoad(x, y);
    const turn = foot.z ? facing(y - t[1], t[0] - x) : facing(t[0] - x, t[1] - y) + (r() - 0.5) * 0.6;
    if (stand(name, v, x, y, turn, foot)) {
      i++;
    }
  }
}

/**
 * Along the village streets: benches, barrels and crates, carts, flowers.
 * @param {function(): number} r
 */
function streets(r) {
  const goods = [
    ['bench', 2, {r: 0.35, half: 0.75, solid: true}, 4],
    ['barrelStack', 2, {r: 0.6, half: 0.7, solid: true}, 3],
    ['crateStack', 2, {r: 0.6, half: 0.7, solid: true}, 3],
    ['handcart', 4, {r: 1.0, solid: true}, 3],
    ['flowerBox', 3, {r: 0.45}, 4],
    ['appleCrates', 2, {r: 0.7, solid: true}, 2],
    ['wagon', 3, {r: 1.3, half: 2.2, z: true, solid: true}, 1],
    ['milestone', 1, {r: 0.3}, 0],
  ].map(([n, v, f, w]) => [n, v, 0, f, '', w]);
  for (const road of MAP.roads.filter(rd => VILLAGE_WAYS.includes(rd.t))) {
    let next = 6 + r() * 10;
    let walked = 0;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      while (next < walked + len) {
        const s = next - walked;
        next += 8 + r() * 10;
        const side = r() < 0.5 ? 1 : -1;
        const nx = (-dy / len) * side;
        const ny = (dx / len) * side;
        const [name, n, , foot] = pick(goods, r);
        const off = road.w / 2 + 0.5 + foot.r + (name === 'wagon' ? 0.8 : 0);
        const x = road.p[i] + (dx * s) / len + nx * off;
        const y = road.p[i + 1] + (dy * s) / len + ny * off;
        if (!built(x, y)) {
          continue;
        }
        const turn = name === 'bench' ? facing(-nx, -ny) : foot.z ? facing(dx, dy) : along(dx, dy) + (r() - 0.5) * 0.5;
        stand(name, Math.floor(r() * n), x, y, turn, {...foot, gap: 0.3});
      }
      walked += len;
    }
  }
}

/**
 * The fields and meadows: scarecrows, round bales and haystacks, hives.
 * @param {function(): number} r
 */
function fields(r) {
  const crows = [];
  for (const [x, y] of pointsIn(['farm'], 300, r)) {
    if (crows.length > 40 || built(x, y) || crows.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 70)) {
      continue;
    }
    if (stand('scarecrow', crows.length % 2, x, y, r() * TAU, {r: 0.6, gap: 3, solid: true})) {
      crows.push([x, y]);
    }
  }
  for (const [cx, cy] of pointsIn(['meadow', 'farm'], 160, r)) {
    if (built(cx, cy) || Math.hypot(cx - SQUARE[0], cy - SQUARE[1]) > 1100) {
      continue;
    }
    const n = 2 + Math.floor(r() * 4);
    const hay = r() < 0.3;
    for (let k = 0; k < n; k++) {
      const x = cx + (r() - 0.5) * 16;
      const y = cy + (r() - 0.5) * 16;
      if (hay) {
        stand('haystack', Math.floor(r() * 2), x, y, r() * TAU, {r: 1.5, gap: 2, solid: true, scale: 0.8 + r() * 0.3});
      } else {
        stand('roundBale', r() < 0.75 ? 0 : 2, x, y, r() * TAU, {r: 0.9, half: 0.3, gap: 2, solid: true});
      }
    }
  }
  for (const [x, y] of pointsIn(['orchard', 'meadow'], 14, r)) {
    if (Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 800) {
      stand('beehives', 0, x, y, r() * TAU, {r: 0.9, half: 0.6, gap: 2, solid: true});
    }
  }
}

/**
 * By the ways out of the village: wayside crosses and shrines at the
 * crossings and here and there along the tracks, milestones along the
 * main roads, dry stone walls.
 * @param {function(): number} r
 */
function wayside(r) {
  const n = MAP.nodes;
  const links = new Map();
  for (let i = 0; i + 3 < MAP.edges.length; i += 4) {
    const [a, b] = [MAP.edges[i], MAP.edges[i + 1]];
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!links.has(p)) {
        links.set(p, []);
      }
      links.get(p).push(Math.atan2(n[2 * q + 1] - n[2 * p + 1], n[2 * q] - n[2 * p]));
    }
  }
  const holy = [];
  const room = (x, y, d) => !holy.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < d);
  let k = 0;
  for (const [p, ways] of links) {
    const x = n[2 * p];
    const y = n[2 * p + 1];
    if (ways.length < 3 || built(x, y) || !room(x, y, 140) || Math.hypot(x - SQUARE[0], y - SQUARE[1]) > 1100) {
      continue;
    }
    ways.sort((a, b) => a - b);
    let best = 0;
    let mid = 0;
    for (let j = 0; j < ways.length; j++) {
      const a = ways[j];
      const b = j + 1 < ways.length ? ways[j + 1] : ways[0] + TAU;
      if (b - a > best) {
        best = b - a;
        mid = (a + b) / 2;
      }
    }
    for (const d of [6, 7.5, 9]) {
      const sx = x + Math.cos(mid) * d;
      const sy = y + Math.sin(mid) * d;
      if (stand(k % 2 ? 'marterl' : 'wayCross', 0, sx, sy, facing(x - sx, y - sy), {r: 0.6, gap: 0.6, solid: true})) {
        holy.push([sx, sy]);
        k++;
        break;
      }
    }
  }
  for (const road of MAP.roads.filter(rd => TRACKS.includes(rd.t))) {
    let walked = 0;
    let shrine = 120 + r() * 200;
    let stone = 150 + r() * 200;
    let wall = 40 + r() * 80;
    let edge = 20 + r() * 60;
    const main = MAIN_WAYS.includes(road.t);
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      const spot = (s, side, off) => [road.p[i] + (dx * s) / len - (dy / len) * side * off, road.p[i + 1] + (dy * s) / len + (dx / len) * side * off];
      for (let s = 0; s < len; s += 2) {
        walked += 2;
        const side = r() < 0.5 ? 1 : -1;
        if (walked > shrine) {
          shrine = walked + 220 + r() * 300;
          const [x, y] = spot(s, side, road.w / 2 + 2);
          if (!built(x, y) && room(x, y, 120) && Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 1200) {
            if (stand(r() < 0.5 ? 'marterl' : 'wayCross', 0, x, y, facing(dy * side, -dx * side), {r: 0.6, gap: 0.5, solid: true})) {
              holy.push([x, y]);
            }
          }
        }
        if (main && walked > stone) {
          stone = walked + 300 + r() * 150;
          const [x, y] = spot(s, side, road.w / 2 + 1);
          if (!built(x, y)) {
            stand('milestone', 0, x, y, facing(dy * side, -dx * side), {r: 0.35, gap: 0.3});
          }
        }
        if (!main && walked > edge) {
          edge = walked + 40 + r() * 90;
          const [name, n, , foot] = pick(EDGE, r);
          const [x, y] = spot(s, side, road.w / 2 + 1.5 + foot.r);
          if (!built(x, y) && Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 1100) {
            stand(name, Math.floor(r() * n), x, y, (foot.z ? facing(dx, dy) : along(dx, dy)) + (r() - 0.5) * 0.3, {...foot, gap: 0.5});
          }
        }
        if (!main && walked > wall) {
          wall = walked + 50 + r() * 120;
          const [x, y] = spot(s, side, road.w / 2 + 1.6);
          const d = Math.hypot(x - SQUARE[0], y - SQUARE[1]);
          if (!built(x, y) && d < 800 && d > 250) {
            stand('stoneWall', Math.floor(r() * 2), x, y, along(dx, dy) + (r() - 0.5) * 0.1, {r: 0.45, half: 2.5, gap: 0.5, solid: true});
          }
        }
      }
    }
  }
}

/**
 * By the pond: a bench looking out over the water, barrels, crates and a
 * hand cart.
 * @param {function(): number} r
 */
function pond(r) {
  const [px, py] = POI.pond;
  const wants = [['bench', 1, {r: 0.4, half: 0.8, solid: true}], ['barrelStack', 1, {r: 0.6, half: 0.8, solid: true}], ['crateStack', 0, {r: 0.6, half: 0.5, solid: true}], ['handcart', 3, {r: 1.0, solid: true}], ['bench', 0, {r: 0.35, half: 0.75, solid: true}]];
  let i = 0;
  for (let d = 10; d < 40 && i < wants.length; d += 2.5) {
    for (let k = 0; k < 16 && i < wants.length; k++) {
      const a = (k / 16) * TAU + d;
      const x = px + Math.cos(a) * d;
      const y = py + Math.sin(a) * d;
      const [name, v, foot] = wants[i];
      if (stand(name, v, x, y, facing(px - x, py - y) + (name === 'bench' ? 0 : r() * 0.6), {...foot, gap: 0.6})) {
        i++;
      }
    }
  }
}

/**
 * Dresses the village and the land round it.
 * @param {function(): number} r
 */
export function dress(r) {
  fileDoors();
  shopSigns();
  coaches();
  square(r);
  fronts(r);
  pond(r);
  yards(r);
  streets(r);
  fields(r);
  wayside(r);
}
