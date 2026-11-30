/**
 * @fileoverview The land of Wachenroth in 3D: hills, painted ground, houses,
 * trees, palisades and water, and what blocks the way.
 *
 * Map coordinates are metres, x east and y south. In the scene x stays x,
 * the map's y becomes z, and the scene's y is the height.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';

export const W = MAP.w;
export const H = MAP.h;
export const POI = MAP.pois;
const TAU = Math.PI * 2;
// The hills look this many times as steep as they are.
const STEEP = 2;
// One ground vertex every STEP metres; PAD metres of mountains ring the map.
const STEP = 10;
const PAD = 520;
const X0 = -PAD;
const Y0 = -PAD;
const NX = Math.ceil((W + 2 * PAD) / STEP);
const NY = Math.ceil((H + 2 * PAD) / STEP);

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const tone = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f);

/**
 * A repeatable random number in [0, 1) for a pair of integers.
 * @param {number} i
 * @param {number} j
 * @return {number}
 */
export function hash(i, j) {
  let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth value noise in [0, 1).
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * A seeded random number generator (mulberry32).
 * @param {number} seed
 * @return {function(): number}
 */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The surveyed height of the ground, made steeper. Beyond the map it runs on
 * level.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function surveyed(x, y) {
  const {z, w, cell} = MAP.hills;
  const u = clamp(x / cell, 0, w - 1.001);
  const v = clamp(y / cell, 0, z.length / w - 1.001);
  const i = (v | 0) * w + (u | 0);
  const fu = u % 1;
  const north = z[i] + (z[i + 1] - z[i]) * fu;
  const south = z[i + w] + (z[i + w + 1] - z[i + w]) * fu;
  return ((north + (south - north) * (v % 1)) / 10) * STEEP;
}

// Every ground vertex: the survey, a little roughness, and mountains that
// rise the further they lie outside the map.
const HEIGHTS = new Float32Array((NX + 1) * (NY + 1));
for (let j = 0; j <= NY; j++) {
  for (let i = 0; i <= NX; i++) {
    const x = X0 + i * STEP;
    const y = Y0 + j * STEP;
    const out = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -y, y - H));
    HEIGHTS[j * (NX + 1) + i] =
      surveyed(x, y) +
      out * (0.2 + 0.4 * noise(x / 170, y / 170)) +
      out * 0.18 * noise(x / 40, y / 40) +
      (hash(i, j) - 0.5) * 0.8;
  }
}

/**
 * The height of the ground mesh at a point, on the very triangle drawn there.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function groundAt(x, y) {
  const gx = clamp((x - X0) / STEP, 0, NX - 0.001);
  const gy = clamp((y - Y0) / STEP, 0, NY - 0.001);
  const i = gx | 0;
  const j = gy | 0;
  const fu = gx - i;
  const fv = gy - j;
  const k = j * (NX + 1) + i;
  const h00 = HEIGHTS[k];
  const h10 = HEIGHTS[k + 1];
  const h01 = HEIGHTS[k + NX + 1];
  const h11 = HEIGHTS[k + NX + 2];
  return fu + fv < 1
    ? h00 + (h10 - h00) * fu + (h01 - h00) * fv
    : h11 + (h01 - h11) * (1 - fu) + (h10 - h11) * (1 - fv);
}

// ---------------------------------------------------------------- geometry

/**
 * Whether a point lies inside a polygon given as flat x, y pairs.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p
 * @return {boolean}
 */
export function pip(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (
      p[i + 1] > y !== p[j + 1] > y &&
      x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Circle against polygon.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {!Array<number>} p
 * @return {?Array<number>} [nx, ny, depth] that pushes the circle out, or null.
 */
function circleOut(x, y, r, p) {
  let best = Infinity;
  let qx = 0;
  let qy = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j];
    const ay = p[j + 1];
    const dx = p[i] - ax;
    const dy = p[i + 1] - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    const d = (x - cx) ** 2 + (y - cy) ** 2;
    if (d < best) {
      best = d;
      qx = cx;
      qy = cy;
    }
  }
  const d = Math.sqrt(best);
  const inside = pip(x, y, p);
  if (!inside && d >= r) {
    return null;
  }
  const nx = (x - qx) / (d || 1);
  const ny = (y - qy) / (d || 1);
  return inside ? [-nx, -ny, d + r] : [nx, ny, r - d];
}

// Buckets of 32 m for finding houses and trees near a point.
const CELL = 32;
const cellKey = (ix, iy) => (ix + 64) * 1024 + iy + 64;
const HOUSES = new Map();
const TRUNKS = new Map();

/**
 * Files an object under every bucket its bounding box touches.
 * @param {!Map} grid
 * @param {*} o
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
function file(grid, o, x0, y0, x1, y1) {
  for (let iy = Math.floor(y0 / CELL); iy <= Math.floor(y1 / CELL); iy++) {
    for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++) {
      const k = cellKey(ix, iy);
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(o);
    }
  }
}

/**
 * Everything filed near a point, each object once.
 * @param {!Map} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Set}
 */
