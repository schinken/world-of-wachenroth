/**
 * @fileoverview Trees, bushes, brambles, palms and ground cover, palisades
 * and hedges. Big plants stand in rings round the camera: full low-poly
 * shapes near, cards with baked pictures of them beyond, and trees as
 * billboards to the horizon; grass, ferns, reeds and such grow only round
 * the camera. The rings are refilled whenever the camera has moved a few
 * metres.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {RIDE} from '../data/spawns.js';
import {FADE, bakeImpostors, cardShape, impostorMaterials, plantMaterial, shapeOf} from './tree-shapes.js';
import {cellKey, fileTrunk, groundAt, H, hash, ISLAND, nearDoor, nearHouse, pip, PONDS, rng, W} from '../world.js';

const TAU = Math.PI * 2;
// Ground cover grows within this distance.
const COVER = 55;

// ------------------------------------------------------------ land in a grid

const G = 2;
const GX0 = -200;
const GY0 = -200;
const GW = Math.ceil((W + 400) / G);
const GH = Math.ceil((H + 400) / G);
// Land use by number, painted into the red channel of the grid.
const LAND = [
  '',
  'forest',
  'meadow',
  'farm',
  'resi',
  'orchard',
  'park',
  'scrub',
  'ind',
  'com',
  'dump',
  'pitch',
  'yard',
  'school',
  'cem',
  'play',
];
const WATERWAYS = ['river', 'stream', 'drain', 'ditch'];
let grid = null;

/**
 * Paints land use (red), roads and houses (green) and water (blue: above
 * 127 in the water, 120 on its shore) into a grid of 2 m cells.
 * @return {!Uint8ClampedArray}
 */
function paintGrid() {
  const c = document.createElement('canvas');
  c.width = GW;
  c.height = GH;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.setTransform(1 / G, 0, 0, 1 / G, -GX0 / G, -GY0 / G);
  const poly = p => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      g.lineTo(p[i], p[i + 1]);
    }
    g.closePath();
  };
  const line = (p, w) => {
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      g.lineTo(p[i], p[i + 1]);
    }
    g.stroke();
  };
  // big areas first, so the small ones inside them win
  const areas = MAP.areas.filter(a => LAND.includes(a.k)).sort((a, b) => span(b.p) - span(a.p));
  for (const a of areas) {
    g.fillStyle = `rgb(${LAND.indexOf(a.k)},0,0)`;
    poly(a.p);
    g.fill();
  }
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t)) {
      g.strokeStyle = 'rgb(0,0,120)';
      line(road.p, road.w + 9);
      g.strokeStyle = 'rgb(0,0,135)';
      line(road.p, road.w + 1);
    } else {
      g.strokeStyle = 'rgb(0,255,0)';
      line(road.p, road.w + 2);
    }
  }
  g.fillStyle = 'rgb(0,255,0)';
  for (const b of MAP.buildings) {
    poly(b.p);
    g.fill();
  }
  for (const a of MAP.areas.filter(a => a.k === 'water')) {
    g.strokeStyle = 'rgb(0,0,120)';
    poly(a.p);
    g.lineWidth = 8;
    g.stroke();
    g.fillStyle = 'rgb(0,0,135)';
    g.fill();
  }
  return g.getImageData(0, 0, GW, GH).data;
}

/**
 * The size of a polygon's bounding box, to sort areas by.
 * @param {!Array<number>} p
 * @return {number}
 */
function span(p) {
  const [x0, y0, x1, y1] = bounds(p);
  return (x1 - x0) * (y1 - y0);
}

/**
 * The bounding box of a polygon: x0, y0, x1, y1.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
function bounds(p) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 2) {
    [x0, x1] = [Math.min(x0, p[i]), Math.max(x1, p[i])];
    [y0, y1] = [Math.min(y0, p[i + 1]), Math.max(y1, p[i + 1])];
  }
  return [x0, y0, x1, y1];
}

/**
 * Where a point sits in the grid, or -1 off it.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function cell(x, y) {
  const i = Math.floor((x - GX0) / G);
  const j = Math.floor((y - GY0) / G);
  return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : (j * GW + i) * 4;
}

/**
 * The land use at a point: 'forest', 'meadow', 'farm' and so on, '' if none.
 * @param {number} x
 * @param {number} y
 * @return {string}
 */
