/**
 * @fileoverview The machines of Wachenroth as dwarf and goblin steam
 * contraptions: riveted iron, brass, big wheels and smoke stacks. Each
 * model is built once from parts with painted textures out of one atlas
 * (vehicle-textures.js), in full and as a coarser far version.
 *
 * A model is built in its own space: ground at y 0, nose towards +x, its
 * right side towards +z. What turns (wheels, flywheels, the mixer drum) is
 * a part of its own, built about its own z axis, so it can spin.
 */

import * as THREE from 'three';
import {CELL, GRID, PAD, PICTURES, REP, T, atlas} from './vehicle-textures.js';
import {rng} from '../world-math.js';

const TAU = Math.PI * 2;
const WHITE = [1, 1, 1];
// While true the kit builds the far version: fewer sides, no small bits.
let LOW = false;

// ------------------------------------------------------------------- kit

/**
 * An empty bag of triangles.
 * @return {!Object}
 */
const bag = () => ({pos: [], nor: [], uv: [], col: [], tile: []});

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
function corner(b, p, n, u, v, c, tile, glow) {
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
function put(dst, src, m) {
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
 * A matrix from a position, a turn about the up axis, a scale and leans.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number=} turn About y.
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
 * Adds a box w long (x), h high (y, from 0 up) and d wide (z).
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} glow
 */
function box(b, m, w, h, d, tile, c = WHITE, glow = 0) {
  if (LOW && [w, h, d].sort((p, q) => p - q)[1] < 0.09) {
    return;
  }
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const pic = PICTURES.includes(tile);
  const rep = REP[tile];
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, -1, 0], d, h],
    [[-1, 0, 0], [0, 0, 1], [0, -1, 0], d, h],
    [[0, 1, 0], [1, 0, 0], [0, 0, 1], w, d],
    [[0, -1, 0], [1, 0, 0], [0, 0, -1], w, d],
    [[0, 0, 1], [1, 0, 0], [0, -1, 0], w, h],
    [[0, 0, -1], [-1, 0, 0], [0, -1, 0], w, h],
  ];
  const half = [w / 2, h / 2, d / 2];
  for (const [nn, uu, vv, du, dv] of faces) {
    // the underside never shows
    if (nn[1] < 0) {
      continue;
    }
    const n = new THREE.Vector3(...nn).applyMatrix3(nm).normalize();
    const pts = [];
    for (const [su, sv] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const p = new THREE.Vector3(
        nn[0] * half[0] + uu[0] * su * half[0] + vv[0] * sv * half[0],
        nn[1] * half[1] + uu[1] * su * half[1] + vv[1] * sv * half[1] + h / 2,
        nn[2] * half[2] + uu[2] * su * half[2] + vv[2] * sv * half[2],
      ).applyMatrix4(m);
      let u = (su + 1) / 2;
      let v = (sv + 1) / 2;
      if (!pic) {
        u *= du / rep;
        v *= dv / rep;
      }
      pts.push([p, u, v]);
    }
    for (const k of [0, 1, 2, 0, 2, 3]) {
      corner(b, pts[k][0], n, pts[k][1], pts[k][2], c, tile, glow);
    }
  }
}

/**
 * Adds a side outline (x, y) pushed out d wide along z: car bodies, cabs,
 * skips. The two sides take the tile laid flat, the rim runs around.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {!Array<!Array<number>>} outline Corners, counter-clockwise.
 * @param {number} d
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} rimTile
 * @param {!Array<number>=} rimC
 */
function prism(b, m, outline, d, tile, c = WHITE, rimTile = tile, rimC = c) {
  const part = bag();
  const rep = REP[tile];
  const pts = outline.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  for (const s of [1, -1]) {
    const n = new THREE.Vector3(0, 0, s);
    for (const t of tris) {
      const order = s > 0 ? t : [t[0], t[2], t[1]];
      for (const k of order) {
        const [x, y] = outline[k];
        corner(part, new THREE.Vector3(x, y, (s * d) / 2), n, (s * x) / rep, -y / rep, c, tile, 0);
      }
    }
  }
  let run = 0;
  const rr = REP[rimTile];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = new THREE.Vector3(y1 - y0, -(x1 - x0), 0).normalize();
    const q = [
      [x0, y0, d / 2, run, 0],
      [x1, y1, d / 2, run + len, 0],
      [x1, y1, -d / 2, run + len, d],
      [x0, y0, -d / 2, run, d],
    ];
    for (const k of [0, 2, 1, 0, 3, 2]) {
      corner(part, new THREE.Vector3(q[k][0], q[k][1], q[k][2]), n, q[k][3] / rr, q[k][4] / rr, rimC, rimTile, 0);
    }
    run += len;
  }
  put(b, part, m);
}

/**
 * Adds a board from a to e, w wide (across, level) and h thick.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} w
 * @param {number} h
 * @param {number} tile
 * @param {!Array<number>=} c
 */
function plank(b, a, e, w, h, tile, c = WHITE) {
  const dir = new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
  const len = dir.length();
  dir.normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir);
  const m = new THREE.Matrix4().makeBasis(dir, up, side);
  m.setPosition((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2);
  box(b, m.multiply(new THREE.Matrix4().makeTranslation(0, -h / 2, 0)), len, h, w, tile, c);
}

/**
 * Sweeps a ring along a line of points: pipes, rails, bars, rims.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} path
 * @param {!Array<number>} radii
 * @param {number} sides
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {?number=} cap Tile for the ends, or null for open ends.
 * @param {number=} glow
 */
