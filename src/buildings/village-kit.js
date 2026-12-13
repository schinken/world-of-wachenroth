/**
 * @fileoverview Shapes the village landmarks are built of: walls cut into
 * bays of painted tiles, gable, hip and flat roofs cut into patches, ground
 * that follows the land, signs, heaps and stacks. All of them add corners
 * to lists of house-mesh.js, mapped onto the tiles of village-paint.js.
 *
 * Map points are [x, y] in metres (x east, y south); scene points are
 * [x, height, y].
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {WHITE, box, lin, patches, poly, quadT, rod, uvIn} from './house-mesh.js';
import {groundAt, pip} from '../world.js';

export const TAU = Math.PI * 2;
export const UP = [0, 1, 0];
export const DOWN = [0, -1, 0];

/**
 * The outline of a building as points, without doubled corners, turned so
 * the outside lies to the right of each edge: normal (dy, -dx).
 * @param {!Array<number>} p Flat x, y pairs.
 * @return {!Array<!Array<number>>}
 */
export function outline(p) {
  let q = [];
  for (let i = 0; i < p.length; i += 2) {
    const last = q.at(-1);
    if (!last || Math.hypot(p[i] - last[0], p[i + 1] - last[1]) > 0.3) {
      q.push([p[i], p[i + 1]]);
    }
  }
  if (q.length > 3 && Math.hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < 0.3) {
    q.pop();
  }
  let area = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * The lowest and highest ground under an outline.
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>}
 */
export function groundRange(q) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
    for (let k = 0; k < n; k++) {
      const z = groundAt(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n);
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
    }
  }
  return [lo, hi];
}

/**
 * A frame along a direction: u along it, v across, round a centre.
 * @param {number} cx
 * @param {number} cy
 * @param {number} deg Direction of u, in degrees from east towards south.
 * @return {!Object}
 */
export function frame(cx, cy, deg) {
  const a = (deg * Math.PI) / 180;
  return {cx, cy, ux: Math.cos(a), uy: Math.sin(a)};
}

/**
 * A frame point on the map.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
export function mapAt(F, u, v) {
  return [F.cx + u * F.ux - v * F.uy, F.cy + u * F.uy + v * F.ux];
}

/**
 * A frame point in the scene.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @return {!Array<number>}
 */
export function at(F, u, v, z) {
  const [x, y] = mapAt(F, u, v);
  return [x, z, y];
}

/**
 * A map point in a frame.
 * @param {!Object} F
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>} u, v
 */
export function local(F, x, y) {
  const dx = x - F.cx;
  const dy = y - F.cy;
  return [dx * F.ux + dy * F.uy, dy * F.ux - dx * F.uy];
}

/**
 * How far u and v of an outline reach in a frame.
 * @param {!Object} F
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>} u0, v0, u1, v1
 */
export function extent(F, q) {
  const e = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of q) {
    const [u, v] = local(F, x, y);
    e[0] = Math.min(e[0], u);
    e[1] = Math.min(e[1], v);
    e[2] = Math.max(e[2], u);
    e[3] = Math.max(e[3], v);
  }
  return e;
}

/**
 * The direction of the longest edge of an outline, in degrees.
 * @param {!Array<!Array<number>>} q
 * @return {number}
 */
export function longest(q) {
  let best = 0;
  let deg = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const d = Math.hypot(bx - ax, by - ay);
    if (d > best) {
      best = d;
      deg = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    }
  }
  return deg;
}

/**
 * A colour, a little darker or lighter by chance.
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} spread
 * @return {!Array<number>}
 */
export const vary = (hex, r, spread = 0.12) => lin(hex, 1 - spread / 2 + r() * spread);

// ------------------------------------------------------------------- walls