function around(grid, x, y, r) {
  const out = new Set();
  for (let iy = Math.floor((y - r) / CELL); iy <= Math.floor((y + r) / CELL); iy++) {
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) {
      for (const o of grid.get(cellKey(ix, iy)) || []) {
        out.add(o);
      }
    }
  }
  return out;
}

/**
 * Moves a circle out of the houses and tree trunks it overlaps.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {!Array<number>} The new x, y.
 */
export function pushOut(x, y, r) {
  for (const b of around(HOUSES, x, y, r)) {
    if (x + r < b.x0 || x - r > b.x1 || y + r < b.y0 || y - r > b.y1) {
      continue;
    }
    const q = circleOut(x, y, r, b.p);
    if (q) {
      x += q[0] * q[2];
      y += q[1] * q[2];
    }
  }
  for (const t of around(TRUNKS, x, y, r)) {
    const dx = x - t[0];
    const dy = y - t[1];
    const d = Math.hypot(dx, dy);
    const m = r + t[2];
    if (d < m && d > 1e-6) {
      x += (dx / d) * (m - d);
      y += (dy / d) * (m - d);
    }
  }
  return [x, y];
}

/**
 * Whether a point lies inside a house or under its roof.
 * @param {number} x
 * @param {number} y
 * @param {number} z Height.
 * @return {boolean}
 */
export function indoors(x, y, z) {
  for (const b of around(HOUSES, x, y, 0)) {
    if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z < b.top && pip(x, y, b.p)) {
      return true;
    }
  }
  return false;
}

const WATER = MAP.areas.filter(a => a.k === 'water');

/**
 * Whether a circle there touches a house, a trunk or a pond.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
export function blocked(x, y, r) {
  const [px, py] = pushOut(x, y, r);
  return (
    Math.hypot(px - x, py - y) > 1e-3 ||
    WATER.some(a => pip(x, y, a.p)) ||
    x < 20 ||
    y < 20 ||
    x > W - 20 ||
    y > H - 20
  );
}

/**
 * Whether a point lies in a pond.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
export const inWater = (x, y) => WATER.some(a => pip(x, y, a.p));

/**
 * The free spot nearest to a point, searched in growing rings.
 * @param {number} x
 * @param {number} y
 * @param {number=} r
 * @return {!Array<number>}
 */
export function freeSpot(x, y, r = 1.2) {
  for (let ring = 0; ring < 60; ring++) {
    const steps = Math.max(1, ring * 6);
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * TAU;
      const cx = x + Math.cos(a) * ring * 1.5;
      const cy = y + Math.sin(a) * ring * 1.5;
      if (!blocked(cx, cy, r)) {
        return [cx, cy];
      }
    }
  }
  return [x, y];
}

// ------------------------------------------------------------------ ground

const TEX_W = 3072;
// Pixels of the ground picture per metre.
export const PX = TEX_W / (NX * STEP);
export const ground = document.createElement('canvas');
ground.width = TEX_W;
ground.height = Math.round(NY * STEP * PX);
/**
 * Where a point of the map lies in the ground picture.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
export const onGround = (x, y) => [(x - X0) * PX, (y - Y0) * PX];

/**
 * An outline as a canvas path.
 * @param {!Array<number>} p
 * @return {!Path2D}
 */
