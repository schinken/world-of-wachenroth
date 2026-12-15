import {groundAt} from '../../world.js';
import {WHITE, beam, box, flame, lin, poly, quadT, rod} from '../house-mesh.js';
import {doorOn, keepFree, ring, wallSegments} from './doors.js';
import {D, D2, M, P, frameOf} from './frame.js';
import {DOWN, WALL_TH, boxH, face, paving, quadH, uvH} from './geometry.js';
import {mansard} from './mansard.js';
import {fireBowl, warBanner} from './props.js';
import {TH, TH_AXES, TH_END, TH_G0, TH_G1, TH_PASS, TH_U0, TH_U1} from './townhall-plan.js';
import {bays, storey, wallShade} from './walls.js';

/**
 * Builds the Rathaus.
 * @param {!Object} b Its building on the map.
 * @param {!Object} K Lists.
 */
export function rathaus(b, K) {
  const door = [TH_AXES[3], 0];
  const F = frameOf('townhall', groundAt(...M(frameOf('townhall', 0), door[0], -1.2)));
  const {L, D: DD} = TH;
  const sh = wallShade(F.z + TH_G0, F.z + TH.eave);
  const shU = wallShade(F.z + TH_G0, F.z + TH_U1);
  const tint = WALL_TH;
  const shift = ([a, c, t]) => [a - TH_PASS.u, c - TH_PASS.u, t];
  // ground floor: front (south), east, back, west
  storey(
    K.low,
    F,
    [TH_PASS.u, 0],
    [L, 0],
    TH_G0,
    TH_G1,
    [
      ...bays(TH_AXES.slice(1, 3), 2.6, 'thWin').map(shift),
      shift([TH_AXES[3] - 1.3, TH_AXES[3] + 1.3, null]),
      ...bays(TH_AXES.slice(4), 2.6, 'thWin').map(shift),
    ],
    tint,
    sh,
  );
  storey(K.low, F, [L, 0], [L, DD], TH_G0, TH_G1, bays(TH_END, 2.6, 'thWin'), tint, sh);
  storey(
    K.low,
    F,
    [L, DD],
    [0, DD],
    TH_G0,
    TH_G1,
    bays(
      TH_AXES.map(a => L - a),
      2.6,
      'thWinBars',
    ),
    tint,
    sh,
  );
  storey(K.low, F, [0, DD], [0, TH_PASS.v], TH_G0, TH_G1, bays([DD - 7.2, DD - 4.65], 2.6, 'thWinBars'), tint, sh);
  passage(K, F, tint, sh);
  portal(K, F, tint, sh);
  // the upper floor all round, and the strip behind the band
  storey(K.up, F, [0, 0], [L, 0], TH_U0, TH_U1, bays(TH_AXES, 2.6, 'thWin'), tint, shU);
  storey(K.up, F, [L, 0], [L, DD], TH_U0, TH_U1, bays(TH_END, 2.6, 'thWin'), tint, shU);
  storey(
    K.up,
    F,
    [L, DD],
    [0, DD],
    TH_U0,
    TH_U1,
    bays(
      TH_AXES.map(a => L - a),
      2.6,
      'thWin',
    ),
    tint,
    shU,
  );
  storey(
    K.up,
    F,
    [0, DD],
    [0, 0],
    TH_U0,
    TH_U1,
    bays(
      TH_END.map(v => DD - v),
      2.6,
      'thWin',
    ),
    tint,
    shU,
  );
  for (const [a, c] of [
    [
      [0, 0],
      [L, 0],
    ],
    [
      [L, 0],
      [L, DD],
    ],
    [
      [L, DD],
      [0, DD],
    ],
    [
      [0, DD],
      [0, 0],
    ],
  ]) {
    storey(K.up, F, a, c, TH_G1, TH_U0, [], tint, shU);
  }
  sandstone(K, F);
  mansard(K, F);
  rathausTrim(K, F);
  // the arms of Wachenroth on a long cloth in the hall, facing the door
  const zb = TH_G0 + 0.7;
  quadH(
    K.low,
    P(F, TH_AXES[3] + 0.75, DD - 0.3, zb),
    P(F, TH_AXES[3] - 0.75, DD - 0.3, zb),
    P(F, TH_AXES[3] - 0.75, DD - 0.3, zb + 2.6),
    P(F, TH_AXES[3] + 0.75, DD - 0.3, zb + 2.6),
    'armsBanner',
  );
  // walk in by the door; the hall leaves out the passage
  const q = ring(F, [
    [TH_PASS.u, 0],
    [L, 0],
    [L, DD],
    [0, DD],
    [0, TH_PASS.v],
    [TH_PASS.u, TH_PASS.v],
  ]);
  b.door = doorOn(q, M(F, ...door), 1.6);
  b.q = q;
  b.F = {base: F.z + TH_G0, n: 2, sh: TH_G1 - TH_G0};
  b.walls = wallSegments(q, b.door);
  // the passage's outer walls, with its two openings
  const pw = [
    [0, 0],
    [TH_PASS.s[0], 0],
    [TH_PASS.s[1], 0],
    [TH_PASS.u, 0],
    [0, 0],
    [0, TH_PASS.w[0]],
    [0, TH_PASS.w[1]],
    [0, TH_PASS.v],
  ];
  for (let i = 0; i < pw.length; i += 2) {
    b.walls.push(...M(F, ...pw[i]), ...M(F, ...pw[i + 1]));
  }
  b.top = F.z + TH.ridge + 2;
  b.eaveZ = F.z + TH.eave;
  keepFree(K.doors, M(F, ...door), D2(F, 0, -1));
  keepFree(K.doors, M(F, (TH_PASS.s[0] + TH_PASS.s[1]) / 2, 0), D2(F, 0, -1));
  keepFree(K.doors, M(F, 0, (TH_PASS.w[0] + TH_PASS.w[1]) / 2), D2(F, -1, 0));
  // the paved square in front and along the west end
  paving(K.ground, [M(F, -4, -5.5), M(F, L + 3, -5.5), M(F, L + 3, 0.1), M(F, -0.1, 0.1), M(F, -0.1, DD + 1), M(F, -4, DD + 1)], 'cobble');
}

