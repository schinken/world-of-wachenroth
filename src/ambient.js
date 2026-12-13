/**
 * @fileoverview Villagers, peons and guards who walk about, work and idle,
 * with no quests of their own: they follow the roads between real places,
 * carry wood to the ovens, keep the gates, sell on the market, play tag at
 * the Kita, fish at the pond, sit with a Seidla by the Schwallclub, chat in
 * pairs and greet the hero. They cannot be attacked.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {animate, hold, lod, makeCritter, makeGrunt, makePeon, makeVillager, strike} from './actors.js';
import {CAST, LOOKS} from './ambient-cast.js';
import {CALLS, CHATS, HELLO, SAY} from './ambient-talk.js';
import * as hud from './hud.js';
import {beam, meshOf} from './mesh.js';
import {CAMPS, SPOTS, standAt} from './props/props.js';
import {BLOCKERS} from './vehicles/vehicles.js';
import {NPCS} from './quests.js';
import {POI, blocked, fileTrunk, freeSpot, groundAt, inWater, pip, pushOut, tone} from './world.js';

const TAU = Math.PI * 2;
// the square between church and town hall
const SQUARE = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];
// Beyond this many metres from the hero nobody is drawn; within NEAR they
// bump into houses and each other.
const SHOW = 150;
const NEAR = 60;
// Name plates show this close, speech bubbles this close.
const PLATE = 13;
const BUBBLE = 40;

const rand = Math.random;
const pick = list => list[Math.floor(rand() * list.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ------------------------------------------------------------ the roads

const NODES = MAP.nodes;
const COUNT = NODES.length / 2;
// per node: other node, road width, other node, road width...
const LINKS = Array.from({length: COUNT}, () => []);
const CELL = 40;
const NODE_GRID = new Map();
const EDGE_GRID = new Map();

/**
 * @param {number} ix
 * @param {number} iy
 * @return {number}
 */
const cell = (ix, iy) => (ix + 100) * 4096 + iy + 100;

/**
 * Files a value under a grid cell.
 * @param {!Map} grid
 * @param {number} k
 * @param {number} v
 */
function file(grid, k, v) {
  if (!grid.has(k)) {
    grid.set(k, []);
  }
  grid.get(k).push(v);
}

/**
 * Whether one can stand at a point: not in a house, not in a pond unless on
 * a bridge or the dock.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
function walkable(x, y) {
  const [px, py] = pushOut(x, y, 0.3);
  if (Math.abs(px - x) + Math.abs(py - y) > 1e-3) {
    return false;
  }
  return !inWater(x, y) || standAt(x, y) - groundAt(x, y) > 0.1;
}

/**
 * Whether a road between two nodes can be walked all along (some footpaths
 * of the map cut through houses as they are drawn here).
 * @param {number} a
 * @param {number} b
 * @return {boolean}
 */
function open(a, b) {
  const [ax, ay, bx, by] = [NODES[a * 2], NODES[a * 2 + 1], NODES[b * 2], NODES[b * 2 + 1]];
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
  for (let i = 0; i <= n; i++) {
    if (!walkable(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) {
      return false;
    }
  }
  return true;
}

/** Links the road nodes and files them and the edges in grids. */
function buildRoads() {
  const E = MAP.edges;
  for (let i = 0; i < E.length; i += 4) {
    const [a, b, , w] = [E[i], E[i + 1], E[i + 2], E[i + 3]];
    if (!open(a, b)) {
      continue;
    }
    LINKS[a].push(b, w);
    LINKS[b].push(a, w);
    const x0 = Math.floor(Math.min(NODES[a * 2], NODES[b * 2]) / CELL);
    const x1 = Math.floor(Math.max(NODES[a * 2], NODES[b * 2]) / CELL);
    const y0 = Math.floor(Math.min(NODES[a * 2 + 1], NODES[b * 2 + 1]) / CELL);
    const y1 = Math.floor(Math.max(NODES[a * 2 + 1], NODES[b * 2 + 1]) / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        file(EDGE_GRID, cell(ix, iy), i);
      }
    }
  }
  // only nodes one can walk on from
  for (let n = 0; n < COUNT; n++) {
    if (LINKS[n].length) {
      file(NODE_GRID, cell(Math.floor(NODES[n * 2] / CELL), Math.floor(NODES[n * 2 + 1] / CELL)), n);
    }
  }
}

/**
 * The road node nearest to a point.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function nearestNode(x, y) {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  let best = 0;
  let bd = Infinity;
  for (let ring = 0; ring < 8; ring++) {
    for (let ix = cx - ring; ix <= cx + ring; ix++) {
      for (let iy = cy - ring; iy <= cy + ring; iy++) {
        if (Math.max(Math.abs(ix - cx), Math.abs(iy - cy)) !== ring) {
          continue;
        }
        for (const n of NODE_GRID.get(cell(ix, iy)) || []) {
          const d = Math.hypot(NODES[n * 2] - x, NODES[n * 2 + 1] - y);
          if (d < bd) {
            bd = d;
            best = n;
          }
        }
      }
    }
    // a node found in this ring may still lose to one in the next
    if (bd < ring * CELL) {
      break;
    }
  }
  return best;
}

/**
 * The nearest point on a road: where, how wide, and the road's direction.
 * @param {number} x
 * @param {number} y
 * @return {{x: number, y: number, w: number, ux: number, uy: number}}
 */
function nearestRoad(x, y) {
  const cx = Math.floor(x / CELL);
  const cy = Math.floor(y / CELL);
  const E = MAP.edges;
  let best = {x, y: y + 1, w: 4, ux: 1, uy: 0};
  let bd = Infinity;
  for (let ix = cx - 2; ix <= cx + 2; ix++) {
    for (let iy = cy - 2; iy <= cy + 2; iy++) {
      for (const i of EDGE_GRID.get(cell(ix, iy)) || []) {
        const [ax, ay, bx, by] = [NODES[E[i] * 2], NODES[E[i] * 2 + 1], NODES[E[i + 1] * 2], NODES[E[i + 1] * 2 + 1]];
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (len * len)));
        const px = ax + dx * t;
        const py = ay + dy * t;
        const d = Math.hypot(x - px, y - py);
        if (d < bd) {
          bd = d;
          best = {x: px, y: py, w: E[i + 3], ux: dx / len, uy: dy / len};
        }
      }
    }
  }
  return best;
}

/**
 * The shortest way along the roads from one node to another (A*).
 * @param {number} s
 * @param {number} t
 * @return {!Array<number>} Nodes, empty if there is no way.
 */
function findPath(s, t) {
  const g = new Float32Array(COUNT).fill(Infinity);
  const from = new Int32Array(COUNT).fill(-1);
  const done = new Uint8Array(COUNT);
  const tx = NODES[t * 2];
  const ty = NODES[t * 2 + 1];
  const heap = [[0, s]];
  g[s] = 0;
  while (heap.length) {
    const n = pop(heap)[1];
    if (n === t) {
      break;
    }
    if (done[n]) {
      continue;
    }
    done[n] = 1;
    const l = LINKS[n];
    for (let i = 0; i < l.length; i += 2) {
      const o = l[i];
      const d = g[n] + Math.hypot(NODES[o * 2] - NODES[n * 2], NODES[o * 2 + 1] - NODES[n * 2 + 1]);
      if (d < g[o]) {
        g[o] = d;
        from[o] = n;
        push(heap, [d + Math.hypot(NODES[o * 2] - tx, NODES[o * 2 + 1] - ty), o]);
      }
    }
  }
  if (s !== t && from[t] < 0) {
    return [];
  }
  const out = [t];
  while (out[out.length - 1] !== s) {
    out.push(from[out[out.length - 1]]);
  }
  return out.reverse();
}

