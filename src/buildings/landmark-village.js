/**
 * @fileoverview Edeka, Röckelein, the Kindergarten and the Ebrachtalhalle,
 * modelled after the real ones (LoD2 roofs and the aerial photo of the
 * Bayerische Vermessungsverwaltung, CC BY 4.0) in the painted style of the
 * Horde village:
 *
 * - "Edeka Claudia", now MeinMarkt24: a three storey house on Reumannswinder
 *   Straße with the shop below, a yellow sign with blue letters, an awning
 *   over crates of fruit and a paved car park. You can walk in.
 * - Röckelein Baustoffwerk and Werkshof: see village-works.js.
 * - Kita Villa Kunterbunt: a yellow bungalow with brown shingled gables, a
 *   bright sign, a bug hotel, a picket fence and a playground.
 * - Ebrachtalhalle: a big hall with a red hide roof, a skylight along the
 *   ridge and a foyer towards Schulstraße.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {WHITE, barrel, flame, GLOW, lin, list, meshOf, poly, quadT, rod, spike, tintedMaterial, useTiles, uvIn} from './house-mesh.js';
import {POIat} from './houses.js';
import {paintVillage} from './village-paint.js';
import {
  DOWN,
  at,
  bar,
  block,
  cover,
  extent,
  flat,
  frame,
  gable,
  gableZ,
  groundRange,
  heap,
  local,
  outline,
  paveSplat,
  sign,
  TAU,
  vary,
  wall,
} from './village-kit.js';
import {animateWorks, buildWorks, MOVERS, STEAM, WORKS} from './village-works.js';
import {fileDoor, fileHouse, fileTrunk, groundAt, pip, rng} from '../world.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['shop', 'works', 'depot', 'kindergarten', 'hall'];

// Points inside the other buildings of each site, which are claimed too.
const SHOP_MORE = [
  [1030.2, 700.8],
  [1014, 702.6],
  [1012.5, 706.4],
];
const KIGA_MORE = [
  [1424, 760.9],
  [1413.4, 759.3],
  [1417, 741],
];

/**
 * Every building with one of the points in it.
 * @param {!Array<!Array<number>>} pts
 * @return {!Array<!Object>}
 */
function buildingsAt(pts) {
  const out = [];
  for (const [x, y] of pts) {
    for (const b of MAP.buildings) {
      if (pip(x, y, b.p) && !out.includes(b)) {
        out.push(b);
      }
    }
  }
  return out;
}

const OWN = {shop: null, kiga: null, hall: null};

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  OWN.shop = POIat('shop');
  // the point of the Kita lies by its shed: take the house itself
  OWN.kiga = buildingsAt([[1442, 754]])[0] || POIat('kindergarten');
  OWN.hall = POIat('hall');
  const more = [...buildingsAt(SHOP_MORE), ...buildingsAt(KIGA_MORE), ...buildingsAt(WORKS.map(w => w.at))];
  for (const b of [OWN.shop, OWN.kiga, OWN.hall, ...more]) {
    if (b) {
      b.claimed = true;
    }
  }
}

// ------------------------------------------------------------------ sites

// Small things show within this many metres of a site, shadows a bit
// further; HYST keeps them from flipping at the edge.
const DETAIL = 110;
const SHADOW = 160;
const HYST = 15;

/** The sites: lists while building, meshes after. */
const SITES = [];

/**
 * A new site with its lists: main (always), detail (close by), ground
 * (cover on the land), up (the floors above a shop you walk into) and inner
 * (its inside).
 * @param {string} name
 * @return {!Object}
 */
function site(name) {
  const s = {
    name,
    main: list(),
    detail: list(),
    ground: list(),
    up: list(),
    inner: list(),
    box: [Infinity, Infinity, -Infinity, -Infinity],
    close: false,
  };
  SITES.push(s);
  return s;
}

/**
 * Takes a building into a site: its box, its height for the camera, filed
 * for collisions.
 * @param {!Object} s
 * @param {!Object} b
 * @param {number} top
 */
function own(s, b, top) {
  b.x0 = b.y0 = Infinity;
  b.x1 = b.y1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    b.x0 = Math.min(b.x0, b.p[i]);
    b.x1 = Math.max(b.x1, b.p[i]);
    b.y0 = Math.min(b.y0, b.p[i + 1]);
    b.y1 = Math.max(b.y1, b.p[i + 1]);
  }
  b.top = top;
  fileHouse(b);
  grow(s, b.x0, b.y0, b.x1, b.y1);
}

/**
 * Grows a site's box.
 * @param {!Object} s
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
function grow(s, x0, y0, x1, y1) {
  s.box[0] = Math.min(s.box[0], x0);
  s.box[1] = Math.min(s.box[1], y0);
  s.box[2] = Math.max(s.box[2], x1);
  s.box[3] = Math.max(s.box[3], y1);
}

/**
 * Keeps the ground in front of a door clear, as houses.js does.
 * @param {!Array<number>} mid Map point, middle of the door.
 * @param {!Array<number>} n Outward map normal.
 */
function keepDoor(mid, n) {
  for (const out of [1.2, 2.6]) {
    fileDoor(mid[0] + n[0] * out, mid[1] + n[1] * out, 1.4);
  }
}

/**
 * Inserts the points where the outline crosses a line of a frame (v = c, or
 * u = c), so wall tops under a gable run straight on every piece.
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {number} c
 * @param {number=} axis 1 for v, 0 for u.
 * @return {!Array<!Array<number>>}
 */
function splitAt(q, F, c, axis = 1) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    out.push(A);
    const a = local(F, ...A)[axis] - c;
    const b = local(F, ...B)[axis] - c;
    if (a * b < 0 && Math.abs(a) > 0.05 && Math.abs(b) > 0.05) {
      const t = a / (a - b);
      out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
  }
  return out;
}

/**
 * The frame of an edge of an outline: start, direction, outward normal,
 * length.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {{A: !Array<number>, d: !Array<number>, n: !Array<number>, len: number}}
 */
function edge(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, d, n: [d[1], -d[0]], len};
}

/**
 * The edge of an outline that faces a map point best.
 * @param {!Array<!Array<number>>} q
 * @param {!Array<number>} p
 * @param {number=} minLen
 * @return {number}
 */
function facing(q, p, minLen = 3) {
  let best = 0;
  let score = -Infinity;
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    if (E.len < minLen) {
      continue;
    }
    const mx = E.A[0] + (E.d[0] * E.len) / 2;
    const my = E.A[1] + (E.d[1] * E.len) / 2;
    const d = Math.hypot(p[0] - mx, p[1] - my);
    const k = ((p[0] - mx) * E.n[0] + (p[1] - my) * E.n[1]) / d - d / 200;
    if (k > score) {
      score = k;
      best = i;
    }
  }
  return best;
}

/**
 * A point along an edge, out from the wall, in the scene.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
const along = (E, s, out, z) => [E.A[0] + E.d[0] * s + E.n[0] * out, z, E.A[1] + E.d[1] * s + E.n[1] * out];

/**
 * A point along an edge, out from the wall, on the ground.
 * @param {!Object} E
 * @param {number} s
 * @param {number} out
 * @return {!Array<number>}
 */
function onGround(E, s, out) {
  const p = along(E, s, out, 0);
  p[1] = groundAt(p[0], p[2]);
  return p;
}

// -------------------------------------------------------------- the shop

// The colours of Edeka: yellow and blue.
const YELLOW = '#f2d23e';
const BLUE = '#1f4fa8';

/** The shop you can walk into: its building, site and floor heights. */
let SHOP = null;

