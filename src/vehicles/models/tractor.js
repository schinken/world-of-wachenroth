import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, bar, box, face, lathe, prism, tint, tube} from '../vehicle-kit.js';
import {IRON, SHINE, fender, frame, headLamp, plaque, seat, stack, steering} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

// Tractor paints: body, wheels, canopy; the first is the Lagerhaus's.
const TRACTORS = [
  ['#3a8a3c', '#c03020', '#d8c8a0'],
  ['#3a8a3c', '#c03020', '#a8b890'],
  ['#c8501c', '#3a3430', '#d8c8a0'],
];

/**
 * A steam tractor, a "Bulldog": a boiler barrel on big wheels, the driving
 * wheels huge and cleated, a flywheel at the side and a canopy.
 * @param {number} k Which paint; the first carries the Lagerhaus's sign.
 * @return {!Object}
 */
export function tractor(k) {
  const b = bag();
  const [body, wheels, roof] = TRACTORS[k];
  const c = tint(body);
  frame(b, -1.55, 1.75, 0.5, 0.38);
  // the boiler barrel and its smokebox with the round door in front
  tube(
    b,
    [
      [-0.75, 1.3, 0],
      [1.45, 1.3, 0],
    ],
    [0.52, 0.52],
    12,
    T.PAINT,
    c,
    null,
  );
  for (const x of [-0.6, 0.35, 1.3]) {
    tube(
      b,
      [
        [x, 1.3, 0],
        [x + 0.1, 1.3, 0],
      ],
      [0.55, 0.55],
      12,
      T.BRASS,
      SHINE,
    );
  }
  tube(
    b,
    [
      [1.45, 1.3, 0],
      [1.9, 1.3, 0],
    ],
    [0.56, 0.56],
    12,
    T.SOOT,
    WHITE,
    T.BOILER,
  );
  box(b, at(1.65, 0.5, 0), 0.5, 0.35, 0.9, T.IRON, IRON);
  stack(b, 1.68, 1.75, 0, 1.25, 0.15);
  // the cylinder on top, with a brass dome
  box(b, at(0.95, 1.72, 0), 0.8, 0.32, 0.5, T.IRON, IRON);
  lathe(
    b,
    at(0.15, 1.75, 0),
    [
      [0.2, 0],
      [0.2, 0.15],
      [0.14, 0.28],
      [0.001, 0.32],
    ],
    8,
    T.BRASS,
  );
  // the firebox at the back, glowing through its grille
  box(b, at(-1.05, 0.45, 0), 0.65, 1.3, 0.95, T.PAINT, c);
  face(
    b,
    [
      [-1.38, 0.6, 0.3],
      [-1.38, 0.6, -0.3],
      [-1.38, 1.0, -0.3],
      [-1.38, 1.0, 0.3],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // the driver's footplate, seat and wheel
  box(b, at(-1.55, 0.55, 0), 0.5, 0.12, 1.2, T.PLANKS);
  seat(b, -1.2, 1.75, 0, 0.6);
  box(b, at(-1.2, 1.4, 0), 0.3, 0.36, 0.3, T.IRON, IRON);
  steering(b, -0.75, 1.6, -0.2, 0.5);
  // canopy on four posts, high enough for an orc on the seat
  for (const x of [-1.7, 1.25]) {
    for (const s of [-1, 1]) {
      bar(b, [x, x < 0 ? 0.6 : 1.7, s * 0.62], [x, 3.43, s * 0.62], 0.04, T.IRON, IRON, 5);
    }
  }
  prism(
    b,
    at(-0.2, 0, 0, Math.PI / 2),
    [
      [-0.85, 3.4],
      [0.85, 3.4],
      [0.85, 3.48],
      [0, 3.63],
      [-0.85, 3.48],
    ],
    3.3,
    T.CANVAS,
    tint(roof),
    T.CANVAS,
    tint(roof, 0.75),
  );
  // great fenders over the driving wheels, a toolbox on each
  for (const s of [-1, 1]) {
    fender(b, -0.95, s * 0.98, 0.95, 0.5, c, 0.2, Math.PI - 0.3);
    box(b, at(-0.9, 1.92, s * 0.98), 0.6, 0.18, 0.4, T.PLANKS);
  }
  // the hook at the back
  bar(b, [-1.6, 0.6, 0], [-2.0, 0.6, 0], 0.05, T.IRON, IRON);
  tube(
    b,
    [
      [-2.0, 0.6, -0.08],
      [-2.0, 0.6, 0.08],
    ],
    [0.1, 0.1],
    6,
    T.IRON,
    IRON,
  );
  headLamp(b, 1.95, 1.95, -0.3, 0.12);
  // a sign of the Lagerhaus on the barrel's sides
  if (k === 0) {
    plaque(b, 0.4, 1.0, 0.53, 0.7, 0.55, T.SIGN_L);
    plaque(b, 0.4, 1.0, -0.53, 0.7, 0.55, T.SIGN_L);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.35, -0.75, 0.5, 0.22, wheels, 'spoke', true),
      wheelPart(1.35, 0.75, 0.5, 0.22, wheels, 'spoke', true),
      wheelPart(-0.95, -0.98, 0.95, 0.45, wheels, 'cleat'),
      wheelPart(-0.95, 0.98, 0.95, 0.45, wheels, 'cleat'),
      {key: `wheel:0.55:0.1:${wheels}:fly`, at: [0.2, 1.25, 0.72], turn: 0, lean: 0, spin: 'road', rate: -3, steer: false, r: 0.55},
    ],
    stacks: [[1.68, 3.05, 0]],
    len: 4.0,
    wid: 2.3,
    hook: [-2.0, 0.6],
  };
}
