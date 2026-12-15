import {WHITE, drum, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {BLUE, YELLOW, at3, cub, foot, log, off, para, spacers} from './shapes.js';

/**
 * A bundle of reinforcing bars on two timbers, or a cage of them.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {boolean} cage
 * @return {boolean}
 */
export function rebar(ctx, x, y, a, L, cage) {
  const W = cage ? 0.7 : 0.6;
  const part = ctx.placement.take(x, y, a, L, W + 0.3, {gap: 0});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, L, W);
  spacers(part.near, x, y, g, a, L, W + 0.2, 0.12);
  const z = g + 0.12;
  if (!cage) {
    for (let k = 0; k < 9; k++) {
      const v = ((k % 4) - 1.5) * 0.09 + (ctx.r() - 0.5) * 0.04;
      const h = Math.floor(k / 4) * 0.07 + 0.04;
      rod(
        part.near,
        at3(x, y, a, -L / 2 + ctx.r() * 0.2, v, z + h),
        at3(x, y, a, L / 2 - ctx.r() * 0.2, v * 1.2, z + h + (ctx.r() - 0.5) * 0.05),
        0.04,
        0.04,
        3,
        'rebar',
      );
    }
    return true;
  }
  const H = 0.6;
  for (const [v, h] of [
    [-W / 2, 0],
    [W / 2, 0],
    [-W / 2, H],
    [W / 2, H],
    [0, H],
    [0, 0],
  ]) {
    rod(part.near, at3(x, y, a, -L / 2, v, z + h), at3(x, y, a, L / 2, v, z + h), 0.04, 0.04, 3, 'rebar');
  }
  for (let u = -L / 2 + 0.15; u <= L / 2; u += 0.45) {
    const Q = (v, h) => at3(x, y, a, u, v, z + h);
    for (const [p, q] of [
      [Q(-W / 2, 0), Q(W / 2, 0)],
      [Q(W / 2, 0), Q(W / 2, H)],
      [Q(W / 2, H), Q(-W / 2, H)],
      [Q(-W / 2, H), Q(-W / 2, 0)],
    ]) {
      rod(part.near, p, q, 0.025, 0.025, 3, 'rebar');
    }
  }
  return true;
}

/**
 * A stack of welded mesh mats on timbers.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
export function mats(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 5, 2.2);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 5, 2.2);
  spacers(part.near, x, y, g, a, 5, 2, 0.12);
  const h = 0.3 + ctx.r() * 0.4;
  cub(part.near, x, y, g + 0.12, a, 5, 2.15, h, {side: 'mat', top: 'mat', st: [0, 0, 1, h], et: [0, 0, 0.5, h]});
  return true;
}

/**
 * A rusty steel mould: an open box with ribs, oiled inside, lifting eyes
 * at the corners.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} L
 * @param {number} W
 * @param {number} H
 * @return {boolean}
 */
export function mould(ctx, x, y, a, L, W, H) {
  const part = ctx.placement.take(x, y, a, L, W);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, L, W);
  const k = {
    side: 'rust',
    st: [0, 0, Math.min(1, L / 3), Math.min(1, H / 2)],
    et: [0, 0, Math.min(1, W / 3), Math.min(1, H / 2)],
    noTop: true,
  };
  cub(part.near, x, y, g, a, L, W, H, k);
  // the inside, a little in, and its oily floor
  cub(part.near, x, y, g + 0.25, a, L - 0.24, W - 0.24, H - 0.25, {...k, tint: lin('#8a7a6a')});
  cub(part.near, x, y, g + 0.25, a, L - 0.24, W - 0.24, 0.01, {side: 'rust', top: 'rust', tint: lin('#5a4a3a')});
  for (const [u, v, l, w] of [
    [0, W / 2 - 0.06, L, 0.12],
    [0, -W / 2 + 0.06, L, 0.12],
    [L / 2 - 0.06, 0, 0.12, W],
    [-L / 2 + 0.06, 0, 0.12, W],
  ]) {
    const [px, py] = off(x, y, a, u, v);
    cub(part.near, px, py, g + H, a, l, w, 0.06, {side: 'rust', top: 'iron'});
  }
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const p = at3(x, y, a, (u * L) / 2.2, (v * W) / 2.2, g + H);
    rod(part.near, p, [p[0], p[1] + 0.25, p[2]], 0.12, 0.08, 4, 'iron');
  }
  cub(part.far, x, y, g, a, L, W, H, {side: 'rust', top: 'rust'});
  return true;
}

