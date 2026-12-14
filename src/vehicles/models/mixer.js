import * as THREE from 'three';
import {T} from '../vehicle-textures.js';
import {TAU, WHITE, at, bag, bar, box, isLow, lathe, plank, put, tint, tube} from '../vehicle-kit.js';
import {IRON, cab, fender, frame} from '../vehicle-parts.js';
import {wheelPart} from '../wheels.js';

/**
 * Röckelein's concrete mixer: a steam waggon with a great striped drum
 * leaning back over the rear wheels, a chute and a ladder.
 * @return {!Object}
 */
export function mixer() {
  const b = bag();
  const c = tint('#2f55b0');
  frame(b, -2.9, 2.9, 0.6, 0.45);
  box(b, at(-0.6, 0.75, 0), 4.6, 0.12, 1.6, T.IRON, IRON);
  cab(b, 1.35, c, T.SIGN_R, T.BOARD_R);
  // the drum's cradle: a frame at each end, a roller ring at the front
  for (const [x, h] of [
    [0.9, 1.25],
    [-2.3, 1.95],
  ]) {
    for (const s of [-1, 1]) {
      bar(b, [x, 0.8, s * 0.7], [x, h, s * 0.45], 0.07, T.IRON, IRON, 5);
    }
    box(b, at(x, h - 0.1, 0), 0.18, 0.18, 1.1, T.IRON, IRON);
  }
  // the chute at the back and the ladder up to the mouth
  plank(b, [-2.75, 2.3, 0], [-3.45, 1.7, 0], 0.5, 0.06, T.CONCRETE);
  for (const s of [-1, 1]) {
    plank(b, [-2.75, 2.3, s * 0.25], [-3.45, 1.7, s * 0.25], 0.05, 0.2, T.IRON, IRON);
  }
  for (const z of [0.62, 0.98]) {
    bar(b, [-2.75, 0.75, z], [-2.95, 2.6, z], 0.035, T.IRON, IRON, 4);
  }
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    bar(b, [-2.75 - 0.2 * t, 0.75 + 1.85 * t, 0.62], [-2.75 - 0.2 * t, 0.75 + 1.85 * t, 0.98], 0.025, T.IRON, IRON, 4);
  }
  // a water tank behind the cab
  tube(
    b,
    [
      [0.95, 1.2, -0.6],
      [0.95, 1.2, 0.6],
    ],
    [0.32, 0.32],
    10,
    T.PAINT,
    c,
    T.IRON,
  );
  for (const s of [-1, 1]) {
    fender(b, 2.25, s * 0.95, 0.62, 0.42, c);
    fender(b, -1.75, s * 0.95, 0.62, 0.42, c, 0.15, Math.PI - 0.15);
  }
  return {
    body: b,
    parts: [
      wheelPart(2.25, -0.95, 0.62, 0.3, '#2a2a30', 'spoke', true),
      wheelPart(2.25, 0.95, 0.62, 0.3, '#2a2a30', 'spoke', true),
      wheelPart(-1.2, -0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-1.2, 0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-2.3, -0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-2.3, 0.95, 0.62, 0.36, '#2a2a30'),
      {key: 'drum', at: [-0.65, 2.05, 0], turn: -Math.PI / 2, lean: -0.22, spin: 'time', rate: 1.3, steer: false},
    ],
    stacks: [[2.35, 3.9, 0]],
    len: 6.4,
    wid: 2.3,
    hook: null,
  };
}

/**
 * The mixer's drum about its own z axis, the mouth towards +z.
 * @return {!Object}
 */
export function drumBag() {
  const b = bag();
  const part = bag();
  const profile = [
    [0.3, -2.0],
    [0.85, -1.45],
    [1.0, -0.8],
    [1.0, 0.35],
    [0.78, 1.2],
    [0.42, 1.85],
    [0.42, 2.05],
  ];
  lathe(part, at(0, 0, 0), profile, 12, T.DRUM, WHITE, T.CONCRETE, 0, T.COG);
  // spiral blades on the outside, the way a drum's fins show
  for (let k = 0; k < 2 && !isLow(); k++) {
    const path = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const y = -1.5 + t * 2.8;
      const a = k * Math.PI + t * TAU * 1.1;
      const rr = y < -0.8 ? 0.85 + ((y + 1.45) / 0.65) * 0.15 : y > 0.35 ? 1.0 - ((y - 0.35) / 0.85) * 0.22 : 1.0;
      path.push([Math.cos(a) * (rr + 0.02), y, Math.sin(a) * (rr + 0.02)]);
    }
    tube(
      part,
      path,
      path.map(() => 0.05),
      4,
      T.IRON,
      tint('#d8d0c0'),
    );
  }
  // the ring gear around the belly
  lathe(
    part,
    at(0, -0.5, 0),
    [
      [1.06, 0],
      [1.06, 0.14],
    ],
    12,
    T.BRASS,
  );
  put(b, part, new THREE.Matrix4().makeRotationX(Math.PI / 2));
  return b;
}
