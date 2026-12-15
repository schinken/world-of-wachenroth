/**
 * @fileoverview Murk: the Bekleidungshaus, the Tankautomat and the
 * Waschstraße on Anton-Murk-Straße, modelled after the real ones in the
 * painted style of the village.
 *
 * Sources: the outline and the LoD2 heights (roof 10.1 m over the shop
 * floor, the annex 0.9 m lower, both porches 4.2 m), the 20 cm surface
 * model and the 20 cm aerial photo of the Bayerische Vermessungsverwaltung
 * (www.geodaten.bayern.de, CC BY 4.0) for the oriels, the rooflights, the
 * glass lantern, the rows of the car park, the canopy, the kiosk and the car
 * wash; the photos on murk.de for the colours, the lettering and the ELO
 * canopy.
 *
 * Everything is laid out in one frame along the front of the store: u runs
 * along the front towards the east-north-east, v out of it towards the car
 * park and the road (see murk/site.js).
 *
 * - The store: pale precast panels on a stone plinth under a teal cornice,
 *   V-shaped oriels in teal frames full of Dirndl, Lederhosen, tabards and
 *   gowns, MURK in teal letters with the family, the poster "Wir lieben
 *   Trachten!", two glass porches with gables, the café BACK in the annex
 *   with red parasols. You walk in through either porch: racks, mannequins,
 *   tables of folded clothes, changing booths, mirrors, the till, the café.
 * - The Tankautomat of ELO: the green canopy with the red stripe, two white
 *   columns, goblin pumps of riveted brass with glowing dials, the card
 *   machine, the price pylon in gold and silver, four chargers.
 * - The Waschstraße: a hall open at both ends that you can walk through, a
 *   gantry with three turning brushes riding back and forth, spray.
 * - The car park: red pavers in the bays, asphalt lanes, kerbed strips of
 *   grass with young trees and lamps, a shelter for handcarts.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {GLOW, landmarkMaterials} from './building-material.js';
import {WHITE, drum, lin, list, meshOf, poly, quadT, rod, spike, uvIn, withTiles} from './house-mesh.js';
import {POIat} from './houses.js';
import {TEAL, paintMurk} from './murk-paint.js';
import {bar, flat, local, outline, vary, wall} from './village-kit.js';
import {clampToWalls, fileDoor, fileTrunk, groundAt, lampAt, pip, rng} from '../world.js';
import {A, F, M, G, P, PG, grow, own, boxOf, away} from './murk/site.js';
import {cube, all, upright, pave, kerb, ball, lantern, bin, disc} from './murk/shapes.js';
import {buildStore} from './murk/store.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['murk', 'fuel', 'carwash'];

// Other buildings of the site, by a point inside: the kiosk of the filling
// station and the shelter for handcarts on the car park.
const KIOSK_AT = [1906.6, 885.6];
const SHELTER_AT = [1921.2, 836];

// Small things show within this many metres of a site; HYST keeps them from
// flipping at the edge. The inside shows within INSIDE metres.
const DETAIL = 100;
const SHADOW = 160;
const HYST = 12;
const INSIDE = 45;

const OWN = {store: null, fuel: null, wash: null, kiosk: null, shelter: null};

/**
 * The building with a point in it.
 * @param {!Array<number>} p
 * @return {?Object}
 */
const buildingAt = p => MAP.buildings.find(b => pip(p[0], p[1], b.p)) || null;

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  OWN.store = POIat('murk');
  OWN.fuel = POIat('fuel');
  OWN.wash = POIat('carwash');
  OWN.kiosk = buildingAt(KIOSK_AT);
  OWN.shelter = buildingAt(SHELTER_AT);
  for (const b of Object.values(OWN)) {
    if (b) {
      b.claimed = true;
    }
  }
}

// ------------------------------------------------------------------ sites

/** The sites: lists while building, meshes after. */
const SITES = [];

/**
 * A new site with its lists: main (always), detail (close by), ground
 * (cover on the land), up (roofs lifted while the hero is inside), inner
 * and floor (the inside).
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
    floor: list(),
    box: [Infinity, Infinity, -Infinity, -Infinity],
    close: false,
  };
  SITES.push(s);
  return s;
}

/**
 * Ground cover over a frame rectangle with holes cut out: the rectangle is
 * split at the cells of 2.5 m and at the edges of the holes, and every piece
 * outside them is laid, mapped onto its part of the tile.
 * @param {!Object} m
 * @param {number} u0
 * @param {number} v0
 * @param {number} u1
 * @param {number} v1
 * @param {!Array<!Array<number>>} holes u0, v0, u1, v1 each.
 * @param {string} tile
 * @param {function(): number} r
 */
function cover(m, u0, v0, u1, v1, holes, tile, r) {
  const cell = 2.5;
  const cuts = (a, b, k) => {
    const out = new Set();
    for (let t = a; t <= b + 0.001; t += cell) {
      out.add(+t.toFixed(3));
    }
    for (const h of holes) {
      for (const t of [h[k], h[k + 2]]) {
        if (t > a && t < b) {
          out.add(+t.toFixed(3));
        }
      }
    }
    return [...out].sort((x, y) => x - y);
  };
  const us = cuts(u0, u1, 0);
  const vs = cuts(v0, v1, 1);
  const Q = (u, v) => PG(u, v, 0.05);
  for (let i = 0; i + 1 < us.length; i++) {
    for (let j = 0; j + 1 < vs.length; j++) {
      const [a, b, c, d] = [us[i], us[i + 1], vs[j], vs[j + 1]];
      const mu = (a + b) / 2;
      const mv = (c + d) / 2;
      if (holes.some(h => mu > h[0] && mu < h[2] && mv > h[1] && mv < h[3])) {
        continue;
      }
      // the part of the cell this piece is
      const s0 = ((a - u0) / cell) % 1;
      const t0 = ((c - v0) / cell) % 1;
      quadT(m, Q(a, d), Q(b, d), Q(b, c), Q(a, c), tile, vary('#ffffff', r, 0.04), 0.95, [
        s0,
        t0,
        s0 + (b - a) / cell,
        t0 + (d - c) / cell,
      ]);
    }
  }
}

