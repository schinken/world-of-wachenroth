// Geometry primitives and reusable parts for both sets of props.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {lumpy} from '../mesh.js';
import {REP, T} from './prop-textures.js';
import {hash} from '../world-math.js';

export const TAU = Math.PI * 2;
// Tiles that hold one picture rather than a repeating pattern.
const PICTURES = [
  T.RINGS,
  T.CRATE,
  T.TOTEM,
  T.TOTEM_B,
  T.DRUM,
  T.SHIELD,
  T.BANNER,
  T.SKULL,
  T.POST,
  T.HAY_END,
  T.SIGNS,
  T.MARTERL,
  T.MILESTONE,
  T.OUTHOUSE,
  T.PENNANT,
  T.WHEEL,
  T.NAMES_A,
  T.NAMES_B,
  T.KEG,
];
export const WHITE = [1, 1, 1];
// While true the kit builds the far version of a prop: fewer sides, coarser
// paths and balls, no ropes and lashings.
let LOW = false;

// A whole template shares one detail level, including its nested parts.
export function withDetail(low, build) {
  const previous = LOW;
  LOW = low;
  try {
    build();
  } finally {
    LOW = previous;
  }
}

/**
 * Whether the far version is being built.
 * @return {boolean}
 */
export const isLow = () => LOW;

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
 * @param {number=} s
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
export function box(b, m, w, h, d, tile, c = WHITE, glow = 0) {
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
        nn[2] * half[2] + uu[2] * su * half[2] + vv[2] * sv * half[2],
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
export function beam(b, a, e, w, d, tile, c = WHITE, roll = 0) {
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
export function sweep(b, path, radii, sides, tile, c = WHITE, cap = null, glow = 0) {
  if (LOW && Math.max(...radii) < 0.05) {
    return;
  }
  sides = sidesOf(sides, Math.max(...radii));
  radii = thin(radii);
  const pts = thin(path).map(p => new THREE.Vector3(...p));
  const n = pts.length;
  const tan = pts.map((p, i) =>
    pts[Math.min(i + 1, n - 1)]
      .clone()
      .sub(pts[Math.max(i - 1, 0)])
      .normalize(),
  );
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
    const dir = nor[i]
      .clone()
      .multiplyScalar(Math.cos(a))
      .add(bi.multiplyScalar(Math.sin(a)));
    const i0 = Math.max(i - 1, 0);
    const i1 = Math.min(i + 1, n - 1);
    const slope = (radii[i1] - radii[i0]) / (dist[i1] - dist[i0] || 1);
    const normal = dir.clone().sub(tan[i].clone().multiplyScalar(slope)).normalize();
    return [
      pts[i].clone().add(dir.multiplyScalar(radii[i])),
      normal,
      (k / sides) * around,
      pic ? 1 - dist[i] / total : -dist[i] / REP[tile],
    ];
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
        const p = pts[i]
          .clone()
          .add(nor[i].clone().multiplyScalar(Math.cos(a) * radii[i]))
          .add(bi.clone().multiplyScalar(Math.sin(a) * radii[i]));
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
export function log(b, a, e, r0, r1, tile = T.BARK, c = WHITE, sides = 7, cap = T.RINGS) {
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
export function lathe(b, m, profile, sides, tile, c = WHITE, cap = null, glow = 0) {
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
      const pts = [
        [0, 0],
        [Math.cos(a1) * r, Math.sin(a1) * r],
        [Math.cos(a0) * r, Math.sin(a0) * r],
      ];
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
export function rope(b, a, e, sag, r = 0.035) {
  if (LOW) {
    return;
  }
  const path = [];
  const n = sag ? 4 : 1;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    path.push([a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (e[2] - a[2]) * t]);
  }
  sweep(
    b,
    path,
    path.map(() => r),
    4,
    T.ROPE,
  );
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
export function blob(b, m, detail, lump, seed, tile, c = WHITE, glow = 0) {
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
export function face(b, p, uv, tile, c = WHITE, glow = 0) {
  const v = p.map(q => new THREE.Vector3(...q));
  const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
  for (const k of [0, 1, 2, 0, 2, 3]) {
    corner(b, v[k], n, uv[k][0], uv[k][1], c, tile, glow);
  }
}

/**
 * A crate of planks with iron corners.
 * @param {!Object} b
 * @param {number} s Size.
 * @param {!Array<number>=} c
 */
export function crate(b, s, c = WHITE) {
  box(b, new THREE.Matrix4(), s, s, s, T.CRATE, c);
}

/**
 * A sack of burlap tied at the neck.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {number} seed
 */
export function sack(b, m, seed) {
  const s = bag();
  const prof = [
    [0.02, 0],
    [0.3, 0.04],
    [0.36, 0.24],
    [0.3, 0.48],
    [0.1, 0.65],
    [0.15, 0.76],
    [0.02, 0.8],
  ];
  lathe(s, new THREE.Matrix4(), prof, 7, T.BURLAP);
  lathe(
    s,
    new THREE.Matrix4(),
    [
      [0.11, 0.61],
      [0.11, 0.67],
    ],
    6,
    T.ROPE,
  );
  // squash it a little and lean it
  put(b, s, m.clone().multiply(at(0, 0, 0, seed, [1.1, 0.9 + hash(seed, 1) * 0.2, 0.9], 0.08, -0.06)));
}

/**
 * A bale of straw tied with two ropes.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
export function bale(b, m) {
  const s = bag();
  box(s, new THREE.Matrix4(), 1.1, 0.5, 0.6, T.STRAW);
  for (const x of LOW ? [] : [-0.3, 0.3]) {
    box(s, at(x, -0.01, 0), 0.05, 0.52, 0.62, T.ROPE);
  }
  put(b, s, m);
}

/**
 * A small iron lantern with glowing panes, its feet at the origin.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 * @param {string=} light Colour of the light.
 */
export function lantern(b, m, light = '#ffd080') {
  const l = bag();
  box(l, at(0, 0.06, 0), 0.24, 0.32, 0.24, T.BRASS, tint(light), 1.6);
  box(l, new THREE.Matrix4(), 0.3, 0.07, 0.3, T.IRON);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    box(l, at(x * 0.13, 0.05, z * 0.13), 0.04, 0.36, 0.04, T.IRON);
  }
  lathe(
    l,
    at(0, 0.4, 0),
    [
      [0.2, 0],
      [0.04, 0.14],
      [0.03, 0.2],
    ],
    4,
    T.IRON,
  );
  lathe(
    l,
    at(0, 0.6, 0),
    [
      [0.04, 0],
      [0.05, 0.03],
      [0.04, 0.06],
    ],
    5,
    T.IRON,
  );
  put(b, l, m);
}

/**
 * A wooden bucket with an iron band.
 * @param {!Object} b
 * @param {!THREE.Matrix4} m
 */
export function barrelBucket(b, m) {
  const k = bag();
  lathe(
    k,
    new THREE.Matrix4(),
    [
      [0.15, 0],
      [0.19, 0.3],
      [0.18, 0.3],
      [0.18, 0.05],
    ],
    8,
    T.STAVES,
    WHITE,
    T.ASH,
  );
  lathe(
    k,
    new THREE.Matrix4(),
    [
      [0.175, 0.2],
      [0.195, 0.22],
      [0.175, 0.24],
    ],
    8,
    T.IRON,
  );
  sweep(
    k,
    [
      [-0.19, 0.3, 0],
      [0, 0.42, 0],
      [0.19, 0.3, 0],
    ],
    [0.01, 0.01, 0.01],
    3,
    T.IRON,
  );
  put(b, k, m);
}
