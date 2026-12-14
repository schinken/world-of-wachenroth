import {MAP} from '../../map.js';
import {CAMPS, SPOTS, standAt} from '../props/props.js';
import {NPCS} from '../data/npcs.js';
import {POI, blocked, freeSpot, groundAt, inWater, pip} from '../world.js';
import {TAU, rand} from './common.js';
import {nearestRoad} from './roads.js';

// the square between church and town hall
export const SQUARE = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];

// Quest givers' spots, worked out as rendering/entities.js does.
export let givers = [];
const SPOT_CACHE = new Map();

/**
 * A place to stand at a point of interest: off the road in front of it, a
 * little away from any quest giver.
 * @param {string} name
 * @return {{x: number, y: number, face: number, ux: number, uy: number}}
 */
export function spotFor(name) {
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
export function near(s, spread) {
  const k = (rand() * 2 - 1) * spread;
  return freeSpot(s.x + s.ux * k, s.y + s.uy * k, 0.45);
}

// Market stalls: where the vendor stands and where a customer does.
export const STALLS = [];
// Woodpiles in the village for the peons.
export let PILES = [];
// Gates: where a guard stands and which way he looks.
export const GATES = [];
// Seats on benches by the club and the church, and at the camp fire.
export const SEATS = {club: [], inn: [], church: [], camp: []};
// Tag playgrounds: the area and free points in it.
export const PLAYS = {};
// The wheat field: free points in it.
export let FIELD = [];
// Fishing spots: x, y, facing.
export const FISH = {};
// The Horde camp: what is where.
export const CAMP = {};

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
export function survey() {
  givers = NPCS.map(d => freeSpot(...(d.at || POI[d.poi]), 1.5));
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
export function facing(thing, toward, d) {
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
