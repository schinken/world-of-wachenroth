/**
 * @fileoverview What is inside the houses you can walk into: plank floor,
 * timbered inner walls, a fire pit with a spit, tables and benches, barrels
 * and crates, shelves, weapon racks, a bed of furs, rugs and pelts, trophies,
 * wall torches and lamps hanging from the tie beams. What stands in the way
 * is filed as walls of the house.
 */

import {MAP} from '../../map.js';
import {WHITE, barrel, beam, box, curve, drum, flame, lin, patches, pole, poly, quadT, rod, skull, spike, uvIn} from './house-mesh.js';
import {groundAt, pip} from '../world.js';

const TAU = Math.PI * 2;
// How thick the walls are inside.
const THICK = 0.26;
const RUGS = ['#a02818', '#c06020', '#6a2a20', '#b89040'];
const FURS = ['#d8c8b0', '#8a6040', '#5a4030', '#b09070', '#f0e8e0'];
const POTS = ['#a85a30', '#c08050', '#8a6a50', '#d0b090'];

/**
 * Furnishes a house you can walk into.
 * @param {!Object} m Lists: w (WALLS atlas), t (THINGS atlas), g (flames).
 * @param {!Object} b The building, with q (outline), F (floors) and door.
 * @param {function(): number} r
 */
export function furnish(m, b, r) {
  const q = b.q;
  const D = b.door;
  const qi = inset(q, THICK);
  const top = b.F.base + b.F.sh;
  const ctx = {m, b, r, qi, top, used: [], tint: lin(['#f0d8b8', '#e8c8a0', '#f4e4d0'][(r() * 3) | 0])};
  // keep free where the giver, the fire bowl and the banner from the game
  // stand, and the way in from the door
  const poi = MAP.pois[b.enter];
  if (poi) {
    ctx.used.push([poi[0], poi[1], 1.6], [poi[0] + 2.5, poi[1] + 1, 1], [poi[0] - 2.5, poi[1] - 1.5, 1]);
  }
  const sm = (D.s0 + D.s1) / 2;
  const dx = D.A[0] + D.dir[0] * sm;
  const dy = D.A[1] + D.dir[1] * sm;
  for (const k of [0.8, 2, 3.2]) {
    ctx.used.push([dx - D.nrm[0] * k, dy - D.nrm[1] * k, 1.1]);
  }
  floor(ctx);
  innerWalls(ctx);
  // the fire pit, as near the middle as there is room
  const hearth = bestSpot(ctx, 2.2, 1.4);
  if (hearth) {
    ctx.fire = hearth;
    firePit(ctx, hearth);
    b.hearth = [hearth[0], groundAt(hearth[0], hearth[1]), hearth[1]];
  } else {
    b.hearth = [dx - D.nrm[0] * 2, groundAt(dx, dy), dy - D.nrm[1] * 2];
  }
  tieBeams(ctx);
  // a table with benches, and in big houses a second
  const tables = b.enter === 'inn' || b.enter === 'adler' ? 3 : b.enter === 'church' ? 0 : 1 + (q.length > 4 ? 1 : 0);
  for (let i = 0; i < tables; i++) {
    const p = bestSpot(ctx, 1.8, 1.5);
    if (p) {
      table(ctx, p);
    }
  }
  if (b.enter === 'church') {
    pews(ctx);
  }
  // rugs and pelts on the floor
  for (let i = 0; i < 3; i++) {
    const p = bestSpot(ctx, 1.2, 0.2, true);
    if (p) {
      (i ? pelt : rug)(ctx, p);
    }
  }
  alongWalls(ctx);
}

// ------------------------------------------------------------------ shell

/**
 * The outline moved inwards by d, corners where the moved walls meet.
 * @param {!Array<!Array<number>>} q
 * @param {number} d
 * @return {!Array<!Array<number>>}
 */
export function inset(q, d) {
  const n = q.length;
  return q.map((c, i) => {
    const a = q[(i + n - 1) % n];
    const e = q[(i + 1) % n];
    const n1 = norm(c[1] - a[1], -(c[0] - a[0]));
    const n2 = norm(e[1] - c[1], -(e[0] - c[0]));
    const mx = n1[0] + n2[0];
    const my = n1[1] + n2[1];
    const k = d / Math.max(0.3, mx * n1[0] + my * n1[1]);
    return [c[0] - mx * k, c[1] - my * k];
  });
}

/**
 * A unit vector.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

/**
 * A plank floor that follows the ground.
 * @param {!Object} ctx
 */