/**
 * Adds a wall from A to B, cut into columns about bayW wide and rows bayH
 * high, from z0 up to a top that runs straight from zA to zB. Each bay is
 * mapped onto the tile that pick() chooses for it, or left out for null.
 * The lowest row reaches down into the ground.
 * @param {!Object} m
 * @param {!Array<number>} A Map point.
 * @param {!Array<number>} B Map point.
 * @param {number} z0
 * @param {number} zA
 * @param {number} zB
 * @param {number} bayW
 * @param {number} bayH
 * @param {function(number, number, number, number): ?string} pick Gets
 *     column, row, columns, rows.
 * @param {!Array<number>=} tint
 * @param {number=} out How far the wall stands out to the right of A→B.
 */
export function wall(m, A, B, z0, zA, zB, bayW, bayH, pick, tint = WHITE, out = 0) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (len < 0.05) {
    return;
  }
  const dx = (B[0] - A[0]) / len;
  const dy = (B[1] - A[1]) / len;
  const nx = dy;
  const ny = -dx;
  const cols = Math.max(1, Math.round(len / bayW));
  const rows = Math.max(1, Math.ceil((Math.max(zA, zB) - z0) / bayH - 0.15));
  const P = (s, z) => [A[0] + dx * s + nx * out, z, A[1] + dy * s + ny * out];
  const top = s => zA + ((zB - zA) * s) / len;
  for (let c = 0; c < cols; c++) {
    const s0 = (len * c) / cols;
    const s1 = (len * (c + 1)) / cols;
    const t0 = top(s0);
    const t1 = top(s1);
    for (let k = 0; k < rows; k++) {
      const lo = z0 + k * bayH;
      if (lo >= Math.max(t0, t1) - 0.02) {
        break;
      }
      const choice = pick(c, k, cols, rows);
      if (!choice) {
        continue;
      }
      // a tile, or a tile and the part of its height to map: [tile, t0, t1]
      const [tile, ta, tb] = Array.isArray(choice) ? choice : [choice, 0, 1];
      const T = z => ta + Math.max(0, Math.min(1, (z - lo) / bayH)) * (tb - ta);
      const hi = lo + bayH;
      const h0 = Math.min(hi, t0);
      const h1 = Math.min(hi, t1);
      // the foot reaches into the ground where the land falls away
      const foot = s => {
        const g = groundAt(...mapXY(P(s, 0))) - 0.3;
        return k || lo - g > 3 ? lo : Math.min(lo, g);
      };
      const f0 = foot(s0);
      const f1 = foot(s1);
      // seen from outside, A lies on the right: the tile runs from B to A
      poly(
        m,
        [P(s0, f0), P(s1, f1), P(s1, h1), P(s0, h0)],
        [uvIn(tile, 1, T(f0)), uvIn(tile, 0, T(f1)), uvIn(tile, 0, T(h1)), uvIn(tile, 1, T(h0))],
        tint,
        [0.9, 0.9, 1, 1].map(v => v * shadeOf(nx, ny)),
      );
    }
  }
}

/**
 * Painted light by which way a wall looks: towards the sun in the south-west
 * brighter.
 * @param {number} nx
 * @param {number} ny
 * @return {number}
 */
const shadeOf = (nx, ny) => 0.84 + 0.12 * (-nx * 0.62 + ny * 0.56);

/**
 * A scene point as a map point.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
const mapXY = p => [p[0], p[2]];

/**
 * The walls of an outline up to a height function, every bay from pick().
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number} z0
 * @param {function(number, number): number} topAt Height of the wall top at
 *     a map point.
 * @param {number} bayW
 * @param {number} bayH
 * @param {function(number, number, number, number, number): ?string} pick
 *     Gets the edge too, first.
 * @param {!Array<number>=} tint
 */
export function walls(m, q, z0, topAt, bayW, bayH, pick, tint = WHITE) {
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    wall(m, A, B, z0, topAt(...A), topAt(...B), bayW, bayH, (c, k, nc, nk) => pick(i, c, k, nc, nk), tint);
  }
}

// ------------------------------------------------------------------- roofs

