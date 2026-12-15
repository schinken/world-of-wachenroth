import {clamp, groundAt} from '../../world.js';
import {WHITE, beam, lin, poly, quadT, rod} from '../house-mesh.js';
import {D, M, P, squareTo} from './frame.js';
import {boxH, face, uvH} from './geometry.js';

/**
 * Shading painted on walls: darker at the foot and under the eaves.
 * @param {number} foot Height of the foot of the wall in the scene.
 * @param {number} top Height of the eaves in the scene.
 * @return {function(!Array<number>): number}
 */
export const wallShade = (foot, top) => p =>
  clamp(0.74 + ((p[1] - foot) / 1.6) * 0.26, 0.74, 1) * (1 - 0.22 * clamp(p[1] - (top - 1), 0, 1));

/**
 * One storey of a wall from a to b (u, v; the outside to the right looking
 * from a to b, as in a ring running anticlockwise in u, v), plaster between
 * bays that each show a whole tile.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<!Array>} list [s0, s1, tile or null for a gap] along the
 *     wall, in order.
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} shade
 */
export function storey(m, F, a, b, z0, z1, list, tint, shade) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const du = (b[0] - a[0]) / len;
  const dv = (b[1] - a[1]) / len;
  const at = (s, z) => P(F, a[0] + du * s, a[1] + dv * s, z);
  const out = D(F, dv, -du);
  const plain = (s0, s1) =>
    s1 - s0 > 0.01 && face(m, [at(s0, z0), at(s1, z0), at(s1, z1), at(s0, z1)], out, 'plaster', 2, 2, tint, shade, at(0, z0));
  let s = 0;
  // in order along the wall, or the plaster between would run over windows
  for (const [r0, r1, tile] of [...list].sort((p, q) => p[0] - q[0])) {
    const b0 = Math.max(r0, s);
    const b1 = Math.min(r1, len);
    if (b1 - b0 < 0.3) {
      continue; // a bay that would not fit
    }
    plain(s, b0);
    if (tile) {
      const pts = [at(b0, z0), at(b1, z0), at(b1, z1), at(b0, z1)];
      poly(m, pts, [uvH(tile, 0, 0), uvH(tile, 1, 0), uvH(tile, 1, 1), uvH(tile, 0, 1)], tint, pts.map(shade));
    }
    if (tile === 'thWin' || tile === 'thWinBars') {
      // a sandstone sill and a cap standing out of the painted frame
      const mid = (b0 + b1) / 2;
      const ex = D(F, du * 0.74, dv * 0.74);
      const ez = [out[0] * 0.07, 0, out[2] * 0.07];
      for (const [t, h, k] of [
        [0.245, 0.05, 0.95],
        [0.875, 0.045, 1],
      ]) {
        const c = at(mid, z0 + (z1 - z0) * t);
        // its back stays 5 cm off the window, or the two would flicker
        boxH(
          m,
          [c[0] + ez[0] * 1.7, c[1], c[2] + ez[2] * 1.7],
          ex.map(v => v * k),
          [0, h, 0],
          ez,
          'sand',
          WHITE,
          1,
        );
      }
    }
    s = b1;
  }
  plain(s, len);
}

// Where the painted frame of a modern window sits in its tile: its share
// of the bay across, and the heights of its lintel and sill in the storey.
const FRAMED = {modWin: [0.71, 0.806, 0.15], modTall: [0.71, 0.956, 0.02]};

/**
 * Chunky timber lintels and sills over the painted modern windows of a
 * storey, standing out of the wall.
 * @param {!Object} m House atlas list.
 * @param {!Object} F
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<!Array>} list The storey's bays.
 */
export function frames(m, F, a, b, z0, z1, list) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const du = (b[0] - a[0]) / len;
  const dv = (b[1] - a[1]) / len;
  const at = (s, z, o) => P(F, a[0] + du * s + dv * o, a[1] + dv * s - du * o, z);
  const back = D(F, -dv, du);
  for (const [b0, b1, tile] of list) {
    const f = FRAMED[tile];
    if (!f) {
      continue;
    }
    const mid = (b0 + b1) / 2;
    const hw = ((b1 - b0) * f[0]) / 2 + 0.12;
    const zt = z0 + (z1 - z0) * f[1] + 0.06;
    beam(m, at(mid - hw - 0.1, zt, 0.1), at(mid + hw + 0.1, zt, 0.1), 0.24, 'woodDark', 1, back);
    if (f[2] > 0.05) {
      const zs = z0 + (z1 - z0) * f[2];
      beam(m, at(mid - hw, zs, 0.1), at(mid + hw, zs, 0.1), 0.16, 'woodLight', 1, back);
    }
  }
}