function floor(ctx) {
  patches(ctx.qi, 2, (tris, x0, y0) => {
    for (const t of tris) {
      poly(
        ctx.m.t,
        t.map(([x, y]) => [x, groundAt(x, y) + 0.06, y]),
        t.map(([x, y]) => uvIn('floor', (x - x0) / 2, (y - y0) / 2)),
        WHITE,
        0.85,
      );
    }
  });
}

/**
 * The inside faces of the walls, with timber frames, the reveals of the
 * doorway and a cap on top where the upper floor is cut away.
 * @param {!Object} ctx
 */
function innerWalls(ctx) {
  const {m, b, qi, top} = ctx;
  const q = b.q;
  const D = b.door;
  const n = q.length;
  for (let i = 0; i < n; i++) {
    const A = qi[i];
    const B = qi[(i + 1) % n];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const at = (s, z) => [A[0] + dir[0] * s, z, A[1] + dir[1] * s];
    const g = s => groundAt(A[0] + dir[0] * s, A[1] + dir[1] * s) - 0.1;
    // where the doorway is on this inner wall
    let gap = null;
    if (D.edge === i) {
      const proj = s => (D.A[0] + D.dir[0] * s - A[0]) * dir[0] + (D.A[1] + D.dir[1] * s - A[1]) * dir[1];
      gap = [proj(D.s0 + 0.1), proj(D.s1 - 0.1)];
    }
    const nb = Math.max(1, Math.round(len / 1.7));
    for (let j = 0; j < nb; j++) {
      const s0 = (len * j) / nb;
      const s1 = (len * (j + 1)) / nb;
      const tile = j % 3 === 1 ? 'mann' : j % 2 ? 'brace' : 'plain';
      const z0 = Math.min(g(s0), g(s1));
      const h = top - z0;
      const span = (a, c, zb, zt) =>
        quadT(
          m.w,
          at(a, zb),
          at(c, zb),
          at(c, zt),
          at(a, zt),
          tile,
          ctx.tint,
          [0.7, 0.7, 0.95, 0.95],
          [(a - s0) / (s1 - s0), (zb - z0) / h, (c - s0) / (s1 - s0), (zt - z0) / h],
        );
      if (gap && s1 > gap[0] && s0 < gap[1]) {
        if (gap[0] > s0) {
          span(s0, gap[0], z0, top);
        }
        if (gap[1] < s1) {
          span(gap[1], s1, z0, top);
        }
        span(Math.max(s0, gap[0]), Math.min(s1, gap[1]), b.F.base + 2.35, top);
        continue;
      }
      span(s0, s1, z0, top);
    }
    // the cap on top of the wall
    const O = q[i];
    const P = q[(i + 1) % n];
    quadT(
      m.t,
      [O[0], top + 0.01, O[1]],
      [P[0], top + 0.01, P[1]],
      [B[0], top + 0.01, B[1]],
      [A[0], top + 0.01, A[1]],
      'woodDark',
      WHITE,
      0.9,
      [0, 0, 1, Math.min(1, len / 3)],
    );
  }
  // the reveals of the doorway
  const zt = b.F.base + 2.35;
  for (const s of [D.s0 + 0.1, D.s1 - 0.1]) {
    const o = [D.A[0] + D.dir[0] * s, D.A[1] + D.dir[1] * s];
    const z0 = groundAt(o[0], o[1]) - 0.2;
    quadT(
      m.t,
      [o[0], z0, o[1]],
      [o[0] - D.nrm[0] * THICK, z0, o[1] - D.nrm[1] * THICK],
      [o[0] - D.nrm[0] * THICK, zt, o[1] - D.nrm[1] * THICK],
      [o[0], zt, o[1]],
      'wood',
      WHITE,
      0.8,
      [0, 0, 0.5, 1],
    );
  }
  const a = [D.A[0] + D.dir[0] * (D.s0 + 0.1), D.A[1] + D.dir[1] * (D.s0 + 0.1)];
  const c = [D.A[0] + D.dir[0] * (D.s1 - 0.1), D.A[1] + D.dir[1] * (D.s1 - 0.1)];
  quadT(
    m.t,
    [a[0], zt, a[1]],
    [c[0], zt, c[1]],
    [c[0] - D.nrm[0] * THICK, zt, c[1] - D.nrm[1] * THICK],
    [a[0] - D.nrm[0] * THICK, zt, a[1] - D.nrm[1] * THICK],
    'woodDark',
    WHITE,
    0.7,
  );
  // a heavy lintel and posts round the opening outside
  const g0 = groundAt(...a) - 0.2;
  const g1 = groundAt(...c) - 0.2;
  rod(
    m.t,
    [a[0] + D.nrm[0] * 0.1, g0, a[1] + D.nrm[1] * 0.1],
    [a[0] + D.nrm[0] * 0.1, zt + 0.2, a[1] + D.nrm[1] * 0.1],
    0.3,
    0.3,
    4,
    'woodDark',
    WHITE,
    1,
    -Math.atan2(D.nrm[1], D.nrm[0]),
  );
  rod(
    m.t,
    [c[0] + D.nrm[0] * 0.1, g1, c[1] + D.nrm[1] * 0.1],
    [c[0] + D.nrm[0] * 0.1, zt + 0.2, c[1] + D.nrm[1] * 0.1],
    0.3,
    0.3,
    4,
    'woodDark',
    WHITE,
    1,
    -Math.atan2(D.nrm[1], D.nrm[0]),
  );
  beam(
    m.t,
    [a[0] - D.dir[0] * 0.4 + D.nrm[0] * 0.12, zt + 0.15, a[1] - D.dir[1] * 0.4 + D.nrm[1] * 0.12],
    [c[0] + D.dir[0] * 0.4 + D.nrm[0] * 0.12, zt + 0.15, c[1] + D.dir[1] * 0.4 + D.nrm[1] * 0.12],
    0.34,
    'woodDark',
  );
}

