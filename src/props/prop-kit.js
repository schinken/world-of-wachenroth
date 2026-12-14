// Geometry primitives and reusable parts for both sets of props.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {lumpy} from '../mesh.js';
import {REP, T} from './prop-textures.js';
import {hash} from '../world-math.js';
import {WHITE, at, bag, put, tint} from '../rendering/atlas-geometry.js';
import {createAtlasShapes, projectFaces} from '../rendering/atlas-shapes.js';

export {WHITE, at, bag, put, tint};
export {face} from '../rendering/atlas-geometry.js';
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

const shapes = createAtlasShapes(REP, PICTURES);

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
  shapes.box(b, m, w, h, d, tile, c, glow, {alignGrain: true});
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
  shapes.tube(b, thin(path), thin(radii), sides, tile, c, cap, glow, {skipBuriedCaps: true});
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
  shapes.lathe(b, m, thin(profile), sides, tile, c, cap, glow);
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
  projectFaces(b, geo, m, PICTURES.includes(tile) ? 1 : REP[tile], tile, c, glow);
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