/**
 * Edeka Claudia, now MeinMarkt24: a tall house on Reumannswinder Straße, the
 * shop on the ground floor towards the street, two floors of timber frame
 * above and a grey slate roof (LoD2: ridge 12.7 m, eaves 9.2 m).
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildShop(s, r) {
  const b = OWN.shop;
  if (!b) {
    return;
  }
  const q = outline(b.p);
  const F = frame(1022.2, 706.95, 21.7);
  const ext = extent(F, q);
  const [lo, hi] = groundRange(q);
  const base = hi + 0.15;
  const e = base + 9.0;
  const rise = 3.5;
  const floor1 = base + 3.6;
  const front = facing(q, [1020, 725], 6);
  const FN = edge(q, front).n;
  const plaster = lin('#f2e6cc');
  const qs = splitAt(q, F, (ext[1] + ext[3]) / 2);
  const top = (x, y) => gableZ(F, ext, e, rise, x, y);
  let door = null;
  for (let i = 0; i < qs.length; i++) {
    const E = edge(qs, i);
    const A = qs[i];
    const B = qs[(i + 1) % qs.length];
    const isFront = E.n[0] * FN[0] + E.n[1] * FN[1] > 0.95 && E.len > 5;
    const cols = Math.max(1, Math.round(E.len / 2.6));
    const doorCol = isFront ? Math.floor(cols / 2) : -1;
    if (isFront && !door) {
      door = {A, B, s0: (E.len * doorCol) / cols, s1: (E.len * (doorCol + 1)) / cols, E};
    }
    // the shop floor: windows full of goods along the street, else plaster
    wall(
      s.main,
      A,
      B,
      lo - 0.3,
      floor1,
      floor1,
      E.len / cols,
      floor1 - lo + 0.3,
      c => {
        if (isFront) {
          return c === doorCol ? 'shopDoor' : 'shopWin';
        }
        return c % 2 ? 'winWhite' : 'plaster';
      },
      plaster,
    );
    // the floors above in timber frame, gables up into the roof
    wall(s.up, A, B, floor1, top(...A), top(...B), E.len / cols, 2.7, (c, k) => ((c + k) % 2 ? 'fachWin' : 'fach'), plaster);
  }
  // a storey beam between the shop and the floors above
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    bar(s.main, along(E, -0.1, 0.12, floor1), along(E, E.len + 0.1, 0.12, floor1), 0.3, 'woodDark');
  }
  const R = gable(s.up, F, ext, e, rise, 0.7, 'slate', '#8a94a8', r, {cell: 2.6, sag: 0.08});
  bar(s.up, [R.R0[0], R.R0[1] + 0.15, R.R0[2]], [R.R1[0], R.R1[1] + 0.15, R.R1[2]], 0.4, 'woodDark', WHITE, 6);
  for (const [a, c] of [
    [R.E[0], R.R0],
    [R.E[3], R.R0],
    [R.E[1], R.R1],
    [R.E[2], R.R1],
  ]) {
    bar(s.up, [a[0], a[1] + 0.15, a[2]], [c[0], c[1] + 0.2, c[2]], 0.28, 'woodDark');
  }
  const ch = at(F, ext[0] + 3, (ext[1] + ext[3]) / 2 - 1.2, 0);
  block(s.up, ch[0], ch[2], e + 1.5, 0.45, 1.5, 0.45, (21.7 * Math.PI) / 180, 'brick');
  own(s, b, e + rise);
  // ----- the street front
  const E = door.E;
  const mid = (door.s0 + door.s1) / 2;
  const sw = Math.min(E.len - 1, 8.5);
  sign(s.main, along(E, E.len / 2, 0.2, floor1 + 0.55), E.n, sw, sw / 8, 'signShop', 0.18);
  sign(s.detail, along(E, mid + 2.4, 0.18, floor1 - 0.6), E.n, 1.6, 0.4, 'signMM', 0.08);
  // a striped awning over the windows, on posts with iron tips
  const aw0 = along(E, 0.3, 0.1, floor1 - 0.15);
  const aw1 = along(E, E.len - 0.3, 0.1, floor1 - 0.15);
  const aw2 = along(E, E.len - 0.3, 2.4, floor1 - 1.1);
  const aw3 = along(E, 0.3, 2.4, floor1 - 1.1);
  const L = (p, q2, t) => p.map((v, i) => v + (q2[i] - v) * t);
  const n = 6;
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    quadT(s.main, L(aw3, aw2, t0), L(aw3, aw2, t1), L(aw0, aw1, t1), L(aw0, aw1, t0), 'stripes', lin(k % 2 ? YELLOW : BLUE), 1);
    const v0 = L(aw3, aw2, t0);
    const v1 = L(aw3, aw2, t1);
    poly(
      s.detail,
      [v0, v1, [(v0[0] + v1[0]) / 2, v0[1] - 0.45, (v0[2] + v1[2]) / 2]],
      [uvIn('cloth', 0, 1), uvIn('cloth', 1, 1), uvIn('cloth', 0.5, 0)],
      lin(k % 2 ? BLUE : YELLOW),
      0.9,
    );
  }
  for (const t of [0.3, E.len - 0.3]) {
    const foot = onGround(E, t, 2.4);
    foot[1] -= 0.2;
    rod(s.main, foot, along(E, t, 2.4, floor1 - 1.0), 0.22, 0.2, 6, 'woodDark');
    spike(s.detail, along(E, t, 2.4, floor1 - 1.05), [0, 1, 0], 0.6, 0.16);
    fileTrunk(foot[0], foot[2], 0.2);
  }
  // banners from the floor above
  for (const t of [1.5, E.len - 1.5]) {
    const p = along(E, t, 0.16, floor1 + 2.2);
    quadT(
      s.detail,
      [p[0] + E.d[0] * 0.5, p[1] - 2.0, p[2] + E.d[1] * 0.5],
      [p[0] - E.d[0] * 0.5, p[1] - 2.0, p[2] - E.d[1] * 0.5],
      [p[0] - E.d[0] * 0.5, p[1], p[2] - E.d[1] * 0.5],
      [p[0] + E.d[0] * 0.5, p[1], p[2] + E.d[1] * 0.5],
      'bannerShop',
      lin(YELLOW),
      1,
    );
    bar(
      s.detail,
      [p[0] - E.d[0] * 0.65, p[1] + 0.05, p[2] - E.d[1] * 0.65],
      [p[0] + E.d[0] * 0.65, p[1] + 0.05, p[2] + E.d[1] * 0.65],
      0.09,
      'woodDark',
    );
  }
  // fruit and greens in crates under the awning, a barrel by the door
  const a = Math.atan2(E.d[1], E.d[0]);
  for (const [t, kind] of [
    [1.2, 'apples'],
    [2.2, 'greens'],
    [E.len - 2.2, 'carrots'],
    [E.len - 1.2, 'apples'],
  ]) {
    if (Math.abs(t - mid) < 1.3) {
      continue;
    }
    const p = onGround(E, t, 1.0);
    block(s.detail, p[0], p[2], p[1], 0.45, 0.35, 0.35, a, 'crate', WHITE, kind);
    block(s.detail, p[0], p[2], p[1] + 0.7, 0.4, 0.2, 0.3, a + 0.1, 'crate', WHITE, kind === 'apples' ? 'greens' : 'apples');
  }
  barrel(s.detail, onGround(E, mid - 1.8, 0.8), r);
  lantern(s.detail, along(E, mid - 1.3, 0.3, floor1 - 0.95));
  lantern(s.detail, along(E, mid + 1.3, 0.3, floor1 - 0.95));
  // ----- walking in
  b.open = true;
  b.walls = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    // the door lies on the street edge, maybe split at the ridge line
    const sA = (A[0] - door.A[0]) * E.d[0] + (A[1] - door.A[1]) * E.d[1];
    const off = Math.abs((A[0] - door.A[0]) * E.n[0] + (A[1] - door.A[1]) * E.n[1]);
    const dir = ((B[0] - A[0]) * E.d[0] + (B[1] - A[1]) * E.d[1]) / len;
    if (off < 0.05 && dir > 0.99 && sA <= door.s0 && sA + len >= door.s1) {
      const p = t => [A[0] + ((B[0] - A[0]) * (t - sA)) / len, A[1] + ((B[1] - A[1]) * (t - sA)) / len];
      b.walls.push(...A, ...p(door.s0 + 0.1), ...p(door.s1 - 0.1), ...B);
      continue;
    }
    b.walls.push(...A, ...B);
  }
  keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
  furnishShop(s, q, F, ext, base, floor1, door, r);
  SHOP = {b, s, floor1, base};
  // ----- the car park towards the street
  const p0 = along(E, -6, 0.4, 0);
  const p1 = along(E, E.len + 8, 0.4, 0);
  const park = [
    [p0[0], p0[2]],
    [p1[0], p1[2]],
    [p1[0] + E.n[0] * 7.5, p1[2] + E.n[1] * 7.5],
    [p0[0] + E.n[0] * 7.5, p0[2] + E.n[1] * 7.5],
  ];
  cover(s.ground, park, 'paving', '#b8b4ac', r, 2.5, 0.05);
  for (const t of [E.len + 0.5, E.len + 3.1, E.len + 5.7, -0.8, -3.4]) {
    const g0 = along(E, t, 3.4, 0);
    const g1 = along(E, t, 7.6, 0);
    lineOnGround(s.ground, [g0[0], g0[2]], [g1[0], g1[2]], 0.14);
  }
  handcart(s.detail, onGround(E, E.len + 1.4, 2.0), a + 0.4);
  for (const o of buildingsAt(SHOP_MORE)) {
    shed(s, o, r, '#e8dcc4', 'planks', '#a08060');
  }
  for (const [x, y] of park) {
    grow(s, x - 2, y - 2, x + 2, y + 2);
  }
}

/**
 * A white line painted on the ground.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} w
 */
