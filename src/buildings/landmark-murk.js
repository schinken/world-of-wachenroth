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
 * park and the road (see F below).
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
import {GLOW, WHITE, drum, lin, list, meshOf, poly, quadT, rod, spike, tintedMaterial, useTiles, uvIn} from './house-mesh.js';
import {POIat} from './houses.js';
import {FRAME, TEAL, paintMurk} from './murk-paint.js';
import {at, bar, flat, frame, local, mapAt, outline, vary, wall} from './village-kit.js';
import {fileDoor, fileHouse, fileTrunk, groundAt, lampAt, pip, rng} from '../world.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['murk', 'fuel', 'carwash'];

// The frame of the store's front: u along it, v out of it, in metres from a
// point inside the shop floor. Degrees from east towards south.
const DEG = -22.4;
const A = (DEG * Math.PI) / 180;
const F = frame(1890, 790, DEG);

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

/**
 * A frame point on the map.
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
const M = (u, v) => mapAt(F, u, v);

/**
 * The height of the ground under a frame point.
 * @param {number} u
 * @param {number} v
 * @return {number}
 */
const G = (u, v) => groundAt(...M(u, v));

/**
 * A frame point in the scene.
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @return {!Array<number>}
 */
const P = (u, v, z) => at(F, u, v, z);

/**
 * A frame point in the scene, dz above the ground.
 * @param {number} u
 * @param {number} v
 * @param {number=} dz
 * @return {!Array<number>}
 */
const PG = (u, v, dz = 0) => P(u, v, G(u, v) + dz);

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
 * Grows a site's box over frame points.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} uv
 */
function grow(s, uv) {
  for (const [u, v] of uv) {
    const [x, y] = M(u, v);
    s.box[0] = Math.min(s.box[0], x);
    s.box[1] = Math.min(s.box[1], y);
    s.box[2] = Math.max(s.box[2], x);
    s.box[3] = Math.max(s.box[3], y);
  }
}

/**
 * Files a building for collisions: its box, its top for the camera, and if
 * given its walls with gaps for the doors, which makes it one you walk into.
 * @param {!Object} b
 * @param {number} top
 * @param {?Array<!Array<!Array<number>>>=} walls Frame polylines.
 */
function own(b, top, walls = null) {
  b.x0 = b.y0 = Infinity;
  b.x1 = b.y1 = -Infinity;
  for (let i = 0; i < b.p.length; i += 2) {
    b.x0 = Math.min(b.x0, b.p[i]);
    b.x1 = Math.max(b.x1, b.p[i]);
    b.y0 = Math.min(b.y0, b.p[i + 1]);
    b.y1 = Math.max(b.y1, b.p[i + 1]);
  }
  b.top = top;
  if (walls) {
    b.open = true;
    b.walls = [];
    for (const line of walls) {
      for (let i = 0; i + 1 < line.length; i++) {
        b.walls.push(...M(...line[i]), ...M(...line[i + 1]));
      }
    }
    // the walls may reach a little past the surveyed outline
    for (let i = 0; i < b.walls.length; i += 2) {
      b.x0 = Math.min(b.x0, b.walls[i] - 0.5);
      b.x1 = Math.max(b.x1, b.walls[i] + 0.5);
      b.y0 = Math.min(b.y0, b.walls[i + 1] - 0.5);
      b.y1 = Math.max(b.y1, b.walls[i + 1] + 0.5);
    }
  }
  fileHouse(b);
}

/**
 * Keeps the ground in front of a door clear, as houses.js does: two circles
 * out from its middle along the outward normal.
 * @param {number} u
 * @param {number} v
 * @param {number} nu
 * @param {number} nv
 */
function keepDoor(u, v, nu, nv) {
  for (const out of [1.2, 2.6]) {
    fileDoor(...M(u + nu * out, v + nv * out), 1.4);
  }
}

// ----------------------------------------------------------------- shapes

/**
 * A box in the frame, each face mapped onto a whole tile: foot middle,
 * half sizes along u and v, height, turned by an angle in the frame. Faces
 * are +u, -u, +v, -v and top; each a tile, [tile, s0, t0, s1, t1], or null.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} z
 * @param {number} hu
 * @param {number} hv
 * @param {number} h
 * @param {!Array<?(string|!Array)>} faces
 * @param {!Array<number>=} tint
 * @param {number=} turn
 */
function cube(m, u, v, z, hu, hv, h, faces, tint = WHITE, turn = 0) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const K = (i, j, k) => P(u + i * hu * c - j * hv * s, v + i * hu * s + j * hv * c, z + k * h);
  const corners = [
    [K(1, 1, 0), K(1, -1, 0), K(1, -1, 1), K(1, 1, 1), 0.78],
    [K(-1, -1, 0), K(-1, 1, 0), K(-1, 1, 1), K(-1, -1, 1), 0.78],
    [K(-1, 1, 0), K(1, 1, 0), K(1, 1, 1), K(-1, 1, 1), 0.88],
    [K(1, -1, 0), K(-1, -1, 0), K(-1, -1, 1), K(1, -1, 1), 0.88],
    [K(-1, 1, 1), K(1, 1, 1), K(1, -1, 1), K(-1, -1, 1), 1],
  ];
  faces.forEach((f, i) => {
    if (!f) {
      return;
    }
    const [tile, ...st] = Array.isArray(f) ? f : [f];
    const [a, b, cc, d, shade] = corners[i];
    quadT(m, a, b, cc, d, tile, tint, shade, st.length ? st : [0, 0, 1, 1]);
  });
}

/**
 * The same tile on the four sides and a top tile.
 * @param {string} side
 * @param {?string=} top
 * @return {!Array<?string>}
 */
const all = (side, top = side) => [side, side, side, side, top];

/**
 * An upright face between two frame points, from z0 to z1, read from the
 * side where a lies on the left.
 * @param {!Object} m
 * @param {!Array<number>} a u, v
 * @param {!Array<number>} b u, v
 * @param {number} z0
 * @param {number} z1
 * @param {string} tile
 * @param {!Array<number>=} tint
 * @param {number=} shade
 * @param {!Array<number>=} st
 */
function upright(m, a, b, z0, z1, tile, tint = WHITE, shade = 1, st = [0, 0, 1, 1]) {
  quadT(m, P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1), tile, tint, shade, st);
}

/**
 * Ground cover over a frame rectangle in cells that follow the land, each
 * cell one tile, a little varied in tint.
 * @param {!Object} m
 * @param {number} u0
 * @param {number} v0
 * @param {number} u1
 * @param {number} v1
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number=} cu Cell along u.
 * @param {number=} cv Cell along v.
 * @param {number=} lift
 */
function pave(m, u0, v0, u1, v1, tile, hex, r, cu = 2.5, cv = 2.5, lift = 0.05) {
  for (let u = u0; u < u1 - 0.01; u += cu) {
    for (let v = v0; v < v1 - 0.01; v += cv) {
      const ue = Math.min(u1, u + cu);
      const ve = Math.min(v1, v + cv);
      const Q = (uu, vv) => PG(uu, vv, lift);
      quadT(m, Q(u, ve), Q(ue, ve), Q(ue, v), Q(u, v), tile, vary(hex, r, 0.1), 0.95, [0, 0, (ue - u) / cu, (ve - v) / cv]);
    }
  }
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
 * A kerb of granite along the ground from a to b, in frame points.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number=} h Height above the ground.
 */
function kerb(m, a, b, h = 0.14) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 4));
  for (let k = 0; k < n; k++) {
    const p0 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    const p1 = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
    bar(m, PG(...p0, h / 2 - 0.02), PG(...p1, h / 2 - 0.02), 0.16, 'kerb');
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
 * A round lumpy bush of leaves.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 * @param {function(): number} r
 */
function bush(m, p, rad, h, hex, r) {
  const tint = vary(hex, r, 0.2);
  const a = r() * Math.PI * 2;
  ball(m, [p[0], p[1] + h * 0.45, p[2]], rad, tint);
  ball(m, [p[0] + Math.cos(a) * rad * 0.6, p[1] + h * 0.35, p[2] + Math.sin(a) * rad * 0.6], rad * 0.7, vary(hex, r, 0.3));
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
 * A lump of leaves: two drums, wide in the middle.
 * @param {!Object} m
 * @param {!Array<number>} c Middle.
 * @param {number} rad
 * @param {!Array<number>} tint
 */
function ball(m, c, rad, tint) {
  drum(m, [c[0], c[1] - rad * 0.65, c[2]], rad * 0.45, rad, rad * 0.65, 7, 'leaves', tint);
  drum(m, c, rad, rad * 0.3, rad * 0.75, 7, 'leaves', tint, 'leaves');
}

/**
 * A hanging lantern whose glass glows.
 * @param {!Object} m
 * @param {!Array<number>} p
 * @param {number=} k Size.
 */
function lantern(m, p, k = 1) {
  rod(m, [p[0], p[1] + 0.6 * k, p[2]], [p[0], p[1] + 0.25 * k, p[2]], 0.04 * k, 0.04 * k, 3, 'dark');
  rod(m, [p[0], p[1] + 0.18 * k, p[2]], [p[0], p[1] + 0.34 * k, p[2]], 0.36 * k, 0.06 * k, 6, 'dark');
  rod(m, [p[0], p[1] - 0.26 * k, p[2]], [p[0], p[1] - 0.18 * k, p[2]], 0.3 * k, 0.3 * k, 6, 'dark');
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 1) / 6) * Math.PI * 2;
    const Q = (ang, z) => [p[0] + Math.cos(ang) * 0.14 * k, p[1] + z * k, p[2] + Math.sin(ang) * 0.14 * k];
    quadT(m, Q(a0, -0.18), Q(a1, -0.18), Q(a1, 0.18), Q(a0, 0.18), 'glow', lin('#ffb850'), GLOW);
  }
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

/**
 * A litter bin: an iron drum with brass hoops and a lid.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
function bin(m, u, v) {
  const p = PG(u, v, -0.05);
  drum(m, p, 0.3, 0.32, 0.9, 8, 'iron', lin('#3a5a4a'));
  drum(m, [p[0], p[1] + 0.9, p[2]], 0.34, 0.2, 0.15, 8, 'iron', lin('#2a3a34'), 'iron');
  drum(m, [p[0], p[1] + 0.25, p[2]], 0.33, 0.33, 0.06, 8, 'brass');
  drum(m, [p[0], p[1] + 0.7, p[2]], 0.33, 0.33, 0.06, 8, 'brass');
  fileTrunk(...M(u, v), 0.35);
}

/**
 * A bench of planks on iron feet, along a direction in the frame.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} turn Angle in the frame the seat runs along.
 */
function bench(m, u, v, turn) {
  const g = G(u, v);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  cube(m, u, v, g + 0.42, 0.9, 0.22, 0.08, all('woodLight', 'planks'), WHITE, turn);
  cube(m, u - s * 0.2, v + c * 0.2, g + 0.5, 0.9, 0.04, 0.45, all('woodLight'), WHITE, turn);
  for (const k of [-0.7, 0.7]) {
    cube(m, u + c * k, v + s * k, g - 0.1, 0.05, 0.22, 0.55, all('iron'), lin('#2a2c30'), turn);
  }
  fileTrunk(...M(u, v), 0.6);
}

/**
 * A round sign on a wall: a disc of 12 sides with the painted face, a dark
 * rim behind it.
 * @param {!Object} m
 * @param {!Array<number>} c Frame point at the wall.
 * @param {!Array<number>} n Outward normal.
 * @param {number} z Middle height.
 * @param {number} rad
 * @param {string} tile
 */
