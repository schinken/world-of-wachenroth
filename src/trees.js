/**
 * @fileoverview Trees, palisades and hedges.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {lumpy, merged, painted, scatter} from './mesh.js';
import {H, W, clamp, fileTrunk, groundAt, hash, nearHouse, pip, rng} from './world.js';

const TAU = Math.PI * 2;

/**
 * A conifer one metre high: a trunk and three lumpy cones.
 * @return {!THREE.BufferGeometry}
 */
function fir() {
  return merged([
    painted(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 5).translate(0, 0.15, 0), '#5a3c24', 0, 1),
    painted(new THREE.ConeGeometry(0.5, 0.45, 7).translate(0, 0.42, 0), '#2e5a2a', 0.03, 2),
    painted(new THREE.ConeGeometry(0.4, 0.38, 7).translate(0, 0.62, 0), '#336230', 0.03, 3),
    painted(new THREE.ConeGeometry(0.27, 0.34, 6).translate(0, 0.83, 0), '#386a34', 0.025, 4),
  ]);
}

/**
 * A broadleaf tree one metre high: a thick, bent trunk on roots and a big
 * crown of lumpy blobs.
 * @return {!THREE.BufferGeometry}
 */
function oak() {
  const bark = '#5e4028';
  const parts = [
    painted(new THREE.CylinderGeometry(0.07, 0.12, 0.42, 6).rotateZ(0.12).translate(0.02, 0.2, 0), bark, 0.01, 5),
    painted(new THREE.CylinderGeometry(0.04, 0.07, 0.26, 5).rotateZ(-0.5).translate(0.1, 0.46, 0), bark, 0.01, 13),
  ];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    parts.push(
      painted(
        new THREE.ConeGeometry(0.06, 0.2, 4).rotateZ(1.2).rotateY(a).translate(Math.cos(a) * 0.1, 0.03, -Math.sin(a) * 0.1),
        bark,
        0,
        14 + k
      )
    );
  }
  const greens = ['#4f8a2e', '#64a23a', '#3f7426', '#5a9634', '#6aa83e'];
  const blobs = [
    [0, 0.66, 0, 0.36],
    [0.2, 0.74, 0.1, 0.27],
    [-0.2, 0.7, -0.08, 0.27],
    [0.05, 0.86, -0.16, 0.24],
    [-0.08, 0.84, 0.18, 0.23],
  ];
  blobs.forEach(([x, y, z, r], k) => {
    parts.push(painted(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.82, 1).translate(x, y, z), greens[k], r * 0.18, 6 + k));
  });
  return merged(parts);
}

/**
 * A steppe tree one metre high: a thin crooked trunk under a wide flat crown.
 * @return {!THREE.BufferGeometry}
 */
function steppe() {
  const bark = '#6a4a30';
  return merged([
    painted(new THREE.CylinderGeometry(0.03, 0.06, 0.5, 5).rotateZ(0.25).translate(-0.06, 0.25, 0), bark, 0, 20),
    painted(new THREE.CylinderGeometry(0.025, 0.035, 0.35, 5).rotateZ(-0.6).translate(0.04, 0.6, 0), bark, 0, 21),
    painted(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 5).rotateZ(0.7).translate(-0.12, 0.62, 0.02), bark, 0, 22),
    painted(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.22, 1).translate(0.05, 0.8, 0), '#7a9a34', 0.05, 23),
    painted(new THREE.IcosahedronGeometry(0.32, 0).scale(1, 0.25, 1).translate(-0.2, 0.74, 0.12), '#8aa83c', 0.04, 24),
  ]);
}

/**
 * A sharpened palisade stake one metre high.
 * @return {!THREE.BufferGeometry}
 */
function stake() {
  return merged([
    painted(new THREE.CylinderGeometry(0.11, 0.13, 0.8, 5).translate(0, 0.4, 0), '#6b4a2c', 0, 9),
    painted(new THREE.ConeGeometry(0.11, 0.25, 5).translate(0, 0.92, 0), '#9a7a52', 0, 10),
  ]);
}

const IN_FOREST = MAP.areas.filter(a => a.k === 'forest');

/**
 * The trees of the survey: firs in the woods, oaks and limes elsewhere, some
 * already turning autumn-gold.
 * @param {!THREE.Group} group
 */