/**
 * The passage in the south-west corner: the corner pier, the lintels over
 * both openings, plaster inside, a plank ceiling and the notice board.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} sh
 */
function passage(K, F, tint, sh) {
  const {u, v, s, w, h} = TH_PASS;
  const m = K.low;
  const south = D(F, 0, -1);
  const west = D(F, -1, 0);
  // the walls of the corner beside and over the openings
  for (const [a, c, out] of [
    [[0, 0], [s[0], 0], south],
    [[s[1], 0], [u, 0], south],
    [[0, v], [0, w[1]], west],
    [[0, w[0]], [0, 0], west],
  ]) {
    face(m, [P(F, ...a, TH_G0), P(F, ...c, TH_G0), P(F, ...c, TH_G1), P(F, ...a, TH_G1)], out, 'plaster', 2, 2, tint, sh);
  }
  for (const [a, c, out] of [
    [[s[0], 0], [s[1], 0], south],
    [[0, w[1]], [0, w[0]], west],
  ]) {
    face(m, [P(F, ...a, h), P(F, ...c, h), P(F, ...c, TH_G1), P(F, ...a, TH_G1)], out, 'plaster', 2, 2, tint, sh);
  }
  // inside: the two walls of the hall, the reveals, the ceiling
  const inner = lin('#b8a890');
  face(m, [P(F, u, 0.25, -0.5), P(F, u, v, -0.5), P(F, u, v, h), P(F, u, 0.25, h)], D(F, -1, 0), 'plaster', 2, 2, inner, 0.7);
  face(m, [P(F, u, v, -0.5), P(F, 0.25, v, -0.5), P(F, 0.25, v, h), P(F, u, v, h)], D(F, 0, -1), 'plaster', 2, 2, inner, 0.7);
  face(m, [P(F, 0.25, 0.25, h), P(F, u, 0.25, h), P(F, u, v, h), P(F, 0.25, v, h)], DOWN, 'beam', 1.2, 0.6, WHITE, 0.45);
  // sandstone frames round both openings
  for (const [a, c, n] of [
    [s[0], s[1], [0, -1]],
    [w[1], w[0], [-1, 0]],
  ]) {
    const pt = (k, z) => (n[1] ? P(F, k, -0.02, z) : P(F, -0.02, k, z));
    const along = hw => (n[1] ? D(F, hw, 0) : D(F, 0, hw));
    const outw = D(F, n[0] * 0.07, n[1] * 0.07);
    for (const k of [a, c]) {
      boxH(m, pt(k, (h + 0.5) / 2), along(0.14), [0, (h - 0.5) / 2, 0], outw, 'sand', WHITE, 1);
    }
    boxH(m, pt((a + c) / 2, h + 0.12), along(Math.abs(c - a) / 2 + 0.2), [0, 0.14, 0], outw, 'sand', WHITE, 1);
  }
  for (const [a, c, out] of [
    [
      [s[0], 0],
      [s[0], 0.25],
      [1, 0],
    ],
    [
      [s[1], 0],
      [s[1], 0.25],
      [-1, 0],
    ],
    [
      [0, w[0]],
      [0.25, w[0]],
      [0, 1],
    ],
    [
      [0, w[1]],
      [0.25, w[1]],
      [0, -1],
    ],
  ]) {
    face(m, [P(F, ...a, -0.3), P(F, ...c, -0.3), P(F, ...c, h), P(F, ...a, h)], D(F, ...out), 'sand', 1, 1);
  }
  // the notice board on the back wall, like a quest board
  quadH(m, P(F, 1.2, v - 0.04, 1.0), P(F, 3.0, v - 0.04, 1.0), P(F, 3.0, v - 0.04, 2.35), P(F, 1.2, v - 0.04, 2.35), 'notice');
  paving(K.ground, [M(F, 0.2, 0.2), M(F, u, 0.2), M(F, u, v), M(F, 0.2, v)], 'cobble', 0.75);
}

