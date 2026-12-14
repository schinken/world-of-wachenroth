// Props and vehicles share the same vertex layout, each with its own texture atlas.
import * as THREE from 'three';

export const WHITE = [1, 1, 1];

/**
 * An empty bag of triangles: corners, normals, texture coordinates, tints
 * and the tile and glow of each corner.
 * @return {!Object}
 */
export const bag = () => ({pos: [], nor: [], uv: [], col: [], tile: []});

/**
 * Adds one corner.
 * @param {!Object} b
 * @param {!THREE.Vector3} p
 * @param {!THREE.Vector3} n
 * @param {number} u
 * @param {number} v
 * @param {!Array<number>} c
 * @param {number} tile
 * @param {number} glow
 */
export function corner(b, p, n, u, v, c, tile, glow) {
  b.pos.push(p.x, p.y, p.z);
  b.nor.push(n.x, n.y, n.z);
  b.uv.push(u, v);
  b.col.push(c[0], c[1], c[2]);
  b.tile.push(tile, glow);
}

/**
 * A tint as linear RGB from a hex colour, times a factor.
 * @param {string} hex
 * @param {number=} f
 * @return {!Array<number>}
 */
export function tint(hex, f = 1) {
  const c = new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
  return [c.r * f, c.g * f, c.b * f];
}

/**
 * Copies a bag into another through a matrix.
 * @param {!Object} dst
 * @param {!Object} src
 * @param {!THREE.Matrix4} m
 */
export function put(dst, src, m) {
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < src.pos.length; i += 3) {
    p.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(m);
    n.set(src.nor[i], src.nor[i + 1], src.nor[i + 2])
      .applyMatrix3(nm)
      .normalize();
    dst.pos.push(p.x, p.y, p.z);
    dst.nor.push(n.x, n.y, n.z);
    dst.col.push(src.col[i], src.col[i + 1], src.col[i + 2]);
  }
  dst.uv.push(...src.uv);
  dst.tile.push(...src.tile);
}

/**
 * A matrix from a position, a turn about the up axis, a lean and a scale.
 * @param {number} x
 * @param {number} y Height.
 * @param {number} z
 * @param {number=} turn
 * @param {number|!Array<number>=} s
 * @param {number=} tx Lean about x.
 * @param {number=} tz Lean about z.
 * @return {!THREE.Matrix4}
 */
export function at(x, y, z, turn = 0, s = 1, tx = 0, tz = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, turn, tz, 'YXZ'));
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sc);
}

/**
 * Adds a flat four-cornered face with its own texture coordinates.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} p Four corners in order.
 * @param {!Array<!Array<number>>} uv Four texture coordinates in tiles.
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} glow
 */
export function face(b, p, uv, tile, c = WHITE, glow = 0) {
  const v = p.map(q => new THREE.Vector3(...q));
  const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
  for (const k of [0, 1, 2, 0, 2, 3]) {
    corner(b, v[k], n, uv[k][0], uv[k][1], c, tile, glow);
  }
}

/**
 * Turns every triangle whose corners run the wrong way round for its
 * normals, so lighting does not flip on two-sided faces.
 * @param {!Object} b
 */
function windings(b) {
  const p = b.pos;
  const swap = (list, i, n) => {
    for (let k = 0; k < n; k++) {
      const a = (i + 1) * n + k;
      const c = (i + 2) * n + k;
      [list[a], list[c]] = [list[c], list[a]];
    }
  };
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9;
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const n = b.nor;
    const dot = nx * (n[i] + n[i + 3] + n[i + 6]) + ny * (n[i + 1] + n[i + 4] + n[i + 7]) + nz * (n[i + 2] + n[i + 5] + n[i + 8]);
    if (dot < 0) {
      swap(b.pos, 3 * t, 3);
      swap(b.nor, 3 * t, 3);
      swap(b.col, 3 * t, 3);
      swap(b.uv, 3 * t, 2);
      swap(b.tile, 3 * t, 2);
    }
  }
}

/**
 * Turns a bag into a geometry for a tiled material.
 * @param {!Object} b
 * @param {?function(number, number, number): number} height Height over the
 *     ground of a corner, for darkening near the ground, or null for none.
 * @return {!THREE.BufferGeometry}
 */
export function geometryOf(b, height) {
  windings(b);
  const n = b.pos.length / 3;
  const tile = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    tile[3 * i] = b.tile[2 * i];
    tile[3 * i + 1] = b.tile[2 * i + 1];
    tile[3 * i + 2] = height ? height(b.pos[3 * i], b.pos[3 * i + 1], b.pos[3 * i + 2]) : 99;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  geo.setAttribute('tileGlow', new THREE.BufferAttribute(tile, 3));
  geo.computeBoundingSphere();
  return geo;
}