/**
 * A kerbed island of grass, a rectangle in the frame.
 * @param {!Object} s
 * @param {number} u0
 * @param {number} v0
 * @param {number} u1
 * @param {number} v1
 * @param {function(): number} r
 */
function island(s, u0, v0, u1, v1, r) {
  pave(s.ground, u0, v0, u1, v1, 'grass', '#ffffff', r, 2.5, 2.5, 0.12);
  const c = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];
  for (let i = 0; i < 4; i++) {
    kerb(s.detail, c[i], c[(i + 1) % 4]);
  }
}

/**
 * A young tree: a thin trunk with a stake and a crown of three lumps of
 * leaves, as the ones planted in the strips of the car park.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {function(): number} r
 */
function youngTree(s, u, v, r) {
  const p = PG(u, v);
  const h = 4.2 + r() * 1.4;
  rod(s.detail, [p[0], p[1] - 0.2, p[2]], [p[0], p[1] + h * 0.7, p[2]], 0.18, 0.09, 5, 'bark');
  rod(s.detail, [p[0] + 0.3, p[1] - 0.2, p[2]], [p[0] + 0.3, p[1] + 1.6, p[2]], 0.08, 0.08, 4, 'woodLight');
  const tint = vary('#a8d060', r, 0.22);
  const a = r() * Math.PI * 2;
  ball(s.main, [p[0], p[1] + h * 0.72, p[2]], 1.05, tint);
  for (const k of [0, 1]) {
    const b = a + k * 2.4;
    ball(s.main, [p[0] + Math.cos(b) * 0.65, p[1] + h * 0.58, p[2] + Math.sin(b) * 0.65], 0.78, vary('#90c050', r, 0.2));
  }
  fileTrunk(...M(u, v), 0.25);
}

/**
 * A lamp post of the car park: a dark iron post with a lantern on an arm.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function lampPost(s, u, v) {
  const p = PG(u, v);
  const iron = lin('#2a2c30');
  rod(s.main, [p[0], p[1] - 0.2, p[2]], [p[0], p[1] + 5.6, p[2]], 0.18, 0.12, 6, 'iron', iron);
  rod(s.detail, [p[0], p[1], p[2]], [p[0], p[1] + 0.6, p[2]], 0.32, 0.22, 6, 'iron', iron);
  const head = P(u + 0.7, v, p[1] + 5.5);
  rod(s.detail, [p[0], p[1] + 5.5, p[2]], head, 0.06, 0.06, 4, 'iron', iron);
  lantern(s.detail, [head[0], head[1] - 0.55, head[2]], 1.2);
  spike(s.detail, [p[0], p[1] + 5.6, p[2]], [0, 1, 0], 0.4, 0.12, 'brass');
  fileTrunk(...M(u, v), 0.2);
  lampAt(...M(u, v), '#ffb850', 12);
}

// ------------------------------------------------------- filling station

/** Frame rectangles the car park leaves to others: u0, v0, u1, v1. */
const NOPAVE = [];

