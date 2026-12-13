import {clamp, groundAt} from '../world.js';
import {TAU, WHITE, barrel, beam, box, curve, flame, lin, norm2, pole, poly, quadT, rod, skull, spike, uvIn} from './house-mesh.js';
import {at, local, roofZ} from './house-roofs.js';
import {BANNERS, HIDES, SHIELDS, pick} from './house-style.js';

/** Chimneys that smoke: scene positions. */
export const CHIMNEYS = [];

// ----------------------------------------------------------------- trimmings

/**
 * A point on the front wall: s along it, out from it, z high.
 * @param {!Object} D Door info.
 * @param {number} s
 * @param {number} out
 * @param {number} z
 * @return {!Array<number>}
 */
const onWall = (D, s, out, z) => [D.A[0] + D.dir[0] * s + D.nrm[0] * out, z, D.A[1] + D.dir[1] * s + D.nrm[1] * out];

/**
 * Adds what makes a doorway: a step, maybe an awning of hide on two poles,
 * torches, a skull or a pair of tusks arching over it.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
export function doorway(L, b, H, F, r) {
  const D = b.door;
  if (!D) {
    return;
  }
  const m = L.low.t;
  const sm = (D.s0 + D.s1) / 2;
  const g = groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * sm + D.nrm[k] * 1.2));
  const w = D.s1 - D.s0;
  const big = 'ydgi'.includes(b.k);
  const across = [D.dir[0] * w * 0.42, 0, D.dir[1] * w * 0.42];
  if (!big && b.enter) {
    // walk-in houses have their floor on the ground: a flat stone sill
    const g0 = groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * sm));
    box(m, onWall(D, sm, 0.05, g0 - 0.04), across, [0, 0.1, 0], [D.nrm[0] * 0.35, 0, D.nrm[1] * 0.35], 'rock', H.stone);
  } else if (!big) {
    // stone steps of 20 cm down along the wall, off the street: from a
    // landing at the door, or from the end of the porch if there is one
    const top = Math.max(F.base, g + 0.1);
    const porch = H.fancy < 0.45;
    const deep = [D.nrm[0] * 0.45, 0, D.nrm[1] * 0.45];
    const groundOn = s => groundAt(...[0, 2].map(k => onWall(D, s, 0.55, 0)[k]));
    const edge = porch ? w / 2 + 0.6 : w * 0.42;
    if (!porch) {
      box(m, onWall(D, sm, 0.55, (top + g - 0.4) / 2), across, [0, (top - g + 0.4) / 2, 0], deep, 'rock', H.stone);
    }
    // towards where the ground comes up to meet them
    const side = groundOn(sm + edge + 1) > groundOn(sm - edge - 1) ? 1 : -1;
    for (let k = 0; ; k++) {
      const s = sm + side * (edge + 0.16 + 0.32 * k);
      const z = top - 0.2 * (k + 1);
      const gs = groundOn(s);
      if (z < gs + 0.05 || s < 0.3 || s > D.len - 0.3) {
        break;
      }
      box(
        m,
        onWall(D, s, 0.55, (z + gs - 0.4) / 2),
        [D.dir[0] * 0.16, 0, D.dir[1] * 0.16],
        [0, (z - gs + 0.4) / 2, 0],
        deep,
        'rock',
        H.stone,
      );
    }
  }
  const zTop = F.base + Math.min(F.sh, 3.2);
  if (!big && (H.fancy < 0.45 || b.enter)) {
    // hide awning on two poles
    const out = 1.9;
    const hw = w / 2 + 0.5;
    for (const s of [-1, 1]) {
      const foot = onWall(D, sm + s * hw, out, groundAt(...[0, 1].map(k => D.A[k] + D.dir[k] * (sm + s * hw) + D.nrm[k] * out)) - 0.2);
      const head = onWall(D, sm + s * hw, out, zTop - 0.3);
      pole(m, foot, [head[0], head[1] + 0.5, head[2]], 0.16, H.ribTile);
      spike(L.low.d, [head[0], head[1] + 0.5, head[2]], [0, 1, 0], 0.4, 0.14, 'iron');
    }
    const tile = `hide${(r() * 8) | 0}`;
    const tint = lin(pick(H.hides, r));
    quadT(
      m,
      onWall(D, sm + hw, out, zTop - 0.2),
      onWall(D, sm - hw, out, zTop - 0.2),
      onWall(D, sm - hw, 0.1, zTop + 0.4),
      onWall(D, sm + hw, 0.1, zTop + 0.4),
      tile,
      tint,
      0.95,
    );
    beam(m, onWall(D, sm - hw - 0.2, out, zTop - 0.25), onWall(D, sm + hw + 0.2, out, zTop - 0.25), 0.16, 'wood');
    // a plank porch under it, on log ends
    if (!b.enter) {
      const zp = Math.max(F.base, g + 0.1) - 0.05;
      box(
        m,
        onWall(D, sm, 1.15, zp),
        [D.dir[0] * (hw + 0.1), 0, D.dir[1] * (hw + 0.1)],
        [0, 0.08, 0],
        [D.nrm[0] * 0.95, 0, D.nrm[1] * 0.95],
        'woodLight',
        WHITE,
        'floor',
      );
      // posts down to the ground, wherever it falls away
      for (const s of [-1, 1]) {
        for (const o of [0.35, 2]) {
          const f = onWall(D, sm + s * (hw - 0.05), o, 0);
          pole(L.low.d, [f[0], groundAt(f[0], f[2]) - 0.3, f[2]], [f[0], zp, f[2]], 0.18, 'log');
        }
      }
      beam(m, onWall(D, sm - hw, 2.05, zp - 0.12), onWall(D, sm + hw, 2.05, zp - 0.12), 0.16, 'wood');
    }
  }
  // torches on brackets either side
  for (const s of H.fancy < 0.7 || b.enter ? [-1, 1] : []) {
    const p = onWall(D, sm + s * (w / 2 + 0.35), 0.15, F.base + 2.1);
    const tip = onWall(D, sm + s * (w / 2 + 0.35), 0.5, F.base + 2.25);
    beam(L.low.d, p, tip, 0.06, 'iron');
    rod(L.low.d, [tip[0], tip[1] - 0.3, tip[2]], [tip[0], tip[1] + 0.2, tip[2]], 0.08, 0.16, 5, 'woodDark');
    flame(L.low.g, [tip[0], tip[1] + 0.2, tip[2]], 0.18);
  }
  // a boar skull over the door, or tusks arching over it
  if (H.tusks || b.enter) {
    for (const s of [-1, 1]) {
      const root = onWall(D, sm + s * (w / 2 + 0.6), 1.1, g - 0.2);
      curve(m, root, onWall(D, sm + s * (w / 2 + 1.4), 1.4, g + 2.4), onWall(D, sm + s * 0.35, 1.0, zTop + 0.6), 0.32, 'bone', 7);
    }
  }
  if (H.fancy > 0.3 && zTop + 0.8 < F.base + F.sh * F.n) {
    skull(L.low.d, onWall(D, sm, 0.2, zTop + 0.25), D, 0.55);
  }
}

/**
 * Hangs banners and shields on the walls, and sets a chimney on the roof.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
export function trimmings(L, b, q, R, H, F, r) {
  const D = b.door;
  if (D && b.k !== 'o') {
    const sm = (D.s0 + D.s1) / 2;
    const w = D.s1 - D.s0;
    // a red banner on a T pole by the door
    if (H.fancy > 0.5 || b.enter) {
      for (const s of b.enter ? [-1, 1] : [r() < 0.5 ? -1 : 1]) {
        const ss = sm + s * ('ydgi'.includes(b.k) ? w * 1.5 + 1 : w / 2 + 1.3);
        if (ss < 0.5 || ss > D.len - 0.5) {
          continue;
        }
        const zt = F.base + Math.min(F.sh * F.n, 4.5) - 0.2;
        hangBanner(L.low.t, D, ss, zt, r);
      }
    }
    // a round shield or two on the front wall
    if (H.fancy < 0.6 && F.n > 1 && 'hc'.includes(b.k)) {
      const ss = clamp(sm + (r() < 0.5 ? -1 : 1) * (w / 2 + 2.2), 0.8, D.len - 0.8);
      shieldOn(L.up.t, onWall(D, ss, H.jetty + 0.23, F.base + F.sh + 1.3), D, 0.55, r);
    }
  }
  // a chimney of stone through the roof
  if ('hc'.includes(b.k) && (R.type === 'g' || R.type === 'p') && H.fancy > 0.15) {
    const u = R.u0 + 1 + r() * Math.max(0.1, R.u1 - R.u0 - 2);
    const v = R.vm + (r() - 0.5) * 1.6;
    const foot = at(R, u, v, 0);
    const zr = roofZ(R, foot[0], foot[2]);
    const h = Math.max(R.e + R.rise + 0.9, zr + 1.6);
    const size = 0.5;
    const ex = [R.ux * size, 0, R.uy * size];
    const ez = [-R.uy * size, 0, R.ux * size];
    box(L.up.w, [foot[0], (zr - 1 + h) / 2, foot[2]], ex, [0, (h - zr + 1) / 2, 0], ez, 'rock', H.stone);
    box(
      L.up.t,
      [foot[0], h + 0.08, foot[2]],
      ex.map(v => v * 1.25),
      [0, 0.1, 0],
      ez.map(v => v * 1.25),
      'rock',
      H.stone,
    );
    // the smoke hole 3.5 cm over the cap
    quadT(
      L.up.t,
      [foot[0] - ex[0] * 0.7 - ez[0] * 0.7, h + 0.215, foot[2] - ex[2] * 0.7 - ez[2] * 0.7],
      [foot[0] + ex[0] * 0.7 - ez[0] * 0.7, h + 0.215, foot[2] + ex[2] * 0.7 - ez[2] * 0.7],
      [foot[0] + ex[0] * 0.7 + ez[0] * 0.7, h + 0.215, foot[2] + ex[2] * 0.7 + ez[2] * 0.7],
      [foot[0] - ex[0] * 0.7 + ez[0] * 0.7, h + 0.215, foot[2] - ex[2] * 0.7 + ez[2] * 0.7],
      'dark',
    );
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      spike(
        L.up.d,
        [foot[0] + (ex[0] * sx + ez[0] * sz) * 1.1, h + 0.15, foot[2] + (ex[2] * sx + ez[2] * sz) * 1.1],
        [((sx * ex[0]) / size) * 0.3 + ((sz * ez[0]) / size) * 0.3, 0.9, ((sx * ex[2]) / size) * 0.3 + ((sz * ez[2]) / size) * 0.3],
        0.5,
        0.1,
      );
    }
    CHIMNEYS.push([foot[0], h + 0.3, foot[2]]);
  }
}

/**
 * A wall of an outline as a frame: start, direction, outward normal, length.
 * @param {!Array<!Array<number>>} q
 * @param {number} i
 * @return {!Object}
 */
