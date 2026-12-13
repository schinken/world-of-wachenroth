// The hero, workers and guards share the same body and painted atlas.
import * as THREE from 'three';
import {
  aim,
  blob,
  canvas,
  edges,
  fill,
  finish,
  horn,
  kit,
  line,
  loft,
  mottle,
  rivet,
  rng,
  roundShade,
  slab,
  stitches,
  strokes,
  texture,
} from '../actor-kit.js';
import {DETAIL, bipedBones, mix, once, paintMat, rig, side} from './rig.js';
import {ORC, TORSO} from './orc-shape.js';
import {dress} from './gear.js';

const TAU = Math.PI * 2;

// Where each part is painted on the orc's 1024 px texture: x, y, w, h.
const OT = {
  torso: [0, 0, 512, 512],
  head: [512, 0, 256, 256],
  arm: [768, 0, 256, 512],
  hand: [512, 256, 128, 128],
  ear: [640, 256, 128, 128],
  leg: [512, 384, 128, 256],
  boot: [640, 384, 128, 128],
  fur: [640, 512, 128, 128],
  metal: [0, 512, 256, 256],
  bone: [256, 512, 64, 128],
  hair: [320, 512, 64, 128],
  belt: [384, 512, 128, 128],
  buckle: [384, 640, 128, 128],
  cloth: [0, 768, 256, 256],
  wood: [256, 640, 64, 256],
  blade: [768, 512, 256, 256],
  bracer: [256, 896, 128, 128],
  shield: [512, 640, 256, 256],
};

// Skin from light to dark: the hero, a peon (yellower), a grunt (darker).
const ORC_SKIN = {
  hero: ['#9cb452', '#76923a', '#58742c', '#3e5420'],
  peon: ['#b0ac5e', '#8a8a40', '#66682e', '#454a1e'],
  grunt: ['#86a646', '#628232', '#466226', '#2c4416'],
};

/**
 * The red war cloth with a black hem and a painted sign.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} C
 * @param {function(): number} rand
 */
function paintWarCloth(g, C, rand) {
  fill(g, C, ['#a8241a', '#7a140e', '#4a0a06']);
  strokes(g, C, ['#c03024', '#5a0c08'], 120, 60, 3, 0, 0.15, rand);
  fill(g, [C[0], C[1] + C[3] - 34, C[2], 34], ['#1a1008', '#0a0604']);
  for (let i = 0; i < 9; i++) {
    blob(g, C[0] + 14 + i * 28, C[1] + C[3] - 40, 10, 6, '#e8c060', 0.7);
  }
  line(
    g,
    [
      [C[0] + 128, C[1] + 60],
      [C[0] + 128, C[1] + 170],
    ],
    '#1a0a04',
    14,
  );
  line(
    g,
    [
      [C[0] + 92, C[1] + 80],
      [C[0] + 128, C[1] + 120],
      [C[0] + 164, C[1] + 80],
    ],
    '#1a0a04',
    14,
  );
  line(
    g,
    [
      [C[0] + 100, C[1] + 150],
      [C[0] + 156, C[1] + 150],
    ],
    '#1a0a04',
    14,
  );
}

/**
 * Paints an orc: green skin with painted muscles, leather, iron, bone. A
 * peon goes without war paint and strap and wears sackcloth.
 * @param {string=} kind hero, peon or grunt
 * @return {!THREE.Texture}
 */
