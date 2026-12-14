// Vehicle shapes share the texture atlas and the detail level of their model.
import * as THREE from 'three';
import {PICTURES, REP} from './vehicle-textures.js';
import {rng} from '../world-math.js';
import {WHITE, bag, corner, face as quad, put} from '../rendering/atlas-geometry.js';
import {createAtlasShapes, projectFaces} from '../rendering/atlas-shapes.js';

export {WHITE, bag, put};
export {at, tint} from '../rendering/atlas-geometry.js';

export const TAU = Math.PI * 2;

// While true the kit builds the far version: fewer sides, no small bits.
let LOW = false;
const shapes = createAtlasShapes(REP, PICTURES);

export const isLow = () => LOW;

// Nested parts use the same detail level until the model is complete.
export function withDetail(low, build) {
  const previous = LOW;
  LOW = low;
  try {
    return build();
  } finally {
    LOW = previous;
  }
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
export function box(b, m, w, h, d, tile, c = WHITE, glow = 0) {
  if (LOW && [w, h, d].sort((p, q) => p - q)[1] < 0.09) {
    return;
  }
  shapes.box(b, m, w, h, d, tile, c, glow, {omitBottom: true});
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
export function prism(b, m, outline, d, tile, c = WHITE, rimTile = tile, rimC = c) {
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
export function plank(b, a, e, w, h, tile, c = WHITE) {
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
export function tube(b, path, radii, sides, tile, c = WHITE, cap = null, glow = 0) {
  if (LOW && Math.max(...radii) < 0.045) {
    return;
  }
  if (LOW) {
    sides = Math.max(4, Math.round(sides * 0.6));
  }
  shapes.tube(b, path, radii, sides, tile, c, cap, glow, {repeatAlongPath: true, mirrorStartCap: true});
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
export function bar(b, a, e, r, tile, c = WHITE, sides = 6, cap = null) {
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
export function lathe(b, m, profile, sides, tile, c = WHITE, cap = null, glow = 0, capBottom = null) {
  if (LOW) {
    sides = Math.max(5, Math.round(sides * 0.6));
  }
  shapes.lathe(b, m, profile, sides, tile, c, cap, glow, capBottom);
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
export function blob(b, m, detail, lump, seed, tile, c = WHITE) {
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
  projectFaces(b, geo, m, REP[tile], tile, c, 0);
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
export function face(b, p, tile, c = WHITE, glow = 0) {
  const uv = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  quad(b, p, uv, tile, c, glow);
}