function disc(m, c, n, z, rad, tile) {
  const d = [-n[1], n[0]];
  const k = 12;
  const out = 0.12;
  // seen from outside d runs to the left, so -d to the right
  const Q = (a, rr, o) => P(c[0] - d[0] * Math.cos(a) * rr + n[0] * o, c[1] - d[1] * Math.cos(a) * rr + n[1] * o, z + Math.sin(a) * rr);
  for (let i = 0; i < k; i++) {
    const a0 = (i / k) * Math.PI * 2;
    const a1 = ((i + 1) / k) * Math.PI * 2;
    poly(
      m,
      [Q(0, 0, out), Q(a0, rad, out), Q(a1, rad, out)],
      [
        uvIn(tile, 0.5, 0.5),
        uvIn(tile, 0.5 + Math.cos(a0) / 2, 0.5 + Math.sin(a0) / 2),
        uvIn(tile, 0.5 + Math.cos(a1) / 2, 0.5 + Math.sin(a1) / 2),
      ],
      WHITE,
      1.05,
    );
    quadT(m, Q(a0, rad, 0.03), Q(a1, rad, 0.03), Q(a1, rad, out), Q(a0, rad, out), 'dark', WHITE, 1);
  }
}

// -------------------------------------------------------------- the store

// The outline of the store in the frame (the LoD2 outline, squared up): the
// main hall, the annex of the café on its east and the two porches.
const HALL = [
  [-37.45, 18.3],
  [38.6, 18.3],
  [38.6, -38],
  [8.31, -38],
  [8.31, -38.5],
  [-6.84, -38.5],
  [-6.84, -32.85],
  [-37.45, -32.85],
];
const ANNEX = [
  [24.9, 18.3],
  [24.9, 34.1],
  [50.9, 34.1],
  [50.9, -7.45],
  [38.6, -7.45],
  [38.6, 18.3],
];
const PORCH = [
  [-7.55, 18.3],
  [-7.55, 22.7],
  [1.05, 22.7],
  [1.05, 18.3],
];
const CORNER = [
  [17.08, 18.3],
  [17.08, 20.23],
  [22.65, 25.88],
  [24.9, 26.3],
  [24.9, 18.3],
];
// The back of the shop floor: a wall across the hall, the store rooms behind.
const BACK_V = -12;
// The oriels, from the notches of the outline: the middle at the wall and
// the outward normal.
const ORIELS = [
  [11.73, 18.3, 0, 1],
  [4.24, 18.3, 0, 1],
  [-10.74, 18.3, 0, 1],
  [-18.23, 18.3, 0, 1],
  [-33.12, 18.3, 0, 1],
  [-37.45, 13.48, -1, 0],
  [-37.45, 5.14, -1, 0],
  [47.27, 34.1, 0, 1],
  [41.03, 34.1, 0, 1],
  [34.76, 34.1, 0, 1],
  [28.48, 34.1, 0, 1],
  [24.9, 29.75, -1, 0],
];
const ORIEL_TILES = ['orielDirndl', 'orielLeder', 'orielTabard', 'orielGown'];
// Rooflights, read off the aerial photo.
const DOMES = [
  [-34, -21],
  [-25, -21],
  [-16, -21],
  [-6.5, -21],
  [5, -21],
  [14, -21],
  [23, -21],
  [-8, -9.5],
  [7, -9.5],
  [-33, -4.5],
  [-20, -4.5],
  [-7, -4.5],
  [7, -4.5],
  [18, -4.5],
  [31, -4.5],
  [-33, 8],
  [-20, 8],
  [-7, 8],
  [6, 8],
  [19, 8],
  [31, 8],
  [-2, -36],
  [0.5, -28],
  [43, 0],
  [43, 10],
  [33, 25],
  [44, 25],
];

/** The store you can walk into: its building, site, heights and floor outline. */
let STORE = null;

/**
 * The store's heights: the floor at the main door, the top of the main
 * hall and of the annex (LoD2: 10.1 m and 0.9 m lower).
 * @return {{base: number, top: number, annex: number}}
 */
function storeLevels() {
  const base = G(-3.25, 21) + 0.1;
  return {base, top: base + 10.1, annex: base + 9.2};
}

/**
 * A wall of the store from a to b in the frame, outside on the side n,
 * cut into precast panels from a base aligned to the panel joints, a stone
 * plinth along its foot and the teal cornice under its top.
 * @param {!Object} s
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {!Array<number>} n Outward normal in the frame.
 * @param {number} zBase Floor level the joints line up with.
 * @param {number} z0 Bottom of the panels here (an opening below).
 * @param {number} top
 * @param {boolean} plinthed
 */
function storeWall(s, a, b, n, zBase, z0, top, plinthed) {
  // outside must lie to the right of A→B for wall()
  const d = [b[0] - a[0], b[1] - a[1]];
  const [A0, B0] = d[1] * n[0] - d[0] * n[1] > 0 ? [a, b] : [b, a];
  const len = Math.hypot(d[0], d[1]);
  let lo = Infinity;
  for (let t = 0; t <= 1; t += 0.1) {
    lo = Math.min(lo, G(a[0] + d[0] * t, a[1] + d[1] * t));
  }
  // the first joint below the ground (or the lintel over an opening)
  const start = z0 > zBase + 0.5 ? z0 : zBase + 2.5 * Math.floor((lo - 0.35 - zBase) / 2.5);
  const cols = Math.max(1, Math.round(len / 5));
  wall(
    s.main,
    M(...A0),
    M(...B0),
    start,
    top,
    top,
    len / cols,
    2.5,
    (c, k) => (start + k * 2.5 < lo + 0.6 ? 'panelFoot' : 'panel'),
    lin('#f4f2ee'),
  );
  // the cornice, a little proud, its ends overlapping at the corners
  const e = [(B0[0] - A0[0]) / len, (B0[1] - A0[1]) / len];
  const A1 = [A0[0] - e[0] * 0.12, A0[1] - e[1] * 0.12];
  const B1 = [B0[0] + e[0] * 0.12, B0[1] + e[1] * 0.12];
  wall(s.main, M(...A1), M(...B1), top - 0.72, top, top, 5, 0.72, () => 'cornice', WHITE, 0.1);
  bar(
    s.main,
    P(A1[0] + n[0] * 0.05, A1[1] + n[1] * 0.05, top + 0.08),
    P(B1[0] + n[0] * 0.05, B1[1] + n[1] * 0.05, top + 0.08),
    0.32,
    'white',
    lin('#d8d6d0'),
  );
  if (!plinthed) {
    return;
  }
  // wooden corbels under the cornice, their backs 2 cm off the wall (on it, they flicker)
  for (let t = 1.25; t < len - 0.5; t += 2.5) {
    const c = [A0[0] + e[0] * t, A0[1] + e[1] * t];
    const tn = Math.atan2(n[1], n[0]);
    cube(s.detail, c[0] + n[0] * 0.2, c[1] + n[1] * 0.2, top - 1.15, 0.18, 0.07, 0.45, all('woodDark'), WHITE, tn);
    cube(s.detail, c[0] + n[0] * 0.12, c[1] + n[1] * 0.12, top - 1.45, 0.1, 0.07, 0.3, all('woodDark'), WHITE, tn);
  }
  const np = Math.max(1, Math.round(len / 2.5));
  for (let k = 0; k < np; k++) {
    const t0 = k / np;
    const t1 = (k + 1) / np;
    const p0 = [A0[0] + (B0[0] - A0[0]) * t0 + n[0] * 0.07, A0[1] + (B0[1] - A0[1]) * t0 + n[1] * 0.07];
    const p1 = [A0[0] + (B0[0] - A0[0]) * t1 + n[0] * 0.07, A0[1] + (B0[1] - A0[1]) * t1 + n[1] * 0.07];
    const g0 = G(...p0);
    const g1 = G(...p1);
    // read from outside: B0 lies on the left
    quadT(s.main, P(...p1, g1 - 0.3), P(...p0, g0 - 0.3), P(...p0, g0 + 0.55), P(...p1, g1 + 0.55), 'plinth', lin('#9a9892'), 0.9);
  }
}

/**
 * The walls of the store: the hall, the annex, the strips of the hall
 * above the annex, the openings behind the porches, stone quoins.
 * @param {!Object} s
 * @param {!Object} L Levels.
 */
function storeWalls(s, L) {
  const {base, top, annex} = L;
  const porchTop = base + 3.45;
  const W = (a, b, n, z0, t, pl = true) => storeWall(s, a, b, n, base, z0, t, pl);
  W([-37.45, 18.3], [-7.55, 18.3], [0, 1], base, top);
  W([-7.55, 18.3], [1.05, 18.3], [0, 1], porchTop, top, false);
  W([1.05, 18.3], [17.08, 18.3], [0, 1], base, top);
  W([17.08, 18.3], [24.9, 18.3], [0, 1], porchTop, top, false);
  W([24.9, 18.3], [38.6, 18.3], [0, 1], annex, top, false);
  W([-37.45, -32.85], [-37.45, 18.3], [-1, 0], base, top);
  W([-37.45, -32.85], [-6.84, -32.85], [0, -1], base, top);
  W([-6.84, -38.5], [-6.84, -32.85], [-1, 0], base, top);
  W([-6.84, -38.5], [8.31, -38.5], [0, -1], base, top);
  W([8.31, -38.5], [8.31, -38], [1, 0], base, top);
  W([8.31, -38], [38.6, -38], [0, -1], base, top);
  W([38.6, -38], [38.6, -7.45], [1, 0], base, top);
  W([38.6, -7.45], [38.6, 18.3], [1, 0], annex, top, false);
  W([24.9, 18.3], [24.9, 26.3], [-1, 0], porchTop, annex, false);
  W([24.9, 26.3], [24.9, 34.1], [-1, 0], base, annex);
  W([24.9, 34.1], [50.9, 34.1], [0, 1], base, annex);
  W([50.9, -7.45], [50.9, 34.1], [1, 0], base, annex);
  W([38.6, -7.45], [50.9, -7.45], [0, -1], base, annex);
  for (const [u, v, t] of [
    [-37.45, 18.3, top],
    [-37.45, -32.85, top],
    [38.6, -38, top],
    [8.31, -38.5, top],
    [-6.84, -38.5, top],
    [50.9, 34.1, annex],
    [50.9, -7.45, annex],
    [24.9, 34.1, annex],
  ]) {
    bar(s.main, PG(u, v, -0.3), P(u, v, t - 0.7), 0.62, 'plinth', lin('#b8b4aa'));
  }
}

/**
 * A V-shaped oriel standing out of the wall: two faces of teal-framed glass
 * with a figure in the display window, a teal hood with a gilt finial.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {!Array<number>} n Outward normal.
 * @param {string} tile
 */
