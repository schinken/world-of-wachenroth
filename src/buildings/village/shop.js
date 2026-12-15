import {fileTrunk, groundAt, pip} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, barrel, lin, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {TAU, at, bar, block, cover, extent, flat, frame, gable, gableZ, groundRange, outline, sign, wall} from '../village-kit.js';
import {along, edge, facing, grow, keepDoor, onGround, own, shed, splitAt} from './site.js';

// The colours of Edeka: yellow and blue.
const YELLOW = '#f2d23e';

const BLUE = '#1f4fa8';

/**
 * Edeka Claudia, now MeinMarkt24: a tall house on Reumannswinder Straße, the
 * shop on the ground floor towards the street, two floors of timber frame
 * above and a grey slate roof (LoD2: ridge 12.7 m, eaves 9.2 m).
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed building.
 * @param {!Array<!Object>} sheds
 * @return {?Object} Shop data for visibility and camera updates.
 */
export function buildShop(s, r, b, sheds) {
  if (!b) {
    return null;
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
  for (const o of sheds) {
    shed(s, o, r, '#e8dcc4', 'planks', '#a08060');
  }
  for (const [x, y] of park) {
    grow(s, x - 2, y - 2, x + 2, y + 2);
  }
  return {b, s, floor1, base};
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
