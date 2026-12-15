import {WHITE, drum, lin, rod} from '../house-mesh.js';
import {at3, cub, disc, foot, log, off, para, spacers} from './shapes.js';

/**
 * A stack of slabs on timbers: solid slabs or lattice girder slabs.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n
 * @param {number} L
 * @param {number} W
 * @param {boolean} lattice
 * @return {boolean}
 */
export function slabStack(ctx, x, y, a, n, L, W, lattice) {
  const part = ctx.placement.take(x, y, a, L, W);
  if (!part) {
    return false;
  }
  const z0 = foot(x, y, a, L, W);
  let z = z0;
  const tint = lin('#e0dcd4', 0.92 + ctx.r() * 0.1);
  for (let k = 0; k < n; k++) {
    const gap = k === 0 ? 0.14 : lattice ? 0.02 : 0.07;
    spacers(part.near, x, y, z, a, L, W * 0.9, gap);
    z += gap;
    const [px, py] = off(x, y, a, (ctx.r() - 0.5) * 0.12, (ctx.r() - 0.5) * 0.08);
    const t = lattice ? 0.07 : 0.18 + ctx.r() * 0.06;
    const top = lattice && k === n - 1 ? 'lattice' : 'conc';
    cub(part.near, px, py, z, a + (ctx.r() - 0.5) * 0.025, L * (0.96 + ctx.r() * 0.04), W, t, {
      side: 'conc',
      top,
      tint,
      st: [0, 0, 1, 0.08],
      et: [0, 0, 0.5, 0.08],
    });
    z += t;
    if (lattice) {
      // the girders stand up between the slabs
      cub(part.near, px, py, z, a, L * 0.94, W * 0.86, 0.16, {side: 'latticeGap', top: 'lattice', noTop: k < n - 1, et: [0, 0, 0.6, 1]});
      z += 0.16;
    }
  }
  cub(part.far, x, y, z0, a, L, W, z - z0, {
    side: 'stack',
    top: lattice ? 'lattice' : 'conc',
    st: [0, 0, Math.min(1, L / 2), Math.min(1, z - z0)],
    et: [0, 0, 0.6, Math.min(1, z - z0)],
  });
  return true;
}

/**
 * Wall panels or double walls leaning on both sides of an A-frame rack.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the rack.
 * @param {number} L
 * @return {boolean}
 */
export function aFrame(ctx, x, y, a, L) {
  const part = ctx.placement.take(x, y, a, L, 3.4);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, L, 3.4);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const H = 3.1;
  const iron = lin('#8a3a20');
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  for (const u of [-L / 2 + 0.2, 0, L / 2 - 0.2]) {
    for (const v of [-1.5, 1.5]) {
      rod(part.near, Q(u, v, 0), Q(u, 0, H), 0.14, 0.14, 4, 'iron', iron);
    }
    rod(part.near, Q(u, -1.5, 0.3), Q(u, 1.5, 0.3), 0.12, 0.12, 4, 'iron', iron);
  }
  rod(part.near, Q(-L / 2, 0, H), Q(L / 2, 0, H), 0.16, 0.16, 4, 'iron', iron);
  // the panels: thin, tall, leaning in
  for (const side of [-1, 1]) {
    const k = 1 + Math.floor(ctx.r() * 3);
    for (let i = 0; i < k; i++) {
      const out = 0.3 + i * 0.32;
      const h = 2.5 + ctx.r() * 0.6;
      const lean = (1.5 - out) / H;
      const len = L - 0.3 - ctx.r() * 0.8;
      const dw = ctx.r() < 0.5;
      const o = off(x, y, a, -len / 2, side * (out + 0.25));
      const T = dw ? 0.3 : 0.2;
      const U = [len * c, 0, len * s];
      const V = [s * side * lean * h, h, -c * side * lean * h];
      const W = [-s * side * T, 0, c * side * T];
      para(part.near, [o[0], g, o[1]], U, V, W, {
        side: 'conc',
        end: dw ? 'dwall' : 'conc',
        top: dw ? 'dwall' : 'conc',
        tint: lin('#e2ded6', 0.9 + ctx.r() * 0.12),
        et: [0, 0, 1, 1],
      });
    }
    const o = off(x, y, a, -L / 2 + 0.2, side * 0.5);
    para(
      part.far,
      [o[0], g, o[1]],
      [(L - 0.4) * c, 0, (L - 0.4) * s],
      [s * side * 0.35, 2.8, -c * side * 0.35],
      [-s * side * 0.8, 0, c * side * 0.8],
      {side: 'conc', tint: lin('#d8d4cc')},
    );
  }
  return true;
}

