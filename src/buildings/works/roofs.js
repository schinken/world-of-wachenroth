import * as THREE from 'three';
import {pip} from '../../world.js';
import {WHITE, drum, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {at, bar, block, local, mapAt, vary} from '../village-kit.js';
import {angleOf} from './geometry.js';
import {BLUE} from './palette.js';

/**
 * A hall's roof in spans across its width, each a low gable with its ridge
 * along the hall: the height over a map point.
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e Eaves.
 * @param {number} rise
 * @param {number} n Spans.
 * @return {function(number, number): number}
 */
function spansZ(F, ext, e, rise, n) {
  const half = (ext[3] - ext[1]) / (2 * n);
  return (x, y) => {
    const t = Math.max(0, (local(F, x, y)[1] - ext[1]) / half);
    const f = t % 2;
    return e + rise * (f < 1 ? f : 2 - f);
  };
}

/**
 * Lays a roof over an outline in cells of a frame: cut at every bend of
 * the spans so each piece is flat, each cell the whole tile with its tint a
 * little varied, some sheets newer, some rusty.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {function(number, number): number} zAt
 * @param {!Array<number>} vs Where the spans bend, across.
 * @param {string} tile
 * @param {string} hex
 * @param {function(): number} r
 * @param {number} cell
 * @param {!Array<number>=} light A stretch along the hall, as parts of
 *     its length, where the sheets are new and light.
 */
export function roofCells(m, q, F, ext, zAt, vs, tile, hex, r, cell, light) {
  const ql = q.map(([x, y]) => local(F, x, y));
  const [u0, v0, u1, v1] = ext;
  const vl = [v0];
  const lines = [...vs, v1].filter(v => v > v0 + 0.05);
  for (const v of lines) {
    const last = vl.at(-1);
    const k = Math.max(1, Math.round((v - last) / cell));
    for (let i = 1; i <= k; i++) {
      vl.push(last + ((v - last) * i) / k);
    }
  }
  const nu = Math.max(1, Math.round((u1 - u0) / cell));
  for (let i = 0; i < nu; i++) {
    const ua = u0 + ((u1 - u0) * i) / nu;
    const ub = u0 + ((u1 - u0) * (i + 1)) / nu;
    for (let j = 0; j + 1 < vl.length; j++) {
      const va = vl[j];
      const vb = vl[j + 1];
      let piece = ql;
      for (const [k, c, sgn] of [
        [0, ua, 1],
        [0, ub, -1],
        [1, va, 1],
        [1, vb, -1],
      ]) {
        piece = clipLocal(piece, k, c, sgn);
        if (piece.length < 3) {
          break;
        }
      }
      if (piece.length < 3) {
        continue;
      }
      const roll = r();
      const f = ((ua + ub) / 2 - u0) / (u1 - u0);
      // now and then a newer sheet, or one gone rusty
      const tint =
        light && f > light[0] && f < light[1]
          ? vary('#e4e4e0', r, 0.06)
          : roll < 0.05
            ? lin(hex, 1.14)
            : roll < 0.08
              ? lin(hex).map((v, i) => v * [1.04, 0.94, 0.84][i])
              : vary(hex, r, 0.1);
      const contour = piece.map(([u, v]) => new THREE.Vector2(u, v));
      for (const tri of THREE.ShapeUtils.triangulateShape(contour, [])) {
        const pts = tri.map(k => piece[k]);
        poly(
          m,
          pts.map(([u, v]) => {
            const [x, y] = mapAt(F, u, v);
            return [x, zAt(x, y), y];
          }),
          pts.map(([u, v]) => uvIn(tile, (u - ua) / (ub - ua), (v - va) / (vb - va))),
          tint,
          0.95,
        );
      }
    }
  }
}

/**
 * Keeps the part of a local polygon where its coordinate k is on one side.
 * @param {!Array<!Array<number>>} pts
 * @param {number} k 0 for u, 1 for v.
 * @param {number} c
 * @param {number} sgn 1 keeps above c, -1 below.
 * @return {!Array<!Array<number>>}
 */
function clipLocal(pts, k, c, sgn) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const fa = (a[k] - c) * sgn;
    const fb = (b[k] - c) * sgn;
    if (fa >= 0) {
      out.push(a);
    }
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/**
 * Where a line v = c of a frame runs inside an outline: pairs of u.
 * @param {!Array<!Array<number>>} ql The outline in the frame.
 * @param {number} c
 * @return {!Array<!Array<number>>}
 */
function inside(ql, c) {
  const us = [];
  for (let i = 0; i < ql.length; i++) {
    const [ua, va] = ql[i];
    const [ub, vb] = ql[(i + 1) % ql.length];
    if ((va - c) * (vb - c) < 0) {
      us.push(ua + ((c - va) / (vb - va)) * (ub - ua));
    }
  }
  us.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < us.length; i += 2) {
    out.push([us[i], us[i + 1]]);
  }
  return out;
}

