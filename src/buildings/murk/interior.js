import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {bar, flat} from '../village-kit.js';
import {fileTrunk, groundAt} from '../../world.js';
import {M, G, P, PG} from './site.js';
import {cube, all, upright, pave, bush} from './shapes.js';
import {CORNER, BACK_V} from './store-plan.js';
import {bench, group, tailor, roundRack, gondola, rack, table, dais, mannequin, mirrorStand, booth, till} from './fixtures.js';

/**
 * The shop floor: a plank floor with rugs, plaster walls over a wainscot
 * with shelves of goods, a timber ceiling on beams, chandeliers; then the
 * departments.
 * @param {!Object} s
 * @param {!Object} L
 * @param {function(): number} r
 */
export function furnish(s, L, r) {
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