/**
 * The Tankautomat of ELO: the green canopy with the red stripe and the
 * plate, two white columns, the island with two goblin pumps and the card
 * machine, the price pylon, placards, the kiosk and four chargers.
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildFuel(s, r) {
  const b = OWN.fuel;
  if (!b) {
    return;
  }
  const {u, v, hu, hv} = boxOf(b);
  const g = G(u, v);
  const zc = g + 4.05;
  const zt = zc + 0.9;
  const o = 0.1;
  // the fascia all round, read from outside
  const C = [
    [u - hu - o, v + hv + o],
    [u + hu + o, v + hv + o],
    [u + hu + o, v - hv - o],
    [u - hu - o, v - hv - o],
  ];
  for (let i = 0; i < 4; i++) {
    const a = C[i];
    const c = C[(i + 1) % 4];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const n = Math.max(1, Math.round(len / 3));
    for (let k = 0; k < n; k++) {
      const p0 = [a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n];
      const p1 = [a[0] + ((c[0] - a[0]) * (k + 1)) / n, a[1] + ((c[1] - a[1]) * (k + 1)) / n];
      upright(s.main, p0, p1, zc, zt, 'eloFascia', WHITE, i % 2 ? 0.9 : 1);
    }
  }
  const R = C.map(([uu, vv]) => P(uu, vv, zt - 0.05));
  quadT(s.main, R[0], R[1], R[2], R[3], 'roofFlat', lin('#a8a8a4'), 1);
  const U = C.map(([uu, vv]) => P(uu, vv, zc + 0.02));
  quadT(s.main, U[3], U[2], U[1], U[0], 'canopyUnder', WHITE, 0.9);
  for (const du of [-4, -1.3, 1.3, 4]) {
    for (const dv of [-2, 2]) {
      const [pu, pv] = [u + du, v + dv];
      quadT(
        s.detail,
        P(pu - 0.3, pv + 0.3, zc - 0.03),
        P(pu + 0.3, pv + 0.3, zc - 0.03),
        P(pu + 0.3, pv - 0.3, zc - 0.03),
        P(pu - 0.3, pv - 0.3, zc - 0.03),
        'glow',
        lin('#fff4e0'),
        GLOW,
      );
    }
  }
  // the ELO plate at the west end of both long sides, standing proud
  for (const side of [1, -1]) {
    const vv = v + side * (hv + o + 0.06);
    const a = side > 0 ? [u - hu + 0.1, vv] : [u - hu + 2.7, vv];
    const c = side > 0 ? [u - hu + 2.7, vv] : [u - hu + 0.1, vv];
    upright(s.main, a, c, zc - 0.1, zt + 0.35, 'eloLogo', WHITE, 1.05);
  }
  // the island: a kerbed plinth with columns, pumps and the card machine
  cube(s.main, u, v, g - 0.1, hu - 1.2, 0.75, 0.28, ['hazard', 'hazard', 'kerb', 'kerb', 'paveGrey']);
  const zi = g + 0.18;
  for (const du of [-3.4, 3.4]) {
    cube(s.main, u + du, v, zi, 0.24, 0.24, zc - zi, all('white'), lin('#f4f2ee'));
    cube(s.detail, u + du, v, zi, 0.3, 0.3, 0.4, all('plinth'));
    cube(s.detail, u + du, v, zi + 1.2, 0.27, 0.27, 0.12, all('brass'));
    cube(s.detail, u + du, v, zc - 0.4, 0.27, 0.27, 0.12, all('brass'));
    upright(s.detail, [u + du - 0.22, v + 0.25], [u + du + 0.22, v + 0.25], zi + 1.4, zi + 1.95, 'placard');
  }
  for (const du of [-1.7, 1.8]) {
    pump(s, u + du, v, zi);
  }
  automat(s, u, v, zi);
  pylon(s, u - hu - 3.5, v + 5.5);
  for (const du of [-9, -6.5]) {
    const g0 = G(u + du, v + 7.2);
    for (const k of [-0.5, 0.5]) {
      rod(s.detail, PG(u + du + k, v + 7.2, -0.2), PG(u + du + k, v + 7.2, 1.85), 0.05, 0.05, 4, 'iron');
    }
    upright(s.detail, [u + du - 0.6, v + 7.25], [u + du + 0.6, v + 7.25], g0 + 0.35, g0 + 1.85, 'placard');
  }
  pave(s.ground, u - hu - 1, v - hv - 1, u + hu + 1, v + hv + 1, 'paveGrey', '#c8c4bc', r, 2.5, 2.5, 0.07);
  NOPAVE.push([u - hu - 1, v - hv - 1, u + hu + 1, v + hv + 1]);
  // only the island blocks the hero: the canopy is filed with walls round it
  own(b, zt, [
    [
      [u - hu + 1.2, v - 0.75],
      [u + hu - 1.2, v - 0.75],
      [u + hu - 1.2, v + 0.75],
      [u - hu + 1.2, v + 0.75],
      [u - hu + 1.2, v - 0.75],
    ],
  ]);
  for (const [cu, cv] of [
    [-57, 86.5],
    [-54, 86.5],
    [-57, 91.5],
    [-54, 91.5],
  ]) {
    charger(s, cu, cv);
  }
  kiosk(s, r);
  grow(s, [
    [u - hu - 6, v - hv - 4],
    [u + hu + 4, v + hv + 8],
    [-58, 85],
  ]);
}

/**
 * A fuel pump as a goblin would build it: the steel cabinet with the ELO
 * panel on both faces, a riveted brass tank on top with glowing gauges,
 * hoses to nozzles in holsters.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {number} z
 */
function pump(s, u, v, z) {
  cube(s.main, u, v, z, 0.48, 0.3, 2.0, ['chrome', 'chrome', 'pump', 'pump', 'chrome']);
  rod(s.main, P(u - 0.42, v, z + 2.25), P(u + 0.42, v, z + 2.25), 0.5, 0.5, 8, 'brass');
  for (const k of [-0.25, 0.25]) {
    rod(s.detail, P(u + k - 0.03, v, z + 2.25), P(u + k + 0.03, v, z + 2.25), 0.54, 0.54, 8, 'iron', lin('#3a3a3a'));
  }
  for (const side of [1, -1]) {
    const gp = P(u, v + side * 0.27, z + 2.13);
    drum(s.detail, gp, 0.12, 0.12, 0.24, 6, 'glow', lin('#80ffb0'));
    const h0 = P(u + 0.5, v + side * 0.15, z + 1.7);
    const h1 = P(u + 0.75, v + side * 0.5, z + 0.9);
    const h2 = P(u + 0.52, v + side * 0.32, z + 1.25);
    rod(s.detail, h0, h1, 0.06, 0.06, 4, 'rubber');
    rod(s.detail, h1, h2, 0.06, 0.06, 4, 'rubber');
    cube(s.detail, u + 0.52, v + side * 0.32, z + 1.15, 0.06, 0.08, 0.25, all('brass'));
    quadT(
      s.detail,
      P(u - 0.3, v + side * 0.31, z + 1.62),
      P(u + 0.3, v + side * 0.31, z + 1.62),
      P(u + 0.3, v + side * 0.31, z + 1.85),
      P(u - 0.3, v + side * 0.31, z + 1.85),
      'glow',
      lin('#ffb040'),
      GLOW,
    );
  }
  spike(s.detail, P(u, v, z + 2.5), [0, 1, 0], 0.35, 0.1, 'brass');
}

/**
 * The card machine of the Tankautomat between the pumps, an amber lamp on
 * top.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {number} z
 */
function automat(s, u, v, z) {
  cube(s.main, u, v, z, 0.42, 0.32, 1.75, ['white', 'white', 'tankAuto', 'tankAuto', 'white'], lin('#ecebe6'));
  cube(s.detail, u, v, z + 1.75, 0.46, 0.36, 0.08, all('brass'));
  drum(s.detail, P(u, v, z + 1.83), 0.12, 0.1, 0.2, 6, 'glow', lin('#ffa020'), 'glow');
}