/**
 * Tie beams across the room under the cut-away floor, with lamps on
 * chains.
 * @param {!Object} ctx
 */
function tieBeams(ctx) {
  const {m, qi, top, r} = ctx;
  // across the shorter way: find the longest wall and run beams across it
  let best = 0;
  let k = 0;
  for (let i = 0; i < qi.length; i++) {
    const [ax, ay] = qi[i];
    const [bx, by] = qi[(i + 1) % qi.length];
    const d = Math.hypot(bx - ax, by - ay);
    if (d > best) {
      best = d;
      k = i;
    }
  }
  const A = qi[k];
  const B = qi[(k + 1) % qi.length];
  const dir = norm(B[0] - A[0], B[1] - A[1]);
  const across = [-dir[1], dir[0]];
  for (let s = 2.5; s < best - 1.5; s += 4) {
    const p = [A[0] + dir[0] * s, A[1] + dir[1] * s];
    // reach across to the far wall
    let far = 0;
    for (let d = 0.2; d < 40 && pip(p[0] + across[0] * d, p[1] + across[1] * d, qi.flat()); d += 0.2) {
      far = d;
    }
    if (far < 2) {
      continue;
    }
    const z = top - 0.25;
    beam(m.t, [p[0], z, p[1]], [p[0] + across[0] * far, z, p[1] + across[1] * far], 0.24, 'woodDark');
    {
      const c = [p[0] + (across[0] * far) / 2, p[1] + (across[1] * far) / 2];
      lamp(ctx, c, z - 0.15);
    }
  }
}

/**
 * A lamp hanging on a chain.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 * @param {number} z Where the chain hangs from.
 */
function lamp(ctx, p, z) {
  const {m} = ctx;
  const zl = z - 0.9;
  beam(m.t, [p[0], z, p[1]], [p[0], zl + 0.25, p[1]], 0.03, 'iron');
  // a lantern: iron cap and foot, four bars round a flame
  rod(m.t, [p[0], zl + 0.12, p[1]], [p[0], zl + 0.28, p[1]], 0.26, 0.06, 4, 'iron');
  rod(m.t, [p[0], zl - 0.22, p[1]], [p[0], zl - 0.17, p[1]], 0.22, 0.22, 4, 'iron');
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    beam(m.t, [p[0] + dx * 0.09, zl - 0.18, p[1] + dz * 0.09], [p[0] + dx * 0.09, zl + 0.13, p[1] + dz * 0.09], 0.025, 'iron');
  }
  flame(m.g, [p[0], zl - 0.15, p[1]], 0.07);
}

// -------------------------------------------------------------- placement

/**
 * Whether a circle on the floor is clear of walls and of what is placed.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} wall Room to keep from the walls.
 * @param {boolean=} under Things on the floor may lie under others.
 * @return {boolean}
 */
function clear(ctx, x, y, rad, wall, under = false) {
  const qi = ctx.qi;
  if (!pip(x, y, qi.flat())) {
    return false;
  }
  for (let i = 0; i < qi.length; i++) {
    const [ax, ay] = qi[i];
    const [bx, by] = qi[(i + 1) % qi.length];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < rad + wall) {
      return false;
    }
  }
  if (under) {
    // rugs may lie under tables, but not in the fire
    return !ctx.fire || Math.hypot(x - ctx.fire[0], y - ctx.fire[1]) > rad + 1.3;
  }
  return ctx.used.every(([ux, uy, ur]) => Math.hypot(x - ux, y - uy) > rad + ur);
}

