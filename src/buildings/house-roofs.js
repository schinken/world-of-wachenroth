import {clamp} from '../world.js';
import {DOWN, TAU, UP, WHITE, beam, curve, lin, norm2, patches, pole, poly, quadT, rod, skull, spike, uvIn} from './house-mesh.js';
import {pick} from './house-style.js';

// ------------------------------------------------------------------- roofs

/**
 * The frame a roof is built in: u along the ridge, v across it, centred on
 * the outline; plus the kind of roof and its sizes.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {number} top Height of the eaves.
 * @param {function(): number} r
 * @return {!Object}
 */
export function roofFrame(b, q, top, r) {
  let best = 0;
  let angle = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const d = Math.hypot(bx - ax, by - ay);
    if (d > best) {
      best = d;
      angle = Math.atan2(by - ay, bx - ax);
    }
  }
  const a = b.dir !== undefined ? (b.dir * Math.PI) / 180 : angle;
  const R = {ux: Math.cos(a), uy: Math.sin(a), cx: 0, cy: 0, u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity};
  for (const [x, y] of q) {
    R.cx += x / q.length;
    R.cy += y / q.length;
  }
  for (const [x, y] of q) {
    const [u, v] = local(R, x, y);
    R.u0 = Math.min(R.u0, u);
    R.u1 = Math.max(R.u1, u);
    R.v0 = Math.min(R.v0, v);
    R.v1 = Math.max(R.v1, v);
  }
  const area = (R.u1 - R.u0) * (R.v1 - R.v0);
  const half = (R.v1 - R.v0) / 2;
  R.vm = (R.v0 + R.v1) / 2;
  R.um = (R.u0 + R.u1) / 2;
  R.top = top;
  let type = b.r || (b.k === 'h' ? 'g' : 'f');
  if (b.k === 't' || b.k === 's') {
    type = 'cone';
  } else if (type === 'f' && q.length <= 6 && area < 260 && b.k !== 'o') {
    type = area < 120 && half < 5 ? 'mono' : 'g';
  } else if (type === 'f' && b.k === 'o' && area < 260) {
    type = 'mono';
  }
  R.type = type;
  R.o = b.k === 't' || b.k === 's' ? 0.5 : b.k === 'h' || b.k === 'c' ? 1 : 0.7;
  R.e = top - 0.25;
  R.run = half + R.o;
  switch (type) {
    case 'g':
    case 'p':
      R.rise = clamp(Math.max(b.t || 0, half * 1.1), 1.6, 10);
      break;
    case 'mono':
      R.rise = clamp((R.v1 - R.v0) * 0.32, 0.8, 3);
      break;
    case 'cone':
      R.rad = Math.max(R.u1 - R.u0, R.v1 - R.v0) / 2;
      R.ru = R.rv = R.rad * Math.SQRT2;
      R.rise = b.k === 't' ? 10 : R.rad * 2.2;
      break;
    default:
      R.rise = 0;
  }
  // a hip runs as steep along the ridge as across it
  R.r0 = R.u0 - R.o + (type === 'p' ? R.run : 0);
  R.r1 = R.u1 + R.o - (type === 'p' ? R.run : 0);
  if (R.r0 > R.r1) {
    R.r0 = R.r1 = R.um;
  }
  R.runU = R.r0 - (R.u0 - R.o);
  R.wobble = (r() - 0.5) * 0.3;
  return R;
}

/**
 * A map point in a roof's frame.
 * @param {!Object} R
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>} u, v
 */
export function local(R, x, y) {
  const dx = x - R.cx;
  const dy = y - R.cy;
  return [dx * R.ux + dy * R.uy, dy * R.ux - dx * R.uy];
}

/**
 * A roof-frame point in the scene.
 * @param {!Object} R
 * @param {number} u
 * @param {number} v
 * @param {number} z Height.
 * @return {!Array<number>}
 */
export function at(R, u, v, z) {
  return [R.cx + u * R.ux - v * R.uy, z, R.cy + u * R.uy + v * R.ux];
}

