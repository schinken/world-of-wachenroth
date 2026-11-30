/**
 * @fileoverview What stands about: wooden bridges over the rivers,
 * signposts at the crossroads, barrels, crates, haystacks, wagons, boulders
 * and braziers.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {
  W,
  H,
  WOOD,
  beam,
  blocked,
  clamp,
  groundAt,
  meshOf,
  merged,
  painted,
  pip,
  quad,
  rng,
  scatter,
  spike,
  tone,
} from './world.js';

// ----------------------------------------------------------------- bridges

const WATERWAYS = ['river', 'stream'];
const WAYS = MAP.roads.filter(r => !['river', 'stream', 'drain', 'ditch', 'rail'].includes(r.t));
export const BRIDGES = [];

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

/** Finds every place a road crosses a river or stream. */
function findBridges() {
  for (const w of MAP.roads.filter(r => WATERWAYS.includes(r.t))) {
    for (const road of WAYS) {
      for (let i = 0; i + 3 < w.p.length; i += 2) {
        for (let j = 0; j + 3 < road.p.length; j += 2) {
          const at = crossing(w.p, i, road.p, j);
          if (!at || BRIDGES.some(b => Math.hypot(b.x - at[0], b.y - at[1]) < 12)) {
            continue;
          }
          const len = Math.hypot(road.p[j + 2] - road.p[j], road.p[j + 3] - road.p[j + 1]);
          const ux = (road.p[j + 2] - road.p[j]) / len;
          const uy = (road.p[j + 3] - road.p[j + 1]) / len;
          const span = w.w + 7;
          BRIDGES.push({
            x: at[0],
            y: at[1],
            ux,
            uy,
            span,
            wide: clamp(road.w, 2.5, 6) + 0.8,
            e0: groundAt(at[0] - (ux * span) / 2, at[1] - (uy * span) / 2),
            e1: groundAt(at[0] + (ux * span) / 2, at[1] + (uy * span) / 2),
          });
        }
      }
    }
  }
}

/**
 * The height of a bridge's deck, s metres from its middle along the road.
 * @param {!Object} b
 * @param {number} s
 * @return {number}
 */
const deck = (b, s) => b.e0 + ((b.e1 - b.e0) * (s + b.span / 2)) / b.span + 0.2 + 1.1 * Math.cos((Math.PI * s) / b.span);

/**
 * The height to stand at: the ground, or a bridge's deck.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function standAt(x, y) {
  const g = groundAt(x, y);
  for (const b of BRIDGES) {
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
 * Adds a box from its centre and three half axes.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {!Array<number>} ex
 * @param {!Array<number>} ey
 * @param {!Array<number>} ez
 * @param {!THREE.Color} color
 */
function box(m, c, ex, ey, ez, color) {
  const at = (i, j, k) => [0, 1, 2].map(a => c[a] + i * ex[a] + j * ey[a] + k * ez[a]);
  const dark = color.clone().multiplyScalar(0.72);
  quad(m, at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), color);
  quad(m, at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), dark);
  quad(m, at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1), dark);
  quad(m, at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1), dark);
  quad(m, at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1), dark);
}

/**
 * Adds an arched bridge of planks with railings on posts.
 * @param {!Object} m
 * @param {!Object} b
 * @param {function(): number} r
 */
function bridge(m, b, r) {
  const {ux, uy, span, wide} = b;
  const px = -uy;
  const py = ux;
  const at = (s, t, z) => [b.x + ux * s + px * t, z, b.y + uy * s + py * t];
  for (let s = -span / 2 + 0.25; s < span / 2; s += 0.5) {
    const z = deck(b, s);
    const tilt = (deck(b, s + 0.25) - deck(b, s - 0.25)) / 2;
    box(
      m,
      at(s, (r() - 0.5) * 0.15, z - 0.08),
      [px * (wide / 2 + r() * 0.15), 0, py * (wide / 2 + r() * 0.15)],
      [0, 0.08, 0],
      [ux * 0.23, tilt, uy * 0.23],
      tone('#8a6038', 0.8 + r() * 0.35)
    );
  }
  const wood = tone(WOOD);
  const iron = tone('#3a3a40');
  const steps = Math.max(2, Math.round(span / 1.8));
  for (const side of [-1, 1]) {
    const t = side * (wide / 2 + 0.05);
    let prev = null;
    for (let k = 0; k <= steps; k++) {
      const s = -span / 2 + (k / steps) * span;
      const z = deck(b, s);
      beam(m, at(s, t, z - 0.4), at(s, t, z + 1.1), 0.2, wood);
      spike(m, at(s, t, z + 1.1), 0.35, 0.1, iron);
      const top = at(s, t, z + 0.95);
      if (prev) {
        beam(m, prev, top, 0.14, wood);
        beam(m, [prev[0], prev[1] - 0.45, prev[2]], [top[0], top[1] - 0.45, top[2]], 0.1, wood);
      }
      prev = top;
    }
  }
  // stilts down into the river bed
  for (const s of [-span / 4, 0, span / 4]) {
    for (const side of [-1, 1]) {
      const t = side * (wide / 2 - 0.3);
      const p = at(s, t, 0);
      beam(m, [p[0], groundAt(p[0], p[2]) - 1, p[2]], at(s, t, deck(b, s) - 0.1), 0.3, wood);
    }
  }
}