function paintOrc(kind = 'hero') {
  const g = canvas(1024);
  const rand = rng(kind === 'hero' ? 7 : kind === 'peon' ? 8 : 9);
  const skin = ORC_SKIN[kind];
  const warrior = kind !== 'peon';
  const skinTile = r => {
    fill(g, r, skin);
    mottle(g, r, ['#b4c868', '#3c5418', '#7a8a34', '#8a9a4a', '#6a5a2a'], 110, r[2] * 0.12, 0.25, rand);
    roundShade(g, r, '#203810', 0.45);
  };
  // torso
  const T = OT.torso;
  skinTile(T);
  const ty = h => T[1] + (1 - (h - 0.86) / 1.14) * T[3];
  const cx = T[0] + T[2] / 2;
  for (const s of [-1, 1]) {
    // pecs: lit tops, a deep crease below
    blob(g, cx + s * 62, ty(1.68), 70, 46, '#b8e070', 0.55);
    line(
      g,
      [
        [cx + s * 6, ty(1.56)],
        [cx + s * 50, ty(1.52)],
        [cx + s * 110, ty(1.6)],
        [cx + s * 128, ty(1.72)],
      ],
      '#26400f',
      9,
      0.6,
    );
    // ribs and flanks
    for (let i = 0; i < 3; i++) {
      line(
        g,
        [
          [cx + s * 118, ty(1.46 - i * 0.07)],
          [cx + s * 150, ty(1.42 - i * 0.07)],
        ],
        '#2c4a12',
        5,
        0.35,
      );
    }
    // shoulder blades and the big back
    blob(g, T[0] + (s > 0 ? T[2] - 60 : 60), ty(1.7), 60, 70, '#a8d060', 0.4);
    blob(g, T[0] + (s > 0 ? T[2] - 90 : 90), ty(1.45), 50, 60, '#2c4a12', 0.3);
  }
  line(
    g,
    [
      [cx, ty(1.92)],
      [cx, ty(1.56)],
    ],
    '#2c4a12',
    6,
    0.4,
  );
  // abs: three rows of two
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      blob(g, cx + s * 26, ty(1.44 - i * 0.12), 26, 22, '#a8d060', 0.5);
    }
    line(
      g,
      [
        [cx - 50, ty(1.38 - i * 0.12)],
        [cx + 50, ty(1.38 - i * 0.12)],
      ],
      '#2c4a12',
      5,
      0.45,
    );
  }
  line(
    g,
    [
      [cx, ty(1.52)],
      [cx, ty(1.1)],
    ],
    '#2c4a12',
    6,
    0.5,
  );
  blob(g, cx, ty(1.12), 9, 7, '#1a2a08', 0.8);
  // spine down the back
  line(
    g,
    [
      [T[0] + 2, ty(1.9)],
      [T[0] + 2, ty(1.1)],
    ],
    '#203810',
    10,
    0.5,
  );
  line(
    g,
    [
      [T[0] + T[2] - 2, ty(1.9)],
      [T[0] + T[2] - 2, ty(1.1)],
    ],
    '#203810',
    10,
    0.5,
  );
  // war paint: dark claw stripes over the left pec
  for (let i = 0; i < (warrior ? 3 : 0); i++) {
    line(
      g,
      [
        [cx + 40 + i * 18, ty(1.84)],
        [cx + 56 + i * 20, ty(1.62)],
        [cx + 54 + i * 22, ty(1.5)],
      ],
      '#4a1410',
      8,
      0.75,
    );
  }
  // a leather strap from the right shoulder over the chest
  if (warrior) {
    const strap = [
      [cx - 150, ty(1.98)],
      [cx - 60, ty(1.7)],
      [cx + 70, ty(1.3)],
      [cx + 120, ty(1.0)],
    ];
    line(g, strap, '#2a160a', 46);
    line(g, strap, '#6a4222', 36);
    line(
      g,
      strap.map(([x, y]) => [x - 3, y - 6]),
      '#8a5a30',
      10,
      0.7,
    );
    for (let i = 0; i < 4; i++) {
      const t = 0.15 + i * 0.25;
      const a = strap[Math.floor(t * 3)];
      const b = strap[Math.floor(t * 3) + 1];
      const f = t * 3 - Math.floor(t * 3);
      rivet(g, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 7, '#b8b0a0');
    }
    const back = [
      [T[0] + T[2] - 40, ty(1.98)],
      [T[0] + T[2] - 100, ty(1.4)],
      [T[0] + T[2] - 140, ty(1.0)],
    ];
    line(g, back, '#2a160a', 46);
    line(g, back, '#6a4222', 36);
  }
  // leather below the belt, or a peon's sackcloth
  fill(g, [T[0], ty(0.99), T[2], T[1] + T[3] - ty(0.99)], warrior ? ['#5a3a20', '#3a2412'] : ['#9a8258', '#6a5634']);

  // head
  const H = OT.head;
  skinTile(H);
  const hx = H[0] + H[2] / 2;
  const hy = v => H[1] + (1 - v) * H[3];
  // brow: a lit ridge over deep sockets
  blob(g, hx, hy(0.66), 70, 22, '#b0dc68', 0.6);
  for (const s of [-1, 1]) {
    blob(g, hx + s * 26, hy(0.55), 22, 14, '#0e1806', 0.95);
    blob(g, hx + s * 26, hy(0.55), 7, 6, '#ffcf30', 1);
    blob(g, hx + s * 26, hy(0.55), 3, 3, '#fff8c0', 1);
    line(
      g,
      [
        [hx + s * 6, hy(0.6)],
        [hx + s * 30, hy(0.64)],
        [hx + s * 50, hy(0.6)],
      ],
      '#1a2a0a',
      7,
      0.9,
    );
    // cheekbones
    blob(g, hx + s * 44, hy(0.42), 26, 16, '#a8d060', 0.5);
    // war paint under the eyes
    line(
      g,
      [
        [hx + s * 16, hy(0.47)],
        [hx + s * 40, hy(0.38)],
      ],
      '#4a1410',
      5,
      warrior ? 0.7 : 0,
    );
  }
  // nose and a wide snarl of a mouth
  blob(g, hx, hy(0.42), 18, 14, '#a8d060', 0.6);
  for (const s of [-1, 1]) {
    blob(g, hx + s * 8, hy(0.38), 5, 4, '#1a2a08', 0.9);
  }
  line(
    g,
    [
      [hx - 50, hy(0.33)],
      [hx - 22, hy(0.29)],
      [hx + 22, hy(0.29)],
      [hx + 50, hy(0.33)],
    ],
    '#140c04',
    7,
    0.95,
  );
  // the jutting lower lip with a row of teeth on top
  blob(g, hx, hy(0.24), 44, 12, '#a8c860', 0.5);
  for (let i = -3; i <= 3; i++) {
    g.fillStyle = '#efe4c0';
    g.fillRect(hx + i * 10 - 3.5, hy(0.3) - 1, 7, 7);
  }
  blob(g, hx, hy(0.12), 40, 16, '#a0c858', 0.4);
  // a dark scalp
  fill(g, [H[0], H[1], H[2], H[3] * 0.18], ['#2a3a18', 'rgba(40,58,24,0)']);

  // arms: wrist (bottom) to shoulder (top)
  const A = OT.arm;
  skinTile(A);
  const ax = A[0] + A[2] / 2;
  blob(g, ax, A[1] + A[3] * 0.22, 60, 70, '#b0dc68', 0.5);
  blob(g, ax - 30, A[1] + A[3] * 0.62, 40, 60, '#a8d060', 0.4);
  line(
    g,
    [
      [ax - 40, A[1] + A[3] * 0.38],
      [ax + 40, A[1] + A[3] * 0.4],
    ],
    '#26400f',
    6,
    0.4,
  );
  for (let i = 0; i < (warrior ? 3 : 0); i++) {
    line(
      g,
      [
        [A[0] + 30 + i * 16, A[1] + A[3] * 0.08],
        [A[0] + 40 + i * 20, A[1] + A[3] * 0.3],
      ],
      '#4a1410',
      7,
      0.6,
    );
  }

  // hands, ears
  skinTile(OT.hand);
  for (let i = 0; i < 4; i++) {
    line(
      g,
      [
        [OT.hand[0] + 40 + i * 16, OT.hand[1] + 30],
        [OT.hand[0] + 40 + i * 16, OT.hand[1] + 90],
      ],
      '#26400f',
      4,
      0.5,
    );
  }
  skinTile(OT.ear);
  blob(g, OT.ear[0] + 64, OT.ear[1] + 64, 40, 30, '#2c4a12', 0.5);

  // leather legs with wraps
  const L = OT.leg;
  fill(g, L, ['#7a5430', '#5a3a1e', '#3a2412']);
  mottle(g, L, ['#8a6238', '#3a2410'], 30, 30, 0.35, rand);
  g.globalAlpha = 0.25;
  strokes(g, L, ['#9a7040', '#2a1808'], 60, 40, 2, 0, 0.3, rand);
  g.globalAlpha = 1;
  // creases at the knee, a side seam, a stitched patch
  for (let i = 0; i < 3; i++) {
    line(
      g,
      [
        [L[0] + 30, L[1] + 118 + i * 9],
        [L[0] + 64, L[1] + 112 + i * 9],
        [L[0] + 98, L[1] + 118 + i * 9],
      ],
      '#2a1808',
      3,
      0.5,
    );
  }
  stitches(g, L[0] + 2, L[1], L[0] + 2, L[1] + L[3] * 0.6, '#c8a878', 8);
  stitches(g, L[0] + 34, L[1], L[0] + 34, L[1] + L[3] * 0.6, '#c8a878', 8);
  g.fillStyle = '#8a6a44';
  g.fillRect(L[0] + 70, L[1] + 40, 34, 30);
  g.strokeStyle = '#d8b888';
  g.setLineDash([4, 4]);
  g.lineWidth = 2;
  g.strokeRect(L[0] + 72, L[1] + 42, 30, 26);
  g.setLineDash([]);
  roundShade(g, L, '#1a0e04', 0.5);
  for (let i = 0; i < 6; i++) {
    const y = L[1] + L[3] * (0.62 + i * 0.06);
    line(
      g,
      [
        [L[0], y + 6],
        [L[0] + L[2], y - 6],
      ],
      '#c8b088',
      9,
      0.9,
    );
    line(
      g,
      [
        [L[0], y + 10],
        [L[0] + L[2], y - 2],
      ],
      '#6a5a40',
      2,
      0.8,
    );
  }
  edges(g, L, 0.05, 0.05, 0.5);

  // boots
  const B = OT.boot;
  fill(g, B, ['#4a2e18', '#2a180a']);
  mottle(g, B, ['#6a4222', '#1a0e04'], 30, 30, 0.4, rand);
  stitches(g, B[0], B[1] + 70, B[0] + B[2], B[1] + 70, '#c8a878', 10);

  // fur
  const F = OT.fur;
  fill(g, F, ['#9a7a54', '#6a4a2e', '#3a2818']);
  g.globalAlpha = 0.5;
  strokes(g, F, ['#c8a478', '#4a3220', '#8a6a46'], 300, 16, 3, 0, 0.5, rand);
  g.globalAlpha = 1;

  // iron: dark with bright painted rims and a sheen
  const M = OT.metal;
  fill(g, M, ['#9aa0a8', '#5a6068', '#3a3e46', '#22262c']);
  mottle(g, M, ['#b8c0c8', '#1a1c20', '#6a5040'], 40, 50, 0.3, rand);
  blob(g, M[0] + M[2] * 0.5, M[1] + M[3] * 0.25, 120, 40, '#ffffff', 0.35);
  fill(g, [M[0], M[1] + M[3] * 0.82, M[2], M[3] * 0.18], ['#c8a060', '#7a5a2a']);
  for (let i = 0; i < 10; i++) {
    rivet(g, M[0] + 12 + i * 25, M[1] + M[3] * 0.9, 7, '#d8c080');
  }
  for (let i = 0; i < 8; i++) {
    line(
      g,
      [
        [M[0] + rand() * M[2], M[1] + rand() * M[3] * 0.7],
        [M[0] + rand() * M[2], M[1] + rand() * M[3] * 0.7],
      ],
      '#1a1c20',
      2,
      0.4,
    );
  }

  // bone
  fill(g, OT.bone, ['#3a3020', '#c8b890', '#f0e8d0', '#fffef0']);
  strokes(g, OT.bone, ['#8a7a5a', '#fff8e0'], 30, 30, 2, 0, 0.2, rand);

  // hair
  fill(g, OT.hair, ['#2a2420', '#14100c']);
  strokes(g, OT.hair, ['#4a4038', '#000000', '#3a2a20'], 120, 40, 2, 0, 0.3, rand);
  fill(g, [OT.hair[0], OT.hair[1] + 50, OT.hair[2], 14], ['#8a6a30', '#5a4018']);

  // belt with a big iron buckle drawn in its own tile
  const BL = OT.belt;
  fill(g, BL, ['#7a5028', '#4a2e14', '#2a1808']);
  stitches(g, BL[0], BL[1] + 14, BL[0] + BL[2], BL[1] + 14, '#d8b888', 9);
  stitches(g, BL[0], BL[1] + BL[3] - 14, BL[0] + BL[2], BL[1] + BL[3] - 14, '#d8b888', 9);
  for (let i = 0; i < 6; i++) {
    rivet(g, BL[0] + 10 + i * 22, BL[1] + BL[3] / 2, 6, '#c8c0b0');
  }
  const BU = OT.buckle;
  fill(g, BU, ['#e8c870', '#a07a30', '#5a3a10']);
  g.strokeStyle = '#2a1a08';
  g.lineWidth = 8;
  g.strokeRect(BU[0] + 6, BU[1] + 6, BU[2] - 12, BU[3] - 12);
  // a boar skull with tusks
  blob(g, BU[0] + 64, BU[1] + 58, 30, 30, '#fff4d0', 0.9);
  blob(g, BU[0] + 52, BU[1] + 56, 8, 8, '#1a1008', 1);
  blob(g, BU[0] + 76, BU[1] + 56, 8, 8, '#1a1008', 1);
  line(
    g,
    [
      [BU[0] + 40, BU[1] + 90],
      [BU[0] + 30, BU[1] + 64],
    ],
    '#fff4d0',
    7,
  );
  line(
    g,
    [
      [BU[0] + 88, BU[1] + 90],
      [BU[0] + 98, BU[1] + 64],
    ],
    '#fff4d0',
    7,
  );
  blob(g, BU[0] + 50, BU[1] + 36, 30, 14, '#ffffff', 0.5);

  // the war cloth: dark red, black hem, a painted sign; a peon's is sackcloth
  const C = OT.cloth;
  if (!warrior) {
    fill(g, C, ['#a89060', '#8a7448', '#5a4a2a']);
    strokes(g, C, ['#c8b080', '#5a4628'], 160, 20, 2, Math.PI / 2, 0.2, rand);
    strokes(g, C, ['#c8b080', '#5a4628'], 160, 20, 2, 0, 0.2, rand);
    g.fillStyle = '#7a6a48';
    g.fillRect(C[0] + 150, C[1] + 60, 60, 50);
    stitches(g, C[0] + 150, C[1] + 60, C[0] + 210, C[1] + 60, '#3a2a14', 8);
    stitches(g, C[0] + 150, C[1] + 110, C[0] + 210, C[1] + 110, '#3a2a14', 8);
  } else {
    paintWarCloth(g, C, rand);
  }

  // the axe: dark wood, a bright edge
  const WD = OT.wood;
  fill(g, WD, ['#6a4a2a', '#4a3018']);
  strokes(g, WD, ['#2a1808', '#8a6a40'], 60, 50, 2, 0, 0.1, rand);
  for (let i = 0; i < 8; i++) {
    line(
      g,
      [
        [WD[0], WD[1] + 150 + i * 10],
        [WD[0] + WD[2], WD[1] + 156 + i * 10],
      ],
      '#c8a878',
      5,
      0.9,
    );
  }
  const BD = OT.blade;
  fill(g, BD, ['#6a7078', '#3a3e46', '#2a2c32']);
  mottle(g, BD, ['#8a9098', '#1a1c20', '#5a4030'], 40, 40, 0.35, rand);
  // the edge on the outer side, bright
  const edgeGrad = g.createLinearGradient(BD[0], 0, BD[0] + BD[2], 0);
  edgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  edgeGrad.addColorStop(0.75, 'rgba(255,255,255,0)');
  edgeGrad.addColorStop(0.9, 'rgba(230,240,255,0.7)');
  edgeGrad.addColorStop(1, 'rgba(255,255,255,0.95)');
  g.fillStyle = edgeGrad;
  g.fillRect(BD[0], BD[1], BD[2], BD[3]);
  for (let i = 0; i < 4; i++) {
    rivet(g, BD[0] + 20, BD[1] + 50 + i * 50, 8, '#d8c080');
  }

  // bracers
  const BR = OT.bracer;
  fill(g, BR, ['#5a3a1e', '#3a2410']);
  for (let i = 0; i < 4; i++) {
    rivet(g, BR[0] + 16 + i * 32, BR[1] + 64, 8, '#c8c8c0');
  }
  stitches(g, BR[0], BR[1] + 10, BR[0] + BR[2], BR[1] + 10, '#c8a878', 9);
  stitches(g, BR[0], BR[1] + BR[3] - 10, BR[0] + BR[2], BR[1] + BR[3] - 10, '#c8a878', 9);
  if (kind === 'grunt') {
    paintShield(g, OT.shield, rand);
  }
  return texture(g);
}