function oriel(s, u, v, n, tile) {
  // d runs to the left seen from outside
  const d = [-n[1], n[0]];
  const W = 1.25;
  const D = 0.6;
  const Lf = [u + d[0] * W, v + d[1] * W];
  const Rt = [u - d[0] * W, v - d[1] * W];
  const T = [u + n[0] * D, v + n[1] * D];
  const g = Math.min(G(...Lf), G(...T), G(...Rt));
  const z0 = g + 0.4;
  const z1 = z0 + 7.0;
  upright(s.main, Lf, T, z0, z1, tile, WHITE, 0.95);
  upright(s.main, T, Rt, z0, z1, tile, WHITE, 0.95);
  upright(s.main, Lf, T, g - 0.3, z0, 'plinth', lin('#9a9892'), 0.85);
  upright(s.main, T, Rt, g - 0.3, z0, 'plinth', lin('#9a9892'), 0.85);
  for (const [a, b] of [
    [Lf, T],
    [T, Rt],
  ]) {
    bar(
      s.main,
      P(a[0] + n[0] * 0.05, a[1] + n[1] * 0.05, z0 - 0.02),
      P(b[0] + n[0] * 0.05, b[1] + n[1] * 0.05, z0 - 0.02),
      0.2,
      'plinth',
      lin('#b8b4aa'),
    );
  }
  // the hood: two sloped faces meeting at a ridge from the tip to the wall
  const o = 0.18;
  const Lo = [Lf[0] + d[0] * o, Lf[1] + d[1] * o];
  const Ro = [Rt[0] - d[0] * o, Rt[1] - d[1] * o];
  const To = [T[0] + n[0] * o, T[1] + n[1] * o];
  const apex = P(u + n[0] * 0.05, v + n[1] * 0.05, z1 + 1.35);
  const tip = P(To[0], To[1], z1 + 0.85);
  const teal = lin(TEAL);
  poly(
    s.main,
    [P(...Lo, z1 - 0.05), P(...To, z1 - 0.05), tip, apex],
    [uvIn('cap', 0, 0), uvIn('cap', 1, 0), uvIn('cap', 1, 0.8), uvIn('cap', 0, 1)],
    teal,
    1,
  );
  poly(
    s.main,
    [P(...To, z1 - 0.05), P(...Ro, z1 - 0.05), apex, tip],
    [uvIn('cap', 0, 0), uvIn('cap', 1, 0), uvIn('cap', 1, 1), uvIn('cap', 0, 0.8)],
    teal,
    0.9,
  );
  rod(s.main, P(...Lo, z1 - 0.02), P(...To, z1 - 0.02), 0.09, 0.09, 4, 'white');
  rod(s.main, P(...To, z1 - 0.02), P(...Ro, z1 - 0.02), 0.09, 0.09, 4, 'white');
  rod(s.main, P(...To, z1 - 0.02), tip, 0.07, 0.07, 4, 'white');
  spike(s.detail, [tip[0], tip[1] - 0.05, tip[2]], [0, 1, 0], 0.6, 0.12, 'brass');
  for (const p of [Lf, T, Rt]) {
    rod(
      s.detail,
      P(p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, z0),
      P(p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, z1),
      0.1,
      0.1,
      4,
      'white',
      lin(FRAME),
    );
  }
}

/**
 * A glass porch with gables along its front: teal frames, glass walls, a
 * pair of sliding doors in one bay, glass roofs and gilt finials.
 * @param {!Object} s
 * @param {!Array<!Array<number>>} front Frame points along the front, left
 *     to right seen from outside.
 * @param {!Array<!Array<!Array<number>>>} sides Frame segments of the side
 *     walls.
 * @param {number} base
 * @param {number} eave
 * @param {number} gables
 * @param {number} door Which gable bay has the doors.
 * @param {number} rise
 */
function porch(s, front, sides, base, eave, gables, door, rise) {
  const [a, b] = front;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [-d[1], d[0]];
  const w = len / gables;
  const At = t => [a[0] + d[0] * t, a[1] + d[1] * t];
  const frameT = lin(FRAME);
  for (let k = 0; k < gables; k++) {
    const p0 = At(k * w);
    const p1 = At((k + 1) * w);
    const g = Math.min(G(...p0), G(...p1));
    upright(s.main, p0, p1, Math.min(g - 0.2, base), eave, k === door ? 'porchDoor' : 'porch', WHITE, 1, [0, 0, 1, 1]);
    // the gable: a glass triangle and two glass slopes back to the wall
    const mid = At((k + 0.5) * w);
    const top = P(mid[0] + n[0] * 0.02, mid[1] + n[1] * 0.02, eave + rise);
    poly(s.up, [P(...p0, eave), P(...p1, eave), top], [uvIn('porch', 0, 0.68), uvIn('porch', 1, 0.68), uvIn('porch', 0.5, 0.98)], WHITE, 1);
    const back = 2.2;
    const q0 = [p0[0] - n[0] * back, p0[1] - n[1] * back];
    const q1 = [p1[0] - n[0] * back, p1[1] - n[1] * back];
    const mb = [mid[0] - n[0] * back, mid[1] - n[1] * back];
    const o = 0.15;
    const E0 = P(p0[0] + n[0] * o - d[0] * o, p0[1] + n[1] * o - d[1] * o, eave - 0.06);
    const E1 = P(p1[0] + n[0] * o + d[0] * o, p1[1] + n[1] * o + d[1] * o, eave - 0.06);
    const R0 = P(mid[0] + n[0] * o, mid[1] + n[1] * o, eave + rise);
    const R1 = P(...mb, eave + rise);
    quadT(s.up, E0, P(...q0, eave - 0.06), R1, R0, 'glassRoof', WHITE, 1);
    quadT(s.up, P(...q1, eave - 0.06), E1, R0, R1, 'glassRoof', WHITE, 0.92);
    rod(s.up, R0, R1, 0.12, 0.12, 4, 'white', frameT);
    rod(s.up, E0, R0, 0.1, 0.1, 4, 'white', frameT);
    rod(s.up, E1, R0, 0.1, 0.1, 4, 'white', frameT);
    spike(s.detail, [R0[0], R0[1] + 0.05, R0[2]], [0, 1, 0], 0.7, 0.14, 'brass');
    rod(
      s.main,
      P(p0[0] + n[0] * 0.04, p0[1] + n[1] * 0.04, base - 0.2),
      P(p0[0] + n[0] * 0.04, p0[1] + n[1] * 0.04, eave),
      0.16,
      0.16,
      4,
      'white',
      frameT,
    );
  }
  rod(
    s.main,
    P(b[0] + n[0] * 0.04, b[1] + n[1] * 0.04, base - 0.2),
    P(b[0] + n[0] * 0.04, b[1] + n[1] * 0.04, eave),
    0.16,
    0.16,
    4,
    'white',
    frameT,
  );
  bar(s.main, P(...a, eave - 0.05), P(...b, eave - 0.05), 0.18, 'white');
  for (const [p, q] of sides) {
    upright(s.main, p, q, base - 0.3, eave, 'porch', WHITE, 0.9);
    rod(s.main, P(...p, base - 0.2), P(...p, eave), 0.16, 0.16, 4, 'white', frameT);
    bar(s.main, P(...p, eave - 0.05), P(...q, eave - 0.05), 0.18, 'white');
  }
}

/**
 * The flat roofs of the store with their rooflights, the glass lantern over
 * the middle of the hall and the plant on the annex.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function storeRoofs(s, L, r) {
  const {top, annex} = L;
  flat(
    s.up,
    HALL.map(p => M(...p)),
    top - 0.05,
    'roofFlat',
    '#e4e2dc',
    r,
    6,
    0.9,
  );
  flat(
    s.up,
    ANNEX.map(p => M(...p)),
    annex - 0.05,
    'roofFlat',
    '#d8d6d0',
    r,
    6,
    0.9,
  );
  for (const [u, v] of DOMES) {
    const z = v > 18.3 || u > 38.6 ? annex : top;
    cube(s.up, u, v, z - 0.05, 0.55, 0.8, 0.35, ['white', 'white', 'white', 'white', 'dome'], lin('#c8ccce'));
  }
  // the glass lantern: a hipped roof of glass on a low curb
  const [u0, v0, u1, v1] = [-0.5, -13, 3.5, -1];
  cube(s.up, (u0 + u1) / 2, (v0 + v1) / 2, top - 0.05, (u1 - u0) / 2, (v1 - v0) / 2, 0.5, all('white'), lin('#e0e0dc'));
  const z = top + 0.45;
  const rise = 1.6;
  const um = (u0 + u1) / 2;
  const R0 = P(um, v0 + 2, z + rise);
  const R1 = P(um, v1 - 2, z + rise);
  const C = [P(u0, v0, z), P(u1, v0, z), P(u1, v1, z), P(u0, v1, z)];
  const frameT = lin(FRAME);
  quadT(s.up, C[3], C[0], R0, R1, 'glassRoof', WHITE, 1);
  quadT(s.up, C[1], C[2], R1, R0, 'glassRoof', WHITE, 0.9);
  poly(s.up, [C[0], C[1], R0], [uvIn('glassRoof', 0, 0), uvIn('glassRoof', 1, 0), uvIn('glassRoof', 0.5, 1)], WHITE, 0.95);
  poly(s.up, [C[2], C[3], R1], [uvIn('glassRoof', 0, 0), uvIn('glassRoof', 1, 0), uvIn('glassRoof', 0.5, 1)], WHITE, 0.95);
  rod(s.up, R0, R1, 0.14, 0.14, 4, 'white', frameT);
  for (const [c, rr] of [
    [C[0], R0],
    [C[1], R0],
    [C[2], R1],
    [C[3], R1],
  ]) {
    rod(s.up, c, rr, 0.12, 0.12, 4, 'white', frameT);
  }
  spike(s.up, R0, [0, 1, 0], 0.9, 0.16, 'brass');
  spike(s.up, R1, [0, 1, 0], 0.9, 0.16, 'brass');
  // the plant on the annex: boxes with fans
  for (const [u, v, hu, hv, h] of [
    [44, 4, 2.2, 1.4, 1.4],
    [44.5, -3, 1.6, 1.2, 1.1],
    [30, 28, 1.4, 1.0, 0.9],
  ]) {
    cube(s.up, u, v, annex - 0.05, hu, hv, h, ['panel', 'panel', 'panel', 'panel', 'iron'], lin('#c8c8c4'));
    drum(s.up, P(u, v, annex + h - 0.05), 0.55, 0.55, 0.12, 8, 'iron', lin('#3a3a3a'), 'dark');
  }
  // a stair house and a flue on the hall
  cube(s.up, -30, -28, top - 0.05, 1.6, 1.8, 2.2, ['panel', 'panel', 'panel', 'panel', 'roofFlat']);
  rod(s.up, P(-28, -10, top - 0.05), P(-28, -10, top + 2.2), 0.45, 0.4, 8, 'chrome');
}

/**
 * A banner hanging from a rod off the wall, its foot cut in a swallowtail.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 * @param {!Array<number>} n
 * @param {number} z Top.
 */