/**
 * Adds to a binary heap of [cost, value].
 * @param {!Array<!Array<number>>} h
 * @param {!Array<number>} item
 */
function push(h, item) {
  h.push(item);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) {
      break;
    }
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}

/**
 * Takes the cheapest item off a binary heap.
 * @param {!Array<!Array<number>>} h
 * @return {!Array<number>}
 */
function pop(h) {
  const top = h[0];
  const last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) {
        m = l;
      }
      if (r < h.length && h[r][0] < h[m][0]) {
        m = r;
      }
      if (m === i) {
        break;
      }
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

/**
 * How wide the road between two nodes is.
 * @param {number} a
 * @param {number} b
 * @return {number}
 */
function widthOf(a, b) {
  const l = LINKS[a];
  for (let i = 0; i < l.length; i += 2) {
    if (l[i] === b) {
      return l[i + 1];
    }
  }
  return 4;
}

/**
 * Whether one can walk straight from one point to another.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @return {boolean}
 */
function clear(x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5);
  for (let i = 1; i < n; i++) {
    if (blocked(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.4)) {
      return false;
    }
  }
  return true;
}

/**
 * Plans a walk to a point: straight when it is near and nothing is in the
 * way, else along the roads, keeping to one side of each road.
 * @param {!Object} a
 * @param {number} tx
 * @param {number} ty
 */
function route(a, tx, ty) {
  a.wp = 0;
  a.best = Infinity;
  a.stuck = 0;
  if (Math.hypot(tx - a.x, ty - a.y) < 35 && clear(a.x, a.y, tx, ty)) {
    a.path = [tx, ty];
    return;
  }
  const s = nearestNode(a.x, a.y);
  const t = nearestNode(tx, ty);
  const nodes = s === t ? [s] : findPath(s, t);
  const at = i => [NODES[nodes[i] * 2], NODES[nodes[i] * 2 + 1]];
  // skip the first node if it lies behind, the last if it lies beyond
  if (nodes.length > 1) {
    const [x0, y0] = at(0);
    const [x1, y1] = at(1);
    if (Math.hypot(x1 - a.x, y1 - a.y) < Math.hypot(x1 - x0, y1 - y0)) {
      nodes.shift();
    }
  }
  if (nodes.length > 1) {
    const [x0, y0] = at(nodes.length - 2);
    const [x1, y1] = at(nodes.length - 1);
    if (Math.hypot(tx - x0, ty - y0) < Math.hypot(x1 - x0, y1 - y0)) {
      nodes.pop();
    }
  }
  const pts = [];
  for (let i = 0; i < nodes.length; i++) {
    const [x, y] = at(i);
    let nx = 0;
    let ny = 0;
    let w = 4;
    for (const j of [i - 1, i + 1]) {
      if (j < 0 || j >= nodes.length) {
        continue;
      }
      const [ox, oy] = at(j);
      const len = Math.hypot(ox - x, oy - y) || 1;
      const s = j > i ? 1 : -1;
      // right of the way along the path
      nx += (-(oy - y) / len) * s;
      ny += ((ox - x) / len) * s;
      w = widthOf(nodes[i], nodes[j]);
    }
    const len = Math.hypot(nx, ny) || 1;
    // on the verge, off the lanes the drivers keep to; nearer the middle
    // where a house stands in the way
    let p = [x, y];
    for (const off of [w / 2 + 0.3, w / 2 - 0.5]) {
      const q = [x + (nx / len) * off * a.side, y + (ny / len) * off * a.side];
      if (off > 0 && walkable(...q)) {
        p = q;
        break;
      }
    }
    pts.push(...p);
  }
  pts.push(tx, ty);
  a.path = pts;
}

// ------------------------------------------------------------ places

// Quest givers' spots, worked out as main.js does.
let givers = [];
const SPOT_CACHE = new Map();

/**
 * A place to stand at a point of interest: off the road in front of it, a
 * little away from any quest giver.
 * @param {string} name
 * @return {{x: number, y: number, face: number, ux: number, uy: number}}
 */
function spotFor(name) {
  if (SPOT_CACHE.has(name)) {
    return SPOT_CACHE.get(name);
  }
  const [px, py] = POI[name];
  const r = nearestRoad(px, py);
  const d = Math.hypot(px - r.x, py - r.y) || 1;
  const [dx, dy] = [(px - r.x) / d, (py - r.y) / d];
  const out = Math.min(d, r.w / 2 + 1.3);
  let spot = null;
  for (const s of [0, 4, -4, 8, -8, 12, -12, 16]) {
    const [x, y] = freeSpot(r.x + dx * out + r.ux * s, r.y + dy * out + r.uy * s, 0.5);
    spot = {x, y, face: Math.atan2(dx, dy), ux: r.ux, uy: r.uy};
    if (givers.every(([gx, gy]) => Math.hypot(gx - x, gy - y) > 5)) {
      break;
    }
  }
  SPOT_CACHE.set(name, spot);
  return spot;
}

/**
 * A free spot near a point, a few metres either way along the road.
 * @param {!Object} s From spotFor().
 * @param {number} spread
 * @return {!Array<number>}
 */
function near(s, spread) {
  const k = (rand() * 2 - 1) * spread;
  return freeSpot(s.x + s.ux * k, s.y + s.uy * k, 0.45);
}

// Market stalls: where the vendor stands and where a customer does.
const STALLS = [];
// Woodpiles in the village for the peons.
let PILES = [];
// Gates: where a guard stands and which way he looks.
const GATES = [];
// Seats on benches by the club and the church, and at the camp fire.
const SEATS = {club: [], inn: [], church: [], camp: []};
// Tag playgrounds: the area and free points in it.
const PLAYS = {};
// The wheat field: free points in it.
let FIELD = [];
// Fishing spots: x, y, facing.
const FISH = {};
// The Horde camp: what is where.
const CAMP = {};

/**
 * The spot of a kind of prop nearest to a point.
 * @param {string} kind
 * @param {number} x
 * @param {number} y
 * @return {?Array<number>}
 */