/**
 * The clear spot nearest the middle of the room.
 * @param {!Object} ctx
 * @param {number} rad
 * @param {number} wall
 * @param {boolean=} under
 * @return {?Array<number>}
 */
function bestSpot(ctx, rad, wall, under = false) {
  const qi = ctx.qi;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of qi) {
    cx += x / qi.length;
    cy += y / qi.length;
  }
  let best = null;
  let bd = Infinity;
  const xs = qi.map(c => c[0] - cx);
  const ys = qi.map(c => c[1] - cy);
  for (let gx = Math.min(...xs); gx <= Math.max(...xs); gx += 0.5) {
    for (let gy = Math.min(...ys); gy <= Math.max(...ys); gy += 0.5) {
      const x = cx + gx;
      const y = cy + gy;
      const d = Math.hypot(gx, gy) + ctx.r() * (under ? 6 : 0.3);
      if (d >= bd) {
        continue;
      }
      if (d < bd && clear(ctx, x, y, rad, wall, under)) {
        bd = d;
        best = [x, y];
      }
    }
  }
  if (best && !under) {
    ctx.used.push([best[0], best[1], rad]);
  }
  return best;
}

/**
 * Files something solid as a short wall of the house.
 * @param {!Object} ctx
 * @param {number} ax
 * @param {number} ay
 * @param {number=} bx
 * @param {number=} by
 */
function solid(ctx, ax, ay, bx = ax, by = ay) {
  ctx.b.walls.push(ax, ay, bx, by);
}

/**
 * Lines the walls with shelves, barrels, crates, a weapon rack, a bed of
 * furs, trophies and torches.
 * @param {!Object} ctx
 */
