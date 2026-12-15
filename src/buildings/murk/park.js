// The Murk car park, its paving, trees, lighting and handcart shelter.

import {MAP} from '../../../map.js';
import {lin, quadT, rod, spike} from '../house-mesh.js';
import {TEAL} from '../murk-paint.js';
import {bar, flat, vary} from '../village-kit.js';
import {fileTrunk, groundAt, lampAt} from '../../world.js';
import {M, G, P, PG, grow, own, boxOf} from './site.js';
import {cube, all, upright, pave, kerb, ball, lantern, disc} from './shapes.js';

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
 * @param {?Object} shelterBuilding
 * @param {!Array<!Array<number>>} reserved Paving rectangles of the fuel station and wash.
 */
export function buildPark(s, r, shelterBuilding, reserved) {
  // the asphalt: cut where bays, islands, the terrace and others lie
  const holes = [
    ...BLOCKS.map(([u0, u1, v0, v1]) => [u0, v0, u1, v1]),
    ...reserved,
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
  shelter(s, shelterBuilding);
  grow(s, [
    [-66, 18],
    [53, 98],
  ]);
}

/**
 * The shelter for handcarts on the car park: posts, a plank back and a teal
 * roof over a row of carts, the logo.
 * @param {!Object} s
 * @param {?Object} b
 */
function shelter(s, b) {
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