/**
 * An IBC tank of form oil in its cage, on a steel pallet.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
export function ibc(ctx, x, y, a) {
  const part = ctx.placement.take(x, y, a, 1.2, 1.0, {gap: 0.02});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 1.2, 1.0);
  cub(part.near, x, y, g, a, 1.2, 1.0, 0.15, {side: 'iron'});
  cub(part.near, x, y, g + 0.15, a, 1.2, 1.0, 1.0, {side: 'ibc', top: 'ibc', tt: [0.1, 0.1, 0.9, 0.9]});
  drum(part.near, [x, g + 1.15, y], 0.14, 0.14, 0.06, 8, 'plastic', lin(BLUE), 'plastic');
  return true;
}

/**
 * Steel drums standing in a cluster.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} n
 */
export function barrels(ctx, x, y, n) {
  const colors = [BLUE, '#c8401c', '#3a3c44', '#2a7a3a', YELLOW];
  for (let i = 0; i < n; i++) {
    const px = x + (i % 3) * 0.7 + (ctx.r() - 0.5) * 0.1;
    const py = y + Math.floor(i / 3) * 0.7 + (ctx.r() - 0.5) * 0.1;
    const part = ctx.placement.take(px, py, 0, 0.62, 0.62, {gap: 0.02});
    if (!part) {
      continue;
    }
    drum(
      part.near,
      [px, foot(px, py, 0, 0.6, 0.6), py],
      0.3,
      0.3,
      0.9,
      10,
      'barrel',
      lin(colors[Math.floor(ctx.r() * colors.length)]),
      'barrelTop',
    );
  }
}

/**
 * A cable drum standing on its rims.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a The axle's direction.
 * @param {number} rad
 * @return {boolean}
 */
export function cableDrum(ctx, x, y, a, rad) {
  const part = ctx.placement.take(x, y, a, 1.0, rad * 2);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 1, rad * 2);
  log(part.near, at3(x, y, a, -0.4, 0, g + rad), at3(x, y, a, 0.4, 0, g + rad), rad * 0.8, 12, 'cable', 'cable');
  for (const u of [-0.45, 0.45]) {
    log(part.near, at3(x, y, a, u - 0.04, 0, g + rad), at3(x, y, a, u + 0.04, 0, g + rad), rad, 12, 'planks', 'cableEnd');
  }
  return true;
}

/**
 * A skip: sloping ends, ribbed sides to tint, lugs, a load of rubble,
 * sand or scrap.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {string} hex
 * @param {string} load
 * @return {boolean}
 */