/**
 * The price pylon: a tall board on two posts, the prices on both faces.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function pylon(s, u, v) {
  const g = G(u, v);
  for (const du of [-0.7, 0.7]) {
    cube(s.main, u + du, v, g - 0.2, 0.1, 0.1, 5.4, all('iron'), lin('#2a5a2a'));
  }
  const z0 = g + 1.0;
  const z1 = g + 5.4;
  upright(s.main, [u - 0.8, v + 0.12], [u + 0.8, v + 0.12], z0, z1, 'prices', WHITE, 1.05);
  upright(s.main, [u + 0.8, v - 0.12], [u - 0.8, v - 0.12], z0, z1, 'prices', WHITE, 1.05);
  cube(s.main, u, v, z1, 0.85, 0.15, 0.15, all('brass'));
  cube(s.detail, u, v, g - 0.1, 1.0, 0.35, 0.4, all('plinth'));
  fileTrunk(...M(u, v), 0.9);
}

/**
 * A charger for carts: a slim pillar with a glowing teal panel and a cable.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function charger(s, u, v) {
  const g = G(u, v);
  cube(s.detail, u, v, g - 0.1, 0.4, 0.4, 0.15, all('kerb'));
  cube(s.main, u, v, g, 0.2, 0.14, 1.6, all('white', 'iron'), lin('#e8eaec'));
  for (const side of [1, -1]) {
    const f = v + side * 0.16;
    quadT(
      s.detail,
      P(u - side * 0.12, f, g + 1.1),
      P(u + side * 0.12, f, g + 1.1),
      P(u + side * 0.12, f, g + 1.45),
      P(u - side * 0.12, f, g + 1.45),
      'glow',
      lin('#40e0f0'),
      GLOW,
    );
  }
  cube(s.detail, u, v, g + 1.6, 0.24, 0.18, 0.12, all('white'), lin(TEAL));
  rod(s.detail, P(u + 0.2, v + 0.05, g + 1.0), P(u + 0.35, v + 0.1, g + 0.6), 0.05, 0.05, 4, 'rubber');
  rod(s.detail, P(u + 0.35, v + 0.1, g + 0.6), P(u + 0.22, v + 0.1, g + 0.3), 0.05, 0.05, 4, 'rubber');
  spike(s.detail, P(u, v, g + 1.6), [0, 1, 0], 0.25, 0.08, 'brass');
  fileTrunk(...M(u, v), 0.35);
}

/**
 * The kiosk of the station: a small plastered house under a flat roof of
 * rusty sheet, a steel door, the ELO plate, an air post beside.
 * @param {!Object} s
 * @param {function(): number} r
 */
function kiosk(s, r) {
  const b = OWN.kiosk;
  if (!b) {
    return;
  }
  const q = outline(b.p);
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, y] of q) {
    lo = Math.min(lo, groundAt(x, y));
    hi = Math.max(hi, groundAt(x, y));
  }
  const z = hi + 3.1;
  for (let i = 0; i < q.length; i++) {
    const A0 = q[i];
    const B0 = q[(i + 1) % q.length];
    const len = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]);
    wall(
      s.main,
      A0,
      B0,
      lo - 0.3,
      z,
      z,
      len / Math.max(1, Math.round(len / 2.5)),
      z - lo + 0.3,
      (c, k, nc) => (len > 4 && c === nc - 1 ? 'rollDoor' : 'panel'),
      lin('#e8e2d4'),
    );
  }
  flat(s.main, q, z, 'roofFlat', '#8a5a3a', r, 3, 0.85);
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.15, y], 0.2, 'woodDark');
  }
  const {u, v, hu, hv} = boxOf(b);
  upright(s.main, [u - hu - 0.08, v - 0.9], [u - hu - 0.08, v + 0.9], z - 1.0, z - 0.1, 'eloLogo', WHITE, 1);
  const ap = [u - hu - 1.2, v - hv + 0.8];
  cube(s.detail, ap[0], ap[1], G(...ap), 0.2, 0.2, 1.4, all('white', 'iron'), lin('#3a7ad8'));
  rod(s.detail, PG(ap[0] + 0.2, ap[1], 1.2), PG(ap[0] + 0.45, ap[1] + 0.2, 0.5), 0.05, 0.05, 4, 'rubber');
  fileTrunk(...M(...ap), 0.3);
  bin(s.detail, u - hu - 1.2, v + hv - 0.5);
  own(b, z);
}

// ------------------------------------------------------------- car wash

/** The car wash you can walk through: its building, gantry and spray. */
let WASH = null;

/**
 * The Waschstraße: a hall open at both ends, panels on a stone plinth, the
 * board on both long sides, the programmes at the entrance, a blue gantry
 * with three brushes that rides back and forth inside, vacuum posts at the
 * exit.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {!THREE.Material} mat
 */