function hangBanner(s, u, v, n, z) {
  const d = [-n[1], n[0]];
  const w = 0.55;
  const h = 3.6;
  const c = [u + n[0] * 0.25, v + n[1] * 0.25];
  const Lp = [c[0] + d[0] * w, c[1] + d[1] * w];
  const Rp = [c[0] - d[0] * w, c[1] - d[1] * w];
  upright(s.detail, Lp, Rp, z - h, z, 'banner', WHITE, 1, [0, 0.2, 1, 1]);
  // the point over the banner's foot, a centimetre in front of it (in its plane, it flickers)
  const F1 = q => [q[0] + n[0] * 0.01, q[1] + n[1] * 0.01];
  poly(
    s.detail,
    [P(...F1(Lp), z - h), P(...F1(Rp), z - h), P(...F1(c), z - h + 0.5)],
    [uvIn('banner', 0, 0.2), uvIn('banner', 1, 0.2), uvIn('banner', 0.5, 0.05)],
    WHITE,
    1,
  );
  poly(
    s.detail,
    [P(...Lp, z - h), P(...c, z - h + 0.5), P(...Lp, z - h - 0.6)],
    [uvIn('banner', 0, 0.2), uvIn('banner', 0.5, 0.05), uvIn('banner', 0, 0)],
    WHITE,
    1,
  );
  poly(
    s.detail,
    [P(...c, z - h + 0.5), P(...Rp, z - h), P(...Rp, z - h - 0.6)],
    [uvIn('banner', 0.5, 0.05), uvIn('banner', 1, 0.2), uvIn('banner', 1, 0)],
    WHITE,
    1,
  );
  rod(
    s.detail,
    P(Lp[0] + d[0] * 0.15, Lp[1] + d[1] * 0.15, z + 0.05),
    P(Rp[0] - d[0] * 0.15, Rp[1] - d[1] * 0.15, z + 0.05),
    0.08,
    0.08,
    6,
    'brass',
  );
  for (const p of [Lp, Rp]) {
    rod(s.detail, P(p[0] - n[0] * 0.25, p[1] - n[1] * 0.25, z + 0.3), P(...p, z + 0.05), 0.04, 0.04, 3, 'dark');
  }
}

/**
 * The lettering, the poster, the banners, lanterns, the diamond window,
 * the round signs, the terrace and the beds along the front.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function storeDress(s, L, r) {
  const {base, top, annex} = L;
  // MURK over the main porch, 9 m wide
  const zs = base + 7.7;
  upright(s.main, [-7.75, 18.36], [1.25, 18.36], zs - 1.125, zs + 1.125, 'signMurk', lin('#f4f2ee'), 1);
  // the poster in its frame of tubes, standing off the wall
  const pu = -25.67;
  const pv = 18.75;
  const [z0, z1] = [base + 1.6, base + 8.4];
  upright(s.main, [pu - 1.7, pv + 0.05], [pu + 1.7, pv + 0.05], z0, z1, 'poster', WHITE, 1);
  const fr = [
    [pu - 1.85, z0 - 0.15],
    [pu + 1.85, z0 - 0.15],
    [pu + 1.85, z1 + 0.15],
    [pu - 1.85, z1 + 0.15],
  ];
  for (let i = 0; i < 4; i++) {
    const [ua, za] = fr[i];
    const [ub, zb] = fr[(i + 1) % 4];
    rod(s.main, P(ua, pv + 0.1, za), P(ub, pv + 0.1, zb), 0.11, 0.11, 4, 'chrome');
  }
  for (const u of [pu - 1.85, pu + 1.85]) {
    for (const z of [z0, (z0 + z1) / 2, z1]) {
      rod(s.detail, P(u, pv + 0.1, z), P(u, 18.32, z), 0.09, 0.09, 6, 'chrome');
    }
  }
  for (const u of [pu - 1.1, pu + 1.1]) {
    cube(s.detail, u, pv + 0.55, z1 + 0.15, 0.15, 0.2, 0.25, all('iron'), lin('#2a2a2a'));
    quadT(
      s.detail,
      P(u - 0.12, pv + 0.76, z1 + 0.17),
      P(u + 0.12, pv + 0.76, z1 + 0.17),
      P(u + 0.12, pv + 0.76, z1 + 0.38),
      P(u - 0.12, pv + 0.76, z1 + 0.38),
      'glow',
      WHITE,
      GLOW,
    );
    rod(s.detail, P(u, pv + 0.35, z1 + 0.27), P(u, pv + 0.1, z1 + 0.15), 0.06, 0.06, 4, 'iron');
  }
  // banners of the house between the oriels, hung under the cornice
  for (const [u, v, n] of [
    [-14.5, 18.3, [0, 1]],
    [-29.4, 18.3, [0, 1]],
    [8.0, 18.3, [0, 1]],
    [31.6, 34.1, [0, 1]],
    [44.15, 34.1, [0, 1]],
    [-37.45, 9.3, [-1, 0]],
  ]) {
    hangBanner(s, u, v, n, (v > 30 ? annex : top) - 0.85);
  }
  // lanterns beside the porches and along the annex
  for (const [u, v] of [
    [-8.3, 18.3],
    [1.8, 18.3],
    [26.2, 34.1],
    [37.9, 34.1],
    [44.9, 34.1],
  ]) {
    lantern(s.detail, P(u, v + 0.45, base + 3.0));
    bar(s.detail, P(u, v + 0.02, base + 3.62), P(u, v + 0.48, base + 3.62), 0.06, 'iron');
  }
  // the diamond window above the corner porch
  const dz = base + 6.0;
  const du = 21;
  const k = 0.75;
  poly(
    s.main,
    [P(du, 18.36, dz - k), P(du + k, 18.36, dz), P(du, 18.36, dz + k), P(du - k, 18.36, dz)],
    [uvIn('porch', 0.5, 0.1), uvIn('porch', 0.9, 0.5), uvIn('porch', 0.5, 0.9), uvIn('porch', 0.1, 0.5)],
    WHITE,
    1,
  );
  const dk = [
    [du, dz - k - 0.1],
    [du + k + 0.1, dz],
    [du, dz + k + 0.1],
    [du - k - 0.1, dz],
  ];
  for (let i = 0; i < 4; i++) {
    rod(s.main, P(dk[i][0], 18.4, dk[i][1]), P(dk[(i + 1) % 4][0], 18.4, dk[(i + 1) % 4][1]), 0.12, 0.12, 4, 'white', lin(FRAME));
  }
  // the café's round sign up on the corner of the annex, the logo on the ends
  disc(s.main, [48.6, 34.1], [0, 1], annex - 1.55, 1.05, 'signBack');
  disc(s.main, [24.9, 31.4], [-1, 0], annex - 1.55, 0.9, 'signBack');
  disc(s.main, [-37.45, -10], [-1, 0], top - 2.4, 1.6, 'logo');
  disc(s.main, [50.9, 12], [1, 0], annex - 2.4, 1.5, 'logo');
  terrace(s, r);
  entrance(s, L, r);
  loading(s, L, r);
  // beds of shrubs along the front, clear of the doors
  for (const [u0, u1] of [
    [-37, -9],
    [2.5, 16.5],
    [26, 49.5],
  ]) {
    const v0 = u0 > 20 ? 34.15 : 18.35;
    pave(s.ground, u0, v0, u1, v0 + 0.9, 'mulch', '#ffffff', r, 2.5, 0.9, 0.1);
    kerb(s.detail, [u0, v0 + 0.95], [u1, v0 + 0.95], 0.2);
    for (let u = u0 + 0.7; u < u1 - 0.5; u += 1.2 + r() * 0.6) {
      if (ORIELS.some(([ou, ov]) => Math.abs(ou - u) < 1.5 && Math.abs(ov - v0) < 1) || Math.abs(u + 25.67) < 2.2) {
        continue;
      }
      bush(s.detail, PG(u, v0 + 0.45), 0.5 + r() * 0.2, 0.8 + r() * 0.5, r() < 0.3 ? '#a8c060' : '#80b048', r);
    }
  }
  for (const [u, v] of [
    [-9.2, 23.4],
    [2.6, 23.4],
    [16.2, 21.6],
  ]) {
    bin(s.detail, u, v);
  }
}

/**
 * Before the main porch: the hanging sign of the house on an iron arm, a
 * rack of bargains, a handcart with bolts of cloth.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function entrance(s, L, r) {
  const {base} = L;
  const z = base + 3.25;
  const iron = lin('#2a2420');
  rod(s.detail, P(-7.55, 22.75, z), P(-9.25, 22.75, z), 0.09, 0.09, 4, 'iron', iron);
  rod(s.detail, P(-7.55, 22.75, z - 0.7), P(-8.2, 22.75, z), 0.05, 0.05, 4, 'iron', iron);
  spike(s.detail, P(-9.25, 22.75, z), [-Math.cos(A), 0, -Math.sin(A)], 0.25, 0.1, 'brass');
  const [su, sv, sz] = [-8.4, 22.75, z - 0.7];
  for (const du of [-0.45, 0.45]) {
    rod(s.detail, P(su + du, sv, z), P(su + du, sv, sz + 0.41), 0.03, 0.03, 3, 'dark');
  }
  upright(s.detail, [su - 0.55, sv + 0.04], [su + 0.55, sv + 0.04], sz - 0.41, sz + 0.41, 'hangSign', WHITE, 1.05);
  upright(s.detail, [su + 0.55, sv - 0.04], [su - 0.55, sv - 0.04], sz - 0.41, sz + 0.41, 'hangSign', WHITE, 1.05);
  cube(s.detail, su, sv, sz - 0.41, 0.56, 0.04, 0.82, ['dark', 'dark', null, null, 'dark']);
  // bargains on a rack, the cart of cloth
  rack(s.detail, -8.5, 20.4, 'rackMixed', Math.PI / 2);
  fileTrunk(...M(-8.5, 20.4), 0.6);
  fileTrunk(...M(-8.5, 21.4), 0.6);
  const cu = 1.8;
  const cv = 20.9;
  const g = G(cu, cv);
  cube(s.detail, cu, cv, g + 0.45, 0.48, 0.85, 0.12, all('planks'), lin('#b08860'));
  for (const side of [-1, 1]) {
    cube(s.detail, cu + side * 0.46, cv, g + 0.57, 0.03, 0.85, 0.18, all('woodDark'));
    rod(s.detail, P(cu + side * 0.5, cv + 0.25, g + 0.33), P(cu + side * 0.56, cv + 0.25, g + 0.33), 0.66, 0.66, 8, 'woodDark');
  }
  rod(s.detail, P(cu - 0.3, cv - 0.85, g + 0.55), P(cu - 0.35, cv - 1.5, g + 0.75), 0.06, 0.06, 4, 'wood');
  rod(s.detail, P(cu + 0.3, cv - 0.85, g + 0.55), P(cu + 0.35, cv - 1.5, g + 0.75), 0.06, 0.06, 4, 'wood');
  const bolts = ['#c83a3a', '#2a6a5a', '#e8d8a0', '#3a5aa8', '#7a3a7a', '#d89030', '#f0ece4'];
  for (let k = 0; k < 7; k++) {
    const row = k < 4 ? 0 : 1;
    const dv = row ? (k - 5) * 0.4 : (k - 1.5) * 0.4;
    const zz = g + 0.7 + row * 0.2;
    rod(s.detail, P(cu - 0.42, cv + dv, zz), P(cu + 0.42, cv + dv, zz), 0.2, 0.2, 6, 'cloth', lin(bolts[k]));
  }
  fileTrunk(...M(cu, cv), 0.7);
  fileTrunk(...M(cu, cv - 0.8), 0.6);
  void r;
}

/**
 * The working sides: roller doors for the goods on the east and the back,
 * an apron of asphalt before the east ones, the lane on the west.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function loading(s, L, r) {
  const doors = [
    [38.6, -28, 1, 0],
    [38.6, -19.5, 1, 0],
    [22, -38, 0, -1],
    [30, -38, 0, -1],
  ];
  for (const [u, v, nu, nv] of doors) {
    const d = [-nv, nu];
    const g = G(u + nu, v + nv);
    const L0 = [u + nu * 0.06 + d[0] * 1.8, v + nv * 0.06 + d[1] * 1.8];
    const R0 = [u + nu * 0.06 - d[0] * 1.8, v + nv * 0.06 - d[1] * 1.8];
    upright(s.main, L0, R0, g - 0.2, g + 3.8, 'rollDoor', lin('#a8b0b4'), 0.95, [0, 0, 2, 2]);
    for (const p of [L0, R0]) {
      bar(s.detail, P(p[0] + nu * 0.08, p[1] + nv * 0.08, g - 0.2), P(p[0] + nu * 0.08, p[1] + nv * 0.08, g + 4.0), 0.22, 'hazard');
    }
    cube(
      s.detail,
      u + nu * 0.4,
      v + nv * 0.4,
      g + 4.0,
      Math.abs(nv) * 2.1 + 0.4 * Math.abs(nu),
      Math.abs(nu) * 2.1 + 0.4 * Math.abs(nv),
      0.25,
      all('iron'),
      lin('#3a3c40'),
    );
  }
  pave(s.ground, 38.6, -36, 47.5, -8, 'asphalt', '#ffffff', r, 2.5, 2.5, 0.05);
  pave(s.ground, -45, -6, -37.5, 18.4, 'asphalt', '#ffffff', r, 2.5, 2.44, 0.05);
  void L;
}

/**
 * The terrace of the café before the annex: pavers, tables under red
 * parasols, chairs, planters and a board with the cakes of the day.
 * @param {!Object} s
 * @param {function(): number} r
 */
