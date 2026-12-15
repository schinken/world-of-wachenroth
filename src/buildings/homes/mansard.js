import {clamp} from '../../world.js';
import {WHITE, beam, drum, lin, poly, quadT, rod} from '../house-mesh.js';
import {D, P} from './frame.js';
import {WALL_TH, cap, face, quadH, uvH} from './geometry.js';
import {TH, TH_AXES, TH_U1} from './townhall-plan.js';

/**
 * The red mansard roof: steep slopes kicking out over the cornice, a dark
 * band where it breaks, the hipped top, dormers, the arched gable over the
 * middle axis, hip and ridge tiles, the weather vane and the siren.
 * @param {!Object} K
 * @param {!Object} F
 */
export function mansard(K, F) {
  const {L, D: DD, eave, brk, inset: i, ridge, r0, r1} = TH;
  const m = K.up;
  const roofShade = p => 0.78 + 0.22 * clamp((p[1] - F.z - eave) / (ridge - eave), 0, 1);
  // corners of the eaves, of the break and of the ridge, anticlockwise
  const E = [
    [0, 0],
    [L, 0],
    [L, DD],
    [0, DD],
  ];
  const B = [
    [i, i],
    [L - i, i],
    [L - i, DD - i],
    [i, DD - i],
  ];
  const R = [
    [r0, DD / 2],
    [r1, DD / 2],
    [r1, DD / 2],
    [r0, DD / 2],
  ];
  const k = 0.55;
  const out = [
    [-k, -k],
    [k, -k],
    [k, k],
    [-k, k],
  ];
  const o = 0.3;
  const bo = [
    [i - o, i - o],
    [L - i + o, i - o],
    [L - i + o, DD - i + o],
    [i - o, DD - i + o],
  ];
  const zb = brk - o * 0.6;
  const org = P(F, 0, 0, eave);
  for (let s = 0; s < 4; s++) {
    const t = (s + 1) % 4;
    const n = D(
      F,
      ...[
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][s],
    );
    const look = [n[0], 0.5, n[2]];
    face(
      m,
      [P(F, ...E[s], eave), P(F, ...E[t], eave), P(F, ...B[t], brk), P(F, ...B[s], brk)],
      look,
      'roofRed',
      1.6,
      1.6,
      WHITE,
      roofShade,
      org,
    );
    // the kick: a flatter skirt out over the cornice, with a thick edge
    const e0 = P(F, E[s][0] + out[s][0], E[s][1] + out[s][1], eave - 0.22);
    const e1 = P(F, E[t][0] + out[t][0], E[t][1] + out[t][1], eave - 0.22);
    face(m, [e0, e1, P(F, ...E[t], eave), P(F, ...E[s], eave)], look, 'roofRed', 1.6, 1.6, WHITE, 0.74, org);
    quadH(m, [e0[0], e0[1] - 0.18, e0[2]], [e1[0], e1[1] - 0.18, e1[2]], e1, e0, 'beam', WHITE, 0.7, [0, 0, 1, 1]);
    // the hipped top, overhanging the band a little
    const top =
      s % 2 === 0
        ? [P(F, ...bo[s], zb), P(F, ...bo[t], zb), P(F, ...R[t], ridge), P(F, ...R[s], ridge)]
        : [P(F, ...bo[s], zb), P(F, ...bo[t], zb), P(F, ...R[t], ridge)];
    face(m, top, look, 'roofRed', 1.6, 1.6, WHITE, roofShade, org);
    // the dark wooden band at the break
    const b0 = P(F, ...B[s], brk);
    const b1 = P(F, ...B[t], brk);
    beam(K.tUp, [b0[0], b0[1] - 0.14, b0[2]], [b1[0], b1[1] - 0.14, b1[2]], 0.34, 'woodDark');
    // hip tiles down the corners
    cap(m, P(F, ...E[s], eave), P(F, ...B[s], brk), 0.16, 'roofRed');
    cap(m, P(F, ...bo[s], zb + 0.05), P(F, ...R[s], ridge), 0.18, 'roofRed');
  }
  cap(m, P(F, r0, DD / 2, ridge), P(F, r1, DD / 2, ridge), 0.22, 'roofRed');
  // dormers: four to the front and the back, two on the east end
  for (const u of [3.1, 7.7, 13.8, 18.4]) {
    dormer(K, F, u, 0, 0, -1);
    dormer(K, F, L - u, DD, 0, 1);
  }
  for (const v of [3.0, 6.3]) {
    dormer(K, F, L, v, 1, 0);
  }
  archGable(K, F);
  // the weather vane at the west end of the ridge, the siren further east
  const vane = P(F, r0, DD / 2, ridge);
  rod(K.tUp, vane, [vane[0], vane[1] + 2.2, vane[2]], 0.08, 0.05, 4, 'iron');
  drum(K.tUp, [vane[0], vane[1] + 0.9, vane[2]], 0.14, 0.14, 0.28, 6, 'iron');
  quadT(
    K.tUp,
    [vane[0], vane[1] + 1.65, vane[2]],
    [vane[0] + F.ux * 0.7, vane[1] + 1.65, vane[2] + F.uy * 0.7],
    [vane[0] + F.ux * 0.7, vane[1] + 2.0, vane[2] + F.uy * 0.7],
    [vane[0], vane[1] + 2.05, vane[2]],
    'bannerSkull',
    lin('#b02018'),
  );
  const siren = P(F, 13.4, DD / 2, ridge);
  rod(K.tUp, siren, [siren[0], siren[1] + 1.7, siren[2]], 0.08, 0.06, 4, 'iron');
  drum(K.tUp, [siren[0], siren[1] + 1.55, siren[2]], 0.55, 0.15, 0.2, 10, 'iron', WHITE, 'iron');
  drum(K.tUp, [siren[0], siren[1] + 1.3, siren[2]], 0.15, 0.55, 0.25, 10, 'iron');
}

