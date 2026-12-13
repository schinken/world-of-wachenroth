/**
 * @fileoverview Machines: Röckelein's concrete mixers and dumper, steam
 * tractors with wagons, the fire brigade's pump wagon, a drinks lorry, a
 * digger and the dwarf cars parked about the village; a few of them drive
 * slowly along the roads, keeping to the right, puffing smoke, and stop for
 * the hero.
 *
 * Every machine is one instance of one batched mesh for its body plus one
 * per wheel (and drum), so all of them together are a single draw call.
 */

import {advanceVehicle} from '../game/driving.js';
import {VEHICLES} from './fleet.js';
import {populate} from './parking.js';
import {beginFrame, buildModels, drawSmoke, drawVehicle} from './rendering.js';

export {VEHICLES};
export {canRide, leaveSeat, takeSeat} from './parking.js';
export {lineup, ride} from './rendering.js';

// Whoever else the drivers stop for: anything with x and y, e.g. villagers
// walking about (ambient.js may push them here). The hero is always one.
export const BLOCKERS = [];

/**
 * Builds everything into the scene. Called after the props.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  populate();
  STATS.placeMs = Math.round(performance.now() - t0);
  buildModels(scene);
  STATS.ms = Math.round(performance.now() - t0);
  STATS.count = VEHICLES.length;
}

// How long building took and how many machines there are.
export const STATS = {};

/**
 * Called every frame.
 * @param {number} dt Seconds since the last frame.
 * @param {?Object=} me The hero, absent on preview pages.
 */
export function update(dt, me = null) {
  if (!VEHICLES.length) {
    return;
  }
  dt = Math.min(dt, 0.1);
  beginFrame(dt);
  for (const v of VEHICLES) {
    if (v.route) {
      advanceVehicle(v, dt, me, VEHICLES, BLOCKERS);
    }
    drawVehicle(v, dt);
  }
  drawSmoke(dt);
}