function lineOnGround(m, a, b, w) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const nx = ((-(b[1] - a[1]) / len) * w) / 2;
  const ny = (((b[0] - a[0]) / len) * w) / 2;
  const n = Math.max(1, Math.ceil(len / 2));
  // ponytail: well over the paving, as both follow the land in their own
  // steps, up to 7 cm apart on the slope of the car park; to sit lower, take
  // the height from the paving's own triangles
  const P = (x, y) => [x, groundAt(x, y) + 0.15, y];
  for (let k = 0; k < n; k++) {
    const x0 = a[0] + ((b[0] - a[0]) * k) / n;
    const y0 = a[1] + ((b[1] - a[1]) * k) / n;
    const x1 = a[0] + ((b[0] - a[0]) * (k + 1)) / n;
    const y1 = a[1] + ((b[1] - a[1]) * (k + 1)) / n;
    quadT(m, P(x0 - nx, y0 - ny), P(x1 - nx, y1 - ny), P(x1 + nx, y1 + ny), P(x0 + nx, y0 + ny), 'white', lin('#e8e4d8'), 1);
  }
}

/**
 * A two-wheeled handcart loaded with a crate and a sack: the shopping
 * trolley of the Horde.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} a Angle.
 */
function handcart(m, p, a) {
  const g = p[1];
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (u, v, z) => [p[0] + u * c - v * s, g + z, p[2] + u * s + v * c];
  block(m, p[0], p[2], g + 0.55, 0.9, 0.08, 0.55, a, 'planks', lin('#b08860'));
  for (const v of [-0.55, 0.55]) {
    const q = P(0, v, 0);
    // a little longer than the bed, or their ends fight
    block(m, q[0], q[2], g + 0.6, 0.93, 0.15, 0.04, a, 'woodDark');
    rod(m, P(0, v * 1.12, 0.45), P(0, v * 1.32, 0.45), 0.9, 0.9, 8, 'barrelTop');
  }
  rod(m, P(-0.9, 0.3, 0.65), P(-1.9, 0.35, 0.5), 0.08, 0.07, 4, 'wood');
  rod(m, P(-0.9, -0.3, 0.65), P(-1.9, -0.35, 0.5), 0.08, 0.07, 4, 'wood');
  const c1 = P(0.3, 0, 0);
  block(m, c1[0], c1[2], g + 0.63, 0.32, 0.25, 0.3, a, 'crate', WHITE, 'apples');
  const c2 = P(-0.4, 0.1, 0);
  block(m, c2[0], c2[2], g + 0.63, 0.3, 0.22, 0.28, a + 0.3, 'sack', lin('#d8c8a0'), 'sack');
}

/**
 * A hanging lantern whose glass glows.
 * @param {!Object} m
 * @param {!Array<number>} p
 */
function lantern(m, p) {
  rod(m, [p[0], p[1] + 0.6, p[2]], [p[0], p[1] + 0.25, p[2]], 0.04, 0.04, 3, 'dark');
  rod(m, [p[0], p[1] + 0.18, p[2]], [p[0], p[1] + 0.34, p[2]], 0.36, 0.06, 6, 'dark');
  rod(m, [p[0], p[1] - 0.26, p[2]], [p[0], p[1] - 0.18, p[2]], 0.3, 0.3, 6, 'dark');
  for (let k = 0; k < 6; k++) {
    const a0 = (k / 6) * TAU;
    const a1 = ((k + 1) / 6) * TAU;
    const P = (ang, z) => [p[0] + Math.cos(ang) * 0.14, p[1] + z, p[2] + Math.sin(ang) * 0.14];
    quadT(m, P(a0, -0.18), P(a1, -0.18), P(a1, 0.18), P(a0, 0.18), 'white', lin('#ffb850'), GLOW);
  }
}

/**
 * The inside of the shop: a plank floor, shelves of goods along the walls
 * and in the middle, a counter with a till by the door, crates of fruit
 * under the windows, barrels, lamps; the ceiling under the floor above.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} base
 * @param {number} floor1
 * @param {!Object} door
 * @param {function(): number} r
 */
