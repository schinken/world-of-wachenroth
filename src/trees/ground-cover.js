import * as THREE from 'three';
import {PONDS, groundAt, hash, pip} from '../world.js';
import {shapeOf} from './tree-shapes.js';
import {felled, landAt, paved, wetAt} from './tree-land.js';
import {material} from './tree-rendering.js';

const TAU = Math.PI * 2;

// Ground cover grows within this distance.
const COVER = 55;

const COVER_KINDS = ['grass', 'flowers', 'hay', 'fern', 'jungle', 'mushroom', 'reed', 'lily'];
const COVER_STEP = 1.5;

/**
 * What grows in one cell of ground cover, if anything, and how big.
 * @param {number} x
 * @param {number} y
 * @param {number} p A random number for the cell.
 * @return {?Array} Kind and size.
 */
function coverAt(x, y, p) {
  const wet = wetAt(x, y);
  if (wet === 2) {
    // lilies on ponds, near the bank
    const deep = wetAt(x + 9, y) + wetAt(x - 9, y) + wetAt(x, y + 9) + wetAt(x, y - 9) === 8;
    const off = wetAt(x + 3, y) + wetAt(x - 3, y) + wetAt(x, y + 3) + wetAt(x, y - 3) < 8;
    if (p > 0.16 || deep || off) {
      return null;
    }
    return ['lily', 1 + p * 5];
  }
  if (paved(x, y)) {
    return null;
  }
  if (wet === 1) {
    if (p < 0.22) return ['reed', 1 + p * 1.5];
    return p < 0.42 ? ['jungle', 1.2 + p * 2] : null;
  }
  switch (felled(x, y) ? 'meadow' : landAt(x, y)) {
    case 'forest':
      if (p < 0.3) return ['fern', 1.2 + p * 6];
      if (p < 0.4) return ['grass', 0.6 + p];
      if (p < 0.43) return ['mushroom', 0.4 + p * 2];
      return p < 0.45 ? ['jungle', 1.2 + p * 2] : null;
    case 'meadow':
    case 'park':
    case 'orchard':
    case 'cem':
    case 'play':
    case 'scrub':
      if (p < 0.34) return ['grass', 0.6 + p];
      if (p < 0.46) return ['flowers', 0.55 + p];
      return null;
    case 'farm':
      if (p < 0.28) return ['hay', 0.7 + p];
      if (p < 0.34) return ['grass', 0.6 + p];
      return null;
    case '':
      return p < 0.26 ? ['grass', 0.6 + p] : null;
  }
  if (p < 0.12) return ['grass', 0.5 + p];
  return p < 0.15 ? ['hay', 0.5 + p] : null;
}

/**
 * The pond at a point, if any.
 * @param {number} x
 * @param {number} y
 * @return {?Object} p (outline) and level.
 */
function pondAt(x, y) {
  return PONDS.find(a => pip(x, y, a.p)) || null;
}

/**
 * The height of the water surface at a point in a pond or river.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function waterAt(x, y) {
  const pond = pondAt(x, y);
  return Math.max(pond ? pond.level + 0.02 : -Infinity, groundAt(x, y) + 0.06);
}

/**
 * Ground cover round the camera: one mesh per kind.
 * @param {!THREE.Group} group
 * @return {function(number, number)} Refills the cover round a point.
 */
export function cover(group) {
  const reach = Math.ceil(COVER / COVER_STEP);
  const max = (2 * reach + 1) ** 2;
  const meshes = COVER_KINDS.map(kind => {
    const mesh = new THREE.InstancedMesh(shapeOf(kind), material('cover', COVER), max);
    mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  /**
   * Refills the cover round a point.
   * @param {number} cx
   * @param {number} cy
   */
  function refill(cx, cy) {
    for (const mesh of meshes) {
      mesh.count = 0;
    }
    const i0 = Math.round(cx / COVER_STEP);
    const j0 = Math.round(cy / COVER_STEP);
    for (let j = j0 - reach; j <= j0 + reach; j++) {
      for (let i = i0 - reach; i <= i0 + reach; i++) {
        const x = (i + hash(i, j * 3 + 1) - 0.5) * COVER_STEP;
        const y = (j + hash(i * 5, j + 7) - 0.5) * COVER_STEP;
        if ((x - cx) ** 2 + (y - cy) ** 2 > COVER * COVER) {
          continue;
        }
        const what = coverAt(x, y, hash(i * 7 + 3, j * 11 + 5));
        if (!what) {
          continue;
        }
        const [kind, size] = what;
        const mesh = meshes[COVER_KINDS.indexOf(kind)];
        const z = kind === 'lily' ? waterAt(x, y) : groundAt(x, y) - 0.05;
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(i, j) * TAU);
        m4.compose(p.set(x, z, y), q, s.set(size, size * (0.8 + hash(j, i) * 0.4), size));
        mesh.setMatrixAt(mesh.count, m4);
        const g = 0.85 + hash(i + 9, j) * 0.3;
        mesh.setColorAt(mesh.count, c.setRGB(g, g, g * 0.95));
        mesh.count++;
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return refill;
}
