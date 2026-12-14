/**
 * @fileoverview The land of Wachenroth in 3D: hills, painted ground, houses,
 * trees, palisades and water, and what blocks the way.
 *
 * Map coordinates are metres, x east and y south. In the scene x stays x,
 * the map's y becomes z, and the scene's y is the height.
 */

import * as THREE from 'three';
import {lumpy} from './mesh.js';
import {groundAt} from './world/heights.js';
import {paintGround} from './world/surface.js';
import {HOUR} from './world/lighting.js';
import {HORIZON, TIME} from './world/uniforms.js';
import {terrain, updateTerrain} from './world/terrain.js';
import {water} from './world/water.js';

export {tone} from './mesh.js';
export {cellKey, clamp, hash, rng} from './world-math.js';
export {HOUR, groundAt};
export {SUN, lampAt} from './world/lighting.js';
export {sky} from './world/sky.js';
export {H, W, POI, buildingAt, pip} from './world/geometry.js';
export {ISLAND, PONDS, RIVERS} from './world/heights.js';
export {PX, ground, onGround, soil} from './world/surface.js';
export {
  DOORS,
  TRUNKS,
  blocked,
  clampToWalls,
  fileDoor,
  fileHouse,
  fileTrunk,
  freeSpot,
  inHouse,
  inWater,
  indoors,
  nearDoor,
  nearHouse,
  pushOut,
  unfileTrunk,
} from './world/collision.js';

/**
 * Picks the terrain's level of detail for the camera and moves the water
 * and the clouds on.
 * @param {number} dt Seconds since the last frame.
 * @param {!THREE.Camera} camera
 */
export function update(dt, camera) {
  updateTerrain(camera);
  TIME.value += dt;
}

/**
 * A tall war banner on a pole, to mark where somebody gives out work.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#4a2f1c', flatShading: true});
  const cloth = new THREE.MeshLambertMaterial({color: '#9c1f1a', flatShading: true, side: THREE.DoubleSide});
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), wood);
  pole.position.y = 3;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), wood);
  bar.position.y = 5.6;
  const flag = new THREE.Mesh(lumpy(new THREE.PlaneGeometry(1.4, 2.4, 2, 4), 0.06, 4), cloth);
  flag.position.y = 4.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), new THREE.MeshLambertMaterial({color: '#d8ccb0'}));
  tip.position.y = 6.3;
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 4), tip.material);
    horn.position.set(s * 0.85, 5.75, 0);
    horn.rotation.z = -s * 0.5;
    group.add(horn);
  }
  group.add(pole, bar, flag, tip);
  group.traverse(o => (o.castShadow = true));
  group.position.set(x, groundAt(x, y) - 0.2, y);
  return group;
}

/**
 * Builds the whole land into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  paintGround();
  // Preview scenes use a plain background and never call sky() to set the reflection.
  HORIZON.value ??= scene.fog?.color ?? HOUR.top;
  const group = new THREE.Group();
  group.add(terrain(), water());
  scene.add(group);
}