function edgeFrame(q, i) {
  const A = q[i];
  const B = q[(i + 1) % q.length];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
  return {A, dir, nrm: [dir[1], -dir[0]], len, edge: i};
}

/**
 * What sets the great houses apart: long war banners from the eaves, a
 * crown of tusks on the ridge, a sign over the shop door; on the church
 * tower a crown of tusks and banners on every side.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {function(): number} r
 */
export function landmark(L, b, q, R, H, F, r) {
  const up = L.up.t;
  const D = b.door;
  if (b.k === 't' || b.k === 's') {
    const zc = R.e - 0.2;
    for (let i = 0; i < q.length; i++) {
      const E = edgeFrame(q, i);
      if (b.k === 's' ? i % 3 === 0 : E.len > 3) {
        hangBanner(up, E, E.len / 2, zc - 0.6, r, Math.min(6, F.sh * 2), 0.9);
      }
      // a great tusk out of every corner
      const c = q[i];
      const [u, v] = local(R, c[0], c[1]);
      const out = norm2(u - R.um, v - R.vm);
      const root = at(R, u, v, zc);
      const mid = at(R, u + out[0] * 2.2, v + out[1] * 2.2, zc + 0.6);
      const tip = at(R, u + out[0] * 1.6, v + out[1] * 1.6, zc + 4);
      curve(up, root, mid, tip, 0.55, 'bone', 7);
    }
    return;
  }
  if (!D) {
    return;
  }
  const sm = (D.s0 + D.s1) / 2;
  const eave = F.base + F.sh * F.n;
  // long banners from under the eaves, either side of the door
  if (b.enter !== 'butcher' && b.enter !== 'bakery') {
    for (const f of [0.18, 0.82]) {
      const ss = D.len * f;
      if (Math.abs(ss - sm) > 2.2) {
        hangBanner(up, D, ss, eave - 0.3, r, Math.min(F.sh * F.n - 1.2, 5.5), 0.75);
      }
    }
  }
  // a hanging sign over the shop door
  const sign = {inn: 'signMug', adler: 'signMug', butcher: 'signMeat', bakery: 'signBread'}[b.enter];
  if (sign) {
    const ss = clamp(D.s1 + 0.9, 0.6, D.len - 0.6);
    const z = F.base + Math.min(F.sh, 3.2) + 0.3;
    beam(L.low.t, onWall(D, ss, 0, z), onWall(D, ss, 1.5, z), 0.12, 'woodDark');
    spike(L.low.t, onWall(D, ss, 1.5, z), [D.nrm[0], 0, D.nrm[1]], 0.3, 0.12);
    for (const o of [0.45, 1.25]) {
      beam(L.low.t, onWall(D, ss, o, z), onWall(D, ss, o, z - 0.35), 0.03, 'iron');
    }
    quadT(
      L.low.t,
      onWall(D, ss, 0.3, z - 1.15),
      onWall(D, ss, 1.4, z - 1.15),
      onWall(D, ss, 1.4, z - 0.35),
      onWall(D, ss, 0.3, z - 0.35),
      sign,
    );
  }
  // the chief's house and the town hall wear a crown of tusks
  if ((b.enter === 'townhall' || b.enter === 'hq') && (R.type === 'g' || R.type === 'p')) {
    const zr = R.e + R.rise;
    for (let u = R.r0; u <= R.r1 + 0.01; u += Math.max(1.5, (R.r1 - R.r0) / 4)) {
      for (const sgn of [-1, 1]) {
        const root = at(R, u, R.vm + sgn * 0.3, zr);
        curve(up, root, at(R, u, R.vm + sgn * 1.6, zr + 0.8), at(R, u, R.vm + sgn * 0.9, zr + 2.6), 0.32, 'bone', 5);
      }
    }
  }
}