function outline(p) {
  const q = new Path2D();
  for (let i = 0; i < p.length; i += 2) {
    q[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  q.closePath();
  return q;
}

/**
 * Dabs of paint: many soft round spots of a few colours.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Array<number>} box x, y, w, h
 * @param {number} n
 * @param {number} r0 Smallest radius.
 * @param {number} r1 Largest radius.
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function dabs(g, r, box, n, r0, r1, colors, alpha) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.arc(box[0] + r() * box[2], box[1] + r() * box[3], r0 + r() * (r1 - r0), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * Paints one area of land use: woods, meadows, fields, water.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Object} a
 * @param {number} index
 */
function paintArea(g, r, a, index) {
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
  const box = [x0, y0, x1 - x0, y1 - y0];
  const n = clamp((box[2] * box[3]) / 60, 30, 9000);
  const path = outline(a.p);
  g.save();
  g.clip(path);
  switch (a.k) {
    case 'water':
      g.fillStyle = '#2d6a8c';
      g.fill(path);
      break;
    case 'forest':
      g.fillStyle = '#3c6526';
      g.fill(path);
      dabs(g, r, box, n * 1.5, 1.5, 6, ['#2c4f1e', '#4a7a2c', '#35591f', '#5a6a2c', '#6a5a32'], 0.45);
      break;
    case 'meadow':
    case 'orchard':
    case 'scrub':
      g.fillStyle = '#6c9c38';
      g.fill(path);
      dabs(g, r, box, n, 2, 8, ['#5e8e30', '#7cab42', '#86a844', '#5a8a3a'], 0.35);
      dabs(g, r, box, n / 2, 0.3, 0.7, ['#f4e27a', '#ffffff', '#d98ad0', '#f0a040'], 0.85);
      break;
    case 'farm': {
      const crops = ['#c4a24c', '#a9ae46', '#8fa63e', '#a8784a', '#c9b45a'];
      const base = crops[index % crops.length];
      g.fillStyle = base;
      g.fill(path);
      g.translate(x0 + box[2] / 2, y0 + box[3] / 2);
      g.rotate(hash(index, 7) * Math.PI);
      const span = Math.hypot(box[2], box[3]);
      g.fillStyle = tone(base, 0.8).getStyle();
      for (let s = -span; s < span; s += 5) {
        g.fillRect(-span, s, span * 2, 2.2);
      }
      g.setTransform(PX, 0, 0, PX, -X0 * PX, -Y0 * PX);
      dabs(g, r, box, n / 2, 2, 9, [base, '#8a7040', '#b6a050'], 0.25);
      break;
    }
    case 'pitch':
      g.fillStyle = '#4f9e34';
      g.fill(path);
      break;
    case 'ind':
    case 'com':
    case 'dump':
    case 'yard':
    case 'park':
      g.fillStyle = '#8d7a58';
      g.fill(path);
      dabs(g, r, box, n, 1, 5, ['#7a6848', '#9c8862', '#6e5e40'], 0.4);
      break;
    default:
      g.fillStyle = '#6a963a';
      g.fill(path);
      dabs(g, r, box, n, 1.5, 6, ['#5d8a33', '#7aa444', '#6e8c3a', '#8a8a4a'], 0.35);
  }
  g.restore();
}

const SMALL_WAYS = ['track', 'path', 'footway', 'steps', 'cycleway'];
const WATERWAYS = ['river', 'stream', 'drain', 'ditch'];

/**
 * Paints the ground picture: grass, land use, trodden earth round the houses,
 * dirt roads, rivers and the red rock of the mountains.
 */
function paintGround() {
  const g = ground.getContext('2d');
  g.setTransform(PX, 0, 0, PX, -X0 * PX, -Y0 * PX);
  const r = rng(7);
  const all = [X0, Y0, NX * STEP, NY * STEP];
  g.fillStyle = '#5b8a33';
  g.fillRect(...all);
  dabs(g, r, all, 30000, 3, 14, ['#4f7d2a', '#6a9a3a', '#5d8a30', '#7a9a40', '#4a7032'], 0.22);
  MAP.areas.forEach((a, i) => paintArea(g, r, a, i));
  // houses stand on trodden earth
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(92,72,46,0.6)';
  g.fillStyle = 'rgba(92,72,46,0.7)';
  for (const b of MAP.buildings) {
    const p = outline(b.p);
    g.stroke(p);
    g.fill(p);
  }
  g.lineCap = 'round';
  g.filter = 'blur(1px)';
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t)) {
      stroke(g, road.p, '#24597a', road.w + 1.5);
      stroke(g, road.p, '#3a82ac', road.w * 0.6);
    } else if (road.t === 'rail') {
      stroke(g, road.p, '#5d5650', 4);
    } else if (SMALL_WAYS.includes(road.t)) {
      stroke(g, road.p, '#735434', road.w * 0.9);
    } else {
      stroke(g, road.p, '#6a4e30', road.w + 2);
      stroke(g, road.p, '#a8865a', road.w);
    }
  }
  g.filter = 'none';
  // the mountains: red rock
  g.save();
  const rim = new Path2D();
  rim.rect(...all);
  rim.rect(0, 0, W, H);
  g.clip(rim, 'evenodd');
  g.fillStyle = '#a4683f';
  g.fillRect(...all);
  dabs(g, r, all, 14000, 4, 22, ['#8e5534', '#b9784a', '#7a4a30', '#c48a58', '#94603a'], 0.4);
  g.restore();
  dabs(g, r, [-40, -40, W + 80, 80], 500, 3, 12, ['#9a6038', '#7a5a34'], 0.35);
  dabs(g, r, [-40, H - 40, W + 80, 80], 500, 3, 12, ['#9a6038', '#7a5a34'], 0.35);
  dabs(g, r, [-40, -40, 80, H + 80], 400, 3, 12, ['#9a6038', '#7a5a34'], 0.35);
  dabs(g, r, [W - 40, -40, 80, H + 80], 400, 3, 12, ['#9a6038', '#7a5a34'], 0.35);
}

/**
 * Strokes an open line.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} p
 * @param {string} color
 * @param {number} width
 */