/**
 * Adds one slope of roof between an eave from a0 to a1 and a ridge from b0
 * to b1, cut into patches of about cell metres, each a tile with its tint a
 * little varied.
 * @param {!Object} m
 * @param {!Array<number>} a0
 * @param {!Array<number>} a1
 * @param {!Array<number>} b1
 * @param {!Array<number>} b0
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} cell
 * @param {number=} sag How much the patches bulge up.
 */
export function slope(m, a0, a1, b1, b0, tile, hex, r, cell = 3, sag = 0) {
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
  const up = Math.hypot(...[0, 1, 2].map(i => (a0[i] + a1[i]) / 2 - (b0[i] + b1[i]) / 2));
  const nu = Math.max(1, Math.round(len / cell));
  const nv = Math.max(1, Math.round(up / cell));
  const P = (i, k) => {
    const p = lerp(lerp(a0, a1, i / nu), lerp(b0, b1, i / nu), k / nv);
    if (sag && k > 0 && k < nv) {
      p[1] += Math.sin((Math.PI * k) / nv) * sag;
    }
    return p;
  };
  for (let i = 0; i < nu; i++) {
    for (let k = 0; k < nv; k++) {
      const lo = 0.78 + (0.2 * k) / nv;
      const hi = 0.78 + (0.2 * (k + 1)) / nv;
      quadT(m, P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), tile, vary(hex, r, tile === 'hide' ? 0.3 : 0.14), [lo, lo, hi, hi]);
    }
  }
}

/**
 * A gable or hip roof over a box in a frame: u0..u1 along the ridge, v0..v1
 * across, eaves at e, ridge at e + rise, overhang o. A hip runs back by the
 * same run at the ends. Returns the corners of the eaves and the ridge.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<number>} ext u0, v0, u1, v1
 * @param {number} e
 * @param {number} rise
 * @param {number} o
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {{hip: (boolean|undefined), cell: (number|undefined), sag: (number|undefined)}=} opt
 * @return {{E: !Array<!Array<number>>, R0: !Array<number>, R1: !Array<number>}}
 */
export function gable(m, F, ext, e, rise, o, tile, hex, r, opt = {}) {
  const [u0, v0, u1, v1] = ext;
  const vm = (v0 + v1) / 2;
  const run = (v1 - v0) / 2 + o;
  const drop = (o / run) * rise;
  const z = e - drop;
  const E = [at(F, u0 - o, v0 - o, z), at(F, u1 + o, v0 - o, z), at(F, u1 + o, v1 + o, z), at(F, u0 - o, v1 + o, z)];
  const back = opt.hip ? Math.min(run, (u1 - u0) / 2 + o) : 0;
  const R0 = at(F, u0 - o + back, vm, e + rise);
  const R1 = at(F, u1 + o - back, vm, e + rise);
  const cell = opt.cell || 3;
  slope(m, E[0], E[1], R1, R0, tile, hex, r, cell, opt.sag || 0);
  slope(m, E[2], E[3], R0, R1, tile, hex, r, cell, opt.sag || 0);
  if (opt.hip) {
    slope(m, E[3], E[0], R0, R0, tile, hex, r, cell, 0);
    slope(m, E[1], E[2], R1, R1, tile, hex, r, cell, 0);
  }
  return {E, R0, R1};
}

/**
 * The height of a gable roof's underside over a map point.
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e
 * @param {number} rise
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function gableZ(F, ext, e, rise, x, y) {
  const v = local(F, x, y)[1];
  const vm = (ext[1] + ext[3]) / 2;
  return e + rise * (1 - Math.abs(v - vm) / ((ext[3] - ext[1]) / 2));
}

/**
 * A flat surface over an outline at a height, in patches of a tile.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number|function(number, number): number} z A height, or the height
 *     at a map point.
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} cell
 * @param {number=} shade
 */