function buildWash(s, r, mat) {
  const b = OWN.wash;
  if (!b) {
    return;
  }
  const {u, v, hu, hv} = boxOf(b);
  const base = G(u, v) + 0.05;
  const z = base + 4.6;
  const zo = base + 3.3;
  const white = lin('#f0f2f4');
  for (const side of [1, -1]) {
    const vv = v + side * hv;
    // outside to the right of A→B for wall()
    wall(
      s.main,
      M(u + side * hu, vv),
      M(u - side * hu, vv),
      base - 2.5,
      z,
      z,
      hu / 2,
      2.5,
      (c, k) => (k === 1 ? 'washWall' : 'panel'),
      white,
    );
    upright(s.main, [u - side * 2.6, vv + side * 0.1], [u + side * 2.6, vv + side * 0.1], z - 1.55, z - 0.25, 'signWash', WHITE, 1.05);
    // the inside, tiled to the lintel
    wall(
      s.inner,
      M(u - side * hu, vv - side * 0.08),
      M(u + side * hu, vv - side * 0.08),
      base - 0.1,
      z - 0.1,
      z - 0.1,
      1.45,
      1.5,
      () => 'washTiles',
      WHITE,
    );
  }
  for (const end of [1, -1]) {
    const uu = u + end * hu;
    wall(s.main, M(uu, v - end * hv), M(uu, v + end * hv), zo, z, z, hv, z - zo, () => 'panel', white);
    for (const side of [-1, 1]) {
      cube(s.main, uu, v + side * (hv - 0.3), base - 0.3, 0.3, 0.3, zo - base + 0.3, all('hazard', 'white'));
    }
    cube(s.main, uu - end * 0.3, v, zo - 0.05, 0.25, hv - 0.1, 0.5, all('rollDoor', 'iron'), lin('#b8bcc0'));
  }
  const C = [
    [u - hu, v - hv],
    [u + hu, v - hv],
    [u + hu, v + hv],
    [u - hu, v + hv],
  ];
  for (const [cu, cv] of C) {
    bar(s.main, PG(cu, cv, -0.3), P(cu, cv, z + 0.05), 0.4, 'iron', lin('#2a5ad0'));
    spike(s.detail, P(cu, cv, z + 0.3), [0, 1, 0], 0.5, 0.14, 'brass');
  }
  // puddles at the exit
  for (const [pu, pv, pr] of [
    [u + hu + 1.6, v + 0.6, 1.3],
    [u + hu + 3.4, v - 1.2, 0.8],
    [u - hu - 1.2, v - 0.4, 0.7],
  ]) {
    const n = 9;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2;
      const a1 = ((k + 1) / n) * Math.PI * 2;
      const rr = a => pr * (0.75 + 0.25 * Math.sin(a * 3 + pu));
      poly(
        s.ground,
        [
          PG(pu, pv, 0.08),
          PG(pu + Math.cos(a0) * rr(a0) * 1.4, pv + Math.sin(a0) * rr(a0), 0.08),
          PG(pu + Math.cos(a1) * rr(a1) * 1.4, pv + Math.sin(a1) * rr(a1), 0.08),
        ],
        [uvIn('white', 0.3, 0.5), uvIn('white', 0.6, 0.4), uvIn('white', 0.7, 0.6)],
        lin('#3e5a72'),
        0.8,
      );
    }
  }
  quadT(s.up, P(...C[3], z), P(...C[2], z), P(...C[1], z), P(...C[0], z), 'roofFlat', lin('#b0aea8'), 0.95);
  for (let i = 0; i < 4; i++) {
    bar(s.main, P(...C[i], z + 0.1), P(...C[(i + 1) % 4], z + 0.1), 0.35, 'white', lin(TEAL));
  }
  pave(s.ground, u - hu - 0.5, v - hv + 0.1, u + hu + 0.5, v + hv - 0.1, 'washTiles', '#ffffff', r, 2.5, 2.0, 0.07);
  NOPAVE.push([u - hu - 0.5, v - hv, u + hu + 0.5, v + hv]);
  bar(s.detail, PG(u - hu, v - 1.0, 0.12), PG(u + hu, v - 1.0, 0.12), 0.18, 'hazard');
  // the gantry and its brushes, moved in update(): x along u, z along v
  const gantry = new THREE.Group();
  const posts = list();
  const H = 3.0;
  const half = hv - 0.55;
  const blue = lin('#2a5ad0');
  for (const side of [-1, 1]) {
    boxAt(posts, 0, side * half, 0, 0.22, 0.18, H, 'iron', blue);
    boxAt(posts, 0, side * (half + 0.1), 0, 0.32, 0.25, 0.25, 'iron', lin('#1a1a1a'));
  }
  boxAt(posts, 0, 0, H - 0.1, 0.3, half + 0.2, 0.35, 'iron', blue);
  boxAt(posts, 0, 0, H + 0.25, 0.5, 0.6, 0.35, 'brass', WHITE);
  gantry.add(meshOf([posts], mat) || new THREE.Group());
  const brushes = [];
  for (const side of [-1, 1]) {
    const bm = brushMesh(1.15, 2.4, mat);
    bm.position.set(0.55, 0.15, side * (half - 0.75));
    gantry.add(bm);
    brushes.push({mesh: bm, dir: side});
  }
  // the brush across the top lies along z
  const holder = new THREE.Object3D();
  holder.position.set(-0.45, 2.25, 0);
  holder.rotation.x = Math.PI / 2;
  const topBrush = brushMesh(0.95, 2 * half - 0.2, mat);
  topBrush.position.y = -(half - 0.1);
  holder.add(topBrush);
  gantry.add(holder);
  brushes.push({mesh: topBrush, dir: 1});
  gantry.rotation.y = -A;
  MOVERS.push(gantry);
  own(b, z, [
    [
      [u - hu, v - hv],
      [u + hu, v - hv],
    ],
    [
      [u + hu, v + hv],
      [u - hu, v + hv],
    ],
  ]);
  // keep cars and props out of the bay and its ends
  for (let t = -hu - 2; t <= hu + 2; t += 2.5) {
    fileDoor(...M(u + t, v), 1.6);
  }
  for (const dv of [-2.5, 2.5]) {
    vacuum(s, u + hu + 5, v + dv);
  }
  const mp = [u - hu - 2.5, v + hv - 0.3];
  const gm = G(...mp);
  cube(s.main, mp[0], mp[1], gm - 0.1, 0.12, 0.12, 3.0, all('iron'), lin('#1a3a7a'));
  upright(s.main, [mp[0] - 0.14, mp[1] - 0.55], [mp[0] - 0.14, mp[1] + 0.55], gm + 0.9, gm + 2.9, 'washMenu', WHITE, 1.05);
  fileTrunk(...M(...mp), 0.3);
  const spray = sprayPoints();
  MOVERS.push(spray);
  WASH = {
    b,
    s,
    u,
    v,
    hu,
    hv,
    base,
    top: z,
    gantry,
    brushes,
    spray,
    off: 0,
    spin: 6,
    floor: [
      [u - hu, v - hv],
      [u + hu, v - hv],
      [u + hu, v + hv],
      [u - hu, v + hv],
    ].flatMap(p => M(...p)),
    inside: false,
  };
  grow(s, [
    [u - hu - 6, v - hv - 2],
    [u + hu + 7, v + hv + 2],
  ]);
}

