import {fileTrunk, groundAt, nearDoor} from '../../world.js';
import {WHITE, drum, lin, list, quadT, rod} from '../house-mesh.js';
import {bar, block, sign} from '../village-kit.js';
import {BLUE, CONC, IRON, YELLOW} from './palette.js';

/**
 * A belt from a to b on iron trestles. A closed gallery: pale cladding with
 * windows, a roof of sheets; an open one: lattice sides of blue iron, the
 * belt with gravel riding on it. A hopper at a foot on the ground.
 * @param {!Object} p
 * @param {{a: !Array<number>, b: !Array<number>, closed: boolean}} B
 */
export function belt(p, B) {
  const a = [B.a[0], groundAt(B.a[0], B.a[1]) + B.a[2], B.a[1]];
  const b = [B.b[0], groundAt(B.b[0], B.b[1]) + B.b[2], B.b[1]];
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const dx = (b[0] - a[0]) / len;
  const dy = (b[2] - a[2]) / len;
  const nx = -dy;
  const ny = dx;
  const w = B.closed ? 1.25 : 0.75;
  const n = Math.max(1, Math.round(len / 3));
  const P = (t, side, dz) => [
    a[0] + (b[0] - a[0]) * t + nx * w * side,
    a[1] + (b[1] - a[1]) * t + dz,
    a[2] + (b[2] - a[2]) * t + ny * w * side,
  ];
  const grey = lin('#4a4c52');
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    if (B.closed) {
      for (const side of [-1, 1]) {
        const pts = [P(t0, side, -0.3), P(t1, side, -0.3), P(t1, side, 0.75), P(t0, side, 0.75)];
        quadT(p.main, ...(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]]), 'clad', lin('#dcdcd8'), 1, [0, 0, 1, 0.35]);
        const win = [P(t0, side, 0.75), P(t1, side, 0.75), P(t1, side, 1.6), P(t0, side, 1.6)];
        quadT(
          p.main,
          ...(side > 0 ? win : [win[1], win[0], win[3], win[2]]),
          k % 2 ? 'ribbon' : 'clad',
          k % 2 ? WHITE : lin('#dcdcd8'),
          1,
          k % 2 ? [0, 0, 0.5, 1] : [0, 0.35, 1, 0.7],
        );
      }
      quadT(p.main, P(t0, -1.15, 1.6), P(t1, -1.15, 1.6), P(t1, 0, 1.95), P(t0, 0, 1.95), 'roofFc', lin('#b4b6b4'), 1, [0, 0, 0.4, 0.3]);
      quadT(p.main, P(t0, 0, 1.95), P(t1, 0, 1.95), P(t1, 1.15, 1.6), P(t0, 1.15, 1.6), 'roofFc', lin('#a8aaa8'), 1, [0, 0, 0.4, 0.3]);
      quadT(p.main, P(t0, -1, -0.3), P(t1, -1, -0.3), P(t1, 1, -0.3), P(t0, 1, -0.3), 'iron', grey, 0.6);
    } else {
      quadT(p.main, P(t0, -1, 0), P(t1, -1, 0), P(t1, 1, 0), P(t0, 1, 0), 'belt', WHITE, 1);
      quadT(p.main, P(t0, -1, -0.25), P(t1, -1, -0.25), P(t1, 1, -0.25), P(t0, 1, -0.25), 'iron', grey, 0.6);
      // lattice sides: chords and a diagonal each way
      for (const side of [-1.15, 1.15]) {
        bar(p.main, P(t0, side, -0.3), P(t1, side, -0.3), 0.12, 'iron', lin(BLUE));
        bar(p.main, P(t0, side, 0.9), P(t1, side, 0.9), 0.1, 'iron', lin(BLUE));
        bar(p.detail, P(t0, side, -0.3), P(t0, side, 0.9), 0.08, 'iron', lin(BLUE));
        bar(p.detail, P(t0, side, -0.3), P(t1, side, 0.9), 0.07, 'iron', lin(BLUE));
      }
    }
  }
  // trestles every 8 m or so, A-shaped, with a cross tie
  const nt = Math.max(1, Math.floor(len / 8));
  for (let k = 1; k <= nt; k++) {
    const t = k / (nt + 1);
    const mid = P(t, 0, -0.3);
    // none where a foot would stand before a door
    const feet = [-1, 1].map(side => [mid[0] + nx * side * 2.4, mid[2] + ny * side * 2.4]);
    if (mid[1] - groundAt(mid[0], mid[2]) < 2 || feet.some(([fx, fy]) => nearDoor(fx, fy, 0.35))) {
      continue;
    }
    const legs = [];
    for (const side of [-1, 1]) {
      const top = P(t, side * 1.05, -0.3);
      const fx = mid[0] + nx * side * 2.4;
      const fy = mid[2] + ny * side * 2.4;
      const foot = [fx, groundAt(fx, fy) - 0.2, fy];
      bar(p.main, foot, top, 0.32, 'iron', lin(IRON));
      block(p.detail, fx, fy, foot[1], 0.35, 0.25, 0.35, Math.atan2(dy, dx), 'conc', lin(CONC));
      legs.push([foot, top]);
      fileTrunk(fx, fy, 0.35);
    }
    bar(p.main, P(t, -1.5, -0.4), P(t, 1.5, -0.4), 0.3, 'iron', lin(IRON));
    const tie = legs.map(([f, tp]) => f.map((v, i) => v + (tp[i] - v) * 0.45));
    bar(p.detail, tie[0], tie[1], 0.14, 'iron', lin(IRON));
  }
  // a hopper at a foot on the ground: a riveted funnel on a concrete base
  if (a[1] - groundAt(a[0], a[2]) < 3) {
    const g = groundAt(a[0], a[2]);
    rod(p.main, [a[0], g + 1.1, a[2]], [a[0], g + 3.4, a[2]], 1.1, 3.6, 4, 'iron', lin('#6a6e78'), 1, Math.PI / 4);
    bar(p.main, [a[0], g - 0.2, a[2]], [a[0], g + 1.2, a[2]], 1.4, 'conc', lin(CONC));
    rod(p.detail, [a[0], g + 3.4, a[2]], [a[0], g + 3.55, a[2]], 3.7, 3.7, 4, 'hazard', WHITE, 1, Math.PI / 4);
    fileTrunk(a[0], a[2], 1.8);
  }
  if (!B.closed) {
    beltLumps(p, a, b, P);
  }
}

