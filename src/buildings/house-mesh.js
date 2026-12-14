/**
 * @fileoverview Builds textured meshes for the houses: growing lists of
 * corners with texture coordinates, a tint and a painted shade, and shapes
 * made of them (faces, beams, logs, boxes, spikes, tusks), plus the material
 * that lets the vertex colour tint only the masked parts of the paint.
 */

import * as THREE from 'three';

export const TAU = Math.PI * 2;
// Sides of rods that look this way are left out.
export const UP = [0, 1, 0];
export const DOWN = [0, -1, 0];

/**
 * A unit vector in the plane.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
export function norm2(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
export const WHITE = [1, 1, 1];

/** The tiles of both atlases by name, set by useTiles(). */
let TILE = {};
/** @return {!Object} The atlas tiles in use, for tools. */
export const tiles = () => TILE;

/**
 * Sets the atlas tiles that shapes refer to by name.
 * @param {!Object<string, !Array<number>>} tiles
 */
export function useTiles(tiles) {
  TILE = tiles;
}

/**
 * A linear colour from a hex string, as three numbers.
 * @param {string} hex
 * @param {number=} f
 * @return {!Array<number>}
 */
export function lin(hex, f = 1) {
  const c = new THREE.Color(hex);
  return [c.r * f, c.g * f, c.b * f];
}

/**
 * An empty list of corners.
 * @return {!Object}
 */
export function list() {
  // Each chunk starts several lists, many of which stay small or empty.
  const n = 512;
  return {p: new Float32Array(n * 3), u: new Float32Array(n * 2), c: new Float32Array(n * 4), n: 0};
}

/**
 * Adds one corner.
 * @param {!Object} m
 * @param {!Array<number>} p Scene position.
 * @param {!Array<number>} uv
 * @param {!Array<number>} c Tint.
 * @param {number} a Painted shade.
 */
function vert(m, p, uv, c, a) {
  if (m.n * 3 + 3 > m.p.length) {
    for (const k of ['p', 'u', 'c']) {
      const bigger = new Float32Array(m[k].length * 2);
      bigger.set(m[k]);
      m[k] = bigger;
    }
  }
  m.p[m.n * 3] = p[0];
  m.p[m.n * 3 + 1] = p[1];
  m.p[m.n * 3 + 2] = p[2];
  m.u[m.n * 2] = uv[0];
  m.u[m.n * 2 + 1] = uv[1];
  m.c[m.n * 4] = c[0];
  m.c[m.n * 4 + 1] = c[1];
  m.c[m.n * 4 + 2] = c[2];
  m.c[m.n * 4 + 3] = a;
  m.n++;
}

/**
 * Where a point of a tile lies in the atlas.
 * @param {string} tile
 * @param {number} s Across, 0 left to 1 right.
 * @param {number} t Up, 0 bottom to 1 top.
 * @return {!Array<number>}
 */
export function uvIn(tile, s, t) {
  const r = TILE[tile];
  return [r[0] + s * (r[2] - r[0]), r[3] - t * (r[3] - r[1])];
}

/**
 * Adds a convex polygon as a fan of triangles.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} pts Scene positions.
 * @param {!Array<!Array<number>>} uvs
 * @param {!Array<number>} c Tint.
 * @param {number|!Array<number>} a Shade, one or one per corner.
 */
export function poly(m, pts, uvs, c, a) {
  for (let i = 1; i + 1 < pts.length; i++) {
    for (const k of [0, i, i + 1]) {
      vert(m, pts[k], uvs[k], c, typeof a === 'number' ? a : a[k]);
    }
  }
}

/**
 * Adds a four-cornered face mapped onto a whole tile (or part of it).
 * Corners go round from bottom left: a, b bottom, c, d top.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} c
 * @param {!Array<number>} d
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number|!Array<number>=} shade
 * @param {!Array<number>=} st Part of the tile: s0, t0, s1, t1.
 */