function stroke(g, p, color, width) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) {
    g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/**
 * The hills as one faceted mesh, painted with the ground picture and tinted
 * rock-brown where they are steep.
 * @return {!THREE.Mesh}
 */
function terrain() {
  const cells = NX * NY;
  const pos = new Float32Array(cells * 18);
  const uv = new Float32Array(cells * 12);
  const col = new Float32Array(cells * 18);
  const sx = NX * STEP;
  const sy = NY * STEP;
  let p = 0;
  let q = 0;
  const corner = (i, j) => {
    const x = X0 + i * STEP;
    const y = Y0 + j * STEP;
    pos[p++] = x;
    pos[p++] = HEIGHTS[j * (NX + 1) + i];
    pos[p++] = y;
    uv[q++] = (x - X0) / sx;
    uv[q++] = 1 - (y - Y0) / sy;
  };
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      for (let half = 0; half < 2; half++) {
        const s = p;
        if (half) {
          corner(i + 1, j);
          corner(i, j + 1);
          corner(i + 1, j + 1);
        } else {
          corner(i, j);
          corner(i, j + 1);
          corner(i + 1, j);
        }
        // steepness from the face normal
        const ux = pos[s + 3] - pos[s];
        const uy = pos[s + 4] - pos[s + 1];
        const uz = pos[s + 5] - pos[s + 2];
        const vx = pos[s + 6] - pos[s];
        const vy = pos[s + 7] - pos[s + 1];
        const vz = pos[s + 8] - pos[s + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const up = Math.abs(ny) / Math.hypot(nx, ny, nz);
        const rock = clamp((0.93 - up) / 0.25, 0, 1);
        const f = 0.92 + hash(i * 2 + half, j) * 0.14;
        for (let v = 0; v < 3; v++) {
          col[s + v * 3] = f * (1 - 0.05 * rock);
          col[s + v * 3 + 1] = f * (1 - 0.3 * rock);
          col[s + v * 3 + 2] = f * (1 - 0.45 * rock);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(ground);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  const mat = new THREE.MeshLambertMaterial({map: tex, vertexColors: true, flatShading: true});
  const detail = new THREE.CanvasTexture(brushwork());
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = 16;
  // the ground picture is blurry up close: lay tiled brush strokes over it
  mat.onBeforeCompile = shader => {
    shader.uniforms.detail = {value: detail};
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 vSpot;\nvoid main() {\nvSpot = position.xz / 7.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D detail;\nvarying vec2 vSpot;\nvoid main() {')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(detail, vSpot).rgb * texture2D(detail, vSpot * 0.23 + 0.5).rgb * 4.0;');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * A seamless tile of light and dark brush strokes around mid grey, to
 * multiply the ground with.
 * @return {!HTMLCanvasElement}
 */
function brushwork() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = rng(21);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const a = -Math.PI / 2 + (r() - 0.5) * 1.2;
    const len = 4 + r() * 12;
    const v = r() < 0.5 ? 60 + r() * 40 : 150 + r() * 50;
    g.strokeStyle = `rgba(${v},${v},${v},0.35)`;
    g.lineWidth = 1 + r() * 2.5;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
        g.stroke();
      }
    }
  }
  return c;
}

// ------------------------------------------------------------------ houses

// Earthen walls, red-brown and ochre, as in a dusty steppe town.
const WALLS = ['#a0603c', '#b07048', '#8e5434', '#b8804e', '#9a6a44', '#c08a58'];
const BARNS = ['#6b4a2e', '#5e3f26', '#7a5434', '#85603c'];
const STONE = ['#7a6a5c', '#6e6052', '#857565'];
// Roofs are stitched hides. The colour read off the aerial photo picks the
// kind: rust-red, dark leather or sun-bleached tan.
const HIDES = {
  r: ['#9a3a24', '#a8502e', '#8a3020', '#b0603a'],
  o: ['#a8502e', '#b8683a', '#9a4a2a', '#c07a44'],
  d: ['#5a3a2a', '#6a4a34', '#4a3226', '#74503a'],
  g: ['#6a5040', '#5a4436', '#7a5e48', '#4e3c30'],
  tan: ['#b8834e', '#a8703e', '#c49260', '#9a5e34', '#d0a070'],
};
const IRON = '#3a3a40';
const BONE = '#e6d8b8';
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
  const s = new THREE.Vector3().crossVectors(dir, helper).normalize().multiplyScalar(t / 2);
  const u = new THREE.Vector3().crossVectors(s, dir).normalize().multiplyScalar(t / 2);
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
      i % 2 ? c : dark
    );
  }
}

/**
 * The wall colour of a building by its kind.
 * @param {!Object} b
 * @param {function(): number} r
 * @return {string}
 */
function wallColor(b, r) {
  const list = b.k === 'y' || b.k === 'd' ? BARNS : 'iosmg'.includes(b.k) ? STONE : WALLS;
  return list[(r() * list.length) | 0];
}

/**
 * Adds a building: lumpy walls on the ground, timber at the corners and
 * along the eaves, and a steep, overhanging roof.
 * @param {!Object} m
 * @param {!Object} b
 * @param {function(): number} r
 */
function house(m, b, r) {
  const p = b.p;
  const n = p.length / 2;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const g = groundAt(p[2 * i], p[2 * i + 1]);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const top = hi + b.h;
  b.top = top + (b.r && b.r !== 'f' ? Math.min(b.x1 - b.x0, b.y1 - b.y0) * 0.6 + 1 : 1.2);
  const wall = tone(wallColor(b, r));
  const foot = wall.clone().multiplyScalar(0.45);
  const lift = Array.from({length: n}, () => (r() - 0.5) * 0.3);
  const timbered = b.k === 'h' || b.k === 'c' || b.k === 't';
  const wood = tone(WOOD, 0.8 + r() * 0.4);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = [p[2 * i], top + lift[i], p[2 * i + 1]];
    const c = [p[2 * j], top + lift[j], p[2 * j + 1]];
    quad(m, [a[0], lo - 0.6, a[2]], [c[0], lo - 0.6, c[2]], c, a, foot, foot, wall, wall);
    if (timbered) {
      beam(m, [a[0], lo - 0.3, a[2]], [a[0], a[1], a[2]], 0.32, wood);
      beam(m, [a[0], a[1] - 0.15, a[2]], [c[0], c[1] - 0.15, c[2]], 0.26, wood);
    }
  }
  roof(m, b, r, top, wall);
}