/**
 * Gravel riding up a belt: lumps every so far, moved along by one spacing
 * and back again, so the belt seems to run on.
 * @param {!Object} p
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {function(number, number, number): !Array<number>} P
 */
function beltLumps(p, a, b, P) {
  const m = list();
  const full = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const step = 1.2;
  for (let s = 0.4; s < full - step; s += step) {
    const t = s / full;
    const c = P(t, 0, 0.05);
    drum(m, c, 0.32, 0.05, 0.22, 5, 'heap', lin('#b8a078'), null);
  }
  p.movers.push({kind: 'belt', m, dir: [(b[0] - a[0]) / full, (b[1] - a[1]) / full, (b[2] - a[2]) / full], step, speed: 0.9});
}

/**
 * A gantry crane: two rows of numbered concrete pillars with corbels and a
 * runway beam on each; a double box girder of blue across them on yellow
 * end carriages, the yellow festoon cable hanging from its side; and the
 * trolley with its hoist, ropes and hook block, which crosses while the
 * bridge rides.
 * @param {!Object} p
 * @param {!Object} G
 * @param {number} no
 * @param {function(): number} r
 */
export function gantry(p, G, no, r) {
  let pillarNo = 1;
  for (const [[ax, ay], [bx, by]] of [G.a, G.b]) {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / 8);
    const top = Math.max(groundAt(ax, ay), groundAt(bx, by)) + G.h;
    const ang = Math.atan2(by - ay, bx - ax);
    const across = [G.b[0][0] - G.a[0][0], G.b[0][1] - G.a[0][1]];
    const al = Math.hypot(...across);
    const inward = [across[0] / al, across[1] / al];
    const sideA = G.a[0][0] === ax ? 1 : -1;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      const g = groundAt(x, y);
      block(p.main, x, y, g - 0.3, 0.38, (top - 0.7 - g + 0.3) / 2, 0.38, ang, 'pillar', lin(CONC), 'conc');
      block(p.main, x + inward[0] * sideA * 0.35, y + inward[1] * sideA * 0.35, top - 1.5, 0.4, 0.4, 0.45, ang, 'conc', lin('#ccc6ba'));
      // the pillar's number on a blue plate, facing in
      const nrm = [inward[0] * sideA, inward[1] * sideA];
      const digits = String(pillarNo++);
      for (let i = 0; i < digits.length; i++) {
        const d = Number(digits[i]);
        const off = ((digits.length - 1) / 2 - i) * 0.32;
        const c = [x + nrm[0] * 0.4 - nrm[1] * off, g + 3.2, y + nrm[1] * 0.4 + nrm[0] * off];
        const dd = [-nrm[1] * 0.16, nrm[0] * 0.16];
        quadT(
          p.detail,
          [c[0] + dd[0], c[1] - 0.2, c[2] + dd[1]],
          [c[0] - dd[0], c[1] - 0.2, c[2] - dd[1]],
          [c[0] - dd[0], c[1] + 0.2, c[2] - dd[1]],
          [c[0] + dd[0], c[1] + 0.2, c[2] + dd[1]],
          'digits',
          WHITE,
          1,
          [d / 10, 0, (d + 1) / 10, 1],
        );
      }
      if (k % 3 === 1) {
        // hazard stripes where the trucks pass
        block(p.detail, x, y, g + 0.2, 0.41, 0.5, 0.41, ang, 'hazard', WHITE, 'conc');
      }
      fileTrunk(x, y, 0.5);
    }
    bar(p.main, [ax, top - 0.4, ay], [bx, top - 0.4, by], 0.8, 'conc', lin('#c8c2b6'));
    bar(p.detail, [ax, top + 0.06, ay], [bx, top + 0.06, by], 0.16, 'iron', lin('#4a4440'));
  }
  // the bridge, in a list of its own: it rides up and down the runways
  const t = 0.5;
  const A = [G.a[0][0] + (G.a[1][0] - G.a[0][0]) * t, G.a[0][1] + (G.a[1][1] - G.a[0][1]) * t];
  const B = [G.b[0][0] + (G.b[1][0] - G.b[0][0]) * t, G.b[0][1] + (G.b[1][1] - G.b[0][1]) * t];
  const z = Math.max(groundAt(...G.a[0]), groundAt(...G.a[1])) + G.h + 0.9;
  const dx = G.a[1][0] - G.a[0][0];
  const dy = G.a[1][1] - G.a[0][1];
  const l = Math.hypot(dx, dy);
  const d = [dx / l, dy / l];
  const M = {kind: 'ride', m: list(), d, reach: l * 0.38, speed: 0.6 + r() * 0.3, phase: r() * 10};
  const span = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const c = [(B[0] - A[0]) / span, (B[1] - A[1]) / span];
  const blue = lin(BLUE);
  for (const off of [-0.85, 0.85]) {
    const o = [d[0] * off, d[1] * off];
    girderBox(
      M.m,
      [A[0] + o[0] - c[0] * 0.6, z, A[1] + o[1] - c[1] * 0.6],
      [B[0] + o[0] + c[0] * 0.6, z, B[1] + o[1] + c[1] * 0.6],
      0.55,
      1.2,
      blue,
    );
  }
  for (const P of [A, B]) {
    block(M.m, P[0], P[1], z - 0.75, 0.6, 0.45, 1.6, Math.atan2(c[1], c[0]), 'hazard', WHITE, 'iron');
    for (const s of [-1.2, 1.2]) {
      rod(
        M.m,
        [P[0] + d[0] * s - c[0] * 0.5, z - 0.62, P[1] + d[1] * s - c[1] * 0.5],
        [P[0] + d[0] * s + c[0] * 0.5, z - 0.62, P[1] + d[1] * s + c[1] * 0.5],
        0.5,
        0.5,
        8,
        'iron',
        lin(IRON),
      );
    }
  }
  // the festoon: a wire along the outer girder, cable loops hanging off it
  const side = [d[0] * 1.5, d[1] * 1.5];
  const w0 = [A[0] + side[0], z + 0.95, A[1] + side[1]];
  const w1 = [B[0] + side[0], z + 0.95, B[1] + side[1]];
  bar(M.m, w0, w1, 0.04, 'dark');
  const loops = Math.max(4, Math.round(span / 4));
  for (let k = 0; k < loops; k++) {
    const f = 0.08 + (k / loops) * 0.3;
    const s0 = w0.map((v, i) => v + (w1[i] - v) * f);
    const s1 = w0.map((v, i) => v + (w1[i] - v) * (f + 0.03));
    const sag = 0.9 + (k % 2) * 0.3;
    bar(M.m, s0, [s0[0], s0[1] - sag, s0[2]], 0.09, 'iron', lin('#1a1a1a'));
    bar(M.m, [s0[0], s0[1] - sag, s0[2]], [s1[0], s1[1] - sag, s1[2]], 0.09, 'iron', lin('#1a1a1a'));
    bar(M.m, [s1[0], s1[1] - sag, s1[2]], s1, 0.09, 'iron', lin('#1a1a1a'));
    block(M.m, s0[0], s0[2], s0[1] - 0.12, 0.12, 0.08, 0.12, 0, 'iron', lin(YELLOW));
  }
  // a nameplate on the girder: the crane's number and the KR
  const mid = [(A[0] + B[0]) / 2 + d[0] * 1.45, z + 0.3, (A[1] + B[1]) / 2 + d[1] * 1.45];
  sign(M.m, mid, d, 2.2, 1.0, 'signWorks', 0.06);
  p.movers.push(M);
  // the trolley, riding with the bridge and across it
  const T = {kind: 'trolley', m: list(), bridge: M, a: c, reach: span * 0.32, speed: 0.7 + r() * 0.5, phase: r() * 10};
  const ctr = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const ta = Math.atan2(c[1], c[0]);
  block(T.m, ctr[0], ctr[1], z + 0.6, 1.3, 0.55, 1.4, ta, 'iron', lin('#b8bcc4'), 'iron');
  rod(
    T.m,
    [ctr[0] - c[0] * 0.9, z + 1.15, ctr[1] - c[1] * 0.9],
    [ctr[0] + c[0] * 0.9, z + 1.15, ctr[1] + c[1] * 0.9],
    0.8,
    0.8,
    10,
    'iron',
    lin(YELLOW),
  );
  block(T.m, ctr[0] + d[0] * 1.0, ctr[1] + d[1] * 1.0, z + 1.6, 0.5, 0.35, 0.4, ta, 'brass', WHITE, 'brass');
  const hookZ = z - 4.2 - no * 0.6;
  for (const o of [-0.25, 0.25]) {
    rod(T.m, [ctr[0] + d[0] * o, z + 0.6, ctr[1] + d[1] * o], [ctr[0] + d[0] * o, hookZ + 0.6, ctr[1] + d[1] * o], 0.05, 0.05, 3, 'dark');
  }
  block(T.m, ctr[0], ctr[1], hookZ, 0.45, 0.32, 0.22, ta, 'hazard', WHITE, 'iron');
  rod(T.m, [ctr[0], hookZ, ctr[1]], [ctr[0], hookZ - 0.6, ctr[1]], 0.16, 0.08, 6, 'iron', lin('#5a5c62'));
  p.movers.push(T);
}