export function quadT(m, a, b, c, d, tile, tint = WHITE, shade = 1, st = [0, 0, 1, 1]) {
  poly(
    m,
    [a, b, c, d],
    [uvIn(tile, st[0], st[1]), uvIn(tile, st[2], st[1]), uvIn(tile, st[2], st[3]), uvIn(tile, st[0], st[3])],
    tint,
    shade,
  );
}

/**
 * Painted light by which way a face looks: tops bright, undersides dark.
 * @param {number} ny Up part of the face normal.
 * @return {number}
 */
const lightOf = ny => 0.78 + 0.22 * ny;

/**
 * Whether a face looking along n turns towards skip, so it is never seen.
 * @param {!Array<number>} n
 * @param {?Array} skip One direction or a list of them.
 * @return {boolean}
 */
function hidden(n, skip) {
  if (!skip) {
    return false;
  }
  if (Array.isArray(skip[0])) {
    return skip.some(k => hidden(n, k));
  }
  const l = Math.hypot(...n) * Math.hypot(...skip) || 1;
  return (n[0] * skip[0] + n[1] * skip[1] + n[2] * skip[2]) / l > 0.5;
}

/**
 * Adds a rod from a to b: n sides, tapering from width t0 to t1, mapped
 * onto a tile along its length. A rod that tapers to nothing is a pyramid.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t0
 * @param {number} t1
 * @param {number} n
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number=} shade
 * @param {number=} twist Turns the ring, in radians.
 * @param {?Array<number>=} skip Leaves out the sides that look this way,
 *     against a wall or a roof.
 */
export function rod(m, a, b, t0, t1, n, tile, tint = WHITE, shade = 1, twist = 0, skip = null) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  if (len < 1e-4) {
    return;
  }
  dir.divideScalar(len);
  const helper = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3().crossVectors(dir, helper).normalize();
  const u = new THREE.Vector3().crossVectors(s, dir).normalize();
  const ring = [];
  for (let k = 0; k <= n; k++) {
    const ang = ((k + 0.5) / n) * TAU + twist;
    const x = Math.cos(ang) / Math.cos(Math.PI / n) / 2;
    const y = Math.sin(ang) / Math.cos(Math.PI / n) / 2;
    ring.push([s.x * x + u.x * y, s.y * x + u.y * y, s.z * x + u.z * y]);
  }
  const vLen = Math.min(1, len / 3);
  const point = t1 < 0.01;
  for (let k = 0; k < n; k++) {
    const o = ring[k];
    const p = ring[k + 1];
    const mid = [(o[0] + p[0]) / 2, (o[1] + p[1]) / 2, (o[2] + p[2]) / 2];
    if (hidden(mid, skip)) {
      continue;
    }
    const ny = mid[1] / (Math.hypot(...mid) || 1);
    const s0 = (k % 2) * 0.5;
    const a0 = [a[0] + o[0] * t0, a[1] + o[1] * t0, a[2] + o[2] * t0];
    const a1 = [a[0] + p[0] * t0, a[1] + p[1] * t0, a[2] + p[2] * t0];
    if (point) {
      poly(m, [a0, a1, b], [uvIn(tile, s0, 0), uvIn(tile, s0 + 0.5, 0), uvIn(tile, s0 + 0.25, vLen)], tint, lightOf(ny) * shade);
      continue;
    }
    quadT(
      m,
      a0,
      a1,
      [b[0] + p[0] * t1, b[1] + p[1] * t1, b[2] + p[2] * t1],
      [b[0] + o[0] * t1, b[1] + o[1] * t1, b[2] + o[2] * t1],
      tile,
      tint,
      lightOf(ny) * shade,
      [s0, 0, s0 + 0.5, vLen],
    );
  }
}

/**
 * Adds a square timber beam.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t
 * @param {string=} tile
 * @param {number=} shade
 * @param {?Array<number>=} skip Leaves out the side that looks this way.
 */
export function beam(m, a, b, t, tile = 'wood', shade = 1, skip = null) {
  rod(m, a, b, t, t, 4, tile, WHITE, shade, 0, skip);
}

