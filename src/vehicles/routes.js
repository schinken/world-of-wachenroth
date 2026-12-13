// Junctions, lane positions and routes for road traffic. No scene needed.
import {MAP} from '../../map.js';
import {hash} from '../world-math.js';

// The roads each driver keeps to.
export const TOWN_ROADS = ['residential', 'living_street', 'unclassified', 'tertiary', 'secondary'];
export const FIELD_ROADS = ['track', 'unclassified', 'tertiary', 'secondary'];
export const ROADS_DRIVEN = [...new Set([...TOWN_ROADS, ...FIELD_ROADS])];

// Junctions: per node, the roads that leave it: [to, road, width].
const LINKS = [];
const N = MAP.nodes;
for (let i = 0; i < N.length / 2; i++) {
  LINKS.push([]);
}
for (let e = 0; e < MAP.edges.length; e += 4) {
  const [a, b, road, w] = MAP.edges.slice(e, e + 4);
  LINKS[a].push([b, road, w]);
  LINKS[b].push([a, road, w]);
}

export const isJunction = node => LINKS[node].length > 2;
const CORES = new Map();

/**
 * The junctions of the given kinds of road that lie on a loop: what is left
 * after pruning every dead end, again and again. Drivers keep to these, so
 * they never have to turn round.
 * @param {!Array<string>} kinds
 * @return {!Set<number>}
 */
function core(kinds) {
  const key = kinds.join();
  if (CORES.has(key)) {
    return CORES.get(key);
  }
  const ways = LINKS.map((list, i) => new Set(list.filter(([to, r]) => to !== i && kinds.includes(MAP.roads[r].t)).map(([to]) => to)));
  const left = new Set(ways.keys());
  const loose = [...left].filter(i => ways[i].size < 2);
  while (loose.length) {
    const i = loose.pop();
    if (!left.delete(i)) {
      continue;
    }
    for (const j of ways[i]) {
      ways[j].delete(i);
      if (ways[j].size < 2) {
        loose.push(j);
      }
    }
  }
  CORES.set(key, left);
  return left;
}

/**
 * The node nearest to a point on a loop of the given kinds of road.
 * @param {number} x
 * @param {number} y
 * @param {!Array<string>} kinds
 * @return {number}
 */
function nearNode(x, y, kinds) {
  let best = -1;
  let bd = Infinity;
  for (const i of core(kinds)) {
    const d = Math.hypot(N[2 * i] - x, N[2 * i + 1] - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/**
 * The nearest point on a road of the given kinds.
 * @param {number} x
 * @param {number} y
 * @param {!Array<string>} kinds
 * @return {!Array<number>} x, y and the road's width.
 */
export function nearestRoad(x, y, kinds) {
  let best = [x, y, 0];
  let bd = Infinity;
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    if (!kinds.includes(MAP.roads[road].t)) {
      continue;
    }
    const [x0, y0, x1, y1] = [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1]];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    const d = Math.hypot(px - x, py - y);
    if (d < bd) {
      bd = d;
      best = [px, py, w];
    }
  }
  return best;
}

/**
 * Sets a machine driving along the roads of the given kinds, wandering
 * from junction to junction but drawn back home when it strays too far.
 * @param {!Object} v
 * @param {!Array<string>} kinds
 * @param {number} top Top speed in m/s.
 * @param {number} roam How far from home it may wander.
 */
export function drive(v, kinds, top, roam) {
  const n = nearNode(v.x, v.y, kinds);
  v.route = {kinds, top, roam, home: [v.x, v.y], last: -1, node: n, pts: [], seed: hash(n, 7) * 1000, wait: 0};
  extend(v);
  const [[x0, y0], [x1, y1]] = v.route.pts;
  v.x = x0;
  v.y = y0;
  v.a = Math.atan2(y1 - y0, x1 - x0);
}

/**
 * Sets a machine driving to and fro along a line of points, on the right
 * of it each way, turning in a wide loop and waiting a while at either end,
 * as the mixer does between the works and the depot.
 * @param {!Object} v
 * @param {!Array<!Array<number>>} line
 * @param {number} top
 * @param {number} wait Seconds at either end.
 */
export function shuttle(v, line, top, wait) {
  const out = turnAround(lane(line, 1.6), wait);
  const back = turnAround(lane([...line].reverse(), 1.6), wait);
  v.route = {top, loop: [...out, ...back], pts: [], i: 0, wait: 0};
  v.x = out[0][0];
  v.y = out[0][1];
  v.a = Math.atan2(out[1][1] - out[0][1], out[1][0] - out[0][0]);
  extend(v);
}

/**
 * A lane: the points of a line moved to its right by off.
 * @param {!Array<!Array<number>>} line
 * @param {number} off
 * @return {!Array<!Array<number>>}
 */
function lane(line, off) {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / len) * off, p[1] + ((b[0] - a[0]) / len) * off];
  });
}

