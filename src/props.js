/**
 * @fileoverview What stands about, in the style of a Horde camp in the
 * steppe: wooden bridges and docks, watchtowers, spiked barricades, hide
 * tents, totems, war drums, campfires, market stalls, wells, signposts,
 * lanterns, barrels, crates and sacks, hay carts, bones, rock spires and
 * boulders.
 *
 * Every prop is built once from parts with painted textures out of one atlas
 * (prop-textures.js), in full and as a coarser far version, and drawn as an
 * instance of one batched mesh that picks the version by distance.
 */

import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {MAP} from '../map.js';
import {CELL, GRID, PAD, REP, T, atlas, flameSprite, smokeSprite} from './prop-textures.js';
import {H, HOUR, POI, W, blocked, clamp, fileTrunk, freeSpot, groundAt, hash, lampAt, pip, rng} from './world.js';
import {NPCS} from './quests.js';
import {VILLAGE_CLUTTER, VILLAGE_KINDS, dress, villageProp} from './prop-village.js';

const TAU = Math.PI * 2;
// Tiles that hold one picture rather than a repeating pattern.
const PICTURES = [
  T.RINGS, T.CRATE, T.TOTEM, T.TOTEM_B, T.DRUM, T.SHIELD, T.BANNER, T.SKULL, T.POST,
  T.HAY_END, T.SIGNS, T.MARTERL, T.MILESTONE, T.OUTHOUSE, T.PENNANT, T.WHEEL, T.NAMES_A, T.NAMES_B, T.KEG,
];
const WHITE = [1, 1, 1];
// While true the kit builds the far version of a prop: fewer sides, coarser
// paths and balls, no ropes and lashings.
let LOW = false;

/**
 * Whether the far version is being built.
 * @return {boolean}
 */
const isLow = () => LOW;

/**
 * The sides of a ring: few for thin parts, fewer still in the far version.
 * @param {number} n Sides asked for.
 * @param {number} r Radius.
 * @param {number=} least Fewest sides in the far version.
 * @return {number}
 */
function sidesOf(n, r, least = 3) {
  n = Math.min(n, r < 0.05 ? 4 : r < 0.1 ? 5 : r < 0.25 ? 6 : r < 0.5 ? 8 : n);
  return LOW ? Math.min(n, Math.max(least, Math.round(n * 0.55))) : n;
}

/**
 * Every other point of a line, keeping both ends, when building the far
 * version.
 * @param {!Array} list
 * @return {!Array}
 */
const thin = list => (LOW && list.length > 3 ? list.filter((_, i) => i % 2 === 0 || i === list.length - 1) : list);

// ------------------------------------------------------------------- kit

/**
 * An empty bag of triangles: corners, normals, texture coordinates, tints
 * and the tile and glow of each corner.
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
function tint(hex, f = 1) {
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
    n.set(src.nor[i], src.nor[i + 1], src.nor[i + 2]).applyMatrix3(nm).normalize();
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
 * @param {number=} s
 * @param {number=} tx Lean about x.
 * @param {number=} tz Lean about z.
 * @return {!THREE.Matrix4}
 */
function at(x, y, z, turn = 0, s = 1, tx = 0, tz = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, turn, tz, 'YXZ'));
  const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sc);
}

/**
 * Adds a box w wide (x), h high (y, from 0 up) and d deep (z). Wood grain
 * runs along the longer side of each face.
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
  if (LOW && [w, h, d].sort((p, q) => p - q)[1] < 0.07) {
    // a thin bar: spokes, lantern frames
    return;
  }
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const pic = PICTURES.includes(tile);
  const rep = REP[tile];
  // each face: normal, then the axes its u and v run along, and their sizes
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
        nn[2] * half[2] + uu[2] * su * half[2] + vv[2] * sv * half[2]
      ).applyMatrix4(m);
      let u = (su + 1) / 2;
      let v = (sv + 1) / 2;
      if (!pic) {
        u *= du / rep;
        v *= dv / rep;
        if (du > dv) {
          [u, v] = [v, u];
        }
      }
      pts.push([p, u, v]);
    }
    for (const k of [0, 1, 2, 0, 2, 3]) {
      corner(b, pts[k][0], n, pts[k][1], pts[k][2], c, tile, glow);
    }
  }
}

/**
 * A matrix that stands a part up from a to b: its local up axis runs
 * along the line, its length is the distance.
 * @param {!Array<number>} a
 * @param {!Array<number>} bb
 * @param {number=} roll
 * @return {!Array} The matrix and the length.
 */
function span(a, bb, roll = 0) {
  const d = new THREE.Vector3(bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
  return [new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1)), len];
}

/**
 * Adds a squared beam from a to b.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} w
 * @param {number} d
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} roll
 */
function beam(b, a, e, w, d, tile, c = WHITE, roll = 0) {
  const [m, len] = span(a, e, roll);
  box(b, m, w, len, d, tile, c);
}

/**
 * Sweeps a ring along a line of points: logs, poles, ropes, horns, ribs,
 * and with the line straight up, anything turned on a lathe.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} path Points.
 * @param {!Array<number>} radii One radius per point.
 * @param {number} sides
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {?number=} cap Tile for the ends, or null for open ends.
 * @param {number=} glow
 */
function sweep(b, path, radii, sides, tile, c = WHITE, cap = null, glow = 0) {
  if (LOW && Math.max(...radii) < 0.05) {
    return;
  }
  sides = sidesOf(sides, Math.max(...radii));
  radii = thin(radii);
  const pts = thin(path).map(p => new THREE.Vector3(...p));
  const n = pts.length;
  const tan = pts.map((p, i) => pts[Math.min(i + 1, n - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize());
  // frames that turn as little as possible from one ring to the next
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
  const total = dist[n - 1] || 1;
  const pic = PICTURES.includes(tile);
  const big = Math.max(...radii);
  const around = pic ? 1 : Math.max(1, Math.round((TAU * big) / REP[tile]));
  const ring = (i, k) => {
    const a = (k / sides) * TAU;
    const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
    const dir = nor[i].clone().multiplyScalar(Math.cos(a)).add(bi.multiplyScalar(Math.sin(a)));
    const i0 = Math.max(i - 1, 0);
    const i1 = Math.min(i + 1, n - 1);
    const slope = (radii[i1] - radii[i0]) / (dist[i1] - dist[i0] || 1);
    const normal = dir.clone().sub(tan[i].clone().multiplyScalar(slope)).normalize();
    return [pts[i].clone().add(dir.multiplyScalar(radii[i])), normal, (k / sides) * around, pic ? 1 - dist[i] / total : -dist[i] / REP[tile]];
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
    // no cap on a point, nor down in the ground
    if (radii[i] < 0.001 || pts[i].y < -0.05) {
      continue;
    }
    const normal = tan[i].clone().multiplyScalar(s);
    const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
    const capPic = PICTURES.includes(cap);
    const f = capPic ? 0.5 : radii[i] / REP[cap];
    for (let k = 0; k < sides; k++) {
      const tri = [null, k, k + 1].map(kk => {
        if (kk === null) {
          return [pts[i], capPic ? 0.5 : 0, capPic ? 0.5 : 0];
        }
        const a = (kk / sides) * TAU;
        const p = pts[i].clone().add(nor[i].clone().multiplyScalar(Math.cos(a) * radii[i])).add(bi.clone().multiplyScalar(Math.sin(a) * radii[i]));
        return [p, (capPic ? 0.5 : 0) + Math.cos(a) * f, (capPic ? 0.5 : 0) + Math.sin(a) * f];
      });
      const order = s > 0 ? [0, 1, 2] : [0, 2, 1];
      for (const j of order) {
        corner(b, tri[j][0], normal, tri[j][1], tri[j][2], c, cap, glow);
      }
    }
  }
}

/**
 * A log or pole from a to b.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} r0 Radius at a.
 * @param {number} r1 Radius at e.
 * @param {number=} tile
 * @param {!Array<number>=} c
 * @param {number=} sides
 * @param {?number=} cap
 */
function log(b, a, e, r0, r1, tile = T.BARK, c = WHITE, sides = 7, cap = T.RINGS) {
  // the ends of thin poles do not show
  sweep(b, [a, e], [r0, r1], sides, tile, c, Math.max(r0, r1) < 0.1 ? null : cap);
}

/**
 * Turns a profile of [radius, height] pairs about the up axis. The top end
 * can be closed with a flat cap.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {!Array<!Array<number>>} profile
 * @param {number} sides
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {?number=} cap Tile of a cap on the last ring.
 * @param {number=} glow
 */
function lathe(b, m, profile, sides, tile, c = WHITE, cap = null, glow = 0) {
  // turned things stay round from afar: no fewer than five sides
  sides = sidesOf(sides, Math.max(...profile.map(([r]) => r)), 5);
  profile = thin(profile);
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
  // the profile's normal at each point, from the segments either side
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
  if (cap !== null) {
    const [r, y] = profile[n - 1];
    const capPic = PICTURES.includes(cap);
    const up = new THREE.Vector3(0, 1, 0);
    const uvOf = (x, z) => (capPic ? [0.5 + x / (2 * r), 0.5 + z / (2 * r)] : [x / REP[cap], z / REP[cap]]);
    for (let k = 0; k < sides; k++) {
      const a0 = (k / sides) * TAU;
      const a1 = ((k + 1) / sides) * TAU;
      const pts = [[0, 0], [Math.cos(a1) * r, Math.sin(a1) * r], [Math.cos(a0) * r, Math.sin(a0) * r]];
      for (const [x, z] of pts) {
        const [u, v] = uvOf(x, z);
        corner(part, new THREE.Vector3(x, y, z), up, u, v, c, cap, glow);
      }
    }
  }
  put(b, part, m);
}

/**
 * A sagging rope from a to b.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} sag
 * @param {number=} r
 */
function rope(b, a, e, sag, r = 0.035) {
  if (LOW) {
    return;
  }
  const path = [];
  const n = sag ? 4 : 1;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    path.push([a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (e[2] - a[2]) * t]);
  }
  sweep(b, path, path.map(() => r), 4, T.ROPE);
}

/**
 * Pushes every corner a little, the same way wherever corners coincide.
 * @param {!THREE.BufferGeometry} geo
 * @param {number} amount
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function lumpy(geo, amount, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000));
    const h = axis => (hash(k[0] * 7 + k[1] * 13 + axis + seed, k[2] * 3 + k[1]) - 0.5) * 2 * amount;
    p.setXYZ(i, p.getX(i) + h(1), p.getY(i) + h(2), p.getZ(i) + h(3));
  }
  return geo;
}

/**
 * Adds a lumpy ball, smooth shaded, its texture laid on from the side each
 * triangle faces most: rocks, sacks, hay, skulls.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} detail
 * @param {number} lump
 * @param {number} seed
 * @param {number} tile
 * @param {!Array<number>=} c
 * @param {number=} glow
 */
function blob(b, m, detail, lump, seed, tile, c = WHITE, glow = 0) {
  if (LOW) {
    detail = Math.max(-1, detail - 1);
  }
  // 8, 20, 32 or 80 faces
  let geo = detail % 2 === 0 ? new THREE.IcosahedronGeometry(1, detail / 2) : new THREE.OctahedronGeometry(1, detail > 0 ? 1 : 0);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  lumpy(geo, lump, seed);
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  geo = geo.toNonIndexed();
  const p = geo.attributes.position;
  const nn = geo.attributes.normal;
  const pic = PICTURES.includes(tile);
  const rep = pic ? 1 : REP[tile];
  const pv = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(p, i);
    const e1 = new THREE.Vector3().fromBufferAttribute(p, i + 1).sub(a);
    const e2 = new THREE.Vector3().fromBufferAttribute(p, i + 2).sub(a);
    const f = e1.cross(e2);
    const ax = Math.abs(f.x) > Math.abs(f.y) && Math.abs(f.x) > Math.abs(f.z) ? 0 : Math.abs(f.y) > Math.abs(f.z) ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      pv.fromBufferAttribute(p, i + k);
      nv.fromBufferAttribute(nn, i + k);
      const u = ax === 0 ? pv.z : pv.x;
      const v = ax === 1 ? pv.z : -pv.y;
      corner(b, pv, nv, u / rep, v / rep, c, tile, glow);
    }
  }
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
function face(b, p, uv, tile, c = WHITE, glow = 0) {
  const v = p.map(q => new THREE.Vector3(...q));
  const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
  for (const k of [0, 1, 2, 0, 2, 3]) {
    corner(b, v[k], n, uv[k][0], uv[k][1], c, tile, glow);
  }
}

// ----------------------------------------------------------------- fire

/**
 * An empty bag of flames: corners, texture coordinates and the foot of the
 * flame each corner belongs to, with a random phase.
 * @return {!Object}
 */
const fireBag = () => ({pos: [], uv: [], foot: []});

/**
 * Adds a flame: three crossed quads that flicker in the shader.
 * @param {!Object} f
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @param {number} h
 */
function flame(f, x, y, z, w, h) {
  const phase = hash(Math.round(x * 10), Math.round(z * 10)) * 100;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const dx = (Math.cos(a) * w) / 2;
    const dz = (Math.sin(a) * w) / 2;
    const q = [
      [x - dx, y, z - dz, 0, 1],
      [x + dx, y, z + dz, 1, 1],
      [x + dx, y + h, z + dz, 1, 0],
      [x - dx, y + h, z - dz, 0, 0],
    ];
    for (const j of [0, 1, 2, 0, 2, 3]) {
      f.pos.push(q[j][0], q[j][1], q[j][2]);
      f.uv.push(q[j][3], q[j][4]);
      f.foot.push(x, y, z, phase + k);
    }
  }
}

let fireMaterial = null;

/**
 * The material of all flames: additive, flickering by time.
 * @return {!THREE.Material}
 */
function fireMat() {
  if (fireMaterial) {
    return fireMaterial;
  }
  const tex = new THREE.CanvasTexture(flameSprite());
  tex.colorSpace = THREE.SRGBColorSpace;
  const time = {value: 0};
  fireMaterial = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  fireMaterial.userData.time = time;
  fireMaterial.onBeforeCompile = shader => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec4 foot;\nuniform float time;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `vec3 rel = position - foot.xyz;
        // a calm fire: it breathes, it does not shoot up
        float t = time * 5.0 + foot.w;
        float flick = 0.92 + 0.1 * sin(t) * sin(t * 1.7 + 1.3);
        rel.y *= flick;
        rel.xz *= 1.05 - 0.1 * flick;
        rel.x += sin(t * 0.7) * 0.06 * rel.y;
        rel.z += cos(t * 0.6) * 0.05 * rel.y;
        vec3 transformed = foot.xyz + rel;`
      );
  };
  return fireMaterial;
}

/**
 * Turns a bag of flames into a mesh.
 * @param {!Object} f
 * @return {!THREE.Mesh}
 */
function fireMesh(f) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
  geo.setAttribute('foot', new THREE.Float32BufferAttribute(f.foot, 4));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, fireMat());
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => {
    fireMaterial.userData.time.value = performance.now() / 1000;
  };
  return mesh;
}

// ------------------------------------------------------------- material

let propMaterial = null;

/**
 * The one material of all props: the atlas, repeated per tile in the
 * shader, tinted by the corner colours, glowing where a corner says so.
 * @return {!THREE.Material}
 */
