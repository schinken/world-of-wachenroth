import * as THREE from 'three';
import {rng} from './tree-textures.js';
import {TAU, UP, ballPoints, card, geometryOf, newShape, ribbon, tube, v3} from './tree-kit.js';

/**
 * A round bush of leaf cards, one unit high.
 * @param {string} cell
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function bush(cell, seed) {
  const r = rng(seed);
  const m = newShape();
  const c = v3(0, 0.48, 0);
  for (const d of ballPoints(13, r)) {
    if (d.y < -0.6) {
      continue;
    }
    const at = c.clone().add(v3(d.x * 0.3, d.y * 0.24, d.z * 0.3));
    card(m, at, d.clone().add(v3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.5)), 0.3, (r() - 0.5) * 1.2, cell, {
      center: v3(0, 0.25, 0),
      lift: 0.4,
      ao: [0.5, 1.05, 0.1, 0.9],
      sway: [0.2, 0.4],
    });
  }
  return geometryOf(m);
}

/**
 * A jungle plant: big paddle leaves arching out of the ground.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function jungle(seed) {
  const r = rng(seed);
  const m = newShape();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.6;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const tall = i % 2 ? 0.8 : 0.55;
    const reach = 0.55 + r() * 0.3;
    const at = (f, h) =>
      out
        .clone()
        .multiplyScalar(reach * f)
        .add(v3(0, tall * h, 0));
    const spine = [at(0.05, 0.25), at(0.35, 0.85), at(0.7, 1), at(1, 0.7)];
    // a bare stalk up to the leaf
    tube(m, [v3(0, 0, 0), spine[0]], [0.012, 0.01], {sides: 3, reps: 1, bark: 'pale', span: 0.1, ao0: 0.5, ao1: 0.7});
    // the leaf faces up and out, a little cupped
    ribbon(m, spine, v3(-out.z, 0, out.x).multiplyScalar(0.2), 'bigleaf', {
      normal: out.clone().multiplyScalar(0.4),
      lift: 1,
      ao: [0.45, 1.05, 0, 0.9],
      sway: [0, 0.6],
      widths: [0.1, 0.9, 1, 0.45],
    });
  }
  return geometryOf(m);
}

/**
 * A fern: arching fronds round a centre.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function fern(seed) {
  const r = rng(seed);
  const m = newShape();
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const lift = 0.7 + r() * 0.4;
    const spine = [
      v3(0, 0, 0),
      out
        .clone()
        .multiplyScalar(0.45)
        .add(v3(0, 0.45 * lift, 0)),
      out
        .clone()
        .multiplyScalar(0.9)
        .add(v3(0, 0.22 * lift, 0)),
    ];
    ribbon(m, spine, v3(-out.z, 0, out.x).multiplyScalar(0.24), 'fern', {
      normal: v3(0, 1, 0),
      lift: 0,
      ao: [0.45, 1.05, 0, 0.5],
      sway: [0, 0.5],
      widths: [0.6, 1, 0.7],
    });
  }
  return geometryOf(m);
}

/**
 * A giant bramble: thick thorny vines curling up out of the ground.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function bramble(seed) {
  const r = rng(seed);
  const m = newShape();
  const vines = 6;
  for (let i = 0; i < vines; i++) {
    const a = (i / vines) * TAU + r() * 0.8;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    const reach = 0.25 + r() * 0.25;
    const tall = 0.6 + r() * 0.4;
    // up and out, then curling back over like a hook
    const hook = [
      [0, 0],
      [0.12, 0.35],
      [0.22, 0.7],
      [0.42, 0.95],
      [0.66, 0.92],
      [0.76, 0.72],
      [0.68, 0.56],
      [0.56, 0.62],
    ];
    const curve = new THREE.CatmullRomCurve3(
      hook.map(([o, u], k) =>
        out
          .clone()
          .multiplyScalar(0.12 + o * reach * 1.4)
          .add(v3(0, u * tall, 0))
          .addScaledVector(side, Math.sin(k + i) * 0.05),
      ),
    );
    const n = 8;
    const pts = curve.getPoints(n - 1);
    const rads = pts.map((p, k) => 0.065 * (1 - (k / (n - 1)) * 0.88));
    tube(m, pts, rads, {sides: 4, reps: 1, bark: 'pale', twist: 0.4, ao0: 0.5, ao1: 0.9, v0: r() * 0.3, span: 0.6});
    for (let k = 1; k < n - 1; k += 2) {
      const facing = out.clone().applyAxisAngle(UP, k * 1.3);
      card(m, pts[k], facing, 0.13, k * 0.9, 'thorn', {center: v3(0, 0, 0), lift: 0.4, ao: [0.8, 1, 0, 1], sway: [0, 0]});
    }
  }
  return geometryOf(m);
}

/**
 * Crossed cards of one picture standing on the ground.
 * @param {string} cell
 * @param {number} cards
 * @param {number} sway Of the top.
 * @return {!THREE.BufferGeometry}
 */
export function crossed(cell, cards, sway) {
  const m = newShape();
  for (let i = 0; i < cards; i++) {
    const a = (i / cards) * Math.PI + 0.3;
    ribbon(m, [v3(0, 0, 0), v3(0, 1, 0)], v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.5), cell, {
      normal: UP,
      lift: 0,
      ao: [0.6, 1.05, 0, 1],
      sway: [0, sway],
    });
  }
  return geometryOf(m);
}

/**
 * Lily pads lying on the water.
 * @return {!THREE.BufferGeometry}
 */
export function lily() {
  const m = newShape();
  card(m, v3(0, 0.02, 0), UP, 0.5, 0, 'lily', {normal: UP, lift: 0, ao: [1, 1, 0, 1], sway: [0.3, 0.3], solid: true});
  return geometryOf(m);
}