function terrace(s, r) {
  pave(s.ground, 25, 35.05, 50.5, 39.5, 'paveGrey', '#d8d0c4', r, 2.5, 2.2, 0.08);
  for (const u of [28.5, 34.5, 40.5, 46.5]) {
    const v = 37.2;
    const p = PG(u, v);
    rod(s.detail, [p[0], p[1] - 0.1, p[2]], [p[0], p[1] + 2.9, p[2]], 0.08, 0.08, 4, 'woodLight');
    // the parasol: eight panels of red cloth
    const n = 8;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + 0.2;
      const a1 = ((k + 1) / n) * Math.PI * 2 + 0.2;
      const Q = (a, rr, z) => [p[0] + Math.cos(a) * rr, p[1] + z, p[2] + Math.sin(a) * rr];
      poly(
        s.main,
        [Q(a0, 1.7, 2.2), Q(a1, 1.7, 2.2), Q(0, 0, 2.85)],
        [uvIn('parasol', 0, 0), uvIn('parasol', 1, 0), uvIn('parasol', 0.5, 1)],
        WHITE,
        k % 2 ? 1 : 0.88,
      );
    }
    drum(s.detail, p, 0.08, 0.08, 0.72, 4, 'iron', lin('#2a2a2a'));
    drum(s.detail, [p[0], p[1] + 0.72, p[2]], 0.45, 0.45, 0.05, 8, 'white', lin('#e8e4dc'), 'white');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.6;
      const cu = u + Math.cos(a) * 0.85;
      const cv = v + Math.sin(a) * 0.85;
      cube(s.detail, cu, cv, G(cu, cv) + 0.42, 0.2, 0.2, 0.05, all('wood'), WHITE, a);
      cube(s.detail, cu + Math.cos(a) * 0.2, cv + Math.sin(a) * 0.2, G(cu, cv) + 0.42, 0.03, 0.2, 0.45, all('wood'), WHITE, a);
    }
    fileTrunk(...M(u, v), 0.9);
  }
  for (const u of [25.6, 49.8]) {
    cube(s.detail, u, 37.2, G(u, 37.2) - 0.1, 0.4, 1.0, 0.6, all('wood', 'mulch'));
    bush(s.detail, PG(u, 36.7, 0.5), 0.35, 0.8, '#78a840', r);
    bush(s.detail, PG(u, 37.7, 0.5), 0.35, 0.7, '#98c050', r);
    fileTrunk(...M(u, 37.2), 0.6);
  }
  const bp = [37.5, 34.9];
  const g = G(...bp);
  quadT(
    s.detail,
    P(bp[0] - 0.4, bp[1] + 0.05, g),
    P(bp[0] + 0.4, bp[1] + 0.05, g),
    P(bp[0] + 0.35, bp[1] + 0.35, g + 1.1),
    P(bp[0] - 0.35, bp[1] + 0.35, g + 1.1),
    'deptCafe',
    WHITE,
    1,
  );
}

/**
 * The Bekleidungshaus: walls, oriels, porches, roofs, signs; filed as a
 * house you walk into through either porch.
 * @param {!Object} s
 * @param {function(): number} r
 */
function buildStore(s, r) {
  const b = OWN.store;
  if (!b) {
    return;
  }
  const L = storeLevels();
  storeWalls(s, L);
  ORIELS.forEach(([u, v, nu, nv], i) => oriel(s, u, v, [nu, nv], ORIEL_TILES[i % ORIEL_TILES.length]));
  const porchEave = L.base + 3.45;
  // the main porch: three gables, the doors in the middle one
  porch(
    s,
    [
      [-7.55, 22.7],
      [1.05, 22.7],
    ],
    [
      [
        [-7.55, 18.3],
        [-7.55, 22.7],
      ],
      [
        [1.05, 22.7],
        [1.05, 18.3],
      ],
    ],
    L.base,
    porchEave,
    3,
    1,
    1.3,
  );
  // the corner porch: three small gables along the slant, doors in the middle
  porch(
    s,
    [
      [17.08, 20.23],
      [22.65, 25.88],
    ],
    [
      [
        [17.08, 18.3],
        [17.08, 20.23],
      ],
      [
        [22.65, 25.88],
        [24.9, 26.3],
      ],
    ],
    L.base,
    L.base + 3.3,
    3,
    1,
    0.95,
  );
  flat(
    s.up,
    PORCH.map(p => M(...p)),
    porchEave + 0.02,
    'glassRoof',
    '#ffffff',
    r,
    3,
    0.95,
  );
  flat(
    s.up,
    CORNER.map(p => M(...p)),
    L.base + 3.32,
    'glassRoof',
    '#ffffff',
    r,
    3,
    0.95,
  );
  storeRoofs(s, L, r);
  storeDress(s, L, r);
  // the walls of the shop floor: the outline with the doors open, and the
  // back wall across the hall
  const walls = [
    [
      [-7.55, 18.3],
      [-37.45, 18.3],
      [-37.45, -32.85],
      [-6.84, -32.85],
      [-6.84, -38.5],
      [8.31, -38.5],
      [8.31, -38],
      [38.6, -38],
      [38.6, -7.45],
      [50.9, -7.45],
      [50.9, 34.1],
      [24.9, 34.1],
      [24.9, 26.3],
      [22.65, 25.88],
      [20.79, 23.99],
    ],
    [
      [18.94, 22.11],
      [17.08, 20.23],
      [17.08, 18.3],
      [1.05, 18.3],
      [1.05, 22.7],
      [-1.82, 22.7],
    ],
    [
      [-4.68, 22.7],
      [-7.55, 22.7],
      [-7.55, 18.3],
    ],
    [
      [-37.45, BACK_V],
      [38.6, BACK_V],
    ],
  ];
  own(b, L.top, walls);
  keepDoor(-3.25, 22.7, 0, 1);
  keepDoor((17.08 + 22.65) / 2, (20.23 + 25.88) / 2, -0.712, 0.702);
  // where the hero counts as inside: the shop floor and the porches
  const floor = [
    [-37.45, 18.3],
    [-7.55, 18.3],
    [-7.55, 22.7],
    [1.05, 22.7],
    [1.05, 18.3],
    [17.08, 18.3],
    [17.08, 20.23],
    [22.65, 25.88],
    [24.9, 26.3],
    [24.9, 34.1],
    [50.9, 34.1],
    [50.9, -7.45],
    [38.6, -7.45],
    [38.6, BACK_V],
    [-37.45, BACK_V],
  ];
  // the camera stays under the beams of the ceiling
  const ceiling = (x, y) => {
    const [u, v] = local(F, x, y);
    return (u > 38.6 || v > 18.3 ? L.annex : L.top) - 1.6;
  };
  STORE = {b, s, top: L.top, ceiling, floor: floor.flatMap(p => M(...p)), inside: false};
  furnish(s, L, r);
  grow(s, [...HALL, ...ANNEX, [-40, 40], [53, 40]]);
}

// ---------------------------------------------------------------- inside

/**
 * The shop floor: a plank floor with rugs, plaster walls over a wainscot
 * with shelves of goods, a timber ceiling on beams, chandeliers; then the
 * departments.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function furnish(s, L, r) {
  const m = s.inner;
  const {top, annex} = L;
  // the floor follows the land, as the hero does
  pave(s.floor, -37.3, BACK_V + 0.1, 38.6, 18.2, 'planks', '#e8c8a0', r, 3, 3, 0.04);
  pave(s.floor, 38.6, -7.3, 50.75, 18.2, 'planks', '#e8c8a0', r, 3, 3, 0.04);
  pave(s.floor, 25.05, 18.2, 50.75, 33.95, 'floor', '#ffffff', r, 3, 3, 0.04);
  flat(
    s.floor,
    CORNER.map(p => M(...p)),
    (x, y) => groundAt(x, y) + 0.08,
    'floor',
    '#ffffff',
    r,
    3,
    0.95,
  );
  pave(s.floor, -7.45, 18.2, 0.95, 22.6, 'paveGrey', '#e0dcd4', r, 2.9, 2.2, 0.04);
  // rugs: the way in, Trachten, the bridal corner
  for (const [u0, v0, u1, v1] of [
    [-5.75, 1, -0.75, 17.6],
    [-8, -11.2, 6, -3.5],
    [-36.5, -11.2, -28.5, -4.5],
    [39.5, -6.5, 50, 0.5],
  ]) {
    rug(s.floor, u0, v0, u1, v1);
  }
  // the lining of the walls inside: shelves below, plaster above
  const lining = [
    [[-37.3, BACK_V + 0.1], [-37.3, 18.15], top],
    [[-37.3, 18.15], [-7.55, 18.15], top],
    [[1.05, 18.15], [17.08, 18.15], top],
    [[25.05, 26.3], [25.05, 33.95], annex],
    [[25.05, 33.95], [50.75, 33.95], annex],
    [[50.75, 33.95], [50.75, -7.3], annex],
    // 15 cm inside the wall at u 38.6, as everywhere else: on it, the two flicker
    [[50.75, -7.3], [38.45, -7.3], annex],
    [[38.45, -7.3], [38.45, BACK_V + 0.1], top],
    [[38.45, BACK_V + 0.1], [-37.3, BACK_V + 0.1], top],
  ];
  const plaster = lin('#f0e4cc');
  for (const [u0, u1, z0] of [
    [-7.55, 1.05, L.base + 3.45],
    [17.08, 24.9, L.base + 3.3],
  ]) {
    upright(m, [u1, 18.15], [u0, 18.15], z0, top - 0.3, 'innerWall', plaster, 0.85, [0, 0.4, 1, 1]);
  }
  for (const [a, b, t] of lining) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 2.6));
    const cafe = a[0] > 25 && a[1] > 18;
    for (let k = 0; k < n; k++) {
      const p0 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      const p1 = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
      const g = Math.min(G(...p0), G(...p1));
      const shelf = !cafe && k % 4 !== 1;
      upright(m, p1, p0, g - 0.1, g + 2.6, shelf ? 'wallShelf' : 'innerWall', plaster, 0.9);
      upright(m, p1, p0, g + 2.6, t - 0.3, 'innerWall', plaster, 0.85, [0, 0.4, 1, 1]);
      // banners of the house high on the walls
      if (k % 4 === 3 && len > 8) {
        const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        const nn = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
        innerBanner(m, mid, nn, t - 1.5);
      }
    }
  }
  // the ceiling of boards on beams every 7.5 m and a purlin along
  const ceil = lin('#8a6a4a');
  flat(
    m,
    [
      [-37.45, BACK_V],
      [38.6, BACK_V],
      [38.6, 18.3],
      [-37.45, 18.3],
    ].map(p => M(...p)),
    top - 0.2,
    'planks',
    '#8a6a4a',
    r,
    3,
    0.7,
  );
  flat(
    m,
    [
      [38.6, -7.45],
      [50.9, -7.45],
      [50.9, 34.1],
      [24.9, 34.1],
      [24.9, 18.3],
      [38.6, 18.3],
    ].map(p => M(...p)),
    annex - 0.2,
    'planks',
    '#8a6a4a',
    r,
    3,
    0.7,
  );
  for (let u = -33; u < 38; u += 7.5) {
    bar(m, P(u, BACK_V + 0.2, top - 0.5), P(u, 18.1, top - 0.5), 0.4, 'woodDark', ceil);
  }
  bar(m, P(-37.2, 3, top - 0.95), P(38.4, 3, top - 0.95), 0.35, 'woodDark');
  for (let u = -30; u < 36; u += 15) {
    for (const v of [-4, 10]) {
      chandelier(m, P(u, v, top - 1.0), G(u, v) + 4.4);
    }
  }
  for (const [u, v] of [
    [44.5, 4],
    [44.5, 13],
    [32, 28],
    [42, 30],
  ]) {
    chandelier(m, P(u, v, annex - 0.6), G(u, v) + 3.9);
  }
  departments(s, L, r);
}

/**
 * A rug on the floor: red with a gold border, in pieces that follow it.
 * @param {!Object} m
 * @param {number} u0
 * @param {number} v0
 * @param {number} u1
 * @param {number} v1
 */
