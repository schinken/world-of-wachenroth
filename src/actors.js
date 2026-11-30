/**
 * @fileoverview Everybody who moves: the orc you play, the villagers, boars
 * and wolves. Chunky, slightly lopsided blocks, animated by swinging limbs.
 * Every model faces +z.
 */

import * as THREE from 'three';
import {lumpy} from './world.js';

const mats = new Map();
const geos = new Map();

/**
 * A flat-shaded material, one per colour.
 * @param {string} color
 * @return {!THREE.Material}
 */
function mat(color) {
  if (!mats.has(color)) {
    mats.set(color, new THREE.MeshLambertMaterial({color, flatShading: true}));
  }
  return mats.get(color);
}

/**
 * Adds a lumpy block to a part of the body.
 * @param {!THREE.Object3D} parent
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @return {!THREE.Mesh}
 */
function block(parent, w, h, d, color, x, y, z) {
  const key = `b${w},${h},${d}`;
  if (!geos.has(key)) {
    geos.set(key, lumpy(new THREE.BoxGeometry(w, h, d), Math.min(w, h, d) * 0.12, geos.size));
  }
  const mesh = new THREE.Mesh(geos.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a horn, tusk or spike: a cone pointing up.
 * @param {!THREE.Object3D} parent
 * @param {number} r
 * @param {number} h
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @return {!THREE.Mesh}
 */
function spike(parent, r, h, color, x, y, z) {
  const key = `c${r},${h}`;
  if (!geos.has(key)) {
    geos.set(key, new THREE.ConeGeometry(r, h, 5));
  }
  const mesh = new THREE.Mesh(geos.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * A joint that limbs hang from.
 * @param {!THREE.Object3D} parent
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} phase Where in the stride this limb is.
 * @param {number} swing How far it swings.
 * @return {!THREE.Group}
 */
function joint(parent, x, y, z, phase, swing) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData = {phase, swing};
  parent.add(g);
  return g;
}

/**
 * The parts every model has.
 * @param {number} height Where the name plate goes.
 * @return {!Object}
 */
function model(height) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  return {root, body, limbs: [], arm: null, height, step: 0, strike: 0, fallen: 0};
}

const SKIN = '#5f8f3a';
const LEATHER = '#5a3a22';
const IRON = '#4a4a52';
const BONE = '#e8dcc0';

/**
 * The hero: a broad, green, tusked brute with spiked shoulders and an axe.
 * @return {!Object}
 */
export function makeOrc() {
  const m = model(2.6);
  const b = m.body;
  for (const s of [-1, 1]) {
    const leg = joint(b, s * 0.24, 1.0, 0, s > 0 ? 0 : Math.PI, 0.7);
    block(leg, 0.34, 0.62, 0.36, LEATHER, 0, -0.31, 0);
    block(leg, 0.38, 0.36, 0.46, '#3a2616', 0, -0.82, 0.05);
    m.limbs.push(leg);
  }
  block(b, 0.5, 0.55, 0.06, '#9c1f1a', 0, 0.82, 0.28);
  block(b, 0.84, 0.18, 0.54, LEATHER, 0, 1.05, 0);
  const chest = block(b, 0.94, 0.74, 0.58, SKIN, 0, 1.47, 0);
  chest.rotation.x = 0.12;
  block(b, 0.22, 0.86, 0.62, LEATHER, 0.12, 1.47, 0).rotation.z = 0.55;
  const head = joint(b, 0, 1.95, 0.14, 0, 0);
  block(head, 0.44, 0.4, 0.44, SKIN, 0, 0.06, 0);
  block(head, 0.5, 0.2, 0.42, SKIN, 0, -0.14, 0.04);
  block(head, 0.48, 0.08, 0.12, '#4e7a30', 0, 0.16, 0.2);
  for (const s of [-1, 1]) {
    spike(head, 0.04, 0.18, BONE, s * 0.16, 0.0, 0.24);
    block(head, 0.08, 0.05, 0.03, '#ffcf3a', s * 0.11, 0.1, 0.22);
  }
  block(head, 0.16, 0.26, 0.16, '#1d1a17', 0, 0.36, -0.1);
  for (const s of [-1, 1]) {
    block(b, 0.52, 0.32, 0.58, IRON, s * 0.62, 1.84, 0);
    spike(b, 0.08, 0.4, BONE, s * 0.72, 2.12, -0.12);
    spike(b, 0.07, 0.32, BONE, s * 0.52, 2.08, 0.14);
    const arm = joint(b, s * 0.62, 1.74, 0, s > 0 ? Math.PI : 0, 0.5);
    block(arm, 0.28, 0.55, 0.3, SKIN, 0, -0.3, 0);
    block(arm, 0.32, 0.3, 0.34, LEATHER, 0, -0.68, 0);
    block(arm, 0.3, 0.26, 0.3, SKIN, 0, -0.92, 0);
    m.limbs.push(arm);
    if (s < 0) {
      // the right hand, holding the axe
      const axe = new THREE.Group();
      axe.position.set(0, -0.95, 0);
      block(axe, 0.08, 0.08, 1.3, '#6b4a2c', 0, 0, 0.42);
      block(axe, 0.06, 0.56, 0.4, '#9aa0a8', 0, 0.12, 0.95);
      spike(axe, 0.05, 0.3, '#9aa0a8', 0, 0.2, 1.25).rotation.x = Math.PI / 2;
      arm.add(axe);
      m.arm = arm;
    }
  }
  return m;
}

/**
 * A villager in Franconian dress.
 * @param {!Object} look shirt, vest, pants, hat ('toque' for a baker), dress,
 *     apron, beard, hair, fat
 * @return {!Object}
 */
export function makeVillager(look) {
  const m = model(2.2);
  const b = m.body;
  const skin = look.skin || '#e8b896';
  const wide = look.fat ? 0.2 : 0;
  for (const s of [-1, 1]) {
    const leg = joint(b, s * 0.13, 0.9, 0, s > 0 ? 0 : Math.PI, 0.6);
    if (!look.dress) {
      block(leg, 0.2, 0.42, 0.22, look.pants || '#4a3322', 0, -0.2, 0);
    }
    block(leg, 0.17, 0.36, 0.19, '#eeeae0', 0, -0.58, 0);
    block(leg, 0.2, 0.12, 0.3, '#2a1f18', 0, -0.84, 0.04);
    m.limbs.push(leg);
  }
  if (look.dress) {
    block(b, 0.62, 0.62, 0.5, look.dress, 0, 0.72, 0);
  }
  block(b, 0.56 + wide, 0.62, 0.34 + wide, look.shirt || '#f0ece0', 0, 1.22, 0);
  if (look.vest) {
    block(b, 0.6 + wide, 0.42, 0.38 + wide, look.vest, 0, 1.28, 0);
  }
  if (look.apron) {
    block(b, 0.5 + wide, 0.84, 0.04, '#f4f2ea', 0, 0.98, 0.2 + wide / 2);
  }
  const head = joint(b, 0, 1.68, 0.02, 0, 0);
  block(head, 0.34, 0.36, 0.34, skin, 0, 0, 0);
  block(head, 0.07, 0.1, 0.06, skin, 0, -0.02, 0.19);
  for (const s of [-1, 1]) {
    block(head, 0.05, 0.05, 0.02, '#2a2018', s * 0.08, 0.05, 0.17);
  }
  block(head, 0.36, 0.1, 0.36, look.hair || '#5a3a20', 0, 0.18, -0.02);
  if (look.beard) {
    block(head, 0.3, 0.16, 0.1, look.beard, 0, -0.14, 0.16);
  }
  if (look.hat === 'toque') {
    block(head, 0.3, 0.34, 0.3, '#ffffff', 0, 0.36, 0);
  } else if (look.hat) {
    block(head, 0.5, 0.05, 0.5, look.hat, 0, 0.2, 0);
    block(head, 0.3, 0.2, 0.3, look.hat, 0, 0.32, 0);
    block(head, 0.03, 0.28, 0.03, '#f0e6c8', 0.12, 0.42, -0.1).rotation.z = -0.4;
  }
  for (const s of [-1, 1]) {
    const arm = joint(b, s * (0.34 + wide / 2), 1.48, 0, s > 0 ? Math.PI : 0, 0.4);
    block(arm, 0.16, 0.5, 0.18, look.shirt || '#f0ece0', 0, -0.25, 0);
    block(arm, 0.14, 0.14, 0.14, skin, 0, -0.56, 0);
    m.limbs.push(arm);
  }
  return m;
}

/**
 * A wild boar; the old tusker is bigger, darker and has red eyes.
 * @param {boolean} old
 * @return {!Object}
 */
export function makeBoar(old) {
  const m = model(old ? 2.4 : 1.5);
  const b = m.body;
  const fur = old ? '#2b1e17' : '#4a3426';
  block(b, 0.72, 0.62, 1.15, fur, 0, 0.66, 0);
  block(b, 0.6, 0.2, 0.9, old ? '#1a120c' : '#33241a', 0, 1.0, -0.05);
  for (let k = 0; k < 5; k++) {
    spike(b, 0.06, 0.24, '#20160f', 0, 1.15, 0.42 - k * 0.2);
  }
  const head = joint(b, 0, 0.64, 0.62, 0, 0);
  block(head, 0.5, 0.46, 0.5, fur, 0, 0, 0.12);
  block(head, 0.26, 0.22, 0.26, '#8a6a5a', 0, -0.08, 0.44);
  for (const s of [-1, 1]) {
    spike(head, old ? 0.05 : 0.035, old ? 0.28 : 0.18, BONE, s * 0.13, 0.02, 0.44).rotation.x = -0.4;
    spike(head, 0.07, 0.18, fur, s * 0.17, 0.27, 0.02);
    block(head, 0.05, 0.05, 0.03, old ? '#ff3a10' : '#120c08', s * 0.15, 0.09, 0.37);
  }
  for (const [x, z, phase] of [
    [-0.22, 0.38, 0],
    [0.22, 0.38, Math.PI],
    [-0.22, -0.38, Math.PI],
    [0.22, -0.38, 0],
  ]) {
    const leg = joint(b, x, 0.38, z, phase, 0.6);
    block(leg, 0.16, 0.36, 0.17, '#3a2a1e', 0, -0.17, 0);
    block(leg, 0.17, 0.08, 0.19, '#1a120c', 0, -0.36, 0.01);
    m.limbs.push(leg);
  }
  block(b, 0.06, 0.24, 0.06, fur, 0, 0.82, -0.6).rotation.x = 0.5;
  if (old) {
    m.root.scale.setScalar(1.8);
  }
  return m;
}

/**
 * A grey wolf of the Steigerwald.
 * @return {!Object}
 */
export function makeWolf() {
  const m = model(1.8);
  const b = m.body;
  const fur = '#7d7a74';
  block(b, 0.46, 0.46, 1.15, fur, 0, 0.82, 0);
  block(b, 0.56, 0.56, 0.42, '#6a665f', 0, 0.88, 0.34);
  const head = joint(b, 0, 1.02, 0.7, 0, 0);
  block(head, 0.36, 0.34, 0.38, fur, 0, 0, 0.05);
  block(head, 0.2, 0.16, 0.3, '#8e8a84', 0, -0.06, 0.32);
  block(head, 0.08, 0.06, 0.04, '#1a1a1a', 0, -0.02, 0.48);
  for (const s of [-1, 1]) {
    spike(head, 0.07, 0.2, fur, s * 0.12, 0.25, -0.02);
    block(head, 0.05, 0.04, 0.03, '#e8c040', s * 0.1, 0.07, 0.24);
  }
  for (const [x, z, phase] of [
    [-0.16, 0.38, 0],
    [0.16, 0.38, Math.PI],
    [-0.16, -0.4, Math.PI],
    [0.16, -0.4, 0],
  ]) {
    const leg = joint(b, x, 0.62, z, phase, 0.7);
    block(leg, 0.13, 0.62, 0.14, '#6a665f', 0, -0.31, 0);
    m.limbs.push(leg);
  }
  block(b, 0.12, 0.12, 0.6, fur, 0, 0.9, -0.78).rotation.x = -0.6;
  return m;
}

/**
 * Moves the limbs for one frame: a stride when walking, a breath when
 * standing, an axe blow when striking, and a fall when dead.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed Metres per second.
 */
export function animate(m, dt, speed) {
  m.step += dt * (2 + speed * 1.5);
  const amount = Math.min(1, speed / 4);
  for (const limb of m.limbs) {
    limb.rotation.x = Math.sin(m.step + limb.userData.phase) * limb.userData.swing * amount;
  }
  m.body.position.y = Math.abs(Math.sin(m.step)) * 0.06 * amount + Math.sin(m.step * 0.3) * 0.01;
  if (m.strike > 0) {
    m.strike = Math.max(0, m.strike - dt);
    const t = 1 - m.strike / 0.45;
    if (m.arm) {
      // up and back, then down hard
      m.arm.rotation.x = t < 0.4 ? (-t / 0.4) * 2.6 : -2.6 + ((t - 0.4) / 0.6) * 3.4;
    } else {
      m.body.rotation.x = Math.sin(t * Math.PI) * 0.35;
    }
  }
  m.root.rotation.z = m.fallen * (Math.PI / 2);
}

/**
 * Starts a blow: the axe for the orc, a lunge for animals.
 * @param {!Object} m
 */
export function strike(m) {
  m.strike = 0.45;
}
