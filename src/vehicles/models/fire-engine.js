import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, bar, box, face, lathe, tint, tube} from '../vehicle-kit.js';
import {IRON, board, boilerUp, fender, frame, headLamp, plaque, seat, stack, steering} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

/**
 * The fire brigade's steam pump wagon: red, a tall brass boiler and pump at
 * the back, a hose reel, a ladder along the side, a bell up front.
 * @return {!Object}
 */
export function fireEngine() {
  const b = bag();
  const c = tint('#c0241c');
  frame(b, -2.4, 2.3, 0.6, 0.45);
  // the body with a gold stripe and the brigade's plates
  box(b, at(0.1, 0.75, 0), 2.5, 0.85, 1.6, T.PAINT, c);
  box(b, at(0.1, 1.12, 0), 2.54, 0.08, 1.64, T.BRASS);
  plaque(b, 0.1, 0.82, 0.8, 1.0, 0.62, T.SIGN_F);
  plaque(b, 0.1, 0.82, -0.8, 1.0, 0.62, T.SIGN_F);
  // the hose reel on top
  tube(
    b,
    [
      [0.55, 2.05, -0.7],
      [0.55, 2.05, 0.7],
    ],
    [0.42, 0.42],
    12,
    T.HOSE,
    WHITE,
    null,
  );
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0.55, 2.05, s * 0.7],
        [0.55, 2.05, s * 0.76],
      ],
      [0.55, 0.55],
      12,
      T.PAINT,
      c,
      T.WHEEL,
    );
    bar(b, [0.3, 1.6, s * 0.72], [0.55, 2.05, s * 0.72], 0.04, T.IRON, IRON);
    bar(b, [0.8, 1.6, s * 0.72], [0.55, 2.05, s * 0.72], 0.04, T.IRON, IRON);
  }
  // the driver's bench and dashboard up front
  box(b, at(1.85, 0.75, 0), 0.9, 0.35, 1.7, T.PAINT, c);
  seat(b, 1.75, 1.1, 0, 1.4);
  box(b, at(2.3, 1.1, 0), 0.08, 0.35, 1.5, T.PLANKS);
  steering(b, 2.15, 1.1, -0.4, 0.45);
  for (const s of [-1, 1]) {
    headLamp(b, 2.45, 1.4, s * 0.62, 0.15);
  }
  board(b, 2.32, 1.95, 1.6, 0.4, T.BOARD_F);
  // the bell on a bracket
  bar(b, [2.3, 1.45, 0.3], [2.3, 1.85, 0.3], 0.03, T.BRASS);
  lathe(
    b,
    at(2.3, 1.55, 0.3),
    [
      [0.2, 0],
      [0.18, 0.06],
      [0.12, 0.2],
      [0.09, 0.3],
      [0.001, 0.32],
    ],
    10,
    T.BRASS,
  );
  // boiler and pump at the back
  box(b, at(-1.65, 0.75, 0), 1.4, 0.12, 1.7, T.PLANKS);
  boilerUp(b, -1.9, 0.85, 0, 0.45, 1.35, T.BRASS, WHITE);
  stack(b, -1.9, 2.75, 0, 0.7, 0.15, T.BRASS);
  lathe(
    b,
    at(-1.1, 0.85, 0),
    [
      [0.2, 0],
      [0.2, 0.4],
      [0.28, 0.55],
      [0.3, 0.8],
      [0.22, 1.0],
      [0.1, 1.08],
      [0.001, 1.1],
    ],
    10,
    T.BRASS,
  );
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [-1.1, 1.0, 0],
        [-1.1, 1.0, s * 0.6],
        [-1.3, 1.0, s * 0.85],
      ],
      [0.07, 0.07, 0.07],
      6,
      T.BRASS,
      WHITE,
      T.BRASS,
    );
  }
  face(
    b,
    [
      [-2.36, 0.95, 0.25],
      [-2.36, 0.95, -0.25],
      [-2.36, 1.3, -0.25],
      [-2.36, 1.3, 0.25],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // the ladder along the right side
  for (const y of [1.55, 1.75]) {
    bar(b, [-1.2, y, 1.0], [2.0, y, 1.0], 0.04, T.PLANKS, tint('#d0a060'), 4);
  }
  for (let x = -1.0; x < 2.0; x += 0.35) {
    bar(b, [x, 1.55, 1.0], [x, 1.75, 1.0], 0.025, T.PLANKS, tint('#d0a060'), 4);
  }
  for (const x of [-0.9, 1.6]) {
    bar(b, [x, 1.2, 0.85], [x, 1.6, 1.0], 0.03, T.IRON, IRON, 4);
  }
  // running boards
  for (const s of [-1, 1]) {
    box(b, at(0.1, 0.62, s * 0.98), 2.5, 0.06, 0.3, T.PLANKS);
  }
  for (const s of [-1, 1]) {
    fender(b, 1.75, s * 0.88, 0.55, 0.34, c);
    fender(b, -1.55, s * 0.88, 0.72, 0.36, c, 0.25, Math.PI - 0.4);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.75, -0.88, 0.55, 0.2, '#c0241c', 'spoke', true),
      wheelPart(1.75, 0.88, 0.55, 0.2, '#c0241c', 'spoke', true),
      wheelPart(-1.55, -0.88, 0.72, 0.24, '#c0241c'),
      wheelPart(-1.55, 0.88, 0.72, 0.24, '#c0241c'),
    ],
    stacks: [[-1.9, 3.5, 0]],
    len: 5.0,
    wid: 2.2,
    hook: null,
  };
}
