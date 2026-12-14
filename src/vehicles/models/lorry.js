import {rng} from '../../world-math.js';
import {T} from '../vehicle-textures.js';
import {WHITE, at, bag, box, isLow, tint, tube} from '../vehicle-kit.js';
import {IRON, cab, fender, frame} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

/**
 * A steam lorry with a flat bed of crates and barrels: Getränke Braun.
 * @return {!Object}
 */
export function lorry() {
  const b = bag();
  const c = tint('#7a2048');
  frame(b, -2.6, 2.9, 0.6, 0.45);
  cab(b, 1.35, c, T.SIGN_B);
  box(b, at(-0.6, 0.8, 0), 3.9, 0.12, 2.0, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(-0.6, 0.92, s * 0.97), 3.9, 0.3, 0.06, T.PAINT, c);
  }
  const r = rng(5);
  for (let i = 0; i < 6; i++) {
    const x = -2.1 + (i % 3) * 0.75;
    const z = i < 3 ? -0.45 : 0.45;
    // a beer barrel lying across
    tube(
      b,
      [
        [x, 1.25, z - 0.4],
        [x, 1.25, z],
        [x, 1.25, z + 0.4],
      ],
      [0.3, 0.36, 0.3],
      8,
      T.PLANKS,
      WHITE,
      T.PLANKS,
    );
    if (!isLow()) {
      for (const dz of [-0.25, 0.25]) {
        tube(
          b,
          [
            [x, 1.25, z + dz - 0.03],
            [x, 1.25, z + dz + 0.03],
          ],
          [0.35, 0.35],
          8,
          T.IRON,
          IRON,
        );
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.05 + (i % 2) * 0.6;
    const z = i < 2 ? -0.45 : 0.45;
    const h = 0.4 + r() * 0.1;
    box(b, at(x, 0.92, z, r() * 0.1), 0.55, h, 0.8, T.PLANKS, tint('#e8c080'));
    box(b, at(x, 0.92 + h, z, r() * 0.2), 0.5, 0.35, 0.75, T.PLANKS, tint('#d8b070'));
  }
  for (const s of [-1, 1]) {
    fender(b, 2.25, s * 0.95, 0.62, 0.42, c);
    fender(b, -1.6, s * 0.95, 0.62, 0.42, c);
  }
  return {
    body: b,
    parts: [
      wheelPart(2.25, -0.95, 0.62, 0.3, '#d8c8a0', 'spoke', true),
      wheelPart(2.25, 0.95, 0.62, 0.3, '#d8c8a0', 'spoke', true),
      wheelPart(-1.6, -0.95, 0.62, 0.36, '#d8c8a0'),
      wheelPart(-1.6, 0.95, 0.62, 0.36, '#d8c8a0'),
    ],
    stacks: [[2.35, 3.9, 0]],
    len: 5.9,
    wid: 2.3,
    hook: null,
  };
}
