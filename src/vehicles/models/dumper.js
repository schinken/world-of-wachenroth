import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, blob, box, face, prism, tint} from '../vehicle-kit.js';
import {IRON, boilerUp, frame, plaque, seat, stack, steering} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

/**
 * A little site dumper: a tipping skip over big front wheels, the driver
 * behind it, a boiler at the back.
 * @return {!Object}
 */
export function dumper() {
  const b = bag();
  const c = tint('#d8a020');
  frame(b, -1.3, 1.2, 0.45, 0.35);
  // the skip, full of gravel
  prism(
    b,
    at(0.75, 0, 0),
    [
      [-0.55, 0.85],
      [0.35, 0.85],
      [0.95, 1.55],
      [-0.65, 1.6],
    ],
    1.6,
    T.PAINT,
    c,
    T.PAINT,
    tint('#b88418'),
  );
  blob(b, at(0.75, 1.55, 0, 0, [0.75, 0.25, 0.7]), 1, 0.15, 21, T.GRAVEL);
  box(b, at(-0.45, 0.55, 0), 0.9, 0.35, 1.1, T.PAINT, c);
  seat(b, -0.5, 0.9, 0, 0.6);
  steering(b, 0.0, 0.9, 0, 0.45);
  boilerUp(b, -1.05, 0.6, 0, 0.32, 0.7, T.IRON, IRON);
  stack(b, -1.05, 1.55, 0, 0.7, 0.09);
  face(
    b,
    [
      [-1.38, 0.62, 0.18],
      [-1.38, 0.62, -0.18],
      [-1.38, 0.9, -0.18],
      [-1.38, 0.9, 0.18],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  plaque(b, -0.45, 0.58, 0.56, 0.5, 0.3, T.SIGN_R);
  plaque(b, -0.45, 0.58, -0.56, 0.5, 0.3, T.SIGN_R);
  return {
    body: b,
    parts: [
      wheelPart(0.7, -0.8, 0.58, 0.32, '#d8a020', 'cleat'),
      wheelPart(0.7, 0.8, 0.58, 0.32, '#d8a020', 'cleat'),
      wheelPart(-0.95, -0.7, 0.42, 0.24, '#d8a020', 'spoke', true),
      wheelPart(-0.95, 0.7, 0.42, 0.24, '#d8a020', 'spoke', true),
    ],
    stacks: [[-1.05, 2.25, 0]],
    len: 2.9,
    wid: 1.9,
    hook: null,
  };
}