/**
 * Bays of width w round the given middles.
 * @param {!Array<number>} mids
 * @param {number} w
 * @param {?string} tile
 * @return {!Array<!Array>}
 */
export const bays = (mids, w, tile) => mids.map(c => [c - w / 2, c + w / 2, tile]);

/**
 * A stone plinth all round, from below the ground up to a height, in the
 * house atlas's stone like the other houses.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<!Array<number>>} ol Outline u, v, anticlockwise.
 * @param {number} top
 * @param {!Array<!Array<number>>=} gaps [edge, s0, s1] to leave open.
 */
export function plinthRound(m, F, ol, top, gaps = []) {
  const tint = lin('#c8c0b8');
  for (let i = 0; i < ol.length; i++) {
    const a = ol[i];
    const b = ol[(i + 1) % ol.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n = [d[1], -d[0]];
    const cuts = [[-0.1, -0.1], ...gaps.filter(g => g[0] === i).map(g => [g[1], g[2]]), [len + 0.1, len + 0.1]];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const s0 = cuts[k][1];
      const s1 = cuts[k + 1][0];
      for (let s = s0; s < s1 - 0.01; s += 3) {
        const e = Math.min(s1, s + 3);
        const at = (t, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o];
        const lo = Math.min(groundAt(...M(F, ...at(s, 0.4))), groundAt(...M(F, ...at(e, 0.4)))) - F.z - 0.4;
        const p = (t, z, o) => P(F, ...at(t, o), z);
        const h = top - lo;
        quadT(
          m,
          p(s, lo, 0.18),
          p(e, lo, 0.18),
          p(e, top, 0.1),
          p(s, top, 0.1),
          'plinth',
          tint,
          [0.65, 0.65, 0.9, 0.9],
          [0, 0, (e - s) / 6, Math.min(1, h)],
        );
        quadT(m, p(s, top, 0.1), p(e, top, 0.1), p(e, top, -0.02), p(s, top, -0.02), 'plinth', tint, 1, [0, 0.8, (e - s) / 6, 1]);
      }
    }
  }
}

/**
 * Dark timber posts at the outer corners and a beam round the house at a
 * height, as WoW frames its plastered houses.
 * @param {!Object} m
 * @param {!Object} F
 * @param {!Array<!Array<number>>} ol Outline u, v, anticlockwise.
 * @param {number} z0
 * @param {number} z1
 * @param {!Array<number>} beams Heights of beams round the house.
 */
export function timbers(m, F, ol, z0, z1, beams) {
  const n = ol.length;
  for (let i = 0; i < n; i++) {
    const a = ol[(i + n - 1) % n];
    const c = ol[i];
    const b = ol[(i + 1) % n];
    const turn = (c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0]);
    const len = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const d = [(b[0] - c[0]) / len, (b[1] - c[1]) / len];
    const o = [d[1], -d[0]];
    for (const z of beams) {
      beam(
        m,
        P(F, c[0] + o[0] * 0.1 - d[0] * 0.1, c[1] + o[1] * 0.1 - d[1] * 0.1, z),
        P(F, b[0] + o[0] * 0.1 + d[0] * 0.1, b[1] + o[1] * 0.1 + d[1] * 0.1, z),
        0.26,
        'woodDark',
        1,
        D(F, -o[0], -o[1]),
      );
    }
    if (turn <= 0) {
      continue;
    }
    // an outer corner: a post standing out of both walls
    const ip = [c[0] - a[0], c[1] - a[1]];
    const il = Math.hypot(...ip);
    const out = [o[0] + ip[0] / il, o[1] + ip[1] / il];
    rod(
      m,
      P(F, c[0] + out[0] * 0.08, c[1] + out[1] * 0.08, z0),
      P(F, c[0] + out[0] * 0.08, c[1] + out[1] * 0.08, z1),
      0.4,
      0.4,
      4,
      'woodDark',
      WHITE,
      1,
      squareTo(F),
    );
  }
}