/**
 * The height of the underside of the roof above a map point.
 * @param {!Object} R
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
export function roofZ(R, x, y) {
  const [u, v] = local(R, x, y);
  switch (R.type) {
    case 'g':
      return R.e + R.rise * (1 - Math.abs(v - R.vm) / R.run);
    case 'p': {
      const along = R.runU > 0.1 ? Math.min(u - (R.u0 - R.o), R.u1 + R.o - u) / R.runU : 1;
      return R.e + R.rise * Math.min(1 - Math.abs(v - R.vm) / R.run, along);
    }
    case 'mono':
      return R.e + (R.rise * (v - (R.v0 - R.o))) / (R.v1 - R.v0 + 2 * R.o);
    case 'cone':
      return Math.max(R.top, R.e + R.rise * (1 - Math.hypot((u - R.um) / (R.ru + R.o), (v - R.vm) / (R.rv + R.o))));
    default:
      return R.top + 0.7;
  }
}

/**
 * Adds one slope of roof as a sagging grid of patches between ribs: hides
 * stitched together, or thatch, or shingles.
 * @param {!Object} m THINGS list.
 * @param {!Array<number>} a0 Eave, first end.
 * @param {!Array<number>} a1 Eave, other end.
 * @param {!Array<number>} b1 Ridge, other end.
 * @param {!Array<number>} b0 Ridge, first end.
 * @param {!Object} H House style.
 * @param {function(): number} r
 * @param {boolean} ribs Whether ribs show on top.
 * @return {!Array<!Array<!Array<number>>>} The grid.
 */
export function slope(m, a0, a1, b1, b0, H, r, ribs) {
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const len = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
  const up = Math.hypot(...[0, 1, 2].map(i => (a0[i] + a1[i]) / 2 - (b0[i] + b1[i]) / 2));
  const nu = Math.max(1, Math.round(len / 2.6));
  const nv = Math.max(2, Math.round(up / 2.4));
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const s = i / nu;
    const row = [];
    for (let k = 0; k <= nv; k++) {
      const t = k / nv;
      const inner = i > 0 && i < nu && k > 0 && k < nv;
      const p = lerp(lerp(a0, a1, s + (inner ? ((r() - 0.5) * 0.2) / nu : 0)), lerp(b0, b1, s), t + (inner ? ((r() - 0.5) * 0.2) / nv : 0));
      if (k === 0) {
        p[1] -= H.roof === 'hide' ? r() * 0.3 : 0.1 + r() * 0.1;
      } else if (k < nv) {
        // bulge over the ribs, sag between them
        p[1] += Math.sin(Math.PI * t) * 0.22;
      }
      row.push(p);
    }
    grid.push(row);
  }
  const hide = H.roof === 'hide';
  // the roof's thick lower edge
  const rimTile = H.roof === 'hide' || H.roof === 'scales' ? 'hide0' : H.roof;
  const rimTint = lin(H.roof === 'thatch' || H.roof === 'shingles' ? H.roofTint : H.hide, 0.8);
  for (let i = 0; i < nu; i++) {
    const a = grid[i][0];
    const c = grid[i + 1][0];
    const drop = H.roof === 'thatch' ? 0.45 : 0.3;
    quadT(
      H.cast || m,
      [a[0], a[1] - drop, a[2]],
      [c[0], c[1] - drop, c[2]],
      c,
      a,
      rimTile,
      rimTint,
      [0.5, 0.5, 0.75, 0.75],
      [0, 0, 1, 0.15],
    );
  }
  const cells = [];
  for (let i = 0; i < nu; i++) {
    cells.push([]);
    for (let k = 0; k < nv; k++) {
      const tile = hide ? `hide${(r() * 8) | 0}` : H.roof;
      const base = hide && r() < 0.18 ? pick(H.hides, r) : H.hide;
      const tint = lin(hide ? base : H.roof === 'scales' ? H.hide : H.roofTint, 0.9 + r() * 0.16);
      cells[i].push([tile, tint]);
      // painted shadow low on the slope, light high up
      const lo = 0.7 + (0.25 * k) / nv;
      const hi = 0.7 + (0.25 * (k + 1)) / nv;
      quadT(H.cast || m, grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1], tile, tint, [lo, lo, hi, hi]);
    }
  }
  if (H.far) {
    farSlope(H.far, grid, cells, rimTile, rimTint, 2);
    farSlope(H.vfar, grid, cells, rimTile, rimTint, 4);
  }
  if (ribs) {
    // a cone's slopes meet at their sides, so each draws the rib at its start
    const last = b0 === b1 ? 0 : nu;
    for (let i = 0; i <= last; i += nu > 3 ? 2 : 1) {
      const col = grid[i];
      // a rib over the hide, poking out past the eave
      const past = lerp(col[nv], col[0], 1.07);
      past[1] -= 0.1;
      const mid = col[nv >> 1];
      const head = col[nv];
      rod(m, past, [mid[0], mid[1] + 0.14, mid[2]], 0.2, 0.2, 3, H.ribTile, WHITE, 1, Math.PI / 6, DOWN);
      rod(m, [mid[0], mid[1] + 0.14, mid[2]], [head[0], head[1] + 0.1, head[2]], 0.2, 0.2, 3, H.ribTile, WHITE, 1, Math.PI / 6, DOWN);
    }
  }
  return grid;
}

