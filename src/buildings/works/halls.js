import {pip} from '../../world.js';
import {WHITE, lin, rod} from '../house-mesh.js';
import {bar, block, extent, flat, frame, groundRange, mapAt} from '../village-kit.js';
import {angleOf, band, boxOn, centre, edgeOf, face, facingEdge, longestDir, outline, signOn} from './geometry.js';
import {BLUE, CREAM, IRON} from './palette.js';
import {hallRoof, roofCells} from './roofs.js';
import {farShell, hallWalls} from './walls.js';

/**
 * A hall of the works: precast walls round its outline, a roof in spans
 * (gables across, a flat roof behind a parapet for the plain ones), signs.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 * @param {number} gateNo
 * @return {number} The next gate number.
 */
export function hall(p, b, w, r, ctx, gateNo) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const base = hi;
  const big = b.a > 600;
  const F = frame(...centre(q), b.dir !== undefined ? b.dir : longestDir(q));
  const ext = extent(F, q);
  const width = ext[3] - ext[1];
  const n = w.spans || (big ? Math.max(1, Math.round(width / 21)) : 1);
  const pitched = b.r === 'g' || b.r === 'p';
  const rise = pitched ? Math.max(0.5, b.t || 1) * (n > 1 ? 0.9 : 1) : big ? 0.9 : 0.4;
  const h = Math.max(2.4, b.h || 4);
  const e = base + (pitched ? h - rise * 0.5 : h - 0.6);
  const half = width / (2 * n);
  const vs = Array.from({length: 2 * n - 1}, (_, k) => ext[1] + half * (k + 1));
  const zAt = hallRoof(p, b, q, F, ext, e, rise, n, w, r);
  // pitched: the walls follow the roof; plain: a parapet hides it
  const parapet = !pitched;
  const zp = e + rise + 0.55;
  const top = parapet ? () => zp : zAt;
  farShell(p.inner, q, base, top, '#e8e4da');
  roofCells(p.inner, q, F, ext, zAt, vs, w.roof === 'mem' ? 'roofMem' : 'roofFc', w.hex || '#b0b2b0', r, 24);
  gateNo = hallWalls(p, q, base, top, parapet ? null : {F, vs}, {
    big,
    wallHex: w.wall || (big ? '#f2ede2' : '#e2dccc'),
    plinth: big ? Math.min(2.6, (e - base) * 0.3) : Math.min(1.2, (e - base) * 0.3),
    ribbon: big && e - base > 6.5 ? e - 2.6 : null,
    gates: big || b.a > 150,
    keepDoor: ctx.keepDoor,
    gateNo,
  });
  if (parapet) {
    parapetInside(p, q, e + rise * 0.5, zp);
  }
  if (w.sign) {
    const E = facingEdge(q, w.sign);
    const sw = Math.min(18, E.len - 6);
    const zs = e - 1.8;
    signOn(p.main, E, E.len / 2 + 2.6, zs, sw, sw / 6.4, 'signWorks');
    signOn(p.main, E, E.len / 2 - sw / 2 - 1.2, zs, 3.6, 2.7, 'kr');
  }
  if (w.logo) {
    const E = facingEdge(q, w.logo);
    signOn(p.main, E, E.len / 2, e - 3.2, 5.6, 4.9, 'krWord');
  }
  ctx.own(b, zp);
  return gateNo;
}

/**
 * The inside of a parapet seen from above: a dark iron face, a light coping.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} z0
 * @param {number} z1
 */
function parapetInside(p, q, z0, z1) {
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    band(p.main, E, 0, E.len, z0, z1, -0.3, 'ironBand', lin('#9a9ca4'), 8);
  }
}

/**
 * A higher block of the batching plant on the hall's roof: cream cladding
 * with a ribbon of windows, the blue fascia, a gravel roof behind it, the
 * air handling and a dust filter on top.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} h
 * @param {function(): number} r
 * @param {number=} from Where its walls start, over the ground.
 */
export function plantBlock(p, q, h, r, from = 7.4) {
  const [, hi] = groundRange(q);
  const z = hi + h;
  const z0 = hi + from;
  farShell(p.inner, q, z0, () => z, CREAM, 'tclad');
  flat(p.inner, q, z - 0.3, 'gravel', '#b4ab98', r, 12, 0.95);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const n = Math.max(1, Math.round(E.len / 4));
    for (let k = 0; k < n; k++) {
      const a = (E.len * k) / n;
      const b = (E.len * (k + 1)) / n;
      face(p.main, E, a, b, [z0, z - 2.6, z0, z - 2.6], 0, 'tclad', lin(CREAM), [0, 1, 0, 0.6, 0, 0.6]);
      face(p.main, E, a, b, [z - 2.6, z - 1.4, z - 2.6, z - 1.4], 0, 'ribbon', WHITE, [0, 1, 0, 1, 0, 1]);
      face(p.main, E, a, b, [z - 1.4, z, z - 1.4, z], 0, 'tclad', lin(CREAM), [0, 1, 0.6, 0.8, 0.6, 0.8]);
    }
    face(p.main, E, 0, E.len + 0.3, [z - 0.6, z + 0.25, z - 0.6, z + 0.25], 0.3, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
    band(p.main, E, 0, E.len, z - 0.35, z + 0.25, -0.25, 'ironBand', lin('#a0a2a8'), 8);
    boxOn(p.main, E, 0, 0.3, 0.3, z0, z + 0.25, 'iron', lin(BLUE));
  }
  flat(p.main, q, z - 0.3, 'gravel', '#b4ab98', r, 6, 0.95);
  const [cx, cy] = centre(q);
  const F = frame(cx, cy, longestDir(q));
  block(p.main, cx, cy, z - 0.35, 1.8, 0.8, 1.1, angleOf(F), 'iron', lin('#b0b4ba'), 'grate');
  // a dust filter: a riveted box on legs, its brass vent and steam
  const [fx, fy] = mapAt(F, 3, 0);
  if (pip(fx, fy, q.flat())) {
    block(p.main, fx, fy, z + 0.6, 0.9, 0.9, 0.9, angleOf(F), 'iron', lin('#8a8e98'), 'iron');
    for (const [a, c] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const [lx, ly] = mapAt(F, 3 + a * 0.8, c * 0.8);
      bar(p.detail, [lx, z - 0.3, ly], [lx, z + 0.7, ly], 0.12, 'iron', lin(IRON));
    }
    rod(p.main, [fx, z + 2.4, fy], [fx, z + 3.6, fy], 0.5, 0.36, 8, 'brass');
    p.steam.push([fx, z + 3.7, fy]);
  }
}