/**
 * Adds a rough round log or pole.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t
 * @param {string=} tile
 * @param {number=} shade
 * @param {?Array<number>=} skip Leaves out the sides that look this way.
 */
export function pole(m, a, b, t, tile = 'log', shade = 1, skip = null) {
  rod(m, a, b, t, t * 0.85, 6, tile, WHITE, shade, 0, skip);
}

/**
 * Adds a pointed spike from a base point along a direction.
 * @param {!Object} m
 * @param {!Array<number>} at
 * @param {!Array<number>} dir Unit direction.
 * @param {number} h
 * @param {number} w
 * @param {string=} tile
 * @param {!Array<number>=} tint
 */
export function spike(m, at, dir, h, w, tile = 'iron', tint = WHITE) {
  const tip = [at[0] + dir[0] * h, at[1] + dir[1] * h, at[2] + dir[2] * h];
  rod(m, at, tip, w, 0.001, 4, tile, tint, 1.1);
}

/**
 * Adds a curved tusk or horn: a tapering rod bent along a quadratic curve.
 * @param {!Object} m
 * @param {!Array<number>} a Root.
 * @param {!Array<number>} c Control point.
 * @param {!Array<number>} b Tip.
 * @param {number} t Thickness at the root.
 * @param {string=} tile
 * @param {number=} steps
 */
export function curve(m, a, c, b, t, tile = 'bone', steps = 6) {
  // three sides and half the steps are enough for a chunky horn
  const n = Math.max(2, Math.ceil(steps / 2) + 1);
  let prev = a;
  for (let k = 1; k <= n; k++) {
    const f = k / n;
    const g = 1 - f;
    const next = [0, 1, 2].map(i => g * g * a[i] + 2 * g * f * c[i] + f * f * b[i]);
    rod(m, prev, next, t * (1 - (k - 1) / n) + 0.01, k === n ? 0 : t * (1 - f) + 0.01, 3, tile, WHITE, 1.05, 0.78);
    prev = next;
  }
}

/**
 * Adds a box from its centre and three half axes, each face mapped onto a
 * tile. It has no bottom.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {!Array<number>} ex
 * @param {!Array<number>} ey Up.
 * @param {!Array<number>} ez
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {string=} top Tile for the top face.
 * @param {?Array<number>=} skip Leaves out the side that looks this way.
 */
export function box(m, c, ex, ey, ez, tile, tint = WHITE, top = tile, skip = null) {
  const at = (i, j, k) => [0, 1, 2].map(a => c[a] + i * ex[a] + j * ey[a] + k * ez[a]);
  const lx = Math.hypot(...ex);
  const lz = Math.hypot(...ez);
  const ly = Math.hypot(...ey);
  const sx = Math.min(1, lx / 1.5);
  const sz = Math.min(1, lz / 1.5);
  const sy = Math.min(1, ly / 1.5);
  const neg = v => v.map(x => -x);
  quadT(m, at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), top, tint, 1, [0, 0, sx, sz]);
  if (!hidden(neg(ez), skip)) {
    quadT(m, at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), tile, tint, 0.82, [0, 0, sx, sy]);
  }
  if (!hidden(ez, skip)) {
    quadT(m, at(1, -1, 1), at(-1, -1, 1), at(-1, 1, 1), at(1, 1, 1), tile, tint, 0.82, [0, 0, sx, sy]);
  }
  if (!hidden(neg(ex), skip)) {
    quadT(m, at(-1, -1, 1), at(-1, -1, -1), at(-1, 1, -1), at(-1, 1, 1), tile, tint, 0.74, [0, 0, sz, sy]);
  }
  if (!hidden(ex, skip)) {
    quadT(m, at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1), tile, tint, 0.74, [0, 0, sz, sy]);
  }
}

