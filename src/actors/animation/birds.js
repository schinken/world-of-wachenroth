import * as THREE from 'three';
import {tick} from './poses.js';

const FOLD_L = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)),
);
const FOLD_R = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)),
);

/**
 * A crow: hops and pecks on the ground, takes off when fast, flaps its
 * wings in the air.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
export function animateBird(m, dt, speed) {
  tick(m, dt, Math.min(speed, 1.5), m.stride);
  const b = m.b;
  m.air += ((speed > 2.5 ? 1 : 0) - m.air) * Math.min(1, dt * 1.5);
  const air = m.air;
  const ground = 1 - air;
  const mv = m.move * ground;
  m.graze += ((m.lookTo === 0 && m.lookIn > 0.6 ? 1 : 0) * (1 - m.move) * ground - m.graze) * Math.min(1, dt * 4);
  b.body.position.y += Math.max(0, Math.sin(m.phase)) * 0.05 * mv + air * (3 + Math.sin(m.time * 13) * 0.06);
  b.body.rotation.x = 0.15 * air + 0.2 * m.graze;
  b.neck.rotation.x = 0.6 * m.graze;
  b.head.rotation.x = m.graze * Math.max(0, Math.sin(m.time * 9)) * 0.6;
  b.head.rotation.y = m.look * 0.8 * ground;
  b.tail.rotation.x = -0.2 * ground + Math.sin(m.time * 3) * 0.05;
  const flap = Math.sin(m.time * 13);
  const tip = Math.sin(m.time * 13 - 0.8);
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    // folded wings lie along the sides, span back, leading edge up
    const w = b['wing' + sd];
    w.rotation.z = s * (0.15 + flap * 0.75);
    w.quaternion.slerp(s > 0 ? FOLD_L : FOLD_R, ground);
    w.position.x += s * 0.02 * ground;
    w.scale.setScalar(1 - 0.25 * ground);
    b['tip' + sd].rotation.z = s * tip * 0.45 * air;
    // the hand folds back over the arm, the same side up
    b['tip' + sd].rotation.y = s * 2.9 * ground;
    b['tip' + sd].rotation.x = Math.PI * ground;
    b['leg' + sd].rotation.x = 1.2 * air + Math.sin(m.phase + (s > 0 ? 0 : Math.PI)) * 0.3 * mv;
  }
  if (m.fall > 0) {
    b.root.rotation.z = (Math.PI / 2) * m.fall;
    b.root.position.y = 0.08 * m.fall - air * 3 * m.fall;
  }
}