function landAt(x, y) {
  const k = cell(x, y);
  return k < 0 ? '' : LAND[grid[k]] || '';
}

/**
 * Whether a road or a house covers a point.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
function paved(x, y) {
  const k = cell(x, y);
  return k >= 0 && grid[k + 1] > 100;
}

/**
 * Water at a point: 2 in it, 1 on its shore, 0 neither.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function wetAt(x, y) {
  const k = cell(x, y);
  const b = k < 0 ? 0 : grid[k + 2];
  return b > 127 ? 2 : b > 60 ? 1 : 0;
}

// ------------------------------------------------------------ placing plants

// Clearings: stumps, fallen trunks and grass, but no trees, bushes or ferns.
// Where the beech was felled for La Vite's oven (ITEM_DENS in data/spawns.js: the
// logs lie within 20 m of it), so nothing hides the logs; and where the
// Wolpertinger lives (DENS in data/spawns.js), so it can be seen and fought;
// and along the ride that leads there (RIDE), 12 m either side.
const FELLED = [
  [783, 760, 23],
  [2240, 400, 32],
];
const felled = (x, y) => FELLED.some(([fx, fy, r]) => Math.hypot(x - fx, y - fy) < r) || onRide(x, y, 12);

/**
 * Whether a point lies within a distance of the ride.
 * @param {number} x
 * @param {number} y
 * @param {number} d
 * @return {boolean}
 */
function onRide(x, y, d) {
  for (let i = 0; i + 3 < RIDE.length; i += 2) {
    if (toSegment(x, y, RIDE[i], RIDE[i + 1], RIDE[i + 2], RIDE[i + 3]) < d) {
      return true;
    }
  }
  return false;
}

/**
 * The distance from a point to a line segment.
 * @param {number} x
 * @param {number} y
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @return {number}
 */
function toSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/**
 * How tall a tree of the woods may grow at a point, as a share: none within
 * 4 m of a way, half as tall within 10 m (20 m of the ride), so the ways
 * stay open.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function room(x, y) {
  return onRoad(x, y, 4) ? 0 : onRoad(x, y, ROOM) || onRide(x, y, 20) ? 0.5 : 1;
}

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
    fileTrunk(x, y, kind === 'palm' ? 0.4 : w * 0.06 + 0.1);
  }
  return true;
}

/**
 * Calls back for points spread over an area: a grid of the given step,
 * shaken, each point kept with a chance.
 * @param {!Array<number>} p Polygon.
 * @param {number} step
 * @param {number} chance
 * @param {function(): number} r
 * @param {function(number, number)} fn
 */
function sow(p, step, chance, r, fn) {
  const [x0, y0, x1, y1] = bounds(p);
  for (let y = Math.max(y0, GY0); y < Math.min(y1, H - GY0); y += step) {
    for (let x = Math.max(x0, GX0); x < Math.min(x1, W - GX0); x += step) {
      if (r() < chance) {
        fn(x + (r() - 0.5) * step * 0.9, y + (r() - 0.5) * step * 0.9);
      }
    }
  }
}

/**
 * Whether a big plant may grow at a point: not on a road, in water or in a
 * house.
 * @param {number} x
 * @param {number} y
 * @param {number} room
 * @return {boolean}
 */
function free(x, y, room) {
  return !paved(x, y) && !wetAt(x, y) && !houseAt(x, y, room) && !nearDoor(x, y, room);
}

// The footprints of the buildings by buckets of 32 m, to tell exactly
// whether a tree would stand in one.
const BUCKET = 32;
const FOOTPRINTS = new Map();
for (const b of MAP.buildings) {
  const [x0, y0, x1, y1] = bounds(b.p);
  for (let j = Math.floor(y0 / BUCKET); j <= Math.floor(y1 / BUCKET); j++) {
    for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++) {
      const k = cellKey(i, j);
      FOOTPRINTS.has(k) || FOOTPRINTS.set(k, []);
      FOOTPRINTS.get(k).push({p: b.p, box: [x0, y0, x1, y1]});
    }
  }
}

