import {MAP} from '../../map.js';
import {circles, tow} from '../game/driving.js';
import {LODS as PROP_LODS} from '../props/props.js';
import {NPCS} from '../data/npcs.js';
import {POI, blocked, fileTrunk, freeSpot, rng, unfileTrunk} from '../world.js';
import {make, spec} from './fleet.js';
import {FIELD_ROADS, ROADS_DRIVEN, TOWN_ROADS, drive, isJunction, laneOffset, nearestRoad, shuttle} from './routes.js';
import {CAR_COLORS} from './vehicle-models.js';

const N = MAP.nodes;
const TAU = Math.PI * 2;

// Circles taken by parked machines and quest givers: x, y, r.
const TAKEN = [];

/**
 * Whether a machine fits there: no house, trunk, pond, door, prop, quest
 * giver or other machine in the way.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {!Object} m
 * @return {boolean}
 */
function fits(x, y, a, m) {
  for (const [cx, cy, r] of circles(x, y, a, m)) {
    if (blocked(cx, cy, r)) {
      return false;
    }
    if (TAKEN.some(([tx, ty, tr]) => Math.hypot(tx - cx, ty - cy) < tr + r)) {
      return false;
    }
    // clear of the lanes the drivers keep to, of props and fences
    if (near(LANES, cx, cy, r) || near(PROPS, cx, cy, r) || near(FENCES, cx, cy, r)) {
      return false;
    }
  }
  return true;
}

// Props a machine may stand on.
const LOOSE = ['pebbles', 'mushrooms', 'spot'];

// What a parked machine keeps clear of, by cells of 16 m: segments x0, y0,
// x1, y1 and how far each reaches out. Palisades and hedges (bushy), the
// lanes of the roads the drivers use, and the props.
const FENCES = new Map();
const LANES = new Map();
const PROPS = new Map();
for (const [lines, pad] of [
  [MAP.fences, 0.3],
  [MAP.hedges, 1.3],
]) {
  for (const line of lines) {
    for (let i = 2; i < line.length; i += 2) {
      file(FENCES, [...line.slice(i - 2, i + 2), pad]);
    }
  }
}

/**
 * Files a segment in the cells it runs through.
 * @param {!Map<number, !Array>} grid
 * @param {!Array<number>} seg x0, y0, x1, y1, reach.
 */
function file(grid, seg) {
  for (let cx = Math.floor(Math.min(seg[0], seg[2]) / 16); cx <= Math.floor(Math.max(seg[0], seg[2]) / 16); cx++) {
    for (let cy = Math.floor(Math.min(seg[1], seg[3]) / 16); cy <= Math.floor(Math.max(seg[1], seg[3]) / 16); cy++) {
      const k = cx * 4096 + cy;
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(seg);
    }
  }
}

/**
 * Whether a circle touches any segment of a grid, with its reach.
 * @param {!Map<number, !Array>} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
function near(grid, x, y, r) {
  // ponytail: no segment reaches out more than 4 m
  const reach = r + 4;
  for (let cx = Math.floor((x - reach) / 16); cx <= Math.floor((x + reach) / 16); cx++) {
    for (let cy = Math.floor((y - reach) / 16); cy <= Math.floor((y + reach) / 16); cy++) {
      for (const [x0, y0, x1, y1, pad] of grid.get(cx * 4096 + cy) || []) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x0 + dx * t - x, y0 + dy * t - y) < r + pad) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Files the lanes and the props, once the props stand.
 */
function fileObstacles() {
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    if (ROADS_DRIVEN.includes(MAP.roads[road].t)) {
      file(LANES, [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1], laneOffset(w) + 1.8]);
    }
  }
  for (const l of PROP_LODS) {
    if (l.r < 6 && !LOOSE.includes(l.name)) {
      file(PROPS, [l.x, l.z, l.x, l.z, l.r * 0.7]);
    }
  }
}

/**
 * The points of growing rings around a point, nearest first.
 * @param {number} x
 * @param {number} y
 * @param {number} reach
 * @param {number} step
 * @return {!Array<!Array<number>>}
 */
function around(x, y, reach, step) {
  const out = [];
  for (let ring = 0; ring * step <= reach; ring++) {
    const n = Math.max(1, ring * 6);
    for (let k = 0; k < n; k++) {
      out.push([x + Math.cos((k / n) * TAU) * ring * step, y + Math.sin((k / n) * TAU) * ring * step]);
    }
  }
  return out;
}

/**
 * Parks a machine at the first spot that fits near a point, trying a few
 * headings; files it for collisions.
 * @param {string} name
 * @param {number} x
 * @param {number} y
 * @param {number} a Preferred heading.
 * @param {number=} reach How far from the point it may stand.
 * @return {?Object} The machine, or null if nothing fits.
 */
