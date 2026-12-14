import {T} from './vehicle-textures.js';
import {TAU, WHITE, at, bar, box, face, isLow, lathe, prism, tint, tube} from './vehicle-kit.js';

export const IRON = tint('#8a8a90');
export const DARK = tint('#5a5658');
// Thin brass rings catch the dark end of the brass tile; lift them.
export const SHINE = [1.5, 1.35, 1.1];

/**
 * A smoke stack with a flared, crowned top, standing at x, y, z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} h
 * @param {number} r
 * @param {number=} tile
 */
export function stack(b, x, y, z, h, r, tile = T.SOOT) {
  lathe(
    b,
    at(x, y, z),
    [
      [r * 1.15, 0],
      [r, 0.12],
      [r, h * 0.8],
      [r * 1.9, h * 0.96],
      [r * 1.7, h],
    ],
    8,
    tile,
    WHITE,
    T.SOOT,
  );
  lathe(
    b,
    at(x, y + h * 0.3, z),
    [
      [r * 1.12, 0],
      [r * 1.12, 0.08],
    ],
    8,
    T.BRASS,
    SHINE,
  );
  if (!isLow()) {
    // the crown's points
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      tube(
        b,
        [
          [x + Math.cos(a) * r * 1.75, y + h, z + Math.sin(a) * r * 1.75],
          [x + Math.cos(a) * r * 1.95, y + h + r * 0.8, z + Math.sin(a) * r * 1.95],
        ],
        [r * 0.25, 0],
        4,
        T.SOOT,
      );
    }
  }
}

/**
 * An upright boiler with brass bands and a domed top.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} z
 * @param {number} r
 * @param {number} h
 * @param {number} tile
 * @param {!Array<number>} c
 */
export function boilerUp(b, x, y, z, r, h, tile, c) {
  lathe(
    b,
    at(x, y, z),
    [
      [r, 0],
      [r, h],
      [r * 0.85, h + r * 0.35],
      [r * 0.45, h + r * 0.6],
      [0.001, h + r * 0.66],
    ],
    10,
    tile,
    c,
  );
  for (const f of [0.15, 0.55, 0.92]) {
    lathe(
      b,
      at(x, y + h * f, z),
      [
        [r * 1.04, 0],
        [r * 1.04, 0.09],
      ],
      8,
      T.BRASS,
      SHINE,
    );
  }
}

/**
 * A round brass head lamp looking forward (+x), glowing.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} r
 */
export function headLamp(b, x, y, z, r) {
  tube(
    b,
    [
      [x - r * 1.2, y, z],
      [x, y, z],
    ],
    [r * 0.7, r],
    8,
    T.BRASS,
    WHITE,
    null,
  );
  tube(
    b,
    [
      [x, y, z],
      [x + 0.02, y, z],
    ],
    [r, r],
    8,
    T.BRASS,
    WHITE,
    T.LAMP,
    0.9,
  );
}

/**
 * A mudguard arching over a wheel at x, z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} z
 * @param {number} r Wheel radius.
 * @param {number} w Width.
 * @param {!Array<number>} c
 * @param {number=} from Start angle from the front.
 * @param {number=} to End angle.
 */
export function fender(b, x, z, r, w, c, from = 0.25, to = Math.PI - 0.15) {
  const n = isLow() ? 3 : 6;
  const rr = r + 0.1;
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const a = from + ((to - from) * k) / n;
    pts.push([x + Math.cos(a) * rr, r + Math.sin(a) * rr]);
  }
  for (let k = 0; k < n; k++) {
    const [x0, y0] = pts[k];
    const [x1, y1] = pts[k + 1];
    face(
      b,
      [
        [x0, y0, z - w / 2],
        [x1, y1, z - w / 2],
        [x1, y1, z + w / 2],
        [x0, y0, z + w / 2],
      ],
      T.PAINT,
      c,
    );
  }
  // a brass edge along the outside
  if (!isLow()) {
    tube(
      b,
      pts.map(([px, py]) => [px, py + 0.01, z + (Math.sign(z || 1) * w) / 2]),
      pts.map(() => 0.03),
      4,
      T.BRASS,
    );
  }
}

/**
 * A leather seat with a back, facing +x.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w Width along z.
 */
export function seat(b, x, y, z, w) {
  // where the hero sits when he rides it
  b.seat = [x, y + 0.16, z];
  box(b, at(x, y, z), 0.5, 0.16, w, T.LEATHER);
  box(b, at(x - 0.25, y + 0.05, z, 0, 1, 0, 0.18), 0.12, 0.55, w, T.LEATHER);
}

/**
 * A steering column and wheel for a driver sitting at x, z, facing +x.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Foot of the column.
 * @param {number} z
 * @param {number} h
 */
export function steering(b, x, y, z, h) {
  bar(b, [x, y, z], [x - 0.2, y + h, z], 0.03, T.IRON, IRON);
  tube(
    b,
    [
      [x - 0.26, y + h - 0.03, z],
      [x - 0.14, y + h + 0.03, z],
    ],
    [0.2, 0.2],
    10,
    T.BRASS,
    WHITE,
    null,
  );
}

