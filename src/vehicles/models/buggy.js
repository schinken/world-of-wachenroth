import {rng} from '../../world-math.js';
import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, bar, box, face, isLow, prism, put, tint, tube} from '../vehicle-kit.js';
import {IRON, boilerUp, fender, frame, headLamp, seat, stack, steering} from '../vehicle-parts.js';
import {wheelBag, wheelPart} from '../wheels.js';

/**
 * A dwarf's steam buggy: a riveted tub with a leather bench, a brass
 * boiler at the back and a crowned stack.
 * @param {string} color
 * @param {number} seed
 * @return {!Object}
 */
export function buggy(color, seed) {
  const b = bag();
  const c = tint(color);
  const r = rng(seed);
  frame(b, -1.35, 1.35, 0.36, 0.42);
  // the tub, side on: a long nose, the dip of the seat, the boiler deck
  const outline = [
    [-1.45, 0.52],
    [1.3, 0.52],
    [1.62, 0.66],
    [1.62, 0.86],
    [1.4, 1.0],
    [0.45, 1.06],
    [0.3, 0.92],
    [-0.62, 0.92],
    [-0.7, 1.0],
    [-1.45, 1.0],
  ];
  prism(b, at(0, 0, 0), outline, 1.24, T.PAINT, c, T.PAINT, c);
  // a brass band along the sides and a strip down the nose
  for (const s of [-1, 1]) {
    box(b, at(-0.05, 0.78, s * 0.63), 2.8, 0.07, 0.04, T.BRASS);
  }
  box(b, at(1.0, 1.04, 0), 0.9, 0.04, 0.12, T.BRASS);
  // a riveted ram on the nose
  prism(
    b,
    at(1.62, 0, 0),
    [
      [0, 0.5],
      [0.15, 0.55],
      [0.17, 0.76],
      [0, 0.82],
    ],
    1.0,
    T.IRON,
    IRON,
  );
  for (const z of [-0.42, 0.42]) {
    headLamp(b, 1.62, 1.0, z, 0.13);
  }
  seat(b, -0.1, 0.92, 0, 1.0);
  steering(b, 0.35, 0.95, -0.28, 0.42);
  boilerUp(b, -1.05, 1.0, 0, 0.36, 0.62, T.PAINT, c);
  stack(b, -1.05, 1.86, 0, 0.75, 0.1);
  // a little firebox door glowing at the back
  face(
    b,
    [
      [-1.46, 0.6, 0.26],
      [-1.46, 0.6, -0.26],
      [-1.46, 0.88, -0.26],
      [-1.46, 0.88, 0.26],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // brass pipes from the boiler along both sides to the front
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [-1.05, 1.15, s * 0.3],
        [-0.8, 0.98, s * 0.66],
        [0.4, 0.98, s * 0.66],
        [1.3, 0.72, s * 0.66],
      ],
      [0.045, 0.045, 0.045, 0.045],
      5,
      T.BRASS,
    );
  }
  for (const [x, rr] of [
    [1.05, 0.42],
    [-0.95, 0.5],
  ]) {
    for (const s of [-1, 1]) {
      fender(b, x, s * 0.8, rr, 0.32, c);
    }
  }
  // some have a folded hood behind the seat, some a spare wheel
  const extra = seed % 3;
  if (extra === 1) {
    prism(
      b,
      at(0, 0, 0),
      [
        [-0.72, 0.95],
        [-0.25, 0.95],
        [-0.32, 1.35],
        [-0.5, 1.5],
        [-0.7, 1.42],
      ],
      1.22,
      T.CANVAS,
      tint('#5a4632'),
      T.CANVAS,
      tint('#6a5440'),
    );
  } else if (extra === 2 && !isLow()) {
    put(b, wheelBag(0.42, 0.16, '#e8c870', 'spoke'), at(-1.62, 0.95, 0, Math.PI / 2));
  }
  // a whistle and a pennant on the stack's side
  if (r() < 0.6) {
    bar(b, [-1.25, 1.6, 0.22], [-1.25, 2.3, 0.22], 0.02, T.IRON, IRON);
    face(
      b,
      [
        [-1.25, 2.3, 0.22],
        [-1.25, 2.1, 0.22],
        [-0.85, 2.18, 0.22],
        [-0.85, 2.22, 0.22],
      ],
      T.CANVAS,
      tint(r() < 0.5 ? '#c0302a' : '#e8c040'),
    );
  }
  return {
    body: b,
    parts: [
      wheelPart(1.05, -0.8, 0.42, 0.2, '#e8c870', 'spoke', true),
      wheelPart(1.05, 0.8, 0.42, 0.2, '#e8c870', 'spoke', true),
      wheelPart(-0.95, -0.8, 0.5, 0.24, '#e8c870'),
      wheelPart(-0.95, 0.8, 0.5, 0.24, '#e8c870'),
    ],
    stacks: [[-1.05, 2.7, 0]],
    len: 3.4,
    wid: 1.9,
    hook: null,
  };
}