function alongWalls(ctx) {
  const {qi, r, b} = ctx;
  const kinds =
    b.enter === 'butcher'
      ? ['hams', 'barrels', 'counter', 'rack', 'crates', 'shelf', 'hams']
      : b.enter === 'bakery'
        ? ['shelf', 'oven', 'sacks', 'counter', 'shelf', 'barrels']
        : b.enter === 'inn' || b.enter === 'adler'
          ? ['barrels', 'counter', 'shelf', 'barrels', 'bed', 'crates']
          : b.enter === 'church'
            ? ['altar', 'shelf', 'rack', 'barrels']
            : ['rack', 'shelf', 'bed', 'barrels', 'crates', 'chest'];
  let next = 0;
  for (let i = 0; i < qi.length; i++) {
    const A = qi[i];
    const B = qi[(i + 1) % qi.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = norm(B[0] - A[0], B[1] - A[1]);
    const inward = [-dir[1], dir[0]];
    for (let s = 1.3; s < len - 1.2; s += 2.1) {
      const x = A[0] + dir[0] * s + inward[0] * 0.55;
      const y = A[1] + dir[1] * s + inward[1] * 0.55;
      if (!ctx.used.every(([ux, uy, ur]) => Math.hypot(x - ux, y - uy) > ur + 0.7)) {
        continue;
      }
      const kind = next < kinds.length ? kinds[next] : ['barrels', 'crates', 'shelf', 'chest'][next % 4];
      next++;
      ctx.used.push([x, y, 0.8]);
      const frame = {x, y, dir, inward, g: groundAt(x, y)};
      wallThing(ctx, kind, frame);
      if (r() < 0.6) {
        torch(ctx, [A[0] + dir[0] * (s + 1.05), A[1] + dir[1] * (s + 1.05)], inward);
      }
    }
  }
  // trophies high on the walls
  for (let i = 0; i < qi.length; i++) {
    const A = qi[i];
    const B = qi[(i + 1) % qi.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < 3 || i === b.door.edge) {
      continue;
    }
    const dir = norm(B[0] - A[0], B[1] - A[1]);
    const inward = [-dir[1], dir[0]];
    const p = [A[0] + (dir[0] * len) / 2, ctx.top - 0.8, A[1] + (dir[1] * len) / 2];
    if (i % 2) {
      skull(ctx.m.t, p, {dir, nrm: inward}, 0.6);
    } else {
      antlers(ctx, p, dir, inward);
    }
  }
}

/**
 * One thing against a wall.
 * @param {!Object} ctx
 * @param {string} kind
 * @param {!Object} f Frame: x, y, dir, inward, g.
 */
function wallThing(ctx, kind, f) {
  const {m, r} = ctx;
  const t = m.t;
  const P = (s, out, z) => [f.x + f.dir[0] * s + f.inward[0] * out, f.g + z, f.y + f.dir[1] * s + f.inward[1] * out];
  const E = (s, out) => [f.dir[0] * s + f.inward[0] * out, 0, f.dir[1] * s + f.inward[1] * out];
  switch (kind) {
    case 'barrels':
      barrel(t, P(-0.45, 0, 0), r);
      barrel(t, P(0.45, 0.05, 0), r);
      barrel(t, P(0, 0.2, 0.95), r);
      solid(ctx, ...pt(P(-0.45, 0, 0)), ...pt(P(0.45, 0, 0)));
      break;
    case 'crates':
      box(t, P(-0.3, 0, 0.4), E(0.4, 0), [0, 0.4, 0], E(0, 0.4), 'crate');
      box(t, P(0.5, 0.1, 0.3), E(0.3, 0.05), [0, 0.3, 0], E(-0.05, 0.3), 'crate');
      box(t, P(-0.2, 0, 1.1), E(0.3, 0), [0, 0.3, 0], E(0, 0.3), 'crate');
      solid(ctx, ...pt(P(-0.3, 0, 0)), ...pt(P(0.5, 0, 0)));
      break;
    case 'shelf':
      for (const s of [-0.75, 0.75]) {
        beam(t, P(s, -0.15, 0), P(s, -0.15, 2.1), 0.1, 'wood');
      }
      for (const z of [0.4, 1.1, 1.8]) {
        box(t, P(0, 0, z), E(0.85, 0), [0, 0.03, 0], E(0, 0.22), 'floor');
        for (let k = 0; k < 4; k++) {
          const s = -0.6 + k * 0.4 + (r() - 0.5) * 0.1;
          if (r() < 0.75) {
            const h = 0.18 + r() * 0.2;
            drum(t, P(s, 0, z + 0.03), 0.08 + r() * 0.04, 0.05 + r() * 0.05, h, 6, 'white', lin(POTS[(r() * POTS.length) | 0]), 'dark');
          }
        }
      }
      solid(ctx, ...pt(P(-0.7, 0, 0)), ...pt(P(0.7, 0, 0)));
      break;
    case 'rack':
      // a rack of spears and axes
      beam(t, P(-0.8, 0, 0.5), P(0.8, 0, 0.5), 0.1, 'woodDark');
      beam(t, P(-0.8, -0.1, 1.6), P(0.8, -0.1, 1.6), 0.1, 'woodDark');
      for (const s of [-0.8, 0.8]) {
        beam(t, P(s, 0, 0), P(s, -0.1, 1.8), 0.12, 'woodDark');
      }
      for (let k = 0; k < 4; k++) {
        const s = -0.55 + k * 0.37;
        pole(t, P(s, 0.12, 0.05), P(s, -0.05, 1.85), 0.06, 'wood');
        if (k % 2) {
          spike(t, P(s, -0.05, 1.85), [0, 1, 0], 0.4, 0.08);
        } else {
          box(t, P(s + 0.12, -0.02, 1.65), E(0.14, 0), [0, 0.16, 0], E(0, 0.02), 'iron');
        }
      }
      solid(ctx, ...pt(P(-0.7, 0, 0)), ...pt(P(0.7, 0, 0)));
      break;
    case 'bed':
      box(t, P(0, 0.4, 0.2), E(1, 0), [0, 0.2, 0], E(0, 0.55), 'wood', WHITE, 'fur');
      poly(
        t,
        [P(-1.15, -0.05, 0.42), P(1.15, -0.05, 0.42), P(1.15, 1.1, 0.45), P(-1.15, 1.1, 0.45)],
        [uvIn('fur', 0, 0), uvIn('fur', 1, 0), uvIn('fur', 1, 1), uvIn('fur', 0, 1)],
        lin(FURS[(r() * FURS.length) | 0]),
        1,
      );
      rod(t, P(-0.95, 0.05, 0.55), P(-0.95, 0.75, 0.55), 0.3, 0.3, 6, 'fur', lin(FURS[(r() * FURS.length) | 0]));
      solid(ctx, ...pt(P(-0.9, 0.4, 0)), ...pt(P(0.9, 0.4, 0)));
      break;
    case 'chest':
      box(t, P(0, 0.1, 0.3), E(0.55, 0), [0, 0.3, 0], E(0, 0.35), 'crate', WHITE, 'barrelTop');
      beam(t, P(-0.56, 0.1, 0.62), P(0.56, 0.1, 0.62), 0.08, 'iron');
      solid(ctx, ...pt(P(0, 0.1, 0)));
      break;
    case 'counter':
      box(t, P(0, 0.6, 0.5), E(1, 0), [0, 0.5, 0], E(0, 0.35), 'crate', WHITE, 'floor');
      for (let k = 0; k < 3; k++) {
        drum(t, P(-0.6 + k * 0.5, 0.6, 1.0), 0.08, 0.09, 0.18, 6, 'woodLight', WHITE, 'dark');
      }
      solid(ctx, ...pt(P(-1, 0.6, 0)), ...pt(P(1, 0.6, 0)));
      break;
    case 'hams': {
      // hams and sausages on hooks under a rail
      beam(t, P(-1, 0.3, 2.1), P(1, 0.3, 2.1), 0.08, 'woodDark');
      for (let k = 0; k < 5; k++) {
        const s = -0.8 + k * 0.4;
        beam(t, P(s, 0.3, 2.1), P(s, 0.3, 1.8), 0.02, 'iron');
        rod(t, P(s, 0.3, 1.8), P(s, 0.3, 1.25 - r() * 0.2), 0.22, 0.12, 6, 'white', lin(k % 2 ? '#a0402a' : '#c06848'));
      }
      box(t, P(0, 0.35, 0.45), E(0.7, 0), [0, 0.45, 0], E(0, 0.3), 'floor');
      box(t, P(0.2, 0.35, 0.95), E(0.25, 0.05), [0, 0.06, 0], E(-0.05, 0.18), 'white', lin('#b04830'));
      solid(ctx, ...pt(P(-0.7, 0.35, 0)), ...pt(P(0.7, 0.35, 0)));
      break;
    }
    case 'sacks':
      for (let k = 0; k < 4; k++) {
        const s = -0.6 + k * 0.4;
        rod(t, P(s, 0.1 + (k % 2) * 0.2, 0), P(s, 0.1 + (k % 2) * 0.2, 0.7), 0.5, 0.3, 6, 'fur', lin('#d8c090'));
      }
      solid(ctx, ...pt(P(-0.6, 0.2, 0)), ...pt(P(0.6, 0.2, 0)));
      break;
    case 'oven': {
      // a clay oven with a glowing mouth
      drum(t, P(0, 0.4, 0), 0.95, 0.9, 0.5, 9, 'rock', lin('#d8b8a0'));
      drum(t, P(0, 0.4, 0.5), 0.9, 0.2, 1, 9, 'white', lin('#c89070'), 'dark');
      flame(m.g, P(0, 1.3, 0.5), 0.12);
      solid(ctx, ...pt(P(0, 0.4, 0)));
      break;
    }
    case 'altar':
      box(t, P(0, 0.5, 0.5), E(1.1, 0), [0, 0.5, 0], E(0, 0.45), 'rock', lin('#d8d0d0'));
      for (const s of [-0.8, -0.3, 0.3, 0.8]) {
        drum(t, P(s, 0.5, 1), 0.05, 0.05, 0.25, 6, 'white', lin('#f0e8d0'));
        flame(m.g, P(s, 0.5, 1.25), 0.04);
      }
      skull(t, P(0, 0.2, 1.05), {dir: f.dir, nrm: f.inward}, 0.5);
      solid(ctx, ...pt(P(-1, 0.5, 0)), ...pt(P(1, 0.5, 0)));
      break;
  }
}

/**
 * The map x, y of a scene point.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
const pt = p => [p[0], p[2]];

/**
 * A torch on an iron bracket.
 * @param {!Object} ctx
 * @param {!Array<number>} p On the wall.
 * @param {!Array<number>} inward
 */
function torch(ctx, p, inward) {
  const g = groundAt(p[0], p[1]);
  const z = Math.min(ctx.top - 0.6, g + 2);
  const tip = [p[0] + inward[0] * 0.35, z + 0.15, p[1] + inward[1] * 0.35];
  beam(ctx.m.t, [p[0], z, p[1]], tip, 0.05, 'iron');
  rod(ctx.m.t, [tip[0], tip[1] - 0.25, tip[2]], [tip[0], tip[1] + 0.12, tip[2]], 0.07, 0.14, 5, 'woodDark');
  flame(ctx.m.g, [tip[0], tip[1] + 0.12, tip[2]], 0.12);
}

/**
 * A pair of antlers on a wooden plaque.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 * @param {!Array<number>} dir
 * @param {!Array<number>} inward
 */
function antlers(ctx, p, dir, inward) {
  const t = ctx.m.t;
  const at = (s, out, z) => [p[0] + dir[0] * s + inward[0] * out, p[1] + z, p[2] + dir[1] * s + inward[1] * out];
  box(t, at(0, 0.04, 0), [dir[0] * 0.3, 0, dir[1] * 0.3], [0, 0.35, 0], [inward[0] * 0.04, 0, inward[1] * 0.04], 'woodDark');
  for (const s of [-1, 1]) {
    curve(t, at(s * 0.1, 0.15, 0.2), at(s * 0.7, 0.4, 0.3), at(s * 0.6, 0.3, 1.1), 0.09, 'bone', 4);
    curve(t, at(s * 0.45, 0.33, 0.45), at(s * 0.3, 0.45, 0.7), at(s * 0.35, 0.5, 0.9), 0.05, 'bone', 3);
  }
}

// ------------------------------------------------------------ furniture

/**
 * A fire pit ringed with stones, with a spit and a roast over it.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 */
function firePit(ctx, p) {
  const {m, r} = ctx;
  const g = groundAt(p[0], p[1]);
  const t = m.t;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const s = 0.22 + r() * 0.08;
    const ex = [Math.cos(a + 1.6) * s, 0, Math.sin(a + 1.6) * s];
    const ez = [Math.cos(a) * s * 0.8, 0, Math.sin(a) * s * 0.8];
    box(t, [p[0] + Math.cos(a) * 0.9, g + s * 0.5, p[1] + Math.sin(a) * 0.9], ex, [0, s * 0.7, 0], ez, 'rock', lin('#c8c0c0'));
  }
  // ashes
  const ring = [];
  const uvs = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    ring.push([p[0] + Math.cos(a) * 0.8, g + 0.08, p[1] + Math.sin(a) * 0.8]);
    uvs.push(uvIn('dark', 0.5, 0.5));
  }
  poly(t, ring, uvs, WHITE, 1);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    pole(
      t,
      [p[0] + Math.cos(a) * 0.6, g + 0.1, p[1] + Math.sin(a) * 0.6],
      [p[0] - Math.cos(a) * 0.1, g + 0.45, p[1] - Math.sin(a) * 0.1],
      0.14,
      'logDark',
    );
  }
  flame(m.g, [p[0], g + 0.2, p[1]], 0.3);
  flame(m.g, [p[0] + 0.15, g + 0.15, p[1] - 0.1], 0.18);
  // the spit on two forked posts, a boar roasting
  const a = r() * Math.PI;
  const d = [Math.cos(a), Math.sin(a)];
  for (const s of [-1, 1]) {
    const foot = [p[0] + d[0] * s * 1.15, g, p[1] + d[1] * s * 1.15];
    pole(t, foot, [foot[0], g + 1.2, foot[2]], 0.09, 'wood');
    for (const v of [-1, 1]) {
      beam(t, [foot[0], g + 1.1, foot[2]], [foot[0] + d[1] * v * 0.15, g + 1.35, foot[2] - d[0] * v * 0.15], 0.05, 'wood');
    }
  }
  pole(t, [p[0] - d[0] * 1.35, g + 1.2, p[1] - d[1] * 1.35], [p[0] + d[0] * 1.35, g + 1.2, p[1] + d[1] * 1.35], 0.06, 'woodDark');
  rod(
    t,
    [p[0] - d[0] * 0.5, g + 1.18, p[1] - d[1] * 0.5],
    [p[0] + d[0] * 0.5, g + 1.18, p[1] + d[1] * 0.5],
    0.45,
    0.3,
    7,
    'white',
    lin('#8a4a24'),
  );
  solid(ctx, p[0] - d[0] * 0.5, p[1] - d[1] * 0.5, p[0] + d[0] * 0.5, p[1] + d[1] * 0.5);
  solid(ctx, p[0] + d[1] * 0.5, p[1] - d[0] * 0.5, p[0] - d[1] * 0.5, p[1] + d[0] * 0.5);
}