/**
 * A box in a local list (x along u, z along v, y up), every face the whole
 * tile.
 * @param {!Object} m
 * @param {number} x
 * @param {number} z
 * @param {number} y Foot.
 * @param {number} hx
 * @param {number} hz
 * @param {number} h
 * @param {string} tile
 * @param {!Array<number>} tint
 */
function boxAt(m, x, z, y, hx, hz, h, tile, tint) {
  const K = (i, k, j) => [x + i * hx, y + k * h, z + j * hz];
  const faces = [
    [K(1, 0, 1), K(1, 0, -1), K(1, 1, -1), K(1, 1, 1), 0.8],
    [K(-1, 0, -1), K(-1, 0, 1), K(-1, 1, 1), K(-1, 1, -1), 0.8],
    [K(-1, 0, 1), K(1, 0, 1), K(1, 1, 1), K(-1, 1, 1), 0.9],
    [K(1, 0, -1), K(-1, 0, -1), K(-1, 1, -1), K(1, 1, -1), 0.9],
    [K(-1, 1, 1), K(1, 1, 1), K(1, 1, -1), K(-1, 1, -1), 1],
  ];
  for (const [a, b, c, d, sh] of faces) {
    quadT(m, a, b, c, d, tile, tint, sh);
  }
}

/**
 * A brush of the car wash: a cylinder of bristles on a steel core, standing
 * along y from 0 to h, turned about its axis in update().
 * @param {number} rad
 * @param {number} h
 * @param {!THREE.Material} mat
 * @return {!THREE.Object3D}
 */
function brushMesh(rad, h, mat) {
  const m = list();
  drum(m, [0, 0, 0], rad * 0.8, rad, 0.25, 10, 'brush', WHITE, null, 2);
  drum(m, [0, 0.25, 0], rad, rad, h - 0.5, 10, 'brush', WHITE, null, 2);
  drum(m, [0, h - 0.25, 0], rad, rad * 0.8, 0.25, 10, 'brush', WHITE, 'chrome', 2);
  drum(m, [0, -0.1, 0], 0.1, 0.1, h + 0.3, 4, 'chrome');
  const mesh = meshOf([m], mat) || new THREE.Object3D();
  mesh.castShadow = false;
  return mesh;
}

/**
 * Spray of water round the gantry: bluish droplets in one Points.
 * @return {!THREE.Points}
 */
function sprayPoints() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(235,248,255,0.9)');
  grad.addColorStop(0.5, 'rgba(190,225,250,0.45)');
  grad.addColorStop(1, 'rgba(180,220,250,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const n = 90;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 0.45, transparent: true, depthWrite: false, opacity: 0.85}),
  );
  pts.frustumCulled = false;
  return pts;
}