export function material() {
  if (propMaterial) {
    return propMaterial;
  }
  const tex = new THREE.CanvasTexture(atlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  propMaterial = new THREE.MeshLambertMaterial({map: tex, vertexColors: true, side: THREE.DoubleSide});
  propMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 tileGlow;\nflat varying vec2 vTile;\nvoid main() {\nvTile = tileGlow.xy;')
      // darker near the ground, so things sit in the grass: z is the height
      // over the ground in the prop's own space, times its scale
      .replace(
        '#include <beginnormal_vertex>',
        `float propScale = 1.0;
        #ifdef USE_BATCHING
        propScale = length(batchingMatrix[1].xyz);
        #endif
        vColor.rgb *= 0.55 + 0.45 * clamp(tileGlow.z * propScale / 1.4, 0.0, 1.0);
        #include <beginnormal_vertex>`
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
        diffuseColor *= textureLod(map, st, lod);`
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTile.y;');
  };
  return propMaterial;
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
 * Turns a bag into a geometry for the props material.
 * @param {!Object} b
 * @param {?function(number, number, number): number} height Height over the
 *     ground of a corner, for darkening near the ground, or null for none.
 * @return {!THREE.BufferGeometry}
 */
function geometryOf(b, height) {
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

/**
 * Turns a bag into a mesh with the props material, unshaded by the ground.
 * @param {!Object} b
 * @return {!THREE.Mesh}
 */
function meshOf(b) {
  const mesh = new THREE.Mesh(geometryOf(b, null), material());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ----------------------------------------------------------------- props
// Each prop is built once in its own space (feet at the origin, front
// towards +z) and copied wherever it stands.

/**
 * A barrel: bulging staves, iron hoops and a lid of planks.
 * @param {!Object} b
 * @param {number} r Radius.
 * @param {number} h Height.
 */
function barrel(b, r, h) {
  const m = new THREE.Matrix4();
  lathe(b, m, [[r * 0.82, 0], [r * 0.95, h * 0.25], [r, h * 0.5], [r * 0.95, h * 0.75], [r * 0.82, h]], 10, T.STAVES);
  for (const t of [0.1, 0.32, 0.68, 0.9]) {
    const rr = r * (t < 0.2 || t > 0.8 ? 0.86 : 0.98) + 0.012;
    lathe(b, m, [[rr, h * t - 0.04], [rr, h * t + 0.04]], 8, T.IRON);
  }
  lathe(b, m, [[r * 0.82, h], [r * 0.76, h], [r * 0.76, h - 0.03]], 10, T.STAVES, WHITE, T.PLANKS);
}

/**
 * A crate of planks with iron corners.
 * @param {!Object} b
 * @param {number} s Size.
 * @param {!Array<number>=} c
 */
function crate(b, s, c = WHITE) {
  box(b, new THREE.Matrix4(), s, s, s, T.CRATE, c);
}

/**
 * A sack of burlap tied at the neck.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} seed
 */
function sack(b, m, seed) {
  const s = bag();
  const prof = [[0.02, 0], [0.3, 0.04], [0.36, 0.24], [0.3, 0.48], [0.1, 0.65], [0.15, 0.76], [0.02, 0.8]];
  lathe(s, new THREE.Matrix4(), prof, 7, T.BURLAP);
  lathe(s, new THREE.Matrix4(), [[0.11, 0.61], [0.11, 0.67]], 6, T.ROPE);
  // squash it a little and lean it
  put(b, s, m.clone().multiply(at(0, 0, 0, seed, [1.1, 0.9 + hash(seed, 1) * 0.2, 0.9], 0.08, -0.06)));
}

/**
 * A wheel: rim, spokes and hub, standing in the y-z plane facing x.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} r
 */
function wheel(b, m, r) {
  const w = bag();
  const rim = [];
  for (let k = 0; k <= 10; k++) {
    const a = (k / 10) * TAU;
    rim.push([0, Math.cos(a) * r, Math.sin(a) * r]);
  }
  sweep(w, rim, rim.map(() => 0.07), 4, T.BOARD);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    beam(w, [0, 0, 0], [0, Math.cos(a) * r, Math.sin(a) * r], 0.06, 0.06, T.BOARD);
  }
  log(w, [-0.14, 0, 0], [0.14, 0, 0], 0.12, 0.1, T.IRON, WHITE, 8, T.IRON);
  put(b, w, m);
}

/**
 * A two-wheeled cart, its shafts down on the ground in front.
 * @param {!Object} b
 * @param {boolean} hay Loaded with hay.
 * @param {number} seed
 */
function cart(b, hay, seed) {
  const r = 0.62;
  const bed = r + 0.18;
  box(b, at(0, bed, 0), 1.6, 0.1, 2.4, T.PLANKS);
  for (const s of [-1, 1]) {
    box(b, at(s * 0.82, bed, 0), 0.08, 0.42, 2.4, T.BOARD);
    for (const z of [-1.1, 0, 1.1]) {
      beam(b, [s * 0.86, bed - 0.1, z], [s * 0.86, bed + 0.55, z], 0.08, 0.08, T.BOARD);
    }
    wheel(b, at(s * 0.95, r, -0.2), r);
    // the shafts
    beam(b, [s * 0.5, bed - 0.05, 1.1], [s * 0.42, 0.06, 3.2], 0.09, 0.09, T.BOARD);
  }
  box(b, at(0, bed + 0.1, -1.2), 1.6, 0.42, 0.08, T.BOARD);
  log(b, [-1.05, r, -0.2], [1.05, r, -0.2], 0.06, 0.06, T.IRON, WHITE, 5);
  if (hay) {
    blob(b, at(0, bed + 0.35, 0, 0, [0.85, 0.55, 1.25]), 1, 0.12, seed, T.STRAW);
    for (let k = 0; k < 2; k++) {
      box(b, at(0.3 - k * 0.5, bed + 0.75, -0.3 + k * 0.6, 0.3 + k), 0.7, 0.4, 0.45, T.STRAW);
    }
  } else {
    barrel(b, 0.3, 0.8);
    sack(b, at(0.4, bed + 0.05, 0.6), seed);
    sack(b, at(-0.35, bed + 0.05, 0.75), seed + 1);
    const c = bag();
    crate(c, 0.6);
    put(b, c, at(0.2, bed + 0.05, -0.7, 0.3));
  }
}

/**
 * Shifts what a bag holds up off the bed: used to stand a barrel in a cart.
 * Here only as a building block for piles.
 * @param {!Object} b
 * @param {number} seed
 */
function pile(b, seed) {
  const r = rng(seed);
  const parts = bag();
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + r();
    const d = 0.55 + r() * 0.3;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const pick = r();
    const one = bag();
    if (pick < 0.4) {
      const s = 0.6 + r() * 0.3;
      crate(one, s, tint('#ffffff', 0.85 + r() * 0.3));
      put(parts, one, at(x, 0, z, r() * TAU));
      if (r() < 0.5) {
        const two = bag();
        crate(two, s * 0.8);
        put(parts, two, at(x, s, z, r() * TAU));
      }
    } else if (pick < 0.75) {
      barrel(one, 0.3, 0.85);
      put(parts, one, r() < 0.2 ? at(x, 0.3, z, r() * TAU, 1, Math.PI / 2) : at(x, 0, z));
    } else {
      sack(parts, at(x, 0, z), seed + k);
    }
  }
  put(b, parts, new THREE.Matrix4());
}

/**
 * A haystack: a lumpy golden mound with a pole through it.
 * @param {!Object} b
 * @param {number} seed
 */
function haystack(b, seed) {
  blob(b, at(0, 0.6, 0, 0, [1.5, 1.4, 1.5]), 1, 0.15, seed, T.STRAW);
  blob(b, at(0, 1.6, 0, 0, [0.9, 0.8, 0.9]), 1, 0.1, seed + 1, T.STRAW);
  log(b, [0, 0, 0], [0.05, 2.9, 0], 0.06, 0.04, T.BOARD);
}

/**
 * A bale of straw tied with two ropes.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
function bale(b, m) {
  const s = bag();
  box(s, new THREE.Matrix4(), 1.1, 0.5, 0.6, T.STRAW);
  for (const x of LOW ? [] : [-0.3, 0.3]) {
    box(s, at(x, -0.01, 0), 0.05, 0.52, 0.62, T.ROPE);
  }
  put(b, s, m);
}

/**
 * A boulder of red rock.
 * @param {!Object} b
 * @param {number} seed
 * @param {!Array<number>} c
 */
function boulder(b, seed, c, detail = 1) {
  blob(b, at(0, 0.25, 0, 0, [1.2, 0.85, 1]), detail ? 2 : 0, 0.22, seed, T.ROCK, c);
}

/**
 * A tall spire of layered rock, leaning, with a ledge or two.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} h
 */
function spire(b, seed, h) {
  const r = rng(seed);
  const needles = 1 + Math.floor(r() * 3);
  for (let j = 0; j < needles; j++) {
    const hh = h * (j ? 0.45 + r() * 0.35 : 1);
    const base = h * (j ? 0.09 : 0.13);
    const ox = j ? (r() - 0.5) * base * 4 : 0;
    const oz = j ? (r() - 0.5) * base * 4 : 0;
    needle(b, seed * 3 + j, hh, base, ox, oz, r);
  }
  // fallen chunks at the foot
  for (let k = 0; k < 4; k++) {
    const a = r() * TAU;
    blob(b, at(Math.cos(a) * h * 0.2, 0.02, Math.sin(a) * h * 0.2, r() * TAU, h * (0.03 + r() * 0.04)), 0, 0.2, seed + 9 + k, T.SPIRE);
  }
}

/**
 * One needle of rock: stacked, narrowing drums with ledges between them,
 * leaning a little.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} h
 * @param {number} base
 * @param {number} ox
 * @param {number} oz
 * @param {function(): number} r
 */
function needle(b, seed, h, base, ox, oz, r) {
  const n = 4 + Math.floor(r() * 2);
  const lx = (r() - 0.5) * 0.12;
  const lz = (r() - 0.5) * 0.12;
  const prof = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const rad = base * (1 - t * 0.72) * (0.9 + r() * 0.2);
    const y = t * h * 0.94 - h * 0.02;
    if (k) {
      // a ledge: the drum below ends wider than the one above starts
      prof.push([rad * 1.35, y - h * 0.02], [rad * 1.3, y], [rad * 0.92, y + h * 0.012]);
    } else {
      prof.push([rad * 1.25, y]);
    }
    prof.push([rad, y + (h / n) * 0.5]);
  }
  prof.push([base * 0.12, h], [0.002, h * 1.02]);
  const part = bag();
  lathe(part, new THREE.Matrix4(), prof, 7, T.SPIRE);
  // lean it: shift each corner by its height
  for (let i = 0; i < part.pos.length; i += 3) {
    const t = part.pos[i + 1] / h;
    part.pos[i] += lx * t * h;
    part.pos[i + 2] += lz * t * h;
  }
  jitter(part, base * 0.08, seed);
  put(b, part, at(ox, 0, oz, r() * TAU, [1, 1, 0.75 + r() * 0.3]));
}

/**
 * Pushes the corners of a bag about, the same way where corners coincide.
 * @param {!Object} b
 * @param {number} amount
 * @param {number} seed
 */
function jitter(b, amount, seed) {
  for (let i = 0; i < b.pos.length; i += 3) {
    const k = [b.pos[i], b.pos[i + 1], b.pos[i + 2]].map(v => Math.round(v * 100));
    for (let a = 0; a < 3; a++) {
      b.pos[i + a] += (hash(k[0] * 7 + k[1] * 13 + a + seed, k[2] * 3 + k[1]) - 0.5) * 2 * amount;
    }
  }
}

/**
 * A brazier: three iron legs, a spiked bowl of glowing coals.
 * @param {!Object} b
 * @param {?Object} f Flames, or null to leave them out.
 */
function brazierParts(b, f) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    sweep(b, [[Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [Math.cos(a) * 0.36, 0.55, Math.sin(a) * 0.36], [Math.cos(a) * 0.22, 1.0, Math.sin(a) * 0.22]], [0.05, 0.045, 0.04], 5, T.IRON);
  }
  const m = new THREE.Matrix4();
  lathe(b, m, [[0.12, 0.9], [0.3, 0.96], [0.48, 1.12], [0.55, 1.3], [0.5, 1.32]], 10, T.IRON);
  blob(b, at(0, 1.24, 0, 0, [0.44, 0.12, 0.44]), 1, 0.04, 5, T.ASH, WHITE, 0.6);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const p = [Math.cos(a) * 0.53, 1.28, Math.sin(a) * 0.53];
    sweep(b, [p, [p[0] * 1.15, 1.6, p[2] * 1.15]], [0.05, 0.001], 4, T.IRON);
  }
  if (f) {
    flame(f, 0, 1.25, 0, 0.8, 0.9);
  }
}

/**
 * A wooden post with a pointed top, a sign board per direction and a
 * skull on top.
 * @param {!Object} b
 * @param {!Array<number>} ways Directions in the map, radians.
 * @param {number} seed
 */
function signpost(b, ways, seed) {
  const r = rng(seed);
  log(b, [0, -0.3, 0], [0.04, 3.1, 0.02], 0.13, 0.1);
  sweep(b, [[0.04, 3.1, 0.02], [0.04, 3.45, 0.02]], [0.1, 0.001], 6, T.BOARD);
  ways.slice(0, 4).forEach((a, k) => {
    const y = 2.55 - k * 0.42;
    const len = 1.1 + r() * 0.25;
    const s = bag();
    // a board with an arrow point, along +x
    const h = 0.32;
    const d = 0.05;
    box(s, at(len / 2, -h / 2, 0), len, h, d, T.SIGN);
    face(s, [[len, -h / 2, d / 2], [len + 0.22, 0, d / 2], [len + 0.22, 0, -d / 2], [len, -h / 2, -d / 2]], [[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]], T.BOARD);
    face(s, [[len, h / 2, -d / 2], [len + 0.22, 0, -d / 2], [len + 0.22, 0, d / 2], [len, h / 2, d / 2]], [[0, 0], [0.2, 0], [0.2, 0.1], [0, 0.1]], T.BOARD);
    face(s, [[len, -h / 2, d / 2], [len, h / 2, d / 2], [len + 0.22, 0, d / 2], [len + 0.22, 0, d / 2]], [[0, 0.9], [0, 0.1], [0.2, 0.5], [0.2, 0.5]], T.SIGN);
    face(s, [[len, h / 2, -d / 2], [len, -h / 2, -d / 2], [len + 0.22, 0, -d / 2], [len + 0.22, 0, -d / 2]], [[0, 0.1], [0, 0.9], [0.2, 0.5], [0.2, 0.5]], T.SIGN);
    // in the map, angle a points along (cos a, sin a) = scene (x, z)
    put(b, s, at(0.12 * Math.cos(a), y, 0.12 * Math.sin(a), -a, 1, 0, (r() - 0.5) * 0.12));
    rope(b, [Math.cos(a) * 0.08, y + 0.05, Math.sin(a) * 0.08], [Math.cos(a) * 0.2, y + 0.05, Math.sin(a) * 0.2], 0.02, 0.03);
  });
  skull(b, at(0.04, 3.0, 0.15, 0, 0.45, -0.2));
}

/**
 * A horned skull of some great beast.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
function skull(b, m) {
  const s = bag();
  blob(s, at(0, 0, 0, 0, [0.42, 0.42, 0.5]), 1, 0.05, 3, T.BONE);
  // the face, with its sockets
  face(s, [[-0.36, 0.32, 0.44], [0.36, 0.32, 0.44], [0.3, -0.3, 0.52], [-0.3, -0.3, 0.52]], [[0, 0], [1, 0], [1, 1], [0, 1]], T.SKULL);
  blob(s, at(0, -0.15, 0.55, 0, [0.26, 0.22, 0.4]), 1, 0.03, 4, T.BONE);
  for (const side of [-1, 1]) {
    const path = [];
    const radii = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      path.push([side * (0.3 + t * 0.7), 0.15 + Math.sin(t * 2.4) * 0.45, 0.05 - t * 0.3 + t * t * 0.6]);
      radii.push(0.13 * (1 - t) + 0.005);
    }
    sweep(s, path, radii, 5, T.BONE);
  }
  put(b, s, m);
}

/**
 * The giant bleached bones of a beast lying in the grass: a ribcage arching
 * out of the ground along a spine, and its skull.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} size
 */
function skeleton(b, seed, size) {
  const r = rng(seed);
  const len = 7 * size;
  const ribs = 6;
  const spine = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    spine.push([0, 0.15 * size + Math.sin(t * Math.PI) * 0.6 * size, -len / 2 + t * len]);
  }
  sweep(b, spine, spine.map((_, k) => (0.22 - Math.abs(k - 3) * 0.025) * size), 6, T.BONE);
  for (let k = 0; k <= 6; k++) {
    blob(b, at(spine[k][0], spine[k][1] + 0.12 * size, spine[k][2], 0, [0.3 * size, 0.25 * size, 0.18 * size]), 0, 0.03, seed + k, T.BONE);
  }
  for (let k = 0; k < ribs; k++) {
    const t = (k + 1) / (ribs + 1);
    const z = -len / 2 + len * (0.12 + t * 0.7);
    const h = (2.6 + Math.sin(t * Math.PI) * 1.4) * size;
    for (const side of [-1, 1]) {
      if (r() < 0.12) {
        continue;
      }
      const path = [];
      const radii = [];
      const spread = (1.7 + Math.sin(t * Math.PI) * 0.7) * size;
      // a rib rises out of the ground and bends in over the spine
      for (let j = 0; j <= 5; j++) {
        const u = j / 5;
        const th = u * 1.35;
        path.push([side * spread * Math.cos(th), -0.5 * size + h * Math.sin(th), z + u * u * 0.6 * size]);
        radii.push((0.24 - u * 0.17) * size);
      }
      sweep(b, path, radii, 5, T.BONE);
    }
  }
  skull(b, at((r() - 0.5) * 2, 0.45 * size, len / 2 + 1.4 * size, (r() - 0.5) * 1.2, 2.2 * size, 0.35, (r() - 0.5) * 0.5));
}

/**
 * A sharpened stake from a to b: a log with a pale cut point.
 * @param {!Object} b
 * @param {!Array<number>} a
 * @param {!Array<number>} e
 * @param {number} r
 */
function stake(b, a, e, r, bone = false) {
  const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
  const len = Math.hypot(...d);
  const t = 1 - (r * 3) / len;
  const mid = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
  const tip = 1 - (r * 1.1) / len;
  const cap = [a[0] + d[0] * tip, a[1] + d[1] * tip, a[2] + d[2] * tip];
  log(b, a, mid, r, r * 0.95, T.PALE, WHITE, 6, null);
  if (bone) {
    // a pale point carved like a tusk
    sweep(b, [mid, [e[0] + d[0] * 0.08, e[1] + d[1] * 0.08 + r, e[2] + d[2] * 0.08]], [r * 0.95, 0.004], 6, T.TUSK);
    return;
  }
  if (r < 0.1) {
    // too thin to show an iron tip: the cut runs to the point
    sweep(b, [mid, e], [r * 0.95, 0.004], 6, T.PALE, tint('#fff0d8', 1.15));
    return;
  }
  sweep(b, [mid, cap], [r * 0.95, r * 0.38], 6, T.PALE, tint('#fff0d8', 1.15));
  sweep(b, [cap, e], [r * 0.4, 0.004], 5, T.IRON);
}

/**
 * A ring of rope lashed around a post.
 * @param {!Object} b
 * @param {!Array<number>} p Centre.
 * @param {number} r Radius of the post.
 * @param {number=} h
 */
function lashing(b, p, r, h = 0.16) {
  if (LOW) {
    return;
  }
  lathe(b, at(...p), [[r + 0.03, -h / 2], [r + 0.03, h / 2]], 7, T.ROPE);
}

/**
 * A watchtower on four log stilts: cross bracing, a plank platform with a
 * rim of sharpened stakes, a hide roof with its poles sticking out, spikes
 * and a ladder.
 * @param {!Object} b
 * @param {number} seed
 */
function watchtower(b, seed) {
  const r = rng(seed);
  const P = 5.6;
  const top = P + 2.5;
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const foot = 1.9;
  const head = 1.45;
  const legAt = (i, y) => {
    const t = y / top;
    const f = foot + (head - foot) * t;
    return [legs[i][0] * f, y, legs[i][1] * f];
  };
  for (let i = 0; i < 4; i++) {
    log(b, legAt(i, -0.3), legAt(i, top + 0.2), 0.22, 0.17);
    lashing(b, legAt(i, P - 0.2), 0.19);
    lashing(b, legAt(i, 1.2), 0.2);
    const j = (i + 1) % 4;
    // braces: an X between each pair of legs, and a rail at the knees
    log(b, legAt(i, 0.9), legAt(j, P - 0.5), 0.09, 0.09, T.BARK, WHITE, 5);
    log(b, legAt(j, 0.9), legAt(i, P - 0.5), 0.09, 0.09, T.BARK, WHITE, 5);
    log(b, legAt(i, 1.2), legAt(j, 1.2), 0.1, 0.1, T.BARK, WHITE, 5);
  }
  // platform with beams under it
  const half = head + (foot - head) * (1 - P / top) + 0.5;
  for (const z of [-half + 0.3, half - 0.3]) {
    log(b, [-half - 0.3, P - 0.25, z], [half + 0.3, P - 0.25, z], 0.13, 0.13, T.BARK, WHITE, 6);
  }
  for (let x = -half; x < half; x += 0.36) {
    box(b, at(x + 0.18, P - 0.12, 0, (r() - 0.5) * 0.03), 0.33, 0.12, half * 2 + (r() - 0.5) * 0.2, T.BOARD, tint('#ffffff', 0.85 + r() * 0.3));
  }
  const hutTop = seed % 2 === 0;
  for (let side = 0; side < 4; side++) {
    const c0 = [[-half, half], [half, half], [half, -half], [-half, -half]][side];
    const c1 = [[half, half], [half, -half], [-half, -half], [-half, half]][side];
    if (hutTop) {
      // hide panels between the legs, a gap at the front for the ladder
      const parts = side === 0 ? [[0, 0.38], [0.62, 1]] : [[0, 1]];
      for (const [t0, t1] of parts) {
        const p = t => [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t];
        const [a0, a1] = [p(t0), p(t1)];
        const w = (Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / REP[T.HIDE_PAINT]);
        face(b, [[a0[0], P - 0.05, a0[1]], [a1[0], P - 0.05, a1[1]], [a1[0], P + 1.15, a1[1]], [a0[0], P + 1.15, a0[1]]], [[0, 0.75], [w, 0.75], [w, 0.3], [0, 0.3]], T.HIDE_PAINT);
      }
      log(b, [c0[0], P + 1.15, c0[1]], [c1[0], P + 1.15, c1[1]], 0.08, 0.08, T.PALE, WHITE, 5);
      continue;
    }
    for (let k = 0; k < 9; k++) {
      const t = -half + 0.15 + (k / 8) * (2 * half - 0.3);
      if (side === 0 && Math.abs(t) < 0.5) {
        continue;
      }
      const ca = [[t, half], [half, -t], [-t, -half], [-half, t]][side];
      const h = 1.05 + r() * 0.35;
      stake(b, [ca[0], P - 0.1, ca[1]], [ca[0] * 1.06, P + h, ca[1] * 1.06], 0.08);
    }
    log(b, [c0[0], P + 0.65, c0[1]], [c1[0], P + 0.65, c1[1]], 0.07, 0.07, T.ROPE, WHITE, 5, null);
  }
  // a roof on the leg tops, bulging, with wide eaves and rafters sticking out
  const eave = legs.map((_, i) => legAt(i, top));
  const apex = [0, top + 2.1, 0];
  const over = hutTop ? 1.6 : 1.35;
  const roof = hutTop ? T.RED_HIDE : T.HIDE;
  for (let i = 0; i < 4; i++) {
    const p0 = eave[i].map((v, k) => (k === 1 ? v - 0.35 : v * over));
    const p1 = eave[(i + 1) % 4].map((v, k) => (k === 1 ? v - 0.35 : v * over));
    const mid = [(p0[0] + p1[0]) * 0.52, top + 0.75, (p0[2] + p1[2]) * 0.52];
    face(b, [p0, p1, mid, mid], [[0, 0], [1.6, 0], [0.8, -0.7], [0.8, -0.7]], hutTop ? T.RED_HIDE : T.HIDE_PAINT);
    face(b, [p0, mid, apex, apex], [[0, 0], [0.8, -0.7], [0.4, -1.4], [0.4, -1.4]], roof);
    face(b, [mid, p1, apex, apex], [[0.8, -0.7], [1.6, 0], [0.4, -1.4], [0.4, -1.4]], roof);
    // a rafter along the hip, out past the eave, with a horn on its end
    const out = [p0[0] * 1.12, p0[1] - 0.1, p0[2] * 1.12];
    log(b, [apex[0], apex[1] - 0.15, apex[2]], out, 0.09, 0.08, T.PALE, WHITE, 5);
    sweep(b, [out, [out[0] * 1.08, out[1] + 0.3, out[2] * 1.08], [out[0] * 1.1, out[1] + 0.65, out[2] * 1.1]], [0.08, 0.05, 0.003], 5, T.TUSK);
    if (hutTop) {
      const lx = p0[0] * 0.92;
      const lz2 = p0[2] * 0.92;
      rope(b, [lx, p0[1] + 0.05, lz2], [lx, p0[1] - 0.45, lz2], 0, 0.015);
      lantern(b, at(lx, p0[1] - 0.95, lz2));
    }
  }
  sweep(b, [apex, [0, apex[1] + 1.1, 0]], [0.12, 0.002], 6, T.IRON);
  // a ladder up the front
  const lz = half + 1.8;
  for (const x of [-0.32, 0.32]) {
    log(b, [x, -0.1, lz], [x, P + 1, half - 0.1], 0.06, 0.06, T.BOARD, WHITE, 5);
  }
  for (let y = 0.4; y < P; y += 0.42) {
    const z = lz + ((half - 0.1 - lz) * (y + 0.1)) / (P + 1.1);
    log(b, [-0.34, y, z], [0.34, y, z], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  }
  // shields and banners on the rim
  shieldAt(b, at(-half - 0.1, P + 0.55, 0.4, -Math.PI / 2), 0.42);
  shieldAt(b, at(half + 0.1, P + 0.55, -0.3, Math.PI / 2), 0.42);
  cloth(b, [-1.0, P + 0.9, half + 0.12], 0.8, 1.8, 0);
  cloth(b, [1.0, P + 0.9, half + 0.12], 0.8, 1.8, 1);
}

/**
 * A round wooden shield, facing +z.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} r
 */
function shieldAt(b, m, r) {
  const s = bag();
  lathe(s, at(0, 0, 0, 0, 1, Math.PI / 2), [[r, 0], [r, 0.05], [r * 0.9, 0.07]], 12, T.IRON, WHITE, T.SHIELD);
  put(b, s, m);
}

/**
 * A banner cloth hanging down from a point, swallow-tailed, a little
 * wavy, facing +z.
 * @param {!Object} b
 * @param {!Array<number>} p Top middle.
 * @param {number} w
 * @param {number} h
 * @param {number} seed
 */
function cloth(b, p, w, h, seed) {
  const nx = 2;
  const ny = LOW ? 1 : 3;
  const pt = (i, j) => {
    const u = i / nx;
    const v = j / ny;
    // the bottom row is cut into a V
    const cut = j === ny ? Math.abs(u - 0.5) * 2 * 0.25 * h - 0.25 * h * 0.5 : 0;
    return [p[0] + (u - 0.5) * w, p[1] - v * h - cut, p[2] + Math.sin(u * 3 + v * 2 + seed) * 0.06 * v];
  };
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      face(
        b,
        [pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)],
        [[i / nx, (j + 1) / ny], [(i + 1) / nx, (j + 1) / ny], [(i + 1) / nx, j / ny], [i / nx, j / ny]],
        T.BANNER
      );
    }
  }
}

/**
 * A row of crossed, sharpened stakes on a log: a spiked barricade, along
 * the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
function barricade(b, len, seed) {
  const r = rng(seed);
  log(b, [-len / 2 - 0.3, 0.75, 0], [len / 2 + 0.3, 0.8, 0], 0.18, 0.17);
  const n = Math.max(2, Math.round(len / 0.9));
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len + (r() - 0.5) * 0.15;
    const lean = 0.85 + r() * 0.2;
    const l = 1.9 + r() * 0.4;
    stake(b, [x, -0.1, -0.9 * lean], [x + (r() - 0.5) * 0.2, l, 0.85 * lean], 0.09);
    stake(b, [x, -0.1, 0.9 * lean], [x + (r() - 0.5) * 0.2, l * 0.95, -0.85 * lean], 0.09);
    lashing(b, [x, 0.78, 0], 0.2, 0.2);
  }
}

/**
 * A tall tent of painted hide over long poles that cross at the top.
 * @param {!Object} b
 * @param {number} seed
 */
function tepee(b, seed) {
  const r = rng(seed);
  const R = 2.5;
  const Hh = 5;
  lathe(b, new THREE.Matrix4(), [[R, 0], [R * 0.72, Hh * 0.3], [R * 0.36, Hh * 0.65], [0.25, Hh * 0.95]], 9, T.HIDE_PAINT);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + 0.3;
    const p0 = [Math.cos(a) * R * 1.02, -0.2, Math.sin(a) * R * 1.02];
    const p1 = [-Math.cos(a) * 0.5, Hh + 1.3 + r() * 0.5, -Math.sin(a) * 0.5];
    log(b, p0, p1, 0.07, 0.05, T.BARK, WHITE, 5);
  }
  lashing(b, [0, Hh * 0.95, 0], 0.27, 0.2);
  // the door: a dark opening and its flap pinned back
  const dz = R * 0.98;
  face(b, [[-0.6, 0.01, dz + 0.02], [0.6, 0.01, dz + 0.02], [0.05, 1.9, dz * 0.62 + 0.02], [-0.05, 1.9, dz * 0.62 + 0.02]], [[0, 0], [0.4, 0], [0.4, 0.5], [0, 0.5]], T.LEATHER, tint('#3a2418', 0.5));
  face(b, [[0.6, 0.01, dz + 0.02], [1.3, 0.05, dz * 0.92], [0.1, 1.9, dz * 0.64 + 0.03], [0.1, 1.9, dz * 0.64 + 0.03]], [[0, 0], [0.6, 0], [0.3, -0.8], [0.3, -0.8]], T.HIDE_DARK);
  // pegs round the foot
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    stake(b, [Math.cos(a) * (R + 0.3), -0.1, Math.sin(a) * (R + 0.3)], [Math.cos(a) * (R + 0.25), 0.35, Math.sin(a) * (R + 0.25)], 0.04);
  }
}

/**
 * A round orc hut: a wall of red planks under a dome of hide, ribs bent
 * over it that stick out at the top like horns, a door between two tusks.
 * @param {!Object} b
 */
function hut(b) {
  const R = 3;
  lathe(b, new THREE.Matrix4(), [[R, -0.2], [R * 1.02, 1.0], [R, 1.7]], 12, T.RED_WOOD);
  lathe(b, new THREE.Matrix4(), [[R + 0.25, 1.55], [R * 0.95, 2.4], [R * 0.75, 3.2], [R * 0.4, 3.9], [0.3, 4.15]], 12, T.HIDE, WHITE, T.HIDE_DARK);
  // ribs bent up over the dome, their ends crossing above it like horns
  const dome = [[R + 0.3, 1.5], [R * 0.98, 2.4], [R * 0.78, 3.2], [R * 0.42, 3.95], [0, 4.3]];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.25;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const path = dome.map(([rr, y]) => [c * (rr + 0.1), y + 0.08, s * (rr + 0.1)]);
    path.push([-c * 0.35, 4.9, -s * 0.35], [-c * 0.8, 5.5, -s * 0.8]);
    sweep(b, path, path.map((_, j) => (j < 5 ? 0.11 : j === 5 ? 0.08 : 0.01)), 5, k % 2 ? T.TUSK : T.PALE);
  }
  sweep(b, [[0, 4.1, 0], [0, 5.4, 0]], [0.14, 0.002], 6, T.IRON);
  // a log band around the foot of the roof
  lathe(b, new THREE.Matrix4(), [[R + 0.12, 1.5], [R + 0.22, 1.62], [R + 0.12, 1.74]], 12, T.BARK);
  // door
  box(b, at(0, 0, R - 0.05), 1.3, 2.0, 0.3, T.LEATHER, tint('#ffffff', 0.4));
  box(b, at(0, 1.95, R + 0.05), 1.7, 0.22, 0.3, T.BARK);
  for (const s of [-1, 1]) {
    box(b, at(s * 0.75, 0, R + 0.05), 0.2, 2.0, 0.28, T.BOARD);
    const path = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      path.push([s * (1.0 + t * 0.4 - t * t * 0.7), -0.2 + t * 2.6, R + 0.35 + t * 0.6 - t * t * 0.5]);
    }
    sweep(b, path, path.map((_, j) => 0.16 * (1 - j / 7)), 7, T.BONE);
  }
  // an awning of hide on two poles over the door
  for (const s of [-1, 1]) {
    log(b, [s * 1.0, -0.2, R + 1.6], [s * 1.0, 2.35, R + 1.6], 0.07, 0.06);
  }
  face(b, [[-1.2, 2.25, R + 1.7], [1.2, 2.25, R + 1.7], [1.2, 2.7, R - 0.1], [-1.2, 2.7, R - 0.1]], [[0, 0], [1, 0], [1, 0.8], [0, 0.8]], T.HIDE_DARK);
  skull(b, at(0, 2.45, R + 0.2, 0, 0.35, -0.2));
}

/**
 * A carved totem pole: painted faces stacked up, spread wings, a beak on
 * top and stones round its foot.
 * @param {!Object} b
 * @param {number} seed
 */
function totem(b, seed) {
  const r = rng(seed);
  const faces = [T.TOTEM, T.TOTEM_B, T.TOTEM];
  let y = -0.2;
  faces.forEach((t, k) => {
    const rad = 0.42 - k * 0.04;
    const h = 1.35 - k * 0.1;
    lathe(b, at(0, y, 0, (r() - 0.5) * 0.3), [[rad * 1.08, 0], [rad, 0.08], [rad, h - 0.08], [rad * 1.1, h]], 10, t, WHITE, T.RINGS);
    y += h;
  });
  // wings: fans of long feathers, red and pale, spread out to the sides
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const len = 1.9 - k * 0.25;
      const ang = s * (Math.PI / 2 - 0.05 - k * 0.2);
      const m = at(s * 0.32, y - 0.35 - k * 0.07, -0.05 - k * 0.02, 0, 1, 0, -ang);
      const f = bag();
      face(f, [[-0.12, 0, 0], [0.12, 0, 0], [0.16, len * 0.8, 0], [0, len, 0]], [[0, 1], [1, 1], [1, 0.2], [0.5, 0]], k % 2 ? T.RED_WOOD : T.PALE);
      put(b, f, m);
    }
  }
  // a beaked head with horns on top
  blob(b, at(0, y + 0.3, 0, 0, [0.42, 0.4, 0.45]), 1, 0.04, seed, T.RED_WOOD);
  sweep(b, [[0, y + 0.3, 0.3], [0, y + 0.2, 0.85]], [0.17, 0.01], 6, T.BRASS);
  for (const s of [-1, 1]) {
    sweep(b, [[s * 0.3, y + 0.45, 0], [s * 0.8, y + 0.55, 0], [s * 1.1, y + 0.9, 0], [s * 1.15, y + 1.3, 0]], [0.12, 0.09, 0.05, 0.004], 6, T.TUSK);
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    blob(b, at(Math.cos(a) * 0.75, 0.05, Math.sin(a) * 0.75, r() * 7, [0.28, 0.2, 0.25]), -1, 0.06, seed + k, T.STONE);
  }
}

/**
 * A big war drum on a stand, laced with rope, two bone beaters leaning on it.
 * @param {!Object} b
 */
function drum(b) {
  const y0 = 0.45;
  const R = 0.8;
  const prof = [[R * 0.9, y0], [R, y0 + 0.4], [R * 1.04, y0 + 0.65], [R, y0 + 0.9], [R * 0.92, y0 + 1.25]];
  lathe(b, new THREE.Matrix4(), prof, 12, T.RED_WOOD);
  lathe(b, at(0, y0 + 1.25, 0), [[R * 0.98, -0.1], [R * 0.98, 0.02], [R * 0.93, 0.03]], 12, T.IRON, WHITE, T.DRUM);
  lathe(b, at(0, y0, 0), [[R * 0.96, -0.06], [R * 0.96, 0.08]], 12, T.IRON);
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * TAU;
    const a1 = ((k + 0.5) / 12) * TAU;
    const top = [Math.cos(a0) * R * 0.97, y0 + 1.15, Math.sin(a0) * R * 0.97];
    const bot = [Math.cos(a1) * R * 0.95, y0 + 0.1, Math.sin(a1) * R * 0.95];
    const mid = [Math.cos((a0 + a1) / 2) * R * 1.07, y0 + 0.65, Math.sin((a0 + a1) / 2) * R * 1.07];
    sweep(b, [top, mid, bot], [0.025, 0.025, 0.025], 3, T.ROPE);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    log(b, [Math.cos(a) * 0.9, -0.1, Math.sin(a) * 0.9], [Math.cos(a) * 0.6, y0 + 0.3, Math.sin(a) * 0.6], 0.08, 0.07);
  }
  for (const s of [-1, 1]) {
    sweep(b, [[s * 0.4, 0, R + 0.4], [s * 0.3, 1.1, R + 0.05]], [0.04, 0.035], 5, T.BONE);
    blob(b, at(s * 0.3, 1.15, R + 0.05, 0, 0.11), 0, 0.02, 3 + s, T.LEATHER);
  }
}

/**
 * A campfire: ash, a ring of stones, burning logs, log seats around it,
 * and a spit with a roast or a pot over it.
 * @param {!Object} b
 * @param {!Object} f Flames.
 * @param {number} seed
 * @param {boolean} seats
 */
function campfire(b, f, seed, seats) {
  const r = rng(seed);
  lathe(b, new THREE.Matrix4(), [[1.05, -0.05], [0.9, 0.04], [0.01, 0.06]], 12, T.ASH, WHITE, null, 0.25);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU + r() * 0.2;
    blob(b, at(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05, r() * 7, [0.24, 0.17, 0.2]), -1, 0.06, seed + k, T.STONE);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + r();
    log(b, [Math.cos(a) * 0.65, 0.02, Math.sin(a) * 0.65], [Math.cos(a) * 0.08, 0.75, Math.sin(a) * 0.08], 0.09, 0.07, T.BARK, tint('#b09080'), 6);
  }
  blob(b, at(0, 0.12, 0, 0, [0.4, 0.12, 0.4]), 1, 0.05, seed, T.ASH, WHITE, 1.2);
  flame(f, 0, 0.05, 0, 1.2, 1.2);
  flame(f, 0.25, 0.05, 0.15, 0.75, 0.8);
  // a spit on two forked sticks
  for (const s of [-1, 1]) {
    const x = s * 1.25;
    log(b, [x, -0.1, 0], [x, 1.2, 0], 0.05, 0.04, T.BOARD, WHITE, 5);
    log(b, [x, 1.0, 0], [x + s * 0.15, 1.38, 0], 0.035, 0.03, T.BOARD, WHITE, 5);
    log(b, [x, 1.0, 0], [x - s * 0.15, 1.38, 0], 0.035, 0.03, T.BOARD, WHITE, 5);
  }
  log(b, [-1.45, 1.25, 0], [1.45, 1.25, 0], 0.03, 0.03, T.IRON, WHITE, 5);
  if (r() < 0.6) {
    blob(b, at(0, 1.22, 0, 0, [0.55, 0.32, 0.36]), 1, 0.06, seed, T.MEAT);
    blob(b, at(0.55, 1.2, 0.05, 0, [0.15, 0.1, 0.1]), 0, 0.02, seed + 1, T.MEAT);
  } else {
    rope(b, [0, 1.25, 0], [0, 0.95, 0], 0, 0.02);
    lathe(b, at(0, 0.5, 0), [[0.2, 0], [0.34, 0.12], [0.36, 0.3], [0.3, 0.45], [0.32, 0.48]], 10, T.IRON, WHITE, T.MEAT);
  }
  if (!seats) {
    return;
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + r() * 0.5 + 0.5;
    const cx = Math.cos(a) * 2.8;
    const cz = Math.sin(a) * 2.8;
    const tx = -Math.sin(a) * 1.0;
    const tz = Math.cos(a) * 1.0;
    log(b, [cx - tx, 0.22, cz - tz], [cx + tx, 0.25, cz + tz], 0.27, 0.25, T.BARK, WHITE, 8);
  }
}

/**
 * A rack of axes and spears with a shield hung at its end.
 * @param {!Object} b
 * @param {number} seed
 */
function weaponRack(b, seed) {
  const r = rng(seed);
  for (const x of [-1.1, 1.1]) {
    beam(b, [x, -0.1, -0.45], [x, 1.5, 0], 0.12, 0.12, T.BOARD);
    beam(b, [x, -0.1, 0.45], [x, 1.5, 0], 0.12, 0.12, T.BOARD);
    lashing(b, [x, 1.45, 0], 0.08);
  }
  log(b, [-1.3, 1.42, 0], [1.3, 1.42, 0], 0.07, 0.07, T.BARK, WHITE, 6);
  log(b, [-1.2, 0.35, 0.28], [1.2, 0.35, 0.28], 0.06, 0.06, T.BARK, WHITE, 6);
  for (let k = 0; k < 5; k++) {
    const x = -0.85 + k * 0.42;
    const lean = 0.25 + r() * 0.1;
    const foot = [x, 0.02, 0.5];
    const topP = [x + (r() - 0.5) * 0.1, 1.75, 0.5 - lean * 1.6];
    log(b, foot, topP, 0.035, 0.03, T.LEATHER, WHITE, 5, null);
    if (k % 2) {
      // a spear point
      sweep(b, [topP, [topP[0], topP[1] + 0.4, topP[2] - lean * 0.4]], [0.06, 0.002], 4, T.IRON);
      lashing(b, topP, 0.035, 0.1);
    } else {
      // an axe head: a crescent blade to one side of the haft
      axeHead(b, [topP[0], topP[1] - 0.22, topP[2] + 0.08], 0.42);
    }
  }
  shieldAt(b, at(1.25, 0.9, 0.1, Math.PI / 2), 0.45);
}

/**
 * A crescent axe blade in the x-y plane, its back at a point, its edge
 * towards +x.
 * @param {!Object} b
 * @param {!Array<number>} p
 * @param {number} s Size.
 */
function axeHead(b, p, s) {
  const n = 6;
  const edge = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n - 0.5) * 2.2;
    edge.push([p[0] + Math.cos(a) * s * 0.9, p[1] + Math.sin(a) * s * 0.75, p[2]]);
  }
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    const back = (t) => [p[0] + s * 0.12, p[1] + (t - 0.5) * s * 0.35, p[2]];
    face(b, [back(t0), edge[k], edge[k + 1], back(t1)], [[0.1, t0], [0.9, t0], [0.9, t1], [0.1, t1]], T.IRON);
  }
  box(b, at(p[0] + 0.04, p[1] - s * 0.22, p[2]), 0.12, s * 0.44, 0.1, T.IRON);
}

/**
 * A straw training dummy on a post.
 * @param {!Object} b
 * @param {number} seed
 */
function dummy(b, seed) {
  const r = rng(seed);
  beam(b, [-0.6, 0.06, 0], [0.6, 0.06, 0], 0.14, 0.14, T.BOARD);
  beam(b, [0, 0.06, -0.6], [0, 0.06, 0.6], 0.14, 0.14, T.BOARD);
  log(b, [0, 0, 0], [0, 2.1, 0], 0.07, 0.06, T.BOARD);
  lathe(b, at(0, 0.75, 0), [[0.05, 0], [0.3, 0.08], [0.36, 0.4], [0.34, 0.75], [0.2, 0.9], [0.08, 0.95]], 9, T.BURLAP);
  log(b, [-0.75, 1.5, 0], [0.75, 1.5, 0.05], 0.05, 0.05, T.BOARD);
  for (const s of [-1, 1]) {
    blob(b, at(s * 0.78, 1.5, 0, r(), [0.16, 0.13, 0.13]), 0, 0.05, seed + s, T.STRAW);
  }
  blob(b, at(0, 1.95, 0, 0, [0.24, 0.26, 0.24]), 1, 0.03, seed, T.BURLAP);
  blob(b, at(0, 2.18, 0, 0, [0.16, 0.08, 0.16]), 0, 0.05, seed + 2, T.STRAW);
  for (const y of [0.95, 1.4]) {
    lashing(b, [0, y, 0], 0.32, 0.08);
  }
  // a painted target on its chest
  shieldAt(b, at(0, 1.2, 0.35, 0, 1, -0.1), 0.18);
}

/**
 * A torch on a tall pole: an iron basket with a fire in it.
 * @param {!Object} b
 * @param {!Object} f
 * @param {number} seed
 */
function torch(b, f, seed) {
  const r = rng(seed);
  const h = 2.8 + r() * 0.4;
  const lean = (r() - 0.5) * 0.12;
  log(b, [0, -0.3, 0], [lean, h, 0], 0.09, 0.07);
  lashing(b, [lean * 0.4, h * 0.4, 0], 0.08);
  lathe(b, at(lean, h - 0.05, 0), [[0.07, 0], [0.18, 0.1], [0.24, 0.32], [0.22, 0.34]], 6, T.IRON);
  blob(b, at(lean, h + 0.22, 0, 0, [0.17, 0.1, 0.17]), 0, 0.03, seed, T.ASH, WHITE, 1);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    sweep(b, [[lean + Math.cos(a) * 0.22, h + 0.3, Math.sin(a) * 0.22], [lean + Math.cos(a) * 0.3, h + 0.6, Math.sin(a) * 0.3]], [0.03, 0.002], 4, T.IRON);
  }
  flame(f, lean, h + 0.2, 0, 0.55, 0.9);
}

/**
 * A troll torch: a thin pole with a carved mask, feathers and a fire on top.
 * @param {!Object} b
 * @param {!Object} f
 * @param {number} seed
 */
function tiki(b, f, seed) {
  const r = rng(seed);
  const h = 2.6 + r() * 0.3;
  log(b, [0, -0.3, 0], [0, h, 0], 0.06, 0.06, T.BOARD, tint('#d8c090'), 6);
  for (let y = 0.4; y < h; y += 0.55) {
    lashing(b, [0, y, 0], 0.06, 0.06);
  }
  // the mask: a carved board with a long chin, facing +z
  box(b, at(0, h - 1.2, 0.07), 0.5, 0.75, 0.08, T.TOTEM_B);
  box(b, at(0, h - 1.38, 0.07), 0.3, 0.2, 0.1, T.RED_WOOD);
  for (const s of [-1, 1]) {
    sweep(b, [[s * 0.25, h - 0.55, 0.06], [s * 0.45, h - 0.2, 0.0], [s * 0.5, h + 0.05, -0.05]], [0.06, 0.04, 0.002], 4, T.CLOTH, tint(s > 0 ? '#2a8a8a' : '#ffffff'));
  }
  lathe(b, at(0, h, 0), [[0.05, 0], [0.15, 0.08], [0.17, 0.2]], 6, T.STRAW, WHITE, T.ASH, 0);
  flame(f, 0, h + 0.15, 0, 0.45, 0.8);
}

/**
 * A crooked post with an arm and a hanging lantern that glows.
 * @param {!Object} b
 * @param {number} seed
 */
function lanternPost(b, seed, spooky = false) {
  const r = rng(seed);
  const h = 3.2;
  if (spooky) {
    // a dark iron lamp post with a cold purple light
    lathe(b, new THREE.Matrix4(), [[0.18, -0.2], [0.16, 0.3], [0.07, 0.45], [0.06, h - 0.9], [0.09, h - 0.8]], 6, T.IRON);
    lantern(b, at(0, h - 0.8, 0, 0.4), '#c070ff');
    sweep(b, [[0, h - 0.18, 0], [0, h + 0.25, 0]], [0.04, 0.002], 4, T.IRON);
    return;
  }
  log(b, [0, -0.3, 0], [0.08, h, 0], 0.1, 0.08);
  beam(b, [0.0, h - 0.2, 0], [1.0, h - 0.15, 0], 0.09, 0.09, T.BOARD);
  beam(b, [0.05, h - 0.95, 0], [0.6, h - 0.2, 0], 0.07, 0.07, T.BOARD);
  lashing(b, [0.06, h - 0.2, 0], 0.09);
  const lx = 0.85;
  rope(b, [lx, h - 0.15, 0], [lx, h - 0.55, 0], 0, 0.02);
  lantern(b, at(lx, h - 1.05, 0, r()), '#ffd080');
}

/**
 * A small iron lantern with glowing panes, its feet at the origin.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {string=} light Colour of the light.
 */
function lantern(b, m, light = '#ffd080') {
  const l = bag();
  box(l, at(0, 0.06, 0), 0.24, 0.32, 0.24, T.BRASS, tint(light), 1.6);
  box(l, new THREE.Matrix4(), 0.3, 0.07, 0.3, T.IRON);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    box(l, at(x * 0.13, 0.05, z * 0.13), 0.04, 0.36, 0.04, T.IRON);
  }
  lathe(l, at(0, 0.4, 0), [[0.2, 0], [0.04, 0.14], [0.03, 0.2]], 4, T.IRON);
  lathe(l, at(0, 0.6, 0), [[0.04, 0], [0.05, 0.03], [0.04, 0.06]], 5, T.IRON);
  put(b, l, m);
}

/**
 * A well: a round stone wall, two posts with a little plank roof, a crank
 * with a rope and a bucket.
 * @param {!Object} b
 */
function well(b) {
  lathe(b, new THREE.Matrix4(), [[1.15, -0.2], [1.2, 0.5], [1.12, 0.85], [1.0, 0.95], [0.85, 0.9], [0.85, 0.55]], 14, T.MASONRY);
  lathe(b, new THREE.Matrix4(), [[0.86, 0.5], [0.86, 0.55]], 14, T.STONE, tint('#3a6a8a', 0.6), T.STONE);
  for (const s of [-1, 1]) {
    log(b, [s * 1.0, 0.3, 0], [s * 0.98, 2.6, 0], 0.11, 0.1, T.BARK, WHITE, 6);
  }
  log(b, [-1.25, 2.1, 0], [1.25, 2.1, 0], 0.08, 0.08, T.BOARD, WHITE, 6);
  for (const s of [-1, 1]) {
    // roof boards
    face(b, [[-1.45, 2.55, s * 1.05], [1.45, 2.55, s * 1.05], [1.45, 3.25, 0], [-1.45, 3.25, 0]], [[0, 0], [2.4, 0], [2.4, 1], [0, 1]], T.GREY_WOOD);
  }
  log(b, [-1.5, 3.25, 0], [1.5, 3.25, 0], 0.07, 0.07, T.BARK, WHITE, 5);
  beam(b, [1.1, 2.1, 0], [1.1, 1.75, 0.0], 0.05, 0.05, T.BOARD);
  beam(b, [1.1, 1.75, 0], [1.1, 1.75, 0.35], 0.05, 0.05, T.BOARD);
  rope(b, [0.1, 2.05, 0], [0.1, 1.2, 0], 0, 0.02);
  barrelBucket(b, at(0.1, 0.9, 0));
}

/**
 * A wooden bucket with an iron band.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
function barrelBucket(b, m) {
  const k = bag();
  lathe(k, new THREE.Matrix4(), [[0.15, 0], [0.19, 0.3], [0.18, 0.3], [0.18, 0.05]], 8, T.STAVES, WHITE, T.ASH);
  lathe(k, new THREE.Matrix4(), [[0.175, 0.2], [0.195, 0.22], [0.175, 0.24]], 8, T.IRON);
  sweep(k, [[-0.19, 0.3, 0], [0, 0.42, 0], [0.19, 0.3, 0]], [0.01, 0.01, 0.01], 3, T.IRON);
  put(b, k, m);
}

/**
 * A market stall: posts, a counter laden with goods, a striped awning
 * with a scalloped edge.
 * @param {!Object} b
 * @param {number} seed
 */
function stall(b, seed) {
  const r = rng(seed);
  const stripes = r() < 0.5 ? T.AWNING : T.AWNING_BLUE;
  const w = 3;
  const d = 2;
  for (const [x, z, h] of [[-w / 2, d / 2, 2.4], [w / 2, d / 2, 2.4], [-w / 2, -d / 2, 2.9], [w / 2, -d / 2, 2.9]]) {
    log(b, [x, -0.2, z], [x, h + 0.1, z], 0.08, 0.07, T.BOARD, WHITE, 6);
  }
  // the awning slopes from back to front and over the counter
  const back = [-d / 2 - 0.1, 3.0];
  const front = [d / 2 + 0.7, 2.25];
  face(b, [[-w / 2 - 0.2, front[1], front[0]], [w / 2 + 0.2, front[1], front[0]], [w / 2 + 0.2, back[1], back[0]], [-w / 2 - 0.2, back[1], back[0]]], [[0, 0], [w / REP[stripes] + 0.2, 0], [w / REP[stripes] + 0.2, 1], [0, 1]], stripes);
  for (let k = 0; k < 8; k++) {
    const x0 = -w / 2 - 0.2 + ((w + 0.4) * k) / 8;
    const x1 = x0 + (w + 0.4) / 8;
    const u0 = (x0 + w / 2 + 0.2) / REP[stripes];
    const u1 = (x1 + w / 2 + 0.2) / REP[stripes];
    face(b, [[x0, front[1] - 0.3, front[0]], [x1, front[1] - 0.3, front[0]], [x1, front[1], front[0]], [x0, front[1], front[0]]], [[u0, 0.2], [u1, 0.2], [u1, 0], [u0, 0]], stripes);
    face(b, [[x0, front[1] - 0.3, front[0]], [(x0 + x1) / 2, front[1] - 0.45, front[0]], [x1, front[1] - 0.3, front[0]], [x1, front[1] - 0.3, front[0]]], [[u0, 0.2], [(u0 + u1) / 2, 0.3], [u1, 0.2], [u1, 0.2]], stripes);
  }
  log(b, [-w / 2 - 0.2, front[1], front[0]], [w / 2 + 0.2, front[1], front[0]], 0.05, 0.05, T.BOARD, WHITE, 5);
  for (const s of [-1, 1]) {
    beam(b, [s * w / 2, 2.35, d / 2], [s * w / 2, front[1], front[0]], 0.06, 0.06, T.BOARD);
  }
  // the counter and the goods on it
  box(b, at(0, 0, d / 2 - 0.35), w - 0.1, 0.95, 0.7, T.PLANKS);
  box(b, at(0, 0.95, d / 2 - 0.3), w + 0.1, 0.08, 0.85, T.BOARD);
  const top = 1.03;
  for (let k = 0; k < 4; k++) {
    const x = -1.1 + k * 0.72 + (r() - 0.5) * 0.1;
    const z = d / 2 - 0.3;
    const pick = (k + seed) % 4;
    if (pick === 0) {
      // a basket of fruit
      lathe(b, at(x, top, z), [[0.18, 0], [0.28, 0.16], [0.3, 0.2]], 9, T.STRAW, WHITE, T.STRAW);
      const fruit = [tint('#e03a20'), tint('#f0a020'), tint('#8ac030')][(r() * 3) | 0];
      for (let j = 0; j < 5; j++) {
        blob(b, at(x + (r() - 0.5) * 0.3, top + 0.24 + r() * 0.06, z + (r() - 0.5) * 0.25, 0, 0.09), 0, 0.01, seed + j, T.BONE, fruit);
      }
    } else if (pick === 1) {
      blob(b, at(x, top + 0.12, z, r(), [0.3, 0.14, 0.2]), 1, 0.03, seed + k, T.MEAT);
    } else if (pick === 2) {
      sack(b, at(x, top, z, r(), 0.6), seed + k);
    } else {
      lathe(b, at(x, top, z), [[0.1, 0], [0.18, 0.1], [0.16, 0.24], [0.08, 0.3], [0.09, 0.36]], 8, T.STAVES, tint('#c08050'));
    }
  }
  // hams hanging from the front beam
  for (let k = 0; k < 3; k++) {
    const x = -1 + k + (r() - 0.5) * 0.3;
    rope(b, [x, front[1] - 0.05, front[0] - 0.2], [x, front[1] - 0.45, front[0] - 0.2], 0, 0.012);
    blob(b, at(x, front[1] - 0.62, front[0] - 0.2, 0, [0.12, 0.2, 0.12]), 0, 0.02, seed + k, T.MEAT);
  }
  // stock behind
  const p = bag();
  pile(p, seed + 7);
  put(b, p, at(0.6, 0, -0.5, r(), 0.8));
}

/**
 * A cluster of red toadstools.
 * @param {!Object} b
 * @param {number} seed
 */
function mushrooms(b, seed) {
  const r = rng(seed);
  const n = 3 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const a = r() * TAU;
    const d = r() * 0.6;
    const s = 0.4 + r() * 0.8;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const lean = (r() - 0.5) * 0.3;
    log(b, [x, -0.05, z], [x + lean * 0.3 * s, 0.4 * s, z], 0.06 * s, 0.05 * s, T.BONE, WHITE, 6, null);
    lathe(b, at(x + lean * 0.3 * s, 0.36 * s, z, 0, s, lean, 0), [[0.05, -0.02], [0.24, 0.03], [0.18, 0.14], [0.01, 0.18]], 7, T.MUSHROOM);
  }
}

/**
 * Giant thorny vines curling out of the ground.
 * @param {!Object} b
 * @param {number} seed
 * @param {number} size
 */
function bramble(b, seed, size) {
  const r = rng(seed);
  const n = 5 + Math.floor(r() * 3);
  const vine = tint('#c8b080');
  for (let k = 0; k < n; k++) {
    let a = r() * TAU;
    let x = Math.cos(a) * r() * size;
    let z = Math.sin(a) * r() * size;
    let y = -0.3;
    const up = (1.5 + r() * 1.5) * size;
    const path = [];
    const turn = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.2);
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      path.push([x, y, z]);
      a += turn;
      const step = 0.35 * size;
      x += Math.cos(a) * step * (1 - t * 0.3);
      z += Math.sin(a) * step * (1 - t * 0.3);
      y += Math.sin((1 - t) * Math.PI * 0.6) * up * 0.16 - (t > 0.7 ? 0.25 * size : 0);
    }
    const radii = path.map((_, j) => (0.3 * (1 - j / 15) + 0.02) * size);
    // the vine through every other point: still round, half the faces
    const every = (_, j) => j % 2 === 0;
    sweep(b, path.filter(every), radii.filter(every), 5, T.BARK, vine);
    // thorns
    for (let j = 1; j < 14; j++) {
      const p = path[j];
      const ta = r() * TAU;
      const len = radii[j] * 2.6;
      const tip = [p[0] + Math.cos(ta) * len, p[1] + (r() - 0.3) * len, p[2] + Math.sin(ta) * len];
      sweep(b, [p, tip], [radii[j] * 0.45, 0.002], 3, T.BONE, tint('#c8b888'));
    }
  }
}

/**
 * A hut of the boar-men: a mound of hides and earth bristling with huge
 * thorns and tusks.
 * @param {!Object} b
 * @param {number} seed
 */
function spikyHut(b, seed) {
  const r = rng(seed);
  const R = 2.6;
  lathe(b, new THREE.Matrix4(), [[R, -0.2], [R * 1.02, 0.6], [R * 0.85, 1.6], [R * 0.5, 2.5], [0.2, 2.9]], 11, T.HIDE_DARK, WHITE, T.FUR);
  for (let k = 0; k < 16; k++) {
    const a = r() * TAU;
    const e = 0.2 + r() * 1.1;
    const p = [Math.cos(a) * Math.cos(e) * R * 0.9, 0.4 + Math.sin(e) * 2.3, Math.sin(a) * Math.cos(e) * R * 0.9];
    const len = 1 + r() * 1.3;
    const dir = [Math.cos(a) * Math.cos(e + 0.2), Math.sin(e + 0.2), Math.sin(a) * Math.cos(e + 0.2)];
    const tip = [p[0] + dir[0] * len, p[1] + dir[1] * len + 0.2, p[2] + dir[2] * len];
    const mid = [(p[0] + tip[0]) / 2, (p[1] + tip[1]) / 2 + 0.15, (p[2] + tip[2]) / 2];
    sweep(b, [p, mid, tip], [0.12, 0.07, 0.003], 5, k % 3 ? T.BONE : T.BARK, k % 3 ? tint('#e8dcc0') : tint('#c8b080'));
  }
  // a dark hole of a door with tusks
  face(b, [[-0.6, 0, R + 0.05], [0.6, 0, R + 0.05], [0.4, 1.4, R * 0.85], [-0.4, 1.4, R * 0.85]], [[0, 0], [0.5, 0], [0.5, 0.6], [0, 0.6]], T.LEATHER, tint('#ffffff', 0.25));
  for (const s of [-1, 1]) {
    sweep(b, [[s * 0.8, -0.1, R + 0.2], [s * 0.85, 1.0, R + 0.6], [s * 0.55, 1.7, R + 0.55]], [0.13, 0.09, 0.004], 6, T.BONE);
  }
}

/**
 * A short wall of thorny branches bound to stakes, along x.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
function thornWall(b, len, seed) {
  const r = rng(seed);
  const vine = tint('#b09070');
  // thick thorny vines twisted round each other along the wall
  for (let j = 0; j < 4; j++) {
    const path = [];
    const radii = [];
    const ph = r() * TAU;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const arch = Math.sin(t * Math.PI) * (1.2 + j * 0.25);
      path.push([-len / 2 + t * len, -0.2 + arch + Math.sin(t * 9 + ph) * 0.25, Math.cos(t * 7 + ph) * 0.35]);
      radii.push(0.16 - Math.abs(t - 0.5) * 0.12);
    }
    const every = (_, k) => k % 2 === 0;
    sweep(b, path.filter(every), radii.filter(every), 5, T.BARK, vine);
    for (let k = 1; k < 12; k++) {
      const p = path[k];
      const a = r() * TAU;
      const l = 0.35 + r() * 0.3;
      sweep(b, [p, [p[0] + Math.cos(a) * l, p[1] + (r() - 0.2) * l, p[2] + Math.sin(a) * l]], [radii[k] * 0.55, 0.003], 3, T.TUSK, tint('#e0d0b0'));
    }
  }
  // a few big thorns reaching up out of the tangle
  for (let k = 0; k < 4; k++) {
    const x = -len / 2 + ((k + 0.5) / 4) * len;
    sweep(b, [[x, 0.5, 0], [x + (r() - 0.5) * 0.4, 1.8, (r() - 0.5) * 0.6], [x + (r() - 0.5) * 0.8, 2.8 + r(), (r() - 0.5) * 0.8]], [0.16, 0.09, 0.004], 5, T.BARK, vine);
  }
}

/**
 * A stack of split firewood, cut ends showing.
 * @param {!Object} b
 * @param {number} seed
 */
function woodpile(b, seed) {
  const r = rng(seed);
  const rows = 3 + Math.floor(r() * 2);
  for (let j = 0; j < rows; j++) {
    const n = rows + 1 - j;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.34 + (r() - 0.5) * 0.05;
      const y = 0.16 + j * 0.29;
      const z = (r() - 0.5) * 0.15;
      log(b, [x, y, z - 0.7], [x + (r() - 0.5) * 0.06, y, z + 0.7], 0.15, 0.15, T.BARK, WHITE, 6);
    }
  }
  // the chopping block with an axe in it
  const cx = 1.1;
  lathe(b, at(cx, 0, 0.3), [[0.32, -0.1], [0.3, 0.55]], 8, T.BARK, WHITE, T.RINGS);
  log(b, [cx - 0.05, 0.55, 0.3], [cx - 0.35, 1.2, 0.35], 0.035, 0.03, T.LEATHER, WHITE, 5, null);
  face(b, [[cx, 0.5, 0.3], [cx + 0.18, 0.62, 0.3], [cx - 0.02, 0.82, 0.3], [cx - 0.15, 0.7, 0.3]], [[0, 1], [1, 1], [1, 0], [0, 0]], T.IRON);
}

/**
 * A rowing boat with two benches and an oar, bow towards +z.
 * @param {!Object} b
 */
function boat(b) {
  const L = 3.6;
  const ns = 8;
  const nr = 4;
  const pt = (i, j) => {
    const t = i / ns;
    const z = (t - 0.5) * L;
    const w = 0.72 * Math.pow(Math.sin(Math.PI * Math.min(Math.max(t, 0.02), 0.98)), 0.7);
    const a = (j / nr) * Math.PI;
    const sheer = 0.55 + 0.25 * Math.pow(2 * Math.abs(t - 0.5), 2);
    return [-Math.cos(a) * w, sheer - Math.sin(a) * 0.5 * (0.4 + 0.6 * w / 0.72), z];
  };
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nr; j++) {
      face(b, [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], [[(i / ns) * 3, (j / nr) * 1], [((i + 1) / ns) * 3, (j / nr) * 1], [((i + 1) / ns) * 3, ((j + 1) / nr) * 1], [(i / ns) * 3, ((j + 1) / nr) * 1]], T.GREY_WOOD);
    }
  }
  // gunwales
  for (const j of [0, nr]) {
    const path = [];
    for (let i = 0; i <= ns; i++) {
      path.push(pt(i, j));
    }
    sweep(b, path, path.map(() => 0.04), 4, T.BOARD);
  }
  for (const z of [-0.6, 0.5]) {
    box(b, at(0, 0.4, z), 1.25, 0.05, 0.28, T.BOARD);
  }
  log(b, [-0.5, 0.45, -1.2], [0.55, 0.6, 1.1], 0.03, 0.03, T.BOARD, WHITE, 5);
  box(b, at(0.52, 0.55, 1.15, 0.3), 0.18, 0.04, 0.5, T.BOARD);
}

/**
 * A tall roost for flying beasts: four long legs, two platforms, a nest of
 * hay at the top under a crown of bent ribs, a ladder.
 * @param {!Object} b
 * @param {number} seed
 */
function roost(b, seed) {
  const r = rng(seed);
  const top = 10;
  const legAt = (i, y) => {
    const f = 2.6 - (y / top) * 0.9;
    return [[-1, 1, 1, -1][i] * f, y, [-1, -1, 1, 1][i] * f];
  };
  for (let i = 0; i < 4; i++) {
    log(b, legAt(i, -0.3), legAt(i, top + 0.4), 0.24, 0.18);
    const j = (i + 1) % 4;
    for (const [y0, y1] of [[0.8, 5], [5, top - 0.4]]) {
      log(b, legAt(i, y0), legAt(j, y1), 0.09, 0.09, T.BARK, WHITE, 5);
      log(b, legAt(j, y0), legAt(i, y1), 0.09, 0.09, T.BARK, WHITE, 5);
      lashing(b, legAt(i, y1), 0.2);
    }
  }
  for (const y of [5, top]) {
    const f = 2.6 - (y / top) * 0.9 + 0.7;
    for (let x = -f; x < f; x += 0.4) {
      box(b, at(x + 0.2, y - 0.12, 0, (r() - 0.5) * 0.03), 0.37, 0.14, 2 * f, T.BOARD, tint('#ffffff', 0.85 + r() * 0.3));
    }
  }
  const f = 2.6 - 0.9 + 0.7;
  // the nest
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    blob(b, at(Math.cos(a) * f * 0.75, top + 0.2, Math.sin(a) * f * 0.75, r() * 7, [0.8, 0.4, 0.6]), 1, 0.12, seed + k, T.STRAW);
  }
  // ribs bent up over the nest, meeting high above
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    const path = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      path.push([Math.cos(a) * f * 1.2 * (1 - t * t * 0.85), top + Math.sin(t * Math.PI * 0.5) * 5, Math.sin(a) * f * 1.2 * (1 - t * t * 0.85)]);
    }
    sweep(b, path, path.map((_, j) => 0.18 - j * 0.024), 6, T.BONE);
  }
  sweep(b, [[0, top + 4.8, 0], [0, top + 6.2, 0]], [0.16, 0.002], 6, T.IRON);
  cloth(b, [0, top - 0.3, f + 0.05], 1.4, 2.6, 2);
  // a trough of food at the foot and hay bales
  box(b, at(3.5, 0, 0, 0.2), 0.8, 0.5, 2.2, T.PLANKS);
  blob(b, at(3.5, 0.5, 0, 0.2, [0.3, 0.15, 1]), 1, 0.05, seed, T.STRAW);
  bale(b, at(-3.6, 0, 1, 0.4));
  bale(b, at(-3.4, 0, -0.4, -0.2));
  bale(b, at(-3.5, 0.5, 0.3, 0.1));
  const lz = f + 2.6;
  for (const x of [-0.35, 0.35]) {
    log(b, [x, -0.1, lz], [x, 5.6, f - 0.2], 0.06, 0.06, T.BOARD, WHITE, 5);
  }
  for (let y = 0.4; y < 5.2; y += 0.42) {
    const z = lz + ((f - 0.2 - lz) * (y + 0.1)) / 5.7;
    log(b, [-0.37, y, z], [0.37, y, z], 0.035, 0.035, T.BOARD, WHITE, 5, null);
  }
}

/**
 * A crooked fence post with a stub of rope or rail.
 * @param {!Object} b
 * @param {number} seed
 */
function fencePost(b, seed) {
  const r = rng(seed);
  log(b, [0, -0.3, 0], [(r() - 0.5) * 0.08, 1.15 + r() * 0.2, (r() - 0.5) * 0.08], 0.13, 0.11, T.PALE, WHITE, 5, null);
  sweep(b, [[0, 1.2, 0], [0, 1.4, 0]], [0.11, 0.02], 5, T.PALE);
}

/**
 * A tree stump with roots, or a fallen log.
 * @param {!Object} b
 * @param {number} seed
 */
function stump(b, seed) {
  const r = rng(seed);
  if (r() < 0.5) {
    lathe(b, new THREE.Matrix4(), [[0.55, -0.1], [0.42, 0.15], [0.36, 0.5], [0.35, 0.6]], 8, T.BARK, WHITE, T.RINGS);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + r();
      sweep(b, [[Math.cos(a) * 0.3, 0.25, Math.sin(a) * 0.3], [Math.cos(a) * 0.8, -0.05, Math.sin(a) * 0.8]], [0.12, 0.03], 5, T.BARK);
    }
    return;
  }
  const len = 2.5 + r() * 2;
  log(b, [-len / 2, 0.25, 0], [len / 2, 0.2, 0.1], 0.3, 0.24, T.BARK, WHITE, 8);
  sweep(b, [[0.3, 0.4, 0], [0.6, 0.9, 0.3], [0.7, 1.1, 0.5]], [0.08, 0.05, 0.01], 5, T.BARK);
  blob(b, at(-0.4, 0.5, 0, 0, [0.5, 0.1, 0.25]), 0, 0.04, seed, T.MOSS);
}

/**
 * A few pebbles.
 * @param {!Object} b
 * @param {number} seed
 */
function pebbles(b, seed) {
  const r = rng(seed);
  const n = 2 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const s = 0.08 + r() * 0.22;
    blob(b, at((r() - 0.5) * 1.4, s * 0.2, (r() - 0.5) * 1.4, r() * 7, [s * 1.2, s * 0.75, s]), -1, s * 0.15, seed + k, r() < 0.5 ? T.STONE : T.ROCK);
  }
}

/**
 * Scattered bones: a few long bones and a small skull.
 * @param {!Object} b
 * @param {number} seed
 */
function bones(b, seed) {
  const r = rng(seed);
  for (let k = 0; k < 3; k++) {
    const a = r() * TAU;
    const x = (r() - 0.5) * 1.2;
    const z = (r() - 0.5) * 1.2;
    const l = 0.4 + r() * 0.4;
    const p0 = [x - Math.cos(a) * l, 0.05, z - Math.sin(a) * l];
    const p1 = [x + Math.cos(a) * l, 0.05, z + Math.sin(a) * l];
    log(b, p0, p1, 0.05, 0.05, T.BONE, WHITE, 5, null);
    blob(b, at(...p0, 0, 0.08), 0, 0.02, seed + k, T.BONE);
    blob(b, at(...p1, 0, 0.08), 0, 0.02, seed + k + 9, T.BONE);
  }
  if (r() < 0.6) {
    skull(b, at((r() - 0.5), 0.15, (r() - 0.5), r() * 7, 0.35, -0.3));
  }
}

// ------------------------------------------------------------- templates

// Every prop by name, with how many variants of it are built.
const KINDS = [
  ['barrel', 2],
  ['crate', 2],
  ['pile', 6],
  ['cart', 4],
  ['haystack', 2],
  ['bale', 1],
  ['boulder', 6],
  ['rock', 6],
  ['spire', 6],
  ['skeleton', 3],
  ['watchtower', 2],
  ['barricade', 3],
  ['tepee', 3],
  ['hut', 1],
  ['totem', 3],
  ['drum', 1],
  ['campfire', 3],
  ['weaponRack', 2],
  ['dummy', 2],
  ['torch', 3],
  ['tiki', 3],
  ['lanternPost', 3],
  ['well', 1],
  ['stall', 4],
  ['mushrooms', 4],
  ['bramble', 4],
  ['spikyHut', 3],
  ['thornWall', 3],
  ['boat', 1],
  ['roost', 1],
  ['fencePost', 4],
  ['stump', 6],
  ['pebbles', 8],
  ['bones', 4],
  ['brazier', 1],
  ['skullPole', 3],
  ['sacks', 3],
  ['spikeRow', 3],
  ['hideWall', 3],
  ['tusks', 6],
  ['bannerLine', 2],
  ['pavilion', 3],
  ['woodpile', 3],
  ['grave', 3],
  ['banner', 1],
  ...VILLAGE_KINDS,
];

const TEMPLATES = new Map();

/**
 * A prop built in its own space, made once per variant and detail.
 * @param {string} name
 * @param {number} v Variant.
 * @param {boolean=} low The far version.
 * @return {!Object} A bag b and a bag of flames f.
 */
function template(name, v, low = false) {
  const key = `${name}:${v}:${low ? 1 : 0}`;
  if (TEMPLATES.has(key)) {
    return TEMPLATES.get(key);
  }
  const b = bag();
  const f = fireBag();
  const seed = 101 + v * 37;
  LOW = low;
  switch (name) {
    case 'barrel':
      barrel(b, 0.32 + v * 0.04, 0.9 + v * 0.1);
      break;
    case 'crate':
      crate(b, 0.75 + v * 0.2);
      break;
    case 'pile':
      pile(b, seed);
      break;
    case 'cart':
      cart(b, v % 2 === 0, seed);
      break;
    case 'haystack':
      haystack(b, seed);
      break;
    case 'bale':
      bale(b, new THREE.Matrix4());
      break;
    case 'boulder':
      boulder(b, seed, [[1.1, 0.9, 0.85], [1, 1, 1], [1.15, 0.85, 0.75], [0.85, 0.9, 0.95], [1.05, 0.95, 0.9], [1.2, 0.95, 0.8]][v]);
      break;
    case 'rock':
      boulder(b, seed, [[1.1, 0.9, 0.85], [1, 1, 1], [1.15, 0.85, 0.75], [0.85, 0.9, 0.95], [1.05, 0.95, 0.9], [1.2, 0.95, 0.8]][v], 0);
      break;
    case 'spire':
      spire(b, seed, 1);
      break;
    case 'skeleton':
      skeleton(b, seed, 1);
      break;
    case 'watchtower':
      watchtower(b, seed);
      break;
    case 'barricade':
      barricade(b, 5 + v, seed);
      break;
    case 'tepee':
      tepee(b, seed);
      break;
    case 'hut':
      hut(b);
      break;
    case 'totem':
      totem(b, seed);
      break;
    case 'drum':
      drum(b);
      break;
    case 'campfire':
      campfire(b, f, seed, v > 0);
      break;
    case 'weaponRack':
      weaponRack(b, seed);
      break;
    case 'dummy':
      dummy(b, seed);
      break;
    case 'torch':
      torch(b, f, seed);
      break;
    case 'tiki':
      tiki(b, f, seed);
      break;
    case 'lanternPost':
      lanternPost(b, seed, v === 2);
      break;
    case 'well':
      well(b);
      break;
    case 'stall':
      stall(b, seed + v);
      break;
    case 'mushrooms':
      mushrooms(b, seed);
      break;
    case 'bramble':
      bramble(b, seed, 1);
      break;
    case 'spikyHut':
      spikyHut(b, seed);
      break;
    case 'thornWall':
      thornWall(b, 5 + v, seed);
      break;
    case 'boat':
      boat(b);
      break;
    case 'roost':
      roost(b, seed);
      break;
    case 'fencePost':
      fencePost(b, seed);
      break;
    case 'stump':
      stump(b, seed);
      break;
    case 'pebbles':
      pebbles(b, seed);
      break;
    case 'bones':
      bones(b, seed);
      break;
    case 'brazier':
      brazierParts(b, null);
      break;
    case 'skullPole':
      skullPole(b, seed);
      break;
    case 'spikeRow':
      spikeRow(b, 6 + v * 2, seed);
      break;
    case 'hideWall':
      hideWall(b, 6.4 + v * 3.2, seed);
      break;
    case 'tusks':
      tusks(b, 3.2 + v * 2);
      break;
    case 'bannerLine':
      bannerLine(b, 8 + v * 4);
      break;
    case 'woodpile':
      woodpile(b, seed);
      break;
    case 'pavilion':
      pavilion(b, seed);
      break;
    case 'grave':
      grave(b, v);
      break;
    case 'sacks':
      for (let k = 0; k < 2 + v; k++) {
        sack(b, at(Math.cos(k * 2.1) * 0.5, 0, Math.sin(k * 2.1) * 0.5), seed + k);
      }
      break;
    case 'banner':
      bannerParts(b);
      break;
    default:
      villageProp(name, v, b, seed);
  }
  LOW = false;
  const t = {b, f};
  TEMPLATES.set(key, t);
  return t;
}

/**
 * A stake with a skull on it and a couple of smaller ones below.
 * @param {!Object} b
 * @param {number} seed
 */
function skullPole(b, seed) {
  const r = rng(seed);
  stake(b, [0, -0.3, 0], [(r() - 0.5) * 0.2, 2.6, 0], 0.08);
  skull(b, at(0, 2.0, 0.08, 0, 0.55, -0.1));
  lashing(b, [0, 1.5, 0], 0.08);
  for (let k = 0; k < 2; k++) {
    rope(b, [0.1, 1.5, 0.05], [0.25 - k * 0.5, 1.0, 0.15], 0.02, 0.015);
    blob(b, at(0.25 - k * 0.5, 0.92, 0.15, 0, [0.12, 0.13, 0.14]), 1, 0.01, seed + k, T.BONE);
  }
}

// ----------------------------------------------------------- instances
// Every prop is an instance of its template in one batched mesh. Pieces
// built on the spot (bridges, the dock, signposts, fence rails) are merged
// per patch of land. Each instance swaps to its far version, and small ones
// hide, by their distance from the camera.

// Where each prop stands: name, variant, matrix.
const INSTANCES = [];
const PATCH = 64;
const PATCHES = new Map();
// Flames of every fire, in world space.
const FIRES = fireBag();
// How far off, in metres, small clutter is still drawn.
const CLUTTER = [
  ['pebbles', 70],
  ['mushrooms', 90],
  ['bones', 90],
  ['crate', 130],
  ['barrel', 130],
  ['sacks', 130],
  ['bale', 150],
  ['stump', 150],
  ['grave', 150],
  ['fencePost', 180],
  ...VILLAGE_CLUTTER,
];
// Ground below a prop's origin, in its own space: rocks are sunk a little.
const SUNK = [['rock', 0.25], ['boulder', 0.25]];

/**
 * Builds a piece on the spot, in world space, in both versions, into the
 * bags of the patch of land it stands in.
 * @param {number} x
 * @param {number} y
 * @param {number} far Up to where it is drawn: pieces in a patch hide together.
 * @param {function(!Object)} build Adds the piece to a bag.
 */
function onSpot(x, y, far, build) {
  const k = `${far}:${Math.floor(x / PATCH)},${Math.floor(y / PATCH)}`;
  if (!PATCHES.has(k)) {
    PATCHES.set(k, {b: bag(), low: bag(), far});
  }
  const p = PATCHES.get(k);
  build(p.b);
  LOW = true;
  build(p.low);
  LOW = false;
}

/**
 * Copies a bag of flames through a matrix.
 * @param {!Object} dst
 * @param {!Object} src
 * @param {!THREE.Matrix4} m
 */
function putFire(dst, src, m) {
  const p = new THREE.Vector3();
  for (let i = 0; i < src.pos.length; i += 3) {
    p.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(m);
    dst.pos.push(p.x, p.y, p.z);
  }
  for (let i = 0; i < src.foot.length; i += 4) {
    p.set(src.foot[i], src.foot[i + 1], src.foot[i + 2]).applyMatrix4(m);
    dst.foot.push(p.x, p.y, p.z, src.foot[i + 3]);
  }
  dst.uv.push(...src.uv);
}

/**
 * Stands a prop on the map.
 * @param {string} name
 * @param {number} v Variant.
 * @param {number} x
 * @param {number} y
 * @param {number=} turn
 * @param {number|!Array<number>=} s Scale.
 * @param {?number=} z Height, or null for the ground.
 * @param {number=} tilt Random lean.
 */
function place(name, v, x, y, turn = 0, s = 1, z = null, tilt = 0) {
  const t = template(name, v);
  STATS[name] = (STATS[name] || 0) + t.b.pos.length / 9;
  (SPOTS[name] = SPOTS[name] || []).push([x, y]);
  const lean = tilt ? [(hash(x * 10, y * 10) - 0.5) * tilt, (hash(y * 10, x * 10) - 0.5) * tilt] : [0, 0];
  const m = at(x, z === null ? groundAt(x, y) : z, y, turn, s, lean[0], lean[1]);
  INSTANCES.push([name, v, m]);
  if (BATCH) {
    addInstance(name, v, m);
  }
  if (t.f.pos.length) {
    putFire(FIRES, t.f, m);
    lampAt(x, y, '#ff8a3a', 8);
  }
  if (name === 'streetLamp' || name === 'lanternPost') {
    // the cemetery's lamps burn purple and low: they stand close together
    lampAt(x, y, ...(name === 'lanternPost' && v === 2 ? ['#5a3090', 6] : ['#ffc060']));
  }
  if (name === 'campfire') {
    SMOKE.push([x, m.elements[13] + 1.2, y]);
  }
}

/**
 * The turn that points a prop's local +z (its front) along a map direction.
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
const facing = (dx, dy) => Math.atan2(dx, dy);

/**
 * The turn that points a prop's local +x along a map direction.
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
const along = (dx, dy) => Math.atan2(-dy, dx);

// ------------------------------------------------------------- the land

const WATERWAYS = ['river', 'stream'];
const WAYS = MAP.roads.filter(r => !['river', 'stream', 'drain', 'ditch', 'rail'].includes(r.t));
const MAIN_WAYS = ['secondary', 'tertiary', 'unclassified'];
const VILLAGE_WAYS = ['residential', 'living_street', 'tertiary', 'secondary', 'unclassified'];
const OPEN_LAND = ['meadow', 'farm', 'scrub', 'orchard'];
const BUCKET = 32;

/**
 * Files things into buckets of 32 m.
 * @param {!Map} grid
 * @param {*} o
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
function file(grid, o, x0, y0, x1, y1) {
  for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
    for (let j = Math.floor(y0 / BUCKET); j <= Math.floor(y1 / BUCKET); j++) {
      const k = i * 4096 + j;
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(o);
    }
  }
}

/**
 * Everything filed in the buckets around a point.
 * @param {!Map} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Array}
 */
function near(grid, x, y, r) {
  const out = [];
  for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++) {
    for (let j = Math.floor((y - r) / BUCKET); j <= Math.floor((y + r) / BUCKET); j++) {
      out.push(...(grid.get(i * 4096 + j) || []));
    }
  }
  return out;
}

// road and river segments: ax, ay, bx, by, half width
const SEGS = new Map();
// what the props already take up: x, y, r
const TAKEN = new Map();
// building centres
const HOUSE_AT = new Map();
// where the quest givers, their banners and braziers stand
let npcSpots = [];

/** Files the roads, rivers and houses. */
function survey() {
  for (const road of MAP.roads) {
    if (['drain', 'ditch'].includes(road.t)) {
      continue;
    }
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const s = [road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], road.w / 2];
      file(SEGS, s, Math.min(s[0], s[2]) - 16, Math.min(s[1], s[3]) - 16, Math.max(s[0], s[2]) + 16, Math.max(s[1], s[3]) + 16);
    }
  }
  for (const b of MAP.buildings) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < b.p.length; i += 2) {
      x += b.p[i];
      y += b.p[i + 1];
    }
    const n = b.p.length / 2;
    file(HOUSE_AT, [x / n, y / n], x / n, y / n, x / n, y / n);
  }
}

/**
 * How far a point lies from the edge of the nearest road or river, up to
 * 16 m.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function roadGap(x, y) {
  let best = 16;
  for (const [ax, ay, bx, by, hw] of near(SEGS, x, y, 0)) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t) - hw);
  }
  return best;
}

/**
 * Whether a point lies among houses: at least five within 45 m.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
function built(x, y) {
  return near(HOUSE_AT, x, y, 45).filter(([hx, hy]) => Math.hypot(hx - x, hy - y) < 45).length >= 5;
}

/**
 * Whether a prop of radius r fits at a point: no house, tree, pond, road,
 * other prop or quest giver in the way.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number=} gap Room to keep from roads.
 * @return {boolean}
 */
function free(x, y, r, gap = 1) {
  if (blocked(x, y, r) || roadGap(x, y) < r + gap) {
    return false;
  }
  if (npcSpots.some(([nx, ny, nr]) => Math.hypot(nx - x, ny - y) < r + nr)) {
    return false;
  }
  return !near(TAKEN, x, y, r + 8).some(([tx, ty, tr]) => Math.hypot(tx - x, ty - y) < r + tr);
}

/**
 * Marks ground as taken; a solid prop also blocks the hero.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {boolean=} solid
 */
function claim(x, y, r, solid = false) {
  file(TAKEN, [x, y, r], x, y, x, y);
  if (solid) {
    fileTrunk(x, y, r);
  }
}

/**
 * A random point in an area of the map.
 * @param {!Object} a
 * @param {function(): number} r
 * @return {?Array<number>}
 */
function inArea(a, r) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < a.p.length; i += 2) {
    x0 = Math.min(x0, a.p[i]);
    x1 = Math.max(x1, a.p[i]);
    y0 = Math.min(y0, a.p[i + 1]);
    y1 = Math.max(y1, a.p[i + 1]);
  }
  for (let k = 0; k < 20; k++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    if (pip(x, y, a.p)) {
      return [x, y];
    }
  }
  return null;
}

/**
 * Random points in the areas of some kinds, weighted by their size.
 * @param {!Array<string>} kinds
 * @param {number} n
 * @param {function(): number} r
 * @return {!Array<!Array<number>>}
 */
function pointsIn(kinds, n, r) {
  const areas = MAP.areas.filter(a => kinds.includes(a.k));
  const size = areas.map(a => {
    let s = 0;
    for (let i = 0, j = a.p.length - 2; i < a.p.length; j = i, i += 2) {
      s += a.p[j] * a.p[i + 1] - a.p[i] * a.p[j + 1];
    }
    return Math.abs(s / 2);
  });
  const total = size.reduce((s, v) => s + v, 0);
  const out = [];
  for (let k = 0; k < n; k++) {
    let pick = r() * total;
    let i = 0;
    while (pick > size[i] && i < areas.length - 1) {
      pick -= size[i++];
    }
    const p = inArea(areas[i], r);
    if (p) {
      out.push(p);
    }
  }
  return out;
}

// ---------------------------------------------------- bridges and docks

export const BRIDGES = [];
// Everything one can walk on: bridges and docks.
const DECKS = [];

/**
 * Where two segments cross, or null.
 * @param {!Array<number>} p Flat list holding segment a at index i.
 * @param {number} i
 * @param {!Array<number>} q Flat list holding segment b at index j.
 * @param {number} j
 * @return {?Array<number>}
 */
function crossing(p, i, q, j) {
  const [ax, ay, bx, by] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
  const [cx, cy, dx, dy] = [q[j], q[j + 1], q[j + 2], q[j + 3]];
  const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (!den) {
    return null;
  }
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [ax + (bx - ax) * t, ay + (by - ay) * t] : null;
}

/**
 * The point s metres along a way from a point on one of its segments (back
 * for a negative s); past the way's end, straight on.
 * @param {!Array<number>} p The way: x, y, x, y, ...
 * @param {number} j Where the segment starts in p.
 * @param {!Array<number>} c The point on it.
 * @param {number} s
 * @return {!Array<number>}
 */
function alongWay(p, j, c, s) {
  let [x, y] = c;
  let [ux, uy] = [0, 0];
  let left = Math.abs(s);
  for (let k = s > 0 ? j + 2 : j; k >= 0 && k < p.length; k += s > 0 ? 2 : -2) {
    const d = Math.hypot(p[k] - x, p[k + 1] - y);
    if (d > 0) {
      [ux, uy] = [(p[k] - x) / d, (p[k + 1] - y) / d];
    }
    if (d >= left) {
      break;
    }
    left -= d;
    [x, y] = [p[k], p[k + 1]];
  }
  return [x + ux * left, y + uy * left];
}

/**
 * Finds every place a road crosses a river or stream. The widest ways come
 * first: where a path and a street cross side by side, the bridge is the
 * street's.
 */
function findBridges() {
  for (const road of [...WAYS].sort((a, b) => b.w - a.w)) {
    for (const w of MAP.roads.filter(r => WATERWAYS.includes(r.t))) {
      for (let i = 0; i + 3 < w.p.length; i += 2) {
        for (let j = 0; j + 3 < road.p.length; j += 2) {
          const c = crossing(w.p, i, road.p, j);
          if (!c || BRIDGES.some(b => Math.hypot(b.x - c[0], b.y - c[1]) < b.span / 2 + 5)) {
            continue;
          }
          // from bank to bank, level with the lower one, so the deck meets
          // the street instead of lying down in the river's bed; its ends
          // are on the way even where that bends
          const at = s => alongWay(road.p, j, c, s);
          const g = s => groundAt(...at(s));
          // how far out an end goes: until `done` says so, 30 m at most
          const out = (dir, done) => {
            let s = (w.w + 7) / 2;
            while (s < 30 && !done(dir * s, dir)) {
              s++;
            }
            return dir * s;
          };
          // a bank's top is where the ground stops climbing
          const low = Math.min(...[-1, 1].map(dir => g(out(dir, (s, dir) => g(s + dir) - g(s) < 0.15))));
          const [p0, p1] = [-1, 1].map(dir => at(out(dir, s => g(s) > low - 0.1)));
          const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          const b = {
            x: (p0[0] + p1[0]) / 2,
            y: (p0[1] + p1[1]) / 2,
            ux: (p1[0] - p0[0]) / span,
            uy: (p1[1] - p0[1]) / span,
            span,
            wide: clamp(road.w, 2.5, 6) + 0.8,
            e0: groundAt(...p0),
            e1: groundAt(...p1),
            arch: 1.1,
          };
          BRIDGES.push(b);
          DECKS.push(b);
        }
      }
    }
  }
}

/**
 * The height of a deck, s metres from its middle along it.
 * @param {!Object} b
 * @param {number} s
 * @return {number}
 */
const deck = (b, s) => b.e0 + ((b.e1 - b.e0) * (s + b.span / 2)) / b.span + 0.2 + b.arch * Math.cos((Math.PI * s) / b.span);

/**
 * The height to stand at: the ground, or a bridge's or dock's deck.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function standAt(x, y) {
  const g = groundAt(x, y);
  for (const b of DECKS) {
    const dx = x - b.x;
    const dy = y - b.y;
    const s = dx * b.ux + dy * b.uy;
    const t = dy * b.ux - dx * b.uy;
    if (Math.abs(s) < b.span / 2 && Math.abs(t) < b.wide / 2) {
      return Math.max(g, deck(b, s));
    }
  }
  return g;
}

/**
 * Builds a bridge: planks across two log stringers, posts with rope rails,
 * stilts down into the river bed.
 * @param {!Object} b
 * @param {!Object} d The bridge.
 * @param {number} seed
 */
function bridge(b, d, seed) {
  const r = rng(seed);
  const {ux, uy, span, wide} = d;
  const pos = (s, t, z) => [d.x + ux * s - uy * t, z, d.y + uy * s + ux * t];
  const turn = along(-uy, ux);
  for (let s = -span / 2 + 0.22; s < span / 2; s += 0.44) {
    const z = deck(d, s);
    const tilt = Math.atan2(deck(d, s + 0.2) - deck(d, s - 0.2), 0.4);
    const p = pos(s, (r() - 0.5) * 0.12, z - 0.13);
    // a plank across the road: its local x along the width
    const m = at(p[0], p[1], p[2], turn + (r() - 0.5) * 0.04).multiply(new THREE.Matrix4().makeRotationX(tilt));
    box(b, m, wide + (r() - 0.5) * 0.25, 0.13, 0.4, T.BOARD, tint('#ffffff', 0.8 + r() * 0.35));
  }
  // two stringers under the planks
  for (const side of [-1, 1]) {
    const path = [];
    for (let k = 0; k <= 10; k++) {
      const s = -span / 2 - 0.3 + (k / 10) * (span + 0.6);
      path.push(pos(s, side * (wide / 2 - 0.4), deck(d, s) - 0.32));
    }
    sweep(b, path, path.map(() => 0.2), 7, T.BARK, WHITE, T.RINGS);
  }
  // posts and rope rails
  const steps = Math.max(2, Math.round(span / 2.2));
  for (const side of [-1, 1]) {
    const t = side * (wide / 2 + 0.08);
    let prev = null;
    for (let k = 0; k <= steps; k++) {
      const s = -span / 2 + (k / steps) * span;
      const z = deck(d, s);
      const h = k === 0 || k === steps ? 1.6 : 1.25;
      stake(b, pos(s, t, z - 0.6), pos(s, t, z + h), 0.12);
      lashing(b, pos(s, t, z + 0.95), 0.12);
      lashing(b, pos(s, t, z + 0.5), 0.12);
      const top = pos(s, t, z + 0.95);
      if (prev) {
        rope(b, prev, top, 0.25, 0.045);
        rope(b, [prev[0], prev[1] - 0.45, prev[2]], [top[0], top[1] - 0.45, top[2]], 0.18, 0.035);
      }
      prev = top;
    }
  }
  // stilts down into the river bed, braced, every 7 m or so
  const stilts = Math.max(2, Math.round(span / 7));
  for (let k = 0; k < stilts; k++) {
    const s = span * ((k + 0.5) / stilts - 0.5);
    const z = deck(d, s) - 0.4;
    const feet = [];
    for (const side of [-1, 1]) {
      const p = pos(s, side * (wide / 2 - 0.4), 0);
      const foot = [p[0], groundAt(p[0], p[2]) - 1, p[2]];
      feet.push(foot);
      log(b, foot, [p[0], z, p[2]], 0.18, 0.16);
    }
    const p0 = pos(s, -(wide / 2 - 0.4), z - 0.2);
    const p1 = pos(s, wide / 2 - 0.4, z - 0.2);
    log(b, [feet[0][0], feet[0][1] + 1.3, feet[0][2]], p1, 0.08, 0.08, T.BARK, WHITE, 5);
    log(b, [feet[1][0], feet[1][1] + 1.3, feet[1][2]], p0, 0.08, 0.08, T.BARK, WHITE, 5);
  }
}

/**
 * Builds a dock out into the village pond, with a boat tied to it.
 */
function dock() {
  const [px, py] = POI.pond;
  const pond = MAP.areas.filter(a => a.k === 'water').sort((a, c) => dist(a, px, py) - dist(c, px, py))[0];
  if (!pond) {
    return;
  }
  let lo = Infinity;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pond.p.length; i += 2) {
    lo = Math.min(lo, groundAt(pond.p[i], pond.p[i + 1]));
    cx += pond.p[i];
    cy += pond.p[i + 1];
  }
  cx /= pond.p.length / 2;
  cy /= pond.p.length / 2;
  const water = lo + 0.35;
  // try shore points all round, keep the one with free land behind it
  let best = null;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    let d = 0;
    while (d < 200 && pip(cx + Math.cos(a) * d, cy + Math.sin(a) * d, pond.p)) {
      d += 0.5;
    }
    const sx = cx + Math.cos(a) * d;
    const sy = cy + Math.sin(a) * d;
    let len = 0;
    while (len < 12 && pip(sx - Math.cos(a) * (len + 1), sy - Math.sin(a) * (len + 1), pond.p)) {
      len += 1;
    }
    if (len < 5 || blocked(sx + Math.cos(a) * 3, sy + Math.sin(a) * 3, 2) || roadGap(sx, sy) < 1) {
      continue;
    }
    const score = Math.hypot(sx - px, sy - py);
    if (!best || score < best.score) {
      best = {score, a, sx, sy, len};
    }
  }
  if (!best) {
    return;
  }
  const ux = -Math.cos(best.a);
  const uy = -Math.sin(best.a);
  const span = Math.min(best.len, 9) + 3;
  const mx = best.sx + ux * (span / 2 - 3);
  const my = best.sy + uy * (span / 2 - 3);
  // the ground may show through a shallow pond: stand on whatever is higher
  let surface = water;
  for (let t = -span / 2; t <= span / 2; t += 1) {
    surface = Math.max(surface, groundAt(mx + ux * t, my + uy * t));
  }
  const d = {x: mx, y: my, ux, uy, span, wide: 2.2, e0: surface + 0.3, e1: surface + 0.3, arch: 0};
  DECKS.push(d);
  const pos = (s, t, z) => [mx + ux * s - uy * t, z, my + uy * s + ux * t];
  const turn = along(-uy, ux);
  const z = deck(d, 0);
  const end = pos(span / 2 - 0.4, 1.15, z);
  const boatAt = pos(span / 2 - 1.8, 2.4, 0);
  onSpot(mx, my, 900, b => {
    const r = rng(77);
    for (let s = -span / 2 + 0.2; s < span / 2; s += 0.42) {
      const p = pos(s, (r() - 0.5) * 0.1, z - 0.12);
      box(b, at(p[0], p[1], p[2], turn + (r() - 0.5) * 0.05), 2.2 + (r() - 0.5) * 0.2, 0.12, 0.38, T.GREY_WOOD, tint('#ffffff', 0.8 + r() * 0.35));
    }
    for (const side of [-1, 1]) {
      log(b, pos(-span / 2, side * 0.8, z - 0.25), pos(span / 2, side * 0.8, z - 0.25), 0.14, 0.14, T.BARK);
      for (let s = -span / 2 + 0.3; s <= span / 2; s += 2.2) {
        const p = pos(s, side * 1.15, 0);
        log(b, [p[0], lo - 1, p[2]], [p[0], z + 0.5 + r() * 0.3, p[2]], 0.13, 0.12);
        lashing(b, [p[0], z - 0.2, p[2]], 0.13);
      }
    }
    // a mooring post with a coil of rope, and the boat's line
    log(b, [end[0], lo - 1, end[2]], [end[0], z + 1.1, end[2]], 0.16, 0.14);
    lashing(b, [end[0], z + 0.6, end[2]], 0.16, 0.25);
    rope(b, [end[0], z + 0.6, end[2]], [boatAt[0] + ux * 1.6, Math.max(water, groundAt(boatAt[0], boatAt[2])) + 0.5, boatAt[2] + uy * 1.6], 0.4, 0.025);
    // a fishing rod leaning on the last post
    log(b, pos(span / 2 - 0.6, -0.9, z), pos(span / 2 + 1.6, -1.3, z + 2.2), 0.02, 0.012, T.BOARD, WHITE, 4, null);
  });
  place('boat', 0, boatAt[0], boatAt[2], facing(ux, uy) + 0.15, 1, Math.max(water, groundAt(boatAt[0], boatAt[2])) - 0.22);
  place('pile', 3, ...pos(-span / 2 + 1.2, 0.3, z).filter((_, i) => i !== 1), 0.4, 0.8, z);
}

/**
 * How far an area's first corner lies from a point (good enough to pick
 * the pond nearest to a place).
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function dist(a, x, y) {
  return pip(x, y, a.p) ? 0 : Math.min(...a.p.filter((_, i) => i % 2 === 0).map((v, i) => Math.hypot(v - x, a.p[2 * i + 1] - y)));
}

// ------------------------------------------------------------ placement

/**
 * Where the main roads leave the village: a point and the way out.
 * @return {!Array<!Array<number>>} x, y, ux, uy, half road width.
 */
function entrances() {
  const out = [];
  for (const road of MAP.roads.filter(rd => MAIN_WAYS.includes(rd.t))) {
    const pts = [];
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const len = Math.hypot(road.p[i + 2] - road.p[i], road.p[i + 3] - road.p[i + 1]);
      for (let s = 0; s < len; s += 4) {
        const x = road.p[i] + ((road.p[i + 2] - road.p[i]) * s) / len;
        const y = road.p[i + 1] + ((road.p[i + 3] - road.p[i + 1]) * s) / len;
        pts.push([x, y, built(x, y)]);
      }
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      if (a[2] === b[2]) {
        continue;
      }
      const [inner, outer] = a[2] ? [a, b] : [b, a];
      const len = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) || 1;
      if (out.some(e => Math.hypot(e[0] - outer[0], e[1] - outer[1]) < 70)) {
        continue;
      }
      out.push([outer[0], outer[1], (outer[0] - inner[0]) / len, (outer[1] - inner[1]) / len, road.w / 2]);
    }
  }
  return out;
}

/**
 * Guards every way into the village: a watchtower beside the road, spiked
 * barricades either side, torches and a skull on a stake.
 */
function gates() {
  let k = 0;
  for (const [x, y, ux, uy, hw] of entrances()) {
    const nx = -uy;
    const ny = ux;
    k++;
    for (const side of k % 2 ? [1, -1] : [-1, 1]) {
      const tx = x + nx * side * (hw + 5) + ux * 3;
      const ty = y + ny * side * (hw + 5) + uy * 3;
      if (!free(tx, ty, 3, 0.5)) {
        continue;
      }
      place('watchtower', k % 2, tx, ty, facing(-nx * side, -ny * side));
      claim(tx, ty, 3);
      for (const [lx, ly] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const a = facing(-nx * side, -ny * side);
        // the legs, turned like the tower
        const px = lx * Math.cos(a) + ly * Math.sin(a);
        const py = -lx * Math.sin(a) + ly * Math.cos(a);
        fileTrunk(tx + px * 1.9, ty + py * 1.9, 0.3);
      }
      break;
    }
    for (const side of [-1, 1]) {
      const len = 6 + (k % 3);
      const off = hw + 1.6 + len / 2;
      const bx = x + nx * side * off;
      const by = y + ny * side * off;
      let fits = true;
      for (let s = -len / 2; s <= len / 2; s += 1.5) {
        fits = fits && free(bx + nx * s, by + ny * s, 1, 0.3);
      }
      if (fits) {
        place('barricade', k % 3, bx, by, along(nx, ny) + (side > 0 ? 0.08 : -0.08));
        for (let s = -len / 2; s <= len / 2; s += 1.2) {
          claim(bx + nx * s, by + ny * s, 1, true);
        }
      }
      const fx = x + nx * side * (hw + 0.9) - ux;
      const fy = y + ny * side * (hw + 0.9) - uy;
      if (free(fx, fy, 0.3, 0.2)) {
        place(k % 4 === 3 ? 'tiki' : 'torch', k % 3, fx, fy, facing(ux, uy));
        claim(fx, fy, 0.3, true);
      }
    }
    // a pair of great tusks arching over the road
    const tx0 = x + nx * (hw + 1.2);
    const ty0 = y + ny * (hw + 1.2);
    const tx1 = x - nx * (hw + 1.2);
    const ty1 = y - ny * (hw + 1.2);
    if (free(tx0, ty0, 0.4, 0.2) && free(tx1, ty1, 0.4, 0.2)) {
      const gap = 2 * hw + 2.4;
      const v = clamp(Math.round((gap - 3.2) / 2), 0, 5);
      const k2 = gap / (3.2 + v * 2);
      place('tusks', v, x, y, along(nx, ny), [k2, 1, 1]);
      fileTrunk(tx0, ty0, 0.4);
      fileTrunk(tx1, ty1, 0.4);
    }
    // rows of spikes further out along the road
    for (const side of [-1, 1]) {
      const len = 8;
      const off = hw + 2.5;
      const rx = x + ux * 6 + nx * side * off;
      const ry = y + uy * 6 + ny * side * off;
      let fits = true;
      for (let s = -len / 2; s <= len / 2; s += 1.5) {
        fits = fits && free(rx + ux * s, ry + uy * s, 0.5, 0.3);
      }
      if (fits) {
        place('spikeRow', 1, rx, ry, along(ux, uy));
        for (let s = -len / 2; s <= len / 2; s += 0.8) {
          claim(rx + ux * s, ry + uy * s, 0.4, true);
        }
      }
    }
    const sx = x - nx * (hw + 2.5) - ux * 5;
    const sy = y - ny * (hw + 2.5) - uy * 5;
    if (free(sx, sy, 0.5, 0.3)) {
      place('skullPole', k % 3, sx, sy, facing(ux, uy));
      claim(sx, sy, 0.4, true);
    }
  }
}

/**
 * Spots for camps in the open land near the village.
 * @param {number} n
 * @param {number} r Radius a camp needs.
 * @param {function(): number} rand
 * @return {!Array<!Array<number>>}
 */
function campSpots(n, r, rand) {
  const out = [];
  for (const [x, y] of pointsIn(OPEN_LAND, 600, rand)) {
    if (out.length >= n) {
      break;
    }
    if (Math.hypot(x - 1450, y - 950) > 900 || out.some(([ox, oy]) => Math.hypot(ox - x, oy - y) < 220)) {
      continue;
    }
    if (free(x, y, r, 6) && !built(x, y)) {
      out.push([x, y]);
    }
  }
  return out;
}

/**
 * A Horde camp: a campfire with seats, tents round it, a drum, a weapon
 * rack, dummies, a totem, torches, a banner and stores.
 * @param {number} cx
 * @param {number} cy
 * @param {number} seed
 */
function camp(cx, cy, seed) {
  const r = rng(seed);
  place('campfire', 1 + (seed % 2), cx, cy, r() * TAU);
  claim(cx, cy, 3.4);
  fileTrunk(cx, cy, 1.1);
  const a0 = r() * TAU;
  const tents = 3;
  for (let k = 0; k < tents; k++) {
    const a = a0 + (k / tents) * TAU + (r() - 0.5) * 0.4;
    const d = 8.5 + r() * 1.5;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const hutHere = k === 0 && seed % 2 === 0;
    if (free(x, y, hutHere ? 3.3 : 2.8, 1)) {
      place(hutHere ? 'hut' : 'tepee', k % 3, x, y, facing(cx - x, cy - y));
      claim(x, y, hutHere ? 3.3 : 2.8, true);
    }
  }
  const extras = [
    ['drum', 0, 1.1, 5.2],
    ['weaponRack', seed % 2, 1.4, 6],
    ['dummy', 0, 0.5, 12],
    ['dummy', 1, 0.5, 13],
    ['totem', seed % 3, 0.7, 6.5],
    ['pile', seed % 6, 1.2, 6.5],
    ['pile', (seed + 3) % 6, 1.2, 12],
    ['woodpile', seed % 3, 1.3, 7],
    ['torch', 0, 0.3, 4.6],
    ['torch', 1, 0.3, 4.6],
    ['bale', 0, 0.8, 11],
    ['pavilion', seed % 3, 3.2, 10],
    ['pavilion', (seed + 1) % 3, 3.2, 11],
  ];
  for (const [name, v, rad, d] of extras) {
    for (let tries = 0; tries < 6; tries++) {
      const a = r() * TAU;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (free(x, y, rad, 1)) {
        place(name, v, x, y, name === 'dummy' || name === 'weaponRack' ? facing(cx - x, cy - y) : r() * TAU);
        claim(x, y, rad, rad > 0.4 && name !== 'pavilion');
        if (name === 'pavilion') {
          fileTrunk(x, y, 0.15);
        }
        break;
      }
    }
  }
  // hide walls round the back of the camp, tusks at its way in
  for (let k = 0; k < 6; k++) {
    const a = a0 + Math.PI * 0.35 + (k / 6) * Math.PI * 1.3;
    const x = cx + Math.cos(a) * 15;
    const y = cy + Math.sin(a) * 15;
    let fits = true;
    for (let s = -3; s <= 3; s += 1.5) {
      fits = fits && free(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.6, 0.5);
    }
    if (fits) {
      place('hideWall', 0, x, y, along(-Math.sin(a), Math.cos(a)));
      for (let s = -3.2; s <= 3.2; s += 0.8) {
        claim(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.4, true);
      }
    }
  }
  const ae = a0 - Math.PI * 0.35;
  const [ex, ey] = [cx + Math.cos(ae) * 14, cy + Math.sin(ae) * 14];
  if (free(ex, ey, 2.6, 0.5)) {
    place('tusks', 1, ex, ey, along(-Math.sin(ae), Math.cos(ae)));
    claim(ex, ey, 2.6);
    fileTrunk(ex - Math.sin(ae) * 2.3, ey + Math.cos(ae) * 2.3, 0.35);
    fileTrunk(ex + Math.sin(ae) * 2.3, ey - Math.cos(ae) * 2.3, 0.35);
  }
  const ab = a0 + Math.PI;
  const [lx, ly] = [cx + Math.cos(ab) * 5.5, cy + Math.sin(ab) * 5.5];
  if (free(lx, ly, 1, 0.5)) {
    place('bannerLine', 0, lx, ly, along(-Math.sin(ab), Math.cos(ab)));
    claim(lx, ly, 1);
    fileTrunk(lx - Math.sin(ab) * 4, ly + Math.cos(ab) * 4, 0.2);
    fileTrunk(lx + Math.sin(ab) * 4, ly - Math.cos(ab) * 4, 0.2);
  }
  const a = r() * TAU;
  const [bx, by] = [cx + Math.cos(a) * 4, cy + Math.sin(a) * 4];
  if (free(bx, by, 0.4, 1)) {
    banner(bx, by);
    claim(bx, by, 0.4, true);
  }
}

/**
 * The boar-men's camp in the boar meadow: spiky huts, thorny walls,
 * brambles, a fire, bones and skulls on stakes.
 * @return {?Array<number>} Its centre.
 */
function boarCamp() {
  const [x0, y0] = [1250, 1330];
  let c = null;
  for (let ring = 0; ring < 30 && !c; ring++) {
    for (let k = 0; k < 12 && !c; k++) {
      const a = (k / 12) * TAU;
      const x = x0 + Math.cos(a) * ring * 5;
      const y = y0 + Math.sin(a) * ring * 5;
      if (free(x, y, 6, 3)) {
        c = [x, y];
      }
    }
  }
  if (!c) {
    return null;
  }
  const [cx, cy] = c;
  const r = rng(5);
  place('campfire', 0, cx, cy, r() * TAU);
  claim(cx, cy, 3);
  fileTrunk(cx, cy, 1.1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const x = cx + Math.cos(a) * 7.5;
    const y = cy + Math.sin(a) * 7.5;
    if (free(x, y, 2.8, 1)) {
      place('spikyHut', k, x, y, facing(cx - x, cy - y));
      claim(x, y, 2.8, true);
    }
  }
  // a ring of thorn walls with gaps
  for (let k = 0; k < 9; k++) {
    if (k % 3 === 1) {
      continue;
    }
    const a = (k / 9) * TAU;
    const x = cx + Math.cos(a) * 14;
    const y = cy + Math.sin(a) * 14;
    if (free(x, y, 2.5, 0.5)) {
      place('thornWall', k % 3, x, y, along(-Math.sin(a), Math.cos(a)));
      for (let s = -3; s <= 3; s += 1.5) {
        claim(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.7, true);
      }
    }
  }
  for (const [name, v, rad, d] of [
    ['skullPole', 0, 0.4, 4],
    ['skullPole', 1, 0.4, 11],
    ['skullPole', 2, 0.4, 12],
    ['bones', 0, 0.8, 5],
    ['bones', 2, 0.8, 9],
    ['pile', 1, 1.2, 5],
    ['bramble', 1, 1.8, 18],
    ['bramble', 2, 1.8, 19],
    ['bramble', 3, 1.8, 17],
    ['sacks', 2, 0.8, 6],
  ]) {
    for (let tries = 0; tries < 8; tries++) {
      const a = r() * TAU;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (free(x, y, rad, 0.5)) {
        place(name, v, x, y, facing(cx - x, cy - y));
        claim(x, y, rad, name !== 'bones' && name !== 'sacks');
        break;
      }
    }
  }
  return c;
}

/**
 * Market stalls and a well on the square between church and town hall.
 */
function market() {
  const [mx, my] = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];
  const spots = [];
  for (let ring = 0; ring < 22; ring++) {
    for (let k = 0; k < Math.max(1, ring * 4); k++) {
      const a = (k / Math.max(1, ring * 4)) * TAU;
      spots.push([mx + Math.cos(a) * ring * 2.5, my + Math.sin(a) * ring * 2.5]);
    }
  }
  let stalls = 0;
  let wells = 0;
  let lines = 0;
  for (const [x, y] of spots) {
    if (stalls < 5 && free(x, y, 3, 0.4)) {
      const t = nearestRoad(x, y);
      place('stall', stalls % 4, x, y, facing(t[0] - x, t[1] - y));
      claim(x, y, 3);
      fileTrunk(x, y, 1.6);
      stalls++;
      continue;
    }
    const t = nearestRoad(x, y);
    const len = Math.hypot(t[0] - x, t[1] - y) || 1;
    // along the road: the line runs parallel to it
    const [ax, ay] = [-(t[1] - y) / len, (t[0] - x) / len];
    if (lines < 2 && stalls >= 2 && free(x, y, 1, 0.3) && free(x + ax * 6, y + ay * 6, 0.5, 0.3) && free(x - ax * 6, y - ay * 6, 0.5, 0.3)) {
      place('bannerLine', 1, x, y, along(ax, ay));
      for (let s = -6; s <= 6; s += 2) {
        claim(x + ax * s, y + ay * s, 0.6);
      }
      fileTrunk(x + ax * 6, y + ay * 6, 0.2);
      fileTrunk(x - ax * 6, y - ay * 6, 0.2);
      lines++;
      continue;
    }
    if (wells < 1 && stalls >= 2 && free(x, y, 1.4, 0.5)) {
      place('well', 0, x, y, 0.3);
      claim(x, y, 1.4, true);
      wells++;
    }
  }
}

/**
 * The nearest point on a road to a point.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
function nearestRoad(x, y) {
  let best = [x, y + 1];
  let bd = Infinity;
  for (const [ax, ay, bx, by] of near(SEGS, x, y, 0)) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < bd) {
      bd = d;
      best = [ax + dx * t, ay + dy * t];
    }
  }
  return best;
}

/**
 * A carved totem near each quest giver, clear of where they, their banner
 * and their brazier stand.
 * @param {!Array<!Array<number>>} givers
 */
function totems(givers) {
  givers.forEach(([x, y], i) => {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + 1.2;
      const tx = x + Math.cos(a) * 5;
      const ty = y + Math.sin(a) * 5;
      if (free(tx, ty, 0.8, 0.5)) {
        place('totem', i % 3, tx, ty, facing(x - tx, y - ty));
        claim(tx, ty, 0.8, true);
        return;
      }
    }
  });
}

/**
 * Lantern posts along the village streets.
 * @param {function(): number} r
 */
function lanterns(r) {
  for (const road of MAP.roads.filter(rd => VILLAGE_WAYS.includes(rd.t))) {
    let side = 1;
    let next = 10 + r() * 20;
    let walked = 0;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      while (next < walked + len) {
        const s = next - walked;
        next += 22 + r() * 12;
        const nx = -dy / len;
        const ny = dx / len;
        const x = road.p[i] + (dx * s) / len + nx * side * (road.w / 2 + 1.1);
        const y = road.p[i + 1] + (dy * s) / len + ny * side * (road.w / 2 + 1.1);
        side = -side;
        if (built(x, y) && free(x, y, 0.4, 0.3)) {
          place('streetLamp', (i / 2) % 2, x, y, along(nx * side, ny * side), 1, null, 0.04);
          claim(x, y, 0.4);
          fileTrunk(x, y, 0.15);
        }
      }
      walked += len;
    }
  }
}

/**
 * A signpost at every junction of three or more roads.
 */
function signposts() {
  const n = MAP.nodes;
  const links = new Map();
  for (let i = 0; i + 3 < MAP.edges.length; i += 4) {
    const [a, b] = [MAP.edges[i], MAP.edges[i + 1]];
    for (const [p, q] of [[a, b], [b, a]]) {
      if (!links.has(p)) {
        links.set(p, []);
      }
      links.get(p).push(Math.atan2(n[2 * q + 1] - n[2 * p + 1], n[2 * q] - n[2 * p]));
    }
  }
  const placed = [];
  for (const [p, ways] of links) {
    const x = n[2 * p];
    const y = n[2 * p + 1];
    if (ways.length < 3 || placed.some(q => Math.hypot(q[0] - x, q[1] - y) < 60)) {
      continue;
    }
    ways.sort((a, b) => a - b);
    // stand in the widest corner between two roads
    let best = 0;
    let mid = 0;
    for (let k = 0; k < ways.length; k++) {
      const a = ways[k];
      const b = k + 1 < ways.length ? ways[k + 1] : ways[0] + TAU;
      if (b - a > best) {
        best = b - a;
        mid = (a + b) / 2;
      }
    }
    for (const d of [5, 6.5, 8]) {
      const sx = x + Math.cos(mid) * d;
      const sy = y + Math.sin(mid) * d;
      if (free(sx, sy, 0.5, 0.4)) {
        placed.push([x, y]);
        // the boards point down the roads: build this one on the spot
        onSpot(sx, sy, 400, c => {
          const b = bag();
          signpost(b, ways, p);
          put(c, b, at(sx, groundAt(sx, sy), sy));
        });
        claim(sx, sy, 0.5);
        fileTrunk(sx, sy, 0.18);
        break;
      }
    }
  }
}

/**
 * Stretches of crooked fence posts with sagging ropes along the tracks
 * outside the village.
 * @param {function(): number} r
 */
function fences(r) {
  for (const road of MAP.roads.filter(rd => ['track', 'unclassified', 'tertiary'].includes(rd.t))) {
    let prev = null;
    let walked = 0;
    let on = r() < 0.5;
    let stretch = 30 + r() * 60;
    const side = r() < 0.5 ? 1 : -1;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      for (let s = 0; s < len; s += 3) {
        walked += 3;
        if (walked > stretch) {
          walked = 0;
          on = !on;
          stretch = 30 + r() * 80;
          prev = null;
        }
        const nx = -dy / len;
        const ny = dx / len;
        const x = road.p[i] + (dx * s) / len + nx * side * (road.w / 2 + 1.3);
        const y = road.p[i + 1] + (dy * s) / len + ny * side * (road.w / 2 + 1.3);
        if (!on || built(x, y) || Math.hypot(x - 1450, y - 950) > 750 || !free(x, y, 0.2, 0.6)) {
          prev = null;
          continue;
        }
        const g = groundAt(x, y);
        if (!prev && r() < 0.15 && free(x + nx * side * 0.5, y + ny * side * 0.5, 0.3, 0.6)) {
          // a lantern on a post where the fence starts
          place('lanternPost', 0, x + nx * side * 0.5, y + ny * side * 0.5, along(-nx * side, -ny * side));
          fileTrunk(x + nx * side * 0.5, y + ny * side * 0.5, 0.15);
        }
        place('fencePost', Math.floor(r() * 4), x, y, r() * TAU);
        claim(x, y, 0.2);
        fileTrunk(x, y, 0.15, true);
        const gap = prev ? Math.hypot(prev[0] - x, prev[2] - y) : 9;
        if (gap < 4.5 && hash(Math.round(x), Math.round(y)) < 0.07) {
          // a gate or a stile in place of the rails
          const [mx, my] = [(prev[0] + x) / 2, (prev[2] + y) / 2];
          place('gate', Math.floor(hash(Math.round(y), Math.round(x)) * 3), mx, my, along(x - prev[0], y - prev[2]), [gap / 3, 1, 1]);
        } else if (gap < 4.5) {
          for (const h of [0.45, 0.95]) {
            const [p0, p1, c] = [prev[1] + h + (r() - 0.5) * 0.08, g + h + (r() - 0.5) * 0.08, tint('#ffffff', 0.85 + r() * 0.25)];
            const [px, pz] = [prev[0], prev[2]];
            // the rails hide with the fence posts
            onSpot(x, y, 180, b => beam(b, [px, p0, pz], [x, p1, y], 0.1, 0.17, T.PALE, c));
          }
        }
        prev = [x, g, y];
      }
    }
  }
}

/**
 * Barrels, crates, sacks and hay by the houses, carts by the barns.
 * @param {function(): number} r
 */
function yards(r) {
  for (const b of MAP.buildings) {
    if (r() > 0.75) {
      continue;
    }
    const i = 2 * Math.floor((r() * b.p.length) / 2);
    const j = (i + 2) % b.p.length;
    const ex = b.p[j] - b.p[i];
    const ey = b.p[j + 1] - b.p[i + 1];
    const len = Math.hypot(ex, ey);
    if (len < 3) {
      continue;
    }
    let nx = -ey / len;
    let ny = ex / len;
    const mx = (b.p[i] + b.p[j]) / 2 + (ex / len) * (r() - 0.5) * (len - 2);
    const my = (b.p[i + 1] + b.p[j + 1]) / 2 + (ey / len) * (r() - 0.5) * (len - 2);
    if (pip(mx + nx, my + ny, b.p)) {
      nx = -nx;
      ny = -ny;
    }
    const barn = b.k === 'y' || b.k === 'd';
    const pick = r();
    if (barn && pick < 0.3) {
      const x = mx + nx * 3.5;
      const y = my + ny * 3.5;
      if (free(x, y, 2, 0.5)) {
        place('cart', Math.floor(r() * 4), x, y, along(ex, ey) + (r() - 0.5) * 0.4);
        claim(x, y, 2, true);
      }
      continue;
    }
    if (barn && pick < 0.6) {
      const x = mx + nx * 2.8;
      const y = my + ny * 2.8;
      if (free(x, y, 1.6, 0.5)) {
        place(r() < 0.5 ? 'haystack' : 'bale', Math.floor(r() * 2), x, y, r() * TAU, 0.8 + r() * 0.3);
        claim(x, y, 1.6, true);
      }
      continue;
    }
    const x = mx + nx * 1.6;
    const y = my + ny * 1.6;
    if (free(x, y, 1, 0.3)) {
      const what = r();
      if (what < 0.05) {
        place('weaponRack', Math.floor(r() * 2), x, y, along(ex, ey));
      } else if (what < 0.17) {
        place('woodpile', Math.floor(r() * 3), x, y, along(ex, ey));
      } else if (what < 0.55) {
        place('pile', Math.floor(r() * 6), x, y, r() * TAU, 0.9 + r() * 0.2);
      } else if (what < 0.75) {
        place('sacks', Math.floor(r() * 3), x, y, r() * TAU);
      } else if (what < 0.9) {
        place('barrel', Math.floor(r() * 2), x, y, r() * TAU);
      } else {
        place('crate', Math.floor(r() * 2), x, y, r() * TAU);
      }
      claim(x, y, 1, what < 0.55);
    }
  }
  // a few wells in the village
  let wells = 0;
  for (let k = 0; k < 400 && wells < 4; k++) {
    const x = 1150 + r() * 700;
    const y = 650 + r() * 600;
    if (built(x, y) && free(x, y, 1.5, 1.5)) {
      place('well', 0, x, y, r() * TAU);
      claim(x, y, 1.5, true);
      wells++;
    }
  }
}

/**
 * The open land: boulders, rock spires, bones of great beasts, brambles,
 * stumps, toadstools in the woods, pebbles everywhere, red boulders on the
 * mountains round about.
 * @param {function(): number} r
 */
function wilds(r) {
  for (const [x, y] of pointsIn(OPEN_LAND, 40, r)) {
    const h = 6 + r() * 9;
    if (!built(x, y) && free(x, y, h * 0.25, 8)) {
      place('spire', Math.floor(r() * 6), x, y, r() * TAU, [h, h, h]);
      claim(x, y, h * 0.25, true);
    }
  }
  for (const [x, y] of pointsIn(OPEN_LAND, 14, r)) {
    const s = 1.3 + r() * 0.8;
    if (!built(x, y) && free(x, y, 5 * s, 5)) {
      place('skeleton', Math.floor(r() * 3), x, y, r() * TAU, s);
      claim(x, y, 5 * s);
      fileTrunk(x, y + 0, 0.4);
    }
  }
  for (const [x, y] of pointsIn([...OPEN_LAND, 'forest'], 60, r)) {
    const s = 1.1 + r() * 0.9;
    if (free(x, y, 2 * s, 2)) {
      place('bramble', Math.floor(r() * 4), x, y, r() * TAU, s);
      claim(x, y, 2 * s);
      fileTrunk(x, y, 0.8 * s);
    }
  }
  for (const [x, y] of pointsIn(['forest'], 260, r)) {
    if (free(x, y, 0.8, 0.5)) {
      place('mushrooms', Math.floor(r() * 4), x, y, r() * TAU, 0.8 + r() * 0.8);
      claim(x, y, 0.8);
    }
  }
  for (const [x, y] of pointsIn([...OPEN_LAND, 'forest'], 260, r)) {
    if (free(x, y, 1.5, 1)) {
      place('stump', Math.floor(r() * 6), x, y, r() * TAU, 0.8 + r() * 0.4);
      claim(x, y, 1.5);
    }
  }
  for (const [x, y] of pointsIn(OPEN_LAND, 140, r)) {
    if (free(x, y, 1, 1)) {
      place('bones', Math.floor(r() * 4), x, y, r() * TAU);
      claim(x, y, 1);
    }
  }
  for (let k = 0; k < 900; k++) {
    const x = r() * W;
    const y = r() * H;
    const s = 0.4 + r() ** 3 * 2.5;
    if (free(x, y, s, 0.5)) {
      place(s > 1 ? 'boulder' : 'rock', Math.floor(r() * 6), x, y, r() * TAU, [s * (1 + r() * 0.5), s, s], groundAt(x, y) - s * 0.25, 0.3);
      claim(x, y, s, s > 0.9);
    }
  }
  // pebbles along the roads and over the land
  for (const road of WAYS) {
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      for (let s = r() * 14; s < len; s += 14 + r() * 14) {
        const side = r() < 0.5 ? 1 : -1;
        const x = road.p[i] + (dx * s) / len - (dy / len) * side * (road.w / 2 + 0.3 + r());
        const y = road.p[i + 1] + (dy * s) / len + (dx / len) * side * (road.w / 2 + 0.3 + r());
        if (blocked(x, y, 0.6)) {
          continue;
        }
        const v = Math.floor(r() * 8);
        const turn = r() * TAU;
        // not on the next way at a junction; drawn first, so the rest stay put
        if (roadGap(x, y) > 0) {
          place('pebbles', v, x, y, turn);
        }
      }
    }
  }
  for (let k = 0; k < 700; k++) {
    const x = r() * W;
    const y = r() * H;
    if (free(x, y, 0.7, 0.3)) {
      place('pebbles', Math.floor(r() * 8), x, y, r() * TAU, 1 + r());
    }
  }
  // big red boulders and spires on the mountains round about
  for (let k = 0; k < 700; k++) {
    const side = Math.floor(r() * 4);
    const d = 15 + r() * 320;
    const t = r();
    const x = side === 0 ? -d : side === 1 ? W + d : t * W;
    const y = side === 2 ? -d : side === 3 ? H + d : t * H;
    const s = 3 + r() * 9;
    // none on a way running out to the hills; drawn first, so the rest stay put
    if (k % 14 === 0) {
      const h = 14 + r() * 22;
      const [v, turn] = [Math.floor(r() * 6), r() * TAU];
      if (roadGap(x, y) > h * 0.25) {
        place('spire', v, x, y, turn, [h, h, h], groundAt(x, y) - 1);
      }
      continue;
    }
    const [v, turn, size] = [Math.floor(r() * 6), r() * TAU, [s * (1 + r() * 0.6), s * (0.8 + r() * 0.8), s]];
    if (roadGap(x, y) > s) {
      place('rock', v, x, y, turn, size, groundAt(x, y) - s * 0.3, 0.3);
    }
  }
}

/**
 * A roost tower for flying beasts at the edge of the village.
 */
function roostTower() {
  const [x0, y0] = POI.farmyard;
  for (let ring = 4; ring < 40; ring++) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const x = x0 + Math.cos(a) * ring * 6;
      const y = y0 + Math.sin(a) * ring * 6;
      if (!built(x, y) && free(x, y, 5, 2)) {
        const t = nearestRoad(x, y);
        place('roost', 0, x, y, facing(t[0] - x, t[1] - y));
        claim(x, y, 5);
        for (const [lx, ly] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const ang = facing(t[0] - x, t[1] - y);
          fileTrunk(x + (lx * Math.cos(ang) + ly * Math.sin(ang)) * 2.6, y + (-lx * Math.sin(ang) + ly * Math.cos(ang)) * 2.6, 0.35);
        }
        ROOST.push(x, y);
        return;
      }
    }
  }
}

// Where things ended up, for the report and the preview.
export const ROOST = [];
export const CAMPS = [];
export let BOAR_CAMP = null;

// The batched mesh of every prop, once built.
let BATCH = null;
// Geometry ids of each template, full and far: "name:variant" to [full, low].
const GEOS = new Map();
// Each instance's level of detail: name, id, centre, radius, limits, state
// (0 full, 1 far version, 2 hidden). Exported for tools/lod-diff.sh.
export const LODS = [];
const lastEye = new THREE.Vector3(Infinity, 0, 0);
const eye = new THREE.Vector3();

/**
 * A brazier on three legs with a fire in its bowl.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group} With userData.flame to flicker.
 */
export function brazier(x, y) {
  place('brazier', 0, x, y);
  const f = fireBag();
  flame(f, 0, 0, 0, 0.95, 1.1);
  const fire = fireMesh(f);
  // the fire's foot sits in the bowl, so scaling it keeps it there
  fire.position.y = 1.25;
  const group = new THREE.Group();
  group.add(fire);
  group.userData.flame = fire;
  group.userData.prop = true;
  group.position.set(x, groundAt(x, y), y);
  return group;
}

/**
 * A fire by itself, to put anywhere: two flames that flicker.
 * @param {number} w
 * @param {number} h
 * @return {!THREE.Mesh}
 */
export function fire(w, h) {
  const f = fireBag();
  flame(f, 0, 0, 0, w, h);
  flame(f, w * 0.3, 0, w * 0.2, w * 0.6, h * 0.7);
  return fireMesh(f);
}

/**
 * A tall war banner on a T-shaped pole. It joins the batched props, so the
 * group it returns is empty.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  place('banner', 0, x, y, hash(Math.round(x), Math.round(y)) * TAU, 1, groundAt(x, y) - 0.1);
  const group = new THREE.Group();
  group.userData.prop = true;
  return group;
}

/**
 * The banner itself: red cloth with claw marks, horns at the ends of the
 * bar, a spike on top.
 * @param {!Object} b
 */
function bannerParts(b) {
  log(b, [0, -0.3, 0], [0, 6.2, 0], 0.11, 0.08);
  sweep(b, [[0, 6.2, 0], [0, 6.9, 0]], [0.09, 0.002], 5, T.IRON);
  log(b, [-1.0, 5.6, 0.05], [1.0, 5.6, 0.05], 0.07, 0.07, T.BARK, WHITE, 6);
  lashing(b, [0, 5.6, 0], 0.11, 0.25);
  lashing(b, [0, 1.2, 0], 0.11);
  for (const s of [-1, 1]) {
    sweep(b, [[s * 0.95, 5.6, 0.05], [s * 1.2, 5.85, 0.05], [s * 1.25, 6.25, 0]], [0.08, 0.05, 0.003], 5, T.BONE);
  }
  cloth(b, [0, 5.55, 0.12], 1.5, 3, 0);
  for (const s of [-1, 1]) {
    rope(b, [s * 0.72, 5.6, 0.1], [s * 0.72, 4.9, 0.14], 0, 0.02);
    blob(b, at(s * 0.72, 4.8, 0.14, 0, [0.06, 0.12, 0.06]), 0, 0.01, 3, T.FUR);
  }
}

/**
 * The geometry ids of a template, adding it to the batch the first time.
 * @param {string} name
 * @param {number} v
 * @return {!Array<number>} Full and far.
 */
function geometryIds(name, v) {
  const key = `${name}:${v}`;
  if (!GEOS.has(key)) {
    const sunk = (SUNK.find(([n]) => n === name) || [0, 0])[1];
    const height = (x, y) => y - sunk;
    const full = BATCH.addGeometry(geometryOf(template(name, v).b, height));
    const low = template(name, v, true).b;
    GEOS.set(key, [full, low.pos.length ? BATCH.addGeometry(geometryOf(low, height)) : full]);
  }
  return GEOS.get(key);
}

/**
 * Adds an instance to the batch and to the level-of-detail list.
 * @param {string} name
 * @param {number} full Geometry id.
 * @param {number} low Geometry id of the far version.
 * @param {!THREE.Matrix4} m
 * @param {?number} near Up to where it is drawn in full, or null to go by size.
 * @param {?number} far Up to where it is drawn at all, or null to go by size.
 */
function track(name, full, low, m, near, far) {
  const id = BATCH.addInstance(full);
  BATCH.setMatrixAt(id, m);
  const s = BATCH.getBoundingSphereAt(full, new THREE.Sphere()).applyMatrix4(m);
  const r = s.radius;
  near = near ?? Math.max(40, 30 * r);
  // ponytail: one limit per prop by its size; small clutter gets a fixed one
  far = Math.min(far ?? Math.max(180, 250 * r), 1500);
  LODS.push({name, id, x: s.center.x, y: s.center.y, z: s.center.z, r, near, far, full, low, state: 0});
}

/**
 * Adds one prop to the batch.
 * @param {string} name
 * @param {number} v
 * @param {!THREE.Matrix4} m
 */
function addInstance(name, v, m) {
  const [full, low] = geometryIds(name, v);
  const clutter = CLUTTER.find(([n]) => n === name);
  track(name, full, low, m, null, clutter ? clutter[1] : null);
}

/**
 * Swaps each prop to the version its distance from the camera calls for,
 * with a margin either way so nothing flickers at the limit.
 * @param {!THREE.Camera} camera
 */
function update(camera) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  if (eye.distanceToSquared(lastEye) < 0.25) {
    return;
  }
  lastEye.copy(eye);
  for (const l of LODS) {
    const d = Math.max(0, Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z) - l.r);
    const gone = d > l.far * (l.state === 2 ? 0.95 : 1.05);
    const state = gone ? 2 : d > l.near * (l.state > 0 ? 0.95 : 1.05) ? 1 : 0;
    if (state === l.state) {
      continue;
    }
    if (state === 2) {
      BATCH.setVisibleAt(l.id, false);
    } else {
      BATCH.setVisibleAt(l.id, !l.hidden);
      BATCH.setGeometryIdAt(l.id, state ? l.low : l.full);
    }
    l.state = state;
  }
}

/**
 * Shows or hides every prop of a kind: the maypole, gone while it is stolen.
 * @param {string} name
 * @param {boolean} on
 */
export function show(name, on) {
  for (const l of LODS) {
    if (l.name === name) {
      l.hidden = !on;
      BATCH.setVisibleAt(l.id, on && l.state !== 2);
    }
  }
}

/**
 * Puts every prop into one batched mesh, the flames into one mesh and the
 * smoke into another.
 * @param {!THREE.Group} group
 */
function finish(group) {
  const kinds = new Set([...INSTANCES.map(([n, v]) => `${n}:${v}`), 'banner:0', 'brazier:0']);
  const height = (x, y, z) => y - groundAt(x, z);
  const spots = [...PATCHES.values()].map(p => [geometryOf(p.b, height), p.low.pos.length ? geometryOf(p.low, height) : null, p.far]);
  let verts = 0;
  for (const k of kinds) {
    const [name, v] = k.split(':');
    verts += template(name, +v).b.pos.length / 3 + template(name, +v, true).b.pos.length / 3;
  }
  for (const [full, low] of spots) {
    verts += full.attributes.position.count + (low ? low.attributes.position.count : 0);
  }
  // room for the banners and braziers main.js adds later
  // ponytail: without WEBGL_multi_draw (some browsers) three draws each
  // visible instance in its own call; merge per patch if that ever shows
  BATCH = new THREE.BatchedMesh(INSTANCES.length + spots.length + 64, verts, 0, material());
  BATCH.sortObjects = false;
  BATCH.frustumCulled = false;
  BATCH.castShadow = true;
  BATCH.receiveShadow = true;
  BATCH.onBeforeRender = function(renderer, scene, camera, geometry, mat, g) {
    update(camera);
    THREE.BatchedMesh.prototype.onBeforeRender.call(this, renderer, scene, camera, geometry, mat, g);
  };
  BATCH.onBeforeShadow = function(renderer, object, camera, shadowCamera, geometry, mat, g) {
    update(camera);
    THREE.BatchedMesh.prototype.onBeforeShadow.call(this, renderer, object, camera, shadowCamera, geometry, mat, g);
  };
  for (const k of kinds) {
    const [name, v] = k.split(':');
    geometryIds(name, +v);
  }
  for (const [name, v, m] of INSTANCES) {
    addInstance(name, v, m);
  }
  const one = new THREE.Matrix4();
  for (const [full, low, far] of spots) {
    const f = BATCH.addGeometry(full);
    track('spot', f, low ? BATCH.addGeometry(low) : f, one, 60, far);
  }
  group.add(BATCH);
  if (FIRES.pos.length) {
    group.add(fireMesh(FIRES));
  }
  if (SMOKE.length) {
    group.add(smokeMesh(SMOKE));
  }
}

/**
 * Builds everything that stands about into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  survey();
  findBridges();
  const givers = NPCS.map(d => freeSpot(...(d.at || POI[d.poi]), 1.5));
  npcSpots = givers.flatMap(([x, y]) => [[x, y, 3.5], [x + 2.5, y + 1, 1.5], [x - 2.5, y - 1.5, 1.5]]);
  // kept clear for others: a villager on the main road, the sword in the rock
  npcSpots.push([1462, 948, 4], [1600, 150, 6]);
  BRIDGES.forEach((d, i) => {
    onSpot(d.x, d.y, 900, b => bridge(b, d, 13 + i));
    claim(d.x, d.y, d.span / 2 + 1);
  });
  dock();
  const r = rng(17);
  totems(givers);
  market();
  gates();
  BOAR_CAMP = boarCamp();
  for (const [x, y] of campSpots(5, 7, r)) {
    camp(x, y, CAMPS.length + 3);
    CAMPS.push([x, y]);
  }
  roostTower();
  signposts();
  lanterns(r);
  dress(rng(23));
  cemetery(r);
  yards(r);
  fences(r);
  wilds(r);
  const group = new THREE.Group();
  finish(group);
  scene.add(group);
  STATS.meshes = group.children.length;
  STATS.tris = BATCH.geometry.attributes.position.count / 3;
  STATS.ms = Math.round(performance.now() - t0);
}

export const STATS = {};

// The kit and the placing, for prop-village.js.
export {
  WHITE, along, at, bag, bale, barrelBucket, beam, blob, box, built, claim, crate, face, facing, free, isLow, lantern, lathe,
  log, nearestRoad, onSpot, place, pointsIn, put, roadGap, rope, sack, sweep, tint,
};
// Where each kind of prop stands, for finding them again.
export const SPOTS = {};

/**
 * Every prop in a row on flat ground, for the preview page.
 * @param {!THREE.Scene} scene
 * @param {boolean=} low Show the far versions.
 * @return {!Array<!Array>} Name and x of each.
 */
export function lineup(scene, low = false) {
  const b = bag();
  const f = fireBag();
  const out = [];
  let x = 0;
  for (const [name, n] of KINDS) {
    const t = template(name, 0, low);
    const k = name === 'spire' ? 10 : 1;
    const size = Math.max(2, ...template(name, 0).b.pos.filter((_, i) => i % 3 === 0).map(Math.abs)) * k;
    x += size + 1;
    const m = at(x, 0, 0, 0, k);
    put(b, t.b, m);
    putFire(f, t.f, m);
    out.push([name, x, n, t.b.pos.length / 9]);
    if (name === 'campfire') {
      SMOKE.push([x, 1.2, 0]);
    }
    x += size + 1;
  }
  scene.add(meshOf(b), fireMesh(f), smokeMesh(SMOKE));
  return out;
}

// -------------------------------------------------------- horde walls

/**
 * A row of thick stakes with cut points and iron tips, bound with rope,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
function spikeRow(b, len, seed) {
  const r = rng(seed);
  const n = Math.max(2, Math.round(len / 0.36));
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len;
    const h = (k % 4 === 0 ? 2.7 : 2.1) + r() * 0.35;
    const lean = 0.1 + r() * 0.12;
    stake(b, [x, -0.3, 0], [x + (r() - 0.5) * 0.1, h, lean], 0.19 + r() * 0.03, k % 4 === 0);
  }
  for (const y of [0.6, 1.5]) {
    log(b, [-len / 2 - 0.1, y, 0.24], [len / 2 + 0.1, y + 0.03, 0.24], 0.045, 0.045, T.ROPE, WHITE, 4, null);
  }
  // bone spikes jutting out at the foot
  for (let x = -len / 2 + 0.6; x < len / 2; x += 1.4 + r()) {
    sweep(b, [[x, 0.6, 0.15], [x + (r() - 0.5) * 0.3, 1.1, 1.0 + r() * 0.3]], [0.09, 0.004], 5, T.TUSK);
  }
}

/**
 * Posts painted with an X and bands, sheets of hide hung between them,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 * @param {number} seed
 */
function hideWall(b, len, seed) {
  const r = rng(seed);
  const n = Math.max(1, Math.round(len / 3.2));
  const hides = [T.HIDE, T.HIDE_DARK, T.HIDE];
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + (k / n) * len;
    lathe(b, at(x, -0.2, 0, Math.PI / 2 + (r() - 0.5) * 0.3), [[0.3, 0], [0.27, 0.3], [0.27, 2.55], [0.29, 2.7], [0.16, 2.95], [0.04, 3.1]], 8, T.POST, WHITE, null);
    if (k === n) {
      continue;
    }
    // a sheet sagging between this post and the next, its foot in the dirt
    const x1 = -len / 2 + ((k + 1) / n) * len;
    const cols = 6;
    const pt = (i, j) => {
      const u = i / cols;
      const xx = x + 0.25 + (x1 - x - 0.5) * u;
      const top = 2.2 - Math.sin(u * Math.PI) * 0.3;
      const y = top - j * (top + 0.05) / 2;
      return [xx, y, 0.06 + Math.sin(u * Math.PI) * 0.08 * j + Math.sin(u * 7 + j) * 0.03];
    };
    const tile = hides[k % 3];
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < 2; j++) {
        const w = (x1 - x) / REP[tile];
        face(b, [pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j)], [[(i / cols) * w, (j + 1) / 2], [((i + 1) / cols) * w, (j + 1) / 2], [((i + 1) / cols) * w, j / 2], [(i / cols) * w, j / 2]], tile);
      }
    }
    rope(b, [x + 0.2, 2.3, 0.05], [x1 - 0.2, 2.3, 0.05], 0.35, 0.03);
  }
}

/**
 * A pair of great ivory tusks planted in the ground, curving towards each
 * other over the local x axis.
 * @param {!Object} b
 * @param {number} gap Distance between their feet.
 */
function tusks(b, gap) {
  const inward = gap * 0.34;
  const h = 3.2 + gap * 0.32;
  const r0 = 0.28 + gap * 0.02;
  for (const s of [-1, 1]) {
    const path = [];
    const radii = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      path.push([s * (gap / 2 + 0.45 * Math.sin(t * Math.PI * 0.8) - inward * t * t), -0.5 + h * t - 0.15 * h * t * t, 0.5 * t * t]);
      radii.push(r0 * (1 - t) ** 0.7 + 0.01);
    }
    sweep(b, path, radii, 8, T.TUSK);
    lashing(b, path[2], radii[2], 0.3);
  }
}

/**
 * Two poles with a rope between them and banners hanging off the rope,
 * along the local x axis.
 * @param {!Object} b
 * @param {number} len
 */
function bannerLine(b, len) {
  for (const s of [-1, 1]) {
    stake(b, [s * len / 2, -0.3, 0], [s * len / 2, 5.4, 0], 0.13);
    lashing(b, [s * len / 2, 4.6, 0], 0.13);
  }
  rope(b, [-len / 2, 4.6, 0], [len / 2, 4.6, 0], 0.9, 0.035);
  const n = Math.max(1, Math.round(len / 4));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    const x = -len / 2 + t * len;
    const y = 4.6 - 0.9 * 4 * t * (1 - t);
    cloth(b, [x, y + 0.02, 0.04], 1.1, 1.7, k);
  }
}

// ---------------------------------------------------------------- smoke

let smokeMaterial = null;

/**
 * Puffs of smoke rising from a fire: one quad per puff, turned to the
 * camera and lifted, grown and faded in the shader.
 * @param {!Array<!Array<number>>} feet x, y, z of each fire.
 * @return {!THREE.Mesh}
 */
function smokeMesh(feet) {
  if (!smokeMaterial) {
    const tex = new THREE.CanvasTexture(smokeSprite());
    tex.colorSpace = THREE.SRGBColorSpace;
    smokeMaterial = new THREE.ShaderMaterial({
      uniforms: {map: {value: tex}, time: {value: 0}, shade: {value: HOUR.shade}},
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 foot;
        uniform float time;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          float t = fract(time * 0.12 + foot.w);
          vec3 c = foot.xyz + vec3(sin(t * 5.0 + foot.w * 9.0) * 0.6 + t * 1.5, t * 9.0, cos(t * 4.0) * 0.5);
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += (uv - 0.5) * (0.8 + t * 3.5);
          vUv = uv;
          vFade = smoothstep(0.0, 0.1, t) * (1.0 - t);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D map;
        uniform vec3 shade;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          vec4 c = texture2D(map, vUv);
          gl_FragColor = vec4(c.rgb * 1.05 * shade, c.a * vFade * 0.8);
        }`,
    });
  }
  const pos = [];
  const uv = [];
  const foot = [];
  for (const [x, y, z] of feet) {
    for (let k = 0; k < 7; k++) {
      const phase = k / 7 + hash(Math.round(x), Math.round(z)) * 0.1;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        pos.push(x, y, z);
        uv.push(u, v);
        foot.push(x, y, z, phase);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('foot', new THREE.Float32BufferAttribute(foot, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(W / 2, 0, H / 2), Math.hypot(W, H));
  const mesh = new THREE.Mesh(geo, smokeMaterial);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => {
    smokeMaterial.uniforms.time.value = performance.now() / 1000;
  };
  return mesh;
}

// Where campfires burn, for the smoke.
const SMOKE = [];

/**
 * A sunshade of red hide on a pole: a round canopy on ribs whose ends
 * stick out as spikes.
 * @param {!Object} b
 * @param {number} seed
 */
function pavilion(b, seed) {
  const r = rng(seed);
  const R = 2.4 + r() * 0.5;
  const h = 2.9;
  log(b, [0, -0.3, 0], [0, h + 0.7, 0], 0.11, 0.09, T.PALE);
  lathe(b, at(0, h, 0), [[R, -0.35], [R * 0.85, -0.1], [R * 0.5, 0.35], [0.15, 0.6], [0.05, 0.7]], 10, T.RED_HIDE);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const c = Math.cos(a);
    const s2 = Math.sin(a);
    // a rib along the canopy, out past its edge into a spike
    sweep(b, [[c * 0.15, h + 0.62, s2 * 0.15], [c * R * 0.5, h + 0.4, s2 * R * 0.5], [c * R * 0.86, h - 0.1, s2 * R * 0.86], [c * (R + 0.45), h - 0.32, s2 * (R + 0.45)]], [0.05, 0.05, 0.045, 0.004], 4, k % 2 ? T.TUSK : T.PALE);
  }
  sweep(b, [[0, h + 0.65, 0], [0, h + 1.4, 0]], [0.08, 0.003], 5, T.TUSK);
  // ropes down to pegs
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.3;
    const p = [Math.cos(a) * (R + 0.9), 0.05, Math.sin(a) * (R + 0.9)];
    rope(b, [Math.cos(a) * R * 0.95, h - 0.3, Math.sin(a) * R * 0.95], p, 0.05, 0.02);
    stake(b, [p[0], -0.2, p[2]], [p[0], 0.3, p[2]], 0.05);
  }
}

/**
 * A gravestone: a rounded slab, a cross or a small obelisk, a bit
 * sunken and askew.
 * @param {!Object} b
 * @param {number} v
 */
function grave(b, v) {
  const stone = tint('#f0f0ff', 1.35);
  if (v === 0) {
    box(b, at(0, -0.2, 0), 0.7, 1.1, 0.18, T.STONE, stone);
    lathe(b, at(0, 0.9, 0, 0, [1, 1, 0.26], Math.PI / 2), [[0.35, -0.35], [0.35, 0.35]], 8, T.STONE, stone, null);
  } else if (v === 1) {
    box(b, at(0, -0.2, 0), 0.16, 1.5, 0.14, T.STONE, stone);
    box(b, at(0, 0.85, 0), 0.7, 0.16, 0.14, T.STONE, stone);
  } else {
    box(b, at(0, -0.1, 0), 0.6, 0.3, 0.6, T.STONE, stone);
    lathe(b, at(0, 0.2, 0), [[0.24, 0], [0.2, 1.0], [0.01, 1.3]], 4, T.STONE, stone);
  }
  // the mound of the grave in front
  blob(b, at(0, -0.15, 0.9, 0, [0.45, 0.25, 0.85]), 0, 0.03, v, T.MOSS);
}

/**
 * Rows of gravestones and purple lamps on the cemetery.
 * @param {function(): number} r
 */
function cemetery(r) {
  for (const a of MAP.areas.filter(ar => ar.k === 'cem')) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < a.p.length; i += 2) {
      x0 = Math.min(x0, a.p[i]);
      x1 = Math.max(x1, a.p[i]);
      y0 = Math.min(y0, a.p[i + 1]);
      y1 = Math.max(y1, a.p[i + 1]);
    }
    for (let y = y0 + 2; y < y1; y += 3.2) {
      for (let x = x0 + 2; x < x1; x += 2.2) {
        const px = x + (r() - 0.5) * 0.6;
        const py = y + (r() - 0.5) * 0.4;
        if (!pip(px, py, a.p) || r() < 0.55 || !free(px, py, 0.7, 0.4)) {
          continue;
        }
        place('grave', Math.floor(r() * 3), px, py, (r() - 0.5) * 0.3, 0.9 + r() * 0.3, null, 0.25);
        claim(px, py, 0.7);
        fileTrunk(px, py, 0.3);
      }
    }
    for (let k = 0; k < 40; k++) {
      const p = inArea(a, r);
      if (p && free(p[0], p[1], 0.5, 0.3)) {
        place('lanternPost', 2, p[0], p[1], r() * TAU);
        claim(p[0], p[1], 0.5);
        fileTrunk(p[0], p[1], 0.18);
      }
    }
  }
}
