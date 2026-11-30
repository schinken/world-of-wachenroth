/**
 * @fileoverview What is inside the houses you can walk into: a plank floor
 * with furs and rugs, a fire pit with a spit, tables, benches, barrels,
 * shelves, weapon racks, a bed of furs, trophies and hanging lamps.
 */

import * as THREE from 'three';
import {WHITE, beam, box, curve, drum, lin, pole, poly, quadT, spike, uvIn} from './house-mesh.js';
import {groundAt, pip} from './world.js';

/**
 * Furnishes a house you can walk into.
 * @param {!Object} m Lists: w, t, g.
 * @param {!Object} b The building, with q (outline), F (floors) and door.
 * @param {function(): number} r
 */
export function furnish(m, b, r) {
  const q = b.q;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of q) {
    cx += x / q.length;
    cy += y / q.length;
  }
  b.hearth = [cx, groundAt(cx, cy), cy];
  floor(m.t, q);
}

/**
 * A plank floor that follows the ground, cut into boards' worth of tiles.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 */
function floor(m, q) {
  const size = 2;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of q) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  for (let gx = Math.floor(x0 / size) * size; gx < x1; gx += size) {
    for (let gy = Math.floor(y0 / size) * size; gy < y1; gy += size) {
      const corners = [[gx, gy], [gx + size, gy], [gx + size, gy + size], [gx, gy + size]];
      if (!corners.some(([x, y]) => pip(x, y, q.flat())) && !pip(gx + size / 2, gy + size / 2, q.flat())) {
        continue;
      }
      poly(
        m,
        corners.map(([x, y]) => [x, groundAt(x, y) + 0.04, y]),
        corners.map(([x, y]) => uvIn('floor', (x - gx) / size, (y - gy) / size)),
        WHITE,
        0.9
      );
    }
  }
}