/**
 * Adds a cylinder or cone standing up, its side mapped round a tile.
 * @param {!Object} m
 * @param {!Array<number>} at Middle of the foot.
 * @param {number} r0 Radius at the foot.
 * @param {number} r1 Radius at the top.
 * @param {number} h
 * @param {number} n Sides.
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {?string=} top Tile for a lid, or null for none.
 * @param {number=} reps How often the tile goes round.
 */
export function drum(m, at, r0, r1, h, n, tile, tint = WHITE, top = null, reps = 1) {
  const [x, y, z] = at;
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    const shade = 0.8 + 0.2 * Math.cos((a0 + a1) / 2 - 2.4);
    const s0 = ((k / n) * reps) % 1;
    const s1 = s0 + reps / n;
    quadT(
      m,
      [x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0],
      [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0],
      [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1],
      [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1],
      tile,
      tint,
      shade,
      [s0, 0, Math.min(1, s1), 1],
    );
    if (top && r1 > 0.01) {
      poly(
        m,
        [
          [x, y + h, z],
          [x + Math.cos(a1) * r1, y + h, z + Math.sin(a1) * r1],
          [x + Math.cos(a0) * r1, y + h, z + Math.sin(a0) * r1],
        ],
        [
          uvIn(top, 0.5, 0.5),
          uvIn(top, 0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2),
          uvIn(top, 0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2),
        ],
        tint,
        1,
      );
    }
  }
}

/**
 * Cuts a polygon into square cells and triangulates each piece.
 * @param {!Array<!Array<number>>} q
 * @param {number} size
 * @param {function(!Array<!Array<!Array<number>>>, number, number)} each Gets
 *     the triangles of a cell and the cell's corner.
 */
export function patches(q, size, each) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of q) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  for (let cx = Math.floor(x0 / size) * size; cx < x1; cx += size) {
    for (let cy = Math.floor(y0 / size) * size; cy < y1; cy += size) {
      let piece = q;
      for (const [px, py, dx, dy] of [
        [cx, 0, 1, 0],
        [cx + size, 0, -1, 0],
        [0, cy, 0, 1],
        [0, cy + size, 0, -1],
      ]) {
        piece = clipHalf(piece, ([x, y]) => (x - px) * dx + (y - py) * dy);
        if (piece.length < 3) {
          break;
        }
      }
      if (piece.length < 3) {
        continue;
      }
      const contour = piece.map(([x, y]) => new THREE.Vector2(x, y));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []).map(t => t.map(i => piece[i]));
      each(tris, cx, cy);
    }
  }
}

/**
 * Keeps the part of a polygon where f(point) >= 0 (Sutherland-Hodgman).
 * @param {!Array<!Array<number>>} pts
 * @param {function(!Array<number>): number} f
 * @return {!Array<!Array<number>>}
 */
export function clipHalf(pts, f) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) {
      out.push(a);
    }
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push(a.map((v, k) => v + (b[k] - v) * t));
    }
  }
  return out;
}

/**
 * Adds a boar skull with tusks, looking out of a wall.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {!Object} D Wall frame.
 * @param {number} size
 */
export function skull(m, p, D, size) {
  const n = [D.nrm[0], 0, D.nrm[1]];
  const d = [D.dir[0], 0, D.dir[1]];
  const f = (s, out, up) => [p[0] + d[0] * s + n[0] * out, p[1] + up, p[2] + d[2] * s + n[2] * out];
  const back = n.map(v => -v);
  box(
    m,
    f(0, size * 0.35, 0),
    d.map(v => v * size * 0.4),
    [0, size * 0.35, 0],
    n.map(v => v * size * 0.35),
    'bone',
    WHITE,
    'bone',
    back,
  );
  box(
    m,
    f(0, size * 0.85, -size * 0.1),
    d.map(v => v * size * 0.24),
    [0, size * 0.2, 0],
    n.map(v => v * size * 0.3),
    'bone',
    WHITE,
    'bone',
    back,
  );
  for (const s of [-1, 1]) {
    // a dark eye socket painted on the face
    const e = (ds, du) => f(s * size * 0.2 + ds * size * 0.09, size * 0.72, size * 0.12 + du * size * 0.08);
    quadT(m, e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), 'dark');
    curve(
      m,
      f(s * size * 0.2, size * 0.95, -size * 0.2),
      f(s * size * 0.75, size * 1.2, -size * 0.1),
      f(s * size * 0.5, size * 1.0, size * 0.6),
      size * 0.16,
      'bone',
      4,
    );
  }
}