/**
 * Hangs a banner from a T pole fixed to a wall.
 * @param {!Object} m
 * @param {!Object} D Wall frame.
 * @param {number} s Where along the wall.
 * @param {number} z Height of the cross bar.
 * @param {function(): number} r
 * @param {number=} len
 * @param {number=} hw Half its width.
 */
function hangBanner(m, D, s, z, r, len = 2.2, hw = 0.5) {
  const out = 0.45;
  const tile = pick(['bannerSkull', 'bannerAxes', 'bannerClaws'], r);
  const tint = lin(pick(BANNERS, r));
  beam(m, onWall(D, s, 0, z), onWall(D, s, out + 0.1, z), 0.1, 'iron');
  pole(m, onWall(D, s - hw - 0.15, out, z), onWall(D, s + hw + 0.15, out, z), 0.1, 'woodDark');
  for (const e of [-1, 1]) {
    spike(m, onWall(D, s + e * (hw + 0.15), out, z), [D.dir[0] * e, 0, D.dir[1] * e], 0.25, 0.1);
  }
  const sway = (r() - 0.5) * 0.15;
  // the cloth with a notched tail, in two strips so it can billow
  const rows = [
    [0, 0],
    [0.5, 0.08],
    [1, sway],
  ];
  for (let k = 0; k < 2; k++) {
    const [t0, b0] = rows[k];
    const [t1, b1] = rows[k + 1];
    quadT(
      m,
      onWall(D, s + hw, out + b1, z - len * t1),
      onWall(D, s - hw, out + b1, z - len * t1),
      onWall(D, s - hw, out + b0, z - len * t0),
      onWall(D, s + hw, out + b0, z - len * t0),
      tile,
      tint,
      1,
      [1, 1 - t1 * 0.9, 0, 1 - t0 * 0.9],
    );
  }
  const zb = z - len;
  poly(
    m,
    [
      onWall(D, s + hw, out + sway, zb),
      onWall(D, s - hw, out + sway, zb),
      onWall(D, s - hw, out + sway, zb - 0.45),
      onWall(D, s, out + sway, zb - 0.05),
    ],
    [uvIn(tile, 1, 0.1), uvIn(tile, 0, 0.1), uvIn(tile, 0, 0), uvIn(tile, 0.5, 0.05)],
    tint,
    0.9,
  );
  poly(
    m,
    [onWall(D, s + hw, out + sway, zb), onWall(D, s, out + sway, zb - 0.05), onWall(D, s + hw, out + sway, zb - 0.45)],
    [uvIn(tile, 1, 0.1), uvIn(tile, 0.5, 0.05), uvIn(tile, 1, 0)],
    tint,
    0.9,
  );
}