function furnishShop(s, q, F, ext, base, floor1, door, r) {
  const m = s.inner;
  flat(m, q, base + 0.02, 'planks', '#a88058', r, 2.6, 0.95);
  flat(s.up, q, floor1 - 0.05, 'planks', '#8a6a48', r, 2.6, 0.7);
  const a = (21.7 * Math.PI) / 180;
  const [u0, v0, u1, v1] = ext;
  const inside = (u, v) => pip(...mapAtF(F, u, v), q.flat());
  // shelves along the back wall
  for (let u = u0 + 1.4; u < u1 - 1.2; u += 1.9) {
    if (inside(u, v0 + 0.55) && inside(u - 0.9, v0 + 0.55) && inside(u + 0.9, v0 + 0.55)) {
      const p = at(F, u, v0 + 0.6, 0);
      block(m, p[0], p[2], base, 0.9, 1.0, 0.3, a, 'shelf', WHITE, 'woodDark');
    }
  }
  // two rows back to back in the middle
  for (let u = u0 + 3.5; u < u1 - 3; u += 1.9) {
    for (const [dv, turn] of [
      [-0.6, 0],
      [0, Math.PI],
    ]) {
      const p = at(F, u, (v0 + v1) / 2 - 0.5 + dv, 0);
      block(m, p[0], p[2], base, 0.9, 0.8, 0.3, a + turn, 'shelf', WHITE, 'woodDark');
    }
  }
  // the counter by the door, with a till
  const E = door.E;
  const cpos = along(E, door.s1 + 1.5, -1.3, 0);
  block(m, cpos[0], cpos[2], base, 1.1, 0.5, 0.45, a, 'planks', lin('#8a5a32'), 'woodLight');
  block(m, cpos[0], cpos[2], base + 1.0, 0.25, 0.15, 0.2, a, 'iron', lin('#c8a050'), 'dark');
  for (let t = 0.9; t < E.len - 0.6; t += 1.1) {
    if (t > door.s0 - 0.5 && t < door.s1 + 2.8) {
      continue;
    }
    const p = along(E, t, -0.8, 0);
    block(m, p[0], p[2], base, 0.4, 0.3, 0.35, a, 'crate', WHITE, ['apples', 'greens', 'carrots'][Math.floor(t * 7) % 3]);
  }
  for (const [du, dv] of [
    [1.2, 1.3],
    [1.9, 1.1],
  ]) {
    if (inside(u1 - du, v1 - dv)) {
      barrel(m, at(F, u1 - du, v1 - dv, base), r);
    }
  }
  for (let u = u0 + 3; u < u1 - 2; u += 5) {
    lantern(m, at(F, u, (v0 + v1) / 2 - 2, floor1 - 0.7));
  }
}

/**
 * A frame point on the map.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
function mapAtF(F, u, v) {
  const p = at(F, u, v, 0);
  return [p[0], p[2]];
}

/**
 * A small annex or shed: plastered walls under a flat roof.
 * @param {!Object} s
 * @param {!Object} b
 * @param {function(): number} r
 * @param {string} wallHex
 * @param {string} roofTile
 * @param {string} roofHex
 * @param {string=} wallTile
 */
function shed(s, b, r, wallHex, roofTile, roofHex, wallTile = 'plaster') {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const h = Math.max(2.2, b.h || 2.5);
  const z = hi + h;
  for (let i = 0; i < q.length; i++) {
    wall(s.main, q[i], q[(i + 1) % q.length], lo - 0.3, z, z, 2.4, z - lo + 0.3, () => wallTile, lin(wallHex));
  }
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.1, y], 0.22, 'woodDark');
  }
  flat(s.main, q, z, roofTile, roofHex, r, 2.4, 0.85);
  own(s, b, z);
}

/**
 * A stone plinth round the foot of an outline, up to a height.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number} z
 * @param {string} hex
 */
function plinth(m, q, z, hex) {
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    const n = Math.max(1, Math.round(E.len / 2.5));
    for (let k = 0; k < n; k++) {
      const s0 = (E.len * k) / n;
      const s1 = (E.len * (k + 1)) / n;
      const g0 = groundAt(...xyOf(along(E, s0, 0.08, 0))) - 0.3;
      const g1 = groundAt(...xyOf(along(E, s1, 0.08, 0))) - 0.3;
      quadT(m, along(E, s0, 0.08, g0), along(E, s1, 0.08, g1), along(E, s1, 0.08, z), along(E, s0, 0.08, z), 'stone', lin(hex), 0.9, [
        0,
        0,
        1,
        Math.min(1, (z - Math.min(g0, g1)) / 1.2),
      ]);
    }
  }
}

/**
 * A scene point as a map point.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
const xyOf = p => [p[0], p[2]];

// -------------------------------------------------------------- Kita

// The gables of the Kita from its LoD2 roof: centre, length along the ridge,
// width, ridge direction in degrees.
const KIGA_GABLES = [
  [1452.05, 760.35, 8.5, 8.0, 90],
  [1438.85, 762.55, 7.9, 7.8, 90],
  [1450.95, 745.3, 9.1, 7.9, 0],
  [1425.65, 755.5, 10.0, 8.0, 0],
  [1422.05, 744.2, 7.6, 7.4, 90],
];
const KIGA_YELLOW = '#f2d68a';
const SHINGLE = '#7a4a32';

/**
 * Kita Villa Kunterbunt: a yellow bungalow (walls 3.2 m) under a flat roof
 * rimmed with brown shingles, five shingled gables rising to 6 m, the
 * entrance with bright letters towards the garden, a bug hotel, a picket
 * fence and a playground.
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildKiga(s, r) {
  const b = OWN.kiga;
  if (!b) {
    return;
  }
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const base = hi + 0.1;
  const z = base + 3.2;
  const front = facing(q, [1430, 785], 6);
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    const cols = Math.max(1, Math.round(E.len / 2.4));
    const dc = i === front ? Math.floor(cols / 2) : -1;
    wall(
      s.main,
      q[i],
      q[(i + 1) % q.length],
      lo - 0.3,
      z,
      z,
      E.len / cols,
      z - lo + 0.3,
      c => {
        if (c === dc) {
          return 'doorGlass';
        }
        return (c + i) % 3 === 2 || E.len < 3 ? 'plaster' : c % 2 ? 'winKids' : 'winWhite';
      },
      lin(KIGA_YELLOW),
    );
    // a shingled skirt round the flat roof, leaning out; ends overlap to
    // close the corners
    const nk = Math.max(1, Math.round(E.len / 2.5));
    for (let k = 0; k < nk; k++) {
      const e0 = k === 0 ? -0.45 : (E.len * k) / nk;
      const e1 = k === nk - 1 ? E.len + 0.45 : (E.len * (k + 1)) / nk;
      quadT(
        s.main,
        along(E, e0, 0.45, z - 0.15),
        along(E, e1, 0.45, z - 0.15),
        along(E, e1, 0, z + 0.75),
        along(E, e0, 0, z + 0.75),
        'shingle',
        vary(SHINGLE, r),
        [0.8, 0.8, 1, 1],
        [0, 0, 1, 0.4],
      );
    }
    if (i === front) {
      const mid = ((dc + 0.5) * E.len) / cols;
      sign(s.main, along(E, mid, 0.55, z + 0.3), E.n, 6.4, 0.8, 'signKiga', 0.1);
      keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
      bugHotel(s.detail, onGround(E, mid - 3.2, 2.2), Math.atan2(E.n[1], E.n[0]), r);
      bunting(s.detail, along(E, 0.5, 0.5, z + 0.1), along(E, E.len - 0.5, 0.5, z + 0.1), 0.8);
    }
  }
  plinth(s.main, q, base + 0.45, '#c8beb0');
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.1, y], 0.32, 'woodDark');
  }
  flat(s.main, q, z + 0.7, 'roofSheet', '#6a625a', r, 4, 0.8);
  for (const [cx, cy, len, wid, deg] of KIGA_GABLES) {
    const F = frame(cx, cy, deg);
    const ext = [-len / 2, -wid / 2, len / 2, wid / 2];
    const G = gable(s.main, F, ext, z + 0.5, 2.3, 0.45, 'shingle', SHINGLE, r, {cell: 2.4});
    // gable ends in plaster under the shingles
    for (const [u, side] of [
      [ext[0], -1],
      [ext[2], 1],
    ]) {
      const a = at(F, u, ext[1], z + 0.4);
      const c = at(F, u, ext[3], z + 0.4);
      const t = at(F, u, 0, z + 2.7);
      poly(
        s.main,
        side < 0 ? [a, c, t] : [c, a, t],
        [uvIn('plaster', 0, 0), uvIn('plaster', 1, 0), uvIn('plaster', 0.5, 0.9)],
        lin(KIGA_YELLOW),
        0.92,
      );
    }
    bar(s.main, [G.R0[0], G.R0[1] + 0.08, G.R0[2]], [G.R1[0], G.R1[1] + 0.08, G.R1[2]], 0.22, 'woodDark');
    for (const [p, c] of [
      [G.E[0], G.R0],
      [G.E[3], G.R0],
      [G.E[1], G.R1],
      [G.E[2], G.R1],
    ]) {
      bar(s.main, [p[0], p[1] + 0.1, p[2]], [c[0], c[1] + 0.12, c[2]], 0.2, 'wood');
    }
  }
  block(s.main, 1431.5, 754.8, z, 0.4, 1.8, 0.4, 0, 'brick');
  own(s, b, z + 2.8);
  for (const o of buildingsAt(KIGA_MORE)) {
    shed(s, o, r, '#c89868', 'planks', '#8a6a48', 'planks');
  }
  playground(s, r);
}

/**
 * A bug hotel on two posts with a little roof, like the one at the Kita's
 * door: logs and cones in a box.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} a Which way it looks.
 * @param {function(): number} r
 */
