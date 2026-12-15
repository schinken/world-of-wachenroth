// Murk shares one coordinate frame for all four sites, their bounds and collision walls.

import {at, frame, local, mapAt} from '../village-kit.js';
import {fileDoor, fileHouse, groundAt} from '../../world.js';

// The frame of the store's front: u along it, v out of it, in metres from a
// point inside the shop floor. Degrees from east towards south.
const DEG = -22.4;
export const A = (DEG * Math.PI) / 180;
export const F = frame(1890, 790, DEG);

/**
 * A frame point on the map.
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
export const M = (u, v) => mapAt(F, u, v);

/**
 * The height of the ground under a frame point.
 * @param {number} u
 * @param {number} v
 * @return {number}
 */
export const G = (u, v) => groundAt(...M(u, v));

/**
 * A frame point in the scene.
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @return {!Array<number>}
 */
export const P = (u, v, z) => at(F, u, v, z);

/**
 * A frame point in the scene, dz above the ground.
 * @param {number} u
 * @param {number} v
 * @param {number=} dz
 * @return {!Array<number>}
 */
export const PG = (u, v, dz = 0) => P(u, v, G(u, v) + dz);

/**
 * Grows a site's box over frame points.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} uv
 */
export function grow(s, uv) {
  for (const [u, v] of uv) {
    const [x, y] = M(u, v);
    s.box[0] = Math.min(s.box[0], x);
    s.box[1] = Math.min(s.box[1], y);
    s.box[2] = Math.max(s.box[2], x);
    s.box[3] = Math.max(s.box[3], y);
  }
}

/**
 * Files a building for collisions: its box, its top for the camera, and if
 * given its walls with gaps for the doors, which makes it one you walk into.
 * @param {!Object} b
 * @param {number} top
 * @param {?Array<!Array<!Array<number>>>=} walls Frame polylines.
 */
export function own(b, top, walls = null) {
  b.x0 = b.y0 = Infinity;
  b.x1 = b.y1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    b.x0 = Math.min(b.x0, b.p[i]);
    b.x1 = Math.max(b.x1, b.p[i]);
    b.y0 = Math.min(b.y0, b.p[i + 1]);
    b.y1 = Math.max(b.y1, b.p[i + 1]);
  }
  b.top = top;
  if (walls) {
    b.open = true;
    b.walls = [];
    for (const line of walls) {
      for (let i = 0; i + 1 < line.length; i++) {
        b.walls.push(...M(...line[i]), ...M(...line[i + 1]));
      }
    }
    // the walls may reach a little past the surveyed outline
    for (let i = 0; i < b.walls.length; i += 2) {
      b.x0 = Math.min(b.x0, b.walls[i] - 0.5);
      b.x1 = Math.max(b.x1, b.walls[i] + 0.5);
      b.y0 = Math.min(b.y0, b.walls[i + 1] - 0.5);
      b.y1 = Math.max(b.y1, b.walls[i + 1] + 0.5);
    }
  }
  fileHouse(b);
}

/**
 * Keeps the ground in front of a door clear, as houses.js does: two circles
 * out from its middle along the outward normal.
 * @param {number} u
 * @param {number} v
 * @param {number} nu
 * @param {number} nv
 */
export function keepDoor(u, v, nu, nv) {
  for (const out of [1.2, 2.6]) {
    fileDoor(...M(u + nu * out, v + nv * out), 1.4);
  }
}

/**
 * The frame middle and half sizes of a building along the frame.
 * @param {!Object} b
 * @return {{u: number, v: number, hu: number, hv: number}}
 */
export function boxOf(b) {
  const us = [];
  const vs = [];
  for (let i = 0; i < b.p.length; i += 2) {
    const [u, v] = local(F, b.p[i], b.p[i + 1]);
    us.push(u);
    vs.push(v);
  }
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return {u: (u0 + u1) / 2, v: (v0 + v1) / 2, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2};
}

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));