/**
 * A round shield: planks, an iron rim with studs, a red field with a tusked
 * skull.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} S
 * @param {function(): number} rand
 */
function paintShield(g, S, rand) {
  const cx = S[0] + S[2] / 2;
  const cy = S[1] + S[3] / 2;
  fill(g, S, ['#7a4a28', '#5a3418']);
  for (let i = 0; i < 6; i++) {
    line(
      g,
      [
        [S[0] + i * 43, S[1]],
        [S[0] + i * 43, S[1] + S[3]],
      ],
      '#2a1808',
      4,
      0.7,
    );
  }
  strokes(g, S, ['#8a5a30', '#3a2210'], 80, 40, 2, 0, 0.1, rand);
  g.fillStyle = '#8a1810';
  g.beginPath();
  g.moveTo(cx, cy - 100);
  g.lineTo(cx + 80, cy - 20);
  g.lineTo(cx + 50, cy + 90);
  g.lineTo(cx - 50, cy + 90);
  g.lineTo(cx - 80, cy - 20);
  g.fill();
  blob(g, cx, cy - 4, 34, 34, '#f0e4c0', 0.95);
  blob(g, cx - 12, cy - 8, 8, 8, '#1a1008', 1);
  blob(g, cx + 12, cy - 8, 8, 8, '#1a1008', 1);
  line(
    g,
    [
      [cx - 24, cy + 30],
      [cx - 34, cy - 4],
    ],
    '#f0e4c0',
    8,
  );
  line(
    g,
    [
      [cx + 24, cy + 30],
      [cx + 34, cy - 4],
    ],
    '#f0e4c0',
    8,
  );
  g.strokeStyle = '#3a3e46';
  g.lineWidth = 22;
  g.beginPath();
  g.arc(cx, cy, S[2] / 2 - 12, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rivet(g, cx + Math.cos(a) * (S[2] / 2 - 12), cy + Math.sin(a) * (S[2] / 2 - 12), 6, '#c8c8c0');
  }
  blob(g, cx - 40, cy - 60, 70, 30, '#ffffff', 0.15);
}

