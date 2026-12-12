/**
 * @fileoverview Helpers to build meshes: triangles, quads, beams and spikes
 * into lists of corners and colours, lumpy painted geometries, and many
 * copies of one shape in chunks.
 */

import * as THREE from 'three';
import {cellKey, hash} from './world-math.js';

export const tone = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f);
export const WOOD = '#4a2f1c';

/**
 * Adds a triangle with a colour per corner.
 * @param {!Object} m Lists pos and col to add to.
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} c
 * @param {!THREE.Color} ca
 * @param {!THREE.Color=} cb
 * @param {!THREE.Color=} cc
 */
export function tri(m, a, b, c, ca, cb = ca, cc = ca) {
  m.pos.push(...a, ...b, ...c);
  m.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
}

/**
 * Adds a four-cornered face, corners in order around it.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} c
 * @param {!Array<number>} d
 * @param {!THREE.Color} ca
 * @param {!THREE.Color=} cb
 * @param {!THREE.Color=} cc
 * @param {!THREE.Color=} cd
 */
export function quad(m, a, b, c, d, ca, cb = ca, cc = ca, cd = ca) {
  tri(m, a, b, c, ca, cb, cc);
  tri(m, a, c, d, ca, cc, cd);
}

/**
 * Adds a square beam from a to b.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t Thickness.
 * @param {!THREE.Color} c
 */
export function beam(m, a, b, t, c) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const helper = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3()
    .crossVectors(dir, helper)
    .normalize()
    .multiplyScalar(t / 2);
  const u = new THREE.Vector3()
    .crossVectors(s, dir)
    .normalize()
    .multiplyScalar(t / 2);
  const ring = [
    [s.x + u.x, s.y + u.y, s.z + u.z],
    [-s.x + u.x, -s.y + u.y, -s.z + u.z],
    [-s.x - u.x, -s.y - u.y, -s.z - u.z],
    [s.x - u.x, s.y - u.y, s.z - u.z],
  ];
  const dark = c.clone().multiplyScalar(0.75);
  for (let i = 0; i < 4; i++) {
    const o = ring[i];
    const n = ring[(i + 1) % 4];
    quad(
      m,
      [a[0] + o[0], a[1] + o[1], a[2] + o[2]],
      [a[0] + n[0], a[1] + n[1], a[2] + n[2]],
      [b[0] + n[0], b[1] + n[1], b[2] + n[2]],
      [b[0] + o[0], b[1] + o[1], b[2] + o[2]],
      i % 2 ? c : dark,
    );
  }
}

/**
 * Adds an iron or bone spike: a four-sided point.
 * @param {!Object} m
 * @param {!Array<number>} at Where it stands.
 * @param {number} h
 * @param {number} w
 * @param {!THREE.Color} c
 */
export function spike(m, at, h, w, c) {
  const [x, y, z] = at;
  const tip = [x, y + h, z];
  const ring = [
    [x - w, y, z - w],
    [x + w, y, z - w],
    [x + w, y, z + w],
    [x - w, y, z + w],
  ];
  const dark = c.clone().multiplyScalar(0.7);
  for (let i = 0; i < 4; i++) {
    tri(m, ring[i], ring[(i + 1) % 4], tip, i % 2 ? c : dark, i % 2 ? c : dark, c);
  }
}

/**
 * Turns lists of corners and colours into one flat-shaded mesh.
 * @param {!Object} m
 * @return {!THREE.Mesh}
 */
export function meshOf(m) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true, side: THREE.DoubleSide}));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Pushes every vertex a little, the same way wherever corners coincide, so a
 * shape stays closed but looks hand-made.
 * @param {!THREE.BufferGeometry} geo
 * @param {number} amount
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function lumpy(geo, amount, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000));
    const h = axis => (hash(k[0] * 7 + k[1] * 13 + axis + seed, k[2] * 3 + k[1]) - 0.5) * 2 * amount;
    p.setXYZ(i, p.getX(i) + h(1), p.getY(i) + h(2), p.getZ(i) + h(3));
  }
  return geo;
}

/**
 * A geometry in one colour, ready to be merged.
 * @param {!THREE.BufferGeometry} geo
 * @param {string} color
 * @param {number} lump
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function painted(geo, color, lump, seed) {
  const g = lumpy(geo.index ? geo.toNonIndexed() : geo, lump, seed);
  g.deleteAttribute('uv');
  const c = tone(color);
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) {
    col[i] = c.r;
    col[i + 1] = c.g;
    col[i + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * Merges painted geometries into one with flat normals.
 * @param {!Array<!THREE.BufferGeometry>} list
 * @return {!THREE.BufferGeometry}
 */
export function merged(list) {
  const pos = [];
  const col = [];
  for (const g of list) {
    pos.push(...g.attributes.position.array);
    col.push(...g.attributes.color.array);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Many copies of one shape, in chunks of 256 m so the camera can skip the
 * chunks it does not see.
 * @param {!THREE.Group} group
 * @param {!THREE.BufferGeometry} geo
 * @param {!Array<!Array<number>>} items x, y, z, width, height, turn, colour
 */
export function scatter(group, geo, items) {
  const chunks = new Map();
  for (const it of items) {
    const k = cellKey(Math.floor(it[0] / 256), Math.floor(it[1] / 256));
    if (!chunks.has(k)) {
      chunks.set(k, []);
    }
    chunks.get(k).push(it);
  }
  const mat = new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true});
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const c = new THREE.Color();
  for (const list of chunks.values()) {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, w, h, turn, tint, tilt = 0.05], i) => {
      e.set((hash(i, 3) - 0.5) * tilt, turn, (hash(i, 4) - 0.5) * tilt);
      q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, z, y), q, new THREE.Vector3(w, h, w));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, c.setRGB(...tint));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