function park(name, x, y, a, reach = 14) {
  const m = spec(name);
  const spots = around(x, y, reach, 1.2);
  // the heading asked for (or turned round) anywhere in reach first
  for (const turns of [
    [0, Math.PI],
    [0.4, -0.4, Math.PI / 2, -Math.PI / 2],
  ]) {
    for (const [px, py] of spots) {
      for (const da of turns) {
        if (fits(px, py, a + da, m)) {
          return settle(make(name, px, py, a + da));
        }
      }
    }
  }
  return null;
}

/**
 * Files a parked machine for collisions and marks its ground taken; again
 * when its rider gets off.
 * @param {!Object} v
 * @return {!Object}
 */
function settle(v) {
  v.speed = 0;
  v.rings = circles(v.x, v.y, v.a, v.m).map(([cx, cy, r]) => {
    TAKEN.push([cx, cy, r + 0.4]);
    return fileTrunk(cx, cy, r * 0.85);
  });
  return v;
}

export const canRide = v => !!v?.m.seat && !v.route && !v.rider;

// Local and remote riders share the same seats and collision map.
export function takeSeat(v, rider) {
  if (!canRide(v)) {
    return false;
  }
  v.rider = rider;
  v.rings.forEach(unfileTrunk);
  v.warm = true;
  return true;
}

export function leaveSeat(v) {
  v.rider = null;
  settle(v);
}

/**
 * Parks a tractor with its wagon behind it.
 * @param {string} kind Which tractor.
 * @param {string} load
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
function parkTrain(kind, load, x, y, a) {
  const t = spec(kind);
  const w = spec(`trailer:${load}`);
  const gap = -t.hook[0] + w.bar;
  for (const [px, py] of around(x, y, 15, 1.5)) {
    for (const aa of [a, a + Math.PI, a + Math.PI / 2, a - Math.PI / 2]) {
      const wx = px - Math.cos(aa) * gap;
      const wy = py - Math.sin(aa) * gap;
      if (fits(px, py, aa, t) && fits(wx, wy, aa, w)) {
        settle(make(kind, px, py, aa));
        settle(make(`trailer:${load}`, wx, wy, aa));
        return true;
      }
    }
  }
  return false;
}

/**
 * Parks dwarf cars along the kerbs of the village streets, nose in the
 * direction of traffic on that side.
 * @param {function(): number} r
 * @param {number} count
 * @param {!Array<number>} box x0, y0, x1, y1 of where to look.
 */
function lineKerbs(r, count, box) {
  const segs = [];
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    const [x0, y0, x1, y1] = [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1]];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const inBox = x0 > box[0] && x0 < box[2] && y0 > box[1] && y0 < box[3];
    if (inBox && len > 10 && ['residential', 'living_street', 'unclassified', 'tertiary'].includes(MAP.roads[road].t)) {
      segs.push([a, b, x0, y0, x1, y1, len, w]);
    }
  }
  let placed = 0;
  for (let tries = 0; tries < count * 12 && placed < count && segs.length; tries++) {
    const [a, b, x0, y0, x1, y1, len, w] = segs[(r() * segs.length) | 0];
    const flip = r() < 0.5;
    const t = 0.2 + r() * 0.6;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const side = flip ? -1 : 1;
    const name = `buggy:${(r() * CAR_COLORS.length) | 0}`;
    const m = spec(name);
    // on the verge, clear of the lane the drivers keep to
    const off = Math.max(w / 2 + 1.05, laneOffset(w) + m.wid + 0.7);
    const x = x0 + (x1 - x0) * t - uy * off * side;
    const y = y0 + (y1 - y0) * t + ux * off * side;
    // away from junctions, where cars turn
    const nearJunction = [a, b].some(n => isJunction(n) && Math.hypot(N[2 * n] - x, N[2 * n + 1] - y) < 12);
    const heading = Math.atan2(uy, ux) + (flip ? Math.PI : 0);
    if (nearJunction || !fits(x, y, heading, m)) {
      continue;
    }
    settle(make(name, x, y, heading));
    placed++;
  }
}

/**
 * Parks dwarf cars on the drives of houses near a point: beside the house,
 * between it and its street, nose to the street.
 * @param {function(): number} r
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {number} count
 */
function drives(r, x, y, radius, count) {
  const houses = MAP.buildings.filter(b => {
    if (b.k !== 'h') {
      return false;
    }
    const [cx, cy] = centre(b.p);
    return Math.hypot(cx - x, cy - y) < radius;
  });
  let placed = 0;
  for (let i = 0; i < houses.length * 3 && placed < count; i++) {
    const [cx, cy] = centre(houses[(r() * houses.length) | 0].p);
    const [qx, qy, w] = nearestRoad(cx, cy, TOWN_ROADS);
    const far = Math.hypot(cx - qx, cy - qy);
    if (far < 6 || far > 22) {
      continue;
    }
    const ux = (cx - qx) / far;
    const uy = (cy - qy) / far;
    const name = `buggy:${(r() * CAR_COLORS.length) | 0}`;
    const m = spec(name);
    // beside the house, where a drive runs
    const side = (r() < 0.5 ? -1 : 1) * (3 + r() * 2);
    const heading = Math.atan2(-uy, -ux);
    for (let along = w / 2 + m.len / 2 + 0.8; along < far + 4; along += 0.5) {
      const px = qx + ux * along - uy * side;
      const py = qy + uy * along + ux * side;
      if (fits(px, py, heading, m)) {
        settle(make(name, px, py, heading));
        placed++;
        break;
      }
    }
  }
}

