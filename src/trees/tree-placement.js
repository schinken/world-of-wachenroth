import {MAP} from '../../map.js';
import {ISLAND, fileTrunk, groundAt, hash, nearDoor, rng} from '../world.js';
import {bounds, felled, free, houseAt, landAt, onRoad, room, sow} from './tree-land.js';

const TAU = Math.PI * 2;

/**
 * Plants one plant. Each plant in a bed is x, y, ground, width, height,
 * turn, red, green, blue.
 * @param {!Map<string, !Array<!Array<number>>>} beds Plants by kind.
 * @param {string} kind
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {function(): number} r
 * @param {!Array<number>=} tint
 * @return {boolean}
 */
function plant(beds, kind, x, y, w, h, r, tint) {
  if (!beds.has(kind)) {
    beds.set(kind, []);
  }
  const g = 0.88 + r() * 0.22;
  const [tr, tg, tb] = tint || [g, g * (0.94 + r() * 0.12), g * (0.9 + r() * 0.1)];
  const turn = r() * TAU;
  // not on a way or before a door; the numbers are drawn either way, so the
  // plants after it stay where they were
  if (onRoad(x, y) || nearDoor(x, y, Math.min(w * 0.4, 1.5)) || (kind !== 'stump' && kind !== 'log' && felled(x, y))) {
    return false;
  }
  beds.get(kind).push([x, y, groundAt(x, y), w, h, turn, tr, tg, tb]);
  return true;
}

/**
 * A tree of the woods: firs and oaks, now and then a lime, an autumn oak or
 * a dead one. Firs gather in stands of their own.
 * @param {function(): number} r
 * @param {number} x
 * @param {number} y
 * @return {string}
 */
function woodsTree(r, x, y) {
  const stand = hash(Math.floor(x / 70), Math.floor(y / 70) + 99);
  if (r() < stand * 0.9) {
    return r() < 0.7 ? 'fir' : 'fir2';
  }
  const p = r() * 0.54 + 0.46;
  if (p < 0.7) return 'oak';
  if (p < 0.82) return 'oak2';
  if (p < 0.91) return 'lime';
  if (p < 0.97) return 'autumn';
  return 'dead';
}

/**
 * A garden or street tree in the village.
 * @param {function(): number} r
 * @param {string} land
 * @return {string}
 */
function villageTree(r, land) {
  const p = r();
  if (land === 'orchard' || p < 0.1) return 'apple';
  if (p < 0.35) return 'oak';
  if (p < 0.5) return 'oak2';
  if (p < 0.72) return 'lime';
  if (p < 0.84) return 'autumn';
  if (p < 0.96) return 'fir';
  return 'palm';
}

/**
 * A lone tree out on meadows.
 * @param {function(): number} r
 * @return {string}
 */
function meadowTree(r) {
  const p = r();
  if (p < 0.3) return 'oak';
  if (p < 0.45) return 'lime';
  if (p < 0.7) return 'steppe';
  if (p < 0.82) return 'steppe2';
  if (p < 0.92) return 'autumn';
  return 'dead';
}

/**
 * A tree of the dry fields, like the plains of the Barrens.
 * @param {function(): number} r
 * @return {string}
 */
function plainsTree(r) {
  const p = r();
  if (p < 0.45) return 'steppe';
  if (p < 0.75) return 'steppe2';
  if (p < 0.9) return 'dead';
  return 'bramble';
}

/**
 * How wide a tree of a kind grows for its height.
 * @param {string} kind
 * @return {number}
 */
function girth(kind) {
  switch (kind) {
    case 'fir':
    case 'fir2':
      return 0.55;
    case 'steppe':
    case 'steppe2':
      return 1.1;
    case 'palm':
    case 'bramble':
      return 1;
  }
  return 0.92;
}

/**
 * Plants a tree and files its trunk for collisions.
 * @param {!Map<string, !Array<!Array<number>>>} beds
 * @param {string} kind
 * @param {number} x
 * @param {number} y
 * @param {number} h
 * @param {function(): number} r
 * @return {boolean}
 */