/**
 * A chassis frame: two side beams and cross beams, from x0 to x1.
 * @param {!Object} b
 * @param {number} x0
 * @param {number} x1
 * @param {number} y
 * @param {number} half Half the distance between the beams.
 */
export function frame(b, x0, x1, y, half) {
  for (const s of [-1, 1]) {
    box(b, at((x0 + x1) / 2, y, s * half), x1 - x0, 0.2, 0.14, T.IRON, IRON);
  }
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    box(b, at(x, y + 0.02, 0), 0.14, 0.16, half * 2, T.IRON, IRON);
  }
}

/**
 * A plate with a picture on both sides, standing along x at side z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Bottom.
 * @param {number} z
 * @param {number} w
 * @param {number} h
 * @param {number} tile
 */
export function plaque(b, x, y, z, w, h, tile) {
  const s = Math.sign(z) || 1;
  const zz = z + s * 0.012;
  const p = [
    [x - w / 2, y, zz],
    [x + w / 2, y, zz],
    [x + w / 2, y + h, zz],
    [x - w / 2, y + h, zz],
  ];
  // seen from outside the picture reads left to right
  face(b, s > 0 ? p : [p[1], p[0], p[3], p[2]], tile);
}

/**
 * A board with a picture on its front, facing +x, standing on posts.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Bottom.
 * @param {number} w Width along z.
 * @param {number} h
 * @param {number} tile
 */
export function board(b, x, y, w, h, tile) {
  box(b, at(x - 0.04, y - 0.02, 0), 0.06, h + 0.04, w + 0.04, T.PLANKS);
  face(
    b,
    [
      [x, y, w / 2],
      [x, y, -w / 2],
      [x, y + h, -w / 2],
      [x, y + h, w / 2],
    ],
    tile,
  );
  for (const s of [-1, 1]) {
    bar(b, [x - 0.05, y - 0.3, s * w * 0.35], [x - 0.05, y + 0.05, s * w * 0.35], 0.03, T.IRON, IRON, 4);
  }
}

/**
 * The cab of a steam waggon, its boiler standing upright in the front, the
 * stack through the roof. From x0 forward 1.55 m.
 * @param {!Object} b
 * @param {number} x0
 * @param {!Array<number>} c
 * @param {number} sign Tile of the plates on the doors.
 */
export function cab(b, x0, c, sign, top = null) {
  const x1 = x0 + 1.55;
  // the boiler front: a rounded nose
  prism(
    b,
    at(0, 0, 0),
    [
      [x1 - 0.55, 0.75],
      [x1 + 0.05, 0.75],
      [x1 + 0.1, 1.5],
      [x1 - 0.05, 1.75],
      [x1 - 0.55, 1.75],
    ],
    2.0,
    T.PAINT,
    c,
  );
  face(
    b,
    [
      [x1 + 0.111, 0.85, 0.45],
      [x1 + 0.111, 0.85, -0.45],
      [x1 + 0.111, 1.3, -0.45],
      [x1 + 0.111, 1.3, 0.45],
    ],
    T.GRILLE,
    WHITE,
    0.6,
  );
  boilerUp(b, x1 - 0.55, 1.75, 0, 0.42, 0.7, T.BRASS, WHITE);
  // walls: low doors at the sides with the plates, posts, the back wall
  for (const s of [-1, 1]) {
    box(b, at(x0 + 0.5, 0.75, s * 0.96), 1.0, 0.85, 0.08, T.PAINT, c);
    plaque(b, x0 + 0.5, 0.88, s * 1.0, 0.75, 0.55, sign);
    for (const x of [x0 + 0.05, x1 - 0.1]) {
      bar(b, [x, 1.6, s * 0.95], [x, 2.65, s * 0.95], 0.05, T.IRON, IRON, 5);
    }
  }
  box(b, at(x0, 0.75, 0), 0.1, 1.95, 2.0, T.PAINT, c);
  // the roof, its eaves curling up a little
  prism(
    b,
    at(x0 + 0.7, 0, 0, Math.PI / 2),
    [
      [-1.15, 2.62],
      [1.15, 2.62],
      [1.2, 2.72],
      [0.6, 2.82],
      [-0.6, 2.82],
      [-1.2, 2.72],
    ],
    1.95,
    T.IRON,
    IRON,
    T.PAINT,
    c.map(v => v * 0.75),
  );
  stack(b, x1 - 0.55, 2.5, 0, 1.3, 0.14);
  if (top !== null) {
    board(b, x1 - 0.02, 2.95, 1.9, 0.46, top);
  }
  seat(b, x0 + 0.45, 1.05, 0.25, 1.0);
  steering(b, x0 + 0.95, 0.9, -0.5, 0.75);
  box(b, at(x0 + 0.8, 0.7, 0), 1.6, 0.08, 1.9, T.PLANKS);
  for (const s of [-1, 1]) {
    headLamp(b, x1 + 0.1, 1.85, s * 0.7, 0.13);
  }
}