/**
 * The portal: the door bay round an open doorway, the door leaves swung in,
 * the steps up to it with their rails and "Rathaus" on the wall.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Array<number>} tint
 * @param {function(!Array<number>): number} sh
 */
function portal(K, F, tint, sh) {
  const c = TH_AXES[3];
  const bw = 2.6;
  const a0 = c - bw / 2;
  // the doorway in the tile: 1.6 m of 2.6 across, 2.35 m of 3.2 up
  const f0 = 0.5 - 0.8 / bw;
  const f1 = 0.5 + 0.8 / bw;
  const top = TH_G0 + 2.35;
  const ft = 2.35 / (TH_G1 - TH_G0);
  const at = (s, z) => P(F, a0 + s * bw, 0, z);
  const piece = (s0, s1, z0, t0) => {
    const pts = [at(s0, z0), at(s1, z0), at(s1, TH_G1), at(s0, TH_G1)];
    poly(K.low, pts, [uvH('thDoor', s0, t0), uvH('thDoor', s1, t0), uvH('thDoor', s1, 1), uvH('thDoor', s0, 1)], tint, pts.map(sh));
  };
  piece(0, f0, TH_G0, 0);
  piece(f1, 1, TH_G0, 0);
  piece(f0, f1, top, ft);
  // the leaves, swung in against the reveals
  for (const [s, sgn] of [
    [f0, 1],
    [f1, -1],
  ]) {
    const hinge = P(F, a0 + s * bw, 0.3, 0);
    const tip = P(F, a0 + s * bw + sgn * 0.12, 1.05, 0);
    const z0 = F.z + TH_G0 - 0.3;
    const z1 = F.z + top - 0.02;
    quadH(
      K.low,
      [hinge[0], z0, hinge[2]],
      [tip[0], z0, tip[2]],
      [tip[0], z1, tip[2]],
      [hinge[0], z1, hinge[2]],
      'thDoor',
      WHITE,
      0.8,
      sgn > 0 ? [f0, 0, 0.5, ft * 0.98] : [f1, 0, 0.5, ft * 0.98],
    );
  }
  // two sandstone steps, the upper one level with the floor
  for (const [hw, out, z] of [
    [1.5, 1.0, 0.18],
    [1.25, 0.55, TH_G0],
  ]) {
    const g = -0.4;
    boxH(K.low, P(F, c, -out / 2, (g + z) / 2), D(F, hw, 0), [0, (z - g) / 2, 0], D(F, 0, out / 2), 'sand', WHITE, 1);
  }
  // iron rails either side
  for (const sgn of [-1, 1]) {
    const u = c + sgn * 1.2;
    rod(K.tLow, P(F, u, -1.0, 0.18), P(F, u, -1.0, 1.1), 0.05, 0.05, 4, 'iron');
    rod(K.tLow, P(F, u, -0.1, TH_G0), P(F, u, -0.1, 1.3), 0.05, 0.05, 4, 'iron');
    rod(K.tLow, P(F, u, -1.0, 1.1), P(F, u, -0.1, 1.3), 0.05, 0.05, 4, 'iron');
  }
  // "Rathaus" right of the door
  quadH(
    K.low,
    P(F, c + 1.02, -0.03, 2.05),
    P(F, c + 2.02, -0.03, 2.05),
    P(F, c + 2.02, -0.03, 2.3),
    P(F, c + 1.02, -0.03, 2.3),
    'thName',
    tint,
  );
}