/**
 * A lane with a turning loop added at its end, so the driver comes round
 * onto the other lane facing back: it swings out right, round a half
 * circle wide enough for its lock, and in again. The last point of the
 * lane says to wait.
 * @param {!Array<!Array<number>>} pts
 * @param {number} wait
 * @return {!Array<!Array<number>>}
 */
function turnAround(pts, wait) {
  const [x1, y1] = pts[pts.length - 1];
  const [x0, y0] = pts[pts.length - 2];
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  // left of the way it goes
  const lx = uy;
  const ly = -ux;
  const out = pts.slice(0, -1);
  out.push([x1, y1, wait]);
  const R = 8;
  const cx = x1 + ux * (R + 4) + lx * 1.6;
  const cy = y1 + uy * (R + 4) + ly * 1.6;
  for (let k = 0; k <= 8; k++) {
    const phi = -Math.PI / 2 + (k / 8) * Math.PI;
    out.push([cx + R * (Math.cos(phi) * ux + Math.sin(phi) * lx), cy + R * (Math.cos(phi) * uy + Math.sin(phi) * ly)]);
  }
  return out;
}

/**
 * How far right of a road's middle its drivers keep.
 * @param {number} w The road's width.
 * @return {number}
 */
export const laneOffset = w => Math.min(Math.max(w / 4, 1.1), 2);

/**
 * Adds the next stretch to a machine's path when what is left runs short.
 * @param {!Object} v
 */
export function extend(v) {
  const rt = v.route;
  if (rt.loop) {
    while (rt.pts.length < 12) {
      rt.pts.push(rt.loop[rt.i]);
      rt.i = (rt.i + 1) % rt.loop.length;
    }
    return;
  }
  while (rt.pts.length < 10) {
    const from = rt.node;
    const loop = core(rt.kinds);
    const roads = LINKS[from].filter(([to, road]) => to !== rt.last && loop.has(to) && rt.kinds.includes(MAP.roads[road].t));
    // no hairpins where there is another way on
    const smooth = roads.filter(([to]) => rt.last < 0 || turnAt(rt.last, from, to) < 1.9);
    const options = smooth.length ? smooth : roads;
    let pick = null;
    if (!options.length) {
      // a dead end: turn round
      pick = LINKS[from].find(([to]) => to === rt.last);
    } else {
      const [hx, hy] = rt.home;
      const away = Math.hypot(N[2 * from] - hx, N[2 * from + 1] - hy) > rt.roam;
      const score = ([to]) => (away ? Math.hypot(N[2 * to] - hx, N[2 * to + 1] - hy) : hash(to + rt.seed, from) * 100);
      pick = options.reduce((p, q) => (score(q) < score(p) ? q : p));
    }
    if (!pick) {
      return;
    }
    rt.seed++;
    const [to, , w] = pick;
    const off = laneOffset(w);
    const [x0, y0, x1, y1] = [N[2 * from], N[2 * from + 1], N[2 * to], N[2 * to + 1]];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    // the lane's start and end, held back from the junctions a little so
    // the driver can round the corner
    const hold = Math.min(len / 3, 3);
    rt.pts.push([x0 - uy * off + ux * hold, y0 + ux * off + uy * hold]);
    rt.pts.push([x1 - uy * off - ux * hold, y1 + ux * off - uy * hold]);
    rt.last = from;
    rt.node = to;
  }
}

/**
 * How sharply a road turns at a junction: 0 straight on, PI back.
 * @param {number} a The node coming from.
 * @param {number} b The junction.
 * @param {number} c The node going to.
 * @return {number}
 */
function turnAt(a, b, c) {
  const d = Math.atan2(N[2 * c + 1] - N[2 * b + 1], N[2 * c] - N[2 * b]) - Math.atan2(N[2 * b + 1] - N[2 * a + 1], N[2 * b] - N[2 * a]);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
}