/**
 * How far in from the wall the lower mansard lies at a height.
 * @param {number} z
 * @return {number}
 */
const mansardIn = z => (TH.inset * (z - TH.eave)) / (TH.brk - TH.eave);

/**
 * A dormer in the lower mansard: a small window front, cheeks back into the
 * roof and a pointed roof.
 * @param {!Object} K
 * @param {!Object} F
 * @param {number} u
 * @param {number} v Where on the wall line its middle is.
 * @param {number} nu
 * @param {number} nv Which way it looks.
 */
function dormer(K, F, u, v, nu, nv) {
  const m = K.up;
  // along the wall, to the right seen from outside
  const au = -nv;
  const av = nu;
  const Q = (s, d, z) => P(F, u + au * s - nu * d, v + av * s - nv * d, z);
  const hw = 0.6;
  const z0 = 7.95;
  const z1 = 9.4;
  const zp = 10.0;
  const d0 = mansardIn(z0) - 0.02;
  const out = D(F, nu, nv);
  quadH(m, Q(-hw, d0, z0), Q(hw, d0, z0), Q(hw, d0, z1), Q(-hw, d0, z1), 'dormer', WALL_TH);
  face(m, [Q(-hw, d0, z1), Q(hw, d0, z1), Q(0, d0, zp)], out, 'plaster', 1.5, 1.5, WALL_TH, 0.85);
  // cheeks back to where they meet the roof
  for (const s of [-hw, hw]) {
    const side = D(F, au * Math.sign(s), av * Math.sign(s));
    face(m, [Q(s, d0, z0), Q(s, mansardIn(z1) + 0.05, z1), Q(s, d0, z1)], side, 'beam', 1, 0.5, WHITE, 0.7);
    face(m, [Q(s, d0, z0), Q(s, mansardIn(z0) + 0.02, z0), Q(s, mansardIn(z1) + 0.05, z1)], side, 'beam', 1, 0.5, WHITE, 0.7);
  }
  // its roof: two slopes from the eaves to the ridge, back into the mansard
  const back = mansardIn(zp) + 0.1;
  const o = 0.18;
  for (const s of [-1, 1]) {
    const side = D(F, au * s, av * s);
    face(
      m,
      [Q(s * (hw + o), d0 - o, z1 - 0.12), Q(s * (hw + o), back, z1 - 0.12), Q(0, back, zp + 0.08), Q(0, d0 - o, zp + 0.08)],
      [out[0] * 0.2 + side[0], 1, out[2] * 0.2 + side[2]],
      'roofRed',
      1.2,
      1.2,
      WHITE,
      0.92,
    );
  }
  cap(m, Q(0, d0 - o, zp + 0.08), Q(0, back, zp + 0.08), 0.12, 'roofRed');
  // dark barge boards and sill
  beam(K.tUp, Q(-hw - o, d0 - o - 0.02, z1 - 0.15), Q(0, d0 - o - 0.02, zp + 0.02), 0.12, 'woodDark');
  beam(K.tUp, Q(hw + o, d0 - o - 0.02, z1 - 0.15), Q(0, d0 - o - 0.02, zp + 0.02), 0.12, 'woodDark');
  beam(K.tUp, Q(-hw - 0.05, d0 + 0.02, z0 - 0.05), Q(hw + 0.05, d0 + 0.02, z0 - 0.05), 0.12, 'woodDark');
}