/**
 * The sandstone: plinth, corner pilasters, the pilasters of the middle axis,
 * the band between the floors and the cornice under the eaves.
 * @param {!Object} K
 * @param {!Object} F
 */
function sandstone(K, F) {
  const {L, D: DD} = TH;
  const sides = [
    [
      [0, 0],
      [L, 0],
      [0, -1],
    ],
    [
      [L, 0],
      [L, DD],
      [1, 0],
    ],
    [
      [L, DD],
      [0, DD],
      [0, 1],
    ],
    [
      [0, DD],
      [0, 0],
      [-1, 0],
    ],
  ];
  for (const [a, c, n] of sides) {
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const d = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    const mid = (s, o, z) => P(F, a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o, z);
    const along = hw => D(F, d[0] * hw, d[1] * hw);
    const outw = hw => D(F, n[0] * hw, n[1] * hw);
    // the plinth down into the ground, in pieces round the openings
    const gaps =
      n[1] === -1 ? [TH_PASS.s, [TH_AXES[3] - 0.8, TH_AXES[3] + 0.8]] : n[0] === -1 ? [[DD - TH_PASS.w[1], DD - TH_PASS.w[0]]] : [];
    let s = -0.12;
    for (const [g0, g1] of [...gaps, [len + 0.12, len + 0.12]]) {
      if (g0 > s + 0.05) {
        const lo =
          Math.min(...[s, (s + g0) / 2, g0].map(k => groundAt(...M(F, a[0] + d[0] * k + n[0] * 0.3, a[1] + d[1] * k + n[1] * 0.3)))) -
          F.z -
          0.3;
        boxH(K.low, mid((s + g0) / 2, 0.04, (lo + 0.62) / 2), along((g0 - s) / 2), [0, (0.62 - lo) / 2, 0], outw(0.1), 'sand', WHITE, 1.2);
      }
      s = g1;
    }
    // the band between the floors and the cornice, standing out
    boxH(K.up, mid(len / 2, 0.06, (TH_G1 + TH_U0) / 2), along(len / 2 + 0.16), [0, (TH_U0 - TH_G1) / 2, 0], outw(0.12), 'sand', WHITE, 1.5);
    boxH(K.up, mid(len / 2, 0.12, TH_U1 + 0.12), along(len / 2 + 0.3), [0, 0.13, 0], outw(0.24), 'sand', WHITE, 1.5);
    // corner pilasters, a metre wide on each face, storey by storey
    for (const k of [0.5, len - 0.5]) {
      for (const [z0, z1, m] of [
        [0.6, TH_G1, K.low],
        [TH_U0, TH_U1, K.up],
      ]) {
        boxH(m, mid(k, 0.05, (z0 + z1) / 2), along(0.5), [0, (z1 - z0) / 2, 0], outw(0.1), 'sand', WHITE, 1.2);
      }
    }
  }
  // the pilasters either side of the middle axis on the front
  for (const u of [TH_AXES[3] - 1.38, TH_AXES[3] + 1.38]) {
    for (const [z0, z1, m] of [
      [0.6, TH_G1, K.low],
      [TH_U0, TH_U1, K.up],
    ]) {
      boxH(m, P(F, u, -0.06, (z0 + z1) / 2), D(F, 0.14, 0), [0, (z1 - z0) / 2, 0], D(F, 0, 0.08), 'sand', WHITE, 1.2);
    }
  }
}