/**
 * The angle of the longest edge of an outline.
 * @param {!Array<number>} p
 * @return {number}
 */
function longest(p) {
  let best = 0;
  let angle = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    const d = (p[j] - p[i]) ** 2 + (p[j + 1] - p[i + 1]) ** 2;
    if (d > best) {
      best = d;
      angle = Math.atan2(p[j + 1] - p[i + 1], p[j] - p[i]);
    }
  }
  return angle;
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
 * Adds a curved bone tusk.
 * @param {!Object} m
 * @param {function(number, number, number): !Array<number>} at Roof frame.
 * @param {number} u Where it starts along the ridge.
 * @param {number} v And across.
 * @param {number} z And how high.
 * @param {number} out Which way along the ridge it curls (+1 or -1).
 * @param {number} size
 */
function tusk(m, at, u, v, z, out, size) {
  const bone = tone(BONE);
  let prev = at(u, v, z);
  for (let k = 1; k <= 5; k++) {
    const t = k / 5;
    const next = at(u + out * size * 1.6 * t, v * (1 + t * 0.4), z + size * 1.8 * Math.sin(t * 1.9));
    beam(m, prev, next, size * 0.3 * (1.1 - t * 0.85), bone);
    prev = next;
  }
}

/**
 * Adds one slope of hide stretched over poles: patches of different hides,
 * sagging between the poles, with a ragged lower edge.
 * @param {!Object} m
 * @param {!Array<number>} a0 Eave, first end.
 * @param {!Array<number>} a1 Eave, other end.
 * @param {!Array<number>} b1 Ridge, other end.
 * @param {!Array<number>} b0 Ridge, first end.
 * @param {!Array<string>} hides
 * @param {function(): number} r
 * @param {boolean} poles Whether poles show through.
 */
function slope(m, a0, a1, b1, b0, hides, r, poles) {
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
  const nu = Math.max(1, Math.round(len / 1.6));
  const nv = 3;
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const s = i / nu;
    const rib = i % 2 === 0 || i === nu;
    const row = [];
    for (let k = 0; k <= nv; k++) {
      const t = k / nv;
      const p = lerp(lerp(a0, a1, s), lerp(b0, b1, s), t);
      if (k === 0) {
        p[1] -= r() * 0.35;
      } else if (k < nv) {
        p[1] -= Math.sin(Math.PI * t) * (rib ? 0.12 : 0.32);
      }
      row.push(p);
    }
    grid.push(row);
  }
  const wood = tone(WOOD);
  for (let i = 0; i < nu; i++) {
    for (let k = 0; k < nv; k++) {
      const c = tone(hides[(r() * hides.length) | 0], (k ? 1 : 0.78) * (0.9 + r() * 0.2));
      quad(m, grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1], c);
    }
    if (poles && i % 2 === 0) {
      // the pole under the hide pokes out past the eave
      const foot = grid[i][0];
      const head = grid[i][nv];
      const past = lerp(head, foot, 1.25);
      beam(m, [head[0], head[1] + 0.08, head[2]], past, 0.16, wood);
    }
  }
}

/**
 * Adds the roof of a building over the box that holds its outline, turned
 * along the ridge: hides over poles, iron spikes on the ridge, crossed poles
 * and bone tusks at the gables.
 * @param {!Object} m
 * @param {!Object} b
 * @param {function(): number} r
 * @param {number} top Height of the eaves.
 * @param {!THREE.Color} wall
 */