/**
 * Concrete pipes lying in a pyramid on wedges.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the pipes.
 * @param {number} rad
 * @param {number} rows
 * @return {boolean}
 */
export function pipes(ctx, x, y, a, rad, rows) {
  const len = 2.5;
  const W = rad * 2.1 * rows;
  const part = ctx.placement.take(x, y, a, len, W);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, len, W);
  const tint = lin('#dcd8d0', 0.92 + ctx.r() * 0.08);
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < rows - row; k++) {
      const v = (k - (rows - 1 - row) / 2) * rad * 2.05;
      const z = g + rad + row * rad * 1.75;
      log(part.near, at3(x, y, a, -len / 2, v, z), at3(x, y, a, len / 2, v, z), rad, 12, 'pipeSide', 'pipeEnd', tint);
    }
  }
  for (const u of [-len * 0.3, len * 0.3]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(part.near, px, py, g, a, 0.15, W, 0.12, {side: 'woodDark'});
  }
  cub(part.far, x, y, g, a, len, W * 0.9, rad * 1.7 * rows, {side: 'pipeSide', end: 'pipeEnd'});
  return true;
}

/**
 * Shaft rings standing, stacked, a cone on some.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} n
 * @return {boolean}
 */
export function shaft(ctx, x, y, rad, n) {
  const part = ctx.placement.take(x, y, 0, rad * 2.1, rad * 2.1);
  if (!part) {
    return false;
  }
  const z0 = foot(x, y, 0, rad * 2, rad * 2);
  let z = z0;
  const tint = lin('#dad6ce', 0.92 + ctx.r() * 0.08);
  for (let k = 0; k < n; k++) {
    const h = 0.5 + Math.floor(ctx.r() * 2) * 0.25;
    drum(part.near, [x, z, y], rad, rad, h, 14, 'pipeSide', tint);
    z += h;
  }
  if (ctx.r() < 0.5) {
    drum(part.near, [x, z, y], rad, rad * 0.55, 0.6, 14, 'pipeSide', tint);
    drum(part.near, [x, z + 0.6, y], rad * 0.55, rad * 0.5, 0.02, 14, 'pipeSide', tint, 'pipeEnd');
  } else {
    disc(part.near, [x, z, y], [rad, 0, 0], [0, 0, rad], 14, 'pipeEnd', tint);
  }
  drum(part.far, [x, z0, y], rad, rad, z - z0, 6, 'pipeSide');
  return true;
}

/**
 * A pallet and what is on it, stacked once or twice.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} kind foil, blocks, pavers, kerbs, sacks or empty.
 * @param {number} high
 * @param {!Array<number>=} tint
 * @return {boolean}
 */
export function pallet(ctx, x, y, a, kind, high, tint = WHITE) {
  const part = ctx.placement.take(x, y, a, 1.22, 1.02, {loose: kind === 'empty', gap: 0.02});
  if (!part) {
    return false;
  }
  let z = foot(x, y, a, 1.2, 1.0);
  const z0 = z;
  for (let k = 0; k < high; k++) {
    const da = (ctx.r() - 0.5) * 0.06;
    cub(part.near, x, y, z, a + da, 1.2, 1.0, 0.14, {side: 'pallet', top: 'planks', tt: [0, 0, 0.5, 0.5]});
    z += 0.14;
    switch (kind) {
      case 'foil':
        cub(part.near, x, y, z, a + da, 1.22, 1.02, 0.95, {side: 'foil', top: 'foilTop'});
        z += 0.95;
        break;
      case 'blocks':
        cub(part.near, x, y, z, a + da, 1.18, 0.98, 0.95, {side: 'blocks', top: 'blocksTop', tint: lin('#e4e0d8')});
        z += 0.95;
        break;
      case 'pavers':
        cub(part.near, x, y, z, a + da, 1.18, 0.98, 0.8, {side: 'pavers', top: 'paversTop', tint});
        z += 0.8;
        break;
      case 'kerbs':
        cub(part.near, x, y, z, a + da, 1.18, 0.9, 0.6, {
          side: 'kerb',
          end: 'conc',
          top: 'conc',
          tint: lin('#e0dcd4'),
          et: [0, 0, 0.4, 0.3],
        });
        z += 0.6;
        break;
      case 'sacks':
        cub(part.near, x, y, z, a + da, 1.15, 0.95, 0.7, {side: 'sacks', top: 'sacks'});
        z += 0.7;
        break;
      default: {
        const n = 3 + Math.floor(ctx.r() * 6);
        for (let i = 0; i < n; i++) {
          cub(part.near, x, y, z, a + (ctx.r() - 0.5) * 0.12, 1.2, 1.0, 0.14, {side: 'pallet', top: 'planks', tt: [0, 0, 0.5, 0.5]});
          z += 0.14;
        }
      }
    }
  }
  if (z - z0 > 1) {
    cub(part.far, x, y, z0, a, 1.2, 1.0, z - z0, {side: kind === 'foil' ? 'foil' : 'conc', tint});
  }
  return true;
}