/**
 * A box girder from a to b: tall sides of the girder tile, a lit top and a
 * dark underside, tinted.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} hw Half width.
 * @param {number} h
 * @param {!Array<number>} tint
 */
function girderBox(m, a, b, hw, h, tint) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const d = [(b[0] - a[0]) / len, (b[2] - a[2]) / len];
  const n = [-d[1] * hw, d[0] * hw];
  const pieces = Math.max(1, Math.round(len / 6));
  for (let k = 0; k < pieces; k++) {
    const t0 = k / pieces;
    const t1 = (k + 1) / pieces;
    const P = (t, s, z) => [a[0] + (b[0] - a[0]) * t + n[0] * s, a[1] + z, a[2] + (b[2] - a[2]) * t + n[1] * s];
    quadT(m, P(t0, 1, -h / 2), P(t1, 1, -h / 2), P(t1, 1, h / 2), P(t0, 1, h / 2), 'girder', tint, 0.95);
    quadT(m, P(t1, -1, -h / 2), P(t0, -1, -h / 2), P(t0, -1, h / 2), P(t1, -1, h / 2), 'girder', tint, 0.8);
    quadT(m, P(t0, -1, h / 2), P(t1, -1, h / 2), P(t1, 1, h / 2), P(t0, 1, h / 2), 'iron', tint, 1.05, [0, 0, 1, 0.3]);
    quadT(m, P(t0, -1, -h / 2), P(t1, -1, -h / 2), P(t1, 1, -h / 2), P(t0, 1, -h / 2), 'iron', tint, 0.55, [0, 0, 1, 0.3]);
  }
}