export function flat(m, q, z, tile, hex, r, cell = 4, shade = 0.9) {
  const zAt = typeof z === 'number' ? () => z : z;
  patches(q, cell, (tris, x0, y0) => {
    const tint = vary(hex, r, 0.1);
    for (const tri of tris) {
      poly(
        m,
        tri.map(([x, y]) => [x, zAt(x, y), y]),
        tri.map(([x, y]) => uvIn(tile, (x - x0) / cell, (y - y0) / cell)),
        tint,
        shade,
      );
    }
  });
}

/**
 * Ground cover over an outline that follows the land, a little above it.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} cell
 * @param {number=} lift
 */
export function cover(m, q, tile, hex, r, cell = 2.5, lift = 0.04) {
  flat(m, q, (x, y) => groundAt(x, y) + lift, tile, hex, r, cell, 0.95);
}

// ------------------------------------------------------------------ things

/**
 * A box standing on the ground, turned by an angle: centre, half sizes.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z Foot.
 * @param {number} hx Half length along the angle.
 * @param {number} hy Half height.
 * @param {number} hz Half width.
 * @param {number} a Angle in radians, from east towards south.
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {string=} top
 */
export function block(m, x, y, z, hx, hy, hz, a, tile, tint = WHITE, top = tile) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  box(m, [x, z + hy, y], [c * hx, 0, s * hx], [0, hy, 0], [-s * hz, 0, c * hz], tile, tint, top);
}

/**
 * A heap of sand or gravel: a lumpy cone of rings, wider than high.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} stretch Longer along x by this factor.
 * @param {number=} a Turns the stretch.
 */
export function heap(m, x, y, rad, h, hex, r, stretch = 1, a = 0) {
  const n = 16;
  const rings = 5;
  const g = groundAt(x, y) - 0.3;
  const wob = Array.from({length: n}, () => 0.93 + r() * 0.14);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (k, j) => {
    const f = j / rings;
    // a rounded cone: steep sides, a soft top
    const rr = rad * (1 - f) * (j === rings ? 0 : wob[k % n] * (0.97 + 0.06 * Math.sin(k * 2.3 + j)));
    const ang = (k / n) * TAU;
    const lx = Math.cos(ang) * rr * stretch;
    const ly = Math.sin(ang) * rr;
    const px = x + lx * c - ly * s;
    const py = y + lx * s + ly * c;
    // a cone with a rounded top: the slope eases off towards the crest
    // a cone at the angle of repose, its crest a little rounded
    const up = j === rings ? 1 : Math.min(0.97, f * (1 + 0.15 * f));
    return [px, (j ? g : Math.min(g, groundAt(px, py) - 0.2)) + h * up, py];
  };
  const tint = lin(hex);
  for (let j = 0; j < rings; j++) {
    for (let k = 0; k < n; k++) {
      const lo = 0.8 + 0.04 * j;
      const hi = 0.8 + 0.04 * (j + 1);
      const t0 = j / rings;
      const t1 = (j + 1) / rings;
      if (j === rings - 1) {
        poly(
          m,
          [P(k, j), P(k + 1, j), P(k, rings)],
          [uvIn('heap', k / n, t0), uvIn('heap', (k + 1) / n, t0), uvIn('heap', (k + 0.5) / n, 1)],
          tint,
          [lo, lo, hi],
        );
        continue;
      }
      quadT(m, P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1), 'heap', tint, [lo, lo, hi, hi], [k / n, t0, (k + 1) / n, t1]);
    }
  }
}

/**
 * A sign board: a thin box with the sign tile on both faces, standing at a
 * map point facing along a normal.
 * @param {!Object} m
 * @param {!Array<number>} p Scene point, middle of the board.
 * @param {!Array<number>} n Map normal the front looks along.
 * @param {number} w
 * @param {number} h
 * @param {string} tile
 * @param {number=} t Thickness.
 */
