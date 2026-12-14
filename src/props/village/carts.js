import {T} from '../prop-textures.js';
import {rng} from '../../world-math.js';
import {WHITE, at, bag, beam, blob, box, crate, face, isLow, lantern, lathe, log, put, sack, sweep, tint} from '../prop-kit.js';
import {gable, basket, appleCrate, hayfork} from './parts.js';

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
 * A wagon on four solid wheels with a shaft, by variant covered with a
 * canvas tilt, loaded with apples and crates, or with hay.
 * @param {!Object} b
 * @param {number} v
 * @param {number} seed
 */
export function wagon(b, v, seed) {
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
      face(
        b,
        [
          [x0, y1, z0],
          [x0, y1, z1],
          [x1, y2, z1],
          [x1, y2, z0],
        ],
        [
          [u, 0],
          [u, (z1 - z0) / 1.6],
          [u + du, (z1 - z0) / 1.6],
          [u + du, 0],
        ],
        T.CANVAS,
      );
      // the back, drawn together; the front, open and dark inside
      face(
        b,
        [
          [0, y0 + 0.25, z0 - 0.06],
          [x0, y1, z0],
          [x1, y2, z0],
          [x1, y2, z0],
        ],
        [
          [0.5, 0.5],
          [0, 1],
          [1, 1],
          [1, 1],
        ],
        T.CANVAS,
      );
      face(
        b,
        [
          [0, y0 + 0.2, z1 - 0.3],
          [x0, y1, z1 - 0.02],
          [x1, y2, z1 - 0.02],
          [x1, y2, z1 - 0.02],
        ],
        [
          [0.5, 0.5],
          [0, 1],
          [1, 1],
          [1, 1],
        ],
        T.CANVAS,
        tint('#3a2a1a', 0.5),
      );
      u += du;
    }
    for (const z of [z0 + 0.02, 0, z1 + 0.02]) {
      sweep(
        b,
        arch.map(([x, yy]) => [x * 1.03, yy + 0.02, z]),
        arch.map(() => 0.045),
        4,
        T.BOARD,
      );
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
export function carriage(b, v) {
  const paint = tint(v ? '#3a5a3a' : '#7a2a20', 1.2);
  const trim = tint('#d8b050');
  for (const s of [-1, 1]) {
    beam(b, [s * 0.45, 0.85, -1.7], [s * 0.45, 0.85, 1.7], 0.12, 0.12, T.BOARD, tint('#4a3020'));
    disc(b, s * 0.88, 0.78, -1.1, 0.78, 0.12);
    disc(b, s * 0.82, 0.55, 1.15, 0.55, 0.12);
    // springs under the cabin
    for (const z of [-0.9, 0.6]) {
      sweep(
        b,
        [
          [s * 0.45, 0.9, z - 0.2],
          [s * 0.45, 1.02, z],
          [s * 0.45, 0.9, z + 0.2],
        ],
        [0.03, 0.03, 0.03],
        4,
        T.IRON,
      );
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
    for (const [z0, z1] of [
      [-1.0, -0.6],
      [0.1, 0.5],
    ]) {
      const [a, e] = s > 0 ? [z1, z0] : [z0, z1];
      face(
        b,
        [
          [x, 1.6, a],
          [x, 1.6, e],
          [x, 2.1, e],
          [x, 2.1, a],
        ],
        [
          [0, 1],
          [1, 1],
          [1, 0],
          [0, 0],
        ],
        T.IRON,
        tint('#1a2030', 0.7),
      );
    }
    const [a, e] = s > 0 ? [0.0, -0.5] : [-0.5, 0.0];
    face(
      b,
      [
        [x * 1.01, 1.0, a],
        [x * 1.01, 1.0, e],
        [x * 1.01, 2.15, e],
        [x * 1.01, 2.15, a],
      ],
      [
        [0, 1],
        [0.5, 1],
        [0.5, 0],
        [0, 0],
      ],
      T.PLANKS,
      tint(v ? '#2a4a2a' : '#5a1a14', 1.2),
    );
    face(
      b,
      [
        [x * 1.02, 1.62, a - s * 0.08],
        [x * 1.02, 1.62, e + s * 0.08],
        [x * 1.02, 2.05, e + s * 0.08],
        [x * 1.02, 2.05, a - s * 0.08],
      ],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
      T.IRON,
      tint('#1a2030', 0.7),
    );
    box(b, at(x * 1.04, 1.4, -0.4), 0.04, 0.04, 0.12, T.BRASS, trim);
    lantern(b, at(s * 0.8, 1.95, 0.62, 0, 0.7), '#ffc860');
  }
  // the back window and the driver's bench in front
  face(
    b,
    [
      [0.35, 1.65, -1.155],
      [-0.35, 1.65, -1.155],
      [-0.35, 2.05, -1.155],
      [0.35, 2.05, -1.155],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
    T.IRON,
    tint('#1a2030', 0.7),
  );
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
export function brokenCart(b, seed) {
  const r = rng(seed);
  const c = bag();
  box(c, at(0, 0, 0), 1.5, 0.1, 2.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(c, at(s * 0.71, 0.1, 0), 0.08, 0.4, 2.4, T.PLANKS);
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
export function handcart(b, v, seed) {
  const r = rng(seed);
  const y = 0.55;
  box(b, at(0, y, 0), 0.95, 0.07, 1.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(s * 0.45, y + 0.07, 0), 0.05, 0.3, 1.4, T.BOARD);
    box(b, at(0, y + 0.07, s * 0.68), 0.95, 0.3, 0.05, T.BOARD);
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
        lathe(
          b,
          at(-0.2 + (k % 2) * 0.4, top, -0.4 + k * 0.28, r()),
          [
            [0.02, 0],
            [0.2, 0.04],
            [0.26, 0.13],
            [0.2, 0.24],
            [0.05, 0.27],
          ],
          7,
          T.PUMPKIN,
        );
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
        lathe(
          b,
          at(x, top, z),
          [
            [0.14, 0],
            [0.15, 0.4],
            [0.07, 0.5],
            [0.06, 0.58],
            [0.08, 0.6],
          ],
          7,
          T.IRON,
          tint('#c8ccd0', 1.4),
          T.IRON,
        );
      }
  }
}

/**
 * A wheelbarrow: a tray of planks over one wheel, handles and legs.
 * @param {!Object} b
 * @param {number} v With a load of firewood.
 */
export function wheelbarrow(b, v) {
  const y = 0.38;
  const tray = [
    [-0.3, 0.45],
    [0.3, 0.45],
    [0.42, -0.5],
    [-0.42, -0.5],
  ];
  // bottom, sides flaring out to a rim
  face(
    b,
    tray.map(([x, z]) => [x, y, z]),
    [
      [0, 0],
      [0.6, 0],
      [0.84, 0.95],
      [0, 0.95],
    ],
    T.PLANKS,
  );
  for (let k = 0; k < 4; k++) {
    const [x0, z0] = tray[k];
    const [x1, z1] = tray[(k + 1) % 4];
    const f = 1.35;
    face(
      b,
      [
        [x0, y, z0],
        [x1, y, z1],
        [x1 * f, y + 0.32, z1 * 1.15],
        [x0 * f, y + 0.32, z0 * 1.15],
      ],
      [
        [0, 0],
        [1, 0],
        [1, 0.3],
        [0, 0.3],
      ],
      T.PLANKS,
    );
  }
  disc(b, 0, 0.22, 0.72, 0.22, 0.09);
  for (const s of [-1, 1]) {
    beam(b, [s * 0.08, 0.22, 0.75], [s * 0.36, 0.55, -1.15], 0.05, 0.05, T.BOARD);
    beam(b, [s * 0.32, 0.42, -0.45], [s * 0.34, 0, -0.5], 0.05, 0.05, T.BOARD);
  }
  if (v) {
    for (let k = 0; k < 5; k++) {
      log(
        b,
        [-0.25 + k * 0.12, y + 0.12 + (k % 2) * 0.12, -0.5],
        [-0.25 + k * 0.12, y + 0.1 + (k % 2) * 0.12, 0.45],
        0.07,
        0.07,
        T.BARK,
        WHITE,
        5,
      );
    }
  } else {
    blob(b, at(0, y + 0.08, 0, 0, [0.34, 0.12, 0.45]), 0, 0.04, 3, T.STRAW);
  }
}