/**
 * The top of the arched gable at s across it, as a share of its height.
 * @param {number} s
 * @return {number}
 */
const archTop = s => 0.5 + 2 * s * (1 - s);

/**
 * The arched gable over the middle axis of the front, with the arms, and a
 * hood of tiles back into the roof.
 * @param {!Object} K
 * @param {!Object} F
 */
function archGable(K, F) {
  const m = K.up;
  const c = TH_AXES[3];
  const w = 2.9;
  const z0 = TH_U1 - 0.05;
  const h = 2.3;
  const at = (s, t, d = -0.08) => P(F, c - w / 2 + s * w, d, z0 + t * h);
  const n = 12;
  // a fan from the bottom middle keeps the arch whole
  const mid = at(0.5, 0);
  const rim = [[0, 0]];
  for (let k = 0; k <= n; k++) {
    rim.push([k / n, archTop(k / n)]);
  }
  rim.push([1, 0]);
  for (let k = 0; k + 1 < rim.length; k++) {
    const [a, b] = [rim[k], rim[k + 1]];
    poly(m, [mid, at(...a), at(...b)], [uvH('thArch', 0.5, 0), uvH('thArch', ...a), uvH('thArch', ...b)], WALL_TH, 0.95);
  }
  // the hood: tiles from the arch's edge back into the mansard
  for (let k = 0; k < n; k++) {
    const s0 = k / n;
    const s1 = (k + 1) / n;
    const z0b = z0 + archTop(s0) * h;
    const z1b = z0 + archTop(s1) * h;
    const a = at(s0, archTop(s0) + 0.03, -0.2);
    const b = at(s1, archTop(s1) + 0.03, -0.2);
    const a2 = P(F, c - w / 2 + s0 * w, mansardIn(z0b) + 0.3, z0b + 0.25);
    const b2 = P(F, c - w / 2 + s1 * w, mansardIn(z1b) + 0.3, z1b + 0.25);
    quadH(m, a, b, b2, a2, 'roofRed', WHITE, 0.9, [s0, 0, s1, 0.3]);
    quadH(m, [a[0], a[1] - 0.15, a[2]], [b[0], b[1] - 0.15, b[2]], b, a, 'beam', WHITE, 0.7, [s0, 0, s1, 1]);
  }
  // the sides of the arch, back to the roof
  for (const s of [0, 1]) {
    face(m, [at(s, 0, -0.08), at(s, 0, 0.5), at(s, archTop(s), 0.5), at(s, archTop(s), -0.08)], D(F, s ? 1 : -1, 0), 'sand', 1, 1);
  }
}
