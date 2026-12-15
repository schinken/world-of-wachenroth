// Reserve the plant, access routes and stock in map coordinates, in build order.
import {fileTrunk, nearDoor} from '../../world/collision.js';
import {signedDistance, toSegment} from '../../world/geometry.js';
import {GANTRIES, MASTS, runwayPillars} from '../works/layout.js';

// Ways that stay open, as segments with a half width: the mixer's run from
// the works to the depot, the footpath across the depot, the drive in.
const KEEP = [
  [1386, 1166, 1430, 1169, 3.4],
  [1430, 1169, 1474, 1170, 3.4],
  [1474, 1170, 1512, 1167, 3.4],
  [1520, 1161, 1579, 1144, 1.8],
  [1579, 1144, 1599, 1136, 2.2],
  [1599, 1136, 1607, 1128, 2.6],
  [1607, 1128, 1622, 1113, 2.6],
];
// Spots kept clear: the works and the depot (quest givers, workers) and
// where vehicles.js parks its mixers, dumper and trailer.
const CLEAR = [
  [1385.3, 1155.4, 6],
  [1514, 1164.3, 6],
  [1397, 1157, 5],
  [1410, 1161, 5],
  [1425, 1157, 6],
  [1506, 1158, 5.5],
  [1494, 1178, 5],
];

// Keep the bunker and pylon clear.
const PLANT = [
  [1466, 1170, 5],
  [1478, 1172, 5],
  [1488, 1174, 5],
  [1594, 1126.5, 2.6],
];

// Clearance along the conveyors, including their approaches.
const LINES = [
  [1258, 1132, 1242, 1121, 1.2],
  [1484.4, 1192.5, 1489.9, 1232.6, 1.5],
  [1495.5, 1232, 1512, 1224.5, 1.5],
];

/**
 * The circles a box of length L along a and width W stands on.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @return {!Array<!Array<number>>}
 */
function circles(x, y, a, L, W) {
  if (W > L) {
    return circles(x, y, a + Math.PI / 2, W, L);
  }
  const n = Math.max(1, Math.round(L / W));
  const c = Math.cos(a);
  const s = Math.sin(a);
  const rr = (Math.hypot(L / n, W) / 2) * 0.92;
  return Array.from({length: n}, (_, k) => {
    const u = ((k + 0.5) / n - 0.5) * L;
    return [x + u * c, y + u * s, rr];
  });
}

/**
 * Whether two boxes overlap: centre x, y, angle, half length, half width
 * each (separating axes).
 * @param {!Array<number>} A
 * @param {!Array<number>} B
 * @return {boolean}
 */
export function overlap(A, B) {
  for (const a of [A[2], A[2] + Math.PI / 2, B[2], B[2] + Math.PI / 2]) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const reach = R => Math.abs(Math.cos(R[2] - a)) * R[3] + Math.abs(Math.sin(R[2] - a)) * R[4];
    if (Math.abs((B[0] - A[0]) * c + (B[1] - A[1]) * s) > reach(A) + reach(B)) {
      return false;
    }
  }
  return true;
}

/**
 * Each yard build has its own occupied boxes and nearby building outlines.
 * @param {!Array<!Object>} buildings
 * @param {!Array<!Object>} parts Yard regions with bounds and mesh lists.
 * @param {!Array} misses Rejected locations and reasons for the preview tools.
 */
export function createPlacement(buildings, parts, misses) {
  const taken = [];
  const houses = [];
  for (const b of buildings) {
    const xs = b.p.filter((v, i) => i % 2 === 0);
    const ys = b.p.filter((v, i) => i % 2 === 1);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (box[2] > 1160 && box[0] < 1670 && box[3] > 1050 && box[1] < 1300) {
      houses.push({p: b.p, box});
    }
  }

  // The crane pillars are about eight metres apart along each runway.
  for (const {a, b} of GANTRIES) {
    for (const runway of [a, b]) {
      for (const [x, y] of runwayPillars(runway)) {
        hold(x, y, 0.8);
      }
    }
  }
  for (const [x, y, r] of PLANT) {
    hold(x, y, r * 0.75);
  }
  for (const [x, y] of MASTS) {
    hold(x, y, 0.75);
  }
  for (const [x, y, r] of CLEAR) {
    hold(x, y, r);
  }

  function obstruction(x, y, r, wall = 0.8) {
    for (const {box, p} of houses) {
      const [x0, y0, x1, y1] = box;
      if (x + r + wall < x0 || x - r - wall > x1 || y + r + wall < y0 || y - r - wall > y1) continue;
      if (signedDistance(x, y, p) < r + wall) return 'house';
    }
    if (nearDoor(x, y, r)) return 'door';
    for (const way of KEEP) {
      if (toSegment(x, y, way, 0)[0] < way[4] + r) return 'way';
    }
    for (const line of LINES) {
      if (toSegment(x, y, line, 0)[0] < line[4] + r) return 'plant';
    }
    return null;
  }

  /**
   * Takes the ground for a box if it is free, files it for collisions and
   * returns the nearest yard region for its meshes.
   * @param {number} x
   * @param {number} y
   * @param {number} a
   * @param {number} L
   * @param {number} W
   * @param {{wall: (number|undefined), loose: (boolean|undefined), gap: (number|undefined)}=} opt
   *     wall: how close to a wall; loose: walk through it; gap: room kept
   *     to its neighbours.
   * @return {?Object} Null if the spot was blocked.
   */
  function take(x, y, a, L, W, opt = {}) {
    const cs = circles(x, y, a, L, W);
    const gap = opt.gap === undefined ? 0.1 : opt.gap;
    const box = [x, y, a, L / 2 + gap, W / 2 + gap];
    for (const [cx, cy, cr] of cs) {
      const reason = obstruction(cx, cy, cr, opt.wall);
      if (reason) {
        misses.push([Math.round(x), Math.round(y), reason]);
        return null;
      }
    }
    const hit = taken.find(t => overlap(t, box));
    if (hit) {
      misses.push([Math.round(x), Math.round(y), `taken ${hit.map(v => Math.round(v * 10) / 10)}`]);
      return null;
    }
    taken.push([x, y, a, L / 2, W / 2]);
    if (!opt.loose) {
      for (const [cx, cy, cr] of cs) {
        fileTrunk(cx, cy, cr * 0.85);
      }
    }
    return partAt(x, y);
  }

  /**
   * Files a circle as taken.
   * @param {number} x
   * @param {number} y
   * @param {number} r
   */
  function hold(x, y, r) {
    taken.push([x, y, 0, r, r]);
  }

  function partAt(x, y) {
    let closest = null;
    let d = Infinity;
    for (const P of parts) {
      const [x0, y0, x1, y1] = P.box;
      const e = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
      if (e < d) {
        d = e;
        closest = P;
      }
    }
    return closest;
  }

  return {take, hold, partAt};
}
