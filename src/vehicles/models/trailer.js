import {rng} from '../../world-math.js';
import {T} from '../vehicle-textures.js';
import {at, bag, bar, blob, box, tube} from '../vehicle-kit.js';
import {IRON, frame} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

/**
 * A wooden farm wagon with sideboards, towed by a drawbar.
 * @param {string} load 'hay', 'sacks', 'gravel' or 'empty'.
 * @return {!Object}
 */
export function trailer(load) {
  const b = bag();
  const r = rng(load.length * 7);
  frame(b, -1.7, 1.7, 0.55, 0.5);
  box(b, at(0, 0.75, 0), 3.6, 0.12, 1.9, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(0, 0.87, s * 0.92), 3.6, 0.5, 0.08, T.PLANKS);
    for (const x of [-1.7, -0.55, 0.55, 1.7]) {
      box(b, at(x, 0.75, s * 0.97), 0.1, 0.68, 0.06, T.IRON, IRON);
    }
  }
  for (const x of [-1.76, 1.76]) {
    box(b, at(x, 0.87, 0), 0.08, 0.5, 1.84, T.PLANKS);
  }
  // the drawbar to the front hook
  bar(b, [1.2, 0.5, -0.45], [2.7, 0.6, 0], 0.05, T.IRON, IRON);
  bar(b, [1.2, 0.5, 0.45], [2.7, 0.6, 0], 0.05, T.IRON, IRON);
  tube(
    b,
    [
      [2.7, 0.6, -0.06],
      [2.7, 0.6, 0.06],
    ],
    [0.08, 0.08],
    6,
    T.IRON,
    IRON,
  );
  if (load === 'hay') {
    blob(b, at(0, 1.25, 0, 0, [1.95, 0.85, 1.15]), 1, 0.12, 3, T.HAY);
    blob(b, at(-0.4, 1.75, 0.1, 0.4, [1.3, 0.55, 0.85]), 1, 0.15, 4, T.HAY);
    blob(b, at(0.9, 1.55, -0.2, 0.2, [0.9, 0.5, 0.75]), 0, 0.2, 5, T.HAY);
  } else if (load === 'sacks') {
    for (let i = 0; i < 9; i++) {
      const x = -1.25 + (i % 3) * 1.0 + (r() - 0.5) * 0.2;
      const z = i < 6 ? (i < 3 ? -0.45 : 0.45) : (r() - 0.5) * 0.3;
      const y = i < 6 ? 1.05 : 1.5;
      blob(b, at(x, y, z, r() * 0.4, [0.45, 0.3, 0.38]), 0, 0.15, 10 + i, T.SACK);
    }
  } else if (load === 'gravel') {
    blob(b, at(0, 0.95, 0, 0, [1.75, 0.6, 0.9]), 1, 0.12, 7, T.GRAVEL);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.1, -0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(1.1, 0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(-1.1, -0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(-1.1, 0.85, 0.48, 0.18, '#a8784a'),
    ],
    stacks: [],
    len: 3.7,
    wid: 2.0,
    hook: null,
    bar: 2.7,
  };
}