function roof(m, b, r, top, wall) {
  const hides = HIDES[b.c] || HIDES.tan;
  if (b.k !== 't' && b.k !== 's' && (!b.r || b.r === 'f')) {
    flat(m, b.p, top, hides, r);
    return;
  }
  const a = b.dir !== undefined ? (b.dir * Math.PI) / 180 : longest(b.p);
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  let cx = 0;
  let cy = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) {
    cx += b.p[i] / n;
    cy += b.p[i + 1] / n;
  }
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    const dx = b.p[i] - cx;
    const dy = b.p[i + 1] - cy;
    const u = dx * ux + dy * uy;
    const v = dy * ux - dx * uy;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const at = (u, v, z) => [cx + u * ux - v * uy, z, cy + u * uy + v * ux];
  const jit = () => (r() - 0.5) * 0.35;
  const tower = b.k === 't' || b.k === 's';
  const o = tower ? 0.4 : 0.9;
  const half = (v1 - v0) / 2;
  const e = top - 0.4;
  const E = [
    at(u0 - o, v0 - o, e + jit()),
    at(u1 + o, v0 - o, e + jit()),
    at(u1 + o, v1 + o, e + jit()),
    at(u0 - o, v1 + o, e + jit()),
  ];
  const vm = (v0 + v1) / 2;
  const um = (u0 + u1) / 2;
  const iron = tone(IRON);
  if (tower) {
    // a tall hide spire with an iron point
    const h = Math.max(b.t || 0, 3) * 1.2;
    const tip = at(um, vm, top + h);
    for (let i = 0; i < 4; i++) {
      slope(m, E[i], E[(i + 1) % 4], tip, tip, hides, r, true);
    }
    spike(m, [tip[0], tip[1] - 0.3, tip[2]], 2.2, 0.25, iron);
    return;
  }
  const rise = clamp(Math.max(b.t || 0, half * 1.05), 1.5, 10);
  const hip = b.r === 'p';
  let r0 = u0 - o + (hip ? half + o : 0);
  let r1 = u1 + o - (hip ? half + o : 0);
  if (r0 > r1) {
    r0 = r1 = um;
  }
  const R0 = at(r0, vm, top + rise + jit());
  const R1 = at(r1, vm, top + rise + jit());
  const big = (u1 - u0) * (v1 - v0) > 60;
  slope(m, E[0], E[1], R1, R0, hides, r, true);
  slope(m, E[2], E[3], R0, R1, hides, r, true);
  if (hip) {
    slope(m, E[3], E[0], R0, R0, hides, r, false);
    slope(m, E[1], E[2], R1, R1, hides, r, false);
  } else {
    tri(m, at(u0, v0, top), at(u0, v1, top), at(u0, vm, top + rise - 0.2), wall);
    tri(m, at(u1, v0, top), at(u1, v1, top), at(u1, vm, top + rise - 0.2), wall);
  }
  const wood = tone(WOOD);
  beam(m, [R0[0], R0[1] + 0.05, R0[2]], [R1[0], R1[1] + 0.05, R1[2]], 0.34, wood);
  // crossed poles far past both ends of the ridge
  for (const [R, ru, side] of [
    [R0, r0, -1],
    [R1, r1, 1],
  ]) {
    for (const s of [-1, 1]) {
      beam(m, at(ru - side * 0.3, vm + s * 0.9, R[1] - 1.1), at(ru + side * 0.5, vm - s * 1.1, R[1] + 1.8), 0.2, wood);
    }
    if (big && b.k !== 'y' && b.k !== 'd' && r() < 0.7) {
      for (const s of [-1, 1]) {
        tusk(m, at, ru, vm + s * 0.7, R[1] - 0.9, side, 1 + r() * 0.6);
      }
    }
  }
  // iron spikes along the ridge
  const ridge = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
  const count = Math.floor(ridge / 2.2);
  for (let k = 1; k <= count; k++) {
    const t = k / (count + 1);
    const p = [R0[0] + (R1[0] - R0[0]) * t, R0[1] + (R1[1] - R0[1]) * t + 0.1, R0[2] + (R1[2] - R0[2]) * t];
    spike(m, p, 0.7 + r() * 0.4, 0.14, iron);
  }
}

/**
 * Adds a flat roof of patched hides, with a spiked post at every corner.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {number} top
 * @param {!Array<string>} hides
 * @param {function(): number} r
 */
function flat(m, p, top, hides, r) {
  const contour = [];
  for (let i = 0; i < p.length; i += 2) {
    contour.push(new THREE.Vector2(p[i], p[i + 1]));
  }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const col = tone(hides[(r() * hides.length) | 0], 0.7 + r() * 0.15);
    tri(m, [p[2 * a], top, p[2 * a + 1]], [p[2 * b], top, p[2 * b + 1]], [p[2 * c], top, p[2 * c + 1]], col);
  }
  if (p.length > 16) {
    return;
  }
  const wood = tone(WOOD);
  const iron = tone(IRON);
  for (let i = 0; i < p.length; i += 2) {
    beam(m, [p[i], top - 0.5, p[i + 1]], [p[i], top + 1, p[i + 1]], 0.22, wood);
    spike(m, [p[i], top + 1, p[i + 1]], 0.7, 0.13, iron);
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
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true, side: THREE.DoubleSide})
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * All houses as one mesh; also files them for collisions.
 * @return {!THREE.Mesh}
 */
function houses() {
  const m = {pos: [], col: []};
  const r = rng(11);
  for (const b of MAP.buildings) {
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    file(HOUSES, b, b.x0, b.y0, b.x1, b.y1);
    house(m, b, r);
  }
  return meshOf(m);
}

// ------------------------------------------------------- trees and fences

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
    const h = (axis) => (hash(k[0] * 7 + k[1] * 13 + axis + seed, k[2] * 3 + k[1]) - 0.5) * 2 * amount;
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
 * A conifer one metre high: a trunk and three lumpy cones.
 * @return {!THREE.BufferGeometry}
 */
function fir() {
  return merged([
    painted(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 5).translate(0, 0.15, 0), '#5a3c24', 0, 1),
    painted(new THREE.ConeGeometry(0.5, 0.45, 7).translate(0, 0.42, 0), '#2e5a2a', 0.03, 2),
    painted(new THREE.ConeGeometry(0.4, 0.38, 7).translate(0, 0.62, 0), '#336230', 0.03, 3),
    painted(new THREE.ConeGeometry(0.27, 0.34, 6).translate(0, 0.83, 0), '#386a34', 0.025, 4),
  ]);
}

/**
 * A broadleaf tree one metre high: a thick, bent trunk on roots and a big
 * crown of lumpy blobs.
 * @return {!THREE.BufferGeometry}
 */