/**
 * Every step-th line of a grid, and the last.
 * @param {number} n
 * @param {number} step
 * @return {!Array<number>}
 */
function everyOther(n, step) {
  const out = [];
  for (let i = 0; i < n; i += step) {
    out.push(i);
  }
  out.push(n);
  return out;
}

/**
 * Adds the far version of a slope: patches step by step merged, the rim as
 * one strip.
 * @param {!Object} m FAR or VFAR list.
 * @param {!Array<!Array<!Array<number>>>} grid
 * @param {!Array<!Array<!Array>>} cells Tile and tint of each patch.
 * @param {string} rimTile
 * @param {!Array<number>} rimTint
 * @param {number} step
 */
function farSlope(m, grid, cells, rimTile, rimTint, step) {
  const nu = cells.length;
  const nv = cells[0].length;
  const a = grid[0][0];
  const c = grid[nu][0];
  quadT(m, [a[0], a[1] - 0.3, a[2]], [c[0], c[1] - 0.3, c[2]], c, a, rimTile, rimTint, [0.5, 0.5, 0.75, 0.75], [0, 0, 1, 0.15]);
  const us = everyOther(nu, step);
  const vs = everyOther(nv, step);
  for (let i = 0; i + 1 < us.length; i++) {
    for (let k = 0; k + 1 < vs.length; k++) {
      const [i0, i1, k0, k1] = [us[i], us[i + 1], vs[k], vs[k + 1]];
      const [tile, tint] = cells[i0][k0];
      const lo = 0.7 + (0.25 * k0) / nv;
      const hi = 0.7 + (0.25 * k1) / nv;
      quadT(m, grid[i0][k0], grid[i1][k0], grid[i1][k1], grid[i0][k1], tile, tint, [lo, lo, hi, hi]);
    }
  }
}

