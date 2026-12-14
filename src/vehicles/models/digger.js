import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, bar, box, isLow, prism, tint, tube} from '../vehicle-kit.js';
import {DARK, IRON, boilerUp, plaque, seat, stack} from '../vehicle-parts.js';

/**
 * Gumbrecht's little steam digger: tracks, a turning house with a boiler
 * and an arm with a toothed bucket.
 * @return {!Object}
 */
export function digger() {
  const b = bag();
  const c = tint('#e0b028');
  for (const s of [-1, 1]) {
    prism(
      b,
      at(0, 0, s * 0.62),
      [
        [-1.1, 0.05],
        [1.1, 0.05],
        [1.3, 0.3],
        [1.1, 0.55],
        [-1.1, 0.55],
        [-1.3, 0.3],
      ],
      0.42,
      T.IRON,
      DARK,
      T.CLEATS,
      WHITE,
    );
    for (const x of [-0.9, 0, 0.9]) {
      tube(
        b,
        [
          [x, 0.3, s * 0.85],
          [x, 0.3, s * 0.88],
        ],
        [0.2, 0.2],
        8,
        T.BRASS,
        WHITE,
        T.COG,
      );
    }
  }
  box(b, at(0, 0.5, 0), 1.3, 0.25, 0.9, T.IRON, IRON);
  // the house
  box(b, at(-0.25, 0.75, 0), 1.6, 0.6, 1.4, T.PAINT, c);
  boilerUp(b, -0.6, 1.35, 0.3, 0.3, 0.55, T.PAINT, c);
  stack(b, -0.6, 2.1, 0.3, 0.75, 0.09);
  seat(b, 0.2, 1.35, -0.3, 0.55);
  // the roof, high enough for an orc on the seat
  bar(b, [0.6, 1.35, -0.62], [0.6, 3.0, -0.62], 0.04, T.IRON, IRON);
  bar(b, [-0.15, 1.35, -0.62], [-0.15, 3.0, -0.62], 0.04, T.IRON, IRON);
  box(b, at(0.2, 3.0, -0.3), 1.0, 0.07, 0.9, T.PAINT, c);
  plaque(b, -0.45, 0.82, 0.71, 0.7, 0.45, T.SIGN_G);
  plaque(b, -0.45, 0.82, -0.71, 0.7, 0.45, T.SIGN_G);
  // boom, arm and bucket out in front, the bucket resting on the ground
  const boomA = [0.45, 1.25, 0.25];
  const elbow = [1.6, 2.35, 0.25];
  const wrist = [2.35, 0.75, 0.25];
  box(b, at(0.4, 1.05, 0.25), 0.4, 0.3, 0.35, T.IRON, IRON);
  bar(b, boomA, elbow, 0.12, T.PAINT, c, 6);
  bar(b, elbow, wrist, 0.09, T.PAINT, c, 6);
  bar(b, [0.6, 1.1, 0.25], [1.2, 1.95, 0.25], 0.05, T.BRASS, WHITE, 6);
  prism(
    b,
    at(0, 0, 0.25),
    [
      [wrist[0] - 0.25, 0.05],
      [wrist[0] + 0.2, 0.05],
      [wrist[0] + 0.22, 0.45],
      [wrist[0] - 0.02, 0.7],
      [wrist[0] - 0.25, 0.5],
    ],
    0.55,
    T.PAINT,
    c,
    T.IRON,
    IRON,
  );
  for (let k = 0; k < 4 && !isLow(); k++) {
    tube(
      b,
      [
        [wrist[0] + 0.25, 0.08, 0.02 + k * 0.15],
        [wrist[0] + 0.45, 0.02, 0.02 + k * 0.15],
      ],
      [0.04, 0.005],
      4,
      T.IRON,
      IRON,
    );
  }
  return {body: b, parts: [], stacks: [[-0.6, 2.9, 0.3]], len: 2.6, wid: 1.7, hook: null};
}
