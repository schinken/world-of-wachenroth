import * as THREE from 'three';
import {standAt as groundAt} from '../props/props.js';

const v = new THREE.Vector3();

/**
 * Where a point of the world shows on the screen, or null when behind.
 * @param {number} x
 * @param {number} y
 * @param {number} up Above the ground.
 * @param {!THREE.Camera} camera
 * @return {?Array<number>}
 */
export function projectPoint(x, y, up, camera) {
  v.set(x, groundAt(x, y) + up, y).project(camera);
  return v.z > 1 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}
