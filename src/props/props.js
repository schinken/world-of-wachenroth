/**
 * @fileoverview What stands about, in the style of a Horde camp in the
 * steppe: wooden bridges and docks, watchtowers, spiked barricades, hide
 * tents, totems, war drums, campfires, market stalls, wells, signposts,
 * lanterns, barrels, crates and sacks, hay carts, bones, rock spires and
 * boulders.
 *
 * Every prop is built once from parts with painted textures out of one atlas
 * (prop-textures.js), in full and as a coarser far version, and drawn as an
 * instance of one batched mesh that picks the version by distance.
 */

import {STATS, addBatch} from './prop-batch.js';
import {populate} from './prop-placement.js';

/**
 * Builds everything that stands about into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  populate();
  addBatch(scene);
  STATS.ms = Math.round(performance.now() - t0);
}

// Preview tools and other world builders share the same public entry point.
export {
  WHITE,
  at,
  bag,
  bale,
  barrelBucket,
  beam,
  blob,
  box,
  crate,
  face,
  isLow,
  lantern,
  lathe,
  log,
  put,
  rope,
  sack,
  sweep,
  tint,
} from './prop-kit.js';
export {along, built, claim, facing, free, nearestRoad, pointsIn, roadGap} from './prop-land.js';
export {BRIDGES, standAt} from './prop-bridges.js';
export {BOAR_CAMP, CAMPS, ROOST} from './prop-placement.js';
export {STATS};
export {LODS, SPOTS, banner, brazier, fire, lineup, material, onSpot, place, show} from './prop-batch.js';