function rug(m, u0, v0, u1, v1) {
  const nu = Math.max(1, Math.round((u1 - u0) / 2.5));
  const nv = Math.max(1, Math.round((v1 - v0) / 2.5));
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = u0 + ((u1 - u0) * i) / nu;
      const b = u0 + ((u1 - u0) * (i + 1)) / nu;
      const c = v0 + ((v1 - v0) * j) / nv;
      const d = v0 + ((v1 - v0) * (j + 1)) / nv;
      const Q = (u, v) => PG(u, v, 0.07);
      // the width spans the tile, the length repeats it
      const st = nu <= nv ? [i / nu, 0, (i + 1) / nu, 1] : [0, j / nv, 1, (j + 1) / nv];
      quadT(m, Q(a, d), Q(b, d), Q(b, c), Q(a, c), 'rug', WHITE, 0.95, st);
    }
  }
}

/**
 * A banner of the house on a wall inside, from a rod.
 * @param {!Object} m
 * @param {!Array<number>} c Frame point on the wall.
 * @param {!Array<number>} n Normal into the room.
 * @param {number} z Top.
 */
function innerBanner(m, c, n, z) {
  const d = [-n[1], n[0]];
  const p = [c[0] + n[0] * 0.08, c[1] + n[1] * 0.08];
  const L0 = [p[0] + d[0] * 0.6, p[1] + d[1] * 0.6];
  const R0 = [p[0] - d[0] * 0.6, p[1] - d[1] * 0.6];
  upright(m, L0, R0, z - 3.4, z, 'banner', WHITE, 1, [0, 0.2, 1, 1]);
  poly(
    m,
    [P(...L0, z - 3.4), P(...R0, z - 3.4), P(...p, z - 4.0)],
    [uvIn('banner', 0, 0.2), uvIn('banner', 1, 0.2), uvIn('banner', 0.5, 0)],
    WHITE,
    1,
  );
  rod(
    m,
    P(L0[0] + d[0] * 0.15, L0[1] + d[1] * 0.15, z + 0.05),
    P(R0[0] - d[0] * 0.15, R0[1] - d[1] * 0.15, z + 0.05),
    0.07,
    0.07,
    6,
    'brass',
  );
}

/**
 * A chandelier: an iron ring of lanterns on chains.
 * @param {!Object} m
 * @param {!Array<number>} p Where it hangs from.
 * @param {number} z Height of the ring.
 */
function chandelier(m, p, z) {
  const c = [p[0], z, p[2]];
  rod(m, p, [c[0], z + 0.5, c[2]], 0.05, 0.05, 3, 'dark');
  const k = 6;
  const rad = 1.0;
  const iron = lin('#2a2420');
  for (let i = 0; i < k; i++) {
    const a0 = (i / k) * Math.PI * 2;
    const a1 = ((i + 1) / k) * Math.PI * 2;
    const q0 = [c[0] + Math.cos(a0) * rad, z, c[2] + Math.sin(a0) * rad];
    rod(m, q0, [c[0] + Math.cos(a1) * rad, z, c[2] + Math.sin(a1) * rad], 0.08, 0.08, 4, 'iron', iron);
    rod(m, [c[0], z + 0.5, c[2]], q0, 0.03, 0.03, 3, 'dark');
    if (i % 2 === 0) {
      rod(m, [q0[0], z + 0.04, q0[2]], [q0[0], z + 0.3, q0[2]], 0.12, 0.1, 4, 'glow', lin('#ffb040'), GLOW);
    }
  }
}

/**
 * The departments, in rows along aisles from the doors: Damen and the
 * bridal corner to the west, Herren and shoes to the east, Trachten at the
 * back of the way in, the changing booths, the till by the door, Kinder in
 * the annex and the café before it, boards over them all.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
function departments(s, L, r) {
  const m = s.inner;
  const {top, annex} = L;
  const pick = list => list[(r() * list.length) | 0];
  // Damen: rows of racks across, round racks between, tables at the front
  for (let u = -34; u <= -11; u += 3.3) {
    for (const v of [-9, -5.5, 3.5, 7]) {
      if (u < -27 && v < -4) {
        continue;
      }
      rack(m, u, v, pick(['rackDress', 'rackMixed', 'rackDress']), 0);
    }
  }
  for (const [u, v] of [
    [-32.4, 0],
    [-25.8, 0],
    [-19.2, 0],
    [-12.6, 0],
    [-29, 10.5],
    [-22.5, 10.5],
    [-16, 10.5],
  ]) {
    roundRack(m, u, v, pick(['rackDress', 'rackMixed']));
  }
  for (const [u, v] of [
    [-33, 14.5],
    [-28, 14.5],
    [-23, 14.5],
    [-18, 14.5],
    [-13, 14.5],
  ]) {
    table(m, u, v);
  }
  group(m, -9.5, 13.2, ['gown', 'dirndl'], -Math.PI / 2);
  // the bridal corner: gowns on a dais, a big mirror, a bench
  const bd = dais(m, -32.5, -8, 1.7);
  mannequin(m, -33.3, -8.4, 'gown', Math.PI / 2, bd);
  mannequin(m, -31.7, -7.6, 'gown', Math.PI / 2 + 0.4, bd);
  mirrorStand(m, -36.8, -8, 0);
  mirrorStand(m, -36.8, -5.5, 0);
  bench(m, -29, -5, 0);
  // the way in: a dais with three figures in Tracht, the till, a table
  const ed = dais(m, -3.25, 12.5, 2.0);
  mannequin(m, -4.4, 12.8, 'dirndl', -Math.PI / 2 + 0.4, ed);
  mannequin(m, -3.25, 12.0, 'leder', -Math.PI / 2, ed);
  mannequin(m, -2.1, 12.8, 'dirndl', -Math.PI / 2 - 0.4, ed);
  till(m, 5.5, 14);
  till(m, -11, 17);
  // Herren: suits and coats in rows, armour stands with tabards by the corner door
  for (let u = 3.5; u <= 22; u += 3.3) {
    for (const v of [-1.5, 2, 5.5, 9]) {
      rack(m, u, v, pick(['rackMen', 'rackMen', 'rackMixed']), 0);
    }
  }
  for (const [u, v] of [
    [6, -6.5],
    [12, -6.5],
  ]) {
    table(m, u, v);
  }
  for (const u of [10, 13, 16]) {
    mannequin(m, u, 13.5, 'tabard', -Math.PI / 2 + (u - 13) * 0.08);
  }
  // shoes and boots on shelf islands in the east of the hall
  for (let u = 26; u <= 36; u += 3.4) {
    for (const v of [-2, 3.5, 9]) {
      gondola(m, u, v, 0);
    }
  }
  group(m, 29.5, 15, ['leder', 'tabard', 'dirndl'], -Math.PI / 2);
  // Trachten at the end of the way in: racks of Dirndl and Lederhosen round
  // a ring of figures
  for (const [u, v, t] of [
    [-7, -9.8, 0],
    [-3.25, -9.8, 0],
    [0.5, -9.8, 0],
    [-7.2, -6, Math.PI / 2],
    [4.2, -6, Math.PI / 2],
  ]) {
    rack(m, u, v, 'rackTracht', t);
  }
  ['dirndl', 'leder', 'dirndl', 'leder'].forEach((kind, i) => {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    mannequin(m, -1.5 + Math.cos(a) * 1.6, -5.5 + Math.sin(a) * 1.6, kind, a);
  });
  gondola(m, -1.5, -5.5, 0, true);
  // the changing booths along the back wall, mirrors at their ends
  for (let k = 0; k < 6; k++) {
    booth(m, 8 + k * 2.2, BACK_V + 1.1);
  }
  mirrorStand(m, 22.2, BACK_V + 0.6, -Math.PI / 2);
  mirrorStand(m, 5.9, BACK_V + 0.6, -Math.PI / 2);
  // Kinder in the north of the annex: little racks, a chest of toys
  for (let u = 41; u <= 48.5; u += 2.5) {
    for (const v of [3, 7, 11, 15]) {
      rack(m, u, v, 'rackMixed', Math.PI / 2, 0.7);
    }
  }
  cube(m, 44.5, -2.5, G(44.5, -2.5), 0.8, 0.5, 0.6, all('crate', 'woodDark'));
  fileTrunk(...M(44.5, -2.5), 0.8);
  group(m, 41, -5, ['dirndl', 'leder'], Math.PI / 2, 0.7);
  tailor(m, 30, -8.5, r);
  cafe(s, r);
  // boards over the departments, readable from both sides
  for (const [u, v, tile] of [
    [-22, 1.8, 'deptDamen'],
    [-32.5, -4.2, 'deptBraut'],
    [13, 0.2, 'deptHerren'],
    [-1.5, -8, 'deptTracht'],
    [13.5, BACK_V + 3.2, 'deptUmkleide'],
    [5.5, 12, 'deptKasse'],
    [31, 6.2, 'deptSchuhe'],
    [30, -5.6, 'deptSchneider'],
    [44.5, 9, 'deptKinder'],
    [37, 24, 'deptCafe'],
  ]) {
    const roof = u > 38.6 || v > 18.3 ? annex : top;
    const zz = Math.min(roof - 3.6, G(u, v) + 5.6);
    upright(m, [u - 1.3, v + 0.03], [u + 1.3, v + 0.03], zz - 0.32, zz + 0.32, tile);
    upright(m, [u + 1.3, v - 0.03], [u - 1.3, v - 0.03], zz - 0.32, zz + 0.32, tile);
    for (const du of [-1.1, 1.1]) {
      rod(m, P(u + du, v, zz + 0.3), P(u + du, v, roof - 0.2), 0.03, 0.03, 3, 'dark');
    }
  }
}

/**
 * A few figures on a small dais, side by side.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {!Array<string>} kinds
 * @param {number} face
 * @param {number=} size
 */
