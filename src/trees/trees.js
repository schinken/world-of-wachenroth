/**
 * @fileoverview Trees, bushes, brambles, palms and ground cover, palisades
 * and hedges. Big plants stand in rings round the camera: full low-poly
 * shapes near, cards with baked pictures of them beyond, and trees as
 * billboards to the horizon; grass, ferns, reeds and such grow only round
 * the camera. The rings are refilled whenever the camera has moved a few
 * metres.
 */

import * as THREE from 'three';
import {survey} from './tree-land.js';
import {trees, fences} from './tree-placement.js';
import {shape, rings, followCamera} from './tree-rendering.js';
import {cover} from './ground-cover.js';

export {onRoad} from './tree-land.js';

/**
 * Builds trees, palisades, hedges and ground cover into the scene. Full
 * plants and ground cover follow the camera, refilled before a frame when it
 * has moved a few metres.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  survey();
  const beds = new Map();
  trees(beds);
  fences(beds);
  const group = new THREE.Group();
  const stats = {};
  for (const [kind, list] of beds) {
    stats[kind] = [list.length, shape(kind).index.count / 3];
  }
  const sets = rings(group, beds);
  const refillCover = cover(group);
  scene.add(group);
  const around = followCamera(scene, sets, refillCover);
  // for the shot tool: plants and triangles per kind, build time
  window.plantStats = {ms: Math.round(performance.now() - t0), kinds: stats};
  window.plants = group;
  // for tools: fill the rings round another point
  group.userData.around = around;
  // read-only, for tests/browser/clear-test.js
  group.userData.beds = beds;
}