function bugHotel(m, p, a, r) {
  const side = a + Math.PI / 2;
  const c = Math.cos(side);
  const sn = Math.sin(side);
  for (const k of [-0.45, 0.45]) {
    bar(m, [p[0] + c * k, p[1] - 0.2, p[2] + sn * k], [p[0] + c * k, p[1] + 1.9, p[2] + sn * k], 0.12, 'woodLight');
  }
  block(m, p[0], p[2], p[1] + 0.9, 0.5, 0.45, 0.2, side, 'crate', WHITE, 'woodLight');
  block(m, p[0], p[2], p[1] + 0.95, 0.42, 0.38, 0.22, side, 'barrelTop', WHITE, 'woodLight');
  gable(m, frame(p[0], p[2], (side * 180) / Math.PI), [-0.6, -0.3, 0.6, 0.3], p[1] + 1.85, 0.35, 0.08, 'slate', '#8a96a8', r, {cell: 1.2});
}

/**
 * Bunting: little flags of every colour on a sagging line.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} sag
 */
function bunting(m, a, b, sag) {
  const colors = ['#e83a8a', '#f0c020', '#3aa0e0', '#3ac04a', '#e8602a', '#8a3ad0'];
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(3, Math.round(len / 0.55));
  const P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t];
  const uv = [uvIn('cloth', 0, 1), uvIn('cloth', 1, 1), uvIn('cloth', 0.5, 0)];
  for (let k = 0; k < n; k++) {
    const tip = P((k + 0.35) / n);
    tip[1] -= 0.38;
    poly(m, [P(k / n), P((k + 0.7) / n), tip], uv, lin(colors[k % colors.length]), 1);
    rod(m, P(k / n), P((k + 1) / n), 0.02, 0.02, 3, 'dark');
  }
}

/**
 * The garden: a picket fence round it and a playground in the style of the
 * Horde, chunky logs and hides: a sandpit, a climbing tower with a slide,
 * swings, a seesaw and a play hut.
 * @param {!Object} s
 * @param {function(): number} r
 */
function playground(s, r) {
  const m = s.detail;
  const garden = [
    [1411.5, 763],
    [1411.5, 789.5],
    [1445.5, 789.5],
    [1455.5, 772],
    [1456, 765],
  ];
  for (let i = 0; i + 1 < garden.length; i++) {
    // a gate in the south side, by the road: the way in to the maggots
    picketFence(s, garden[i], garden[i + 1], r, i === 1 ? 18 : -1);
  }
  // a sandpit framed with logs
  // north of the hedge that crosses the garden, clear of its trees
  const sp = [1432.5, 771];
  const pit = [
    [sp[0] - 3, sp[1] - 2.2],
    [sp[0] + 3, sp[1] - 2.2],
    [sp[0] + 3, sp[1] + 2.2],
    [sp[0] - 3, sp[1] + 2.2],
  ];
  cover(s.ground, pit, 'heap', '#e8d0a0', r, 2, 0.12);
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = pit[i];
    const [bx, by] = pit[(i + 1) % 4];
    rod(m, [ax, groundAt(ax, ay) + 0.12, ay], [bx, groundAt(bx, by) + 0.12, by], 0.3, 0.3, 6, 'woodLight');
  }
  heap(m, sp[0] + 1, sp[1] + 0.5, 1.2, 0.5, '#e8d0a0', r);
  bucket(m, sp[0] - 1.5, sp[1] - 0.8, '#e83a3a');
  bucket(m, sp[0] - 0.8, sp[1] + 1.2, '#3a8ae8');
  climbTower(s, 1421.5, 775.5);
  swings(s, 1450.5, 769);
  seesaw(m, 1441, 766.5);
  playHut(s, 1439, 787.5, r);
  grow(s, 1410, 762, 1457, 791);
}

/**
 * A picket fence of dark brown boards from a to b, low enough to jump.
 * @param {!Object} s
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {function(): number} r
 * @param {number=} gate Metres from a to the middle of a gate, or -1.
 */
function picketFence(s, a, b, r, gate = -1) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const open = t => gate >= 0 && Math.abs(t - gate) < 1.1;
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const P = (t, z) => {
    const x = a[0] + d[0] * t;
    const y = a[1] + d[1] * t;
    return [x, groundAt(x, y) + z, y];
  };
  for (const z of [0.35, 0.85]) {
    for (let t = 0; t < len; t += 0.5) {
      if (!open(t) && !open(t + 0.5)) {
        bar(s.detail, P(t, z), P(Math.min(len, t + 0.5), z), 0.06, 'woodDark');
      }
    }
  }
  if (gate >= 0) {
    // the gate posts
    for (const t of [gate - 1.15, gate + 1.15]) {
      rod(s.detail, P(t, -0.1), P(t, 1.3), 0.14, 0.14, 4, 'woodDark');
    }
  }
  for (let t = 0.1; t < len; t += 0.16) {
    if (open(t)) {
      continue;
    }
    const h = 1.05;
    quadT(
      s.detail,
      P(t, -0.1),
      P(t + 0.09, -0.1),
      P(t + 0.09, h - 0.06),
      P(t, h - 0.06),
      'woodDark',
      vary('#ffffff', r, 0.3),
      1,
      [0, 0, 0.3, 1],
    );
    poly(
      s.detail,
      [P(t, h - 0.06), P(t + 0.09, h - 0.06), P(t + 0.045, h + 0.04)],
      [uvIn('woodDark', 0, 0), uvIn('woodDark', 0.3, 0), uvIn('woodDark', 0.15, 0.3)],
      WHITE,
      1,
    );
  }
  // seen from afar: one strip
  for (let t = 0; t < len; t += 1) {
    const t1 = Math.min(len, t + 1);
    if (!open(t) && !open(t1)) {
      quadT(s.main, P(t, 0), P(t1, 0), P(t1, 0.9), P(t, 0.9), 'woodDark', lin('#a08070'), 0.8, [0, 0, 1, 0.6]);
    }
  }
  // posts close enough that nobody slips through, but low: a jump clears them
  for (let t = 0; t <= len; t += 0.6) {
    if (!open(t)) {
      fileTrunk(a[0] + d[0] * t, a[1] + d[1] * t, 0.25, true);
    }
  }
}