/**
 * A table with benches, mugs, plates and food.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 */
function table(ctx, p) {
  const {r} = ctx;
  const t = ctx.m.t;
  const g = groundAt(p[0], p[1]);
  const a = r() * Math.PI;
  const d = [Math.cos(a), Math.sin(a)];
  const n = [-d[1], d[0]];
  const P = (s, o, z) => [p[0] + d[0] * s + n[0] * o, g + z, p[1] + d[1] * s + n[1] * o];
  const E = (s, o) => [d[0] * s + n[0] * o, 0, d[1] * s + n[1] * o];
  box(t, P(0, 0, 0.82), E(1.1, 0), [0, 0.05, 0], E(0, 0.45), 'floor');
  for (const s of [-0.9, 0.9]) {
    beam(t, P(s, -0.3, 0), P(s, -0.3, 0.8), 0.1, 'wood');
    beam(t, P(s, 0.3, 0), P(s, 0.3, 0.8), 0.1, 'wood');
  }
  for (const o of [-0.85, 0.85]) {
    box(t, P(0, o, 0.45), E(1, 0), [0, 0.04, 0], E(0, 0.18), 'floor');
    for (const s of [-0.8, 0.8]) {
      beam(t, P(s, o, 0), P(s, o, 0.43), 0.08, 'wood');
    }
  }
  for (let k = 0; k < 4; k++) {
    const s = -0.8 + k * 0.5 + (r() - 0.5) * 0.15;
    const o = (k % 2 ? 1 : -1) * 0.25;
    drum(t, P(s, o, 0.87), 0.15, 0.15, 0.02, 8, 'white', lin('#9a9088'));
    drum(t, P(s + 0.15, o * 0.4, 0.87), 0.06, 0.07, 0.16, 6, 'woodLight', WHITE, 'dark');
  }
  box(t, P(0.1, 0, 0.95), E(0.2, 0.05), [0, 0.08, 0], E(-0.03, 0.12), 'white', lin('#c89048'));
  solid(ctx, ...pt(P(-0.9, 0, 0)), ...pt(P(0.9, 0, 0)));
}