/**
 * Hangs a round shield on a wall.
 * @param {!Object} m
 * @param {!Array<number>} p Its middle.
 * @param {!Object} D Wall frame.
 * @param {number} rad
 * @param {function(): number} r
 */
function shieldOn(m, p, D, rad, r) {
  const tile = r() < 0.5 ? 'shield0' : 'shield1';
  const tint = lin(pick(SHIELDS, r));
  const n = 10;
  const ring = [];
  const uvs = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    ring.push([p[0] + D.dir[0] * Math.cos(a) * rad, p[1] + Math.sin(a) * rad, p[2] + D.dir[1] * Math.cos(a) * rad]);
    uvs.push(uvIn(tile, 0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49));
  }
  poly(m, ring, uvs, tint, 1);
  // crossed spears behind it, far enough not to flicker through
  for (const s of [-1, 1]) {
    const a = [p[0] + D.dir[0] * s * rad * 1.6 - D.nrm[0] * 0.09, p[1] - rad * 1.6, p[2] + D.dir[1] * s * rad * 1.6 - D.nrm[1] * 0.09];
    const c = [p[0] - D.dir[0] * s * rad * 1.6 - D.nrm[0] * 0.09, p[1] + rad * 1.6, p[2] - D.dir[1] * s * rad * 1.6 - D.nrm[1] * 0.09];
    pole(m, a, c, 0.07, 'woodDark');
    spike(m, c, [-D.dir[0] * s * 0.7, 0.7, -D.dir[1] * s * 0.7], 0.35, 0.09);
  }
}