/**
 * A little bucket.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {string} hex
 */
function bucket(m, x, y, hex) {
  const g = groundAt(x, y) + 0.1;
  rod(m, [x, g, y], [x, g + 0.28, y], 0.24, 0.3, 6, 'white', lin(hex));
}

/**
 * A climbing tower on four logs: a platform, a pointed hide roof, a ladder
 * and a slide down to the sand.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 */
function climbTower(s, x, y) {
  const m = s.detail;
  const g = groundAt(x, y);
  const h = 1.6;
  const w = 1.1;
  const corners = [
    [-w, -w],
    [w, -w],
    [w, w],
    [-w, w],
  ];
  for (const [dx, dy] of corners) {
    rod(m, [x + dx, g - 0.3, y + dy], [x + dx, g + h + 1.9, y + dy], 0.26, 0.22, 6, 'woodLight');
    fileTrunk(x + dx, y + dy, 0.2);
  }
  block(m, x, y, g + h - 0.12, w + 0.1, 0.08, w + 0.1, 0, 'planks', lin('#c09870'));
  for (const [ax, ay, bx, by] of [
    [-w, -w, w, -w],
    [w, -w, w, w],
    [-w, w, -w, -w],
  ]) {
    rod(m, [x + ax, g + h + 0.75, y + ay], [x + bx, g + h + 0.75, y + by], 0.12, 0.12, 5, 'woodLight');
  }
  // a hide roof like a little tent, red and yellow
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const z0 = g + h + 1.7;
    poly(
      s.main,
      [
        [x + ax * 1.25, z0, y + ay * 1.25],
        [x + bx * 1.25, z0, y + by * 1.25],
        [x, z0 + 1.3, y],
      ],
      [uvIn('hide', 0, 0), uvIn('hide', 1, 0), uvIn('hide', 0.5, 1)],
      lin(k % 2 ? '#d84a3a' : '#e8c040'),
      0.95,
    );
  }
  spike(m, [x, g + h + 2.95, y], [0, 1, 0], 0.6, 0.12);
  // the ladder on the west, the slide to the east
  for (const v of [-0.35, 0.35]) {
    rod(m, [x - w - 0.9, g - 0.1, y + v], [x - w, g + h, y + v], 0.08, 0.08, 4, 'wood');
  }
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    bar(m, [x - w - 0.9 + 0.9 * t, g + h * t, y - 0.35], [x - w - 0.9 + 0.9 * t, g + h * t, y + 0.35], 0.05, 'wood');
  }
  const s0 = [x + w, g + h, y];
  const s1 = [x + w + 2.8, groundAt(x + w + 2.8, y) + 0.25, y];
  quadT(
    m,
    [s0[0], s0[1], s0[2] + 0.38],
    [s1[0], s1[1], s1[2] + 0.38],
    [s1[0], s1[1], s1[2] - 0.38],
    [s0[0], s0[1], s0[2] - 0.38],
    'iron',
    lin('#e8b030'),
    1.05,
  );
  for (const v of [-0.4, 0.4]) {
    rod(m, [s0[0], s0[1] + 0.15, s0[2] + v], [s1[0], s1[1] + 0.15, s1[2] + v], 0.1, 0.1, 4, 'white', lin('#d84a3a'));
  }
}

/**
 * Swings: two A-frames of logs, a beam across and two seats on ropes.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 */
function swings(s, x, y) {
  const m = s.detail;
  const g = groundAt(x, y);
  const h = 2.5;
  for (const dx of [-1.8, 1.8]) {
    for (const dy of [-0.9, 0.9]) {
      rod(m, [x + dx, g - 0.2, y + dy], [x + dx, g + h, y], 0.2, 0.18, 6, 'woodLight');
      fileTrunk(x + dx, y + dy, 0.2);
    }
  }
  rod(m, [x - 2.1, g + h, y], [x + 2.1, g + h, y], 0.24, 0.24, 6, 'wood');
  for (const dx of [-0.8, 0.8]) {
    for (const dy of [-0.2, 0.2]) {
      rod(m, [x + dx, g + h, y + dy * 0.3], [x + dx, g + 0.55, y + dy], 0.03, 0.03, 3, 'dark');
    }
    block(m, x + dx, y, g + 0.5, 0.25, 0.04, 0.22, Math.PI / 2, 'planks', lin(dx < 0 ? '#d84a3a' : '#3a8ae8'));
  }
}

/**
 * A seesaw: a plank on a block, handles at both ends.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 */
function seesaw(m, x, y) {
  const g = groundAt(x, y);
  block(m, x, y, g - 0.1, 0.3, 0.3, 0.25, 0, 'woodDark');
  rod(m, [x - 1.9, g + 0.2, y], [x + 1.9, g + 0.7, y], 0.28, 0.28, 4, 'planks', lin('#e8c040'));
  for (const [dx, dz] of [
    [-1.5, 0.25],
    [1.5, 0.65],
  ]) {
    rod(m, [x + dx, g + dz, y], [x + dx, g + dz + 0.45, y], 0.06, 0.06, 4, 'dark');
  }
}

/**
 * A little play hut of planks with a shingled gable roof.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {function(): number} r
 */
function playHut(s, x, y, r) {
  const m = s.detail;
  const g = groundAt(x, y);
  block(m, x, y, g - 0.2, 1.1, 0.8, 0.9, 0, 'planks', lin('#c8a070'));
  gable(m, frame(x, y, 0), [-1.1, -0.9, 1.1, 0.9], g + 1.4, 0.9, 0.25, 'shingle', '#c05030', r, {cell: 1.2});
  block(m, x, y + 0.92, g, 0.3, 0.5, 0.03, 0, 'dark');
  fileTrunk(x, y, 1.2);
}

// ------------------------------------------------------------- the hall

const HALL_RED = '#7e3a2c';