function group(m, u, v, kinds, face, size = 1) {
  const top = dais(m, u, v, 0.6 + kinds.length * 0.45);
  const c = Math.cos(face);
  const sn = Math.sin(face);
  kinds.forEach((kind, i) => {
    const k = (i - (kinds.length - 1) / 2) * 0.95;
    mannequin(m, u - sn * k, v + c * k, kind, face + k * 0.2, top, size);
  });
}

/**
 * The tailor's corner (Murk alters what it sells): a long cutting table
 * with a bolt of cloth, shears and spools, a sewing machine of brass and
 * iron, two dress forms with pinned work and a wall of thread.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {function(): number} r
 */
function tailor(m, u, v, r) {
  const g = G(u, v);
  cube(m, u, v, g, 2.2, 0.7, 0.9, all('wood', 'planks'), lin('#c09868'));
  // cloth laid out, shears, spools
  cube(m, u - 0.6, v, g + 0.9, 1.0, 0.55, 0.02, all('cloth'), lin('#3a6ab0'));
  rod(m, P(u + 1.0, v - 0.4, g + 0.98), P(u + 1.0, v + 0.4, g + 0.98), 0.18, 0.18, 6, 'cloth', lin('#c83a3a'));
  for (let k = 0; k < 5; k++) {
    drum(
      m,
      P(u + 1.5 + (k % 2) * 0.2, v - 0.5 + k * 0.22, g + 0.9),
      0.06,
      0.06,
      0.12,
      6,
      'cloth',
      lin(['#e8c040', '#3a7a4a', '#f0f0f0', '#7a3a7a', '#2a2a2a'][k]),
      'woodLight',
    );
  }
  rod(m, P(u + 0.2, v + 0.2, g + 0.92), P(u + 0.55, v + 0.35, g + 0.92), 0.04, 0.02, 3, 'chrome');
  // the sewing machine: an iron arm on a brass bed with a wheel
  const su = u - 1.6;
  cube(m, su, v - 0.1, g + 0.9, 0.35, 0.18, 0.08, all('brass'));
  cube(m, su + 0.2, v - 0.1, g + 0.98, 0.07, 0.1, 0.35, all('iron'), lin('#1a1a1a'));
  cube(m, su - 0.05, v - 0.1, g + 1.26, 0.3, 0.08, 0.08, all('iron'), lin('#1a1a1a'));
  rod(m, P(su - 0.3, v - 0.1, g + 1.04), P(su - 0.3, v - 0.1, g + 1.26), 0.03, 0.03, 3, 'chrome');
  rod(m, P(su + 0.3, v + 0.02, g + 1.15), P(su + 0.3, v + 0.06, g + 1.15), 0.3, 0.3, 8, 'brass');
  // dress forms with pinned work, a wall of thread behind
  mannequin(m, u - 0.8, v - 1.6, 'gown', Math.PI / 2);
  mannequin(m, u + 0.8, v - 1.6, 'dirndl', Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const p = PG(u - 1.2 + k * 1.2, BACK_V + 0.25, 1.2);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 5; i++) {
        drum(
          m,
          [p[0] + (i - 2) * 0.16 * Math.cos(A), p[1] + j * 0.22, p[2] + (i - 2) * 0.16 * Math.sin(A)],
          0.05,
          0.05,
          0.12,
          5,
          'cloth',
          vary(['#c83a3a', '#2a4a8a', '#e8c040', '#3a7a4a', '#f0ece4', '#7a3a7a'][(i + j * 2 + k) % 6], r, 0.2),
        );
      }
    }
  }
  for (const du of [-1.4, 0, 1.4]) {
    fileTrunk(...M(u + du, v), 0.8);
  }
}

/**
 * A round rack: a ring of clothes round a chrome pole.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} tile
 */
function roundRack(m, u, v, tile) {
  const g = G(u, v);
  const n = 8;
  const rad = 0.75;
  const Q = (a, rr, z) => P(u + Math.cos(a) * rr, v + Math.sin(a) * rr, g + z);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2;
    const a1 = ((k + 1) / n) * Math.PI * 2;
    const s0 = (k % 4) / 4;
    quadT(m, Q(a0, rad + 0.2, 0.35), Q(a1, rad + 0.2, 0.35), Q(a1, rad, 1.42), Q(a0, rad, 1.42), tile, WHITE, 0.95, [s0, 0, s0 + 0.25, 1]);
    poly(
      m,
      [Q(a0, rad, 1.42), Q(a1, rad, 1.42), Q(0, 0, 1.5)],
      [uvIn(tile, s0, 0.9), uvIn(tile, s0 + 0.25, 0.9), uvIn(tile, s0 + 0.12, 1)],
      WHITE,
      1,
    );
  }
  rod(m, Q(0, 0, 0), Q(0, 0, 1.6), 0.06, 0.06, 4, 'chrome');
  drum(m, Q(0, 0, 0), 0.4, 0.35, 0.05, 6, 'chrome');
  spike(m, Q(0, 0, 1.6), [0, 1, 0], 0.15, 0.08, 'brass');
  fileTrunk(...M(u, v), 0.9);
}

/**
 * A shelf island: two faces of shelves with boots, shoe boxes and hats, a
 * plank top; or a low round one under figures.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} turn
 * @param {boolean=} low
 */
function gondola(m, u, v, turn, low = false) {
  const g = G(u, v);
  if (low) {
    drum(m, PG(u, v, -0.05), 0.7, 0.7, 0.75, 8, 'wallShelf', WHITE, 'planks');
    fileTrunk(...M(u, v), 0.8);
    return;
  }
  cube(m, u, v, g - 0.05, 1.2, 0.4, 1.7, ['woodDark', 'woodDark', 'shoeShelf', 'shoeShelf', 'planks'], lin('#d8b888'), turn);
  for (const du of [-0.8, 0, 0.8]) {
    fileTrunk(...M(u + du, v), 0.5);
  }
}

/**
 * A clothes rack: a chrome rail on two T-feet, the clothes hanging from it.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} tile
 * @param {number} turn
 * @param {number=} size
 */
function rack(m, u, v, tile, turn, size = 1) {
  const g = G(u, v);
  const c = Math.cos(turn);
  const sn = Math.sin(turn);
  const hu = 1.0 * size;
  const h = 1.5 * size;
  cube(
    m,
    u,
    v,
    g + h - 1.1 * size,
    hu,
    0.24,
    1.05 * size,
    [[tile, 0, 0, 0.12, 1], [tile, 0.88, 0, 1, 1], tile, tile, 'rackTop'],
    WHITE,
    turn,
  );
  rod(m, P(u - c * (hu + 0.1), v - sn * (hu + 0.1), g + h), P(u + c * (hu + 0.1), v + sn * (hu + 0.1), g + h), 0.05, 0.05, 4, 'chrome');
  for (const k of [-1, 1]) {
    const pu = u + c * (hu + 0.1) * k;
    const pv = v + sn * (hu + 0.1) * k;
    rod(m, P(pu, pv, g), P(pu, pv, g + h), 0.05, 0.05, 4, 'chrome');
    rod(m, P(pu - sn * 0.35, pv + c * 0.35, g + 0.03), P(pu + sn * 0.35, pv - c * 0.35, g + 0.03), 0.05, 0.05, 4, 'chrome');
  }
}

/**
 * A table of dark wood with stacks of folded clothes on it.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
function table(m, u, v) {
  const g = G(u, v);
  cube(m, u, v, g, 0.85, 0.5, 0.78, all('wood', 'planks'), lin('#a07850'));
  cube(m, u, v, g + 0.78, 0.8, 0.42, 0.24, [['folded', 0, 0, 0.5, 1], ['folded', 0.5, 0, 1, 1], 'folded', 'folded', 'folded']);
  fileTrunk(...M(u, v), 0.7);
}

/**
 * A round dais of wood for figures.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} rad
 * @return {number} The height of its top.
 */
function dais(m, u, v, rad) {
  const p = PG(u, v, -0.1);
  drum(m, p, rad, rad, 0.4, 12, 'wood', WHITE, 'planks');
  drum(m, [p[0], p[1] + 0.34, p[2]], rad + 0.05, rad + 0.05, 0.06, 12, 'brass');
  fileTrunk(...M(u, v), rad * 0.8);
  return p[1] + 0.4;
}

/**
 * A mannequin of wood on a stand, dressed: a Dirndl, Lederhosen, a tabard
 * over mail, or a white gown.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {string} kind
 * @param {number} face Angle in the frame it looks along.
 * @param {?number=} foot Height it stands on, else the ground.
 * @param {number=} size
 */
function mannequin(m, u, v, kind, face, foot = null, size = 1) {
  const g0 = foot === null ? G(u, v) : foot;
  const c = Math.cos(face);
  const sn = Math.sin(face);
  // f forward, sd sideways
  const k = size;
  const Q = (f, sd, z) => P(u + (c * f - sn * sd) * k, v + (sn * f + c * sd) * k, g0 + z * k);
  const box = (f, sd, z, hf, hs, h, tile, tint) =>
    cube(m, u + (c * f - sn * sd) * k, v + (sn * f + c * sd) * k, g0 + z * k, hf * k, hs * k, h * k, all(tile), tint, face);
  const dr = (p, r0, r1, h, n, tile, tint = WHITE, top = null) => drum(m, p, r0 * k, r1 * k, h * k, n, tile, tint, top);
  const skin = lin('#d8b48a');
  dr(Q(0, 0, 0), 0.25, 0.25, 0.05, 6, 'woodDark');
  rod(m, Q(0, 0, 0.05), Q(0, 0, 0.9), 0.05, 0.05, 4, 'woodDark');
  rod(m, Q(0, 0, 1.45), Q(0, 0, 1.55), 0.1, 0.1, 4, 'white', skin);
  rod(m, Q(0, 0, 1.55), Q(0, 0, 1.8), 0.22, 0.18, 6, 'white', skin);
  switch (kind) {
    case 'dirndl':
      dr(Q(0, 0, 0.35), 0.42, 0.2, 0.6, 8, 'cloth', lin('#c8302a'));
      box(0.13, 0, 0.45, 0.03, 0.16, 0.5, 'cloth', lin('#3a6ab0'));
      box(0, 0, 0.95, 0.11, 0.17, 0.32, 'cloth', lin('#2a6a3a'));
      box(0, 0, 1.22, 0.12, 0.2, 0.22, 'white', lin('#f4f0e8'));
      for (const sd of [-0.24, 0.24]) {
        rod(m, Q(0, sd, 1.4), Q(0.08, sd * 1.1, 1.0), 0.08, 0.06, 4, 'white', lin('#f4f0e8'));
      }
      break;
    case 'leder':
      box(0, 0, 0.82, 0.12, 0.19, 0.6, 'cloth', lin('#d84a3a'));
      box(0, 0, 0.55, 0.13, 0.2, 0.32, 'leather', WHITE);
      for (const sd of [-0.1, 0.1]) {
        rod(m, Q(0, sd, 0.05), Q(0, sd, 0.55), 0.09, 0.09, 4, 'white', lin('#e8dcc4'));
      }
      for (const sd of [-0.26, 0.26]) {
        rod(m, Q(0, sd, 1.38), Q(0.06, sd * 1.1, 0.95), 0.08, 0.06, 4, 'cloth', lin('#d84a3a'));
      }
      dr(Q(0, 0, 1.78), 0.2, 0.2, 0.03, 8, 'cloth', lin('#2a5a2a'));
      dr(Q(0, 0, 1.8), 0.12, 0.1, 0.13, 8, 'cloth', lin('#2a5a2a'), 'cloth');
      break;
    case 'tabard':
      box(0, 0, 0.4, 0.13, 0.21, 1.05, 'mail', lin('#c8ccd4'));
      box(0, 0, 0.3, 0.15, 0.17, 1.12, 'cloth', lin(Math.round(u) % 2 ? '#2a4a9a' : '#9a2a2a'));
      for (const sd of [-0.27, 0.27]) {
        dr(Q(0, sd, 1.3), 0.15, 0.06, 0.16, 6, 'iron', lin('#b8bcc4'));
        rod(m, Q(0, sd, 1.32), Q(0.06, sd * 1.1, 0.95), 0.08, 0.07, 4, 'mail', lin('#c8ccd4'));
      }
      break;
    default:
      dr(Q(0, 0, 0.05), 0.6, 0.22, 0.95, 10, 'cloth', lin('#f8f6f2'));
      box(0, 0, 0.95, 0.11, 0.17, 0.48, 'cloth', lin('#f8f6f2'));
      dr(Q(0, 0, 1.55), 0.3, 0.12, 0.4, 6, 'white', lin('#ffffff'));
  }
  fileTrunk(...M(u, v), 0.3);
}