function trees(group) {
  const r = rng(3);
  const firs = [];
  const oaks = [];
  const steppes = [];
  // the surveyed trees, then woods and meadows filled in
  const spots = [];
  const t = MAP.trees;
  for (let i = 0; i < t.length; i += 3) {
    spots.push([t[i], t[i + 1], t[i + 2], IN_FOREST.some(a => pip(t[i], t[i + 1], a.p))]);
  }
  for (const a of MAP.areas) {
    const woods = a.k === 'forest';
    if (!woods && a.k !== 'meadow' && a.k !== 'orchard') {
      continue;
    }
    const step = woods ? 8 : a.k === 'orchard' ? 9 : 34;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.p.length; i += 2) {
      [x0, x1] = [Math.min(x0, a.p[i]), Math.max(x1, a.p[i])];
      [y0, y1] = [Math.min(y0, a.p[i + 1]), Math.max(y1, a.p[i + 1])];
    }
    for (let y = Math.max(y0, -80); y < Math.min(y1, H + 80); y += step) {
      for (let x = Math.max(x0, -80); x < Math.min(x1, W + 80); x += step) {
        const px = x + (r() - 0.5) * step * 0.8;
        const py = y + (r() - 0.5) * step * 0.8;
        if (r() < (woods ? 0.85 : 0.5) && pip(px, py, a.p) && !nearHouse(px, py, 3)) {
          spots.push([px, py, woods ? 13 + r() * 11 : 0, woods]);
        }
      }
    }
  }
  for (const [x, y, h, woods] of spots) {
    const tall = clamp(h || 9 + r() * 7, 6, 26);
    const pick = r();
    const isFir = pick < (woods ? 0.65 : 0.18);
    const z = groundAt(x, y) - 0.3;
    const g = 0.8 + r() * 0.4;
    if (isFir) {
      firs.push([x, y, z, tall * 0.42, tall, r() * TAU, [g, g, g]]);
    } else if (!woods && pick > 0.72) {
      steppes.push([x, y, z, tall * 0.9, tall * 0.75, r() * TAU, [g, g * (0.9 + r() * 0.2), g * 0.9]]);
    } else {
      const gold = r() < 0.12;
      oaks.push([x, y, z, tall * 0.75, tall, r() * TAU, gold ? [1.9, 1.2, 0.4] : [g, g * (0.9 + r() * 0.2), g]]);
    }
    fileTrunk(x, y, tall * 0.03 + 0.15);
  }
  scatter(group, fir(), firs);
  scatter(group, oak(), oaks);
  scatter(group, steppe(), steppes);
}

/**
 * Fences become palisades of sharpened stakes, hedges rows of bushes.
 * @param {!THREE.Group} group
 */
function fences(group) {
  const r = rng(5);
  const stakes = [];
  for (const f of MAP.fences) {
    along(f, 0.75, (x, y) => {
      const g = 0.8 + r() * 0.4;
      stakes.push([x, y, groundAt(x, y) - 0.2, 1, 1.3 + r() * 0.6, r() * TAU, [g, g, g], 0.14]);
    });
  }
  scatter(group, stake(), stakes);
  const bushes = [];
  for (const h of MAP.hedges) {
    along(h, 1.4, (x, y) => {
      const s = 0.8 + r() * 0.5;
      bushes.push([x, y, groundAt(x, y) + 0.3, s, s * 1.1, r() * TAU, [0.8 + r() * 0.3, 0.9 + r() * 0.2, 0.8]]);
    });
  }
  scatter(group, painted(new THREE.IcosahedronGeometry(0.9, 0), '#3f6e2a', 0.12, 12), bushes);
}

/**
 * Calls back at even steps along a line.
 * @param {!Array<number>} p
 * @param {number} step
 * @param {function(number, number)} fn
 */
function along(p, step, fn) {
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2];
    const ay = p[i - 1];
    const len = Math.hypot(p[i] - ax, p[i + 1] - ay);
    for (let d = 0; d < len; d += step) {
      fn(ax + ((p[i] - ax) * d) / len, ay + ((p[i + 1] - ay) * d) / len);
    }
  }
}

/**
 * Ponds as flat, shiny water.
 * @param {!THREE.Group} group
 */

/**
 * Builds trees, palisades and hedges into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const group = new THREE.Group();
  trees(group);
  fences(group);
  scene.add(group);
}