/**
 * A vacuum post: a riveted drum on a pillar with a hose hanging in a loop.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function vacuum(s, u, v) {
  const g = G(u, v);
  cube(s.main, u, v, g - 0.1, 0.25, 0.25, 1.4, all('iron'), lin('#2a5ad0'));
  drum(s.main, P(u, v, g + 1.3), 0.45, 0.45, 0.7, 8, 'brass', WHITE, 'iron');
  drum(s.detail, P(u, v, g + 2.0), 0.2, 0.05, 0.25, 6, 'iron');
  quadT(
    s.detail,
    P(u - 0.15, v + 0.27, g + 0.8),
    P(u + 0.15, v + 0.27, g + 0.8),
    P(u + 0.15, v + 0.27, g + 1.1),
    P(u - 0.15, v + 0.27, g + 1.1),
    'glow',
    lin('#80ff90'),
    GLOW,
  );
  let prev = P(u + 0.25, v, g + 1.1);
  for (let k = 1; k <= 6; k++) {
    const a = (k / 6) * Math.PI * 1.6;
    const next = P(u + 0.35 + Math.sin(a) * 0.3, v + 0.1, g + 1.1 - (1 - Math.cos(a)) * 0.35);
    rod(s.detail, prev, next, 0.07, 0.07, 4, 'rubber');
    prev = next;
  }
  fileTrunk(...M(u, v), 0.45);
}

// ------------------------------------------------------------- car park

// The blocks of bays: u0, u1, v0, v1, and whether it is two rows back to
// back with a strip of grass between (read off the aerial photo).
const BLOCKS = [
  [-55, -22.5, 32, 44.5, true],
  [-17.5, 17.5, 32, 44.5, true],
  [22.5, 47.5, 39.5, 44.5, false],
  [-55, -22.5, 49.5, 62, true],
  [-17.5, 17.5, 49.5, 62, true],
  [22.5, 47.5, 49.5, 62, true],
  [-55, -22.5, 67, 79.5, true],
  [-17.5, 17.5, 67, 79.5, true],
  [22.5, 47.5, 67, 79.5, true],
  [-37.5, -9.5, 19.4, 24.5, false],
  [2.5, 16.5, 19.4, 24.5, false],
];

/**
 * The car park: asphalt lanes, red pavers in the bays with light lines,
 * kerbed islands of grass at the ends and strips between the rows with
 * young trees and lamps, a walk along the west edge, the shelter for
 * handcarts.
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildPark(s, r) {
  // the asphalt: cut where bays, islands, the terrace and others lie
  const holes = [
    ...BLOCKS.map(([u0, u1, v0, v1]) => [u0, v0, u1, v1]),
    ...NOPAVE,
    [22, 84.5, 53, 98],
    [24.9, 18, 51, 39.5],
    [16.5, 18, 25, 28],
  ];
  cover(s.ground, -62.5, 24.5, 52.5, 97.5, holes, 'asphalt', r);
  // the lane along the front west of the bays, walks to the porches
  pave(s.ground, -62.5, 18.4, -37.5, 24.5, 'asphalt', '#ffffff', r, 2.5, 3.05, 0.05);
  pave(s.ground, -9.5, 22.8, 2.5, 24.5, 'paveGrey', '#d8d4cc', r, 2.5, 1.7, 0.06);
  flat(
    s.ground,
    [
      [16.5, 19.4],
      [17.08, 19.4],
      [17.08, 20.23],
      [22.65, 25.88],
      [24.9, 26.3],
      [24.9, 28],
      [16.5, 28],
    ].map(p => M(...p)),
    (x, y) => groundAt(x, y) + 0.06,
    'paveGrey',
    '#d8d4cc',
    r,
    2.5,
    0.95,
  );
  pave(s.ground, -9.5, 18.4, -7.6, 22.8, 'paveGrey', '#d8d4cc', r, 1.9, 2.2, 0.06);
  pave(s.ground, 1.1, 18.4, 2.5, 22.8, 'paveGrey', '#d8d4cc', r, 1.4, 2.2, 0.06);
  pave(s.ground, 24.9, 34.1, 25, 35.05, 'paveGrey', '#d8d4cc', r, 2.5, 1, 0.06);
  pave(s.ground, -65, 18.4, -62.5, 97.5, 'paveGrey', '#c8c4bc', r, 2.5, 2.5, 0.06);
  kerb(s.detail, [-62.5, 24.5], [-62.5, 97.5]);
  for (const [u0, u1, v0, v1, two] of BLOCKS) {
    const strip = two ? [(v0 + v1) / 2 - 0.5, (v0 + v1) / 2 + 0.5] : null;
    const ends = 1.6;
    const rows = two
      ? [
          [v0, strip[0]],
          [strip[1], v1],
        ]
      : [[v0, v1]];
    for (const [a, b] of rows) {
      for (let u = u0 + ends; u < u1 - ends - 0.1; u += 2.5) {
        const ue = Math.min(u + 2.5, u1 - ends);
        for (let v = a; v < b - 0.05; v += 2.5) {
          const ve = Math.min(b, v + 2.5);
          const Q = (uu, vv) => PG(uu, vv, 0.07);
          quadT(s.ground, Q(u, ve), Q(ue, ve), Q(ue, v), Q(u, v), 'paveBay', vary('#ffffff', r, 0.08), 0.95, [
            0,
            0,
            (ue - u) / 2.5,
            (ve - v) / 2.5,
          ]);
        }
      }
    }
    island(s, u0, v0, u0 + ends, v1, r);
    island(s, u1 - ends, v0, u1, v1, r);
    if (strip) {
      island(s, u0 + ends, strip[0], u1 - ends, strip[1], r);
      const mid = (strip[0] + strip[1]) / 2;
      const len = u1 - u0 - 2 * ends;
      const n = Math.max(1, Math.round(len / 11));
      for (let k = 0; k < n; k++) {
        youngTree(s, u0 + ends + ((k + 0.5) * len) / n, mid, r);
      }
      lampPost(s, u0 + ends + len / 2 + 2.2, mid);
    } else {
      kerb(s.detail, [u0, v1], [u1, v1]);
    }
    youngTree(s, u0 + ends / 2, (v0 + v1) / 2 + (two ? 2.5 : 0), r);
  }
  // the grass and the props of the land keep off roads: file the car park
  // as ways of its own (added after the ground and the roads are drawn)
  for (let v = 20; v <= 96; v += 5) {
    MAP.roads.push({t: 'parking', w: 4.5, p: [...M(-64, v), ...M(v > 84 ? 22 : 51, v)]});
  }
  shelter(s);
  grow(s, [
    [-66, 18],
    [53, 98],
  ]);
}

/**
 * The shelter for handcarts on the car park: posts, a plank back and a teal
 * roof over a row of carts, the logo.
 * @param {!Object} s
 */
function shelter(s) {
  const b = OWN.shelter;
  if (!b) {
    return;
  }
  const {u, v, hu, hv} = boxOf(b);
  const g = G(u, v);
  const z = g + 2.3;
  for (const du of [-hu, 0, hu]) {
    for (const dv of [-hv, hv]) {
      bar(s.main, PG(u + du, v + dv, -0.2), P(u + du, v + dv, z), 0.18, 'woodDark');
    }
  }
  upright(s.main, [u + hu, v - hv], [u - hu, v - hv], g - 0.1, z, 'planks', lin('#c8a070'), 0.85);
  const o = 0.3;
  const E = [
    P(u - hu - o, v + hv + o, z + 0.4),
    P(u + hu + o, v + hv + o, z + 0.4),
    P(u + hu + o, v - hv - o, z + 0.05),
    P(u - hu - o, v - hv - o, z + 0.05),
  ];
  quadT(s.main, E[0], E[1], E[2], E[3], 'cap', lin(TEAL), 1);
  bar(s.main, E[0], E[1], 0.12, 'white');
  for (let k = -2; k <= 2; k++) {
    const cu = u + k * 1.2;
    const gg = G(cu, v);
    cube(s.detail, cu, v, gg + 0.45, 0.4, 0.55, 0.35, all('planks', 'dark'), lin('#b08860'));
    for (const side of [-1, 1]) {
      const wp = P(cu + side * 0.42, v + 0.2, gg + 0.32);
      rod(s.detail, [wp[0] - 0.01, wp[1] - 0.32, wp[2]], [wp[0] - 0.01, wp[1] + 0.32, wp[2]], 0.08, 0.08, 4, 'woodDark');
    }
    rod(s.detail, P(cu, v + 0.55, gg + 0.75), P(cu, v + 1.1, gg + 0.95), 0.06, 0.06, 4, 'wood');
  }
  disc(s.main, [u, v - hv], [0, 1], z - 0.4, 0.45, 'logo');
  own(b, z + 0.4);
}