function oak() {
  const bark = '#5e4028';
  const parts = [
    painted(new THREE.CylinderGeometry(0.07, 0.12, 0.42, 6).rotateZ(0.12).translate(0.02, 0.2, 0), bark, 0.01, 5),
    painted(new THREE.CylinderGeometry(0.04, 0.07, 0.26, 5).rotateZ(-0.5).translate(0.1, 0.46, 0), bark, 0.01, 13),
  ];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    parts.push(
      painted(
        new THREE.ConeGeometry(0.06, 0.2, 4).rotateZ(1.2).rotateY(a).translate(Math.cos(a) * 0.1, 0.03, -Math.sin(a) * 0.1),
        bark,
        0,
        14 + k
      )
    );
  }
  const greens = ['#4f8a2e', '#64a23a', '#3f7426', '#5a9634', '#6aa83e'];
  const blobs = [
    [0, 0.66, 0, 0.36],
    [0.2, 0.74, 0.1, 0.27],
    [-0.2, 0.7, -0.08, 0.27],
    [0.05, 0.86, -0.16, 0.24],
    [-0.08, 0.84, 0.18, 0.23],
  ];
  blobs.forEach(([x, y, z, r], k) => {
    parts.push(painted(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.82, 1).translate(x, y, z), greens[k], r * 0.18, 6 + k));
  });
  return merged(parts);
}

/**
 * A steppe tree one metre high: a thin crooked trunk under a wide flat crown.
 * @return {!THREE.BufferGeometry}
 */
function steppe() {
  const bark = '#6a4a30';
  return merged([
    painted(new THREE.CylinderGeometry(0.03, 0.06, 0.5, 5).rotateZ(0.25).translate(-0.06, 0.25, 0), bark, 0, 20),
    painted(new THREE.CylinderGeometry(0.025, 0.035, 0.35, 5).rotateZ(-0.6).translate(0.04, 0.6, 0), bark, 0, 21),
    painted(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 5).rotateZ(0.7).translate(-0.12, 0.62, 0.02), bark, 0, 22),
    painted(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.22, 1).translate(0.05, 0.8, 0), '#7a9a34', 0.05, 23),
    painted(new THREE.IcosahedronGeometry(0.32, 0).scale(1, 0.25, 1).translate(-0.2, 0.74, 0.12), '#8aa83c', 0.04, 24),
  ]);
}

/**
 * A sharpened palisade stake one metre high.
 * @return {!THREE.BufferGeometry}
 */
function stake() {
  return merged([
    painted(new THREE.CylinderGeometry(0.11, 0.13, 0.8, 5).translate(0, 0.4, 0), '#6b4a2c', 0, 9),
    painted(new THREE.ConeGeometry(0.11, 0.25, 5).translate(0, 0.92, 0), '#9a7a52', 0, 10),
  ]);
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

const IN_FOREST = MAP.areas.filter(a => a.k === 'forest');

/**
 * The trees of the survey: firs in the woods, oaks and limes elsewhere, some
 * already turning autumn-gold.
 * @param {!THREE.Group} group
 */
function trees(group) {
  const r = rng(3);
  const firs = [];
  const oaks = [];
  const steppes = [];
  // the surveyed trees, then woods and meadows filled in
  const spots = [];
  const t = MAP.trees;
  for (let i = 0; i < t.length; i += 3) {
    spots.push([t[i], t[i + 1], t[i + 2], IN_FOREST.some(a => pip(t[i], t[i + 1], a.p))]);
  }
  for (const a of MAP.areas) {
    const woods = a.k === 'forest';
    if (!woods && a.k !== 'meadow' && a.k !== 'orchard') {
      continue;
    }
    const step = woods ? 8 : a.k === 'orchard' ? 9 : 34;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.p.length; i += 2) {
      [x0, x1] = [Math.min(x0, a.p[i]), Math.max(x1, a.p[i])];
      [y0, y1] = [Math.min(y0, a.p[i + 1]), Math.max(y1, a.p[i + 1])];
    }
    for (let y = Math.max(y0, -80); y < Math.min(y1, H + 80); y += step) {
      for (let x = Math.max(x0, -80); x < Math.min(x1, W + 80); x += step) {
        const px = x + (r() - 0.5) * step * 0.8;
        const py = y + (r() - 0.5) * step * 0.8;
        if (r() < (woods ? 0.85 : 0.5) && pip(px, py, a.p) && !around(HOUSES, px, py, 3).size) {
          spots.push([px, py, woods ? 13 + r() * 11 : 0, woods]);
        }
      }
    }
  }
  for (const [x, y, h, woods] of spots) {
    const tall = clamp(h || 9 + r() * 7, 6, 26);
    const pick = r();
    const isFir = pick < (woods ? 0.65 : 0.18);
    const z = groundAt(x, y) - 0.3;
    const g = 0.8 + r() * 0.4;
    if (isFir) {
      firs.push([x, y, z, tall * 0.42, tall, r() * TAU, [g, g, g]]);
    } else if (!woods && pick > 0.72) {
      steppes.push([x, y, z, tall * 0.9, tall * 0.75, r() * TAU, [g, g * (0.9 + r() * 0.2), g * 0.9]]);
    } else {
      const gold = r() < 0.12;
      oaks.push([x, y, z, tall * 0.75, tall, r() * TAU, gold ? [1.9, 1.2, 0.4] : [g, g * (0.9 + r() * 0.2), g]]);
    }
    file(TRUNKS, [x, y, tall * 0.03 + 0.15], x, y, x, y);
  }
  scatter(group, fir(), firs);
  scatter(group, oak(), oaks);
  scatter(group, steppe(), steppes);
}