/**
 * A low box lying on a roof, following its slope: sides of one tile, a top
 * of another.
 * @param {!Object} m
 * @param {!Object} F
 * @param {function(number, number): number} zAt
 * @param {number} u
 * @param {number} v
 * @param {number} hu Half length along u.
 * @param {number} hv Half width along v.
 * @param {number} h
 * @param {string} side
 * @param {!Array<number>} sideTint
 * @param {string} top
 */
function roofBox(m, F, zAt, u, v, hu, hv, h, side, sideTint, top) {
  const C = [
    [u - hu, v - hv],
    [u + hu, v - hv],
    [u + hu, v + hv],
    [u - hu, v + hv],
  ].map(([a, b]) => {
    const [x, y] = mapAt(F, a, b);
    return [x, zAt(x, y), y];
  });
  const lo = c => [c[0], c[1] - 0.06, c[2]];
  const hi = c => [c[0], c[1] + h, c[2]];
  quadT(m, hi(C[0]), hi(C[1]), hi(C[2]), hi(C[3]), top, WHITE, 1);
  for (let i = 0; i < 4; i++) {
    const a = C[i];
    const b = C[(i + 1) % 4];
    quadT(m, lo(a), lo(b), hi(b), hi(a), side, sideTint, 0.8, [0, 0, 1, 0.3]);
  }
}

/**
 * Whether a frame rectangle lies inside an outline, with a margin.
 * @param {!Object} F
 * @param {!Array<number>} p Flat outline.
 * @param {number} u
 * @param {number} v
 * @param {number} hu
 * @param {number} hv
 * @return {boolean}
 */
function fits(F, p, u, v, hu, hv) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
    [0, 0],
  ].every(([a, b]) => pip(...mapAt(F, u + a * hu, v + b * hv), p));
}

/**
 * The roof of a hall and what stands on it: sheets in spans, ridge caps,
 * the gutters in the valleys, lanterns on the ridge or roof lights in rows,
 * vents, fans and a stack or two.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} F
 * @param {!Array<number>} ext
 * @param {number} e
 * @param {number} rise
 * @param {number} n Spans.
 * @param {!Object} w
 * @param {function(): number} r
 * @return {function(number, number): number} The roof's height.
 */
export function hallRoof(p, b, q, F, ext, e, rise, n, w, r) {
  const zAt = spansZ(F, ext, e, rise, n);
  const half = (ext[3] - ext[1]) / (2 * n);
  const vs = Array.from({length: 2 * n - 1}, (_, k) => ext[1] + half * (k + 1));
  const tile = w.roof === 'mem' ? 'roofMem' : 'roofFc';
  roofCells(p.main, q, F, ext, zAt, vs, tile, w.hex || '#b0b2b0', r, w.roof === 'mem' ? 6 : 8, w.light);
  const ql = q.map(([x, y]) => local(F, x, y));
  const grey = lin('#8a8c90');
  for (let k = 0; k < 2 * n - 1; k++) {
    const c = ext[1] + half * (k + 1);
    const ridge = k % 2 === 0;
    for (const [ua, ub] of inside(ql, c)) {
      if (ridge) {
        // the ridge cap
        rod(p.main, at(F, ua, c, e + rise + 0.04), at(F, ub, c, e + rise + 0.04), 0.4, 0.4, 3, 'iron', lin('#9a9c9e'), 1, Math.PI / 2);
      } else {
        // the valley gutter, dark and wet
        quadT(
          p.main,
          at(F, ua, c - 0.35, zAt(...mapAt(F, ua, c - 0.35)) + 0.07),
          at(F, ub, c - 0.35, zAt(...mapAt(F, ub, c - 0.35)) + 0.07),
          at(F, ub, c + 0.35, zAt(...mapAt(F, ub, c + 0.35)) + 0.07),
          at(F, ua, c + 0.35, zAt(...mapAt(F, ua, c + 0.35)) + 0.07),
          'dark',
          WHITE,
          0.8,
        );
      }
      if (ridge && w.lights === 'lantern') {
        lanterns(p, F, ua, ub, c, e + rise, w.n || 3);
      }
    }
  }
  if (w.lights === 'rows') {
    // roof lights down each slope, as dark squares in the aerial photo
    for (let k = 0; k < 2 * n; k++) {
      const v = ext[1] + half * (k + 0.5);
      for (let u = ext[0] + 5; u < ext[2] - 4; u += 6.5) {
        if (fits(F, b.p, u, v, 1.6, 1.8)) {
          roofBox(p.main, F, zAt, u, v, 1.2, 1.5, 0.3, 'iron', grey, 'roofLight');
        }
      }
    }
  }
  // on the big roofs: fans, vents, boxes of the air handling, stacks
  const area = b.a || 600;
  const things = Math.min(14, Math.floor(area / 450));
  for (let k = 0; k < things; k++) {
    const u = ext[0] + 3 + r() * (ext[2] - ext[0] - 6);
    const v = ext[1] + half * (Math.floor(r() * 2 * n) + 0.25 + r() * 0.5);
    if (!fits(F, b.p, u, v, 1.5, 1.5)) {
      continue;
    }
    const [x, y] = mapAt(F, u, v);
    const z = zAt(x, y);
    roofThing(p, x, y, z, k, angleOf(F), r);
  }
  return zAt;
}

