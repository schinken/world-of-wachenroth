import {fileTrunk, groundAt} from '../../world.js';
import {WHITE, flame, lin, quadT, rod, spike} from '../house-mesh.js';
import {DOWN, at, bar, block, cover, extent, flat, frame, gable, gableZ, groundRange, local, outline, sign, wall} from '../village-kit.js';
import {along, edge, facing, keepDoor, onGround, own, splitAt} from './site.js';

const HALL_RED = '#7e3a2c';

/**
 * The Ebrachtalhalle: a big hall (LoD2: ridge 11 m, eaves 6 m, about 26 m
 * across) under a red hide roof on log ribs with a skylight along the
 * ridge, vent boxes on the other slope, plastered walls with timber posts
 * and a band of high windows, and the foyer under a lower roof towards
 * Schulstraße with the sign.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed building.
 */
export function buildHall(s, r, b) {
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