/**
 * The Ebrachtalhalle: a big hall (LoD2: ridge 11 m, eaves 6 m, about 26 m
 * across) under a red hide roof on log ribs with a skylight along the
 * ridge, vent boxes on the other slope, plastered walls with timber posts
 * and a band of high windows, and the foyer under a lower roof towards
 * Schulstraße with the sign.
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildHall(s, r) {
  const b = OWN.hall;
  if (!b) {
    return;
  }
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const base = hi + 0.1;
  const F = frame(1463.15, 805.15, 117.2);
  const all = extent(F, q);
  const uEnd = local(F, 1455, 821)[0];
  const vm = 0;
  const e = base + 6;
  const rise = 5;
  const half = Math.max(vm - all[1], all[3] - vm);
  const mainExt = [all[0], vm - half, uEnd, vm + half];
  // the foyer: a lower gable beyond the end of the main roof
  const fq = q.map(([x, y]) => local(F, x, y)).filter(([u]) => u > uEnd + 0.5);
  const fExt = [uEnd, Math.min(...fq.map(p => p[1])), all[2], Math.max(...fq.map(p => p[1]))];
  const fvm = (fExt[1] + fExt[3]) / 2;
  const fe = base + 4.2;
  const fRise = 2.4;
  const inFoyer = (x, y) => local(F, x, y)[0] > uEnd + 0.05;
  const topAt = (x, y) =>
    inFoyer(x, y)
      ? fe + fRise * Math.max(0, 1 - Math.abs(local(F, x, y)[1] - fvm) / ((fExt[3] - fExt[1]) / 2))
      : gableZ(F, mainExt, e, rise, x, y);
  let qs = splitAt(q, F, vm);
  qs = splitAt(qs, F, uEnd, 0);
  qs = splitAt(qs, F, fvm);
  const FN = edge(q, facing(q, [1490, 830], 4)).n;
  const plaster = lin('#efe2c8');
  for (let i = 0; i < qs.length; i++) {
    const A = qs[i];
    const B = qs[(i + 1) % qs.length];
    const E = edge(qs, i);
    const foyer = local(F, ...A)[0] > uEnd - 0.05 && local(F, ...B)[0] > uEnd - 0.05;
    const doorHere = foyer && E.len > 4 && E.n[0] * FN[0] + E.n[1] * FN[1] > 0.7;
    const cols = Math.max(1, Math.round(E.len / 3));
    const eave = foyer ? fe : e;
    wall(
      s.main,
      A,
      B,
      base,
      topAt(...A),
      topAt(...B),
      E.len / cols,
      1.5,
      (c, k) => {
        const z = base + k * 1.5;
        const atDoor = doorHere && Math.abs(c - (cols - 1) / 2) < 1;
        if (atDoor && k < 2) {
          return 'doorGlass';
        }
        if (k === 0) {
          return 'stone';
        }
        if (z >= eave - 0.1) {
          return 'planks';
        }
        if (!foyer && k === 3) {
          return 'hallWin';
        }
        return foyer ? 'winWhite' : 'plaster';
      },
      plaster,
    );
    // big timber posts along the walls
    const np = Math.max(1, Math.round(E.len / 6));
    for (let k = 0; k <= np; k++) {
      const t = (E.len * k) / np;
      const x = E.A[0] + E.d[0] * t;
      const y = E.A[1] + E.d[1] * t;
      bar(s.main, along(E, t, 0.12, groundAt(x, y) - 0.2), along(E, t, 0.12, Math.min(eave, topAt(x, y)) - 0.1), 0.42, 'woodDark');
    }
    if (doorHere) {
      hallDoor(s, E, fe, r);
    }
    // banners of the hall under the eaves of the long walls, torches between
    if (!foyer && E.len > 15 && Math.abs(topAt(...A) - topAt(...B)) < 0.1) {
      for (let t = 6; t < E.len - 4; t += 12) {
        const p = along(E, t, 0.3, e - 0.45);
        quadT(
          s.detail,
          [p[0] + E.d[0] * 0.55, p[1] - 2.4, p[2] + E.d[1] * 0.55],
          [p[0] - E.d[0] * 0.55, p[1] - 2.4, p[2] - E.d[1] * 0.55],
          [p[0] - E.d[0] * 0.55, p[1], p[2] - E.d[1] * 0.55],
          [p[0] + E.d[0] * 0.55, p[1], p[2] + E.d[1] * 0.55],
          'bannerHall',
          lin('#a02818'),
          1,
        );
        bar(s.detail, along(E, t - 0.7, 0.3, e - 0.4), along(E, t + 0.7, 0.3, e - 0.4), 0.1, 'woodDark');
        const tp = along(E, t + 6, 0.5, base + 2.6);
        bar(s.detail, along(E, t + 6, 0.05, base + 2.4), tp, 0.1, 'dark');
        rod(s.detail, [tp[0], tp[1] - 0.1, tp[2]], [tp[0], tp[1] + 0.15, tp[2]], 0.22, 0.32, 5, 'iron', lin('#4a4440'));
        flame(s.detail, [tp[0], tp[1] + 0.12, tp[2]], 0.13);
      }
    }
  }
  // the main roof: red hides on log ribs
  const o = 0.8;
  const R = gable(s.main, F, mainExt, e, rise, o, 'hide', HALL_RED, r, {cell: 3.2, sag: 0.12});
  const ribs = Math.round((mainExt[2] - mainExt[0]) / 3.2);
  for (let k = 0; k <= ribs; k += 2) {
    const u = mainExt[0] - o + ((mainExt[2] - mainExt[0] + 2 * o) * k) / ribs;
    for (const side of [-1, 1]) {
      const out = half + o + 0.3;
      rod(
        s.main,
        at(F, u, vm + side * out, e - (rise * (o + 0.3)) / half - 0.05),
        at(F, u, vm, e + rise + 0.2),
        0.24,
        0.22,
        5,
        'woodDark',
        WHITE,
        1,
        0,
        DOWN,
      );
    }
  }
  bar(s.main, [R.R0[0], R.R0[1] + 0.25, R.R0[2]], [R.R1[0], R.R1[1] + 0.25, R.R1[2]], 0.55, 'woodDark', WHITE, 6);
  for (const [a, c] of [
    [R.E[0], R.R0],
    [R.E[3], R.R0],
    [R.E[1], R.R1],
    [R.E[2], R.R1],
  ]) {
    bar(s.main, [a[0], a[1] + 0.2, a[2]], [c[0], c[1] + 0.3, c[2]], 0.34, 'woodDark');
  }
  // the skylight along the ridge on the west slope, as in the aerial photo
  const sk0 = mainExt[0] + 5;
  const sk1 = mainExt[2] - 5;
  const zs = v => e + rise * (1 - Math.abs(v - vm) / half) + 0.3;
  const vA = vm - 0.5;
  const vB = vm - 3.0;
  quadT(s.main, at(F, sk0, vB, zs(vB)), at(F, sk1, vB, zs(vB)), at(F, sk1, vA, zs(vA)), at(F, sk0, vA, zs(vA)), 'skylight', WHITE, 1.1);
  bar(s.main, at(F, sk0, vB, zs(vB)), at(F, sk1, vB, zs(vB)), 0.16, 'woodDark');
  bar(s.main, at(F, sk0, vB, zs(vB)), at(F, sk0, vA, zs(vA)), 0.16, 'woodDark');
  bar(s.main, at(F, sk1, vB, zs(vB)), at(F, sk1, vA, zs(vA)), 0.16, 'woodDark');
  // vent boxes on the east slope
  for (let k = 0; k < 3; k++) {
    const p = at(F, mainExt[0] + 8 + k * 7, vm + 5, 0);
    block(s.main, p[0], p[2], zs(vm + 5) - 0.7, 1.0, 0.7, 1.0, (117.2 * Math.PI) / 180, 'planks', lin('#8a4a34'), 'iron');
  }
  // iron spikes along the ridge
  const len = Math.hypot(R.R1[0] - R.R0[0], R.R1[2] - R.R0[2]);
  for (let t = 1.5; t < len - 1; t += 2.2) {
    const p = R.R0.map((v, i) => v + ((R.R1[i] - v) * t) / len);
    spike(s.detail, [p[0], p[1] + 0.5, p[2]], [0, 1, 0], 1.0, 0.22);
  }
  const FR = gable(s.main, F, fExt, fe, fRise, 0.6, 'hide', '#8a3a2a', r, {cell: 3});
  bar(s.main, [FR.R0[0], FR.R0[1] + 0.2, FR.R0[2]], [FR.R1[0], FR.R1[1] + 0.2, FR.R1[2]], 0.4, 'woodDark', WHITE, 6);
  // what the two roofs leave open of the outline: flat at the eaves
  flat(s.main, q, (x, y) => (inFoyer(x, y) ? fe - 0.05 : e - 0.45), 'roofSheet', '#7a5a4a', r, 4, 0.7);
  own(s, b, e + rise);
}

/**
 * The entrance of the hall: the sign over the glass doors, banners beside
 * them, braziers and a paved forecourt down to the street.
 * @param {!Object} s
 * @param {!Object} E
 * @param {number} fe Height of the foyer's eaves.
 * @param {function(): number} r
 */
