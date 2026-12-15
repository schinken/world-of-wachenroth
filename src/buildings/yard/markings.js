import * as THREE from 'three';
import {groundAt} from '../../world.js';
import {uvIn} from '../house-mesh.js';
import {off} from './shapes.js';

/**
 * A see-through mark on the ground: a tile laid as a rectangle, following
 * the land.
 * @param {!Object} data
 * @param {string} tile
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number=} alpha
 */
export function mark(data, tile, x, y, a, L, W, alpha = 1) {
  const n = Math.max(1, Math.ceil(L / 3));
  const k = Math.max(1, Math.ceil(W / 3));
  const P = (i, j) => {
    const [px, py] = off(x, y, a, (i / n - 0.5) * L, (j / k - 0.5) * W);
    return [px, groundAt(px, py) + 0.09, py];
  };
  const U = (i, j) => uvIn(tile, j / k, i / n, 'ground');
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < k; j++) {
      for (const [a0, b0] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        data.p.push(...P(i + a0, j + b0));
        data.u.push(...U(i + a0, j + b0));
        data.c.push(1, 1, 1, alpha);
      }
    }
  }
}

/**
 * Tyre tracks along a line of map points.
 * @param {!Object} data
 * @param {!Array<!Array<number>>} line
 * @param {number} w Gauge.
 * @param {number=} alpha
 */
export function tracks(data, line, w, alpha = 0.8) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const a = Math.atan2(by - ay, bx - ax);
    const n = Math.ceil(len / 4);
    for (let k = 0; k < n; k++) {
      mark(data, 'tracks', ax + ((bx - ax) * (k + 0.5)) / n, ay + ((by - ay) * (k + 0.5)) / n, a, len / n + 0.05, w, alpha);
    }
  }
}

/**
 * The see-through marks as one mesh.
 * @param {!Object} data
 * @param {!THREE.Texture} map
 * @return {!THREE.Mesh}
 */
export function markMesh(data, map) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.u, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(data.c, 4));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    map,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}