function tree(beds, kind, x, y, h, r) {
  // firs tower over the oaks
  h *= kind === 'fir' || kind === 'fir2' ? 1.3 : 1;
  const w = h * girth(kind) * (0.88 + r() * 0.24);
  const tint = kind === 'steppe2' ? [1.2, 0.98, 0.62] : kind === 'dead' ? [0.9, 0.9, 0.95] : undefined;
  if (plant(beds, kind, x, y, w, h, r, tint) && kind !== 'bramble') {
    // as thick as the trunk shows: a fir's is slimmer for its width
    fileTrunk(x, y, kind === 'palm' ? 0.4 : w * (girth(kind) < 0.6 ? 0.035 : 0.06) + 0.1);
  }
  return true;
}

/**
 * The trees of the survey, then the woods, meadows, fields and shores
 * filled in, with undergrowth, stumps and fallen logs.
 * @param {!Map<string, !Array<!Array<number>>>} beds
 */
export function trees(beds) {
  const r = rng(3);
  const t = MAP.trees;
  for (let i = 0; i < t.length; i += 3) {
    const [x, y] = [t[i], t[i + 1]];
    if (houseAt(x, y, 0.5) || nearDoor(x, y, 1.5)) {
      continue;
    }
    const land = landAt(x, y);
    const h = Math.min(26, Math.max(6, t[i + 2] || 9 + r() * 7)) * (land === 'forest' ? room(x, y) : 1);
    if (!h) {
      continue;
    }
    const kind = land === 'forest' ? woodsTree(r, x, y) : villageTree(r, land);
    tree(beds, kind, x, y, kind === 'apple' ? Math.min(h, 6 + r() * 3) : h, r);
  }
  const woods = (x, y) => landAt(x, y) === 'forest';
  for (const a of MAP.areas) {
    switch (a.k) {
      case 'forest':
        sow(
          a.p,
          13,
          0.8,
          r,
          (x, y) => woods(x, y) && free(x, y, 3) && room(x, y) && tree(beds, woodsTree(r, x, y), x, y, (12 + r() * 9) * room(x, y), r),
        );
        sow(
          a.p,
          7,
          0.22,
          r,
          (x, y) => woods(x, y) && free(x, y, 1) && plant(beds, r() < 0.7 ? 'bush' : 'shrub', x, y, 2 + r() * 2.2, 1.6 + r() * 1.6, r),
        );
        sow(a.p, 30, 0.3, r, (x, y) => woods(x, y) && free(x, y, 1) && plant(beds, 'stump', x, y, 1.2 + r() * 0.8, 1 + r() * 0.6, r));
        sow(a.p, 34, 0.3, r, (x, y) => woods(x, y) && free(x, y, 3) && plant(beds, 'log', x, y, 4 + r() * 3, 4 + r() * 3, r));
        break;
      case 'meadow':
      case 'park':
      case 'scrub':
        sow(a.p, 32, 0.45, r, (x, y) => free(x, y, 4) && tree(beds, meadowTree(r), x, y, 8 + r() * 8, r));
        sow(
          a.p,
          16,
          0.25,
          r,
          (x, y) => free(x, y, 2) && plant(beds, r() < 0.5 ? 'shrub' : 'bush', x, y, 1.8 + r() * 2, 1.4 + r() * 1.4, r),
        );
        break;
      case 'orchard':
        sow(a.p, 9, 0.6, r, (x, y) => free(x, y, 3) && tree(beds, 'apple', x, y, 5 + r() * 3, r));
        break;
      case 'farm':
        sow(a.p, 50, 0.3, r, (x, y) => landAt(x, y) === 'farm' && free(x, y, 6) && tree(beds, plainsTree(r), x, y, 7 + r() * 5, r));
        sow(
          a.p,
          30,
          0.25,
          r,
          (x, y) =>
            landAt(x, y) === 'farm' &&
            free(x, y, 3) &&
            plant(beds, 'drybush', x, y, 1.6 + r() * 1.6, 1 + r() * 1.2, r, [0.75 + r() * 0.2, 0.78, 0.42]),
        );
        break;
    }
  }
  // palms round the ponds
  for (const a of MAP.areas.filter(a => a.k === 'water')) {
    along(a.p, 9, (x, y, dx, dy) => {
      const d = 3 + r() * 4;
      // try both sides of the outline, as it may run either way round
      for (const s of [1, -1]) {
        const px = x - dy * d * s;
        const py = y + dx * d * s;
        if (r() < 0.35 && free(px, py, 3)) {
          tree(beds, 'palm', px, py, 7 + r() * 5, r);
          return;
        }
      }
    });
  }
  // two palms leaning over the island in the village pond
  tree(beds, 'palm', ISLAND[0] - 1.2, ISLAND[1] + 0.5, 8.5, r);
  tree(beds, 'palm', ISLAND[0] + 1.5, ISLAND[1] - 1, 6.5, r);
}