/**
 * What the Rathaus wears besides: flowers under the front windows, torches
 * by the door, red Horde banners and fire bowls by the steps, a bench and
 * the yellow post box.
 * @param {!Object} K
 * @param {!Object} F
 */
function rathausTrim(K, F) {
  const t = K.tLow;
  // window boxes with red geraniums under the ground floor front windows
  for (const u of [TH_AXES[1], TH_AXES[2], TH_AXES[4], TH_AXES[5], TH_AXES[6]]) {
    const z = TH_G0 + 0.82;
    box(t, P(F, u, -0.2, z), D(F, 0.62, 0), [0, 0.12, 0], D(F, 0, 0.16), 'crate', WHITE, 'flowers');
    quadT(
      t,
      P(F, u - 0.62, -0.37, z),
      P(F, u + 0.62, -0.37, z),
      P(F, u + 0.62, -0.4, z + 0.3),
      P(F, u - 0.62, -0.4, z + 0.3),
      'flowers',
      lin('#ff6050'),
    );
  }
  // torches either side of the door
  for (const sgn of [-1, 1]) {
    const p = P(F, TH_AXES[3] + sgn * 1.6, -0.08, 2.4);
    const tip = P(F, TH_AXES[3] + sgn * 1.6, -0.45, 2.55);
    beam(K.tDet, p, tip, 0.06, 'iron');
    rod(K.tDet, [tip[0], tip[1] - 0.3, tip[2]], [tip[0], tip[1] + 0.2, tip[2]], 0.08, 0.16, 5, 'woodDark');
    flame(K.tDet, [tip[0], tip[1] + 0.2, tip[2]], 0.18);
  }
  // war banners on poles and fire bowls flanking the steps
  for (const sgn of [-1, 1]) {
    fireBowl(K, F, TH_AXES[3] + sgn * 1.75, -1.15);
  }
  // war banners at the corners of the square, leaving the front free
  warBanner(t, F, -1.6, -3.6, -1);
  warBanner(t, F, TH.L + 1.6, -3.6, 1);
  // a bench east of the steps, the post box by the east corner
  bench(t, F, 14.8, -0.55);
  box(t, P(F, 20.15, -0.14, 1.25), D(F, 0.22, 0), [0, 0.22, 0], D(F, 0, 0.1), 'white', lin('#f0c020'), 'white');
  quadT(t, P(F, 20.0, -0.25, 1.3), P(F, 20.3, -0.25, 1.3), P(F, 20.3, -0.25, 1.36), P(F, 20.0, -0.25, 1.36), 'dark');
}

/**
 * A wooden bench along a wall.
 * @param {!Object} m
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 */
function bench(m, F, u, v) {
  const g = groundAt(...M(F, u, v)) - F.z;
  box(m, P(F, u, v, g + 0.45), D(F, 0.8, 0), [0, 0.04, 0], D(F, 0, 0.2), 'woodLight', WHITE, 'woodLight');
  box(m, P(F, u, v + 0.18, g + 0.75), D(F, 0.8, 0), [0, 0.12, 0], D(F, 0, 0.03), 'woodLight', WHITE, 'woodLight');
  for (const s of [-0.65, 0.65]) {
    box(m, P(F, u + s, v, g + 0.2), D(F, 0.05, 0), [0, 0.24, 0], D(F, 0, 0.18), 'iron');
  }
}