/**
 * Precast stairs on timbers, one or two stacked.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Up the flight.
 * @return {boolean}
 */
export function stairs(ctx, x, y, a) {
  const n = 8;
  const run = 0.28;
  const rise = 0.18;
  const part = ctx.placement.take(x, y, a, n * run + 0.3, 1.3);
  if (!part) {
    return false;
  }
  let z = foot(x, y, a, n * run, 1.3);
  const tint = lin('#dcd8d0', 0.92 + ctx.r() * 0.08);
  const layers = 1 + Math.floor(ctx.r() * 2);
  for (let layer = 0; layer < layers; layer++) {
    spacers(part.near, x, y, z, a, n * run, 1.2, 0.12);
    z += 0.12;
    for (let k = 0; k < n; k++) {
      const [px, py] = off(x, y, a, (k + 0.5 - n / 2) * run, 0);
      cub(part.near, px, py, z, a, run, 1.2, 0.16 + (k + 1) * rise * 0.55, {
        side: 'conc',
        tint,
        st: [0, 0, 0.2, 0.4],
        et: [0, 0, 0.8, 0.4],
      });
    }
    z += 0.16 + n * rise * 0.55;
  }
  return true;
}

/**
 * An L-shaped garden wall element standing on its foot.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall.
 * @param {number} h
 * @return {boolean}
 */
export function lStone(ctx, x, y, a, h) {
  const part = ctx.placement.take(x, y, a, 1.0, 0.8, {gap: 0.01});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 1, 0.8);
  const tint = lin('#d4cfc4', 0.95 + ctx.r() * 0.08);
  const [fx, fy] = off(x, y, a, 0, 0.1);
  cub(part.near, fx, fy, g, a, 0.99, 0.7, 0.12, {side: 'conc', tint, st: [0, 0, 0.5, 0.1]});
  const [wx, wy] = off(x, y, a, 0, -0.2);
  cub(part.near, wx, wy, g, a, 0.99, 0.12, h, {side: 'conc', tint, st: [0, 0, 0.5, h / 2], et: [0, 0, 0.1, h / 2]});
  return true;
}

/**
 * A big interlocking concrete block, with its knobs on top.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} a
 * @param {!Array<number>} tint
 */
function legoBlock(m, x, y, z, a, tint) {
  cub(m, x, y, z, a, 1.6, 0.8, 0.8, {side: 'conc', tint, st: [0, 0, 1, 0.5], et: [0, 0, 0.5, 0.5]});
  for (const u of [-0.4, 0.4]) {
    const [px, py] = off(x, y, a, u, 0);
    drum(m, [px, z + 0.8, py], 0.22, 0.2, 0.1, 8, 'conc', tint, 'conc');
  }
}

/**
 * A wall of interlocking blocks between heaps.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n Blocks in a row.
 * @param {number} rows
 * @return {boolean}
 */
export function blockWall(ctx, x, y, a, n, rows) {
  if (!ctx.placement.take(x, y, a, n * 1.6, 0.9)) {
    return false;
  }
  const g = foot(x, y, a, n * 1.6, 0.8);
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < n - (j % 2); k++) {
      const [px, py] = off(x, y, a, (k - (n - 1) / 2 + (j % 2) * 0.5) * 1.6, 0);
      legoBlock(ctx.main, px, py, g + j * 0.8, a + (ctx.r() - 0.5) * 0.02, lin('#d6d2c8', 0.9 + ctx.r() * 0.12));
    }
  }
  return true;
}