/**
 * A tall mirror in a gilt frame on feet.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 * @param {number} face Angle in the frame of the way it looks.
 */
function mirrorStand(m, u, v, face) {
  const g = G(u, v);
  const c = Math.cos(face);
  const sn = Math.sin(face);
  cube(m, u, v, g, 0.06, 0.55, 2.1, all('brass'), WHITE, face);
  const f = 0.075;
  // seen from the front (along the face), the left lies at +90°
  upright(
    m,
    [u + c * f - sn * 0.5, v + sn * f + c * 0.5],
    [u + c * f + sn * 0.5, v + sn * f - c * 0.5],
    g + 0.05,
    g + 2.05,
    'mirror',
    WHITE,
    1.1,
  );
  fileTrunk(...M(u, v), 0.4);
}

/**
 * A changing booth: two wooden walls, a curtain on a brass rod.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
function booth(m, u, v) {
  const g = G(u, v);
  for (const du of [-1.05, 1.05]) {
    cube(m, u + du, v, g, 0.05, 1.0, 2.3, all('wood', 'woodDark'), lin('#c8a070'));
  }
  upright(m, [u - 1.0, v + 1.0], [u + 1.0, v + 1.0], g + 0.15, g + 2.2, 'curtain');
  rod(m, P(u - 1.05, v + 1.02, g + 2.25), P(u + 1.05, v + 1.02, g + 2.25), 0.05, 0.05, 4, 'brass');
  fileTrunk(...M(u, v), 1.0);
}

/**
 * The till by the door: a counter with the logo, a brass till, a bowl.
 * @param {!Object} m
 * @param {number} u
 * @param {number} v
 */
function till(m, u, v) {
  const g = G(u, v);
  cube(m, u, v, g, 1.8, 0.5, 1.0, ['wood', 'wood', 'counter', 'counter', 'planks'], lin('#b08860'));
  cube(m, u + 0.6, v - 0.1, g + 1.0, 0.25, 0.2, 0.25, all('brass', 'dark'));
  cube(m, u - 0.8, v - 0.1, g + 1.0, 0.3, 0.2, 0.06, all('folded'));
  drum(m, P(u - 0.1, v, g + 1.0), 0.15, 0.2, 0.12, 8, 'brass', WHITE, 'cloth');
  for (const du of [-1.2, 0, 1.2]) {
    fileTrunk(...M(u + du, v), 0.55);
  }
}

/**
 * The café in the annex: a counter with cakes, tables and chairs, a screen
 * of driftwood with grasses as in the real one.
 * @param {!Object} s
 * @param {function(): number} r
 */
function cafe(s, r) {
  const m = s.inner;
  const g = G(44, 21);
  cube(m, 44, 21, g, 4, 0.6, 1.05, ['wood', 'wood', 'counter', 'counter', 'planks'], lin('#a87850'));
  for (let k = 0; k < 5; k++) {
    const p = P(41.5 + k * 1.2, 21, g + 1.05);
    drum(m, p, 0.22, 0.22, 0.12, 8, 'white', lin(['#f0d8b0', '#7a4a2a', '#f0a0b0', '#e8c060', '#f8f0e0'][k]), 'white');
  }
  cube(m, 44, 21, g + 1.05, 3.8, 0.45, 0.42, [null, null, ['glassRoof', 0, 0, 1, 0.5], null, 'glassRoof']);
  cube(m, 44, 19.2, g, 4, 0.3, 2.4, [null, null, 'wallShelf', null, 'planks'], lin('#d8b888'));
  for (let du = -3.5; du <= 3.5; du += 1.75) {
    fileTrunk(...M(44 + du, 20.5), 0.9);
  }
  for (const [u, v] of [
    [29, 22.5],
    [33, 22.5],
    [29, 27],
    [33, 27],
    [37, 28],
    [41, 28],
    [45, 28],
    [29, 31.5],
    [33.5, 31.5],
    [38, 31.5],
  ]) {
    const p = PG(u, v);
    drum(m, p, 0.08, 0.08, 0.74, 4, 'iron', lin('#2a2a2a'));
    drum(m, [p[0], p[1] + 0.74, p[2]], 0.5, 0.5, 0.05, 8, 'white', lin('#d8d4cc'), 'white');
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.2;
      const cu = u + Math.cos(a) * 0.8;
      const cv = v + Math.sin(a) * 0.8;
      cube(m, cu, cv, G(cu, cv) + 0.45, 0.22, 0.22, 0.06, all('wood', 'curtain'), WHITE, a);
      cube(m, cu + Math.cos(a) * 0.22, cv + Math.sin(a) * 0.22, G(cu, cv) + 0.45, 0.03, 0.22, 0.5, all('woodDark'), WHITE, a);
    }
    fileTrunk(...M(u, v), 0.6);
  }
  // a screen of driftwood and grasses
  for (let k = 0; k < 14; k++) {
    const p = PG(36 + k * 0.35, 24.5 + (k % 3) * 0.12);
    rod(m, p, [p[0] + (r() - 0.5) * 0.4, p[1] + 2.4 + r() * 0.6, p[2] + (r() - 0.5) * 0.3], 0.12, 0.05, 4, 'woodLight', lin('#d8c8b0'));
  }
  cube(m, 38.3, 24.6, G(38.3, 24.6), 2.5, 0.3, 0.5, all('woodLight', 'mulch'), lin('#d8c8b0'));
  for (let k = 0; k < 5; k++) {
    bush(m, PG(36.4 + k * 0.95, 24.6, 0.5), 0.3, 0.9, '#88b848', r);
  }
  for (const u of [36, 38.3, 40.6]) {
    fileTrunk(...M(u, 24.6), 0.5);
  }
}

// ------------------------------------------------------- filling station

/**
 * The frame middle and half sizes of a building along the frame.
 * @param {!Object} b
 * @return {{u: number, v: number, hu: number, hv: number}}
 */
function boxOf(b) {
  const us = [];
  const vs = [];
  for (let i = 0; i < b.p.length; i += 2) {
    const [u, v] = local(F, b.p[i], b.p[i + 1]);
    us.push(u);
    vs.push(v);
  }
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return {u: (u0 + u1) / 2, v: (v0 + v1) / 2, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2};
}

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
 */
function buildWash(s, r) {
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
  gantry.add(meshOf([posts], MAT.main) || new THREE.Group());
  const brushes = [];
  for (const side of [-1, 1]) {
    const bm = brushMesh(1.15, 2.4);
    bm.position.set(0.55, 0.15, side * (half - 0.75));
    gantry.add(bm);
    brushes.push({mesh: bm, dir: side});
  }
  // the brush across the top lies along z
  const holder = new THREE.Object3D();
  holder.position.set(-0.45, 2.25, 0);
  holder.rotation.x = Math.PI / 2;
  const topBrush = brushMesh(0.95, 2 * half - 0.2);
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
 * @return {!THREE.Object3D}
 */
function brushMesh(rad, h) {
  const m = list();
  drum(m, [0, 0, 0], rad * 0.8, rad, 0.25, 10, 'brush', WHITE, null, 2);
  drum(m, [0, 0.25, 0], rad, rad, h - 0.5, 10, 'brush', WHITE, null, 2);
  drum(m, [0, h - 0.25, 0], rad, rad * 0.8, 0.25, 10, 'brush', WHITE, 'chrome', 2);
  drum(m, [0, -0.1, 0], 0.1, 0.1, h + 0.3, 4, 'chrome');
  const mesh = meshOf([m], MAT.main) || new THREE.Object3D();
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

// ------------------------------------------------------------------ build

/** How long building took and the triangles of each site's lists. */
export const STATS = {};

/** The materials: one for the atlas, one lifted for ground covers. */
const MAT = {main: null, ground: null};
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
  useTiles(atlas.tile);
  MAT.main = tintedMaterial(atlas.map);
  MAT.ground = tintedMaterial(atlas.map);
  MAT.ground.polygonOffset = true;
  MAT.ground.polygonOffsetFactor = -2;
  MAT.ground.polygonOffsetUnits = -4;
  const r = rng(43);
  buildStore(site('store'), r);
  buildFuel(site('fuel'), r);
  buildWash(site('wash'), r);
  buildPark(site('park'), r);
  const group = new THREE.Group();
  const tris = {};
  const meshOr = (m, material, shadows) => meshOf([m], material, shadows) || new THREE.Group();
  for (const s of SITES) {
    s.mainMesh = meshOr(s.main, MAT.main, true);
    s.detailMesh = meshOr(s.detail, MAT.main, true);
    s.groundMesh = meshOr(s.ground, MAT.ground, false);
    s.upMesh = meshOr(s.up, MAT.main, true);
    s.innerMesh = meshOr(s.inner, MAT.main, false);
    s.floorMesh = meshOr(s.floor, MAT.ground, false);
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

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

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
    if (!W) {
      continue;
    }
    const b = W.b;
    if (
      Math.max(head.x, pos.x) < b.x0 ||
      Math.min(head.x, pos.x) > b.x1 ||
      Math.max(head.z, pos.z) < b.y0 ||
      Math.min(head.z, pos.z) > b.y1
    ) {
      continue;
    }
    const w = b.walls;
    let best = 1;
    for (let i = 0; i < w.length; i += 4) {
      const t = crossAt(head.x, head.z, pos.x, pos.z, w[i], w[i + 1], w[i + 2], w[i + 3]);
      if (t < best && head.y + (pos.y - head.y) * t < b.top) {
        best = t;
      }
    }
    if (best < 1) {
      pos.lerpVectors(head, pos, Math.max(0.05, best - 0.4 / head.distanceTo(pos)));
    }
    const roof = W.ceiling ? W.ceiling(pos.x, pos.z) : Infinity;
    if (W.inside && pos.y > roof) {
      const k = (roof - head.y) / Math.max(0.01, pos.y - head.y);
      pos.lerpVectors(head, pos, Math.max(0.05, Math.min(1, k)));
    }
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