/**
 * Adds a flame: crossed glowing blades.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {number} s Size.
 */
export function flame(m, p, s) {
  const uv = uvIn('white', 0.5, 0.5);
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
    const dx = Math.cos(a) * s;
    const dz = Math.sin(a) * s;
    poly(
      m,
      [
        [p[0] - dx, p[1], p[2] - dz],
        [p[0] + dx, p[1], p[2] + dz],
        [p[0], p[1] + s * 3, p[2]],
      ],
      [uv, uv, uv],
      lin('#ffb040'),
      FLICKER,
    );
    poly(
      m,
      [
        [p[0] - dx * 0.5, p[1], p[2] - dz * 0.5],
        [p[0] + dx * 0.5, p[1], p[2] + dz * 0.5],
        [p[0], p[1] + s * 1.8, p[2]],
      ],
      [uv, uv, uv],
      lin('#fff2b0'),
      FLICKER,
    );
  }
}

/**
 * Adds a barrel with iron hoops.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {function(): number} r
 */
export function barrel(m, p, r) {
  const h = 0.95;
  drum(m, p, 0.32, 0.38, h / 2, 8, 'barrel');
  drum(m, [p[0], p[1] + h / 2, p[2]], 0.38, 0.32, h / 2, 8, 'barrel', WHITE, 'barrelTop');
}

/** Shade that makes a face glow by itself, like a lit window. */
export const GLOW = 2;
/** Shade that makes a face glow and flicker, like a flame. */
export const FLICKER = 3;
/** How bright the flames burn this frame. */
export const flicker = {value: 1};

/**
 * The material for the atlas: the vertex colour tints where the alpha mask
 * says so, and its alpha darkens like painted shadow. An alpha of GLOW or
 * more makes the face shine by itself, FLICKER also by the flicker.
 * @param {!THREE.Texture} map
 * @return {!THREE.MeshLambertMaterial}
 */
export function tintedMaterial(map) {
  const mat = new THREE.MeshLambertMaterial({map, vertexColors: true, side: THREE.DoubleSide});
  mat.onBeforeCompile = shader => {
    shader.uniforms.flicker = flicker;
    shader.fragmentShader =
      'uniform float flicker;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `float tintMask = clamp(sampledDiffuseColor.a * 2.0 - 1.0, 0.0, 1.0);
        vec3 painted = sampledDiffuseColor.rgb * diffuse * mix(vec3(1.0), vColor.rgb, tintMask);
        float glow = step(${GLOW - 0.5}, vColor.a);
        vec3 shine = painted * glow * mix(1.0, flicker, step(${FLICKER - 0.5}, vColor.a));
        diffuseColor.rgb = painted * vColor.a * (1.0 - glow);
        diffuseColor.a = 1.0;`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += shine;');
  };
  return mat;
}

/**
 * Turns lists into one mesh.
 * @param {!Array<!Object>} lists
 * @param {!THREE.Material} mat
 * @param {boolean=} shadows
 * @return {?THREE.Mesh}
 */
export function meshOf(lists, mat, shadows = true) {
  const n = lists.reduce((sum, m) => sum + m.n, 0);
  if (!n) {
    return null;
  }
  const p = new Float32Array(n * 3);
  const u = new Float32Array(n * 2);
  const c = new Float32Array(n * 4);
  let at = 0;
  for (const m of lists) {
    p.set(m.p.subarray(0, m.n * 3), at * 3);
    u.set(m.u.subarray(0, m.n * 2), at * 2);
    c.set(m.c.subarray(0, m.n * 4), at * 4);
    at += m.n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}