/**
 * Rows of benches facing the altar in the church.
 * @param {!Object} ctx
 */
function pews(ctx) {
  for (let i = 0; i < 4; i++) {
    const p = bestSpot(ctx, 1.4, 0.8);
    if (!p) {
      return;
    }
    const t = ctx.m.t;
    const g = groundAt(p[0], p[1]);
    box(t, [p[0], g + 0.45, p[1]], [1.2, 0, 0], [0, 0.05, 0], [0, 0, 0.22], 'floor');
    for (const s of [-1, 1]) {
      beam(t, [p[0] + s * 1.05, g, p[1]], [p[0] + s * 1.05, g + 0.43, p[1]], 0.08, 'wood');
    }
    solid(ctx, p[0] - 1, p[1], p[0] + 1, p[1]);
  }
}

/**
 * A woven rug on the floor.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 */
function rug(ctx, p) {
  const {r} = ctx;
  const a = r() * Math.PI;
  const d = [Math.cos(a) * 1.4, Math.sin(a) * 1.4];
  const n = [-Math.sin(a) * 0.8, Math.cos(a) * 0.8];
  const c = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([s, o]) => {
    const x = p[0] + d[0] * s + n[0] * o;
    const y = p[1] + d[1] * s + n[1] * o;
    return [x, groundAt(x, y) + 0.09, y];
  });
  quadT(ctx.m.t, c[0], c[1], c[2], c[3], 'rug', lin(RUGS[(r() * RUGS.length) | 0]), 0.95);
}