/**
 * Builds an orc's mesh: the hero with pauldrons and axe, a bare peon, or a
 * grunt with spear and shield.
 * @param {number} detail
 * @param {string=} kind hero, peon or grunt
 * @return {!Object}
 */
function buildOrc(detail, kind = 'hero') {
  const k = kit(1024, detail);
  const peon = kind === 'peon';
  const J = ORC;
  bipedBones(k, J);
  // torso: barrel chest, hunched back, thick neck
  const torso = TORSO;
  loft(
    k,
    torso.map(([y, z, rs, rf, rb, bone, to, w]) => ({at: [0, y, z], r: [rs, rf, rb], bone, to, w})),
    {seg: 16, tile: OT.torso, sq: 2.3, cap: [true, true]},
  );
  // head: jutting jaw, low brow
  const head = [
    [1.88, 0.44, 0.13, 0.1, 0.1, 3],
    [1.94, 0.42, 0.21, 0.17, 0.14, 3],
    [2.0, 0.38, 0.22, 0.17, 0.16, 2.6],
    [2.06, 0.35, 0.19, 0.15, 0.18, 2.2],
    [2.1, 0.35, 0.185, 0.185, 0.18, 2.4],
    [2.15, 0.32, 0.16, 0.12, 0.17, 2.2],
    [2.21, 0.29, 0.13, 0.08, 0.14, 2],
    [2.25, 0.27, 0.07, 0.04, 0.08, 2],
  ];
  loft(
    k,
    head.map(([y, z, rs, rf, rb, sq]) => ({at: [0, y, z], r: [rs, rf, rb], sq})),
    {seg: 14, tile: OT.head, bone: 'head', sq: 2.2, dome: 0.6},
  );
  // broad flat nose
  loft(
    k,
    [
      {at: [0, 2.1, 0.49], r: [0.05, 0.025]},
      {at: [0, 2.04, 0.55], r: [0.07, 0.035]},
    ],
    {
      seg: 8,
      tile: OT.ear,
      bone: 'head',
      front: [0, 1, 0],
    },
  );
  // topknot
  loft(
    k,
    [
      {at: [0, 2.2, 0.26], r: 0.07},
      {at: [0, 2.32, 0.22], r: 0.065},
      {at: [0, 2.4, 0.14], r: 0.07},
      {at: [0, 2.36, 0.0], r: 0.06},
      {at: [0, 2.24, -0.08], r: 0.03},
    ],
    {seg: 8, tile: OT.hair, bone: 'head'},
  );
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 'L' : 'R';
    // pointed ears, swept back
    loft(
      k,
      [
        {at: [s * 0.16, 2.09, 0.32], r: [0.025, 0.065]},
        {at: [s * 0.28, 2.12, 0.25], r: [0.018, 0.045]},
        {at: [s * 0.4, 2.17, 0.16], r: [0.005, 0.008]},
      ],
      {seg: 6, tile: OT.ear, bone: 'head', front: [0, 1, 0], flip: s < 0},
    );
    // tusks out of the underbite
    horn(k, [s * 0.11, 1.98, 0.54], [s * 0.3, 1, 0.1], 0.17, 0.034, {tile: OT.bone, bone: 'head', bend: [s * 0.3, -0.3]});
    // arm from wrist up to the shoulder, one tube bent at the elbow
    const sh = side(J.arm, s);
    const el = side(J.elbow, s);
    const wr = side(J.wrist, s);
    loft(
      k,
      [
        {at: mix(wr, el, -0.02), r: 0.13, bone: 'fore' + sd, to: 'hand' + sd, w: 0.3},
        {at: mix(wr, el, 0.3), r: [0.17, 0.18, 0.18], bone: 'fore' + sd},
        {at: mix(wr, el, 0.68), r: [0.2, 0.21, 0.22], bone: 'fore' + sd},
        {at: el, r: 0.16, bone: 'fore' + sd, to: 'arm' + sd, w: 0.5},
        {at: mix(el, sh, 0.3), r: [0.18, 0.2, 0.18], bone: 'arm' + sd},
        {at: mix(el, sh, 0.65), r: [0.21, 0.23, 0.2], bone: 'arm' + sd},
        {at: mix(sh, side(J.shoulder, s), 0.2), r: 0.2, bone: 'arm' + sd, to: 'shoulder' + sd, w: 0.3},
      ],
      {seg: 12, tile: OT.arm, flip: s < 0},
    );
    // leather bracer
    if (!peon)
      loft(
        k,
        [
          {at: mix(wr, el, 0.02), r: 0.15},
          {at: mix(wr, el, 0.2), r: 0.18},
          {at: mix(wr, el, 0.5), r: 0.22},
        ],
        {seg: 12, tile: OT.bracer, bone: 'fore' + sd, cap: [false, false], flip: s < 0},
      );
    // a big fist
    const fist = side([J.wrist[0] + 0.01, J.wrist[1], J.wrist[2] + 0.02], s);
    loft(
      k,
      [
        {at: fist, r: [0.11, 0.12, 0.11]},
        {at: [fist[0] + s * 0.01, fist[1] - 0.1, fist[2] + 0.02], r: [0.12, 0.15, 0.12]},
        {at: [fist[0] + s * 0.01, fist[1] - 0.2, fist[2] + 0.02], r: [0.11, 0.12, 0.1]},
      ],
      {seg: 10, tile: OT.hand, bone: 'hand' + sd, sq: 3, dome: 0.5, flip: s < 0},
    );
    horn(k, [fist[0] - s * 0.06, fist[1] - 0.04, fist[2] + 0.1], [-s * 0.3, -0.6, 1], 0.12, 0.045, {tile: OT.hand, bone: 'hand' + sd});
    // giant pauldron with spikes (a grunt's is smaller)
    const pc = side([0.64, 1.86, -0.02], s);
    const pd = [s * 0.6, 1, 0];
    const pr = kind === 'grunt' ? 0.3 : 0.36;
    if (!peon)
      loft(
        k,
        [
          {at: [0, -0.1, 0], r: pr * 0.85},
          {at: [0, -0.04, 0], r: pr * 1.08},
          {at: [0, 0.03, 0], r: pr * 1.0},
          {at: [0, 0.14, 0], r: pr * 0.9},
          {at: [0, 0.23, 0], r: pr * 0.68},
          {at: [0, 0.28, 0], r: pr * 0.35},
        ],
        {seg: 14, tile: OT.metal, bone: 'shoulder' + sd, dome: 0.3, matrix: aim(pc, pd, 0), flip: s < 0},
      );
    for (const [a, h, l] of kind === 'hero'
      ? [
          [0, 0.24, 0.42],
          [0.9, 0.16, 0.3],
          [-0.9, 0.16, 0.3],
        ]
      : peon
        ? []
        : [[0, 0.2, 0.3]]) {
      const base = new THREE.Vector3(Math.sin(a) * 0.18, h, Math.cos(a) * 0.18).applyMatrix4(aim(pc, pd, 0));
      horn(k, base.toArray(), [s * 0.7, 1, Math.sin(a) * 0.4 - 0.15], l, 0.065, {tile: OT.bone, bone: 'shoulder' + sd, seg: 7});
    }
    // short bowed legs in leather, from ankle up to hip
    const hp = side(J.hip, s);
    const kn = side(J.knee, s);
    const an = side(J.ankle, s);
    loft(
      k,
      [
        {at: an, r: 0.12, bone: 'shin' + sd, to: 'foot' + sd, w: 0.2},
        {at: mix(an, kn, 0.45), r: [0.15, 0.14, 0.17], bone: 'shin' + sd},
        {at: kn, r: 0.16, bone: 'shin' + sd, to: 'thigh' + sd, w: 0.5},
        {at: mix(kn, hp, 0.45), r: [0.19, 0.2, 0.19], bone: 'thigh' + sd},
        {at: hp, r: 0.22, bone: 'thigh' + sd, to: 'hips', w: 0.2},
        {at: [hp[0] * 0.7, hp[1] + 0.08, 0], r: 0.22, bone: 'hips'},
      ],
      {seg: 12, tile: OT.leg, flip: s < 0, cap: [false, false]},
    );
    // boot with a fur cuff
    const ft = side([J.ankle[0], 0, J.ankle[2]], s);
    loft(
      k,
      [
        {at: [ft[0], 0.1, -0.14], r: [0.11, 0.08, 0.07]},
        {at: [ft[0], 0.11, -0.04], r: [0.13, 0.1, 0.1]},
        {at: [ft[0], 0.09, 0.12], r: [0.14, 0.08, 0.09]},
        {at: [ft[0], 0.07, 0.26], r: [0.12, 0.06, 0.07]},
      ],
      {seg: 10, tile: OT.boot, bone: 'foot' + sd, front: [0, 1, 0], sq: 2.6, dome: 0.6},
    );
    if (!peon)
      loft(
        k,
        [
          {at: [ft[0], 0.08, -0.02], r: 0.13},
          {at: [ft[0], 0.26, 0], r: 0.14},
          {at: [ft[0], 0.36, 0.01], r: 0.19},
          {at: [ft[0], 0.42, 0.02], r: 0.15},
        ],
        {
          seg: 14,
          tile: OT.fur,
          bone: 'shin' + sd,
          cap: [false, false],
          shape: (p, u, v, i, j) => {
            if (i >= 2 && j % 2) {
              p.y -= 0.04;
            }
          },
        },
      );
  }
  // belt and buckle
  loft(
    k,
    [
      {at: [0, 0.92, 0.01], r: [0.37, 0.29, 0.28]},
      {at: [0, 1.08, 0.02], r: [0.38, 0.3, 0.29]},
    ],
    {seg: 16, tile: OT.belt, bone: 'hips', cap: [false, false], sq: 2.3},
  );
  if (!peon)
    slab(
      k,
      [
        [-0.11, -0.09],
        [0.11, -0.09],
        [0.13, 0.09],
        [-0.13, 0.09],
      ],
      0.05,
      {tile: OT.buckle, bone: 'hips', matrix: aim([0, 1.0, 0.31], [0, 1, 0]), bulge: 0.015},
    );
  // war cloth front and back
  const cloth = [
    [-0.2, 0],
    [0.2, 0],
    [0.17, -0.42],
    [0.2, -0.56],
    [0.06, -0.5],
    [0, -0.58],
    [-0.06, -0.5],
    [-0.2, -0.56],
    [-0.17, -0.42],
  ];
  slab(k, cloth, 0.025, {tile: OT.cloth, bone: 'loinF', matrix: aim([0, 0.97, 0.31], [0, 1, 0.12])});
  slab(k, cloth, 0.025, {tile: OT.cloth, bone: 'loinB', matrix: aim([0, 0.97, -0.3], [0, 1, -0.12])});
  if (kind === 'grunt') {
    gruntArms(k, J);
  }
  return finish(k);
}