/**
 * The middle of a polygon's corners.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
function centre(p) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    y += p[i + 1];
  }
  return [(2 * x) / p.length, (2 * y) / p.length];
}

/**
 * Where the machines stand and which of them drive.
 */
export function populate() {
  const r = rng(29);
  fileObstacles();
  // the quest givers' spots stay free
  for (const d of NPCS) {
    const [x, y] = freeSpot(...(d.at || POI[d.poi]), 1.5);
    TAKEN.push([x, y, 4]);
  }
  // Röckelein: a mixer and the dumper at the works, a mixer at the depot,
  // and one mixer going to and fro between them
  const [wx, wy] = POI.works;
  const [dx, dy] = POI.depot;
  const mixer = make('mixer', 0, 0, 0);
  shuttle(
    mixer,
    [
      [wx + 5, wy + 12],
      [wx + 45, wy + 14],
      [dx - 40, dy + 6],
      [dx - 5, dy + 4],
    ],
    3.2,
    8,
  );
  // nothing parks in its way
  const loop = mixer.route.loop;
  loop.forEach(([x0, y0], i) => {
    const [x1, y1] = loop[(i + 1) % loop.length];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
    for (let k = 0; k < n; k++) {
      TAKEN.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 2.6]);
    }
  });
  park('mixer', wx + 12, wy + 2, 0);
  park('dumper', wx + 25, wy + 6, 0.3);
  park('mixer', dx - 8, dy - 6, Math.PI);
  park('trailer:gravel', wx + 40, wy + 2, 0);
  park('dumper', dx - 20, dy + 14, 2.6);
  park('digger', POI.gumbrecht[0] + 6, POI.gumbrecht[1] + 6, 0.5);
  park('lorry', POI.drinks[0], POI.drinks[1] + 8, 0);
  // the brigade's pump wagon in front of the station, nose to the road
  park('fire', POI.firestation[0], POI.firestation[1] + 14, Math.PI / 2);
  parkTrain('tractor:0', 'sacks', POI.warehouse[0] - 8, POI.warehouse[1] + 30, 0);
  parkTrain('tractor:1', 'hay', POI.farmyard[0], POI.farmyard[1], 0);
  parkTrain('tractor:2', 'hay', POI.muehle[0] + 6, POI.muehle[1] + 6, 0);
  park('trailer:empty', POI.farmyard[0] + 12, POI.farmyard[1] + 8, 1);
  // the Bulldog the lads from Höchstadt stole the maypole with, broken down
  // on the meadow where they are stuck (their den in data/spawns.js)
  parkTrain('tractor:1', 'empty', 2182, 1210, 0.3);
  // the Schwallclub's Bulldog, for the Christmas trees after Epiphany
  parkTrain('tractor:0', 'empty', POI.club[0] + 4, POI.club[1] + 12, 0);
  // Bernhard's garage, the filling station and the car wash
  for (const [poi, k, n] of [
    ['garage', 6, 3],
    ['fuel', 2, 2],
    ['carwash', 4, 1],
  ]) {
    for (let i = 0; i < n; i++) {
      park(`buggy:${(k + i * 3) % CAR_COLORS.length}`, POI[poi][0] + (i - 1) * 4, POI[poi][1] + 4, (i * 2.1) % TAU, 16);
    }
  }
  // dwarf cars in Flo's estate and about the village
  drives(r, POI.hq[0], POI.hq[1], 70, 4);
  drives(r, 1500, 900, 220, 6);
  lineKerbs(r, 14, [1250, 700, 1950, 1250]);
  lineKerbs(r, 3, [1680, 430, 1880, 600]);
  // the drivers
  drive(make('buggy:3', 1505, 985, 0), TOWN_ROADS, 5.5, 260);
  drive(make('buggy:0', 1740, 520, 0), TOWN_ROADS, 5, 160);
  drive(make('buggy:5', 1250, 860, 0), TOWN_ROADS, 5, 200);
  const tractor = make('tractor:2', 1600, 1180, 0);
  drive(tractor, FIELD_ROADS, 3.6, 300);
  tractor.tow = make('trailer:hay', tractor.x, tractor.y, tractor.a);
  tow(tractor, tractor.tow, 0);
}