/**
 * Adds a hide or iron cone over a round tower or silo, with a crown of
 * spikes.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
function cone(m, b, q, R, H, r) {
  const tip = at(R, R.um, R.vm, R.e + R.rise);
  const n = q.length;
  const ring = q.map(([x, y]) => {
    const [u, v] = local(R, x, y);
    const d = Math.hypot(u - R.um, v - R.vm) || 1;
    const f = (d + R.o) / d;
    return at(R, R.um + (u - R.um) * f, R.vm + (v - R.vm) * f, R.e);
  });
  for (let i = 0; i < n; i++) {
    slope(m, ring[i], ring[(i + 1) % n], tip, tip, H, r, H.roof === 'hide');
  }
  if (H.hut) {
    // the ribs cross over the top and stick out like horns
    for (let i = 0; i < n; i += 2) {
      const foot = [ring[i][0], ring[i][1] + 0.1, ring[i][2]];
      const past = [tip[0] + (tip[0] - foot[0]) * 0.28, tip[1] + (tip[1] - foot[1]) * 0.28 + 0.2, tip[2] + (tip[2] - foot[2]) * 0.28];
      pole(m, [foot[0] + (foot[0] - tip[0]) * 0.1, foot[1] - 0.15, foot[2] + (foot[2] - tip[2]) * 0.1], past, 0.2, H.ribTile);
    }
    // a rope binding where they cross
    rod(m, [tip[0], tip[1] - 0.6, tip[2]], [tip[0], tip[1] + 0.1, tip[2]], 0.5, 0.35, 6, 'logRope');
    for (let i = 0; i < n; i++) {
      beam(m, ring[i], ring[(i + 1) % n], 0.2, 'log', 1, DOWN);
    }
    return;
  }
  // spike crown round the tip and a tall point
  const crownH = tip[1] - R.rise * 0.35;
  const cr = (R.rad + R.o) * 0.35;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const dir = [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8];
    spike(m, [tip[0] + Math.cos(a) * cr, crownH, tip[2] + Math.sin(a) * cr], dir, R.rad * 0.6 + 0.6, 0.22);
  }
  spike(m, [tip[0], tip[1] - 0.6, tip[2]], [0, 1, 0], 3 + R.rad * 0.4, 0.4);
  for (const far of [H.far, H.vfar]) {
    rod(far, [tip[0], tip[1] - 0.6, tip[2]], [tip[0], tip[1] + 2.4 + R.rad * 0.4, tip[2]], 0.4, 0, 4, 'iron', WHITE, 1.1);
  }
  // iron bands round the foot of the cone
  for (let i = 0; i < n; i++) {
    beam(m, ring[i], ring[(i + 1) % n], 0.22, 'woodDark', 1, DOWN);
  }
}

/**
 * Adds the roof of a building with its crest, ribs, horns and barge boards.
 * @param {!Object} m THINGS list.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
export function roof(m, b, q, R, H, r) {
  const {o, e} = R;
  if (!H.d) {
    H.d = m;
  }
  switch (R.type) {
    case 'cone':
      cone(m, b, q, R, H, r);
      return;
    case 'f':
      flatRoof(m, b, q, R, H, r);
      return;
    case 'mono': {
      const lo = [at(R, R.u0 - o, R.v0 - o, e), at(R, R.u1 + o, R.v0 - o, e)];
      const hi = [at(R, R.u1 + o, R.v1 + o, e + R.rise), at(R, R.u0 - o, R.v1 + o, e + R.rise)];
      slope(m, lo[0], lo[1], hi[0], hi[1], H, r, H.roof === 'hide');
      pole(m, [hi[1][0], hi[1][1] + 0.1, hi[1][2]], [hi[0][0], hi[0][1] + 0.1, hi[0][2]], 0.3, H.ribTile);
      // barge boards up the sloping sides
      beam(m, lo[0], hi[1], 0.22, 'woodDark');
      beam(m, lo[1], hi[0], 0.22, 'woodDark');
      return;
    }
  }
  const hip = R.type === 'p';
  const zr = e + R.rise;
  const E = [at(R, R.u0 - o, R.v0 - o, e), at(R, R.u1 + o, R.v0 - o, e), at(R, R.u1 + o, R.v1 + o, e), at(R, R.u0 - o, R.v1 + o, e)];
  const R0 = at(R, R.r0, R.vm, zr + R.wobble);
  const R1 = at(R, R.r1, R.vm, zr - R.wobble);
  slope(m, E[0], E[1], R1, R0, H, r, H.roof === 'hide');
  slope(m, E[2], E[3], R0, R1, H, r, H.roof === 'hide');
  if (hip) {
    slope(m, E[3], E[0], R0, R0, H, r, false);
    slope(m, E[1], E[2], R1, R1, H, r, false);
  } else {
    // barge boards along the gables
    for (const [a, c] of [
      [E[0], R0],
      [E[3], R0],
      [E[1], R1],
      [E[2], R1],
    ]) {
      beam(m, [a[0], a[1] + 0.2, a[2]], [c[0], c[1] + 0.25, c[2]], 0.26, 'woodDark');
    }
  }
  // rafter ends under the eaves, from the wall top out to the edge
  if (b.k !== 'o') {
    const k = o / R.run;
    for (const [v, out] of [
      [R.v0, -1],
      [R.v1, 1],
    ]) {
      for (let u = R.u0 + 0.3; u < R.u1; u += 0.9) {
        // under the roof, which sags by up to 0.3 at the edge
        const z = e - 0.5;
        rod(
          H.dn,
          at(R, u, v + out * 0.05, z + R.rise * k * 0.85),
          at(R, u, v + out * (o - 0.1), z),
          0.18,
          0.18,
          3,
          H.ribTile === 'logDark' ? 'woodDark' : 'wood',
          WHITE,
          0.9,
          -Math.PI / 6,
          UP,
        );
      }
    }
  }
  // tusks out of the eave corners
  if (H.tusks) {
    for (const c of E) {
      const [u, v] = local(R, c[0], c[2]);
      const out = norm2(u - R.um, v - R.vm);
      curve(
        m,
        [c[0], c[1] - 0.2, c[2]],
        at(R, u + out[0] * 1.1, v + out[1] * 1.1, c[1] - 0.1),
        at(R, u + out[0] * 0.9, v + out[1] * 0.9, c[1] + 1.3),
        0.26,
        'bone',
        5,
      );
    }
  }
  // an ox skull high on each gable
  if (!hip && H.fancy > 0.55 && b.k !== 'o') {
    for (const [u, side] of [
      [R.u0, -1],
      [R.u1, 1],
    ]) {
      const zs = e + R.rise * 0.62;
      const D = {dir: [-R.uy * side, R.ux * side], nrm: [R.ux * side, R.uy * side]};
      skull(H.d, at(R, u + side * 0.05, R.vm, zs), D, 0.7);
    }
  }
  // the ridge: a thick log
  const lift = 0.3;
  const ridge = [
    [R0[0], R0[1] + lift, R0[2]],
    [R1[0], R1[1] + lift, R1[2]],
    H.roof === 'thatch' ? 0.5 : 0.36,
    H.roof === 'thatch' ? 'thatch' : H.ribTile,
  ];
  pole(m, ...ridge, 1, DOWN);
  for (const far of [H.far, H.vfar]) {
    rod(far, ridge[0], ridge[1], ridge[2], ridge[2], 3, ridge[3], WHITE, 1, Math.PI / 6, DOWN);
  }
  crest(m, R, R0, R1, H, r);
  // crossed horns of poles past both ends of the ridge
  if (H.horns) {
    for (const [ru, side, Rz] of [
      [R.r0, -1, R0[1]],
      [R.r1, 1, R1[1]],
    ]) {
      for (const s of [-1, 1]) {
        const a = at(R, ru - side * 0.2, R.vm + s * 1.2, Rz - 1.2);
        const c = at(R, ru + side * 0.4, R.vm - s * 0.4, Rz + 1.2);
        const tip = at(R, ru + side * 0.9, R.vm - s * 1.1, Rz + 2.3);
        curve(m, a, c, tip, 0.22, H.ribTile, 3);
      }
      if (H.tusks) {
        for (const s of [-1, 1]) {
          const a = at(R, ru + side * 0.3, R.vm + s * 0.5, Rz - 0.6);
          curve(m, a, at(R, ru + side * 1.6, R.vm + s * 0.9, Rz - 0.2), at(R, ru + side * 1.4, R.vm + s * 0.4, Rz + 1.4), 0.3, 'bone', 6);
        }
      }
    }
  }
}

/**
 * Adds a crest along the ridge: iron spikes, sharpened stakes or tusks.
 * @param {!Object} m
 * @param {!Object} R
 * @param {!Array<number>} R0
 * @param {!Array<number>} R1
 * @param {!Object} H
 * @param {function(): number} r
 */