/**
 * A grunt's spear in the right hand and round shield on the left forearm.
 * The spear points ahead in the rest pose and stands upright once the
 * forearm is raised (the guard act).
 * @param {!Object} k
 * @param {!Object} J
 */
function gruntArms(k, J) {
  const grip = [-J.wrist[0] - 0.01, J.wrist[1] - 0.1, J.wrist[2] + 0.04];
  const dir = [0, 0.08, 1];
  const haft = aim(grip, dir, 0);
  loft(
    k,
    [
      {at: [0, -1.15, 0], r: 0.035},
      {at: [0, 0.2, 0], r: 0.035},
      {at: [0, 1.5, 0], r: 0.03},
    ],
    {seg: 6, tile: OT.wood, bone: 'handR', matrix: haft},
  );
  const tip = new THREE.Vector3(0, 1.5, 0).applyMatrix4(haft).toArray();
  horn(k, tip, dir, 0.42, 0.07, {tile: OT.blade, bone: 'handR', seg: 4});
  // a tuft of red cloth under the blade
  loft(
    k,
    [
      {at: [0, 1.38, 0], r: 0.06},
      {at: [0, 1.5, 0], r: 0.05},
    ],
    {seg: 6, tile: OT.cloth, bone: 'handR', matrix: haft},
  );
  const n = new THREE.Vector3(0.6, 0, 0.8);
  const x = new THREE.Vector3(0, 1, 0).cross(n);
  const m = new THREE.Matrix4().makeBasis(x, new THREE.Vector3(0, 1, 0), n).setPosition(0.98, 1.1, 0.24);
  const ring = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    ring.push([Math.cos(a) * 0.46, Math.sin(a) * 0.46]);
  }
  slab(k, ring, 0.05, {tile: OT.shield, bone: 'foreL', matrix: m, bulge: 0.06});
}

/**
 * The hero: a hulking, green, tusked brute with spiked pauldrons and a
 * two-handed axe.
 * @return {!Object}
 */
export function makeOrc() {
  const m = rig(
    'orc',
    once('orc', buildOrc, () => paintMat(paintOrc()), DETAIL.orc),
    2.6,
    2.4,
  );
  dress(m, ['axt']);
  return m;
}

/**
 * A peon: a small, bare orc in sackcloth who carries and chops.
 * @return {!Object}
 */
export function makePeon() {
  const m = rig(
    'peon',
    once(
      'peon',
      d => buildOrc(d, 'peon'),
      () => paintMat(paintOrc('peon')),
      DETAIL.peon,
    ),
    2.3,
    2.2,
  );
  m.root.scale.setScalar(0.86);
  m.stride = 1.3;
  return m;
}

/**
 * A grunt on guard: war paint, small pauldrons, a spear and a round shield.
 * @return {!Object}
 */
export function makeGrunt() {
  const m = rig(
    'grunt',
    once(
      'grunt',
      d => buildOrc(d, 'grunt'),
      () => paintMat(paintOrc('grunt')),
      DETAIL.grunt,
    ),
    2.6,
    2.6,
  );
  m.act = 'guard';
  return m;
}