function tube(b, path, radii, sides, tile, c = WHITE, cap = null, glow = 0) {
  if (LOW && Math.max(...radii) < 0.045) {
    return;
  }
  if (LOW) {
    sides = Math.max(4, Math.round(sides * 0.6));
  }
  const pts = path.map(p => new THREE.Vector3(...p));
  const n = pts.length;
  const tan = pts.map((p, i) =>
    pts[Math.min(i + 1, n - 1)]
      .clone()
      .sub(pts[Math.max(i - 1, 0)])
      .normalize(),
  );
  const ref = Math.abs(tan[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const nor = [new THREE.Vector3().crossVectors(tan[0], ref).normalize()];
  for (let i = 1; i < n; i++) {
    const q = nor[i - 1].clone().sub(tan[i].clone().multiplyScalar(nor[i - 1].dot(tan[i])));
    nor.push(q.lengthSq() > 1e-9 ? q.normalize() : nor[i - 1].clone());
  }
  const dist = [0];
  for (let i = 1; i < n; i++) {
    dist.push(dist[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const big = Math.max(...radii);
  const around = Math.max(1, Math.round((TAU * big) / REP[tile]));
  const ring = (i, k) => {
    const a = (k / sides) * TAU;
    const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
    const dir = nor[i]
      .clone()
      .multiplyScalar(Math.cos(a))
      .add(bi.multiplyScalar(Math.sin(a)));
    const i0 = Math.max(i - 1, 0);
    const i1 = Math.min(i + 1, n - 1);
    const slope = (radii[i1] - radii[i0]) / (dist[i1] - dist[i0] || 1);
    const normal = dir.clone().sub(tan[i].clone().multiplyScalar(slope)).normalize();
    return [pts[i].clone().add(dir.multiplyScalar(radii[i])), normal, (k / sides) * around, -dist[i] / REP[tile]];
  };
  for (let i = 0; i + 1 < n; i++) {
    for (let k = 0; k < sides; k++) {
      const q = [ring(i, k), ring(i, k + 1), ring(i + 1, k + 1), ring(i + 1, k)];
      for (const j of [0, 2, 1, 0, 3, 2]) {
        corner(b, q[j][0], q[j][1], q[j][2], q[j][3], c, tile, glow);
      }
    }
  }
  if (cap === null) {
    return;
  }
  for (const [i, s] of [
    [0, -1],
    [n - 1, 1],
  ]) {
    if (radii[i] < 0.001) {
      continue;
    }
    const normal = tan[i].clone().multiplyScalar(s);
    const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
    const pic = PICTURES.includes(cap);
    const f = pic ? 0.5 : radii[i] / REP[cap];
    for (let k = 0; k < sides; k++) {
      const tri = [null, k, k + 1].map(kk => {
        if (kk === null) {
          return [pts[i], pic ? 0.5 : 0, pic ? 0.5 : 0];
        }
        const a = (kk / sides) * TAU;
        const p = pts[i]
          .clone()
          .add(nor[i].clone().multiplyScalar(Math.cos(a) * radii[i]))
          .add(bi.clone().multiplyScalar(Math.sin(a) * radii[i]));
        return [p, (pic ? 0.5 : 0) + Math.cos(a) * f, (pic ? 0.5 : 0) + Math.sin(a) * f * s];
      });
      for (const j of s > 0 ? [0, 1, 2] : [0, 2, 1]) {
        corner(b, tri[j][0], normal, tri[j][1], tri[j][2], c, cap, glow);
      }
    }
  }
}

/**
 * A straight round bar from a to e.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} r
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} sides
 * @param {?number=} cap
 */
function bar(b, a, e, r, tile, c = WHITE, sides = 6, cap = null) {
  tube(b, [a, e], [r, r], sides, tile, c, cap);
}

/**
 * Turns a profile of [radius, height] pairs about the up axis, the last
 * ring closed with a cap if asked.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {!Array<!Array<number>>} profile
 * @param {number} sides
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {?number=} cap
 * @param {number=} glow
 * @param {?number=} capBottom Tile of a cap on the first ring.
 */
function lathe(b, m, profile, sides, tile, c = WHITE, cap = null, glow = 0, capBottom = null) {
  if (LOW) {
    sides = Math.max(5, Math.round(sides * 0.6));
  }
  const part = bag();
  const n = profile.length;
  const pic = PICTURES.includes(tile);
  const big = Math.max(...profile.map(([r]) => r));
  const around = pic ? 1 : Math.max(1, Math.round((TAU * big) / REP[tile]));
  const dist = [0];
  for (let i = 1; i < n; i++) {
    dist.push(dist[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  }
  const total = dist[n - 1] || 1;
  const norm = profile.map((_, i) => {
    const a = profile[Math.max(i - 1, 0)];
    const e = profile[Math.min(i + 1, n - 1)];
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
    return [(e[1] - a[1]) / len, -(e[0] - a[0]) / len];
  });
  const vert = (i, k) => {
    const a = (k / sides) * TAU;
    const [r, y] = profile[i];
    const [nr, ny] = norm[i];
    return [
      new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      new THREE.Vector3(Math.cos(a) * nr, ny, Math.sin(a) * nr),
      (k / sides) * around,
      pic ? 1 - dist[i] / total : -dist[i] / REP[tile],
    ];
  };
  for (let i = 0; i + 1 < n; i++) {
    for (let k = 0; k < sides; k++) {
      const q = [vert(i, k), vert(i, k + 1), vert(i + 1, k + 1), vert(i + 1, k)];
      for (const j of [0, 2, 1, 0, 3, 2]) {
        corner(part, q[j][0], q[j][1], q[j][2], q[j][3], c, tile, glow);
      }
    }
  }
  for (const [i, t, s] of [
    [n - 1, cap, 1],
    [0, capBottom, -1],
  ]) {
    if (t === null) {
      continue;
    }
    const [r, y] = profile[i];
    const capPic = PICTURES.includes(t);
    const up = new THREE.Vector3(0, s, 0);
    const uvOf = (x, z) => (capPic ? [0.5 + x / (2 * r), 0.5 + z / (2 * r)] : [x / REP[t], z / REP[t]]);
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * TAU;
      const a1 = ((k + 1) / sides) * TAU;
      const pts = [
        [0, 0],
        [Math.cos(a1) * r, Math.sin(a1) * r],
        [Math.cos(a0) * r, Math.sin(a0) * r],
      ];
      for (const [x, z] of s > 0 ? pts : [pts[0], pts[2], pts[1]]) {
        const [u, v] = uvOf(x, z);
        corner(part, new THREE.Vector3(x, y, z), up, u, v, c, t, glow);
      }
    }
  }
  put(b, part, m);
}

/**
 * Adds a lumpy ball: hay, gravel heaps, sacks.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} detail 0 or 1.
 * @param {number} lump
 * @param {number} seed
 * @param {number} tile
 * @param {!Array<number>=} c
 */
function blob(b, m, detail, lump, seed, tile, c = WHITE) {
  let geo = new THREE.IcosahedronGeometry(1, LOW ? 0 : detail);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeCorners(geo);
  const p = geo.attributes.position;
  const r = rng(seed);
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (r() - 0.5) * 2 * lump;
    // a flat bottom, so it sits on what carries it
    p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i) * k, -0.35), p.getZ(i) * k);
  }
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  geo = geo.toNonIndexed();
  const p2 = geo.attributes.position;
  const nn = geo.attributes.normal;
  const pv = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const rep = REP[tile];
  for (let i = 0; i < p2.count; i += 3) {
    // the texture laid on from the side the triangle faces most
    const a = new THREE.Vector3().fromBufferAttribute(p2, i);
    const f = new THREE.Vector3()
      .fromBufferAttribute(p2, i + 1)
      .sub(a)
      .cross(new THREE.Vector3().fromBufferAttribute(p2, i + 2).sub(a));
    const ax = Math.abs(f.x) > Math.abs(f.y) && Math.abs(f.x) > Math.abs(f.z) ? 0 : Math.abs(f.y) > Math.abs(f.z) ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      pv.fromBufferAttribute(p2, i + k);
      nv.fromBufferAttribute(nn, i + k);
      corner(b, pv, nv, (ax === 0 ? pv.z : pv.x) / rep, (ax === 1 ? pv.z : -pv.y) / rep, c, tile, 0);
    }
  }
}

/**
 * Welds coinciding corners of a geometry, so a lumpy ball stays closed.
 * @param {!THREE.BufferGeometry} geo
 * @return {!THREE.BufferGeometry}
 */
function mergeCorners(geo) {
  const p = geo.attributes.position;
  const keys = new Map();
  const index = [];
  const pos = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(',');
    if (!keys.has(k)) {
      keys.set(k, pos.length / 3);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    index.push(keys.get(k));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(index);
  return out;
}

/**
 * Adds a flat four-cornered face, the tile's picture laid on once.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} p Four corners in order.
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} glow
 */
function face(b, p, tile, c = WHITE, glow = 0) {
  const v = p.map(q => new THREE.Vector3(...q));
  const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
  const uv = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  for (const k of [0, 1, 2, 0, 2, 3]) {
    corner(b, v[k], n, uv[k][0], uv[k][1], c, tile, glow);
  }
}

// ------------------------------------------------------------ material

let MATERIAL = null;

/**
 * The one material of all machines: the atlas, repeated per tile in the
 * shader, tinted by the corner colours, glowing where a corner says so,
 * darker near the ground.
 * @return {!THREE.Material}
 */
export function material() {
  if (MATERIAL) {
    return MATERIAL;
  }
  const tex = new THREE.CanvasTexture(atlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  MATERIAL = new THREE.MeshLambertMaterial({map: tex, vertexColors: true, side: THREE.DoubleSide});
  MATERIAL.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 tileGlow;\nflat varying vec2 vTile;\nvoid main() {\nvTile = tileGlow.xy;')
      .replace(
        '#include <beginnormal_vertex>',
        'vColor.rgb *= 0.6 + 0.4 * clamp(tileGlow.z / 0.9, 0.0, 1.0);\n#include <beginnormal_vertex>',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'flat varying vec2 vTile;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `float tileNo = floor(vTile.x + 0.5);
        vec2 cellXY = vec2(mod(tileNo, ${GRID}.0), floor(tileNo / ${GRID}.0));
        vec2 dx = dFdx(vMapUv) * ${CELL - 2 * PAD}.0;
        vec2 dy = dFdy(vMapUv) * ${CELL - 2 * PAD}.0;
        float lod = clamp(0.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.0, 4.0);
        vec2 st = (cellXY * ${CELL}.0 + ${PAD}.0 + fract(vMapUv) * ${CELL - 2 * PAD}.0) / ${GRID * CELL}.0;
        diffuseColor *= textureLod(map, st, lod);`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTile.y;');
  };
  return MATERIAL;
}

/**
 * Turns every triangle whose corners run the wrong way round for its
 * normals, so lighting does not flip on two-sided faces.
 * @param {!Object} b
 */
function windings(b) {
  const p = b.pos;
  const n = b.nor;
  const swap = (list, t, k) => {
    for (let j = 0; j < k; j++) {
      const a = (t * 3 + 1) * k + j;
      const c = (t * 3 + 2) * k + j;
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
    if (nx * (n[i] + n[i + 3] + n[i + 6]) + ny * (n[i + 1] + n[i + 4] + n[i + 7]) + nz * (n[i + 2] + n[i + 5] + n[i + 8]) < 0) {
      swap(b.pos, t, 3);
      swap(b.nor, t, 3);
      swap(b.col, t, 3);
      swap(b.uv, t, 2);
      swap(b.tile, t, 2);
    }
  }
}

/**
 * Turns a bag into a geometry for the material.
 * @param {!Object} b
 * @param {boolean} shadeFeet Darken corners near y 0.
 * @return {!THREE.BufferGeometry}
 */
export function geometryOf(b, shadeFeet) {
  windings(b);
  const n = b.pos.length / 3;
  const tile = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    tile[3 * i] = b.tile[2 * i];
    tile[3 * i + 1] = b.tile[2 * i + 1];
    tile[3 * i + 2] = shadeFeet ? b.pos[3 * i + 1] : 9;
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

// ---------------------------------------------------------- common bits

const IRON = tint('#8a8a90');
const DARK = tint('#5a5658');
// Thin brass rings catch the dark end of the brass tile; lift them.
const SHINE = [1.5, 1.35, 1.1];

/**
 * A smoke stack with a flared, crowned top, standing at x, y, z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} h
 * @param {number} r
 * @param {number=} tile
 */
function stack(b, x, y, z, h, r, tile = T.SOOT) {
  lathe(
    b,
    at(x, y, z),
    [
      [r * 1.15, 0],
      [r, 0.12],
      [r, h * 0.8],
      [r * 1.9, h * 0.96],
      [r * 1.7, h],
    ],
    8,
    tile,
    WHITE,
    T.SOOT,
  );
  lathe(
    b,
    at(x, y + h * 0.3, z),
    [
      [r * 1.12, 0],
      [r * 1.12, 0.08],
    ],
    8,
    T.BRASS,
    SHINE,
  );
  if (!LOW) {
    // the crown's points
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      tube(
        b,
        [
          [x + Math.cos(a) * r * 1.75, y + h, z + Math.sin(a) * r * 1.75],
          [x + Math.cos(a) * r * 1.95, y + h + r * 0.8, z + Math.sin(a) * r * 1.95],
        ],
        [r * 0.25, 0],
        4,
        T.SOOT,
      );
    }
  }
}

/**
 * An upright boiler with brass bands and a domed top.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} z
 * @param {number} r
 * @param {number} h
 * @param {number} tile
 * @param {!Array<number>} c
 */
function boilerUp(b, x, y, z, r, h, tile, c) {
  lathe(
    b,
    at(x, y, z),
    [
      [r, 0],
      [r, h],
      [r * 0.85, h + r * 0.35],
      [r * 0.45, h + r * 0.6],
      [0.001, h + r * 0.66],
    ],
    10,
    tile,
    c,
  );
  for (const f of [0.15, 0.55, 0.92]) {
    lathe(
      b,
      at(x, y + h * f, z),
      [
        [r * 1.04, 0],
        [r * 1.04, 0.09],
      ],
      8,
      T.BRASS,
      SHINE,
    );
  }
}

/**
 * A round brass head lamp looking forward (+x), glowing.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} r
 */
function headLamp(b, x, y, z, r) {
  tube(
    b,
    [
      [x - r * 1.2, y, z],
      [x, y, z],
    ],
    [r * 0.7, r],
    8,
    T.BRASS,
    WHITE,
    null,
  );
  tube(
    b,
    [
      [x, y, z],
      [x + 0.02, y, z],
    ],
    [r, r],
    8,
    T.BRASS,
    WHITE,
    T.LAMP,
    0.9,
  );
}

/**
 * A mudguard arching over a wheel at x, z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} z
 * @param {number} r Wheel radius.
 * @param {number} w Width.
 * @param {!Array<number>} c
 * @param {number=} from Start angle from the front.
 * @param {number=} to End angle.
 */
function fender(b, x, z, r, w, c, from = 0.25, to = Math.PI - 0.15) {
  const n = LOW ? 3 : 6;
  const rr = r + 0.1;
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const a = from + ((to - from) * k) / n;
    pts.push([x + Math.cos(a) * rr, r + Math.sin(a) * rr]);
  }
  for (let k = 0; k < n; k++) {
    const [x0, y0] = pts[k];
    const [x1, y1] = pts[k + 1];
    face(
      b,
      [
        [x0, y0, z - w / 2],
        [x1, y1, z - w / 2],
        [x1, y1, z + w / 2],
        [x0, y0, z + w / 2],
      ],
      T.PAINT,
      c,
    );
  }
  // a brass edge along the outside
  if (!LOW) {
    tube(
      b,
      pts.map(([px, py]) => [px, py + 0.01, z + (Math.sign(z || 1) * w) / 2]),
      pts.map(() => 0.03),
      4,
      T.BRASS,
    );
  }
}

/**
 * A leather seat with a back, facing +x.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w Width along z.
 */
function seat(b, x, y, z, w) {
  // where the hero sits when he rides it
  b.seat = [x, y + 0.16, z];
  box(b, at(x, y, z), 0.5, 0.16, w, T.LEATHER);
  box(b, at(x - 0.25, y + 0.05, z, 0, 1, 0, 0.18), 0.12, 0.55, w, T.LEATHER);
}

/**
 * A steering column and wheel for a driver sitting at x, z, facing +x.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Foot of the column.
 * @param {number} z
 * @param {number} h
 */
function steering(b, x, y, z, h) {
  bar(b, [x, y, z], [x - 0.2, y + h, z], 0.03, T.IRON, IRON);
  tube(
    b,
    [
      [x - 0.26, y + h - 0.03, z],
      [x - 0.14, y + h + 0.03, z],
    ],
    [0.2, 0.2],
    10,
    T.BRASS,
    WHITE,
    null,
  );
}

/**
 * A chassis frame: two side beams and cross beams, from x0 to x1.
 * @param {!Object} b
 * @param {number} x0
 * @param {number} x1
 * @param {number} y
 * @param {number} half Half the distance between the beams.
 */
function frame(b, x0, x1, y, half) {
  for (const s of [-1, 1]) {
    box(b, at((x0 + x1) / 2, y, s * half), x1 - x0, 0.2, 0.14, T.IRON, IRON);
  }
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    box(b, at(x, y + 0.02, 0), 0.14, 0.16, half * 2, T.IRON, IRON);
  }
}

/**
 * A plate with a picture on both sides, standing along x at side z.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Bottom.
 * @param {number} z
 * @param {number} w
 * @param {number} h
 * @param {number} tile
 */
function plaque(b, x, y, z, w, h, tile) {
  const s = Math.sign(z) || 1;
  const zz = z + s * 0.012;
  const p = [
    [x - w / 2, y, zz],
    [x + w / 2, y, zz],
    [x + w / 2, y + h, zz],
    [x - w / 2, y + h, zz],
  ];
  // seen from outside the picture reads left to right
  face(b, s > 0 ? p : [p[1], p[0], p[3], p[2]], tile);
}

/**
 * A board with a picture on its front, facing +x, standing on posts.
 * @param {!Object} b
 * @param {number} x
 * @param {number} y Bottom.
 * @param {number} w Width along z.
 * @param {number} h
 * @param {number} tile
 */
function board(b, x, y, w, h, tile) {
  box(b, at(x - 0.04, y - 0.02, 0), 0.06, h + 0.04, w + 0.04, T.PLANKS);
  face(
    b,
    [
      [x, y, w / 2],
      [x, y, -w / 2],
      [x, y + h, -w / 2],
      [x, y + h, w / 2],
    ],
    tile,
  );
  for (const s of [-1, 1]) {
    bar(b, [x - 0.05, y - 0.3, s * w * 0.35], [x - 0.05, y + 0.05, s * w * 0.35], 0.03, T.IRON, IRON, 4);
  }
}

// --------------------------------------------------------------- wheels

/**
 * A wheel about the z axis: a tyre band and two painted faces with spokes,
 * a brass hub poking out either side.
 * @param {number} r
 * @param {number} w
 * @param {string} color Paint of spokes and felloe.
 * @param {string} type 'spoke', 'cleat' (a tractor's driving wheel) or
 *     'fly' (a flywheel: thin, no tyre).
 * @return {!Object}
 */
function wheelBag(r, w, color, type) {
  const b = bag();
  const c = tint(color);
  const sides = r > 0.7 ? 14 : 10;
  const band = type === 'cleat' ? T.CLEATS : type === 'fly' ? T.IRON : T.TREAD;
  tube(
    b,
    [
      [0, 0, -w / 2],
      [0, 0, w / 2],
    ],
    [r, r],
    sides,
    band,
    type === 'fly' ? c : WHITE,
    T.WHEEL,
  );
  // recolour the faces: the band stays as painted, the picture is tinted
  for (let i = 0; i < b.tile.length / 2; i++) {
    if (b.tile[2 * i] === T.WHEEL) {
      b.col.splice(3 * i, 3, ...c);
    }
  }
  if (type === 'cleat' && !LOW) {
    // the cleats stick out of the band
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      box(b, at(Math.cos(a) * (r - 0.03), Math.sin(a) * (r - 0.03), 0, 0, 1, 0, a - Math.PI / 2), 0.1, 0.09, w * 0.95, T.IRON, DARK);
    }
  }
  const hub = Math.max(0.08, r * 0.2);
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0, 0, (s * w) / 2],
        [0, 0, s * (w / 2 + hub * 0.8)],
      ],
      [hub, hub * 0.55],
      6,
      T.BRASS,
      WHITE,
      T.COG,
    );
  }
  return b;
}

// ---------------------------------------------------------------- models
// Each model returns its body bag, its turning parts and where its smoke
// comes out. A part: key of its shape, place [x, y, z] in the model, a
// turn about y and a lean about z of its axis, how it spins ('road' with
// the distance travelled, 'time' always), how fast, and whether it steers.

/**
 * A wheel part.
 * @param {number} x
 * @param {number} z
 * @param {number} r
 * @param {number} w
 * @param {string} color
 * @param {string=} type
 * @param {boolean=} steer
 * @return {!Object}
 */
function wheelPart(x, z, r, w, color, type = 'spoke', steer = false) {
  return {key: `wheel:${r}:${w}:${color}:${type}`, at: [x, r, z], turn: 0, lean: 0, spin: 'road', rate: -1 / r, steer, r};
}

/**
 * A dwarf's steam buggy: a riveted tub with a leather bench, a brass
 * boiler at the back and a crowned stack.
 * @param {string} color
 * @param {number} seed
 * @return {!Object}
 */
function buggy(color, seed) {
  const b = bag();
  const c = tint(color);
  const r = rng(seed);
  frame(b, -1.35, 1.35, 0.36, 0.42);
  // the tub, side on: a long nose, the dip of the seat, the boiler deck
  const outline = [
    [-1.45, 0.52],
    [1.3, 0.52],
    [1.62, 0.66],
    [1.62, 0.86],
    [1.4, 1.0],
    [0.45, 1.06],
    [0.3, 0.92],
    [-0.62, 0.92],
    [-0.7, 1.0],
    [-1.45, 1.0],
  ];
  prism(b, at(0, 0, 0), outline, 1.24, T.PAINT, c, T.PAINT, c);
  // a brass band along the sides and a strip down the nose
  for (const s of [-1, 1]) {
    box(b, at(-0.05, 0.78, s * 0.63), 2.8, 0.07, 0.04, T.BRASS);
  }
  box(b, at(1.0, 1.04, 0), 0.9, 0.04, 0.12, T.BRASS);
  // a riveted ram on the nose
  prism(
    b,
    at(1.62, 0, 0),
    [
      [0, 0.5],
      [0.15, 0.55],
      [0.17, 0.76],
      [0, 0.82],
    ],
    1.0,
    T.IRON,
    IRON,
  );
  for (const z of [-0.42, 0.42]) {
    headLamp(b, 1.62, 1.0, z, 0.13);
  }
  seat(b, -0.1, 0.92, 0, 1.0);
  steering(b, 0.35, 0.95, -0.28, 0.42);
  boilerUp(b, -1.05, 1.0, 0, 0.36, 0.62, T.PAINT, c);
  stack(b, -1.05, 1.86, 0, 0.75, 0.1);
  // a little firebox door glowing at the back
  face(
    b,
    [
      [-1.46, 0.6, 0.26],
      [-1.46, 0.6, -0.26],
      [-1.46, 0.88, -0.26],
      [-1.46, 0.88, 0.26],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // brass pipes from the boiler along both sides to the front
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [-1.05, 1.15, s * 0.3],
        [-0.8, 0.98, s * 0.66],
        [0.4, 0.98, s * 0.66],
        [1.3, 0.72, s * 0.66],
      ],
      [0.045, 0.045, 0.045, 0.045],
      5,
      T.BRASS,
    );
  }
  for (const [x, rr] of [
    [1.05, 0.42],
    [-0.95, 0.5],
  ]) {
    for (const s of [-1, 1]) {
      fender(b, x, s * 0.8, rr, 0.32, c);
    }
  }
  // some have a folded hood behind the seat, some a spare wheel
  const extra = seed % 3;
  if (extra === 1) {
    prism(
      b,
      at(0, 0, 0),
      [
        [-0.72, 0.95],
        [-0.25, 0.95],
        [-0.32, 1.35],
        [-0.5, 1.5],
        [-0.7, 1.42],
      ],
      1.22,
      T.CANVAS,
      tint('#5a4632'),
      T.CANVAS,
      tint('#6a5440'),
    );
  } else if (extra === 2 && !LOW) {
    put(b, wheelBag(0.42, 0.16, '#e8c870', 'spoke'), at(-1.62, 0.95, 0, Math.PI / 2));
  }
  // a whistle and a pennant on the stack's side
  if (r() < 0.6) {
    bar(b, [-1.25, 1.6, 0.22], [-1.25, 2.3, 0.22], 0.02, T.IRON, IRON);
    face(
      b,
      [
        [-1.25, 2.3, 0.22],
        [-1.25, 2.1, 0.22],
        [-0.85, 2.18, 0.22],
        [-0.85, 2.22, 0.22],
      ],
      T.CANVAS,
      tint(r() < 0.5 ? '#c0302a' : '#e8c040'),
    );
  }
  return {
    body: b,
    parts: [
      wheelPart(1.05, -0.8, 0.42, 0.2, '#e8c870', 'spoke', true),
      wheelPart(1.05, 0.8, 0.42, 0.2, '#e8c870', 'spoke', true),
      wheelPart(-0.95, -0.8, 0.5, 0.24, '#e8c870'),
      wheelPart(-0.95, 0.8, 0.5, 0.24, '#e8c870'),
    ],
    stacks: [[-1.05, 2.7, 0]],
    len: 3.4,
    wid: 1.9,
    hook: null,
  };
}

// Tractor paints: body, wheels, canopy; the first is the Lagerhaus's.
const TRACTORS = [
  ['#3a8a3c', '#c03020', '#d8c8a0'],
  ['#3a8a3c', '#c03020', '#a8b890'],
  ['#c8501c', '#3a3430', '#d8c8a0'],
];

/**
 * A steam tractor, a "Bulldog": a boiler barrel on big wheels, the driving
 * wheels huge and cleated, a flywheel at the side and a canopy.
 * @param {number} k Which paint; the first carries the Lagerhaus's sign.
 * @return {!Object}
 */
function tractor(k) {
  const b = bag();
  const [body, wheels, roof] = TRACTORS[k];
  const c = tint(body);
  frame(b, -1.55, 1.75, 0.5, 0.38);
  // the boiler barrel and its smokebox with the round door in front
  tube(
    b,
    [
      [-0.75, 1.3, 0],
      [1.45, 1.3, 0],
    ],
    [0.52, 0.52],
    12,
    T.PAINT,
    c,
    null,
  );
  for (const x of [-0.6, 0.35, 1.3]) {
    tube(
      b,
      [
        [x, 1.3, 0],
        [x + 0.1, 1.3, 0],
      ],
      [0.55, 0.55],
      12,
      T.BRASS,
      SHINE,
    );
  }
  tube(
    b,
    [
      [1.45, 1.3, 0],
      [1.9, 1.3, 0],
    ],
    [0.56, 0.56],
    12,
    T.SOOT,
    WHITE,
    T.BOILER,
  );
  box(b, at(1.65, 0.5, 0), 0.5, 0.35, 0.9, T.IRON, IRON);
  stack(b, 1.68, 1.75, 0, 1.25, 0.15);
  // the cylinder on top, with a brass dome
  box(b, at(0.95, 1.72, 0), 0.8, 0.32, 0.5, T.IRON, IRON);
  lathe(
    b,
    at(0.15, 1.75, 0),
    [
      [0.2, 0],
      [0.2, 0.15],
      [0.14, 0.28],
      [0.001, 0.32],
    ],
    8,
    T.BRASS,
  );
  // the firebox at the back, glowing through its grille
  box(b, at(-1.05, 0.45, 0), 0.65, 1.3, 0.95, T.PAINT, c);
  face(
    b,
    [
      [-1.38, 0.6, 0.3],
      [-1.38, 0.6, -0.3],
      [-1.38, 1.0, -0.3],
      [-1.38, 1.0, 0.3],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // the driver's footplate, seat and wheel
  box(b, at(-1.55, 0.55, 0), 0.5, 0.12, 1.2, T.PLANKS);
  seat(b, -1.2, 1.75, 0, 0.6);
  box(b, at(-1.2, 1.4, 0), 0.3, 0.36, 0.3, T.IRON, IRON);
  steering(b, -0.75, 1.6, -0.2, 0.5);
  // canopy on four posts, high enough for an orc on the seat
  for (const x of [-1.7, 1.25]) {
    for (const s of [-1, 1]) {
      bar(b, [x, x < 0 ? 0.6 : 1.7, s * 0.62], [x, 3.43, s * 0.62], 0.04, T.IRON, IRON, 5);
    }
  }
  prism(
    b,
    at(-0.2, 0, 0, Math.PI / 2),
    [
      [-0.85, 3.4],
      [0.85, 3.4],
      [0.85, 3.48],
      [0, 3.63],
      [-0.85, 3.48],
    ],
    3.3,
    T.CANVAS,
    tint(roof),
    T.CANVAS,
    tint(roof, 0.75),
  );
  // great fenders over the driving wheels, a toolbox on each
  for (const s of [-1, 1]) {
    fender(b, -0.95, s * 0.98, 0.95, 0.5, c, 0.2, Math.PI - 0.3);
    box(b, at(-0.9, 1.92, s * 0.98), 0.6, 0.18, 0.4, T.PLANKS);
  }
  // the hook at the back
  bar(b, [-1.6, 0.6, 0], [-2.0, 0.6, 0], 0.05, T.IRON, IRON);
  tube(
    b,
    [
      [-2.0, 0.6, -0.08],
      [-2.0, 0.6, 0.08],
    ],
    [0.1, 0.1],
    6,
    T.IRON,
    IRON,
  );
  headLamp(b, 1.95, 1.95, -0.3, 0.12);
  // a sign of the Lagerhaus on the barrel's sides
  if (k === 0) {
    plaque(b, 0.4, 1.0, 0.53, 0.7, 0.55, T.SIGN_L);
    plaque(b, 0.4, 1.0, -0.53, 0.7, 0.55, T.SIGN_L);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.35, -0.75, 0.5, 0.22, wheels, 'spoke', true),
      wheelPart(1.35, 0.75, 0.5, 0.22, wheels, 'spoke', true),
      wheelPart(-0.95, -0.98, 0.95, 0.45, wheels, 'cleat'),
      wheelPart(-0.95, 0.98, 0.95, 0.45, wheels, 'cleat'),
      {key: `wheel:0.55:0.1:${wheels}:fly`, at: [0.2, 1.25, 0.72], turn: 0, lean: 0, spin: 'road', rate: -3, steer: false, r: 0.55},
    ],
    stacks: [[1.68, 3.05, 0]],
    len: 4.0,
    wid: 2.3,
    hook: [-2.0, 0.6],
  };
}

/**
 * A wooden farm wagon with sideboards, towed by a drawbar.
 * @param {string} load 'hay', 'sacks', 'gravel' or 'empty'.
 * @return {!Object}
 */
function trailer(load) {
  const b = bag();
  const r = rng(load.length * 7);
  frame(b, -1.7, 1.7, 0.55, 0.5);
  box(b, at(0, 0.75, 0), 3.6, 0.12, 1.9, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(0, 0.87, s * 0.92), 3.6, 0.5, 0.08, T.PLANKS);
    for (const x of [-1.7, -0.55, 0.55, 1.7]) {
      box(b, at(x, 0.75, s * 0.97), 0.1, 0.68, 0.06, T.IRON, IRON);
    }
  }
  for (const x of [-1.76, 1.76]) {
    box(b, at(x, 0.87, 0), 0.08, 0.5, 1.84, T.PLANKS);
  }
  // the drawbar to the front hook
  bar(b, [1.2, 0.5, -0.45], [2.7, 0.6, 0], 0.05, T.IRON, IRON);
  bar(b, [1.2, 0.5, 0.45], [2.7, 0.6, 0], 0.05, T.IRON, IRON);
  tube(
    b,
    [
      [2.7, 0.6, -0.06],
      [2.7, 0.6, 0.06],
    ],
    [0.08, 0.08],
    6,
    T.IRON,
    IRON,
  );
  if (load === 'hay') {
    blob(b, at(0, 1.25, 0, 0, [1.95, 0.85, 1.15]), 1, 0.12, 3, T.HAY);
    blob(b, at(-0.4, 1.75, 0.1, 0.4, [1.3, 0.55, 0.85]), 1, 0.15, 4, T.HAY);
    blob(b, at(0.9, 1.55, -0.2, 0.2, [0.9, 0.5, 0.75]), 0, 0.2, 5, T.HAY);
  } else if (load === 'sacks') {
    for (let i = 0; i < 9; i++) {
      const x = -1.25 + (i % 3) * 1.0 + (r() - 0.5) * 0.2;
      const z = i < 6 ? (i < 3 ? -0.45 : 0.45) : (r() - 0.5) * 0.3;
      const y = i < 6 ? 1.05 : 1.5;
      blob(b, at(x, y, z, r() * 0.4, [0.45, 0.3, 0.38]), 0, 0.15, 10 + i, T.SACK);
    }
  } else if (load === 'gravel') {
    blob(b, at(0, 0.95, 0, 0, [1.75, 0.6, 0.9]), 1, 0.12, 7, T.GRAVEL);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.1, -0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(1.1, 0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(-1.1, -0.85, 0.48, 0.18, '#a8784a'),
      wheelPart(-1.1, 0.85, 0.48, 0.18, '#a8784a'),
    ],
    stacks: [],
    len: 3.7,
    wid: 2.0,
    hook: null,
    bar: 2.7,
  };
}

/**
 * The cab of a steam waggon, its boiler standing upright in the front, the
 * stack through the roof. From x0 forward 1.55 m.
 * @param {!Object} b
 * @param {number} x0
 * @param {!Array<number>} c
 * @param {number} sign Tile of the plates on the doors.
 */
function cab(b, x0, c, sign, top = null) {
  const x1 = x0 + 1.55;
  // the boiler front: a rounded nose
  prism(
    b,
    at(0, 0, 0),
    [
      [x1 - 0.55, 0.75],
      [x1 + 0.05, 0.75],
      [x1 + 0.1, 1.5],
      [x1 - 0.05, 1.75],
      [x1 - 0.55, 1.75],
    ],
    2.0,
    T.PAINT,
    c,
  );
  face(
    b,
    [
      [x1 + 0.111, 0.85, 0.45],
      [x1 + 0.111, 0.85, -0.45],
      [x1 + 0.111, 1.3, -0.45],
      [x1 + 0.111, 1.3, 0.45],
    ],
    T.GRILLE,
    WHITE,
    0.6,
  );
  boilerUp(b, x1 - 0.55, 1.75, 0, 0.42, 0.7, T.BRASS, WHITE);
  // walls: low doors at the sides with the plates, posts, the back wall
  for (const s of [-1, 1]) {
    box(b, at(x0 + 0.5, 0.75, s * 0.96), 1.0, 0.85, 0.08, T.PAINT, c);
    plaque(b, x0 + 0.5, 0.88, s * 1.0, 0.75, 0.55, sign);
    for (const x of [x0 + 0.05, x1 - 0.1]) {
      bar(b, [x, 1.6, s * 0.95], [x, 2.65, s * 0.95], 0.05, T.IRON, IRON, 5);
    }
  }
  box(b, at(x0, 0.75, 0), 0.1, 1.95, 2.0, T.PAINT, c);
  // the roof, its eaves curling up a little
  prism(
    b,
    at(x0 + 0.7, 0, 0, Math.PI / 2),
    [
      [-1.15, 2.62],
      [1.15, 2.62],
      [1.2, 2.72],
      [0.6, 2.82],
      [-0.6, 2.82],
      [-1.2, 2.72],
    ],
    1.95,
    T.IRON,
    IRON,
    T.PAINT,
    c.map(v => v * 0.75),
  );
  stack(b, x1 - 0.55, 2.5, 0, 1.3, 0.14);
  if (top !== null) {
    board(b, x1 - 0.02, 2.95, 1.9, 0.46, top);
  }
  seat(b, x0 + 0.45, 1.05, 0.25, 1.0);
  steering(b, x0 + 0.95, 0.9, -0.5, 0.75);
  box(b, at(x0 + 0.8, 0.7, 0), 1.6, 0.08, 1.9, T.PLANKS);
  for (const s of [-1, 1]) {
    headLamp(b, x1 + 0.1, 1.85, s * 0.7, 0.13);
  }
}

/**
 * Röckelein's concrete mixer: a steam waggon with a great striped drum
 * leaning back over the rear wheels, a chute and a ladder.
 * @return {!Object}
 */
function mixer() {
  const b = bag();
  const c = tint('#2f55b0');
  frame(b, -2.9, 2.9, 0.6, 0.45);
  box(b, at(-0.6, 0.75, 0), 4.6, 0.12, 1.6, T.IRON, IRON);
  cab(b, 1.35, c, T.SIGN_R, T.BOARD_R);
  // the drum's cradle: a frame at each end, a roller ring at the front
  for (const [x, h] of [
    [0.9, 1.25],
    [-2.3, 1.95],
  ]) {
    for (const s of [-1, 1]) {
      bar(b, [x, 0.8, s * 0.7], [x, h, s * 0.45], 0.07, T.IRON, IRON, 5);
    }
    box(b, at(x, h - 0.1, 0), 0.18, 0.18, 1.1, T.IRON, IRON);
  }
  // the chute at the back and the ladder up to the mouth
  plank(b, [-2.75, 2.3, 0], [-3.45, 1.7, 0], 0.5, 0.06, T.CONCRETE);
  for (const s of [-1, 1]) {
    plank(b, [-2.75, 2.3, s * 0.25], [-3.45, 1.7, s * 0.25], 0.05, 0.2, T.IRON, IRON);
  }
  for (const z of [0.62, 0.98]) {
    bar(b, [-2.75, 0.75, z], [-2.95, 2.6, z], 0.035, T.IRON, IRON, 4);
  }
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    bar(b, [-2.75 - 0.2 * t, 0.75 + 1.85 * t, 0.62], [-2.75 - 0.2 * t, 0.75 + 1.85 * t, 0.98], 0.025, T.IRON, IRON, 4);
  }
  // a water tank behind the cab
  tube(
    b,
    [
      [0.95, 1.2, -0.6],
      [0.95, 1.2, 0.6],
    ],
    [0.32, 0.32],
    10,
    T.PAINT,
    c,
    T.IRON,
  );
  for (const s of [-1, 1]) {
    fender(b, 2.25, s * 0.95, 0.62, 0.42, c);
    fender(b, -1.75, s * 0.95, 0.62, 0.42, c, 0.15, Math.PI - 0.15);
  }
  return {
    body: b,
    parts: [
      wheelPart(2.25, -0.95, 0.62, 0.3, '#2a2a30', 'spoke', true),
      wheelPart(2.25, 0.95, 0.62, 0.3, '#2a2a30', 'spoke', true),
      wheelPart(-1.2, -0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-1.2, 0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-2.3, -0.95, 0.62, 0.36, '#2a2a30'),
      wheelPart(-2.3, 0.95, 0.62, 0.36, '#2a2a30'),
      {key: 'drum', at: [-0.65, 2.05, 0], turn: -Math.PI / 2, lean: -0.22, spin: 'time', rate: 1.3, steer: false},
    ],
    stacks: [[2.35, 3.9, 0]],
    len: 6.4,
    wid: 2.3,
    hook: null,
  };
}

/**
 * The mixer's drum about its own z axis, the mouth towards +z.
 * @return {!Object}
 */
function drumBag() {
  const b = bag();
  const part = bag();
  const profile = [
    [0.3, -2.0],
    [0.85, -1.45],
    [1.0, -0.8],
    [1.0, 0.35],
    [0.78, 1.2],
    [0.42, 1.85],
    [0.42, 2.05],
  ];
  lathe(part, at(0, 0, 0), profile, 12, T.DRUM, WHITE, T.CONCRETE, 0, T.COG);
  // spiral blades on the outside, the way a drum's fins show
  for (let k = 0; k < 2 && !LOW; k++) {
    const path = [];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7;
      const y = -1.5 + t * 2.8;
      const a = k * Math.PI + t * TAU * 1.1;
      const rr = y < -0.8 ? 0.85 + ((y + 1.45) / 0.65) * 0.15 : y > 0.35 ? 1.0 - ((y - 0.35) / 0.85) * 0.22 : 1.0;
      path.push([Math.cos(a) * (rr + 0.02), y, Math.sin(a) * (rr + 0.02)]);
    }
    tube(
      part,
      path,
      path.map(() => 0.05),
      4,
      T.IRON,
      tint('#d8d0c0'),
    );
  }
  // the ring gear around the belly
  lathe(
    part,
    at(0, -0.5, 0),
    [
      [1.06, 0],
      [1.06, 0.14],
    ],
    12,
    T.BRASS,
  );
  put(b, part, new THREE.Matrix4().makeRotationX(Math.PI / 2));
  return b;
}

/**
 * A steam lorry with a flat bed of crates and barrels: Getränke Braun.
 * @return {!Object}
 */
function lorry() {
  const b = bag();
  const c = tint('#7a2048');
  frame(b, -2.6, 2.9, 0.6, 0.45);
  cab(b, 1.35, c, T.SIGN_B);
  box(b, at(-0.6, 0.8, 0), 3.9, 0.12, 2.0, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(-0.6, 0.92, s * 0.97), 3.9, 0.3, 0.06, T.PAINT, c);
  }
  const r = rng(5);
  for (let i = 0; i < 6; i++) {
    const x = -2.1 + (i % 3) * 0.75;
    const z = i < 3 ? -0.45 : 0.45;
    // a beer barrel lying across
    tube(
      b,
      [
        [x, 1.25, z - 0.4],
        [x, 1.25, z],
        [x, 1.25, z + 0.4],
      ],
      [0.3, 0.36, 0.3],
      8,
      T.PLANKS,
      WHITE,
      T.PLANKS,
    );
    if (!LOW) {
      for (const dz of [-0.25, 0.25]) {
        tube(
          b,
          [
            [x, 1.25, z + dz - 0.03],
            [x, 1.25, z + dz + 0.03],
          ],
          [0.35, 0.35],
          8,
          T.IRON,
          IRON,
        );
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.05 + (i % 2) * 0.6;
    const z = i < 2 ? -0.45 : 0.45;
    const h = 0.4 + r() * 0.1;
    box(b, at(x, 0.92, z, r() * 0.1), 0.55, h, 0.8, T.PLANKS, tint('#e8c080'));
    box(b, at(x, 0.92 + h, z, r() * 0.2), 0.5, 0.35, 0.75, T.PLANKS, tint('#d8b070'));
  }
  for (const s of [-1, 1]) {
    fender(b, 2.25, s * 0.95, 0.62, 0.42, c);
    fender(b, -1.6, s * 0.95, 0.62, 0.42, c);
  }
  return {
    body: b,
    parts: [
      wheelPart(2.25, -0.95, 0.62, 0.3, '#d8c8a0', 'spoke', true),
      wheelPart(2.25, 0.95, 0.62, 0.3, '#d8c8a0', 'spoke', true),
      wheelPart(-1.6, -0.95, 0.62, 0.36, '#d8c8a0'),
      wheelPart(-1.6, 0.95, 0.62, 0.36, '#d8c8a0'),
    ],
    stacks: [[2.35, 3.9, 0]],
    len: 5.9,
    wid: 2.3,
    hook: null,
  };
}

/**
 * A little site dumper: a tipping skip over big front wheels, the driver
 * behind it, a boiler at the back.
 * @return {!Object}
 */
function dumper() {
  const b = bag();
  const c = tint('#d8a020');
  frame(b, -1.3, 1.2, 0.45, 0.35);
  // the skip, full of gravel
  prism(
    b,
    at(0.75, 0, 0),
    [
      [-0.55, 0.85],
      [0.35, 0.85],
      [0.95, 1.55],
      [-0.65, 1.6],
    ],
    1.6,
    T.PAINT,
    c,
    T.PAINT,
    tint('#b88418'),
  );
  blob(b, at(0.75, 1.55, 0, 0, [0.75, 0.25, 0.7]), 1, 0.15, 21, T.GRAVEL);
  box(b, at(-0.45, 0.55, 0), 0.9, 0.35, 1.1, T.PAINT, c);
  seat(b, -0.5, 0.9, 0, 0.6);
  steering(b, 0.0, 0.9, 0, 0.45);
  boilerUp(b, -1.05, 0.6, 0, 0.32, 0.7, T.IRON, IRON);
  stack(b, -1.05, 1.55, 0, 0.7, 0.09);
  face(
    b,
    [
      [-1.38, 0.62, 0.18],
      [-1.38, 0.62, -0.18],
      [-1.38, 0.9, -0.18],
      [-1.38, 0.9, 0.18],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  plaque(b, -0.45, 0.58, 0.56, 0.5, 0.3, T.SIGN_R);
  plaque(b, -0.45, 0.58, -0.56, 0.5, 0.3, T.SIGN_R);
  return {
    body: b,
    parts: [
      wheelPart(0.7, -0.8, 0.58, 0.32, '#d8a020', 'cleat'),
      wheelPart(0.7, 0.8, 0.58, 0.32, '#d8a020', 'cleat'),
      wheelPart(-0.95, -0.7, 0.42, 0.24, '#d8a020', 'spoke', true),
      wheelPart(-0.95, 0.7, 0.42, 0.24, '#d8a020', 'spoke', true),
    ],
    stacks: [[-1.05, 2.25, 0]],
    len: 2.9,
    wid: 1.9,
    hook: null,
  };
}

/**
 * Gumbrecht's little steam digger: tracks, a turning house with a boiler
 * and an arm with a toothed bucket.
 * @return {!Object}
 */
function digger() {
  const b = bag();
  const c = tint('#e0b028');
  for (const s of [-1, 1]) {
    prism(
      b,
      at(0, 0, s * 0.62),
      [
        [-1.1, 0.05],
        [1.1, 0.05],
        [1.3, 0.3],
        [1.1, 0.55],
        [-1.1, 0.55],
        [-1.3, 0.3],
      ],
      0.42,
      T.IRON,
      DARK,
      T.CLEATS,
      WHITE,
    );
    for (const x of [-0.9, 0, 0.9]) {
      tube(
        b,
        [
          [x, 0.3, s * 0.85],
          [x, 0.3, s * 0.88],
        ],
        [0.2, 0.2],
        8,
        T.BRASS,
        WHITE,
        T.COG,
      );
    }
  }
  box(b, at(0, 0.5, 0), 1.3, 0.25, 0.9, T.IRON, IRON);
  // the house
  box(b, at(-0.25, 0.75, 0), 1.6, 0.6, 1.4, T.PAINT, c);
  boilerUp(b, -0.6, 1.35, 0.3, 0.3, 0.55, T.PAINT, c);
  stack(b, -0.6, 2.1, 0.3, 0.75, 0.09);
  seat(b, 0.2, 1.35, -0.3, 0.55);
  // the roof, high enough for an orc on the seat
  bar(b, [0.6, 1.35, -0.62], [0.6, 3.0, -0.62], 0.04, T.IRON, IRON);
  bar(b, [-0.15, 1.35, -0.62], [-0.15, 3.0, -0.62], 0.04, T.IRON, IRON);
  box(b, at(0.2, 3.0, -0.3), 1.0, 0.07, 0.9, T.PAINT, c);
  plaque(b, -0.45, 0.82, 0.71, 0.7, 0.45, T.SIGN_G);
  plaque(b, -0.45, 0.82, -0.71, 0.7, 0.45, T.SIGN_G);
  // boom, arm and bucket out in front, the bucket resting on the ground
  const boomA = [0.45, 1.25, 0.25];
  const elbow = [1.6, 2.35, 0.25];
  const wrist = [2.35, 0.75, 0.25];
  box(b, at(0.4, 1.05, 0.25), 0.4, 0.3, 0.35, T.IRON, IRON);
  bar(b, boomA, elbow, 0.12, T.PAINT, c, 6);
  bar(b, elbow, wrist, 0.09, T.PAINT, c, 6);
  bar(b, [0.6, 1.1, 0.25], [1.2, 1.95, 0.25], 0.05, T.BRASS, WHITE, 6);
  prism(
    b,
    at(0, 0, 0.25),
    [
      [wrist[0] - 0.25, 0.05],
      [wrist[0] + 0.2, 0.05],
      [wrist[0] + 0.22, 0.45],
      [wrist[0] - 0.02, 0.7],
      [wrist[0] - 0.25, 0.5],
    ],
    0.55,
    T.PAINT,
    c,
    T.IRON,
    IRON,
  );
  for (let k = 0; k < 4 && !LOW; k++) {
    tube(
      b,
      [
        [wrist[0] + 0.25, 0.08, 0.02 + k * 0.15],
        [wrist[0] + 0.45, 0.02, 0.02 + k * 0.15],
      ],
      [0.04, 0.005],
      4,
      T.IRON,
      IRON,
    );
  }
  return {body: b, parts: [], stacks: [[-0.6, 2.9, 0.3]], len: 2.6, wid: 1.7, hook: null};
}

/**
 * The fire brigade's steam pump wagon: red, a tall brass boiler and pump at
 * the back, a hose reel, a ladder along the side, a bell up front.
 * @return {!Object}
 */
function fireEngine() {
  const b = bag();
  const c = tint('#c0241c');
  frame(b, -2.4, 2.3, 0.6, 0.45);
  // the body with a gold stripe and the brigade's plates
  box(b, at(0.1, 0.75, 0), 2.5, 0.85, 1.6, T.PAINT, c);
  box(b, at(0.1, 1.12, 0), 2.54, 0.08, 1.64, T.BRASS);
  plaque(b, 0.1, 0.82, 0.8, 1.0, 0.62, T.SIGN_F);
  plaque(b, 0.1, 0.82, -0.8, 1.0, 0.62, T.SIGN_F);
  // the hose reel on top
  tube(
    b,
    [
      [0.55, 2.05, -0.7],
      [0.55, 2.05, 0.7],
    ],
    [0.42, 0.42],
    12,
    T.HOSE,
    WHITE,
    null,
  );
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0.55, 2.05, s * 0.7],
        [0.55, 2.05, s * 0.76],
      ],
      [0.55, 0.55],
      12,
      T.PAINT,
      c,
      T.WHEEL,
    );
    bar(b, [0.3, 1.6, s * 0.72], [0.55, 2.05, s * 0.72], 0.04, T.IRON, IRON);
    bar(b, [0.8, 1.6, s * 0.72], [0.55, 2.05, s * 0.72], 0.04, T.IRON, IRON);
  }
  // the driver's bench and dashboard up front
  box(b, at(1.85, 0.75, 0), 0.9, 0.35, 1.7, T.PAINT, c);
  seat(b, 1.75, 1.1, 0, 1.4);
  box(b, at(2.3, 1.1, 0), 0.08, 0.35, 1.5, T.PLANKS);
  steering(b, 2.15, 1.1, -0.4, 0.45);
  for (const s of [-1, 1]) {
    headLamp(b, 2.45, 1.4, s * 0.62, 0.15);
  }
  board(b, 2.32, 1.95, 1.6, 0.4, T.BOARD_F);
  // the bell on a bracket
  bar(b, [2.3, 1.45, 0.3], [2.3, 1.85, 0.3], 0.03, T.BRASS);
  lathe(
    b,
    at(2.3, 1.55, 0.3),
    [
      [0.2, 0],
      [0.18, 0.06],
      [0.12, 0.2],
      [0.09, 0.3],
      [0.001, 0.32],
    ],
    10,
    T.BRASS,
  );
  // boiler and pump at the back
  box(b, at(-1.65, 0.75, 0), 1.4, 0.12, 1.7, T.PLANKS);
  boilerUp(b, -1.9, 0.85, 0, 0.45, 1.35, T.BRASS, WHITE);
  stack(b, -1.9, 2.75, 0, 0.7, 0.15, T.BRASS);
  lathe(
    b,
    at(-1.1, 0.85, 0),
    [
      [0.2, 0],
      [0.2, 0.4],
      [0.28, 0.55],
      [0.3, 0.8],
      [0.22, 1.0],
      [0.1, 1.08],
      [0.001, 1.1],
    ],
    10,
    T.BRASS,
  );
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [-1.1, 1.0, 0],
        [-1.1, 1.0, s * 0.6],
        [-1.3, 1.0, s * 0.85],
      ],
      [0.07, 0.07, 0.07],
      6,
      T.BRASS,
      WHITE,
      T.BRASS,
    );
  }
  face(
    b,
    [
      [-2.36, 0.95, 0.25],
      [-2.36, 0.95, -0.25],
      [-2.36, 1.3, -0.25],
      [-2.36, 1.3, 0.25],
    ],
    T.GRILLE,
    WHITE,
    0.8,
  );
  // the ladder along the right side
  for (const y of [1.55, 1.75]) {
    bar(b, [-1.2, y, 1.0], [2.0, y, 1.0], 0.04, T.PLANKS, tint('#d0a060'), 4);
  }
  for (let x = -1.0; x < 2.0; x += 0.35) {
    bar(b, [x, 1.55, 1.0], [x, 1.75, 1.0], 0.025, T.PLANKS, tint('#d0a060'), 4);
  }
  for (const x of [-0.9, 1.6]) {
    bar(b, [x, 1.2, 0.85], [x, 1.6, 1.0], 0.03, T.IRON, IRON, 4);
  }
  // running boards
  for (const s of [-1, 1]) {
    box(b, at(0.1, 0.62, s * 0.98), 2.5, 0.06, 0.3, T.PLANKS);
  }
  for (const s of [-1, 1]) {
    fender(b, 1.75, s * 0.88, 0.55, 0.34, c);
    fender(b, -1.55, s * 0.88, 0.72, 0.36, c, 0.25, Math.PI - 0.4);
  }
  return {
    body: b,
    parts: [
      wheelPart(1.75, -0.88, 0.55, 0.2, '#c0241c', 'spoke', true),
      wheelPart(1.75, 0.88, 0.55, 0.2, '#c0241c', 'spoke', true),
      wheelPart(-1.55, -0.88, 0.72, 0.24, '#c0241c'),
      wheelPart(-1.55, 0.88, 0.72, 0.24, '#c0241c'),
    ],
    stacks: [[-1.9, 3.5, 0]],
    len: 5.0,
    wid: 2.2,
    hook: null,
  };
}

// The colours of the dwarf cars.
export const CAR_COLORS = ['#b8322a', '#2e7a3a', '#2a5aa8', '#c8902a', '#6a3a8a', '#d8d0b8', '#3a3a40'];

/**
 * Builds a model by name.
 * @param {string} name 'buggy:<colour index>', 'tractor:<paint index>', 'trailer:<load>',
 *     'mixer', 'lorry', 'dumper', 'digger' or 'fire'.
 * @param {boolean} low The far version.
 * @return {!Object}
 */
export function model(name, low) {
  LOW = low;
  const [kind, arg] = name.split(':');
  let out;
  switch (kind) {
    case 'buggy':
      out = buggy(CAR_COLORS[+arg], 17 + +arg);
      break;
    case 'tractor':
      out = tractor(+arg);
      break;
    case 'trailer':
      out = trailer(arg);
      break;
    case 'mixer':
      out = mixer();
      break;
    case 'lorry':
      out = lorry();
      break;
    case 'dumper':
      out = dumper();
      break;
    case 'digger':
      out = digger();
      break;
    default:
      out = fireEngine();
  }
  LOW = false;
  return grown(out);
}

// Everything is built a size too big, the way the world is: next to an orc
// a machine built true to size looks like a toy.
const SCALE = 1.25;

/**
 * Scales a built model by SCALE, its parts and measures with it.
 * @param {!Object} out
 * @return {!Object}
 */
function grown(out) {
  out.body.pos = out.body.pos.map(v => v * SCALE);
  for (const p of out.parts) {
    p.at = p.at.map(v => v * SCALE);
    if (p.spin === 'road') {
      p.rate /= SCALE;
    }
  }
  out.stacks = out.stacks.map(q => q.map(v => v * SCALE));
  out.seat = out.body.seat && out.body.seat.map(v => v * SCALE);
  out.len *= SCALE;
  out.wid *= SCALE;
  out.hook = out.hook && out.hook.map(v => v * SCALE);
  out.bar = out.bar && out.bar * SCALE;
  return out;
}

/**
 * Builds a turning part by its key.
 * @param {string} key
 * @param {boolean} low
 * @return {!Object}
 */
export function partBag(key, low) {
  LOW = low;
  let out;
  if (key === 'drum') {
    out = drumBag();
  } else {
    const [, r, w, color, type] = key.split(':');
    out = wheelBag(+r, +w, color, type);
  }
  LOW = false;
  out.pos = out.pos.map(v => v * SCALE);
  return out;
}
