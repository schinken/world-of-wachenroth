import {MAP} from '../../map.js';
import {findPath} from '../game/pathfinding.js';
import {standAt} from '../props/props.js';
import {blocked, groundAt, inWater, pushOut} from '../world.js';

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
export function buildRoads() {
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
export function nearestRoad(x, y) {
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
export function clear(x0, y0, x1, y1) {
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
export function route(a, tx, ty) {
  a.wp = 0;
  a.best = Infinity;
  a.stuck = 0;
  if (Math.hypot(tx - a.x, ty - a.y) < 35 && clear(a.x, a.y, tx, ty)) {
    a.path = [tx, ty];
    return;
  }
  const s = nearestNode(a.x, a.y);
  const t = nearestNode(tx, ty);
  const nodes = s === t ? [s] : findPath(NODES, LINKS, s, t);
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