/**
 * Fences become Horde palisades of sharpened, lashed logs, hedges rows of
 * bushes.
 * @param {!Map<string, !Array<!Array<number>>>} beds
 */
export function fences(beds) {
  const r = rng(5);
  const logs = [];
  beds.set('palisade', logs);
  for (const f of MAP.fences) {
    const gates = roadsAcross(f);
    along(f, 1.5, (x, y, dx, dy) => {
      const cx = x + dx * 0.75;
      const cy = y + dy * 0.75;
      if (nearDoor(cx, cy, 0.8)) {
        return; // a gap in the palisade where it would block a door
      }
      const g = 0.85 + r() * 0.3;
      const log = [cx, cy, groundAt(cx, cy), 1, 0.9 + r() * 0.25, -Math.atan2(dy, dx) + (r() < 0.5 ? 0 : Math.PI), g, g * 0.96, g * 0.92];
      // nothing on a way, and a way in a metre wider where a road goes
      // through (after the draws, so the other palisades stay as they were)
      if (!onRoad(cx, cy) && !gates.some(([gx, gy, gr]) => Math.hypot(cx - gx, cy - gy) < gr)) {
        logs.push(log);
      }
    });
  }
  for (const h of MAP.hedges) {
    along(h, 1.3, (x, y) => {
      if (nearDoor(x, y, 1)) {
        return;
      }
      const s = 1.8 + r() * 0.9;
      plant(beds, r() < 0.7 ? 'shrub' : 'bush', x, y, s * 1.2, s, r);
    });
  }
}

/**
 * Where roads cross a fence: there the palisade leaves a way in, as wide as
 * the road and a metre more on each side.
 * @param {!Array<number>} f
 * @return {!Array<!Array<number>>} x, y and half the gap.
 */
function roadsAcross(f) {
  const [x0, y0, x1, y1] = bounds(f);
  const out = [];
  for (const rd of MAP.roads) {
    const p = rd.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, ay, bx, by] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
      if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) {
        continue;
      }
      for (let j = 0; j + 3 < f.length; j += 2) {
        const [cx, cy, dx, dy] = [f[j], f[j + 1], f[j + 2], f[j + 3]];
        const rx = bx - ax;
        const ry = by - ay;
        const sx = dx - cx;
        const sy = dy - cy;
        const den = rx * sy - ry * sx;
        if (!den) {
          continue;
        }
        const t = ((cx - ax) * sy - (cy - ay) * sx) / den;
        const u = ((cx - ax) * ry - (cy - ay) * rx) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
          out.push([ax + rx * t, ay + ry * t, rd.w / 2 + 1]);
        }
      }
    }
  }
  return out;
}

/**
 * Calls back at even steps along a line, with the direction there.
 * @param {!Array<number>} p
 * @param {number} step
 * @param {function(number, number, number, number)} fn
 */
function along(p, step, fn) {
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2];
    const ay = p[i - 1];
    const len = Math.hypot(p[i] - ax, p[i + 1] - ay);
    if (!len) {
      continue;
    }
    const dx = (p[i] - ax) / len;
    const dy = (p[i + 1] - ay) / len;
    for (let d = 0; d < len; d += step) {
      fn(ax + dx * d, ay + dy * d, dx, dy);
    }
  }
}