/**
 * Whether a house stands within a distance of a point: the world's coarse
 * check first, then the building footprints.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
function houseAt(x, y, r) {
  if (!nearHouse(x, y, r)) {
    return false;
  }
  for (let j = Math.floor((y - r) / BUCKET); j <= Math.floor((y + r) / BUCKET); j++) {
    for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++) {
      const list = FOOTPRINTS.get(cellKey(i, j)) || [];
      // within the box grown by r; right in the footprint when r is small
      if (list.some(({p, box}) => x > box[0] - r && x < box[2] + r && y > box[1] - r && y < box[3] + r && (r > 0.5 || pip(x, y, p)))) {
        return true;
      }
    }
  }
  return false;
}

// The ways (not waterways or rails) by buckets: ax, ay, bx, by, half width.
// Filed in build(), after the landmarks have added their car parks, ROOM
// metres wide on each side for room().
const WAYS = new Map();
const ROOM = 10;

/** Files the ways for onRoad(). */
function fileWays() {
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t) || road.t === 'rail') {
      continue;
    }
    const hw = road.w / 2;
    const reach = hw + ROOM;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const s = [road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], hw];
      const [x0, y0, x1, y1] = bounds(s.slice(0, 4));
      for (let j = Math.floor((y0 - reach) / BUCKET); j <= Math.floor((y1 + reach) / BUCKET); j++) {
        for (let k = Math.floor((x0 - reach) / BUCKET); k <= Math.floor((x1 + reach) / BUCKET); k++) {
          const key = cellKey(k, j);
          WAYS.has(key) || WAYS.set(key, []);
          WAYS.get(key).push(s);
        }
      }
    }
  }
}

/**
 * Whether a point lies on a way, within its half width and a margin of up
 * to ROOM.
 * @param {number} x
 * @param {number} y
 * @param {number=} margin
 * @return {boolean}
 */
export function onRoad(x, y, margin = 0) {
  return (WAYS.get(cellKey(Math.floor(x / BUCKET), Math.floor(y / BUCKET))) || []).some(
    ([ax, ay, bx, by, hw]) => toSegment(x, y, ax, ay, bx, by) < hw + margin,
  );
}

/**
 * The trees of the survey, then the woods, meadows, fields and shores
 * filled in, with undergrowth, stumps and fallen logs.
 * @param {!Map<string, !Array<!Array<number>>>} beds
 */