// ------------------------------------------------------------- signposts

/**
 * Adds a signpost with a board pointing down every road that leaves a
 * junction.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} ways Directions, in radians on the map.
 */
function signpost(m, x, y, ways) {
  const g = groundAt(x, y);
  const wood = tone(WOOD);
  beam(m, [x, g - 0.3, y], [x, g + 3, y], 0.22, wood);
  spike(m, [x, g + 3, y], 0.4, 0.13, tone('#3a3a40'));
  ways.slice(0, 3).forEach((a, k) => {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const z = g + 2.5 - k * 0.42;
    box(m, [x + dx * 0.65, z, y + dy * 0.65], [dx * 0.6, 0, dy * 0.6], [0, 0.15, 0], [-dy * 0.04, 0, dx * 0.04], tone('#a87a48'));
  });
}

/**
 * Picks junctions of three or more roads inside the village, spaced apart.
 * @param {!Object} m
 */
function signposts(m) {
  const n = MAP.nodes;
  const links = new Map();
  for (let i = 0; i + 3 < MAP.edges.length; i += 4) {
    const [a, b] = [MAP.edges[i], MAP.edges[i + 1]];
    for (const [p, q] of [
      [a, b],
      [b, a],
    ]) {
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
    if (ways.length < 3 || x < 1000 || x > 2000 || y < 550 || y > 1350 || placed.some(q => Math.hypot(q[0] - x, q[1] - y) < 90)) {
      continue;
    }
    // stand at the corner between the first two roads
    const mid = (ways[0] + ways[1]) / 2 + (Math.abs(ways[0] - ways[1]) > Math.PI ? Math.PI : 0);
    const sx = x + Math.cos(mid) * 5;
    const sy = y + Math.sin(mid) * 5;
    if (blocked(sx, sy, 0.6)) {
      continue;
    }
    placed.push([x, y]);
    signpost(m, sx, sy, ways);
  }
}

// ------------------------------------------------------------------ clutter

/**
 * A barrel with iron hoops.
 * @return {!THREE.BufferGeometry}
 */
function barrel() {
  return merged([
    painted(new THREE.CylinderGeometry(0.3, 0.27, 0.9, 8).translate(0, 0.45, 0), '#7a5232', 0.02, 30),
    painted(new THREE.CylinderGeometry(0.315, 0.315, 0.07, 8).translate(0, 0.22, 0), '#2e2a28', 0, 31),
    painted(new THREE.CylinderGeometry(0.315, 0.315, 0.07, 8).translate(0, 0.7, 0), '#2e2a28', 0, 32),
  ]);
}

/**
 * A crate with darker slats across it.
 * @return {!THREE.BufferGeometry}
 */
function crate() {
  return merged([
    painted(new THREE.BoxGeometry(0.8, 0.8, 0.8).translate(0, 0.4, 0), '#a07446', 0.03, 33),
    painted(new THREE.BoxGeometry(0.84, 0.12, 0.84).translate(0, 0.4, 0), '#6a4a2c', 0, 34),
    painted(new THREE.BoxGeometry(0.12, 0.84, 0.84).translate(0, 0.4, 0), '#6a4a2c', 0, 35),
  ]);
}

/**
 * Adds a farm wagon: a bed of planks on four wheels, one shaft down.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading.
 * @param {function(): number} r
 */
function wagon(m, x, y, a, r) {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const at = (s, t, z) => [x + ux * s - uy * t, groundAt(x, y) + z, y + uy * s + ux * t];
  const plank = tone('#8a6038', 0.9 + r() * 0.2);
  box(m, at(0, 0, 1.0), [ux * 1.6, 0, uy * 1.6], [0, 0.08, 0], [-uy * 0.8, 0, ux * 0.8], plank);
  for (const t of [-0.8, 0.8]) {
    box(m, at(0, t, 1.35), [ux * 1.6, 0, uy * 1.6], [0, 0.28, 0], [-uy * 0.05, 0, ux * 0.05], plank);
  }
  const wood = tone(WOOD);
  for (const s of [-1.1, 1.1]) {
    for (const t of [-0.95, 0.95]) {
      // a wheel: eight spokes and a rim
      const c = at(s, t, 0.55);
      let prev = null;
      for (let k = 0; k <= 8; k++) {
        const w = (k / 8) * Math.PI * 2;
        const p = [c[0] + ux * Math.cos(w) * 0.55, c[1] + Math.sin(w) * 0.55, c[2] + uy * Math.cos(w) * 0.55];
        if (prev) {
          beam(m, prev, p, 0.12, wood);
        }
        if (k % 2 === 0) {
          beam(m, c, p, 0.06, wood);
        }
        prev = p;
      }
    }
  }
  beam(m, at(1.6, 0, 0.9), at(3.4, 0, 0.1), 0.12, wood);
  // a load of hay
  if (r() < 0.6) {
    box(m, at(0, 0, 1.6), [ux * 1.3, 0, uy * 1.3], [0, 0.45, 0], [-uy * 0.65, 0, ux * 0.65], tone('#d8b450'));
  }
}

/**
 * Barrels, crates and hay by the houses, wagons by the barns, boulders in
 * the fields and on the mountains.
 * @param {!THREE.Group} group
 * @param {!Object} m
 */
function clutter(group, m) {
  const r = rng(17);
  const barrels = [];
  const crates = [];
  const hay = [];
  let wagons = 0;
  for (const b of MAP.buildings) {
    if (r() > 0.4) {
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
    const mx = (b.p[i] + b.p[j]) / 2;
    const my = (b.p[i + 1] + b.p[j + 1]) / 2;
    if (pip(mx + nx, my + ny, b.p)) {
      nx = -nx;
      ny = -ny;
    }
    const x = mx + nx * 1.3;
    const y = my + ny * 1.3;
    if (blocked(x, y, 0.8)) {
      continue;
    }
    const barn = b.k === 'y' || b.k === 'd';
    if (barn && wagons < 25 && r() < 0.3 && !blocked(x + nx * 2.5, y + ny * 2.5, 2)) {
      wagon(m, x + nx * 2.5, y + ny * 2.5, Math.atan2(ey, ex), r);
      wagons++;
      continue;
    }
    const count = 1 + Math.floor(r() * 3);
    for (let k = 0; k < count; k++) {
      const s = (k - (count - 1) / 2) * 0.9;
      const px = x + (ex / len) * s;
      const py = y + (ey / len) * s;
      const g = groundAt(px, py) - 0.05;
      const turn = r() * Math.PI * 2;
      const pick = r();
      if (barn && pick < 0.5) {
        hay.push([px, py, g, 1 + r() * 0.5, 0.9 + r() * 0.4, turn, [1, 1, 1]]);
      } else if (pick < 0.6) {
        barrels.push([px, py, g, 1, 1, turn, [1, 1, 1], 0.08]);
      } else {
        crates.push([px, py, g, 0.8 + r() * 0.4, 0.8 + r() * 0.4, turn, [1, 1, 1], 0.06]);
      }
    }
  }
  scatter(group, barrel(), barrels);
  scatter(group, crate(), crates);
  scatter(group, painted(new THREE.IcosahedronGeometry(1, 1).scale(1.3, 0.9, 1.3).translate(0, 0.4, 0), '#d8b450', 0.12, 36), hay);
  const rocks = [];
  for (let k = 0; k < 900; k++) {
    const x = r() * W;
    const y = r() * H;
    if (!blocked(x, y, 2)) {
      const s = 0.4 + r() ** 3 * 2.5;
      rocks.push([x, y, groundAt(x, y) - s * 0.3, s * (1 + r() * 0.5), s, r() * 7, [0.9 + r() * 0.2, 0.85 + r() * 0.2, 0.8]]);
    }
  }
  for (let k = 0; k < 700; k++) {
    // big red boulders on the mountains around
    const side = Math.floor(r() * 4);
    const d = 15 + r() * 320;
    const t = r();
    const x = side === 0 ? -d : side === 1 ? W + d : t * W;
    const y = side === 2 ? -d : side === 3 ? H + d : t * H;
    const s = 3 + r() * 9;
    rocks.push([x, y, groundAt(x, y) - s * 0.3, s * (1 + r() * 0.6), s * (0.8 + r() * 0.8), r() * 7, [1.15, 0.8, 0.62]]);
  }
  scatter(group, painted(new THREE.IcosahedronGeometry(1, 0), '#8a8478', 0.28, 37), rocks);
}

/**
 * A brazier on three legs with a fire in its bowl.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group} With userData.flame to flicker.
 */
export function brazier(x, y) {
  const m = {pos: [], col: []};
  const iron = tone('#3a3a40');
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    beam(m, [Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [Math.cos(a) * 0.15, 1.0, Math.sin(a) * 0.15], 0.08, iron);
  }
  const group = new THREE.Group();
  const legs = meshOf(m);
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.25, 0.3, 7),
    new THREE.MeshLambertMaterial({color: '#4a4048', flatShading: true})
  );
  bowl.position.y = 1.1;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.9, 6),
    new THREE.MeshBasicMaterial({color: '#ffa030'})
  );
  flame.position.y = 1.65;
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 5), new THREE.MeshBasicMaterial({color: '#fff0a0'}));
  core.position.y = 1.5;
  group.add(legs, bowl, flame, core);
  group.userData.flame = flame;
  group.position.set(x, groundAt(x, y), y);
  return group;
}

/**
 * Builds everything that stands about into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  findBridges();
  const m = {pos: [], col: []};
  const r = rng(13);
  for (const b of BRIDGES) {
    bridge(m, b, r);
  }
  signposts(m);
  const group = new THREE.Group();
  clutter(group, m);
  group.add(meshOf(m));
  scene.add(group);
}