function nearestProp(kind, x, y) {
  let best = null;
  let bd = Infinity;
  for (const p of SPOTS[kind] || []) {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/**
 * Up to n free points in a polygon, near a point.
 * @param {!Array<number>} poly
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @param {number} n
 * @return {!Array<!Array<number>>}
 */
function pointsIn(poly, cx, cy, r, n) {
  const out = [];
  for (let i = 0; i < n * 20 && out.length < n; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * r;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    if (pip(x, y, poly) && !blocked(x, y, 0.5)) {
      out.push([x, y]);
    }
  }
  return out;
}

/**
 * The area of a kind holding a point, or else the one nearest to it.
 * @param {string} kind
 * @param {number} x
 * @param {number} y
 * @return {?Object}
 */
function areaNear(kind, x, y) {
  let best = null;
  let bd = Infinity;
  for (const a of MAP.areas) {
    if (a.k !== kind) {
      continue;
    }
    if (pip(x, y, a.p)) {
      return a;
    }
    let mx = 0;
    let my = 0;
    for (let i = 0; i < a.p.length; i += 2) {
      mx += a.p[i];
      my += a.p[i + 1];
    }
    const d = Math.hypot(mx / (a.p.length / 2) - x, my / (a.p.length / 2) - y);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best;
}

/** Finds the stalls, woodpiles, gates, playgrounds, field, pond and camp. */
function survey() {
  for (const [x, y] of (SPOTS.stall || []).slice(0, 5)) {
    const r = nearestRoad(x, y);
    const d = Math.hypot(r.x - x, r.y - y) || 1;
    const [dx, dy] = [(r.x - x) / d, (r.y - y) / d];
    // behind the counter, beside the stock (the stall's +x is (dy, -dx))
    const [vx, vy] = [x - dx * 0.25 - dy * 0.6, y - dy * 0.25 + dx * 0.6];
    STALLS.push({x: vx, y: vy, face: Math.atan2(dx, dy), cx: x + dx * 2.3, cy: y + dy * 2.3, back: Math.atan2(-dx, -dy)});
  }
  const camp = CAMPS.slice().sort(
    (p, q) => Math.hypot(p[0] - SQUARE[0], p[1] - SQUARE[1]) - Math.hypot(q[0] - SQUARE[0], q[1] - SQUARE[1]),
  )[0];
  PILES = (SPOTS.woodpile || []).filter(
    ([x, y]) => Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 280 && (!camp || Math.hypot(x - camp[0], y - camp[1]) > 30),
  );
  for (const [x, y] of SPOTS.watchtower || []) {
    if (Math.hypot(x - SQUARE[0], y - SQUARE[1]) > 500) {
      continue;
    }
    const r = nearestRoad(x, y);
    const d = Math.hypot(r.x - x, r.y - y) || 1;
    const k = Math.max(0, d - r.w / 2 - 0.9) / d;
    const [gx, gy] = freeSpot(x + (r.x - x) * k, y + (r.y - y) * k, 0.45);
    // look out along the road, away from the village
    const s = (r.x - SQUARE[0]) * r.ux + (r.y - SQUARE[1]) * r.uy > 0 ? 1 : -1;
    GATES.push({x: gx, y: gy, face: Math.atan2(r.ux * s, r.uy * s)});
  }
  for (const [name, kind] of [
    ['kindergarten', 'school'],
    ['playground', 'play'],
  ]) {
    const [px, py] = POI[name];
    const area = areaNear(kind, px, py);
    if (area) {
      PLAYS[name] = {area: area.p, pts: pointsIn(area.p, px, py, 40, 60), it: null};
    }
  }
  const field = areaNear('farm', 955, 1040);
  FIELD = field ? pointsIn(field.p, 955, 1040, 45, 30) : [];
  findFishing();
  if (camp) {
    const fire = nearestProp('campfire', ...camp);
    const dummy = nearestProp('dummy', ...camp);
    const pile = nearestProp('woodpile', ...camp);
    CAMP.fire = fire;
    CAMP.train = dummy && facing(dummy, fire, 1.4);
    CAMP.chop = pile && facing(pile, fire, 1.7);
  }
}

/**
 * A free spot beside a thing, towards another point, facing the thing.
 * @param {!Array<number>} thing
 * @param {?Array<number>} toward
 * @param {number} d
 * @return {{x: number, y: number, face: number}}
 */
function facing(thing, toward, d) {
  const t = toward || [thing[0] + 1, thing[1]];
  const len = Math.hypot(t[0] - thing[0], t[1] - thing[1]) || 1;
  const [x, y] = freeSpot(thing[0] + ((t[0] - thing[0]) / len) * d, thing[1] + ((t[1] - thing[1]) / len) * d, 0.4);
  return {x, y, face: Math.atan2(thing[0] - x, thing[1] - y)};
}

/** The end of the dock and a spot on the shore of the village pond. */
function findFishing() {
  const boat = nearestProp('boat', ...POI.pond);
  if (boat) {
    // deck points stand above the ground; the end is the one nearest the boat
    let best = null;
    let bd = Infinity;
    let mx = 0;
    let my = 0;
    let n = 0;
    for (let dx = -14; dx <= 14; dx += 0.5) {
      for (let dy = -14; dy <= 14; dy += 0.5) {
        const x = boat[0] + dx;
        const y = boat[1] + dy;
        if (standAt(x, y) - groundAt(x, y) < 0.15) {
          continue;
        }
        mx += x;
        my += y;
        n++;
        const d = Math.hypot(dx, dy);
        if (d < bd) {
          bd = d;
          best = [x, y];
        }
      }
    }
    if (best) {
      // a step back from the very end, looking out along the dock
      const [cx, cy] = [mx / n, my / n];
      const len = Math.hypot(best[0] - cx, best[1] - cy) || 1;
      const [ux, uy] = [(best[0] - cx) / len, (best[1] - cy) / len];
      FISH.dock = {x: best[0] - ux * 0.6, y: best[1] - uy * 0.6, face: Math.atan2(ux, uy)};
    }
  }
  const [px, py] = POI.pond;
  for (let k = 0; k < 24; k++) {
    const a = 2.2 + (k / 24) * TAU;
    let d = 0;
    while (d < 80 && inWater(px + Math.cos(a) * d, py + Math.sin(a) * d)) {
      d += 0.5;
    }
    const x = px + Math.cos(a) * (d + 1.2);
    const y = py + Math.sin(a) * (d + 1.2);
    if (d > 2 && !blocked(x, y, 0.5) && (!FISH.dock || Math.hypot(x - FISH.dock.x, y - FISH.dock.y) > 12)) {
      FISH.shore = {x, y, face: Math.atan2(-Math.cos(a), -Math.sin(a))};
      break;
    }
  }
}

// ------------------------------------------------------------ furniture

/**
 * A beer table with two benches (a Bierzeltgarnitur), a bench with a back,
 * or a log to sit on; files where one sits.
 * @param {!Object} m Lists pos and col.
 * @param {string} kind table, bench or log
 * @param {number} x
 * @param {number} y
 * @param {number} ux Along it.
 * @param {number} uy
 * @param {!Array<!Object>} seats
 */
function furniture(m, kind, x, y, ux, uy, seats) {
  const nx = -uy;
  const ny = ux;
  const h = standAt(x, y);
  const p = (s, t, z) => [x + ux * s + nx * t, h + z, y + uy * s + ny * t];
  const wood = tone('#a07a4a');
  const dark = tone('#6a4a2a');
  const iron = tone('#7a7a78');
  const half = kind === 'log' ? 0.9 : kind === 'bench' ? 0.85 : 1.1;
  if (kind === 'log') {
    beam(m, p(-half, 0, 0.2), p(half, 0, 0.2), 0.38, dark);
    seats.push(seat(p(0, 0.1, 0), nx, ny));
    fileTrunk(x, y, 0.35);
    return;
  }
  const benches = kind === 'table' ? [-0.62, 0.62] : [0];
  for (const t of benches) {
    for (const k of [-0.07, 0.07]) {
      beam(m, p(-half, t + k, 0.44), p(half, t + k, 0.44), 0.13, wood);
    }
    for (const s of [-half + 0.15, half - 0.15]) {
      beam(m, p(s, t - 0.1, 0), p(s, t, 0.42), 0.04, iron);
      beam(m, p(s, t + 0.1, 0), p(s, t, 0.42), 0.04, iron);
    }
    // sit facing the table (or the bench's front)
    const out = kind === 'table' ? -Math.sign(t) : 1;
    for (const s of kind === 'table' ? [-0.55, 0.55] : [-0.4, 0.4]) {
      seats.push(seat(p(s, t, 0), nx * out, ny * out));
    }
  }
  if (kind === 'table') {
    // fill the benches face to face
    const [a, b, c, d] = seats.splice(-4);
    seats.push(a, c, b, d);
  }
  if (kind === 'bench') {
    for (const z of [0.68, 0.84]) {
      beam(m, p(-half, -0.18, z), p(half, -0.18, z), 0.1, wood);
    }
    for (const s of [-half + 0.1, half - 0.1]) {
      beam(m, p(s, -0.18, 0), p(s, -0.18, 0.9), 0.06, dark);
    }
    for (const s of [-0.5, 0.5]) {
      fileTrunk(x + ux * s, y + uy * s, 0.3);
    }
    return;
  }
  for (let k = -0.21; k <= 0.22; k += 0.105) {
    beam(m, p(-half, k, 0.76), p(half, k, 0.76), 0.105, wood);
  }
  for (const s of [-half + 0.2, half - 0.2]) {
    beam(m, p(s, -0.2, 0), p(s, 0.2, 0.74), 0.04, iron);
    beam(m, p(s, 0.2, 0), p(s, -0.2, 0.74), 0.04, iron);
  }
  for (const s of [-0.8, 0, 0.8]) {
    for (const t of [-0.62, 0, 0.62]) {
      fileTrunk(x + ux * s + nx * t, y + uy * s + ny * t, 0.4);
    }
  }
}

/**
 * A place to sit.
 * @param {!Array<number>} at Scene x, height, z.
 * @param {number} fx Which way the sitter looks.
 * @param {number} fy
 * @return {!Object}
 */
function seat(at, fx, fy) {
  return {x: at[0], y: at[2], face: Math.atan2(fx, fy), taken: null};
}

/**
 * Sets out beer tables by the club and the Grüner Baum, the bench by the
 * church and a log at the camp fire.
 * @param {!THREE.Scene} scene
 */
function furnish(scene) {
  const m = {pos: [], col: []};
  const club = spotFor('club');
  // along the road and a step back from it, so the benches stay off it
  const [tx, ty] = freeSpot(club.x + club.ux * 3 + Math.sin(club.face), club.y + club.uy * 3 + Math.cos(club.face), 1.5);
  furniture(m, 'table', tx, ty, club.ux, club.uy, SEATS.club);
  const inn = spotFor('inn');
  const [ix, iy] = freeSpot(inn.x - inn.ux * 4 + Math.sin(inn.face), inn.y - inn.uy * 4 + Math.cos(inn.face), 1.5);
  furniture(m, 'table', ix, iy, inn.ux, inn.uy, SEATS.inn);
  const church = spotFor('church');
  const [bx, by] = freeSpot(church.x - church.ux * 6, church.y - church.uy * 6, 1.1);
  // the back to the church, looking at the road
  const s = Math.sin(church.face) * -church.uy + Math.cos(church.face) * church.ux > 0 ? 1 : -1;
  furniture(m, 'bench', bx, by, -church.ux * s, -church.uy * s, SEATS.church);
  if (CAMP.fire) {
    const [fx, fy] = CAMP.fire;
    for (let k = 0; k < 8; k++) {
      const a = k * 0.8 + 0.4;
      const x = fx + Math.cos(a) * 2.3;
      const y = fy + Math.sin(a) * 2.3;
      if (!blocked(x, y, 0.9)) {
        // along the ring, looking in at the fire
        furniture(m, 'log', x, y, -Math.sin(a), Math.cos(a), SEATS.camp);
        SEATS.camp[SEATS.camp.length - 1].face = Math.atan2(fx - x, fy - y);
        break;
      }
    }
  }
  if (m.pos.length) {
    scene.add(meshOf(m));
  }
}

// ------------------------------------------------------------ people

const agents = [];

/** Adds the look of speech bubbles and the small name plates. */
function addStyle() {
  const style = document.createElement('style');
  style.textContent = `
    .amb-say {
      position: absolute; left: 0; top: 0; max-width: 210px; padding: 4px 9px 5px;
      background: rgba(12, 8, 4, 0.72); color: #fff8e8; border: 1px solid #c8a050;
      border-radius: 10px; font: 15px/1.2 Alegreya, Georgia, serif; text-align: center;
      white-space: normal; width: max-content; pointer-events: none;
      text-shadow: 0 1px 1px #000;
    }
    .amb-say::after {
      content: ''; position: absolute; left: 50%; bottom: -8px; margin-left: -7px;
      border: 7px solid transparent; border-top-color: #c8a050; border-bottom: 0;
    }
    .plate.amb b { font-size: 12px; color: #9fe57a; }
    .plate.amb small { font-size: 11px; }
    .plate.amb .mark { display: none; }
    #chat .say { color: #f4f0e8; }
  `;
  document.head.append(style);
}

/**
 * Makes somebody's model.
 * @param {!Object} def
 * @return {!Object}
 */
function makeModel(def) {
  switch (def.model) {
    case 'peon':
      return makePeon();
    case 'grunt':
      return makeGrunt();
    default:
      return makeVillager(LOOKS[def.look]);
  }
}

/**
 * Builds everything into the scene. Called after the props.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  buildRoads();
  givers = NPCS.map(d => freeSpot(...(d.at || POI[d.poi]), 1.5));
  survey();
  furnish(scene);
  addStyle();
  for (const def of CAST) {
    const model = makeModel(def);
    const a = {
      def,
      model,
      x: SQUARE[0],
      y: SQUARE[1],
      face: rand() * TAU,
      speed: 0,
      side: rand() < 0.5 ? 1 : -1,
      pace: def.job === 'patrol' ? 1.1 : def.model === 'peon' ? 1.5 : 1.25 + rand() * 0.2,
      path: [],
      wp: 0,
      best: Infinity,
      stuck: 0,
      mode: 'stay',
      left: rand() * 6,
      act: '',
      post: null,
      phase: 0,
      trip: Math.floor(rand() * 4),
      talk: null,
      chatIn: 5 + rand() * 20,
      sayIn: 10 + rand() * 30,
      helloIn: 0,
      waveT: 0,
      sayT: 0,
      bubble: null,
      plate: null,
      seat: null,
      dist: Infinity,
      then: null,
      faceTo: null,
      play: null,
      goal: null,
    };
    scene.add(model.root);
    agents.push(a);
    place(a);
  }
  addHens(scene);
  STATS.ms = Math.round(performance.now() - t0);
}

export const STATS = {};

/**
 * Puts somebody where they start: at their post or somewhere along their
 * rounds.
 * @param {!Object} a
 */
function place(a) {
  const def = a.def;
  switch (def.job) {
    case 'stroll':
      startAt(a, spotFor(placeName(pick(def.places))), 3);
      return;
    case 'farm': {
      const p = FIELD.length ? pick(FIELD) : [SQUARE[0], SQUARE[1]];
      [a.x, a.y] = p;
      return;
    }
    case 'haul':
      startAt(a, spotFor(placeName(pick(def.to))), 3);
      return;
    case 'vendor': {
      const s = STALLS[def.stall];
      setPost(a, s ? {x: s.x, y: s.y, face: s.face, act: '', hold: null} : null);
      return;
    }
    case 'stand': {
      const s = spotFor(def.at);
      const others = agents.filter(o => o !== a && o.def.job === 'stand' && o.def.at === def.at).length;
      const k = (others % 2 ? -1 : 1) * (0.9 + Math.floor(others / 2) * 1.8);
      const [x, y] = freeSpot(s.x + s.ux * k, s.y + s.uy * k, 0.45);
      setPost(a, {x, y, face: s.face + Math.PI, act: def.act || '', hold: def.hold || null});
      return;
    }
    case 'seat':
      takeSeat(a, SEATS[def.seat]);
      return;
    case 'guard': {
      const g = GATES[def.gate % Math.max(1, GATES.length)];
      setPost(a, g ? {...g, act: 'guard', hold: null} : null);
      return;
    }
    case 'patrol': {
      const g = GATES[def.gates[0] % Math.max(1, GATES.length)];
      startAt(a, g ? {x: g.x, y: g.y, ux: 1, uy: 0} : spotFor('church'), 2);
      a.act = 'guard';
      return;
    }
    case 'kids': {
      const p = PLAYS[def.area];
      if (!p || !p.pts.length) {
        setPost(a, null);
        return;
      }
      [a.x, a.y] = pick(p.pts);
      a.play = p;
      p.it = p.it || a;
      return;
    }
    case 'fish': {
      const f = FISH[def.where];
      setPost(a, f ? {...f, act: 'fish', hold: 'rod'} : null);
      return;
    }
    case 'camp':
      placeCamp(a);
      return;
  }
}

/**
 * Puts somebody at a spot, a little to one side.
 * @param {!Object} a
 * @param {!Object} s x, y, ux, uy
 * @param {number} spread
 */
function startAt(a, s, spread) {
  [a.x, a.y] = near(s, spread);
}

/**
 * Gives somebody a fixed post; with none, they stand on the square.
 * @param {!Object} a
 * @param {?Object} post x, y, face, act, hold
 */
function setPost(a, post) {
  if (!post) {
    const [x, y] = freeSpot(SQUARE[0] + rand() * 10 - 5, SQUARE[1] + rand() * 10 - 5, 0.5);
    post = {x, y, face: rand() * TAU, act: '', hold: null};
  }
  a.post = post;
  a.fixed = ['vendor', 'seat', 'fish', 'guard', 'camp'].includes(a.def.job);
  a.x = post.x;
  a.y = post.y;
  a.face = post.face;
  arrive(a, {secs: 20 + rand() * 30, act: post.act, hold: post.hold ?? a.def.hold ?? null, face: post.face});
}

/**
 * Sits somebody on the first free seat of a row, or stands them nearby.
 * @param {!Object} a
 * @param {!Array<!Object>} row
 */
function takeSeat(a, row) {
  const s = row.find(t => !t.taken);
  if (!s) {
    setPost(a, null);
    return;
  }
  s.taken = a;
  a.seat = s;
  a.model.seat = a.def.model === 'peon' ? 0.42 : 0.48;
  setPost(a, {x: s.x, y: s.y, face: s.face, act: 'sit', hold: a.def.hold || null});
}

/**
 * Puts a camp dweller at their task.
 * @param {!Object} a
 */
function placeCamp(a) {
  switch (a.def.role) {
    case 'train':
      setPost(a, CAMP.train ? {...CAMP.train, act: 'chop', hold: null} : null);
      return;
    case 'chop':
      setPost(a, CAMP.chop ? {...CAMP.chop, act: 'chop', hold: 'axe'} : null);
      return;
    case 'sit':
      takeSeat(a, SEATS.camp);
      return;
    default: {
      if (!CAMP.fire) {
        setPost(a, null);
        return;
      }
      const f = facing(CAMP.fire, [CAMP.fire[0] - 1, CAMP.fire[1] + 0.5], 2.0);
      setPost(a, {...f, act: '', hold: 'mug'});
    }
  }
}

/**
 * A place name made real: 'market' is any stall, or the church without.
 * @param {string} name
 * @return {string}
 */
function placeName(name) {
  return name === 'market' ? 'church' : name;
}

/**
 * Where to stand at a place, picked anew each visit.
 * @param {string} name
 * @return {!Object} x, y, face
 */
function standAtPlace(name) {
  if (name === 'market' && STALLS.length) {
    const s = pick(STALLS);
    const [x, y] = freeSpot(s.cx + rand() * 2 - 1, s.cy + rand() * 2 - 1, 0.45);
    return {x, y, face: s.back};
  }
  const s = spotFor(placeName(name));
  const [x, y] = near(s, 3);
  return {x, y, face: s.face};
}

/**
 * Starts a walk: what to hold and do on the way, and once there.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {!Object} way act, hold on the way
 * @param {!Object} there secs, act, hold, face, seat
 */
function go(a, x, y, way, there) {
  // never stop on a quest giver's spot
  for (const [gx, gy] of givers) {
    const d = Math.hypot(x - gx, y - gy);
    if (d < 1.8) {
      [x, y] = freeSpot(gx + ((x - gx) / (d || 1)) * 1.8, gy + ((y - gy) / (d || 1)) * 1.8, 0.45);
    }
  }
  a.mode = 'walk';
  a.act = way.act || '';
  hold(a.model, way.hold || null);
  a.then = there;
  route(a, x, y);
}

/**
 * Stops somebody to stay a while.
 * @param {!Object} a
 * @param {!Object} there secs, act, hold, face, seat
 */
function arrive(a, there) {
  a.mode = 'stay';
  a.speed = 0;
  a.left = there.secs;
  a.act = there.act || '';
  a.faceTo = there.face ?? null;
  hold(a.model, there.hold || null);
  if (there.seat) {
    // sit down properly on the bench
    a.x = there.seat.x;
    a.y = there.seat.y;
  }
}

/**
 * Decides what somebody does next when the walk or the stay is over.
 * @param {!Object} a
 */
function plan(a) {
  switch (a.def.job) {
    case 'stroll':
      planStroll(a);
      return;
    case 'haul':
      planHaul(a);
      return;
    case 'patrol':
      planPatrol(a);
      return;
    case 'farm':
      planFarm(a);
      return;
    default:
      planPost(a);
  }
}

/**
 * Off to the next place, and every other trip home.
 * @param {!Object} a
 */
function planStroll(a) {
  const def = a.def;
  if (a.seat) {
    a.seat.taken = null;
    a.seat = null;
  }
  a.trip++;
  const home = def.home && a.trip % 2 === 0;
  let name = home ? def.home : pick(def.places);
  if (name === a.last && !home) {
    name = pick(def.places);
  }
  a.last = name;
  const there = {
    secs: (home ? 25 : 8) + rand() * (home ? 35 : 18),
    act: home ? def.homeAct : '',
    hold: home ? def.homeHold || def.hold : def.hold,
  };
  // at the club, sit at the beer table if there is room
  const s = name === 'club' && SEATS.club.find(t => !t.taken);
  if (s) {
    s.taken = a;
    a.seat = s;
    a.model.seat = 0.48;
    // walk up behind the bench, then sit down on it
    go(
      a,
      s.x - Math.sin(s.face) * 0.9,
      s.y - Math.cos(s.face) * 0.9,
      {hold: def.hold},
      {...there, act: 'sit', hold: 'mug', face: s.face, seat: s, secs: 30 + rand() * 40},
    );
    return;
  }
  const p = standAtPlace(name);
  go(a, p.x, p.y, {hold: def.hold}, {...there, face: p.face});
}

/**
 * Work at the pile, carry the load over, and back again.
 * @param {!Object} a
 */
function planHaul(a) {
  const def = a.def;
  a.phase = 1 - a.phase;
  if (a.phase === 1) {
    const to = pick(def.to);
    let from;
    if (def.from === 'woodpile' && PILES.length) {
      // a woodpile near where the wood goes, not always the same
      const dest = to === 'market' ? {x: SQUARE[0], y: SQUARE[1]} : spotFor(to);
      const piles = PILES.slice().sort((p, q) => Math.hypot(p[0] - dest.x, p[1] - dest.y) - Math.hypot(q[0] - dest.x, q[1] - dest.y));
      const pile = pick(piles.slice(0, 3));
      from = facing(pile, [pile[0] + rand() * 2 - 1, pile[1] + rand() * 2 - 1], 1.7);
    } else {
      from = standAtPlace(def.from === 'woodpile' ? 'church' : def.from);
    }
    a.dest = to;
    go(
      a,
      from.x,
      from.y,
      {hold: def.tool || null},
      {secs: def.work ? 6 + rand() * 6 : 2, act: def.work, hold: def.tool || null, face: from.face},
    );
    return;
  }
  const p = standAtPlace(a.dest);
  go(a, p.x, p.y, {act: 'carry', hold: def.load}, {secs: 2.5, act: '', hold: null, face: p.face});
}

/**
 * A guard walks from gate to square to gate and looks about at each.
 * @param {!Object} a
 */
function planPatrol(a) {
  a.phase = (a.phase + 1) % 4;
  const g = GATES[a.def.gates[a.phase >> 1] % Math.max(1, GATES.length)];
  const p = a.phase % 2 || !g ? standAtPlace('market') : g;
  go(a, p.x, p.y, {act: 'guard'}, {secs: 6 + rand() * 8, act: 'guard', face: p.face});
}

/**
 * The farmer moves on along the field and works a while.
 * @param {!Object} a
 */
function planFarm(a) {
  if (!FIELD.length) {
    planPost(a);
    return;
  }
  const [x, y] = pick(FIELD);
  const work = a.def.hold === 'pitchfork';
  a.pace = 0.9;
  go(a, x, y, {hold: a.def.hold}, {secs: 8 + rand() * 10, act: work ? 'dig' : '', hold: a.def.hold, face: rand() * TAU});
}

/**
 * Back to the post if pushed off it, and stay on.
 * @param {!Object} a
 */
function planPost(a) {
  const p = a.post;
  if (!p) {
    arrive(a, {secs: 30, act: '', hold: a.def.hold});
    return;
  }
  const there = {secs: 20 + rand() * 30, act: p.act, hold: p.hold ?? a.def.hold ?? null, face: p.face, seat: a.seat};
  if (Math.hypot(a.x - p.x, a.y - p.y) > 0.6 && !a.seat) {
    go(a, p.x, p.y, {act: p.act === 'guard' ? 'guard' : '', hold: there.hold}, there);
    return;
  }
  arrive(a, there);
}

// ------------------------------------------------------------ Michi's hens

const hens = [];

/**
 * Michi's hens peck about by his house in the Schulstraße; Berta, the
 * bold one, wanders further.
 * @param {!THREE.Scene} scene
 */
function addHens(scene) {
  const [px, py] = POI.schul22;
  const [hx, hy] = freeSpot(px, py, 1.5);
  for (let i = 0; i < 6; i++) {
    const model = makeCritter('hen');
    scene.add(model.root);
    const r = i === 0 ? 25 : 6;
    const [x, y] = freeSpot(hx + rand() * 4 - 2, hy + rand() * 4 - 2, 0.3);
    hens.push({model, x, y, hx, hy, r, gx: x, gy: y, wait: rand() * 4, flee: 0, face: rand() * TAU, speed: 0, dist: Infinity});
  }
}

/**
 * Hens wander about their yard, peck, and flap off from the hero.
 * @param {number} dt
 * @param {!Object} me
 * @param {!THREE.Camera} camera
 */
function moveHens(dt, me, camera) {
  for (const h of hens) {
    h.dist = Math.hypot(h.x - me.x, h.y - me.y);
    const show = h.dist < SHOW;
    h.model.root.visible = show;
    if (!show) {
      continue;
    }
    h.speed = 0;
    if (h.dist < 2.5 && h.flee <= 0) {
      const a = Math.atan2(h.x - me.x, h.y - me.y) + rand() - 0.5;
      [h.gx, h.gy] = [h.x + Math.sin(a) * 4, h.y + Math.cos(a) * 4];
      h.flee = 1.2;
    }
    const pace = h.flee > 0 ? 2.3 : 0.6;
    h.flee -= dt;
    if (h.flee <= 0 && (h.wait -= dt) > 0) {
      // peck where she stands
    } else if (Math.hypot(h.gx - h.x, h.gy - h.y) < 0.2) {
      const a = rand() * TAU;
      const d = rand() * h.r;
      [h.gx, h.gy] = [h.hx + Math.cos(a) * d, h.hy + Math.sin(a) * d];
      h.wait = 1 + rand() * 5;
    } else {
      const dx = h.gx - h.x;
      const dy = h.gy - h.y;
      const d = Math.hypot(dx, dy);
      const s = Math.min(d, pace * dt);
      [h.x, h.y] = pushOut(h.x + (dx / d) * s, h.y + (dy / d) * s, 0.2);
      h.face = Math.atan2(dx, dy);
      h.speed = pace;
      if (s < pace * dt * 0.5) {
        // walked into something: pick another spot
        [h.gx, h.gy] = [h.x, h.y];
      }
    }
    lod(h.model, Math.hypot(h.x - camera.position.x, h.y - camera.position.z));
    h.model.root.position.set(h.x, standAt(h.x, h.y), h.y);
    h.model.root.rotation.y = h.face;
    animate(h.model, dt, h.speed);
  }
}

// ------------------------------------------------------------ moving

/**
 * Turns somebody a little towards a heading.
 * @param {!Object} a
 * @param {number} want
 * @param {number} dt
 */
function turn(a, want, dt) {
  const d = Math.atan2(Math.sin(want - a.face), Math.cos(want - a.face));
  a.face += d * Math.min(1, dt * 6);
}

/**
 * Walks along the path. Gives up on a waypoint that cannot be reached.
 * @param {!Object} a
 * @param {number} dt
 * @return {boolean} Whether the walk is over.
 */
function step(a, dt) {
  const tx = a.path[a.wp * 2];
  const ty = a.path[a.wp * 2 + 1];
  const dx = tx - a.x;
  const dy = ty - a.y;
  const d = Math.hypot(dx, dy);
  const last = a.wp * 2 + 2 >= a.path.length;
  if (d < (last ? 0.35 : 1.2)) {
    if (last) {
      return true;
    }
    a.wp++;
    a.best = Infinity;
    a.stuck = 0;
    return false;
  }
  // slow down near the end, as people do
  const pace = a.pace * (last ? Math.min(1, 0.4 + d / 3) : 1);
  const s = Math.min(d, pace * dt);
  a.x += (dx / d) * s;
  a.y += (dy / d) * s;
  a.speed = pace;
  turn(a, Math.atan2(dx, dy), dt);
  if (d < a.best - 0.3) {
    a.best = d;
    a.stuck = 0;
  } else if ((a.stuck += dt) > 3) {
    if (last) {
      return true;
    }
    a.wp++;
    a.best = Infinity;
    a.stuck = 0;
  }
  return false;
}

/**
 * Keeps somebody near out of the others' way and out of the hero's.
 * @param {!Object} a
 * @param {!Array<!Object>} close Everybody near the hero.
 * @param {!Object} me
 */
function avoid(a, close, me) {
  // seated, working, selling and guarding people stay put
  if (a.mode === 'stay' && (a.fixed || (a.act && a.act !== 'mug' && a.act !== 'basket'))) {
    return;
  }
  for (const o of close) {
    if (o !== a) {
      shove(a, o.x, o.y, o.mode === 'walk' ? 0.75 : 0.9, 0.5);
    }
  }
  // step aside for the hero
  shove(a, me.x, me.y, 1.25, 1);
}

/**
 * Moves somebody out of a circle, sideways if a wall is behind them.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} k How much of the overlap to undo.
 */
function shove(a, x, y, r, k) {
  const dx = a.x - x;
  const dy = a.y - y;
  const d = Math.hypot(dx, dy);
  if (d >= r || d < 1e-4) {
    return;
  }
  const s = ((r - d) * k) / d;
  if (blocked(a.x + dx * s, a.y + dy * s, 0.3)) {
    if (!blocked(a.x - dy * s, a.y + dx * s, 0.3)) {
      a.x -= dy * s;
      a.y += dx * s;
    }
    return;
  }
  a.x += dx * s;
  a.y += dy * s;
}

/**
 * A kid plays tag: whoever is it chases the nearest, the others run off
 * when it comes close, else they potter about.
 * @param {!Object} a
 * @param {number} dt
 */
function playTag(a, dt) {
  const p = a.play;
  a.speed = 0;
  if (a.left > 0) {
    a.left -= dt;
    return;
  }
  a.act = '';
  if (p.it === a) {
    let prey = null;
    for (const o of agents) {
      if (o.play === p && o !== a && (!prey || dist(o, a) < dist(prey, a))) {
        prey = o;
      }
    }
    if (!prey) {
      return;
    }
    if (dist(prey, a) < 0.75) {
      p.it = prey;
      prey.left = 2.2;
      prey.act = '';
      a.left = 0.6;
      a.goal = null;
      if (a.dist < 30) {
        say(a, pick(['Hab di!', 'Du bist!', 'Ätsch!']));
        say(prey, pick(['Menno!', 'Gar net wahr!', 'Na wart!']));
      }
      return;
    }
    run(a, prey.x, prey.y, 3.0, dt);
    return;
  }
  const it = p.it;
  if (it && it.left <= 0 && dist(it, a) < 6) {
    // run to whichever of a few spots lies furthest from it
    if (!a.goal || a.fleeing !== it || Math.hypot(a.goal[0] - a.x, a.goal[1] - a.y) < 1) {
      let best = null;
      for (let i = 0; i < 6; i++) {
        const q = reachable(a, p.pts);
        if (!best || Math.hypot(q[0] - it.x, q[1] - it.y) > Math.hypot(best[0] - it.x, best[1] - it.y)) {
          best = q;
        }
      }
      a.goal = best;
      a.fleeing = it;
    }
    run(a, a.goal[0], a.goal[1], 2.7, dt);
    return;
  }
  a.fleeing = null;
  if (!a.goal || Math.hypot(a.goal[0] - a.x, a.goal[1] - a.y) < 0.5) {
    a.goal = reachable(a, p.pts);
    a.left = rand() * 3;
    if (rand() < 0.3) {
      a.act = 'cheer';
      a.left = 1.5;
    }
    return;
  }
  run(a, a.goal[0], a.goal[1], 1.4, dt);
}

/**
 * A point a kid can run to straight, or any if none of a few tried is.
 * @param {!Object} a
 * @param {!Array<!Array<number>>} pts
 * @return {!Array<number>}
 */
function reachable(a, pts) {
  for (let i = 0; i < 5; i++) {
    const q = pick(pts);
    if (clear(a.x, a.y, q[0], q[1])) {
      return q;
    }
  }
  return pick(pts);
}

/**
 * Runs straight at a point, staying in the play area.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {number} pace
 * @param {number} dt
 */
function run(a, x, y, pace, dt) {
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) {
    return;
  }
  const s = Math.min(d, pace * dt);
  const nx = a.x + (dx / d) * s;
  const ny = a.y + (dy / d) * s;
  // (a kid pushed outside may run back in)
  if (pip(nx, ny, a.play.area) || !pip(a.x, a.y, a.play.area)) {
    a.x = nx;
    a.y = ny;
  } else {
    a.goal = reachable(a, a.play.pts);
  }
  a.speed = pace;
  turn(a, Math.atan2(dx, dy), dt);
  // run into a wall for a while: go somewhere else
  if ((a.stuck += dt) > 3) {
    if (Math.hypot(a.x - a.sx, a.y - a.sy) < 1) {
      a.goal = reachable(a, a.play.pts);
    }
    [a.sx, a.sy, a.stuck] = [a.x, a.y, 0];
  }
}

/**
 * Walking, staying, and what comes next.
 * @param {!Object} a
 * @param {number} dt
 */
function think(a, dt) {
  if (a.play) {
    playTag(a, dt);
    return;
  }
  a.speed = 0;
  if (a.mode === 'walk') {
    if (step(a, dt)) {
      arrive(a, a.then || {secs: 5});
    }
    return;
  }
  if (a.talk) {
    return;
  }
  a.left -= dt;
  if (a.left <= 0) {
    plan(a);
  }
}

// ------------------------------------------------------------ talking

/**
 * Who talks how with whom: the pool of conversations for two, or none.
 * @param {!Object} a
 * @param {!Object} b
 * @return {?Array<!Array<string>>}
 */
function chatPool(a, b) {
  const ga = a.def.group;
  const gb = b.def.group;
  const human = g => g === 'villager' || g === 'club' || g === 'worker';
  const orc = g => g === 'peon' || g === 'grunt' || g === 'troll';
  if (ga === 'club' && gb === 'club') {
    return CHATS.club;
  }
  if (ga === 'worker' && gb === 'worker') {
    return CHATS.worker;
  }
  if (ga === 'peon' && gb === 'peon') {
    return CHATS.peon;
  }
  if (human(ga) && human(gb)) {
    return CHATS.villager;
  }
  if (orc(ga) && orc(gb)) {
    return CHATS.orc;
  }
  return null;
}

/**
 * Pairs up people standing about near the hero for a chat.
 * @param {!Array<!Object>} close
 */
function startChats(close) {
  for (const a of close) {
    if (a.mode === 'walk' && a.chatIn <= 0 && a.dist < 30) {
      greetPassing(a, close);
      continue;
    }
    if (a.talk || a.mode !== 'stay' || a.chatIn > 0 || a.play || a.dist > 40) {
      continue;
    }
    for (const b of close) {
      if (b === a || b.talk || b.mode !== 'stay' || b.play || dist(a, b) > 4.5) {
        continue;
      }
      const pool = chatPool(a, b);
      if (!pool) {
        continue;
      }
      const lines = pick(pool);
      a.talk = {other: b, lines, i: 0, t: 0.3};
      b.talk = {other: a};
      a.left = Math.max(a.left, lines.length * 3.4 + 1);
      b.left = Math.max(b.left, lines.length * 3.4 + 1);
      break;
    }
    a.chatIn = 25 + rand() * 30;
  }
}

/**
 * Two villagers passing each other say hello without stopping.
 * @param {!Object} a Walking.
 * @param {!Array<!Object>} close
 */
function greetPassing(a, close) {
  for (const b of close) {
    if (b === a || b.mode !== 'walk' || b.chatIn > 0 || dist(a, b) > 2.5) {
      continue;
    }
    const pool = chatPool(a, b);
    if (pool !== CHATS.villager && pool !== CHATS.club) {
      continue;
    }
    say(a, pick(PASSING));
    a.chatIn = b.chatIn = 40 + rand() * 30;
    b.passReply = 1.2;
    b.replyTo = true;
    return;
  }
}

// What villagers say passing each other.
const PASSING = ['Servus!', 'Grüß Gott!', 'Griaß di!', 'Ade!', 'Na?', "Servus, wie geht's?"];

/**
 * Says the next line of a conversation when it is time.
 * @param {!Object} a The one who started it.
 * @param {number} dt
 */
function chatOn(a, dt) {
  const t = a.talk;
  const b = t.other;
  if ((t.t -= dt) > 0) {
    return;
  }
  if (t.i >= t.lines.length) {
    a.talk = null;
    b.talk = null;
    a.chatIn = b.chatIn = 30 + rand() * 30;
    return;
  }
  const who = t.i % 2 ? b : a;
  say(who, t.lines[t.i]);
  if (!who.act) {
    strike(who.model);
  }
  t.i++;
  t.t = 3.4;
}

/**
 * Shows a speech bubble over somebody.
 * @param {!Object} a
 * @param {string} text
 */
function say(a, text) {
  if (!a.bubble) {
    a.bubble = document.createElement('div');
    a.bubble.className = 'amb-say';
    a.bubble.style.display = 'none';
    document.getElementById('plates').append(a.bubble);
  }
  a.bubble.textContent = text;
  a.sayT = 2.5 + text.length * 0.05;
}

let helloGap = 0;

/**
 * Lines said alone, calls at the market, and hellos for the hero.
 * @param {!Object} a
 * @param {number} dt
 * @param {!Object} me
 */
function chatter(a, dt, me) {
  a.sayIn -= dt;
  a.helloIn -= dt;
  a.waveT -= dt;
  a.attend = (a.attend || 0) - dt;
  if (a.replyTo && (a.passReply -= dt) <= 0) {
    a.replyTo = false;
    say(a, pick(PASSING));
  }
  if (a.talk) {
    return;
  }
  const def = a.def;
  if (a.dist < 5 && a.helloIn <= 0 && helloGap <= 0 && !me.dead) {
    say(a, pick(HELLO[def.group] || HELLO.villager).replace('{name}', me.name));
    a.helloIn = 60 + rand() * 60;
    a.sayIn = Math.max(a.sayIn, 8);
    helloGap = 2.5;
    if (a.act === '' || a.act === 'basket') {
      a.waveT = 1.8;
    }
    return;
  }
  if (a.sayIn > 0 || a.play) {
    return;
  }
  if (def.job === 'vendor' && a.dist < 30) {
    say(a, pick(CALLS[def.stall % CALLS.length]));
    strike(a.model);
    a.sayIn = 10 + rand() * 12;
    return;
  }
  if (a.dist < 18) {
    say(a, pick(def.says && rand() < 0.7 ? def.says : SAY[def.group] || SAY.villager));
  }
  a.sayIn = 40 + rand() * 40;
}

const ray = new THREE.Raycaster();
let pressed = null;
let listening = false;

/**
 * Listens for clicks on people: clicked, they turn, wave and say something.
 * The game's own click handler sees nothing there and carries on.
 * @param {!HTMLCanvasElement} canvas
 * @param {!THREE.Camera} camera
 * @param {!Object} me
 */
function listen(canvas, camera, me) {
  canvas.addEventListener('pointerdown', e => (pressed = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', e => {
    if (!pressed || Math.abs(e.clientX - pressed[0]) + Math.abs(e.clientY - pressed[1]) > 6) {
      return;
    }
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const close = agents.filter(a => a.dist < 40 && a.model.root.visible);
    const hit = ray.intersectObjects(
      close.map(a => a.model.root),
      true,
    )[0];
    const a = hit && close.find(o => hit.object === o.model.mesh || hit.object === o.model.held);
    if (!a || a.talk) {
      return;
    }
    const def = a.def;
    const lines = def.says && rand() < 0.6 ? def.says : HELLO[def.group] || HELLO.villager;
    say(a, pick(lines).replace('{name}', me.name));
    a.attend = 5;
    a.sayIn = Math.max(a.sayIn, 10);
    if (a.mode === 'stay' && (a.act === '' || a.act === 'mug' || a.act === 'basket')) {
      a.waveT = 1.6;
    }
  });
}

// ------------------------------------------------------------ drawing

const v3 = new THREE.Vector3();

/**
 * Where a point above somebody lands on the screen, or null off it.
 * @param {!Object} a
 * @param {number} up
 * @param {!THREE.Camera} camera
 * @return {?Array<number>}
 */
function screenAt(a, up, camera) {
  v3.set(a.x, standAt(a.x, a.y) + up, a.y).project(camera);
  if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) {
    return null;
  }
  return [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight];
}

/**
 * Faces somebody standing about the right way: towards whoever they talk
 * to, the hero when he comes close, or as their post says.
 * @param {!Object} a
 * @param {!Object} me
 * @param {number} dt
 */
function look(a, me, dt) {
  if (a.mode !== 'stay' || a.play) {
    return;
  }
  const free = a.act === '' || a.act === 'mug' || a.act === 'basket';
  const other = a.talk && a.talk.other;
  if (other && free) {
    turn(a, Math.atan2(other.x - a.x, other.y - a.y), dt * 0.6);
  } else if ((a.dist < 4 || a.attend > 0) && free) {
    turn(a, Math.atan2(me.x - a.x, me.y - a.y), dt * 0.6);
  } else if (a.faceTo !== null) {
    turn(a, a.faceTo, dt * 0.5);
  }
}

/**
 * Poses and places somebody's model, plate and bubble.
 * @param {!Object} a
 * @param {number} dt
 * @param {!THREE.Camera} camera
 */
function draw(a, dt, camera) {
  const m = a.model;
  const show = a.dist < SHOW;
  m.root.visible = show;
  const height = m.height * m.root.scale.y;
  const talking = a.bubble && a.sayT > 0;
  if (a.bubble) {
    a.sayT -= dt;
    const at = show && talking && a.dist < BUBBLE ? screenAt(a, height + 0.25, camera) : null;
    a.bubble.style.display = at ? '' : 'none';
    if (at) {
      a.bubble.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
    }
  }
  if (a.dist < PLATE && !a.plate) {
    const def = a.def;
    a.plate = hud.plate(def.name || def.title, 'npc amb', def.name ? def.title || '' : '');
  }
  if (a.plate) {
    hud.place(a.plate, show && a.dist < PLATE && !talking ? screenAt(a, height, camera) : null);
  }
  if (!show) {
    return;
  }
  lod(m, Math.hypot(a.x - camera.position.x, a.y - camera.position.z));
  // the sun's shadow map only reaches so far round the hero
  m.mesh.castShadow = a.dist < 60;
  m.root.position.set(a.x, standAt(a.x, a.y), a.y);
  m.root.rotation.y = a.face;
  m.act = a.waveT > 0 ? (a.def.group === 'kid' ? 'cheer' : 'wave') : a.act;
  animate(m, dt, a.speed);
}

/**
 * Called every frame.
 * @param {number} dt Seconds since the last frame.
 */
export function update(dt) {
  const wow = window.wow;
  if (!wow || !agents.length) {
    return;
  }
  const me = wow.me;
  if (!listening) {
    listening = true;
    listen(wow.renderer.domElement, wow.camera, me);
  }
  const close = [];
  for (const a of agents) {
    a.dist = Math.hypot(a.x - me.x, a.y - me.y);
    if (a.dist < NEAR) {
      close.push(a);
    }
  }
  for (const a of agents) {
    think(a, dt);
    a.chatIn -= dt;
  }
  for (const a of close) {
    avoid(a, close, me);
  }
  // the drivers stop for whoever walks
  BLOCKERS.length = 0;
  for (const a of agents) {
    if (a.dist < SHOW && (a.mode === 'walk' || a.play)) {
      // round the quest givers, out of houses, trunks and props (twice, for
      // where they crowd)
      for (const n of wow.npcs) {
        shove(a, n.x, n.y, 1.2, 1);
      }
      [a.x, a.y] = pushOut(...pushOut(a.x, a.y, 0.35), 0.35);
      BLOCKERS.push(a);
    }
  }
  helloGap -= dt;
  moveHens(dt, me, wow.camera);
  startChats(close);
  for (const a of agents) {
    if (a.talk && a.talk.lines) {
      chatOn(a, dt);
    }
    if (a.dist < 40) {
      chatter(a, dt, me);
      look(a, me, dt);
    }
    draw(a, dt, wow.camera);
  }
}

// for tools and tests
export const AMBIENT = {agents, hens, GATES, STALLS, SEATS, PLAYS, FISH, CAMP, FIELD: () => FIELD, spotFor};
