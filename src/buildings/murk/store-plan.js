import {local} from '../village-kit.js';
import {F, M, G, own, keepDoor} from './site.js';

// The outline of the store in the frame (the LoD2 outline, squared up): the
// main hall, the annex of the café on its east and the two porches.
export const HALL = [
  [-37.45, 18.3],
  [38.6, 18.3],
  [38.6, -38],
  [8.31, -38],
  [8.31, -38.5],
  [-6.84, -38.5],
  [-6.84, -32.85],
  [-37.45, -32.85],
];
export const ANNEX = [
  [24.9, 18.3],
  [24.9, 34.1],
  [50.9, 34.1],
  [50.9, -7.45],
  [38.6, -7.45],
  [38.6, 18.3],
];
export const PORCH = [
  [-7.55, 18.3],
  [-7.55, 22.7],
  [1.05, 22.7],
  [1.05, 18.3],
];
export const CORNER = [
  [17.08, 18.3],
  [17.08, 20.23],
  [22.65, 25.88],
  [24.9, 26.3],
  [24.9, 18.3],
];
// The back of the shop floor: a wall across the hall, the store rooms behind.
export const BACK_V = -12;

/**
 * The store's heights: the floor at the main door, the top of the main
 * hall and of the annex (LoD2: 10.1 m and 0.9 m lower).
 * @return {{base: number, top: number, annex: number}}
 */
export function storeLevels() {
  const base = G(-3.25, 21) + 0.1;
  return {base, top: base + 10.1, annex: base + 9.2};
}

// File the walls for collisions and return the floor and ceiling used by the camera.
export function registerStore(b, s, L) {
  // the walls of the shop floor: the outline with the doors open, and the
  // back wall across the hall
  const walls = [
    [
      [-7.55, 18.3],
      [-37.45, 18.3],
      [-37.45, -32.85],
      [-6.84, -32.85],
      [-6.84, -38.5],
      [8.31, -38.5],
      [8.31, -38],
      [38.6, -38],
      [38.6, -7.45],
      [50.9, -7.45],
      [50.9, 34.1],
      [24.9, 34.1],
      [24.9, 26.3],
      [22.65, 25.88],
      [20.79, 23.99],
    ],
    [
      [18.94, 22.11],
      [17.08, 20.23],
      [17.08, 18.3],
      [1.05, 18.3],
      [1.05, 22.7],
      [-1.82, 22.7],
    ],
    [
      [-4.68, 22.7],
      [-7.55, 22.7],
      [-7.55, 18.3],
    ],
    [
      [-37.45, BACK_V],
      [38.6, BACK_V],
    ],
  ];
  own(b, L.top, walls);
  keepDoor(-3.25, 22.7, 0, 1);
  keepDoor((17.08 + 22.65) / 2, (20.23 + 25.88) / 2, -0.712, 0.702);
  // where the hero counts as inside: the shop floor and the porches
  const floor = [
    [-37.45, 18.3],
    [-7.55, 18.3],
    [-7.55, 22.7],
    [1.05, 22.7],
    [1.05, 18.3],
    [17.08, 18.3],
    [17.08, 20.23],
    [22.65, 25.88],
    [24.9, 26.3],
    [24.9, 34.1],
    [50.9, 34.1],
    [50.9, -7.45],
    [38.6, -7.45],
    [38.6, BACK_V],
    [-37.45, BACK_V],
  ];
  // the camera stays under the beams of the ceiling
  const ceiling = (x, y) => {
    const [u, v] = local(F, x, y);
    return (u > 38.6 || v > 18.3 ? L.annex : L.top) - 1.6;
  };
  return {b, s, ceiling, floor: floor.flatMap(p => M(...p)), inside: false};
}