function hallDoor(s, E, fe, r) {
  const mid = E.len / 2;
  sign(s.main, along(E, mid, 0.6, fe - 0.45), E.n, 7, 0.875, 'signHall', 0.16);
  keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
  for (const t of [mid - 4.5, mid + 4.5]) {
    const p = along(E, t, 0.3, fe - 0.5);
    quadT(
      s.detail,
      [p[0] + E.d[0] * 0.5, p[1] - 2.6, p[2] + E.d[1] * 0.5],
      [p[0] - E.d[0] * 0.5, p[1] - 2.6, p[2] - E.d[1] * 0.5],
      [p[0] - E.d[0] * 0.5, p[1], p[2] - E.d[1] * 0.5],
      [p[0] + E.d[0] * 0.5, p[1], p[2] + E.d[1] * 0.5],
      'bannerHall',
      lin('#b02818'),
      1,
    );
  }
  const p0 = along(E, -2, 0, 0);
  const p1 = along(E, E.len + 2, 0, 0);
  cover(
    s.ground,
    [
      [p0[0], p0[2]],
      [p1[0], p1[2]],
      [p1[0] + E.n[0] * 9, p1[2] + E.n[1] * 9],
      [p0[0] + E.n[0] * 9, p0[2] + E.n[1] * 9],
    ],
    'paving',
    '#c8b8a0',
    r,
    2.5,
    0.05,
  );
  for (const t of [mid - 2.4, mid + 2.4]) {
    const p = onGround(E, t, 2.2);
    rod(s.detail, [p[0], p[1], p[2]], [p[0], p[1] + 1.0, p[2]], 0.18, 0.12, 5, 'woodDark');
    rod(s.detail, [p[0], p[1] + 0.9, p[2]], [p[0], p[1] + 1.25, p[2]], 0.3, 0.5, 6, 'iron', lin('#5a5450'));
    flame(s.detail, [p[0], p[1] + 1.2, p[2]], 0.18);
    fileTrunk(p[0], p[2], 0.35);
  }
}

// ------------------------------------------------------------------ build

/**
 * Builds the claimed buildings, inside and out, and files them for
 * collisions with fileHouse(). Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintVillage();
  useTiles(atlas.tile);
  const mat = tintedMaterial(atlas.map);
  const groundMat = tintedMaterial(atlas.map);
  groundMat.polygonOffset = true;
  groundMat.polygonOffsetFactor = -2;
  groundMat.polygonOffsetUnits = -4;
  const r = rng(31);
  buildShop(site('shop'), r);
  buildKiga(site('kindergarten'), r);
  buildHall(site('hall'), r);
  const works = site('works');
  // the plant paints with its own atlas: it sets plant.mat and plant.groundMat
  const plant = site('plant');
  const yards = buildWorks(works, {own: (b, top) => own(works, b, top), grow: (...a) => grow(works, ...a), keepDoor, plant, r});
  useTiles(atlas.tile);
  paveSplat(scene, yards);
  const group = new THREE.Group();
  const tris = {};
  const meshOr = (m, material, shadows) => meshOf([m], material, shadows) || new THREE.Group();
  for (const s of SITES) {
    const m = s.mat || mat;
    s.mainMesh = meshOr(s.main, m, true);
    s.detailMesh = meshOr(s.detail, m, true);
    s.groundMesh = meshOr(s.ground, s.groundMat || groundMat, false);
    s.upMesh = meshOr(s.up, m, true);
    s.innerMesh = meshOr(s.inner, m, false);
    s.detailMesh.visible = s.innerMesh.visible = false;
    group.add(s.mainMesh, s.detailMesh, s.groundMesh, s.upMesh, s.innerMesh);
    tris[s.name] = [s.main, s.detail, s.ground, s.up, s.inner].map(m => m.n / 3);
  }
  for (const M of MOVERS) {
    M.mesh = meshOf([M.m], M.mat || mat) || new THREE.Group();
    group.add(M.mesh);
  }
  steam = steamPuffs();
  group.add(steam);
  scene.add(group);
  console.log(`village: ${Math.round(performance.now() - t0)} ms, triangles main/detail/ground/up/inner ${JSON.stringify(tris)}`);
}

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

/** Whether the hero is in the shop. */
let inShop = false;
let steam = null;
let clock = 0;
let last = performance.now();

/**
 * Steam from the stacks of the works: soft white puffs that rise, swell and
 * fade, one Points for all.
 * @return {!THREE.Points}
 */
function steamPuffs() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(250,250,250,0.7)');
  grad.addColorStop(0.6, 'rgba(230,230,235,0.3)');
  grad.addColorStop(1, 'rgba(220,220,225,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const per = 8;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEAM.length * per * 3), 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 3.2, transparent: true, depthWrite: false, opacity: 0.75}),
  );
  points.frustumCulled = false;
  points.userData.per = per;
  return points;
}

/**
 * Called every frame with the hero's position: small things show close by,
 * the floors above the shop lift while the hero is inside.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const s of SITES) {
    const d = away(s.box, x, y);
    s.close = d < DETAIL + (s.close ? HYST : 0);
    s.detailMesh.visible = s.close;
    s.mainMesh.castShadow = d < SHADOW;
    s.detailMesh.castShadow = d < 60;
  }
  const works = SITES.find(s => s.name === 'works');
  animateWorks(clock, x, y);
  if (steam) {
    const pos = steam.geometry.attributes.position;
    const per = steam.userData.per;
    const near = works.close;
    STEAM.forEach(([cx, cy, cz], c) => {
      for (let k = 0; k < per; k++) {
        const i = c * per + k;
        if (!near) {
          pos.setXYZ(i, 0, -999, 0);
          continue;
        }
        const t = (clock * 0.3 + k / per + c * 0.37) % 1;
        pos.setXYZ(i, cx + t * 2.5 + Math.sin(t * 6 + c) * 0.4, cy + t * 7, cz + t * 1.2);
      }
    });
    pos.needsUpdate = true;
  }
  if (!SHOP) {
    return;
  }
  const b = SHOP.b;
  inShop = x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p);
  SHOP.s.upMesh.visible = !inShop;
  SHOP.s.innerMesh.visible = away([b.x0, b.y0, b.x1, b.y1], x, y) < 40;
}

/**
 * Keeps the camera inside the shop while the hero is in it, in front of
 * its walls.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  if (!SHOP) {
    return;
  }
  const b = SHOP.b;
  if (
    Math.max(head.x, pos.x) < b.x0 ||
    Math.min(head.x, pos.x) > b.x1 ||
    Math.max(head.z, pos.z) < b.y0 ||
    Math.min(head.z, pos.z) > b.y1
  ) {
    return;
  }
  const top = inShop ? SHOP.floor1 : b.top;
  const w = b.walls;
  let best = 1;
  for (let i = 0; i < w.length; i += 4) {
    const t = crossAt(head.x, head.z, pos.x, pos.z, w[i], w[i + 1], w[i + 2], w[i + 3]);
    if (t < best && head.y + (pos.y - head.y) * t < top) {
      best = t;
    }
  }
  if (best < 1) {
    pos.lerpVectors(head, pos, Math.max(0.05, best - 0.4 / head.distanceTo(pos)));
  }
}

/**
 * Where along a→b the segment c→d is crossed, as a fraction, or 1.
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {number} cx
 * @param {number} cy
 * @param {number} dx
 * @param {number} dy
 * @return {number}
 */
function crossAt(ax, ay, bx, by, cx, cy, dx, dy) {
  const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (!den) {
    return 1;
  }
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : 1;
}