/**
 * Fences become palisades of sharpened stakes, hedges rows of bushes.
 * @param {!THREE.Group} group
 */
function fences(group) {
  const r = rng(5);
  const stakes = [];
  for (const f of MAP.fences) {
    along(f, 0.75, (x, y) => {
      const g = 0.8 + r() * 0.4;
      stakes.push([x, y, groundAt(x, y) - 0.2, 1, 1.3 + r() * 0.6, r() * TAU, [g, g, g], 0.14]);
    });
  }
  scatter(group, stake(), stakes);
  const bushes = [];
  for (const h of MAP.hedges) {
    along(h, 1.4, (x, y) => {
      const s = 0.8 + r() * 0.5;
      bushes.push([x, y, groundAt(x, y) + 0.3, s, s * 1.1, r() * TAU, [0.8 + r() * 0.3, 0.9 + r() * 0.2, 0.8]]);
    });
  }
  scatter(group, painted(new THREE.IcosahedronGeometry(0.9, 0), '#3f6e2a', 0.12, 12), bushes);
}

/**
 * Calls back at even steps along a line.
 * @param {!Array<number>} p
 * @param {number} step
 * @param {function(number, number)} fn
 */
function along(p, step, fn) {
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2];
    const ay = p[i - 1];
    const len = Math.hypot(p[i] - ax, p[i + 1] - ay);
    for (let d = 0; d < len; d += step) {
      fn(ax + ((p[i] - ax) * d) / len, ay + ((p[i + 1] - ay) * d) / len);
    }
  }
}

/**
 * Ponds as flat, shiny water.
 * @param {!THREE.Group} group
 */
function ponds(group) {
  const mat = new THREE.MeshPhongMaterial({
    color: '#3f8fbf',
    specular: '#cfe8ff',
    shininess: 90,
    transparent: true,
    opacity: 0.85,
    flatShading: true,
  });
  for (const a of WATER) {
    const shape = new THREE.Shape();
    let lo = Infinity;
    for (let i = 0; i < a.p.length; i += 2) {
      shape[i ? 'lineTo' : 'moveTo'](a.p[i], -a.p[i + 1]);
      lo = Math.min(lo, groundAt(a.p[i], a.p[i + 1]));
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), mat);
    mesh.position.y = lo + 0.35;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

// --------------------------------------------------------------------- sky

/**
 * A dome of sky, deep blue above and hazy at the horizon.
 * @param {!THREE.Color} haze
 * @return {!THREE.Mesh}
 */
export function sky(haze) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {top: {value: new THREE.Color('#2f6fc0')}, haze: {value: haze}},
      vertexShader: `varying float up;
        void main() {
          up = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform vec3 top; uniform vec3 haze; varying float up;
        void main() {
          gl_FragColor = vec4(mix(haze, top, pow(clamp(up, 0.0, 1.0), 0.55)), 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
}

/**
 * Fat low-poly clouds.
 * @return {!THREE.Group}
 */
function clouds() {
  const group = new THREE.Group();
  const r = rng(9);
  const mat = new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#8090a0', flatShading: true, fog: false});
  for (let c = 0; c < 26; c++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const puff = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(1, 0), 0.15, c * 10 + k), mat);
      const s = 18 + r() * 22;
      puff.scale.set(s * 1.4, s * 0.6, s);
      puff.position.set((k - 3) * 22 + r() * 10, r() * 10, r() * 30 - 15);
      cloud.add(puff);
    }
    cloud.position.set(-400 + r() * (W + 800), 260 + r() * 90, -400 + r() * (H + 800));
    group.add(cloud);
  }
  return group;
}

/**
 * A tall war banner on a pole, to mark where somebody gives out work.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#4a2f1c', flatShading: true});
  const cloth = new THREE.MeshLambertMaterial({color: '#9c1f1a', flatShading: true, side: THREE.DoubleSide});
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), wood);
  pole.position.y = 3;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), wood);
  bar.position.y = 5.6;
  const flag = new THREE.Mesh(lumpy(new THREE.PlaneGeometry(1.4, 2.4, 2, 4), 0.06, 4), cloth);
  flag.position.y = 4.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), new THREE.MeshLambertMaterial({color: '#d8ccb0'}));
  tip.position.y = 6.3;
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 4), tip.material);
    horn.position.set(s * 0.85, 5.75, 0);
    horn.rotation.z = -s * 0.5;
    group.add(horn);
  }
  group.add(pole, bar, flag, tip);
  group.traverse(o => (o.castShadow = true));
  group.position.set(x, groundAt(x, y) - 0.2, y);
  return group;
}

/**
 * Builds the whole land into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  paintGround();
  const group = new THREE.Group();
  group.add(terrain(), houses(), clouds());
  trees(group);
  fences(group);
  ponds(group);
  scene.add(group);
}
