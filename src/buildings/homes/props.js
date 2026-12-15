import {groundAt} from '../../world.js';
import {WHITE, curve, drum, flame, lin, pole, quadT, rod, spike} from '../house-mesh.js';
import {M, P} from './frame.js';
import {UP} from './geometry.js';

/**
 * A tall red Horde war banner on a pole with a cross bar.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} sgn Which side, for the sign on the cloth.
 */
export function warBanner(m, F, u, v, sgn) {
  const g = groundAt(...M(F, u, v)) - F.z;
  const top = P(F, u, v, g + 5.6);
  pole(m, P(F, u, v, g - 0.3), top, 0.16, 'woodDark');
  spike(m, top, UP, 0.6, 0.14);
  const bar = 4.9 + g;
  pole(m, P(F, u - 0.75, v, bar), P(F, u + 0.75, v, bar), 0.1, 'woodDark');
  for (const s of [-1, 1]) {
    curve(m, P(F, u + s * 0.7, v, bar), P(F, u + s * 0.95, v, bar + 0.2), P(F, u + s * 0.95, v, bar + 0.55), 0.08, 'bone', 3);
  }
  quadT(
    m,
    P(F, u - 0.62, v - 0.08, bar - 2.6),
    P(F, u + 0.62, v - 0.08, bar - 2.6),
    P(F, u + 0.62, v - 0.08, bar - 0.05),
    P(F, u - 0.62, v - 0.08, bar - 0.05),
    sgn < 0 ? 'bannerSkull' : 'bannerAxes',
    lin('#b02018'),
    1,
    [0, 0.1, 1, 1],
  );
}

/**
 * An iron fire bowl on three legs, burning.
 * @param {!Object} K
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
export function fireBowl(K, F, u, v) {
  const c = P(F, u, v, groundAt(...M(F, u, v)) - F.z);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    rod(
      K.tLow,
      [c[0] + Math.cos(a) * 0.32, c[1] - 0.1, c[2] + Math.sin(a) * 0.32],
      [c[0] + Math.cos(a) * 0.12, c[1] + 0.85, c[2] + Math.sin(a) * 0.12],
      0.06,
      0.05,
      4,
      'iron',
    );
  }
  drum(K.tLow, [c[0], c[1] + 0.8, c[2]], 0.18, 0.42, 0.28, 8, 'iron', WHITE, 'dark');
  flame(K.tDet, [c[0], c[1] + 0.95, c[2]], 0.28);
}
