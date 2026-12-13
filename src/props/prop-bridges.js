import * as THREE from 'three';
import {MAP} from '../../map.js';
import {POI, blocked, clamp, groundAt, pip, rng} from '../world.js';
import {onSpot, place} from './prop-batch.js';
import {lashing, stake} from './prop-camp.js';
import {TAU, WHITE, at, box, log, rope, sweep, tint} from './prop-kit.js';
import {WATERWAYS, WAYS, along, facing, roadGap} from './prop-land.js';
import {T} from './prop-textures.js';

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
export function findBridges() {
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
export function bridge(b, d, seed) {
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
    sweep(
      b,
      path,
      path.map(() => 0.2),
      7,
      T.BARK,
      WHITE,
      T.RINGS,
    );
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
export function dock() {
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
      box(
        b,
        at(p[0], p[1], p[2], turn + (r() - 0.5) * 0.05),
        2.2 + (r() - 0.5) * 0.2,
        0.12,
        0.38,
        T.GREY_WOOD,
        tint('#ffffff', 0.8 + r() * 0.35),
      );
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
    rope(
      b,
      [end[0], z + 0.6, end[2]],
      [boatAt[0] + ux * 1.6, Math.max(water, groundAt(boatAt[0], boatAt[2])) + 0.5, boatAt[2] + uy * 1.6],
      0.4,
      0.025,
    );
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