/**
 * A pelt with four legs and a tail, spread on the floor.
 * @param {!Object} ctx
 * @param {!Array<number>} p
 */
function pelt(ctx, p) {
  const {r} = ctx;
  const a = r() * TAU;
  const shape = [
    [0, 1.2],
    [0.25, 0.8],
    [0.8, 0.9],
    [0.5, 0.4],
    [0.55, -0.4],
    [0.85, -0.8],
    [0.3, -0.7],
    [0, -1.1],
    [-0.3, -0.7],
    [-0.85, -0.8],
    [-0.55, -0.4],
    [-0.5, 0.4],
    [-0.8, 0.9],
    [-0.25, 0.8],
  ];
  const tint = lin(FURS[(r() * FURS.length) | 0]);
  const pts = shape.map(([u, v]) => {
    const x = p[0] + Math.cos(a) * u - Math.sin(a) * v;
    const y = p[1] + Math.sin(a) * u + Math.cos(a) * v;
    return [x, groundAt(x, y) + 0.1, y];
  });
  const uvs = shape.map(([u, v]) => uvIn('fur', 0.5 + u / 2, 0.5 + v / 2.4));
  // fan from the middle so the concave outline stays whole
  const mid = [p[0], groundAt(p[0], p[1]) + 0.1, p[1]];
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    poly(ctx.m.t, [mid, pts[i], pts[j]], [uvIn('fur', 0.5, 0.5), uvs[i], uvs[j]], tint, 1);
  }
}