function trees(beds) {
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
          9,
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
function fences(beds) {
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

// ------------------------------------------------------------------ meshes

/**
 * Within this distance of the camera a plant stands as its full shape;
 * beyond it, as cards with its pictures.
 * @param {string} kind
 * @return {number}
 */
function ring(kind) {
  switch (kind) {
    case 'bush':
    case 'shrub':
    case 'drybush':
    case 'palisade':
      return 45;
    case 'stump':
    case 'log':
      return 50;
  }
  return 70;
}

/**
 * How far away the cards of a kind are drawn: 0 for kinds without cards,
 * which end at their ring. Trees go on as billboards beyond.
 * @param {string} kind
 * @return {number}
 */
function cardReach(kind) {
  switch (kind) {
    case 'stump':
    case 'log':
      return 0;
    case 'bush':
    case 'shrub':
    case 'drybush':
      return 200;
    case 'palisade':
      return 260;
  }
  return 200;
}

/**
 * Whether a kind goes on as a billboard beyond its cards, to the horizon.
 * @param {string} kind
 * @return {boolean}
 */
function lasts(kind) {
  return cardReach(kind) > 0 && !['bush', 'shrub', 'drybush', 'palisade'].includes(kind);
}

// Plants are filed in cells of this size, to find those round the camera.
const CELL = 32;
// Billboards stand in chunks of this size, so those out of view are skipped.
const FAR_CHUNK = 1000;
// The plants round the camera are refilled when it has moved this far.
const STEP = 6;

const SHAPES = new Map();
// A ball round a plant, to test against the view.
const BALL = new THREE.Sphere();
const MATS = new Map();
// The camera's x and z, for the shaders, set before each frame.
const EYE = {value: new THREE.Vector2(1e9, 1e9)};

/**
 * One shared material per mode and reach.
 * @param {string} mode
 * @param {number} reach
 * @return {!THREE.Material}
 */
function material(mode, reach) {
  const key = `${mode} ${reach}`;
  if (!MATS.has(key)) {
    MATS.set(key, plantMaterial(mode, reach, EYE));
  }
  return MATS.get(key);
}

/**
 * The full shape of a kind, built once.
 * @param {string} kind
 * @return {!THREE.BufferGeometry}
 */
function shape(kind) {
  if (!SHAPES.has(kind)) {
    SHAPES.set(kind, shapeOf(kind));
  }
  return SHAPES.get(kind);
}

/**
 * The placement of each plant: a matrix and a tint per plant.
 * @param {!Array<!Array<number>>} list
 * @param {!THREE.Vector3=} o Origin the matrices are relative to.
 * @return {!Object} mats (16 per plant) and cols (3 per plant).
 */
function placements(list, o = new THREE.Vector3()) {
  const mats = new Float32Array(list.length * 16);
  const cols = new Float32Array(list.length * 3);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  list.forEach(([x, y, z, w, h, turn, tr, tg, tb], i) => {
    // a slight lean, the same in every ring the plant shows in
    const [hx, hy] = [Math.round(x * 10), Math.round(y * 10)];
    e.set((hash(hx, hy) - 0.5) * 0.06, turn, (hash(hy, hx) - 0.5) * 0.06);
    m4.compose(p.set(x - o.x, z - o.y, y - o.z), q.setFromEuler(e), s.set(w, h, w));
    m4.toArray(mats, i * 16);
    cols.set([tr, tg, tb], i * 3);
  });
  return {mats, cols};
}

/**
 * Plants round the camera in one mesh, refilled with those within hi of it,
 * per plant. With a ring, the set holds full plants: those that cross the
 * ring turn into cards or back over FADE seconds, the time of the turn and
 * the side kept per plant and handed to the shader (attribute fade), and to
 * the cards too, through link.
 * @param {!THREE.Group} group
 * @param {!THREE.BufferGeometry} geo
 * @param {!THREE.Material} mat
 * @param {!Array<!Array<number>>} list
 * @param {!Float32Array} hi
 * @param {number=} ring
 * @return {!Object}
 */
function ringSet(group, geo, mat, list, hi, ring = 0) {
  const {mats, cols} = placements(list);
  const cells = new Map();
  list.forEach(([x, y], i) => {
    const k = cellKey(Math.floor(x / CELL), Math.floor(y / CELL));
    cells.has(k) || cells.set(k, []);
    cells.get(k).push(i);
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  mesh.visible = false;
  group.add(mesh);
  const set = {mesh, list, mats, cols, cells, hi, reach: hi.reduce((a, b) => Math.max(a, b), 0), ring, extra: null, link: null, shown: []};
  if (ring) {
    // long ago, into cards
    set.extra = new Float32Array(list.length * 2).map((v, i) => (i % 2 ? 0 : -1e9));
    geo.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2));
  }
  return set;
}

/**
 * Refills a ring set with the plants round a point.
 * @param {!Object} set From ringSet.
 * @param {number} cx
 * @param {number} cy
 * @param {number} now Seconds, as the shaders count them.
 */
function refill(set, cx, cy, now) {
  const {list, cells, hi, reach, ring, extra} = set;
  const before = new Set(set.shown);
  const shown = [];
  for (let j = Math.floor((cy - reach) / CELL); j <= Math.floor((cy + reach) / CELL); j++) {
    for (let i = Math.floor((cx - reach) / CELL); i <= Math.floor((cx + reach) / CELL); i++) {
      for (const k of cells.get(cellKey(i, j)) || []) {
        const d = Math.hypot(list[k][0] - cx, list[k][1] - cy);
        if (d >= hi[k]) {
          continue;
        }
        if (ring) {
          before.delete(k);
          turn(set, k, d < ring, now);
          // gone into cards a while ago
          if (!extra[k * 2 + 1] && now - extra[k * 2] >= FADE) {
            continue;
          }
        }
        shown.push(k);
      }
    }
  }
  // full plants left far behind at a jump turn into cards at once
  if (ring) {
    for (const k of before) {
      turn(set, k, false, -1e9);
    }
  }
  set.shown = shown;
}

/**
 * Puts the plants of a ring set into its mesh; with a view, only those in
 * it.
 * @param {!Object} set
 * @param {?THREE.Frustum} view
 */
function put(set, view) {
  const {mesh, list, mats, cols, shown, extra} = set;
  const m = mesh.instanceMatrix.array;
  const c = mesh.instanceColor.array;
  const attr = extra && mesh.geometry.attributes[set.ring ? 'fade' : 'imp'];
  const size = attr ? attr.itemSize : 0;
  let n = 0;
  for (const k of shown) {
    const [x, y, z, w, h] = list[k];
    BALL.center.set(x, z + h * 0.5, y);
    BALL.radius = Math.max(w, h) * 0.75;
    if (view && !view.intersectsSphere(BALL)) {
      continue;
    }
    m.set(mats.subarray(k * 16, k * 16 + 16), n * 16);
    c.set(cols.subarray(k * 3, k * 3 + 3), n * 3);
    if (attr) {
      attr.array.set(extra.subarray(k * size, k * size + size), n * size);
    }
    n++;
  }
  mesh.count = n;
  mesh.visible = n > 0;
  for (const a of [mesh.instanceMatrix, mesh.instanceColor, attr]) {
    if (a) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/**
 * Turns a full plant into cards or back, if it is not that already: notes
 * when, for its full shape and for its cards.
 * @param {!Object} set
 * @param {number} k
 * @param {boolean} inside
 * @param {number} now
 */
function turn(set, k, inside, now) {
  const {extra, link} = set;
  if (Boolean(extra[k * 2 + 1]) === inside) {
    return;
  }
  extra[k * 2] = now;
  extra[k * 2 + 1] = inside ? 1 : 0;
  if (link) {
    link.data.set([now, inside ? 1 : 0], (link.offset + k) * 4 + 1);
  }
}

/**
 * The plants of every kind, in rings round the camera: full shapes near,
 * cards with baked pictures beyond, and trees as billboards to the horizon,
 * which stand still in big chunks. Full plants and cards turn into each
 * other over a moment; cards dissolve into billboards over a band. The rings
 * are filled a step wider, as the camera may move a step before they are
 * refilled. The cards reach in to the camera, unseen, to cast the shadows
 * of the full plants too.
 * @param {!THREE.Group} group
 * @param {!Map<string, !Array<!Array<number>>>} beds
 * @return {!Array<!Object>} The ring sets, to refill in order.
 */
function rings(group, beds) {
  const near = new Map();
  for (const [kind, list] of beds) {
    const set = ringSet(group, shape(kind), material('near', 0), list, new Float32Array(list.length).fill(ring(kind) + STEP), ring(kind));
    // the cards cast the shadows of plants that have cards
    set.mesh.castShadow = !cardReach(kind);
    near.set(kind, set);
  }
  const kinds = [...beds.keys()].filter(kind => cardReach(kind) > 0);
  const t0 = performance.now();
  const bake = bakeImpostors(
    kinds,
    shape,
    kinds.map(kind => kind === 'palisade'),
  );
  window.bakeMs = Math.round(performance.now() - t0);
  // the cards, all kinds in one ring: kind, when the full plant turned, and
  // whether into the full plant, and how far they reach
  const all = kinds.flatMap((kind, k) => beds.get(kind).map(it => [it, k, kind]));
  const imp = new Float32Array(all.flatMap(([, k, kind]) => [k, -1e9, 0, cardReach(kind)]));
  let offset = 0;
  for (const kind of kinds) {
    near.get(kind).link = {data: imp, offset};
    offset += beds.get(kind).length;
  }
  const [mat, depth] = impostorMaterials(bake, EYE, false);
  const geo = cardShape(true);
  geo.setAttribute('imp', new THREE.InstancedBufferAttribute(new Float32Array(imp.length), 4));
  const cards = ringSet(
    group,
    geo,
    mat,
    all.map(a => a[0]),
    new Float32Array(all.map(a => cardReach(a[2]) + STEP)),
  );
  cards.extra = imp;
  cards.mesh.customDepthMaterial = depth;
  // the billboards, dissolving in where the cards end
  const [board] = impostorMaterials(bake, EYE, true);
  const far = all.filter(a => lasts(a[2]));
  const chunks = new Map();
  for (const a of far) {
    const key = cellKey(Math.floor(a[0][0] / FAR_CHUNK), Math.floor(a[0][1] / FAR_CHUNK));
    chunks.has(key) || chunks.set(key, []);
    chunks.get(key).push(a);
  }
  for (const items of chunks.values()) {
    const o = centreOf(items[0][0], FAR_CHUNK);
    const {mats, cols} = placements(
      items.map(a => a[0]),
      o,
    );
    const geo = cardShape(false);
    geo.setAttribute(
      'imp',
      new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(([, k, kind]) => [k, cardReach(kind), 0, 0])), 4),
    );
    const mesh = new THREE.InstancedMesh(geo, board, items.length);
    mesh.instanceMatrix.array.set(mats);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
    mesh.position.copy(o);
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return [...near.values(), cards];
}

/**
 * The centre of the chunk a plant stands in, on the ground.
 * @param {!Array<number>} it
 * @param {number} size
 * @return {!THREE.Vector3}
 */
function centreOf(it, size) {
  const x = (Math.floor(it[0] / size) + 0.5) * size;
  const y = (Math.floor(it[1] / size) + 0.5) * size;
  return new THREE.Vector3(x, groundAt(x, y), y);
}

// ------------------------------------------------------------ ground cover

const COVER_KINDS = ['grass', 'flowers', 'hay', 'fern', 'jungle', 'mushroom', 'reed', 'lily'];
const COVER_STEP = 1.5;

/**
 * What grows in one cell of ground cover, if anything, and how big.
 * @param {number} x
 * @param {number} y
 * @param {number} p A random number for the cell.
 * @return {?Array} Kind and size.
 */
function coverAt(x, y, p) {
  const wet = wetAt(x, y);
  if (wet === 2) {
    // lilies on ponds, near the bank
    const deep = wetAt(x + 9, y) + wetAt(x - 9, y) + wetAt(x, y + 9) + wetAt(x, y - 9) === 8;
    const off = wetAt(x + 3, y) + wetAt(x - 3, y) + wetAt(x, y + 3) + wetAt(x, y - 3) < 8;
    if (p > 0.16 || deep || off) {
      return null;
    }
    return ['lily', 1 + p * 5];
  }
  if (paved(x, y)) {
    return null;
  }
  if (wet === 1) {
    if (p < 0.22) return ['reed', 1 + p * 1.5];
    return p < 0.42 ? ['jungle', 1.2 + p * 2] : null;
  }
  switch (felled(x, y) ? 'meadow' : landAt(x, y)) {
    case 'forest':
      if (p < 0.3) return ['fern', 1.2 + p * 6];
      if (p < 0.4) return ['grass', 0.6 + p];
      if (p < 0.43) return ['mushroom', 0.4 + p * 2];
      return p < 0.45 ? ['jungle', 1.2 + p * 2] : null;
    case 'meadow':
    case 'park':
    case 'orchard':
    case 'cem':
    case 'play':
    case 'scrub':
      if (p < 0.34) return ['grass', 0.6 + p];
      if (p < 0.46) return ['flowers', 0.55 + p];
      return null;
    case 'farm':
      if (p < 0.28) return ['hay', 0.7 + p];
      if (p < 0.34) return ['grass', 0.6 + p];
      return null;
    case '':
      return p < 0.26 ? ['grass', 0.6 + p] : null;
  }
  if (p < 0.12) return ['grass', 0.5 + p];
  return p < 0.15 ? ['hay', 0.5 + p] : null;
}

/**
 * The pond at a point, if any.
 * @param {number} x
 * @param {number} y
 * @return {?Object} p (outline) and level.
 */
function pondAt(x, y) {
  return PONDS.find(a => pip(x, y, a.p)) || null;
}

/**
 * The height of the water surface at a point in a pond or river.
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
function waterAt(x, y) {
  const pond = pondAt(x, y);
  return Math.max(pond ? pond.level + 0.02 : -Infinity, groundAt(x, y) + 0.06);
}

/**
 * Ground cover round the camera: one mesh per kind.
 * @param {!THREE.Group} group
 * @return {function(number, number)} Refills the cover round a point.
 */
function cover(group) {
  const reach = Math.ceil(COVER / COVER_STEP);
  const max = (2 * reach + 1) ** 2;
  const meshes = COVER_KINDS.map(kind => {
    const mesh = new THREE.InstancedMesh(shapeOf(kind), material('cover', COVER), max);
    mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  /**
   * Refills the cover round a point.
   * @param {number} cx
   * @param {number} cy
   */
  function refill(cx, cy) {
    for (const mesh of meshes) {
      mesh.count = 0;
    }
    const i0 = Math.round(cx / COVER_STEP);
    const j0 = Math.round(cy / COVER_STEP);
    for (let j = j0 - reach; j <= j0 + reach; j++) {
      for (let i = i0 - reach; i <= i0 + reach; i++) {
        const x = (i + hash(i, j * 3 + 1) - 0.5) * COVER_STEP;
        const y = (j + hash(i * 5, j + 7) - 0.5) * COVER_STEP;
        if ((x - cx) ** 2 + (y - cy) ** 2 > COVER * COVER) {
          continue;
        }
        const what = coverAt(x, y, hash(i * 7 + 3, j * 11 + 5));
        if (!what) {
          continue;
        }
        const [kind, size] = what;
        const mesh = meshes[COVER_KINDS.indexOf(kind)];
        const z = kind === 'lily' ? waterAt(x, y) : groundAt(x, y) - 0.05;
        q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(i, j) * TAU);
        m4.compose(p.set(x, z, y), q, s.set(size, size * (0.8 + hash(j, i) * 0.4), size));
        mesh.setMatrixAt(mesh.count, m4);
        const g = 0.85 + hash(i + 9, j) * 0.3;
        mesh.setColorAt(mesh.count, c.setRGB(g, g, g * 0.95));
        mesh.count++;
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return refill;
}

/**
 * Builds trees, palisades, hedges and ground cover into the scene. Full
 * plants and ground cover follow the camera, refilled before a frame when it
 * has moved a few metres.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  grid = paintGrid();
  fileWays();
  const beds = new Map();
  trees(beds);
  fences(beds);
  const group = new THREE.Group();
  const stats = {};
  for (const [kind, list] of beds) {
    stats[kind] = [list.length, shape(kind).index.count / 3];
  }
  const sets = rings(group, beds);
  const refillCover = cover(group);
  scene.add(group);
  let [lx, ly] = [Infinity, Infinity];
  const full = sets.filter(set => set.ring);
  const cards = sets.filter(set => !set.ring);
  /**
   * Fills the rings round a point.
   * @param {number} x
   * @param {number} z
   */
  function around(x, z) {
    [lx, ly] = [x, z];
    for (const set of sets) {
      refill(set, x, z, performance.now() / 1000);
    }
    for (const set of cards) {
      put(set, null);
    }
    refillCover(x, z);
  }
  const view = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const last = new THREE.Matrix4();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) {
    before.call(this, renderer, sc, camera, ...rest);
    const {x, z} = camera.position;
    EYE.value.set(x, z);
    const moved = Math.hypot(x - lx, z - ly) >= STEP;
    if (moved) {
      around(x, z);
    }
    // full plants only in view; their shadows come from the cards
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (moved || !m4.equals(last)) {
      last.copy(m4);
      view.setFromProjectionMatrix(m4);
      for (const set of full) {
        put(set, set.mesh.castShadow ? null : view);
      }
    }
  };
  // for the shot tool: plants and triangles per kind, build time
  window.plantStats = {ms: Math.round(performance.now() - t0), kinds: stats};
  window.plants = group;
  // for tools: fill the rings round another point
  group.userData.around = around;
  // read-only, for tests/browser/clear-test.js
  group.userData.beds = beds;
}