/**
 * One thing on a roof by its number: a turning fan vent, a box of the air
 * handling, a riveted stack that steams, a mushroom vent.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} k
 * @param {number} a
 * @param {function(): number} r
 */
function roofThing(p, x, y, z, k, a, r) {
  switch (k % 4) {
    case 0:
      // a fan vent: a drum with a striped cap
      drum(p.main, [x, z - 0.1, y], 0.55, 0.55, 0.7, 8, 'iron', lin('#9a9ca2'));
      drum(p.main, [x, z + 0.6, y], 0.7, 0.2, 0.45, 8, 'iron', lin('#c8cacc'), 'white');
      drum(p.detail, [x, z + 0.3, y], 0.58, 0.58, 0.12, 8, 'ironBand', WHITE);
      break;
    case 1:
      // an air handling box with its fan grate on top
      block(p.main, x, y, z - 0.2, 1.4, 0.65, 0.8, a, 'iron', lin('#a8acb2'), 'grate');
      bar(
        p.detail,
        [x - Math.cos(a) * 1.4, z + 0.6, y - Math.sin(a) * 1.4],
        [x - Math.cos(a) * 3, z + 0.3, y - Math.sin(a) * 3],
        0.4,
        'iron',
        lin('#8a8c90'),
      );
      break;
    case 2:
      stack(p, x, y, z - 0.2, 3 + r() * 2.5);
      break;
    default:
      rod(p.main, [x, z - 0.1, y], [x, z + 0.9, y], 0.4, 0.4, 6, 'iron', lin('#7a7c82'));
      drum(p.main, [x, z + 0.9, y], 0.5, 0.05, 0.35, 6, 'iron', lin('#5a5c62'));
  }
}

/**
 * A riveted iron stack: brass bands, a cap, steam.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} z Foot.
 * @param {number} h
 */
export function stack(p, x, y, z, h) {
  rod(p.main, [x, z, y], [x, z + h, y], 0.8, 0.62, 8, 'iron', lin('#6a625c'));
  rod(p.main, [x, z + h, y], [x, z + h + 0.55, y], 1.0, 0.3, 8, 'iron', lin('#3a3634'));
  for (const f of [0.25, 0.6]) {
    rod(p.detail, [x, z + h * f, y], [x, z + h * f + 0.22, y], 0.86, 0.84, 8, 'brass');
  }
  p.steam.push([x, z + h + 0.6, y]);
}

/**
 * Ridge lanterns: long glazed prisms along a ridge, as on the north hall.
 * @param {!Object} p
 * @param {!Object} F
 * @param {number} ua
 * @param {number} ub
 * @param {number} v
 * @param {number} z Ridge height.
 * @param {number} n
 */
function lanterns(p, F, ua, ub, v, z, n) {
  const len = ub - ua;
  const each = (len * 0.62) / n;
  const gap = (len - each * n) / (n + 1);
  const hw = 1.6;
  const h = 0.9;
  for (let k = 0; k < n; k++) {
    const a = ua + gap * (k + 1) + each * k;
    const b = a + each;
    const pieces = Math.max(1, Math.round(each / 4));
    for (let i = 0; i < pieces; i++) {
      const s0 = a + (each * i) / pieces;
      const s1 = a + (each * (i + 1)) / pieces;
      for (const side of [-1, 1]) {
        const lo0 = at(F, s0, v + side * hw, z - 0.12);
        const lo1 = at(F, s1, v + side * hw, z - 0.12);
        const up0 = at(F, s0, v + side * hw, z + 0.35);
        const up1 = at(F, s1, v + side * hw, z + 0.35);
        const top0 = at(F, s0, v, z + h);
        const top1 = at(F, s1, v, z + h);
        // the upstand of iron, then the glazed slope
        quadT(p.main, lo0, lo1, up1, up0, 'iron', lin('#8a8c90'), 0.85, [0, 0, 1, 0.2]);
        quadT(p.main, up0, up1, top1, top0, 'glazing', WHITE, side < 0 ? 1 : 0.85);
      }
    }
    // the gable ends
    for (const s of [a, b]) {
      poly(
        p.main,
        [
          at(F, s, v - hw, z - 0.12),
          at(F, s, v + hw, z - 0.12),
          at(F, s, v + hw, z + 0.35),
          at(F, s, v, z + h),
          at(F, s, v - hw, z + 0.35),
        ],
        [0, 1, 1, 0.5, 0].map((t, i) => uvIn('iron', t, [0, 0, 0.3, 0.6, 0.3][i])),
        lin('#8a8c90'),
        0.8,
      );
    }
    rod(p.detail, at(F, a, v, z + h + 0.05), at(F, b, v, z + h + 0.05), 0.2, 0.2, 4, 'iron', lin(BLUE));
  }
}