function crest(m, R, R0, R1, H, r) {
  const len = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]);
  const count = Math.floor(len / (H.crest === 'stakes' ? 1 : 1.8));
  const across = [-R.uy, 0, R.ux];
  for (let k = 1; k <= count; k++) {
    const t = k / (count + 1);
    const p = [R0[0] + (R1[0] - R0[0]) * t, R0[1] + (R1[1] - R0[1]) * t + 0.45, R0[2] + (R1[2] - R0[2]) * t];
    switch (H.crest) {
      case 'spikes': {
        const h = 0.9 + r() * 0.5;
        spike(m, p, [0, 1, 0], h, 0.2);
        rod(H.far, p, [p[0], p[1] + h, p[2]], 0.2, 0, 3, 'iron', WHITE, 1.1);
        break;
      }
      case 'stakes': {
        const s = k % 2 ? 1 : -1;
        const tip = [p[0] + across[0] * s * 0.25, p[1] + 1 + r() * 0.3, p[2] + across[2] * s * 0.25];
        rod(m, [p[0] - across[0] * s * 0.15, p[1] - 0.5, p[2] - across[2] * s * 0.15], tip, 0.16, 0.14, 4, 'wood');
        rod(
          H.far,
          [p[0] - across[0] * s * 0.15, p[1] - 0.5, p[2] - across[2] * s * 0.15],
          [tip[0], tip[1] + 0.4, tip[2]],
          0.18,
          0,
          3,
          'wood',
        );
        spike(m, tip, [across[0] * s * 0.24, 0.97, across[2] * s * 0.24], 0.4, 0.15, 'woodLight');
        break;
      }
      case 'tusks':
        if (k % 2) {
          for (const s of [-1, 1]) {
            curve(
              m,
              p,
              [p[0] + across[0] * s * 0.9, p[1] + 0.3, p[2] + across[2] * s * 0.9],
              [p[0] + across[0] * s * 0.5, p[1] + 1.2, p[2] + across[2] * s * 0.5],
              0.16,
              'bone',
              4,
            );
          }
        }
        break;
    }
  }
}