/**
 * Sets barrels, crates and logs along the walls.
 * @param {!Object} m
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {function(): number} r
 */
export function clutter(m, b, q, r) {
  const n = 2 + ((r() * 4) | 0);
  for (let k = 0; k < n; k++) {
    const i = (r() * q.length) | 0;
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 2.5) {
      continue;
    }
    const s = 0.9 + r() * (len - 1.8);
    if (b.door && b.door.edge === i && s > b.door.s0 - 1.5 && s < b.door.s1 + 1.5) {
      continue;
    }
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const f = {dir, nrm, x: A[0] + dir[0] * s + nrm[0] * 0.75, y: A[1] + dir[1] * s + nrm[1] * 0.75};
    f.g = groundAt(f.x, f.y) - 0.05;
    heap(m, f, (r() * 8) | 0, r);
  }
}

/**
 * Adds one heap of things against a wall.
 * @param {!Object} m
 * @param {!Object} f Frame: x, y, g (ground), dir along the wall, nrm out.
 * @param {number} kind
 * @param {function(): number} r
 */
function heap(m, f, kind, r) {
  const {dir, nrm} = f;
  const P = (s, o, z) => [f.x + dir[0] * s + nrm[0] * o, f.g + z, f.y + dir[1] * s + nrm[1] * o];
  const E = (s, o) => [dir[0] * s + nrm[0] * o, 0, dir[1] * s + nrm[1] * o];
  switch (kind) {
    case 0:
      barrel(m, P(0, 0, 0), r);
      if (r() < 0.6) {
        barrel(m, P(0.8, -0.05, 0), r);
      }
      if (r() < 0.4) {
        barrel(m, P(0.4, -0.1, 0.95), r);
      }
      break;
    case 1: {
      const c = 0.35 + r() * 0.15;
      box(m, P(0, 0, c), E(c, 0), [0, c, 0], E(0, c), 'crate');
      if (r() < 0.6) {
        box(m, P(0.15, 0, c * 2.7), E(c * 0.7, 0.1), [0, c * 0.7, 0], E(-0.1, c * 0.7), 'crate');
      }
      box(m, P(c * 2.2, 0.1, c * 0.7), E(c * 0.7, -0.15), [0, c * 0.7, 0], E(0.15, c * 0.7), 'crate');
      break;
    }
    case 2:
      // split logs stacked under a little roof of hide
      for (let row = 0; row < 4; row++) {
        const n = 4 - (row >> 1);
        for (let c = 0; c < n; c++) {
          // only the logs in front and on top of the pile show
          if (c < n - 1 && row < 3 && !(row === 1 && c === 3)) {
            continue;
          }
          const o = (c - 1.5) * 0.24;
          pole(m, P(-1, o - 0.15, 0.13 + row * 0.24), P(1, o - 0.15, 0.13 + row * 0.24), 0.24, 'log', 1, E(0, -1));
        }
      }
      for (const s of [-1.1, 1.1]) {
        beam(m, P(s, 0.45, 0), P(s, 0.45, 1.3), 0.1, 'wood');
      }
      quadT(m, P(1.25, 0.65, 1.25), P(-1.25, 0.65, 1.25), P(-1.25, -0.6, 1.65), P(1.25, -0.6, 1.65), 'hide0', lin(pick(HIDES.d, r)), 0.9);
      break;
    case 3:
      // grain sacks
      for (let c = 0; c < 4; c++) {
        const o = c < 3 ? 0 : 0.1;
        const z = c < 3 ? 0 : 0.42;
        const sx = c < 3 ? (c - 1) * 0.5 : -0.25;
        rod(m, P(sx, o, z), P(sx + 0.05, o + 0.05, z + 0.6), 0.48, 0.25, 6, 'fur', lin('#d8c090', 0.9 + r() * 0.2));
      }
      break;
    case 4: {
      // a boar skull on a stake
      pole(m, P(0, 0.3, -0.2), P(0, 0.3, 1.9), 0.12, 'woodDark');
      spike(m, P(0, 0.3, 1.9), [0, 1, 0], 0.4, 0.12, 'woodLight');
      skull(m, P(0, 0.4, 1.4), {dir, nrm}, 0.45);
      break;
    }
    case 5:
      // a rack of spears against the wall
      beam(m, P(-0.8, 0.1, 1.2), P(0.8, 0.1, 1.2), 0.1, 'woodDark');
      for (const s of [-0.8, 0.8]) {
        beam(m, P(s, 0.1, 0), P(s, 0.1, 1.4), 0.12, 'woodDark');
      }
      for (let c = 0; c < 4; c++) {
        const s = -0.55 + c * 0.37;
        rod(m, P(s, 0.3, 0), P(s, 0, 2), 0.06, 0.05, 3, 'wood');
        spike(m, P(s, 0, 2), [0, 0.99, -0.1], 0.4, 0.09);
      }
      break;
    case 6: {
      // a water trough hewn from a log
      box(m, P(0, 0.1, 0.3), E(0.9, 0), [0, 0.3, 0], E(0, 0.32), 'log');
      quadT(m, P(-0.8, -0.15, 0.58), P(0.8, -0.15, 0.58), P(0.8, 0.35, 0.58), P(-0.8, 0.35, 0.58), 'white', lin('#3a7a9a'), 1);
      break;
    }
    default: {
      // a cart wheel leaning on the wall, and a sack
      const c = P(0, 0.15, 0.62);
      const k = 10;
      for (let i = 0; i < k; i++) {
        const a0 = (i / k) * TAU;
        const a1 = ((i + 1) / k) * TAU;
        const p0 = [c[0] + dir[0] * Math.cos(a0) * 0.6, c[1] + Math.sin(a0) * 0.6, c[2] + dir[1] * Math.cos(a0) * 0.6];
        const p1 = [c[0] + dir[0] * Math.cos(a1) * 0.6, c[1] + Math.sin(a1) * 0.6, c[2] + dir[1] * Math.cos(a1) * 0.6];
        beam(m, p0, p1, 0.1, 'woodDark', 1, E(0, -1));
        if (i % 2 === 0) {
          beam(m, c, p0, 0.06, 'wood', 1, E(0, -1));
        }
      }
      rod(m, P(0.9, 0, 0), P(0.92, 0.05, 0.6), 0.48, 0.25, 6, 'fur', lin('#c8b080'));
    }
  }
}