export function sign(m, p, n, w, h, tile, t = 0.12) {
  const d = [-n[1], n[0]];
  const c = (s, k, o) => [p[0] + (d[0] * s * w) / 2 + n[0] * o, p[1] + (k * h) / 2, p[2] + (d[1] * s * w) / 2 + n[1] * o];
  // the front reads left to right when looking at it
  quadT(m, c(1, -1, t / 2), c(-1, -1, t / 2), c(-1, 1, t / 2), c(1, 1, t / 2), tile, WHITE, 1.05);
  quadT(m, c(-1, -1, -t / 2), c(1, -1, -t / 2), c(1, 1, -t / 2), c(-1, 1, -t / 2), 'woodDark', WHITE, 0.8);
  quadT(m, c(-1, 1, -t / 2), c(1, 1, -t / 2), c(1, 1, t / 2), c(-1, 1, t / 2), 'woodDark', WHITE, 1);
}

/**
 * A rod from foot to head with a tile and tint, round or square.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number=} n Sides.
 */
export function bar(m, a, b, t, tile, tint = WHITE, n = 4) {
  rod(m, a, b, t, t, n, tile, tint, 1, n === 4 ? Math.PI / 4 : 0);
}

// ------------------------------------------------------------------ ground

/**
 * Paints yards into the ground's splat map: packed earth over the given
 * outlines, softly edged. The ground material keeps its splat map as a
 * uniform; this changes it in place.
 * @param {!THREE.Scene} scene
 * @param {!Array<!Array<!Array<number>>>} areas Outlines.
 * @param {number=} soft Metres the edge fades over.
 */
export function paveSplat(scene, areas, soft = 2) {
  let tex = null;
  scene.traverse(o => {
    const mat = o.material;
    if (!tex && mat && mat.onBeforeCompile && o.isMesh && o.geometry.isInstancedBufferGeometry) {
      // the uniforms are only reachable by compiling: catch them
      const fake = {uniforms: {}, vertexShader: '', fragmentShader: ''};
      try {
        mat.onBeforeCompile(fake);
      } catch (e) {
        // not the ground
      }
      tex = fake.uniforms.tSplatA ? fake.uniforms.tSplatA.value : null;
    }
  });
  if (!tex) {
    return;
  }
  const {data, width, height} = tex.image;
  const sx = width / MAP.w;
  const sy = height / MAP.h;
  for (const q of areas) {
    const flatP = q.flat();
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of q) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    for (let j = Math.max(0, Math.floor((y0 - soft) * sy)); j <= Math.min(height - 1, Math.ceil((y1 + soft) * sy)); j++) {
      for (let i = Math.max(0, Math.floor((x0 - soft) * sx)); i <= Math.min(width - 1, Math.ceil((x1 + soft) * sx)); i++) {
        const x = (i + 0.5) / sx;
        const y = (j + 0.5) / sy;
        const inside = pip(x, y, flatP);
        const d = edgeDist(q, x, y);
        const f = inside ? Math.min(1, 0.5 + d / soft / 2) : Math.max(0, 0.5 - d / soft / 2);
        const k = (j * width + i) * 4;
        const v = Math.round(f * 255);
        if (v > data[k + 3]) {
          const keep = 1 - f;
          data[k] = Math.round(data[k] * keep);
          data[k + 1] = Math.round(data[k + 1] * keep);
          data[k + 2] = Math.round(data[k + 2] * keep);
          data[k + 3] = v;
        }
      }
    }
  }
  tex.needsUpdate = true;
}

/**
 * How far a point lies from the edge of an outline.
 * @param {!Array<!Array<number>>} q
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function edgeDist(q, x, y) {
  let best = Infinity;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

/**
 * Pairs of a flat point list.
 * @param {!Array<number>} p
 * @return {!Array<!Array<number>>}
 */
export const pairs = p => Array.from({length: p.length / 2}, (_, i) => [p[2 * i], p[2 * i + 1]]);

/** For the shapes that need it: a THREE vector helper. */
export const V = THREE.Vector3;