/**
 * Adds a flat roof of stitched hides, cut into patches on a grid.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {function(): number} r
 */
function flatRoof(m, b, q, R, H, r) {
  const z = R.top;
  patches(q, 2.6, (cell, x0, y0) => {
    const tile = `hide${(r() * 8) | 0}`;
    const tint = lin(H.hides[(r() * H.hides.length) | 0], 0.85 + r() * 0.15);
    for (const [a, c, d] of cell) {
      poly(
        H.cast,
        [
          [a[0], z, a[1]],
          [c[0], z, c[1]],
          [d[0], z, d[1]],
        ],
        [a, c, d].map(([x, y]) => uvIn(tile, (x - x0) / 2.6, (y - y0) / 2.6)),
        tint,
        0.85,
      );
    }
  });
  // far away in cells twice and four times as big
  for (const [far, size] of [
    [H.far, 5.2],
    [H.vfar, 10.4],
  ]) {
    patches(q, size, (cell, x0, y0) => {
      const tile = `hide${((x0 * 7 + y0 * 13) / size) & 7}`;
      const tint = lin(H.hides[((x0 + y0) / size) & 3] || H.hide, 0.92);
      for (const [a, c, d] of cell) {
        poly(
          far,
          [
            [a[0], z, a[1]],
            [c[0], z, c[1]],
            [d[0], z, d[1]],
          ],
          [a, c, d].map(([x, y]) => uvIn(tile, (x - x0) / size, (y - y0) / size)),
          tint,
          0.85,
        );
      }
    });
  }
  // log ends sticking out under the parapet, spikes along its top
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / len;
    const ny = -(bx - ax) / len;
    for (let s = 0.8; s < len - 0.4; s += 1.6) {
      const x = ax + ((bx - ax) * s) / len;
      const y = ay + ((by - ay) * s) / len;
      pole(H.d, [x - nx * 0.3, z - 0.25, y - ny * 0.3], [x + nx * 0.55, z - 0.3, y + ny * 0.55], 0.22, 'log');
      if (H.fancy < 0.7) {
        // a sharpened stake leaning out
        const top = [x + nx * 0.15, z + 0.9 + ((s * 7) % 1) * 0.3, y + ny * 0.15];
        pole(H.d, [x - nx * 0.05, z - 0.4, y - ny * 0.05], top, 0.18, 'wood');
        spike(H.d, top, [nx * 0.15, 0.99, ny * 0.15], 0.4, 0.17, 'woodLight');
      }
    }
  }
}