export function skip(ctx, x, y, a, hex, load) {
  const part = ctx.placement.take(x, y, a, 4.2, 2.0);
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, 4.2, 2.0);
  const tint = lin(hex);
  const H = 1.4;
  const Q = (u, v, h) => at3(x, y, a, u, v, g + h);
  const b = 1.4;
  const t = 2.05;
  for (const v of [-0.9, 0.9]) {
    poly(
      part.near,
      [Q(-b, v, 0.1), Q(b, v, 0.1), Q(t, v, H), Q(-t, v, H)],
      [uvIn('corr', 0.15, 0), uvIn('corr', 0.85, 0), uvIn('corr', 1, 1), uvIn('corr', 0, 1)],
      tint,
      0.84,
    );
  }
  for (const u of [-1, 1]) {
    quadT(part.near, Q(u * b, -0.9, 0.1), Q(u * b, 0.9, 0.1), Q(u * t, 0.9, H), Q(u * t, -0.9, H), 'steel', tint, 0.74);
  }
  quadT(part.near, Q(-b, -0.9, 0.1), Q(b, -0.9, 0.1), Q(b, 0.9, 0.1), Q(-b, 0.9, 0.1), 'rust', WHITE, 0.6);
  for (const u of [-b, b]) {
    const [px, py] = off(x, y, a, u, 0);
    cub(part.near, px, py, g, a + Math.PI / 2, 2.0, 0.16, 0.12, {side: 'iron'});
  }
  for (const v of [-1, 1]) {
    for (const u of [-0.9, 0.9]) {
      rod(part.near, Q(u, v, 0.9), Q(u, v, 1.15), 0.16, 0.16, 6, 'iron');
    }
  }
  const fill = (h, tile, k) =>
    quadT(part.near, Q(-1.9, -0.85, H - h), Q(1.9, -0.85, H - h), Q(1.9, 0.85, H - h), Q(-1.9, 0.85, H - h), tile, k);
  switch (load) {
    case 'rubble':
      fill(0.25, 'rubble', WHITE);
      for (let k = 0; k < 5; k++) {
        const [px, py] = off(x, y, a, (ctx.r() - 0.5) * 3, (ctx.r() - 0.5) * 1.2);
        cub(part.near, px, py, g + H - 0.3, ctx.r() * 3, 0.4 + ctx.r() * 0.6, 0.3 + ctx.r() * 0.4, 0.25 + ctx.r() * 0.3, {
          side: 'conc',
          tint: lin('#c8c4bc'),
        });
      }
      break;
    case 'scrap':
      fill(0.4, 'rust', WHITE);
      for (let k = 0; k < 7; k++) {
        rod(
          part.near,
          Q((ctx.r() - 0.5) * 3.4, (ctx.r() - 0.5) * 1.4, H - 0.3),
          Q((ctx.r() - 0.5) * 3.4, (ctx.r() - 0.5) * 1.4, H + 0.1 + ctx.r() * 0.4),
          0.05,
          0.05,
          3,
          'rebar',
        );
      }
      break;
    default:
      fill(0.2, 'heap', lin('#c8a878'));
  }
  cub(part.far, x, y, g, a, 3.6, 1.8, H, {side: 'steel', tint});
  return true;
}

/**
 * Stacked formwork panels, face up and face down, frames to tint.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {number} n
 * @return {boolean}
 */
export function formStack(ctx, x, y, a, n) {
  const part = ctx.placement.take(x, y, a, 2.7, 1.35);
  if (!part) {
    return false;
  }
  let z = foot(x, y, a, 2.7, 1.35);
  const z0 = z;
  spacers(part.near, x, y, z, a, 2.7, 1.2, 0.1);
  z += 0.1;
  const tint = lin(ctx.r() < 0.7 ? YELLOW : '#c83a1c');
  for (let k = 0; k < n; k++) {
    const [px, py] = off(x, y, a, (ctx.r() - 0.5) * 0.1, (ctx.r() - 0.5) * 0.08);
    cub(part.near, px, py, z, a + (ctx.r() - 0.5) * 0.03, 2.7, 1.35, 0.12, {
      side: 'formBack',
      top: k % 2 ? 'formBack' : 'formFace',
      tint,
      st: [0, 0, 1, 0.06],
      et: [0, 0, 0.5, 0.06],
    });
    z += 0.12;
  }
  cub(part.far, x, y, z0, a, 2.7, 1.35, z - z0, {side: 'formBack', top: 'formFace', tint});
  return true;
}

/**
 * Formwork panels leaning against a wall.
 * @param {!Object} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the wall; the panels lean towards -v.
 * @param {number} n
 * @return {boolean}
 */
export function formLean(ctx, x, y, a, n) {
  const part = ctx.placement.take(x, y, a, n * 1.0 + 0.4, 1.2, {wall: 0.15});
  if (!part) {
    return false;
  }
  const g = foot(x, y, a, n, 1.2);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const tint = lin(YELLOW);
  for (let k = 0; k < n; k++) {
    const u = (k - (n - 1) / 2) * 0.95;
    const o = off(x, y, a, u - 0.45, 0.5 - k * 0.03);
    para(part.near, [o[0], g, o[1]], [0.9 * c, 0, 0.9 * s], [s * 0.45, 2.7, -c * 0.45], [-s * 0.12, 0, c * 0.12], {
      side: k % 2 ? 'formFace' : 'formBack',
      tint,
      et: [0, 0, 0.05, 1],
    });
  }
  return true;
}