/** The store you can walk into: its building, site, heights and floor outline. */
let STORE = null;

// ------------------------------------------------------------------ build

/** How long building took and the triangles of each site's lists. */
export const STATS = {};

/** The moving parts: the gantry, the spray. */
const MOVERS = [];

/**
 * Builds the claimed buildings, inside and out, the car park, and files
 * them for collisions. Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintMurk();
  const {mat, groundMat} = landmarkMaterials(atlas.map);
  withTiles({main: atlas.tile}, () => {
    const r = rng(43);
    STORE = buildStore(site('store'), r, OWN.store);
    buildFuel(site('fuel'), r);
    buildWash(site('wash'), r, mat);
    buildPark(site('park'), r);
  });
  const group = new THREE.Group();
  const tris = {};
  const meshOr = (m, material, shadows) => meshOf([m], material, shadows) || new THREE.Group();
  for (const s of SITES) {
    s.mainMesh = meshOr(s.main, mat, true);
    s.detailMesh = meshOr(s.detail, mat, true);
    s.groundMesh = meshOr(s.ground, groundMat, false);
    s.upMesh = meshOr(s.up, mat, true);
    s.innerMesh = meshOr(s.inner, mat, false);
    s.floorMesh = meshOr(s.floor, groundMat, false);
    s.detailMesh.visible = s.innerMesh.visible = s.floorMesh.visible = false;
    // named, so tools/zfight.js can say which pieces meet
    for (const k of ['main', 'detail', 'ground', 'up', 'inner', 'floor']) {
      s[`${k}Mesh`].name = `${s.name}.${k}`;
    }
    group.add(s.mainMesh, s.detailMesh, s.groundMesh, s.upMesh, s.innerMesh, s.floorMesh);
    tris[s.name] = [s.main, s.detail, s.ground, s.up, s.inner, s.floor].map(m => m.n / 3);
  }
  if (WASH) {
    WASH.gantry.position.set(...P(WASH.u, WASH.v, WASH.base));
  }
  group.add(...MOVERS);
  scene.add(group);
  STATS.ms = Math.round(performance.now() - t0);
  STATS.tris = tris;
  console.log(`murk: ${STATS.ms} ms, triangles main/detail/ground/up/inner/floor ${JSON.stringify(tris)}`);
}

let clock = 0;
let last = performance.now();

/**
 * Called every frame with the hero's position: small things show close by,
 * the roofs lift while the hero is inside, the car wash runs.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  clock += dt;
  last = now;
  for (const s of SITES) {
    const d = away(s.box, x, y);
    s.close = d < DETAIL + (s.close ? HYST : 0);
    s.detailMesh.visible = s.close;
    s.mainMesh.castShadow = d < SHADOW;
    s.detailMesh.castShadow = d < 60;
    s.innerMesh.visible = s.floorMesh.visible = d < INSIDE;
  }
  for (const W of [STORE, WASH]) {
    if (W) {
      W.inside = pip(x, y, W.floor);
      W.s.upMesh.visible = !W.inside;
    }
  }
  if (WASH) {
    runWash(WASH, x, y, dt);
  }
}

/**
 * The car wash at work: the gantry rides slowly to and fro, resting at the
 * ends, the brushes turn, the spray falls round it.
 * @param {!Object} W
 * @param {number} x
 * @param {number} y
 * @param {number} dt
 */
function runWash(W, x, y, dt) {
  const near = away([W.b.x0, W.b.y0, W.b.x1, W.b.y1], x, y) < 80;
  W.gantry.visible = near;
  W.spray.visible = near && W.spin > 1.5;
  if (!near) {
    return;
  }
  // rides to and fro; with the hero in the bay it backs off to the far end
  // and lets its brushes run down, as a light barrier would make it
  const k = Math.max(-1, Math.min(1, Math.sin(clock * 0.25) * 1.25));
  const hu = local(F, x, y)[0] - W.u;
  const want = W.inside ? (hu > 0 ? -1 : 1) * (W.hu - 1.4) : k * (W.hu - 1.4);
  W.off += Math.max(-dt * 1.5, Math.min(dt * 1.5, want - W.off));
  W.spin += ((W.inside ? 0 : 6) - W.spin) * Math.min(1, dt * 1.5);
  const off = W.off;
  W.gantry.position.set(...P(W.u + off, W.v, W.base));
  for (const br of W.brushes) {
    br.mesh.rotation.y += br.dir * W.spin * dt;
  }
  const pos = W.spray.geometry.attributes.position;
  const n = pos.count;
  for (let i = 0; i < n; i++) {
    const t = (clock * 0.9 + i / n) % 1;
    const sv = ((i % 3) - 1) * (W.hv - 1.4) + Math.sin(i * 7.1) * 0.6;
    const su = off + 0.4 + Math.sin(i * 3.3) * 0.5 + t * 0.3;
    pos.setXYZ(i, ...P(W.u + su, W.v + sv, W.base + 3.0 - t * 2.9 + Math.sin(i) * 0.2));
  }
  pos.needsUpdate = true;
}

/**
 * Keeps the camera inside the store or the car wash while the hero is in
 * it: in front of the walls, under the roof.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  for (const W of [STORE, WASH]) {
    if (!W || !clampToWalls(head, pos, W.b, W.b.top)) {
      continue;
    }
    const roof = W.ceiling ? W.ceiling(pos.x, pos.z) : Infinity;
    if (W.inside && pos.y > roof) {
      const k = (roof - head.y) / Math.max(0.01, pos.y - head.y);
      pos.lerpVectors(head, pos, Math.max(0.05, Math.min(1, k)));
    }
  }
}
