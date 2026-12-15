import {groundAt} from '../../world.js';
import {WHITE, lin, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {at, bar, block, flat, frame, gable, groundRange, outline, sign, vary, wall} from '../village-kit.js';
import {playground} from './playground.js';
import {along, edge, facing, keepDoor, onGround, own, plinth, shed} from './site.js';

// The gables of the Kita from its LoD2 roof: centre, length along the ridge,
// width, ridge direction in degrees.
const KIGA_GABLES = [
  [1452.05, 760.35, 8.5, 8.0, 90],
  [1438.85, 762.55, 7.9, 7.8, 90],
  [1450.95, 745.3, 9.1, 7.9, 0],
  [1425.65, 755.5, 10.0, 8.0, 0],
  [1422.05, 744.2, 7.6, 7.4, 90],
];

const KIGA_YELLOW = '#f2d68a';

const SHINGLE = '#7a4a32';

/**
 * Kita Villa Kunterbunt: a yellow bungalow (walls 3.2 m) under a flat roof
 * rimmed with brown shingles, five shingled gables rising to 6 m, the
 * entrance with bright letters towards the garden, a bug hotel, a picket
 * fence and a playground.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed building.
 * @param {!Array<!Object>} sheds
 */
export function buildKiga(s, r, b, sheds) {
  if (!b) {
    return;
  }
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const base = hi + 0.1;
  const z = base + 3.2;
  const front = facing(q, [1430, 785], 6);
  for (let i = 0; i < q.length; i++) {
    const E = edge(q, i);
    const cols = Math.max(1, Math.round(E.len / 2.4));
    const dc = i === front ? Math.floor(cols / 2) : -1;
    wall(
      s.main,
      q[i],
      q[(i + 1) % q.length],
      lo - 0.3,
      z,
      z,
      E.len / cols,
      z - lo + 0.3,
      c => {
        if (c === dc) {
          return 'doorGlass';
        }
        return (c + i) % 3 === 2 || E.len < 3 ? 'plaster' : c % 2 ? 'winKids' : 'winWhite';
      },
      lin(KIGA_YELLOW),
    );
    // a shingled skirt round the flat roof, leaning out; ends overlap to
    // close the corners
    const nk = Math.max(1, Math.round(E.len / 2.5));
    for (let k = 0; k < nk; k++) {
      const e0 = k === 0 ? -0.45 : (E.len * k) / nk;
      const e1 = k === nk - 1 ? E.len + 0.45 : (E.len * (k + 1)) / nk;
      quadT(
        s.main,
        along(E, e0, 0.45, z - 0.15),
        along(E, e1, 0.45, z - 0.15),
        along(E, e1, 0, z + 0.75),
        along(E, e0, 0, z + 0.75),
        'shingle',
        vary(SHINGLE, r),
        [0.8, 0.8, 1, 1],
        [0, 0, 1, 0.4],
      );
    }
    if (i === front) {
      const mid = ((dc + 0.5) * E.len) / cols;
      sign(s.main, along(E, mid, 0.55, z + 0.3), E.n, 6.4, 0.8, 'signKiga', 0.1);
      keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
      bugHotel(s.detail, onGround(E, mid - 3.2, 2.2), Math.atan2(E.n[1], E.n[0]), r);
      bunting(s.detail, along(E, 0.5, 0.5, z + 0.1), along(E, E.len - 0.5, 0.5, z + 0.1), 0.8);
    }
  }
  plinth(s.main, q, base + 0.45, '#c8beb0');
  for (const [x, y] of q) {
    bar(s.main, [x, groundAt(x, y) - 0.2, y], [x, z + 0.1, y], 0.32, 'woodDark');
  }
  flat(s.main, q, z + 0.7, 'roofSheet', '#6a625a', r, 4, 0.8);
  for (const [cx, cy, len, wid, deg] of KIGA_GABLES) {
    const F = frame(cx, cy, deg);
    const ext = [-len / 2, -wid / 2, len / 2, wid / 2];
    const G = gable(s.main, F, ext, z + 0.5, 2.3, 0.45, 'shingle', SHINGLE, r, {cell: 2.4});
    // gable ends in plaster under the shingles
    for (const [u, side] of [
      [ext[0], -1],
      [ext[2], 1],
    ]) {
      const a = at(F, u, ext[1], z + 0.4);
      const c = at(F, u, ext[3], z + 0.4);
      const t = at(F, u, 0, z + 2.7);
      poly(
        s.main,
        side < 0 ? [a, c, t] : [c, a, t],
        [uvIn('plaster', 0, 0), uvIn('plaster', 1, 0), uvIn('plaster', 0.5, 0.9)],
        lin(KIGA_YELLOW),
        0.92,
      );
    }
    bar(s.main, [G.R0[0], G.R0[1] + 0.08, G.R0[2]], [G.R1[0], G.R1[1] + 0.08, G.R1[2]], 0.22, 'woodDark');
    for (const [p, c] of [
      [G.E[0], G.R0],
      [G.E[3], G.R0],
      [G.E[1], G.R1],
      [G.E[2], G.R1],
    ]) {
      bar(s.main, [p[0], p[1] + 0.1, p[2]], [c[0], c[1] + 0.12, c[2]], 0.2, 'wood');
    }
  }
  block(s.main, 1431.5, 754.8, z, 0.4, 1.8, 0.4, 0, 'brick');
  own(s, b, z + 2.8);
  for (const o of sheds) {
    shed(s, o, r, '#c89868', 'planks', '#8a6a48', 'planks');
  }
  playground(s, r);
}

/**
 * A bug hotel on two posts with a little roof, like the one at the Kita's
 * door: logs and cones in a box.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} a Which way it looks.
 * @param {function(): number} r
 */
function bugHotel(m, p, a, r) {
  const side = a + Math.PI / 2;
  const c = Math.cos(side);
  const sn = Math.sin(side);
  for (const k of [-0.45, 0.45]) {
    bar(m, [p[0] + c * k, p[1] - 0.2, p[2] + sn * k], [p[0] + c * k, p[1] + 1.9, p[2] + sn * k], 0.12, 'woodLight');
  }
  block(m, p[0], p[2], p[1] + 0.9, 0.5, 0.45, 0.2, side, 'crate', WHITE, 'woodLight');
  block(m, p[0], p[2], p[1] + 0.95, 0.42, 0.38, 0.22, side, 'barrelTop', WHITE, 'woodLight');
  gable(m, frame(p[0], p[2], (side * 180) / Math.PI), [-0.6, -0.3, 0.6, 0.3], p[1] + 1.85, 0.35, 0.08, 'slate', '#8a96a8', r, {cell: 1.2});
}

/**
 * Bunting: little flags of every colour on a sagging line.
 * @param {!Object} m
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} sag
 */
function bunting(m, a, b, sag) {
  const colors = ['#e83a8a', '#f0c020', '#3aa0e0', '#3ac04a', '#e8602a', '#8a3ad0'];
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(3, Math.round(len / 0.55));
  const P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t];
  const uv = [uvIn('cloth', 0, 1), uvIn('cloth', 1, 1), uvIn('cloth', 0.5, 0)];
  for (let k = 0; k < n; k++) {
    const tip = P((k + 0.35) / n);
    tip[1] -= 0.38;
    poly(m, [P(k / n), P((k + 0.7) / n), tip], uv, lin(colors[k % colors.length]), 1);
    rod(m, P(k / n), P((k + 1) / n), 0.02, 0.02, 3, 'dark');
  }
}
