/**
 * @fileoverview Everybody who moves: the orc you play, the villagers, boars,
 * wolves, maggots and harmless critters. Each is one skinned mesh with a
 * hand-painted texture, posed procedurally from its bones. Every model faces
 * +z.
 */

import * as THREE from 'three';
import {ITEMS} from './loot.js';
import {
  aim,
  blob,
  bone,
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
  skinned,
  slab,
  stitches,
  strokes,
  texture,
} from './actor-kit.js';

// ------------------------------------------------------------ shared parts

const built = new Map();

// How much of its drawn detail each kind of model keeps (see kit() in
// actor-kit.js): close up, and as the cheap stand-in seen from afar.
const DETAIL = {
  orc: [0.65, 0.35],
  peon: [0.5, 0.25],
  grunt: [0.45, 0.25],
  human: [0.6, 0.3],
  boar: [0.5, 0.3],
  keiler: [0.55, 0.3],
  wolf: [0.6, 0.3],
  maggot: [0.8, 0.3],
  critter: [0.5, 0.3],
};

/**
 * Builds a model's meshes and paint once and keeps them for the next one of
 * its kind.
 * @param {string} key
 * @param {function(number): !Object} build Returns {geo, bones} at a detail.
 * @param {function(): !THREE.Material} paint
 * @param {!Array<number>} detail Near and far, from DETAIL.
 * @return {!Object} geo, far, bones, material
 */
function once(key, build, paint, detail) {
  if (!built.has(key)) {
    const made = build(detail[0]);
    made.far = build(detail[1]).geo;
    made.material = paint();
    built.set(key, made);
  }
  return built.get(key);
}

/**
 * A painted material: lit by the sun, with a little of the paint showing
 * even in shadow, as hand-painted textures do.
 * @param {!THREE.Texture} map
 * @return {!THREE.Material}
 */
function paintMat(map) {
  return new THREE.MeshLambertMaterial({map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18});
}

/**
 * The parts every model has.
 * @param {string} kind orc, human, boar or wolf
 * @param {!Object} made geo, bones, material from once()
 * @param {number} height Where the name plate goes.
 * @param {number} radius Of a sphere around the model.
 * @return {!Object}
 */
function rig(kind, made, height, radius) {
  const root = new THREE.Group();
  const {mesh, bones} = skinned(made, made.material, radius);
  root.add(mesh);
  return {
    kind,
    root,
    mesh,
    b: bones,
    height,
    near: made.geo,
    far: made.far,
    lazy: 0,
    skipped: 0,
    fallen: 0,
    fall: 0,
    time: Math.random() * 10,
    phase: 0,
    move: 0,
    run: 0,
    hit: 9,
    hitKind: 0,
    look: 0,
    lookTo: 0,
    lookIn: 2,
    graze: 0,
  };
}

/**
 * The bones of anything on two legs.
 * @param {!Object} k
 * @param {!Object} j Where the joints are, for the left side (+x).
 */
function bipedBones(k, j) {
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'hips', 'root', j.hips);
  bone(k, 'spine', 'hips', j.spine);
  bone(k, 'chest', 'spine', j.chest);
  bone(k, 'neck', 'chest', j.neck);
  bone(k, 'head', 'neck', j.head);
  bone(k, 'loinF', 'hips', [0, j.hips[1], j.hips[2] + j.loin]);
  bone(k, 'loinB', 'hips', [0, j.hips[1], j.hips[2] - j.loin]);
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const m = p => [p[0] * s, p[1], p[2]];
    bone(k, 'shoulder' + side, 'chest', m(j.shoulder));
    bone(k, 'arm' + side, 'shoulder' + side, m(j.arm));
    bone(k, 'fore' + side, 'arm' + side, m(j.elbow));
    bone(k, 'hand' + side, 'fore' + side, m(j.wrist));
    bone(k, 'thigh' + side, 'hips', m(j.hip));
    bone(k, 'shin' + side, 'thigh' + side, m(j.knee));
    bone(k, 'foot' + side, 'shin' + side, m(j.ankle));
  }
}

/**
 * A point part way between two others.
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t
 * @return {!Array<number>}
 */
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Mirrors a point to a side: s 1 is the left (+x), -1 the right.
 * @param {!Array<number>} p
 * @param {number} s
 * @return {!Array<number>}
 */
function side(p, s) {
  return [p[0] * s, p[1], p[2]];
}

// -------------------------------------------------------------------- orc

const ORC = {
  hips: [0, 0.98, 0],
  spine: [0, 1.2, 0.02],
  chest: [0, 1.48, 0.04],
  neck: [0, 1.9, 0.12],
  head: [0, 1.98, 0.3],
  loin: 0.3,
  shoulder: [0.42, 1.8, 0],
  arm: [0.68, 1.74, 0],
  elbow: [0.8, 1.3, 0.02],
  wrist: [0.85, 0.9, 0.1],
  hip: [0.24, 0.98, 0],
  knee: [0.3, 0.55, 0.07],
  ankle: [0.3, 0.14, -0.02],
};

// The orc's torso as rings: height, depth, side, front and back radius, bone
// (and the bone it blends to, by how much). Gear for the chest follows it.
const TORSO = [
  [0.86, 0.0, 0.33, 0.25, 0.25, 'hips'],
  [1.0, 0.01, 0.35, 0.27, 0.26, 'hips'],
  [1.15, 0.03, 0.38, 0.3, 0.28, 'spine'],
  [1.32, 0.05, 0.44, 0.33, 0.3, 'spine', 'chest', 0.4],
  [1.5, 0.06, 0.5, 0.37, 0.36, 'chest'],
  [1.66, 0.05, 0.55, 0.37, 0.42, 'chest'],
  [1.8, 0.02, 0.52, 0.32, 0.45, 'chest'],
  [1.92, 0.07, 0.38, 0.25, 0.36, 'chest', 'neck', 0.3],
  [2.0, 0.15, 0.2, 0.15, 0.2, 'neck'],
];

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

// ------------------------------------------------------------------ gear

// Where the hero's gear is painted on its own 512 px texture.
const GT = {
  leather: [0, 0, 128, 128],
  hide: [128, 0, 128, 128],
  fur: [256, 0, 128, 128],
  chain: [384, 0, 128, 128],
  brass: [0, 128, 128, 128],
  steel: [128, 128, 128, 128],
  wood: [256, 128, 64, 128],
  bone: [320, 128, 64, 128],
  gold: [384, 128, 128, 64],
  gem: [384, 192, 128, 64],
  loden: [0, 256, 128, 128],
  black: [128, 256, 128, 128],
  blade: [256, 256, 128, 128],
  iron: [384, 256, 128, 128],
  cuff: [0, 384, 128, 64],
};

/**
 * Paints leather, fur, chain mail, metals, wood, loden and a gem.
 * @return {!THREE.Texture}
 */
function paintGear() {
  const g = canvas(512);
  const rand = rng(57);
  const L = GT.leather;
  fill(g, L, ['#8e6236', '#6e4822', '#4e3218']);
  mottle(g, L, ['#5a3a1a', '#c8925a'], 40, 10, 0.25, rand);
  for (const x of [8, 120]) {
    stitches(g, L[0] + x, L[1], L[0] + x, L[1] + L[3], '#f0dcb0', 7);
  }
  const H = GT.hide;
  fill(g, H, ['#5a3a20', '#3a2410']);
  mottle(g, H, ['#2a1808', '#7a5232'], 40, 10, 0.3, rand);
  // the green and white embroidery of a Lederhose
  for (let y = 16; y < 128; y += 36) {
    line(
      g,
      [
        [H[0] + 20, H[1] + y],
        [H[0] + 64, H[1] + y + 14],
        [H[0] + 108, H[1] + y],
      ],
      '#5a9a4a',
      3,
      0.9,
    );
    line(
      g,
      [
        [H[0] + 30, H[1] + y + 6],
        [H[0] + 64, H[1] + y + 18],
        [H[0] + 98, H[1] + y + 6],
      ],
      '#f0ead8',
      2,
      0.8,
    );
  }
  fill(g, GT.fur, ['#a8a298', '#7a746a', '#5a544c']);
  strokes(g, GT.fur, ['#3a3630', '#d8d2c8', '#6a645c'], 420, 14, 2, Math.PI / 2, 0.4, rand);
  const C = GT.chain;
  fill(g, C, ['#c4cad2', '#9aa0a8']);
  for (let y = 3; y < C[3]; y += 6) {
    for (let x = (y / 6) % 2 ? 4 : 0; x < C[2] + 4; x += 8) {
      g.strokeStyle = 'rgba(40,44,50,0.6)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(C[0] + x, C[1] + y, 3.4, 0, Math.PI * 2);
      g.stroke();
      blob(g, C[0] + x - 1, C[1] + y - 2, 1.5, 1, '#ffffff', 0.7);
    }
  }
  fill(g, GT.brass, ['#f8dc88', '#c89a40', '#8a6420']);
  blob(g, GT.brass[0] + 64, GT.brass[1] + 30, 50, 14, '#fff8d8', 0.5);
  fill(g, GT.steel, ['#e8ecf0', '#a0a8b0', '#5a6068']);
  blob(g, GT.steel[0] + 64, GT.steel[1] + 30, 50, 12, '#ffffff', 0.4);
  fill(g, GT.wood, ['#a07850', '#6a4a2a']);
  strokes(g, GT.wood, ['#4a3018', '#c09060'], 50, 40, 1.5, 0, 0.1, rand);
  fill(g, GT.bone, ['#fbf4e0', '#d8c8a4', '#a8987a']);
  fill(g, GT.gold, ['#fff4b0', '#e8b830', '#9a6a10']);
  blob(g, GT.gold[0] + 64, GT.gold[1] + 20, 50, 10, '#ffffff', 0.5);
  fill(g, GT.gem, ['#f0c0ff', '#a040f0', '#4a0a8a']);
  blob(g, GT.gem[0] + 50, GT.gem[1] + 20, 20, 10, '#ffffff', 0.8);
  fill(g, GT.loden, ['#728262', '#4a5a3e']);
  mottle(g, GT.loden, ['#3a4a2e', '#8a9a7a'], 80, 4, 0.3, rand);
  fill(g, GT.black, ['#4a4a52', '#18181c', '#0a0a0c']);
  blob(g, GT.black[0] + 64, GT.black[1] + 34, 46, 16, '#9aa0b0', 0.45);
  fill(g, GT.blade, ['#ffffff', '#d0d8e0', '#8a929c']);
  fill(g, GT.iron, ['#6a6a72', '#3a3a40', '#222226']);
  fill(g, GT.cuff, ['#3a6a3a', '#244a24']);
  return texture(g);
}

let gearMats = null;

/**
 * The gear's material by quality: rare gear has a blue sheen, epic gear
 * glows purple (and pulses, see shimmer()).
 * @param {string=} quality
 * @return {!THREE.Material}
 */
function gearMat(quality) {
  if (!gearMats) {
    const base = paintMat(paintGear());
    const glow = (color, k) => Object.assign(base.clone(), {emissive: new THREE.Color(color), emissiveIntensity: k});
    gearMats = {base, rare: glow('#3a6adf', 0.22), epic: glow('#c870ff', 0.9)};
  }
  return gearMats[quality] || gearMats.base;
}

/**
 * Lets epic gear pulse; call once a frame.
 * @param {number} time Seconds.
 */
export function shimmer(time) {
  if (gearMats) {
    gearMats.epic.emissiveIntensity = 0.8 + 0.4 * Math.sin(time * 3);
  }
}

// Where the right fist holds a weapon; it points ahead and a little up.
const FIST = [-ORC.wrist[0] - 0.01, ORC.wrist[1] - 0.1, ORC.wrist[2] + 0.04];
const AHEAD = [0, 0.35, 1];
const HAND = aim(FIST, AHEAD, 0);
// The weapon's flat side: across the haft, as an axe blade stands.
const FLAT = (y = 0) => aim(along(y), AHEAD, Math.PI / 2);
const along = y => new THREE.Vector3(0, y, 0).applyMatrix4(HAND).toArray();
const ACROSS = new THREE.Vector3(1, 0, 0).transformDirection(FLAT()).toArray();

/**
 * A weapon's shaft in the right fist, from `a` to `b` metres along it.
 * @param {!Object} k
 * @param {number} a
 * @param {number} b
 * @param {number} r
 * @param {!Array<number>=} tile
 */
function shaft(k, a, b, r, tile = GT.wood) {
  loft(
    k,
    [
      {at: [0, a, 0], r: r * 1.15},
      {at: [0, a + 0.1, 0], r},
      {at: [0, b, 0], r: r * 0.92},
    ],
    {seg: 7, tile, bone: 'handR', matrix: HAND, dome: 0.3},
  );
}

/**
 * Chest gear: the torso's rings between two heights, a little wider.
 * @param {!Object} k
 * @param {number} from
 * @param {number} to
 * @param {number} grow
 * @param {!Array<number>} tile
 * @param {!Object=} o more loft options
 */
function shell(k, from, to, grow, tile, o = {}) {
  const rings = TORSO.filter(r => r[0] >= from && r[0] <= to);
  loft(
    k,
    rings.map(([y, z, rs, rf, rb, bone, to2, w]) => ({at: [0, y, z], r: [rs * grow, rf * grow, rb * grow], bone, to: to2, w})),
    {seg: 16, tile, sq: 2.3, cap: [false, false], ...o},
  );
}

/**
 * Trousers: both legs from `from` (0 the ankle, 0.5 the knee, 1 the hip)
 * up to the belt, a little wider than the legs.
 * @param {!Object} k
 * @param {number} from
 * @param {number} grow
 * @param {!Array<number>} tile
 */
function trousers(k, from, grow, tile) {
  const J = ORC;
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const hp = side(J.hip, s);
    const kn = side(J.knee, s);
    const an = side(J.ankle, s);
    // where on the leg, its radius, its bones
    const at = t => (t <= 0.5 ? mix(an, kn, t * 2) : mix(kn, hp, (t - 0.5) * 2));
    const rings = [
      [from, from < 0.5 ? 0.15 : 0.18, from < 0.5 ? 'shin' : 'thigh'],
      [0.5, 0.16, 'shin', 'thigh', 0.5],
      [0.725, [0.19, 0.2, 0.19], 'thigh'],
      [1, 0.22, 'thigh', 'hips', 0.2],
    ].filter(r => r[0] >= from);
    loft(
      k,
      [
        ...rings.map(([t, r, b, to, w]) => ({
          at: at(t),
          r: typeof r === 'number' ? r * grow : r.map(v => v * grow),
          bone: b + (b === 'hips' ? '' : sd),
          to: to && to + (to === 'hips' ? '' : sd),
          w,
        })),
        {at: [hp[0] * 0.7, hp[1] + 0.1, 0], r: 0.23 * grow, bone: 'hips'},
      ],
      {seg: 12, tile, flip: s < 0, cap: [false, false]},
    );
  }
}

/**
 * Shoes over the orc's boots, and a shaft up the shin for boots.
 * @param {!Object} k
 * @param {!Array<number>} tile
 * @param {boolean} tall
 */
function shoes(k, tile, tall) {
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const x = side([ORC.ankle[0], 0, 0], s)[0];
    loft(
      k,
      [
        {at: [x, 0.1, -0.15], r: [0.125, 0.09, 0.08]},
        {at: [x, 0.115, -0.04], r: [0.145, 0.115, 0.11]},
        {at: [x, 0.095, 0.12], r: [0.155, 0.09, 0.1]},
        {at: [x, 0.075, 0.28], r: [0.13, 0.065, 0.075]},
      ],
      {seg: 10, tile, bone: 'foot' + sd, front: [0, 1, 0], sq: 2.6, dome: 0.6},
    );
    if (tall) {
      loft(
        k,
        [
          {at: [x, 0.08, -0.02], r: 0.15},
          {at: [x, 0.3, 0], r: 0.205},
          {at: [x, 0.44, 0.01], r: 0.215},
          {at: [x, 0.5, 0.02], r: 0.235},
        ],
        {seg: 14, tile, bone: 'shin' + sd, cap: [false, false]},
      );
      loft(
        k,
        [
          {at: [x, 0.43, 0.01], r: 0.235},
          {at: [x, 0.5, 0.02], r: 0.25},
        ],
        {seg: 14, tile: GT.leather, bone: 'shin' + sd, cap: [false, false]},
      );
    }
  }
}

/**
 * A cap over the head, from the brow up; the topknot pokes out on top.
 * @param {!Object} k
 * @param {number} grow
 * @param {!Array<number>} tile
 */
function cap(k, grow, tile) {
  loft(
    k,
    [
      {at: [0, 2.08, 0.34], r: [0.2 * grow, 0.2 * grow, 0.2 * grow]},
      {at: [0, 2.16, 0.32], r: [0.18 * grow, 0.14 * grow, 0.19 * grow]},
      {at: [0, 2.23, 0.29], r: [0.145 * grow, 0.1 * grow, 0.155 * grow]},
      {at: [0, 2.28, 0.27], r: [0.085 * grow, 0.06 * grow, 0.095 * grow]},
    ],
    {seg: 14, tile, bone: 'head', sq: 2.4, cap: [false, true], dome: 0.6},
  );
}

// What each piece of gear looks like on the hero.
const GEAR = {
  axt(k) {
    // the two-handed axe the hero starts with
    shaft(k, -0.4, 1.25, 0.032);
    horn(k, along(1.25), AHEAD, 0.22, 0.04, {tile: GT.steel, bone: 'handR'});
    horn(k, along(-0.4), [0, -0.35, -1], 0.1, 0.045, {tile: GT.steel, bone: 'handR'});
    const blade = [
      [0.03, 0.13],
      [0.16, 0.18],
      [0.34, 0.36],
      [0.42, 0.24],
      [0.47, 0.08],
      [0.48, -0.06],
      [0.44, -0.24],
      [0.36, -0.4],
      [0.16, -0.2],
      [0.03, -0.12],
    ];
    for (const s of [-1, 1]) {
      slab(
        k,
        blade.map(([x, y]) => [x * s, y]),
        0.035,
        {tile: GT.blade, bone: 'handR', bulge: 0.02, matrix: FLAT(1.06)},
      );
    }
  },
  beil(k) {
    // one bearded blade and an iron poll
    shaft(k, -0.3, 1.0, 0.03);
    slab(
      k,
      [
        [0.03, 0.1],
        [0.18, 0.15],
        [0.32, 0.2],
        [0.36, 0.02],
        [0.34, -0.2],
        [0.24, -0.12],
        [0.03, -0.08],
      ],
      0.035,
      {tile: GT.blade, bone: 'handR', bulge: 0.015, matrix: FLAT(0.88)},
    );
    slab(
      k,
      [
        [-0.03, 0.09],
        [-0.13, 0.06],
        [-0.13, -0.06],
        [-0.03, -0.09],
      ],
      0.07,
      {tile: GT.iron, bone: 'handR', matrix: FLAT(0.88)},
    );
  },
  keilerzahn(k) {
    // two of the old boar's tusks lashed to the haft
    shaft(k, -0.4, 1.2, 0.035);
    loft(
      k,
      [
        {at: [0, 0.95, 0], r: 0.05},
        {at: [0, 1.12, 0], r: 0.05},
      ],
      {seg: 7, tile: GT.leather, bone: 'handR', matrix: HAND, cap: [false, false]},
    );
    for (const s of [-1, 1]) {
      const dir = ACROSS.map((v, i) => v * s + AHEAD[i] * 0.25 + (i === 1 ? -0.1 : 0));
      horn(k, along(1.03), dir, 0.55, 0.075, {tile: GT.bone, bone: 'handR', seg: 8, bend: [0, 0.4]});
    }
    horn(k, along(1.2), AHEAD, 0.25, 0.05, {tile: GT.bone, bone: 'handR', seg: 7});
  },
  knueppel(k) {
    // an oak club, thick at the end, studded with nails
    loft(
      k,
      [
        {at: [0, -0.3, 0], r: 0.04},
        {at: [0, 0.3, 0], r: 0.045},
        {at: [0, 0.8, 0], r: 0.095},
        {at: [0, 1.0, 0], r: 0.085},
      ],
      {seg: 8, tile: GT.wood, bone: 'handR', matrix: HAND, dome: 0.4},
    );
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4;
      const y = 0.62 + (i % 4) * 0.1;
      const out = [Math.cos(a), 0, Math.sin(a)];
      const base = new THREE.Vector3(out[0] * 0.08, y, out[2] * 0.08).applyMatrix4(HAND).toArray();
      horn(k, base, new THREE.Vector3(...out).transformDirection(HAND).toArray(), 0.07, 0.02, {tile: GT.iron, bone: 'handR', seg: 4});
    }
  },
  hackl(k) {
    // the butcher's cleaver: a short handle, a broad square blade
    shaft(k, -0.25, 0.45, 0.032);
    slab(
      k,
      [
        [-0.04, 0.4],
        [0.26, 0.4],
        [0.28, 0.78],
        [-0.04, 0.8],
      ],
      0.03,
      {tile: GT.blade, bone: 'handR', bulge: 0.008, matrix: FLAT()},
    );
  },
  mistgabel(k) {
    // a long haft, a crossbar and three tines
    shaft(k, -0.6, 1.4, 0.03);
    const bar = FLAT(1.4);
    loft(
      k,
      [
        {at: [-0.13, 0, 0], r: 0.025},
        {at: [0.13, 0, 0], r: 0.025},
      ],
      {seg: 6, tile: GT.iron, bone: 'handR', matrix: bar, front: [0, 0, 1]},
    );
    for (const x of [-0.12, 0, 0.12]) {
      horn(k, new THREE.Vector3(x, 0, 0).applyMatrix4(bar).toArray(), AHEAD, 0.4, 0.02, {tile: GT.iron, bone: 'handR', seg: 5});
    }
  },
  stab(k) {
    // the forester's staff: a gnarled knob holding a purple stone
    shaft(k, -0.9, 1.0, 0.035);
    loft(
      k,
      [
        {at: [0, 0.98, 0], r: 0.045},
        {at: [0, 1.08, 0], r: 0.075},
        {at: [0, 1.16, 0], r: 0.05},
      ],
      {seg: 7, tile: GT.wood, bone: 'handR', matrix: HAND, cap: [false, false]},
    );
    loft(
      k,
      [
        {at: [0, 1.1, 0], r: 0.02},
        {at: [0, 1.18, 0], r: 0.065},
        {at: [0, 1.28, 0], r: 0.01},
      ],
      {seg: 6, tile: GT.gem, bone: 'handR', matrix: HAND},
    );
  },
  schwert(k) {
    // the Schwert der tausend Wahrheiten: gold hilt, a long bright blade
    shaft(k, -0.25, 0.1, 0.035, GT.leather);
    loft(
      k,
      [
        {at: [0, -0.36, 0], r: 0.03},
        {at: [0, -0.31, 0], r: 0.065},
        {at: [0, -0.25, 0], r: 0.03},
      ],
      {seg: 8, tile: GT.gold, bone: 'handR', matrix: HAND},
    );
    slab(
      k,
      [
        [-0.3, 0.09],
        [0.3, 0.09],
        [0.34, 0.13],
        [0.3, 0.16],
        [-0.3, 0.16],
        [-0.34, 0.13],
      ],
      0.07,
      {tile: GT.gold, bone: 'handR', bulge: 0.02, matrix: FLAT()},
    );
    slab(
      k,
      [
        [-0.07, 0.15],
        [0.07, 0.15],
        [0.065, 1.35],
        [0, 1.58],
        [-0.065, 1.35],
      ],
      0.035,
      {tile: GT.blade, bone: 'handR', bulge: 0.015, matrix: FLAT()},
    );
    loft(
      k,
      [
        {at: [0, 0.1, 0], r: 0.01},
        {at: [0, 0.125, 0], r: 0.05},
        {at: [0, 0.15, 0], r: 0.01},
      ],
      {seg: 6, tile: GT.gem, bone: 'handR', matrix: FLAT(), front: [0, 0, 1]},
    );
  },
  kappe(k) {
    // a leather cap with a short peak
    cap(k, 1.04, GT.leather);
    slab(
      k,
      [
        [-0.15, 0],
        [0.15, 0],
        [0.11, 0.13],
        [-0.11, 0.13],
      ],
      0.02,
      {tile: GT.leather, bone: 'head', matrix: new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.25).setPosition(0, 2.1, 0.5)},
    );
  },
  feuerhelm(k) {
    // an old fire helmet: black shell, brass comb and badge, a neck guard
    cap(k, 1.14, GT.black);
    loft(
      k,
      [
        {at: [0, 2.06, 0.34], r: 0.235},
        {at: [0, 2.1, 0.34], r: 0.232},
      ],
      {seg: 14, tile: GT.brass, bone: 'head', sq: 2.4, cap: [false, false]},
    );
    slab(
      k,
      [
        [-0.2, 0],
        [0.2, 0],
        [0.24, 0.2],
        [-0.24, 0.2],
      ],
      0.02,
      {tile: GT.black, bone: 'head', matrix: new THREE.Matrix4().makeRotationX(-2.0).setPosition(0, 2.1, 0.16)},
    );
    slab(
      k,
      [
        [-0.22, 0],
        [0.22, 0],
        [0.19, 0.05],
        [0.1, 0.1],
        [0, 0.11],
        [-0.1, 0.1],
        [-0.19, 0.05],
      ],
      0.035,
      {tile: GT.brass, bone: 'head', matrix: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 2.24, 0.3)},
    );
    slab(
      k,
      [
        [-0.05, 0.05],
        [0.05, 0.05],
        [0.05, -0.02],
        [0, -0.06],
        [-0.05, -0.02],
      ],
      0.02,
      {tile: GT.brass, bone: 'head', bulge: 0.01, matrix: new THREE.Matrix4().setPosition(0, 2.15, 0.505)},
    );
  },
  wams(k) {
    shell(k, 1.0, 1.8, 1.05, GT.leather);
  },
  wolfsweste(k) {
    // shaggy grey fur, longer at the hem
    shell(k, 1.15, 1.92, 1.09, GT.fur, {
      shape: (p, u, v, i, j) => {
        if (i === 0 && j % 2) {
          p.y -= 0.06;
        }
      },
    });
  },
  kettenhemd(k) {
    shell(k, 0.86, 1.92, 1.04, GT.chain);
  },
  lederhose(k) {
    // with braces over the chest and the embroidered bar between them
    trousers(k, 0.6, 1.08, GT.hide);
    const surface = (y, front) => {
      const i = Math.max(
        1,
        TORSO.findIndex(r => r[0] >= y),
      );
      const [a, b] = [TORSO[i - 1], TORSO[i]];
      const t = (y - a[0]) / (b[0] - a[0]);
      const z = a[1] + (b[1] - a[1]) * t;
      const r = front ? a[3] + (b[3] - a[3]) * t : a[4] + (b[4] - a[4]) * t;
      return [z + (front ? 1 : -1) * (r * 1.04 + 0.012), t < 0.5 ? a[5] : b[5]];
    };
    for (const front of [true, false]) {
      for (const s of [-1, 1]) {
        loft(
          k,
          [1.04, 1.25, 1.45, 1.65, 1.82].map(y => {
            const [z, bone] = surface(y, front);
            return {at: [s * 0.17, y, z], r: [0.035, 0.012], bone};
          }),
          {seg: 6, tile: GT.hide, front: [0, 0, 1], cap: [false, false]},
        );
      }
    }
    const [z] = surface(1.5, true);
    slab(
      k,
      [
        [-0.2, -0.05],
        [0.2, -0.05],
        [0.2, 0.05],
        [-0.2, 0.05],
      ],
      0.02,
      {tile: GT.hide, bone: 'chest', bulge: 0.01, matrix: new THREE.Matrix4().setPosition(0, 1.5, z + 0.01)},
    );
  },
  trachtenhose(k) {
    // knee breeches of loden with a green band under the knee
    trousers(k, 0.4, 1.08, GT.loden);
    for (const s of [-1, 1]) {
      const at = mix(side(ORC.ankle, s), side(ORC.knee, s), 0.8);
      loft(
        k,
        [
          {at: [at[0], at[1] - 0.03, at[2]], r: 0.172},
          {at: [at[0], at[1] + 0.04, at[2]], r: 0.175},
        ],
        {seg: 12, tile: GT.cuff, bone: s > 0 ? 'shinL' : 'shinR', cap: [false, false]},
      );
    }
  },
  haferl(k) {
    shoes(k, GT.leather, false);
  },
  stiefel(k) {
    shoes(k, GT.hide, true);
  },
};

const gearBuilt = new Map();

/**
 * The mesh of a piece of gear, built once.
 * @param {string} id
 * @return {!THREE.BufferGeometry}
 */
function gearGeo(id) {
  if (!gearBuilt.has(id)) {
    const k = kit(512, DETAIL.orc[0]);
    bipedBones(k, ORC);
    GEAR[id](k);
    gearBuilt.set(id, finish(k).geo);
  }
  return gearBuilt.get(id);
}

/**
 * Puts gear on an orc, in place of what it wore: each piece is a mesh of
 * its own on the orc's skeleton, so it bends as the orc moves.
 * @param {!Object} m From makeOrc().
 * @param {!Array<string>} worn Item ids (loot.js); unknown ones are skipped.
 */
export function dress(m, worn) {
  for (const g of m.gear || []) {
    m.root.remove(g);
  }
  m.gear = worn
    .filter(id => Object.hasOwn(GEAR, id))
    .map(id => {
      const mesh = new THREE.SkinnedMesh(gearGeo(id), gearMat(ITEMS[id]?.quality));
      mesh.bind(m.mesh.skeleton, m.mesh.bindMatrix);
      mesh.castShadow = true;
      mesh.boundingSphere = m.mesh.boundingSphere;
      m.root.add(mesh);
      return mesh;
    });
}

// -------------------------------------------------------------- villagers

const HUMAN = {
  hips: [0, 0.95, 0],
  spine: [0, 1.12, 0],
  chest: [0, 1.34, 0],
  neck: [0, 1.6, 0.02],
  head: [0, 1.68, 0.04],
  loin: 0.2,
  shoulder: [0.18, 1.52, 0],
  arm: [0.34, 1.5, 0],
  elbow: [0.42, 1.17, -0.02],
  wrist: [0.46, 0.88, 0.03],
  hip: [0.13, 0.94, 0],
  knee: [0.14, 0.52, 0.03],
  ankle: [0.14, 0.11, -0.01],
};

// A villager's 512 px texture.
const VT = {
  torso: [0, 0, 256, 256],
  head: [256, 0, 128, 128],
  hair: [384, 0, 128, 128],
  arm: [256, 128, 128, 256],
  leg: [384, 128, 128, 256],
  skirt: [0, 256, 256, 128],
  apron: [0, 384, 128, 128],
  hat: [128, 384, 128, 64],
  feather: [128, 448, 64, 64],
  shoe: [192, 448, 64, 64],
  skin: [256, 384, 64, 64],
  beard: [320, 384, 64, 64],
  metal: [384, 384, 64, 64],
};

/**
 * A colour made lighter (f > 1) or darker (f < 1), as a CSS string.
 * @param {string} hex
 * @param {number} f
 * @return {string}
 */
function shade(hex, f) {
  const c = new THREE.Color(hex);
  const t = f > 1 ? new THREE.Color('#fff4e0') : new THREE.Color('#140a04');
  c.lerp(t, f > 1 ? Math.min(1, f - 1) : 1 - f);
  return '#' + c.getHexString();
}

/**
 * Paints cloth: the colour with soft folds and a woven grain.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {string} color
 * @param {function(): number} rand
 */
function clothTile(g, r, color, rand) {
  fill(g, r, [shade(color, 1.12), color, shade(color, 0.72)]);
  g.globalAlpha = 0.35;
  strokes(g, r, [shade(color, 0.6), shade(color, 1.3)], Math.round(r[2] * 0.12), r[3] * 0.5, r[2] * 0.03, 0, 0.15, rand);
  g.globalAlpha = 1;
  mottle(g, r, [shade(color, 1.2), shade(color, 0.8)], 20, r[2] * 0.15, 0.15, rand);
  roundShade(g, r, shade(color, 0.4), 0.35);
}

/**
 * Paints a villager's clothes, face and hair.
 * @param {!Object} look
 * @param {number} seed
 * @return {!THREE.Texture}
 */
function paintVillager(look, seed) {
  const g = canvas(512);
  const rand = rng(seed);
  const skin = look.skin || '#e8b896';
  const shirt = look.shirt || '#f0ece0';
  const hair = look.hair || '#5a3a20';
  const pants = look.pants || '#4a3322';
  const longPants = look.long || new THREE.Color(pants).getHSL({h: 0, s: 0, l: 0}).l > 0.5;
  const bare = !!look.troll;
  const skinTile = r => {
    fill(g, r, [shade(skin, 1.08), skin, shade(skin, 0.8)]);
    mottle(g, r, [shade(skin, 0.85), '#e89080', shade(skin, 1.1)], 12, r[2] * 0.2, 0.15, rand);
  };
  // torso: shirt, then vest, bodice or braces over it, trousers below
  const T = VT.torso;
  const ty = h => T[1] + (1 - (h - 0.88) / 0.78) * T[3];
  const cx = T[0] + T[2] / 2;
  if (bare) {
    skinTile(T);
    roundShade(g, T, shade(skin, 0.5), 0.4);
    for (const s of [-1, 1]) {
      blob(g, cx + s * 40, ty(1.45), 40, 26, shade(skin, 1.25), 0.4);
    }
    blob(g, cx, ty(1.12), 50, 40, shade(skin, 1.15), 0.3);
  } else {
    clothTile(g, T, shirt, rand);
    // collar and placket
    line(
      g,
      [
        [cx - 22, ty(1.64)],
        [cx, ty(1.56)],
        [cx + 22, ty(1.64)],
      ],
      shade(shirt, 0.6),
      5,
    );
  }
  if (look.dress) {
    const d = look.dress;
    g.fillStyle = d;
    g.fillRect(T[0], ty(1.42), T[2], ty(1.0) - ty(1.42));
    clothTile(g, [T[0], ty(1.42), T[2], ty(1.0) - ty(1.42)], d, rand);
    // a low square neckline with the white blouse, laced bodice
    g.fillStyle = shirt;
    g.beginPath();
    g.ellipse(cx, ty(1.42), 42, 22, 0, 0, Math.PI);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const y = ty(1.36 - i * 0.07);
      line(
        g,
        [
          [cx - 12, y],
          [cx + 12, y + 10],
        ],
        '#e8d8a0',
        3,
      );
      line(
        g,
        [
          [cx + 12, y],
          [cx - 12, y + 10],
        ],
        '#e8d8a0',
        3,
      );
      rivet(g, cx - 14, y, 3, '#d8d8d0');
      rivet(g, cx + 14, y, 3, '#d8d8d0');
    }
    // trim along the neckline
    line(
      g,
      [
        [cx - 44, ty(1.42)],
        [cx + 44, ty(1.42)],
      ],
      '#c83a2a',
      5,
    );
    fill(g, [T[0], ty(1.0), T[2], T[1] + T[3] - ty(1.0)], [d, shade(d, 0.6)]);
  } else {
    fill(g, [T[0], ty(1.0), T[2], T[1] + T[3] - ty(1.0)], [shade(pants, 1.1), shade(pants, 0.7)]);
    line(
      g,
      [
        [T[0], ty(1.0)],
        [T[0] + T[2], ty(1.0)],
      ],
      shade(pants, 0.4),
      8,
    );
    if (!look.vest && !longPants && !bare) {
      // braces with the embroidered chest bar of lederhosen
      for (const s of [-1, 1]) {
        line(
          g,
          [
            [cx + s * 30, ty(1.0)],
            [cx + s * 30, ty(1.6)],
          ],
          shade(pants, 0.8),
          14,
        );
        line(
          g,
          [
            [T[0] + T[2] / 2 + s * 108, ty(1.62)],
            [T[0] + T[2] / 2 + s * 98, ty(1.0)],
          ],
          shade(pants, 0.8),
          14,
        );
      }
      g.fillStyle = shade(pants, 0.9);
      g.fillRect(cx - 38, ty(1.36), 76, 18);
      for (let i = 0; i < 5; i++) {
        blob(g, cx - 26 + i * 13, ty(1.36) + 9, 4, 4, '#f4f0e0', 1);
      }
    }
  }
  if (look.vest) {
    const v = look.vest;
    for (const [x0, x1] of [
      [T[0], cx - 14],
      [cx + 14, T[0] + T[2]],
    ]) {
      clothTile(g, [x0, ty(1.62), x1 - x0, ty(0.98) - ty(1.62)], v, rand);
    }
    // a V of shirt at the neck
    g.fillStyle = shirt;
    g.beginPath();
    g.moveTo(cx - 34, ty(1.62));
    g.lineTo(cx + 34, ty(1.62));
    g.lineTo(cx, ty(1.38));
    g.fill();
    for (let i = 0; i < 6; i++) {
      rivet(g, cx - 18, ty(1.36 - i * 0.065), 5, '#e8e8f0');
      rivet(g, cx + 18, ty(1.36 - i * 0.065), 5, '#e8e8f0');
    }
    line(
      g,
      [
        [cx - 14, ty(1.4)],
        [cx - 14, ty(0.98)],
      ],
      shade(v, 0.4),
      3,
    );
    line(
      g,
      [
        [cx + 14, ty(1.4)],
        [cx + 14, ty(0.98)],
      ],
      shade(v, 0.4),
      3,
    );
  }
  edges(g, T, 0.02, 0.04, 0.4);

  // face
  const H = VT.head;
  skinTile(H);
  const hx = H[0] + H[2] / 2;
  const hy = v => H[1] + (1 - v) * H[3];
  for (const s of [-1, 1]) {
    blob(g, hx + s * 16, hy(0.6), 12, 8, '#5a2a10', 0.35);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(hx + s * 15, hy(0.585), 6.5, 4.2, 0, 0, Math.PI * 2);
    g.fill();
    blob(g, hx + s * 14, hy(0.585), 3.6, 3.8, look.troll ? '#ffd030' : look.dress ? '#2a5a9a' : '#4a3018', 1);
    blob(g, hx + s * 14, hy(0.585), 1.6, 1.6, '#000000', 1);
    line(
      g,
      [
        [hx + s * 8, hy(0.615)],
        [hx + s * 15, hy(0.63)],
        [hx + s * 22, hy(0.61)],
      ],
      '#3a1a0a',
      2.2,
    );
    line(
      g,
      [
        [hx + s * 5, hy(0.68)],
        [hx + s * 15, hy(0.71)],
        [hx + s * 25, hy(0.67)],
      ],
      shade(hair, 0.7),
      4.5,
    );
    blob(g, hx + s * 22, hy(0.42), 11, 8, '#e06a5a', 0.4);
  }
  line(
    g,
    [
      [hx - 10, hy(0.3)],
      [hx, hy(0.28)],
      [hx + 10, hy(0.3)],
    ],
    '#8a3a2a',
    3,
  );
  if (look.dress) {
    line(
      g,
      [
        [hx - 8, hy(0.29)],
        [hx + 8, hy(0.29)],
      ],
      '#c84a4a',
      4,
    );
  }
  fill(g, [H[0], H[1], H[2], 26], [shade(hair, 1), shade(skin, 0.95)]);
  skinTile(VT.skin);

  // hair, beard
  const HR = VT.hair;
  fill(g, HR, [shade(hair, 1.15), hair, shade(hair, 0.65)]);
  g.globalAlpha = 0.35;
  strokes(g, HR, [shade(hair, 1.3), shade(hair, 0.7)], 120, 30, 2.5, 0, 0.2, rand);
  g.globalAlpha = 1;
  fill(g, [HR[0], HR[1] + 30, HR[2], 18], ['rgba(255,240,220,0)', 'rgba(255,240,220,0.25)', 'rgba(255,240,220,0)']);
  const BD = VT.beard;
  const beard = look.beard || hair;
  fill(g, BD, [shade(beard, 1.1), shade(beard, 0.75)]);
  g.globalAlpha = 0.4;
  strokes(g, BD, [shade(beard, 1.3), shade(beard, 0.6)], 70, 14, 2, 0, 0.3, rand);
  g.globalAlpha = 1;

  // arms: sleeves, rolled up to the elbow unless a dark shirt
  const A = VT.arm;
  const rolled = !look.vest || look.dress;
  clothTile(g, A, shirt, rand);
  if (bare) {
    skinTile(A);
    roundShade(g, A, shade(skin, 0.5), 0.4);
  } else if (rolled) {
    skinTile([A[0], A[1] + A[3] * 0.55, A[2], A[3] * 0.45]);
    fill(g, [A[0], A[1] + A[3] * 0.48, A[2], A[3] * 0.09], [shade(shirt, 1.1), shade(shirt, 0.75)]);
    line(
      g,
      [
        [A[0], A[1] + A[3] * 0.52],
        [A[0] + A[2], A[1] + A[3] * 0.52],
      ],
      shade(shirt, 0.6),
      2,
    );
  } else {
    fill(g, [A[0], A[1] + A[3] * 0.92, A[2], A[3] * 0.08], [shade(shirt, 0.8), shade(shirt, 0.6)]);
  }

  // legs: knee breeches and wool socks, long trousers, or stockings
  const L = VT.leg;
  if (bare) {
    skinTile(L);
    fill(g, [L[0], L[1], L[2], L[3] * 0.25], [shade(pants, 1.1), shade(pants, 0.7)]);
  } else if (look.dress) {
    fill(g, L, ['#f4f0e8', '#d8d0c0']);
  } else if (longPants) {
    clothTile(g, L, pants, rand);
  } else {
    fill(g, L, ['#e8e2d4', '#c8c0b0']);
    for (let i = 0; i < 6; i++) {
      line(
        g,
        [
          [L[0] + 10 + i * 20, L[1] + L[3] * 0.55],
          [L[0] + 10 + i * 20, L[1] + L[3]],
        ],
        '#a8a090',
        4,
        0.6,
      );
    }
    const P = [L[0], L[1], L[2], L[3] * 0.52];
    fill(g, P, [shade(pants, 1.15), pants, shade(pants, 0.7)]);
    mottle(g, P, [shade(pants, 1.3), shade(pants, 0.6)], 30, 20, 0.3, rand);
    // embroidered side seam and the knee band
    for (let i = 0; i < 5; i++) {
      blob(g, L[0] + L[2] * 0.25, L[1] + 20 + i * 22, 5, 7, '#e8dcb0', 0.8);
    }
    fill(g, [L[0], L[1] + L[3] * 0.48, L[2], L[3] * 0.05], [shade(pants, 0.6), shade(pants, 0.4)]);
    rivet(g, L[0] + L[2] * 0.25, L[1] + L[3] * 0.5, 4, '#e8e8e0');
  }
  roundShade(g, L, '#2a1a0a', 0.3);
  // shoes, skirt, apron, hat
  fill(g, VT.shoe, bare ? [shade(skin, 1), shade(skin, 0.7)] : ['#4a3020', '#1a100a']);
  blob(g, VT.shoe[0] + 32, VT.shoe[1] + 20, 20, 8, '#ffffff', 0.15);
  if (look.dress) {
    const S = VT.skirt;
    clothTile(g, S, look.dress, rand);
    for (let i = 0; i < 16; i++) {
      line(
        g,
        [
          [S[0] + i * 16 + 8, S[1]],
          [S[0] + i * 16 + 4, S[1] + S[3]],
        ],
        shade(look.dress, 0.65),
        4,
        0.5,
      );
    }
    fill(g, [S[0], S[1] + S[3] - 16, S[2], 16], ['#c83a2a', '#8a2010']);
    for (let i = 0; i < 16; i++) {
      blob(g, S[0] + 8 + i * 16, S[1] + S[3] - 8, 4, 4, '#f4e8a0', 0.9);
    }
  }
  const AP = VT.apron;
  fill(g, AP, ['#ffffff', '#f0ece4', '#d8d4c8']);
  g.globalAlpha = 0.25;
  strokes(g, AP, ['#b8b4a8', '#ffffff'], 30, 60, 3, 0, 0.1, rand);
  g.globalAlpha = 1;
  if (look.dress) {
    fill(g, AP, ['#f4d8e0', '#e8c0cc', '#d0a8b4']);
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++) {
        blob(g, AP[0] + 10 + i * 22, AP[1] + 10 + j * 22, 3, 3, '#ffffff', 0.7);
      }
    }
  }
  const HT = VT.hat;
  const hat = look.helmet || (look.hat && look.hat !== 'toque' ? look.hat : '#ffffff');
  fill(g, HT, [shade(hat, 1.15), hat, shade(hat, 0.6)]);
  mottle(g, HT, [shade(hat, 1.3), shade(hat, 0.7)], 20, 20, 0.2, rand);
  if (look.hat !== 'toque' && !look.helmet) {
    fill(g, [HT[0], HT[1] + HT[3] * 0.7, HT[2], HT[3] * 0.14], ['#3a2a1a', '#1a1008']);
  }
  if (look.helmet) {
    blob(g, HT[0] + 64, HT[1] + 20, 50, 12, '#ffffff', 0.5);
  }
  const FE = VT.feather;
  fill(g, FE, ['#3a3a3a', '#1a1a1a']);
  strokes(g, FE, ['#a8a8a0', '#5a5a58', '#e8e8e0'], 80, 30, 2, Math.PI, 0.5, rand);
  fill(g, VT.metal, ['#ffffff', '#b8b8c0', '#5a5a60']);
  if (look.troll) {
    // a red mohawk, and ivory for the tusks
    const mohawk = look.mohawk || '#d0401a';
    fill(g, FE, [shade(mohawk, 1.2), mohawk, shade(mohawk, 0.6)]);
    strokes(g, FE, [shade(mohawk, 1.4), shade(mohawk, 0.5)], 80, 30, 2, 0, 0.3, rand);
    fill(g, BD, ['#fffef0', '#f0e8d0', '#c8b890']);
  }
  return texture(g);
}

/**
 * Builds a villager's mesh from how they look.
 * @param {!Object} look
 * @return {!Object}
 */
function buildVillager(look, detail) {
  const k = kit(512, detail);
  const J = HUMAN;
  bipedBones(k, J);
  const fat = look.fat ? 1 : 0;
  const woman = !!look.dress;
  const torso = [
    [0.86, 0, 0.18, 0.13, 0.15, 'hips'],
    [0.98, 0.0, 0.2 + fat * 0.04, 0.15 + fat * 0.05, 0.16, 'hips'],
    [1.12, 0.01, 0.21 + fat * 0.07, 0.15 + fat * 0.13, 0.15, 'spine'],
    [1.28, 0.01, 0.25 + fat * 0.06, 0.17 + fat * 0.1 + (woman ? 0.02 : 0), 0.16, 'spine', 'chest', 0.5],
    [1.42, 0.0, (woman ? 0.24 : 0.28) + fat * 0.03, 0.17 + fat * 0.03 + (woman ? 0.03 : 0), 0.17, 'chest'],
    [1.52, 0.0, woman ? 0.23 : 0.27, 0.13, 0.15, 'chest'],
    [1.58, 0.01, 0.12, 0.09, 0.09, 'chest', 'neck', 0.5],
    [1.68, 0.03, 0.075, 0.075, 0.075, 'neck'],
  ];
  loft(
    k,
    torso.map(([y, z, rs, rf, rb, bone, to, w]) => ({at: [0, y, z], r: [rs, rf, rb], bone, to, w})),
    {seg: 14, tile: VT.torso, sq: 2.2, cap: [true, false]},
  );
  // head: a square jaw, a big nose, ears; built a little larger than life
  const big = new THREE.Matrix4()
    .makeTranslation(0, 1.6, 0.05)
    .multiply(new THREE.Matrix4().makeScale(look.kid ? 1.5 : 1.16, look.kid ? 1.5 : 1.16, look.kid ? 1.5 : 1.16))
    .multiply(new THREE.Matrix4().makeTranslation(0, -1.6, -0.05));
  const head = [
    [1.6, 0.06, 0.08, 0.08, 0.08],
    [1.635, 0.08, 0.1, 0.1, 0.09],
    [1.69, 0.07, woman ? 0.115 : 0.13, 0.12, 0.12],
    [1.76, 0.06, 0.13, 0.12, 0.13],
    [1.83, 0.05, 0.125, 0.11, 0.13],
    [1.89, 0.04, 0.1, 0.08, 0.11],
  ];
  loft(
    k,
    head.map(([y, z, rs, rf, rb]) => ({at: [0, y, z], r: [rs, rf, rb]})),
    {seg: 14, tile: VT.head, bone: 'head', matrix: big, sq: 2.3, dome: 0.6, cap: [false, true]},
  );
  const nose = look.troll ? 0.29 : 0.21;
  loft(
    k,
    [
      {at: [0, 1.77, 0.16], r: [0.024, 0.02]},
      {at: [0, 1.73, nose], r: [0.034, 0.03]},
    ],
    {
      seg: 8,
      tile: VT.skin,
      bone: 'head',
      matrix: big,
      front: [0, 1, 0],
      dome: 0.8,
    },
  );
  for (const s of [-1, 1]) {
    if (look.troll) {
      // long ears swept out and back, tusks curling up out of the jaw
      loft(
        k,
        [
          {at: [s * 0.12, 1.76, 0.04], r: [0.02, 0.05]},
          {at: [s * 0.3, 1.82, -0.04], r: [0.012, 0.035]},
          {at: [s * 0.46, 1.88, -0.1], r: [0.004, 0.006]},
        ],
        {seg: 6, tile: VT.skin, bone: 'head', matrix: big, front: [0, 1, 0]},
      );
      horn(k, [s * 0.07, 1.64, 0.13], [s * 0.4, 1, 0.5], 0.2, 0.025, {tile: VT.beard, bone: 'head', bend: [s * 0.2, 0.1]});
      continue;
    }
    loft(
      k,
      [
        {at: [s * 0.12, 1.75, 0.05], r: [0.015, 0.035]},
        {at: [s * 0.15, 1.76, 0.04], r: [0.01, 0.03]},
      ],
      {seg: 6, tile: VT.skin, bone: 'head', matrix: big, front: [0, 1, 0], dome: 0.8},
    );
  }
  if (look.troll) {
    loft(
      k,
      [
        {at: [0, 1.88, 0.12], r: [0.025, 0.03]},
        {at: [0, 1.98, 0.04], r: [0.03, 0.08]},
        {at: [0, 1.99, -0.08], r: [0.03, 0.08]},
        {at: [0, 1.9, -0.18], r: [0.025, 0.05]},
      ],
      {seg: 6, tile: VT.feather, bone: 'head', matrix: big},
    );
  }
  if (look.helmet) {
    // a hard hat, or the fire brigade's helmet
    loft(
      k,
      [
        {at: [0, 1.85, 0.04], r: 0.2},
        {at: [0, 1.87, 0.04], r: 0.19},
        {at: [0, 1.88, 0.04], r: 0.16},
        {at: [0, 1.97, 0.04], r: 0.15},
        {at: [0, 2.04, 0.04], r: 0.1},
      ],
      {seg: 12, tile: VT.hat, bone: 'head', matrix: big, dome: 0.5, cap: [true, true]},
    );
  }
  // hair: a cap over the skull, longer at the back; a bun for women
  loft(
    k,
    [
      {at: [0, woman ? 1.6 : 1.7, 0.02], r: [0.12, 0.05, 0.12]},
      {at: [0, 1.78, 0.04], r: [0.14, 0.12, 0.145]},
      {at: [0, 1.86, 0.04], r: [0.14, 0.125, 0.14]},
      {at: [0, 1.93, 0.035], r: [0.1, 0.08, 0.11]},
    ],
    {
      seg: 14,
      tile: VT.hair,
      bone: 'head',
      matrix: big,
      dome: 0.5,
      shape: (p, u) => {
        // pull the front in so the face shows
        const front = Math.cos(Math.PI + u * Math.PI * 2);
        if (front > 0.2 && p.y < 1.85) {
          p.z -= (front - 0.2) * 0.16 * Math.min(1, (1.85 - p.y) / 0.05);
        }
      },
    },
  );
  if (woman) {
    loft(
      k,
      [
        {at: [0, 1.8, -0.1], r: 0.07},
        {at: [0, 1.84, -0.16], r: 0.085},
        {at: [0, 1.87, -0.21], r: 0.06},
      ],
      {
        seg: 10,
        tile: VT.hair,
        bone: 'head',
        matrix: big,
        dome: 0.7,
      },
    );
  }
  if (look.beard) {
    loft(
      k,
      [
        {at: [0, 1.555, 0.12], r: [0.07, 0.05, 0.03]},
        {at: [0, 1.6, 0.1], r: [0.13, 0.1, 0.07]},
        {at: [0, 1.66, 0.08], r: [0.148, 0.13, 0.09]},
        {at: [0, 1.72, 0.07], r: [0.145, 0.12, 0.1]},
        {at: [0, 1.77, 0.06], r: [0.14, 0.1, 0.1]},
      ],
      {
        seg: 12,
        tile: VT.beard,
        bone: 'head',
        matrix: big,
        dome: 0.4,
        cap: [true, false],
        shape: (p, u) => {
          // only the front half shows; the back sinks into the head
          const front = Math.cos(Math.PI + u * Math.PI * 2);
          if (front < 0.1) {
            p.z -= 0.08 * (0.1 - front);
            p.x *= 0.92;
          }
        },
      },
    );
    // moustache
    loft(
      k,
      [
        {at: [-0.09, 1.68, 0.17], r: 0.016},
        {at: [-0.04, 1.71, 0.2], r: 0.024},
        {at: [0.04, 1.71, 0.2], r: 0.024},
        {at: [0.09, 1.68, 0.17], r: 0.016},
      ],
      {seg: 6, tile: VT.beard, bone: 'head', matrix: big},
    );
  }
  if (look.hat === 'toque') {
    loft(
      k,
      [
        {at: [0, 1.84, 0.03], r: 0.15},
        {at: [0, 1.96, 0.03], r: 0.155},
        {at: [0, 2.06, 0.03], r: 0.2},
        {at: [0, 2.13, 0.03], r: 0.18},
      ],
      {seg: 12, tile: VT.hat, bone: 'head', matrix: big, dome: 0.4},
    );
  } else if (look.hat) {
    // a felt hat with a band and a tuft
    loft(
      k,
      [
        {at: [0, 1.875, 0.03], r: 0.05},
        {at: [0, 1.87, 0.03], r: 0.25},
        {at: [0, 1.89, 0.03], r: 0.24},
        {at: [0, 1.9, 0.03], r: 0.05},
      ],
      {seg: 14, tile: VT.hat, bone: 'head', matrix: big, cap: [false, false]},
    );
    loft(
      k,
      [
        {at: [0, 1.86, 0.03], r: 0.15},
        {at: [0, 1.98, 0.03], r: 0.14},
        {at: [0, 2.04, 0.03], r: [0.11, 0.08]},
      ],
      {seg: 12, tile: VT.hat, bone: 'head', matrix: big, dome: 0.3},
    );
    loft(
      k,
      [
        {at: [0.13, 1.95, -0.03], r: 0.03},
        {at: [0.17, 2.05, -0.08], r: 0.035},
        {at: [0.2, 2.16, -0.14], r: 0.01},
      ],
      {seg: 6, tile: VT.feather, bone: 'head'},
    );
  }
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 'L' : 'R';
    const sh = side(J.arm, s);
    const el = side(J.elbow, s);
    const wr = side(J.wrist, s);
    const puff = woman ? 0.03 : 0;
    loft(
      k,
      [
        {at: mix(wr, el, -0.02), r: 0.058, bone: 'fore' + sd, to: 'hand' + sd, w: 0.3},
        {at: mix(wr, el, 0.4), r: [0.08, 0.085, 0.082], bone: 'fore' + sd},
        {at: mix(wr, el, 0.75), r: 0.085, bone: 'fore' + sd},
        {at: el, r: 0.078 + puff * 0.5, bone: 'fore' + sd, to: 'arm' + sd, w: 0.5},
        {at: mix(el, sh, 0.5), r: 0.095 + puff, bone: 'arm' + sd},
        {at: mix(sh, side(J.shoulder, s), 0.3), r: 0.11 + puff, bone: 'arm' + sd, to: 'shoulder' + sd, w: 0.3},
      ],
      {seg: 10, tile: VT.arm, flip: s < 0},
    );
    // a big working hand
    const hand = side([J.wrist[0] + 0.01, J.wrist[1], J.wrist[2] + 0.01], s);
    loft(
      k,
      [
        {at: hand, r: [0.06, 0.05]},
        {at: [hand[0], hand[1] - 0.08, hand[2] + 0.01], r: [0.07, 0.062]},
        {at: [hand[0], hand[1] - 0.17, hand[2] + 0.01], r: [0.06, 0.05]},
      ],
      {seg: 8, tile: VT.skin, bone: 'hand' + sd, sq: 2.6, dome: 0.6, front: [-s, 0, 0]},
    );
    horn(k, [hand[0] - s * 0.01, hand[1] - 0.03, hand[2] + 0.04], [-s * 0.2, -0.6, 1], 0.06, 0.02, {tile: VT.skin, bone: 'hand' + sd});
    const hp = side(J.hip, s);
    const kn = side(J.knee, s);
    const an = side(J.ankle, s);
    loft(
      k,
      [
        {at: an, r: 0.062, bone: 'shin' + sd, to: 'foot' + sd, w: 0.2},
        {at: mix(an, kn, 0.55), r: [0.08, 0.078, 0.09], bone: 'shin' + sd},
        {at: kn, r: 0.078, bone: 'shin' + sd, to: 'thigh' + sd, w: 0.5},
        {at: mix(kn, hp, 0.5), r: [0.105, 0.105, 0.105], bone: 'thigh' + sd},
        {at: hp, r: 0.12, bone: 'thigh' + sd, to: 'hips', w: 0.2},
        {at: [hp[0] * 0.6, hp[1] + 0.06, 0], r: 0.12, bone: 'hips'},
      ],
      {seg: 10, tile: VT.leg, flip: s < 0, cap: [false, false]},
    );
    // a heavy shoe
    loft(
      k,
      [
        {at: [an[0], 0.075, -0.09], r: [0.07, 0.065, 0.06]},
        {at: [an[0], 0.085, 0.0], r: [0.08, 0.075, 0.08]},
        {at: [an[0], 0.065, 0.11], r: [0.085, 0.06, 0.065]},
        {at: [an[0], 0.055, 0.2], r: [0.07, 0.045, 0.055]},
      ],
      {seg: 10, tile: VT.shoe, bone: 'foot' + sd, front: [0, 1, 0], sq: 2.4, dome: 0.6},
    );
  }
  if (woman) {
    // a wide skirt to below the knee
    loft(
      k,
      [
        {at: [0, 1.04, 0.0], r: [0.19, 0.15, 0.16], bone: 'hips'},
        {at: [0, 0.9, 0.0], r: [0.27, 0.24, 0.25], bone: 'hips'},
        {at: [0, 0.62, 0.0], r: [0.35, 0.33, 0.33], bone: 'hips'},
        {at: [0, 0.4, 0.0], r: [0.38, 0.36, 0.36], bone: 'hips'},
        {at: [0, 0.38, 0.0], r: [0.3, 0.28, 0.28], bone: 'hips'},
      ],
      {
        seg: 18,
        tile: VT.skirt,
        cap: [false, false],
        shape: (p, u, v, i, j) => {
          if (i >= 2 && j % 2) {
            p.x *= 1.05;
            p.z *= 1.05;
          }
        },
      },
    );
  }
  if (look.apron) {
    // a curved sheet over the front: y, side and front radius, half width
    const rings = woman
      ? [
          [1.0, 0.22, 0.2, 0.7],
          [0.9, 0.29, 0.27, 0.75],
          [0.62, 0.37, 0.36, 0.7],
          [0.45, 0.4, 0.39, 0.68],
        ]
      : [
          [1.4, 0.22, 0.19 + fat * 0.04, 0.45],
          [1.2, 0.24, 0.19 + fat * 0.13, 0.55],
          [1.0, 0.24 + fat * 0.04, 0.18 + fat * 0.1, 0.9],
          [0.8, 0.25, 0.17 + fat * 0.06, 0.9],
          [0.5, 0.26, 0.19, 0.85],
        ];
    // built from the hem up so the sheet faces outwards
    rings.reverse();
    loft(
      k,
      rings.map(([y, rs, rf]) => ({at: [0, y, 0], r: [rs, rf], bone: woman || y < 1.1 ? 'hips' : 'spine'})),
      {
        seg: 8,
        tile: VT.apron,
        cap: [false, false],
        shape: (p, u, v, i) => {
          const [, rs, rf, half] = rings[i];
          const a = (u - 0.5) * 2 * half;
          p.x = Math.sin(a) * (rs + 0.012);
          p.z = Math.cos(a) * (rf + 0.012);
        },
      },
    );
  }
  return finish(k);
}

/**
 * A villager in Franconian dress: lederhosen with braces or a vest, a
 * dirndl with an apron, felt hats, a baker's toque, beards.
 * @param {!Object} look shirt, vest, pants, hat ('toque' for a baker or a
 *     colour), dress, apron, beard, hair, fat, skin, long (trousers), helmet
 *     (its colour), kid, troll (blue, bare, tusked, mohawked)
 * @return {!Object}
 */
export function makeVillager(look) {
  const m = rig(
    look.troll ? 'troll' : 'human',
    once(
      JSON.stringify(look),
      detail => buildVillager(look, detail),
      () => paintMat(paintVillager(look, Math.round(new THREE.Color(look.shirt || '#888').getHex() / 997))),
      DETAIL.human,
    ),
    2.2,
    2,
  );
  m.idle = look.dress && !look.kid ? 'hips' : '';
  m.gestureIn = 2 + Math.random() * 8;
  if (look.kid) {
    m.root.scale.setScalar(0.62);
    m.height = 1.5;
    m.stride = 0.8;
  }
  if (look.troll) {
    m.root.scale.setScalar(1.12);
    m.height = 2.6;
    m.stride = 1.5;
  }
  return m;
}

// ---------------------------------------------------------------- beasts

/**
 * The bones of anything on four legs.
 * @param {!Object} k
 * @param {!Object} j Joint positions; legs for the left side (+x).
 */
function quadBones(k, j) {
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'body', 'root', j.body);
  bone(k, 'front', 'body', j.front);
  bone(k, 'back', 'body', j.back);
  bone(k, 'neck', 'front', j.neck);
  bone(k, 'head', 'neck', j.head);
  bone(k, 'jaw', 'head', j.jaw);
  bone(k, 'tail', 'back', j.tail);
  bone(k, 'tail2', 'tail', j.tail2);
  for (const [leg, parent, at] of [
    ['F', 'front', j.fl],
    ['B', 'back', j.bl],
  ]) {
    for (const [sd, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      bone(k, 'upper' + leg + sd, parent, side(at.hip, s));
      bone(k, 'lower' + leg + sd, 'upper' + leg + sd, side(at.knee, s));
      bone(k, 'foot' + leg + sd, 'lower' + leg + sd, side(at.ankle, s));
    }
  }
}

/**
 * Four legs from hoof or paw up to the hip.
 * @param {!Object} k
 * @param {!Object} j
 * @param {!Array<number>} tile
 * @param {!Array<number>} radii foot, ankle, knee, upper, hip
 * @param {number=} paw How far the foot reaches forward.
 */
function quadLegs(k, j, tile, radii, paw = 0) {
  for (const [leg, parent, at] of [
    ['F', 'front', j.fl],
    ['B', 'back', j.bl],
  ]) {
    for (const [sd, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const hp = side(at.hip, s);
      const kn = side(at.knee, s);
      const an = side(at.ankle, s);
      const [rf, ra, rk, ru, rh] = radii;
      loft(
        k,
        [
          {at: [an[0], 0.0, an[2] + paw], r: rf, bone: 'foot' + leg + sd},
          {at: [an[0], 0.04, an[2] + paw * 0.6], r: rf * 1.05, bone: 'foot' + leg + sd},
          {at: an, r: ra, bone: 'lower' + leg + sd, to: 'foot' + leg + sd, w: 0.5},
          {at: kn, r: rk, bone: 'lower' + leg + sd, to: 'upper' + leg + sd, w: 0.4},
          {at: mix(kn, hp, 0.5), r: ru, bone: 'upper' + leg + sd},
          {at: hp, r: rh, bone: 'upper' + leg + sd, to: parent, w: 0.3},
          {at: [hp[0] * 0.5, hp[1] + rh * 0.8, hp[2]], r: rh, bone: parent},
        ],
        {seg: 8, tile, flip: s < 0, cap: [true, false], dome: 0.2},
      );
    }
  }
}

/**
 * Paints fur on a tile wrapped around a body lying along z: the middle
 * column is the back, the edges the belly; fur runs down the tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {!Array<string>} back Dark to light, for the back.
 * @param {!Array<string>} belly For the belly.
 * @param {!Array<string>} hairs Stroke colours.
 * @param {function(): number} rand
 * @param {number=} density
 */
function furTile(g, r, back, belly, hairs, rand, density = 1) {
  const grad = g.createLinearGradient(r[0], 0, r[0] + r[2], 0);
  grad.addColorStop(0, belly[0]);
  grad.addColorStop(0.2, belly[1]);
  grad.addColorStop(0.38, back[1]);
  grad.addColorStop(0.5, back[0]);
  grad.addColorStop(0.62, back[1]);
  grad.addColorStop(0.8, belly[1]);
  grad.addColorStop(1, belly[0]);
  g.fillStyle = grad;
  g.fillRect(r[0], r[1], r[2], r[3]);
  mottle(g, r, [belly[1], back[0]], 40 * density, r[2] * 0.12, 0.1, rand);
  g.globalAlpha = 0.55;
  strokes(g, r, hairs, Math.round(r[2] * r[3] * 0.02 * density), 12, 1.6, 0, 0.5, rand);
  g.globalAlpha = 1;
}

const BOAR = {
  body: [0, 0.64, -0.05],
  front: [0, 0.68, 0.3],
  back: [0, 0.62, -0.38],
  neck: [0, 0.68, 0.5],
  head: [0, 0.64, 0.62],
  jaw: [0, 0.5, 0.74],
  tail: [0, 0.66, -0.68],
  tail2: [0, 0.5, -0.74],
  fl: {hip: [0.17, 0.5, 0.3], knee: [0.17, 0.28, 0.33], ankle: [0.17, 0.08, 0.31]},
  bl: {hip: [0.17, 0.52, -0.42], knee: [0.17, 0.3, -0.36], ankle: [0.17, 0.08, -0.44]},
};

// The boar's 512 px texture.
const BT = {
  body: [0, 0, 512, 256],
  head: [0, 256, 256, 128],
  leg: [256, 256, 64, 128],
  mane: [320, 256, 192, 64],
  snout: [320, 320, 64, 64],
  bone: [384, 320, 32, 64],
  ear: [416, 320, 64, 64],
  tail: [480, 320, 32, 64],
  jaw: [0, 384, 256, 64],
  plate: [256, 384, 128, 128],
};

/**
 * Paints a boar's bristly hide; the old tusker is darker and scarred.
 * @param {boolean} old
 * @return {!THREE.Texture}
 */
function paintBoar(old) {
  const g = canvas(512);
  const rand = rng(old ? 31 : 17);
  const back = old ? ['#241a14', '#4a3a30'] : ['#3e2614', '#7a4e2c'];
  const belly = old ? ['#7a6a5a', '#54463a'] : ['#b89a74', '#8a6844'];
  const hairs = old ? ['#8a7a6a', '#1a1410', '#4a3a2e', '#a09080'] : ['#a07a52', '#3a2414', '#7a5434', '#c49c70'];
  furTile(g, BT.body, back, belly, hairs, rand, 1.3);
  // a lighter, grizzled shoulder; the dark crest along the spine
  const B = BT.body;
  blob(g, B[0] + 256, B[1] + 60, 200, 60, old ? '#5a5048' : '#c8a880', 0.3);
  // painted light along the upper flanks, shade under the belly
  for (const x of [0.32, 0.68]) {
    blob(g, B[0] + x * B[2], B[1] + B[3] * 0.5, 60, 140, old ? '#6a5a4a' : '#d0a878', 0.18);
  }
  line(
    g,
    [
      [B[0] + 256, B[1]],
      [B[0] + 256, B[1] + B[3]],
    ],
    '#0e0804',
    40,
    0.5,
  );
  if (old) {
    // old scars
    for (let i = 0; i < 7; i++) {
      const x = B[0] + 60 + rand() * 390;
      const y = B[1] + 30 + rand() * 190;
      line(
        g,
        [
          [x, y],
          [x + 30 + rand() * 30, y + 10 + rand() * 20],
        ],
        '#8a7060',
        4,
        0.8,
      );
      line(
        g,
        [
          [x, y + 2],
          [x + 30, y + 14],
        ],
        '#0a0604',
        2,
        0.6,
      );
    }
  }
  // head: eyes on the upper sides, a pale snout end (top of the tile)
  const H = BT.head;
  furTile(g, H, back, belly, hairs, rand, 1.2);
  fill(g, [H[0], H[1], H[2], 26], [old ? '#6a5048' : '#9a7a6a', 'rgba(120,90,80,0)']);
  for (const u of [0.33, 0.67]) {
    const ex = H[0] + u * H[2];
    const ey = H[1] + H[3] * 0.55;
    blob(g, ex, ey, 12, 9, '#0a0604', 0.9);
    blob(g, ex, ey, 5, 5, old ? '#ff4010' : '#2a1a10', 1);
    blob(g, ex - 2, ey - 2, 2, 2, '#ffffff', 0.9);
    line(
      g,
      [
        [ex - 14, ey - 9],
        [ex + 12, ey - 12],
      ],
      '#0a0604',
      4,
      0.7,
    );
  }
  if (old) {
    line(
      g,
      [
        [H[0] + 70, H[1] + 40],
        [H[0] + 100, H[1] + 100],
      ],
      '#9a8070',
      5,
      0.9,
    );
  }
  const JW = BT.jaw;
  fill(g, JW, [old ? '#3a2e26' : '#8a6a50', old ? '#2a2018' : '#5a4430']);
  strokes(g, JW, hairs, 200, 10, 2, 0, 0.5, rand);
  line(
    g,
    [
      [JW[0], JW[1] + 4],
      [JW[0] + JW[2], JW[1] + 4],
    ],
    '#1a0e08',
    6,
    0.9,
  );
  // legs: hoof at the bottom
  const L = BT.leg;
  fill(g, L, [old ? '#2a201a' : '#6a4a30', old ? '#1a1410' : '#3a2818']);
  g.globalAlpha = 0.3;
  strokes(g, L, hairs, 60, 12, 2, 0, 0.3, rand);
  g.globalAlpha = 1;
  fill(g, [L[0], L[1] + L[3] * 0.82, L[2], L[3] * 0.18], ['#3a3430', '#141210']);
  line(
    g,
    [
      [L[0] + L[2] / 2, L[1] + L[3] * 0.84],
      [L[0] + L[2] / 2, L[1] + L[3]],
    ],
    '#000000',
    3,
    0.8,
  );
  // bristle crest
  const M = BT.mane;
  fill(g, M, old ? ['#6a625a', '#3a3430', '#0e0a08'] : ['#c8a070', '#5a3a20', '#1a120c']);
  g.globalAlpha = 0.6;
  strokes(g, M, old ? ['#8a827a', '#000000', '#2a221c'] : ['#e0c090', '#0a0604', '#6a4a2c'], 200, 30, 2, Math.PI, 0.3, rand);
  g.globalAlpha = 1;
  // snout disc with nostrils
  const S = BT.snout;
  fill(g, S, old ? ['#6a5450', '#4a3836'] : ['#b89088', '#8a6460']);
  blob(g, S[0] + 22, S[1] + 34, 8, 10, '#1a0a08', 1);
  blob(g, S[0] + 42, S[1] + 34, 8, 10, '#1a0a08', 1);
  blob(g, S[0] + 32, S[1] + 16, 20, 8, '#ffffff', 0.3);
  // tusks, ears, tail
  fill(g, BT.bone, ['#fffcf0', '#e8dcc0', '#b0a080', '#5a4a30']);
  const E = BT.ear;
  fill(g, E, [back[1], back[0]]);
  blob(g, E[0] + 32, E[1] + 36, 18, 22, old ? '#4a2a28' : '#8a5a50', 0.7);
  strokes(g, E, hairs, 40, 10, 2, 0, 0.5, rand);
  fill(g, BT.tail, [back[0], back[1]]);
  strokes(g, BT.tail, hairs, 30, 14, 2, 0, 0.3, rand);
  // bony plates of the old one
  const P = BT.plate;
  fill(g, P, ['#8a8478', '#4a4640', '#2a2622']);
  mottle(g, P, ['#a8a090', '#1a1814', '#6a5a48'], 30, 30, 0.4, rand);
  line(
    g,
    [
      [P[0], P[1] + 100],
      [P[0] + 128, P[1] + 100],
    ],
    '#1a1410',
    6,
    0.6,
  );
  return texture(g);
}

/**
 * Builds a boar's mesh; the old one has longer tusks, a taller crest and
 * bony plates on the shoulders.
 * @param {boolean} old
 * @return {!Object}
 */
function buildBoar(old, detail) {
  const k = kit(512, detail);
  const J = BOAR;
  quadBones(k, J);
  const body = [
    [-0.7, 0.56, 0.1, 0.1, 0.1, 'back'],
    [-0.64, 0.57, 0.22, 0.21, 0.22, 'back'],
    [-0.46, 0.6, 0.28, 0.26, 0.28, 'back'],
    [-0.2, 0.64, 0.32, 0.31, 0.32, 'body'],
    [0.06, 0.7, 0.36, 0.42, 0.33, 'body', 'front', 0.5],
    [0.28, 0.74, 0.36, 0.5, 0.33, 'front'],
    [0.46, 0.72, 0.32, 0.42, 0.31, 'front', 'neck', 0.4],
    [0.6, 0.68, 0.28, 0.32, 0.28, 'neck'],
  ];
  loft(
    k,
    body.map(([z, y, rs, rt, rb, bone, to, w]) => ({at: [0, y, z], r: [rs, rt, rb], bone, to, w})),
    {seg: 16, tile: BT.body, front: [0, 1, 0], cap: [true, false], dome: 0.5},
  );
  const head = [
    [0.5, 0.68, 0.28, 0.3, 0.3],
    [0.68, 0.66, 0.27, 0.28, 0.28],
    [0.84, 0.59, 0.2, 0.21, 0.2],
    [1.0, 0.52, 0.14, 0.14, 0.13],
    [1.12, 0.47, 0.12, 0.11, 0.105],
    [1.17, 0.46, 0.12, 0.11, 0.105],
  ];
  loft(
    k,
    head.map(([z, y, rs, rt, rb]) => ({at: [0, y, z], r: [rs, rt, rb]})),
    {seg: 14, tile: BT.head, front: [0, 1, 0], bone: 'head', cap: [false, false]},
  );
  // the flat snout end
  const disc = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    disc.push([Math.cos(a) * 0.125, Math.sin(a) * 0.105]);
  }
  slab(k, disc, 0.05, {tile: BT.snout, bone: 'head', matrix: aim([0, 0.46, 1.18], [0, 0, 1], Math.PI), bulge: 0.01});
  // lower jaw
  loft(
    k,
    [
      {at: [0, 0.5, 0.7], r: [0.14, 0.06, 0.09]},
      {at: [0, 0.42, 0.94], r: [0.1, 0.04, 0.06]},
      {at: [0, 0.4, 1.08], r: [0.08, 0.03, 0.045]},
    ],
    {seg: 10, tile: BT.jaw, front: [0, 1, 0], bone: 'jaw', dome: 0.5},
  );
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 'L' : 'R';
    // tusks curling up and back out of the jaw
    const tl = old ? 0.42 : 0.22;
    horn(k, [s * 0.1, 0.43, 1.03], [s * 0.5, 1, 0.1], tl, old ? 0.055 : 0.032, {tile: BT.bone, bone: 'jaw', bend: [s * 0.2, -0.9], seg: 7});
    // ears: thick leaves pointing up and out
    loft(
      k,
      [
        {at: [s * 0.16, 0.86, 0.66], r: [0.025, 0.08]},
        {at: [s * 0.24, 0.98, 0.6], r: [0.02, 0.06]},
        {at: [s * 0.3, 1.07, 0.55], r: [0.01, 0.01]},
      ],
      {seg: 6, tile: BT.ear, bone: 'head', front: [0, 0, 1], flip: s < 0},
    );
  }
  quadLegs(k, J, BT.leg, [0.055, 0.045, 0.06, 0.1, 0.13], 0.02);
  // bristle crest: tufts down the spine, leaning back, tallest at the hump
  const tall = old ? 0.34 : 0.2;
  for (let i = 0; i < 13; i++) {
    const z = 0.56 - i * 0.085;
    const base = 0.81 + 0.38 * Math.exp(-(((z - 0.25) / 0.45) ** 2));
    const h = tall * (0.3 + 0.7 * Math.exp(-(((z - 0.12) / 0.38) ** 2)));
    loft(
      k,
      [
        {at: [0, 0, 0], r: [0.05, 0.07]},
        {at: [0, h * 0.5, -h * 0.15], r: [0.035, 0.05]},
        {at: [0, h, -h * 0.45], r: [0.004, 0.006]},
      ],
      {
        seg: 6,
        tile: BT.mane,
        bone: z > 0 ? 'front' : 'back',
        matrix: aim([(i % 2 ? 1 : -1) * 0.025, base, z], [(i % 2 ? 1 : -1) * 0.15, 1, 0]),
      },
    );
  }
  if (old) {
    // bone spikes grown out of the shoulders, the hide around them scarred
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        horn(k, [s * 0.3, 0.98 - i * 0.07, 0.36 - i * 0.12], [s, 0.7 - i * 0.1, -0.35], 0.22 - i * 0.035, 0.045, {
          tile: BT.bone,
          bone: i < 2 ? 'front' : 'body',
          bend: [0, -0.3],
        });
      }
    }
  }
  // tail with a tuft
  loft(
    k,
    [
      {at: J.tail, r: 0.035, bone: 'tail'},
      {at: mix(J.tail, J.tail2, 0.6), r: 0.025, bone: 'tail', to: 'tail2', w: 0.5},
      {at: J.tail2, r: 0.035, bone: 'tail2'},
      {at: [0, 0.42, -0.76], r: 0.01, bone: 'tail2'},
    ],
    {seg: 6, tile: BT.tail},
  );
  return finish(k);
}

/**
 * A wild boar: dark bristly hide, a hump of a back, tusks; the old tusker is
 * bigger, darker, scarred, armoured and has glowing red eyes.
 * @param {boolean} old
 * @return {!Object}
 */
export function makeBoar(old) {
  // main.js puts the old one's name plate at 1.8 times the height
  const m = rig(
    'boar',
    once(
      old ? 'keiler' : 'boar',
      detail => buildBoar(old, detail),
      () => paintMat(paintBoar(old)),
      old ? DETAIL.keiler : DETAIL.boar,
    ),
    old ? 1.85 : 1.5,
    1.6,
  );
  m.stride = 1.1;
  m.halfWidth = 0.34;
  if (old) {
    m.root.scale.setScalar(2);
    const eye = new THREE.MeshBasicMaterial({color: '#ff3010'});
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eye);
      e.position.set(s * 0.165, 0.69 - BOAR.head[1], 0.87 - BOAR.head[2]);
      e.scale.set(0.6, 1, 1.4);
      m.b.head.add(e);
    }
  }
  return m;
}

const WOLF = {
  body: [0, 0.82, -0.05],
  front: [0, 0.86, 0.28],
  back: [0, 0.8, -0.4],
  neck: [0, 0.96, 0.46],
  head: [0, 1.05, 0.6],
  jaw: [0, 0.99, 0.68],
  tail: [0, 0.86, -0.62],
  tail2: [0, 0.62, -0.82],
  fl: {hip: [0.14, 0.76, 0.32], knee: [0.14, 0.42, 0.34], ankle: [0.14, 0.09, 0.33]},
  bl: {hip: [0.14, 0.76, -0.45], knee: [0.15, 0.5, -0.33], ankle: [0.14, 0.13, -0.52]},
};

// The wolf's 512 px texture.
const WT = {
  body: [0, 0, 512, 256],
  head: [0, 256, 256, 128],
  leg: [256, 256, 64, 128],
  ruff: [320, 256, 192, 128],
  ear: [256, 384, 64, 64],
  tail: [320, 384, 128, 128],
  jaw: [0, 384, 256, 64],
  bone: [448, 384, 32, 64],
  nose: [480, 384, 32, 64],
};

/**
 * Paints a grey Steigerwald wolf with a dark saddle and a pale belly.
 * @return {!THREE.Texture}
 */
function paintWolf() {
  const g = canvas(512);
  const rand = rng(23);
  const back = ['#4a4644', '#6e6a64'];
  const belly = ['#c8c0b0', '#9a948a'];
  const hairs = ['#8a8680', '#4a4846', '#aaa498', '#6a6660', '#7a6e60'];
  furTile(g, WT.body, back, belly, hairs, rand, 1.4);
  edges(g, WT.body, 0.0, 0.06, 0.4);
  // head: amber eyes, dark brows, pale cheeks, black nose at the top
  const H = WT.head;
  furTile(g, H, back, belly, hairs, rand, 1.4);
  fill(g, [H[0], H[1], H[2], 14], ['#2a2826', 'rgba(42,40,38,0)']);
  for (const u of [0.38, 0.62]) {
    const ex = H[0] + u * H[2];
    const ey = H[1] + H[3] * 0.56;
    blob(g, ex, ey, 14, 8, '#0a0806', 0.9, u < 0.5 ? 0.4 : -0.4);
    blob(g, ex, ey, 7, 5, '#f0b020', 1);
    blob(g, ex, ey, 2.5, 4, '#000000', 1);
    line(
      g,
      [
        [ex - 14, ey - 12],
        [ex + 10, ey - 6],
      ].map(([x, y]) => [u < 0.5 ? x : 2 * ex - x, y]),
      '#1a1814',
      4,
      0.8,
    );
    blob(g, ex + (u < 0.5 ? -30 : 30), ey + 10, 30, 22, '#e8e0d0', 0.5);
  }
  line(
    g,
    [
      [H[0] + H[2] / 2, H[1] + 20],
      [H[0] + H[2] / 2, H[1] + 80],
    ],
    '#2a2826',
    10,
    0.5,
  );
  const JW = WT.jaw;
  fill(g, JW, ['#3a3432', '#8a847a', '#a8a094']);
  g.globalAlpha = 0.4;
  strokes(g, JW, hairs, 160, 10, 2, 0, 0.5, rand);
  g.globalAlpha = 1;
  const L = WT.leg;
  fill(g, L, ['#7e7a72', '#8a8680', '#a29c90', '#6a6660']);
  g.globalAlpha = 0.4;
  strokes(g, L, hairs, 90, 12, 2, 0, 0.3, rand);
  g.globalAlpha = 1;
  fill(g, [L[0], L[1] + L[3] * 0.85, L[2], L[3] * 0.15], ['#3a3836', '#1a1918']);
  const R = WT.ruff;
  fill(g, R, ['#a8a298', '#7a766e', '#5a5650']);
  g.globalAlpha = 0.5;
  strokes(g, R, ['#c8c2b8', '#6a6660', '#8a867e'], 700, 22, 2.5, 0, 0.4, rand);
  g.globalAlpha = 1;
  edges(g, R, 0.0, 0.2, 0.35);
  const E = WT.ear;
  fill(g, E, ['#2a2826', '#5a5650']);
  blob(g, E[0] + 32, E[1] + 40, 14, 20, '#c8a8a0', 0.6);
  const T = WT.tail;
  fill(g, T, ['#1a1918', '#4a4844', '#7a766e', '#8a867e']);
  g.globalAlpha = 0.5;
  strokes(g, T, hairs, 300, 20, 3, 0, 0.4, rand);
  g.globalAlpha = 1;
  fill(g, WT.bone, ['#ffffff', '#d8d0c0']);
  fill(g, WT.nose, ['#4a4848', '#0a0a0a']);
  return texture(g);
}

/**
 * Builds the wolf: lean, long-legged, a shaggy ruff, a bushy tail.
 * @return {!Object}
 */
function buildWolf(detail) {
  const k = kit(512, detail);
  const J = WOLF;
  quadBones(k, J);
  const body = [
    [-0.66, 0.84, 0.08, 0.08, 0.08, 'back'],
    [-0.58, 0.83, 0.17, 0.17, 0.17, 'back'],
    [-0.42, 0.81, 0.19, 0.18, 0.19, 'back'],
    [-0.18, 0.82, 0.16, 0.16, 0.13, 'body'],
    [0.06, 0.85, 0.21, 0.19, 0.28, 'body', 'front', 0.5],
    [0.26, 0.89, 0.24, 0.21, 0.33, 'front'],
    [0.42, 0.95, 0.21, 0.21, 0.27, 'front', 'neck', 0.5],
    [0.54, 1.02, 0.16, 0.16, 0.17, 'neck'],
  ];
  loft(
    k,
    body.map(([z, y, rs, rt, rb, bone, to, w]) => ({at: [0, y, z], r: [rs, rt, rb], bone, to, w})),
    {seg: 14, tile: WT.body, front: [0, 1, 0], cap: [true, false], dome: 0.5},
  );
  // shaggy ruff: shells of fur that grow out of the body, their back edges
  // in long tufts
  for (const [rings, bone] of [
    [
      [
        [0.02, 0.85, 0.28, 0.27, 0.38],
        [0.14, 0.87, 0.27, 0.25, 0.36],
        [0.3, 0.89, 0.24, 0.21, 0.31],
      ],
      'front',
    ],
    [
      [
        [0.3, 0.93, 0.27, 0.27, 0.34],
        [0.42, 0.97, 0.25, 0.25, 0.3],
        [0.58, 1.05, 0.14, 0.15, 0.15],
      ],
      'neck',
    ],
  ]) {
    loft(
      k,
      rings.map(([z, y, rs, rt, rb]) => ({at: [0, y, z], r: [rs, rt, rb]})),
      {
        seg: 20,
        tile: WT.ruff,
        front: [0, 1, 0],
        bone,
        cap: [false, false],
        shape: (p, u, v, i, j) => {
          if (i === 0) {
            const c = rings[0];
            const out = j % 2 ? 1.22 : 1.04;
            p.x *= out;
            p.y = c[1] + (p.y - c[1]) * out;
            p.z -= j % 2 ? 0.12 : 0.03;
          }
        },
      },
    );
  }
  const head = [
    [0.5, 1.05, 0.15, 0.16, 0.15],
    [0.6, 1.09, 0.17, 0.17, 0.15],
    [0.7, 1.07, 0.13, 0.13, 0.12],
    [0.8, 1.03, 0.08, 0.08, 0.07],
    [0.94, 1.01, 0.06, 0.06, 0.05],
  ];
  loft(
    k,
    head.map(([z, y, rs, rt, rb]) => ({at: [0, y, z], r: [rs, rt, rb]})),
    {seg: 12, tile: WT.head, front: [0, 1, 0], bone: 'head', cap: [false, true], dome: 0.6},
  );
  loft(
    k,
    [
      {at: [0, 0.99, 0.64], r: [0.1, 0.03, 0.06]},
      {at: [0, 0.975, 0.8], r: [0.065, 0.025, 0.04]},
      {at: [0, 0.975, 0.91], r: [0.045, 0.02, 0.03]},
    ],
    {seg: 8, tile: WT.jaw, front: [0, 1, 0], bone: 'jaw', dome: 0.5},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.08, 1.18, 0.58], r: [0.065, 0.025]},
        {at: [s * 0.1, 1.29, 0.55], r: [0.045, 0.018]},
        {at: [s * 0.12, 1.4, 0.52], r: [0.004, 0.004]},
      ],
      {seg: 6, tile: WT.ear, bone: 'head', front: [0, 0, 1], flip: s < 0},
    );
    horn(k, [s * 0.035, 0.99, 0.9], [0, -1, 0.1], 0.05, 0.013, {tile: WT.bone, bone: 'head', seg: 5});
  }
  // a black nose
  loft(
    k,
    [
      {at: [0, 1.025, 0.93], r: [0.04, 0.03]},
      {at: [0, 1.03, 0.98], r: [0.035, 0.025]},
    ],
    {seg: 8, tile: WT.nose, bone: 'head', dome: 0.7},
  );
  quadLegs(k, J, WT.leg, [0.045, 0.035, 0.05, 0.08, 0.12], 0.05);
  // bushy tail
  loft(
    k,
    [
      {at: J.tail, r: 0.05, bone: 'tail'},
      {at: mix(J.tail, J.tail2, 0.4), r: 0.09, bone: 'tail'},
      {at: J.tail2, r: 0.1, bone: 'tail2'},
      {at: [0, 0.48, -0.9], r: 0.07, bone: 'tail2'},
      {at: [0, 0.4, -0.93], r: 0.02, bone: 'tail2'},
    ],
    {
      seg: 10,
      tile: WT.tail,
      shape: (p, u, v, i, j) => {
        if (j % 2 && i > 0 && i < 4) {
          p.y -= 0.03;
          p.z -= 0.03;
        }
      },
    },
  );
  return finish(k);
}

/**
 * A grey wolf of the Steigerwald.
 * @return {!Object}
 */
export function makeWolf() {
  const m = rig(
    'wolf',
    once('wolf', buildWolf, () => paintMat(paintWolf()), DETAIL.wolf),
    1.8,
    1.6,
  );
  m.stride = 1.4;
  m.halfWidth = 0.22;
  return m;
}

// The maggot from tail to head: z, radius, its bone and the bone it bends
// into. Odd rows are the fat of a segment, even rows the creases between.
const MAGGOT = [
  [-0.82, 0.16, 'tail'],
  [-0.72, 0.26, 'tail'],
  [-0.62, 0.24, 'tail'],
  [-0.51, 0.33, 'back', 'tail'],
  [-0.41, 0.31, 'back'],
  [-0.31, 0.37, 'back'],
  [-0.21, 0.35, 'body', 'back'],
  [-0.1, 0.38, 'body'],
  [0, 0.36, 'body'],
  [0.1, 0.38, 'body'],
  [0.21, 0.35, 'body', 'front'],
  [0.31, 0.36, 'front'],
  [0.41, 0.31, 'front', 'neck'],
  [0.51, 0.32, 'neck'],
  [0.62, 0.25, 'neck', 'head'],
  [0.72, 0.25, 'head'],
  [0.82, 0.15, 'head'],
];
// its rings as loft() wants them: the belly lies flat on the ground
const MAGGOT_RINGS = MAGGOT.map(([z, r, bone, to]) => ({at: [0, r * 0.8, z], r: [r * 1.08, r, r * 0.8], bone, to, w: to ? 0.5 : 0}));

// The maggot's 512 px texture.
const MT = {
  body: [0, 0, 512, 384],
  mouth: [0, 384, 128, 128],
  hook: [128, 384, 32, 128],
};

/**
 * Paints a maggot: pale greasy skin in fat rings, the gut showing through
 * the back, breathing holes down the flanks, a horny head with beady eyes
 * and a round mouth full of teeth.
 * @return {!THREE.Texture}
 */
function paintMaggot() {
  const g = canvas(512);
  const rand = rng(53);
  const T = MT.body;
  // where loft() puts each ring on the tile: by length, the head at the top
  const len = [0];
  for (let i = 1; i < MAGGOT_RINGS.length; i++) {
    const [a, b] = [MAGGOT_RINGS[i - 1].at, MAGGOT_RINGS[i].at];
    len.push(len[i - 1] + Math.hypot(b[1] - a[1], b[2] - a[2]));
  }
  const row = i => T[1] + T[3] * (0.98 - (0.96 * len[i]) / len.at(-1));
  // the back is the middle column, the belly the edges
  const skin = g.createLinearGradient(T[0], 0, T[0] + T[2], 0);
  ['#b09070', '#e0d0a4', '#f4ecd0', '#e0d0a4', '#b09070'].forEach((c, i) => skin.addColorStop(i / 4, c));
  g.fillStyle = skin;
  g.fillRect(...T);
  mottle(g, T, ['#f8e890', '#e8b0a0', '#fff8e0'], 60, 40, 0.16, rand);
  // the dark gut under the skin of the back
  const gut = [
    [256, row(14)],
    [244, row(10)],
    [266, row(6)],
    [256, row(2)],
  ];
  line(g, gut, '#5a4a3a', 34, 0.2);
  line(g, gut, '#3a2a20', 12, 0.3);
  // a horny head with two beady eyes, a dirty tail end
  fill(g, [T[0], T[1], T[2], row(13) - T[1]], ['#a85a20', '#c88a40', 'rgba(200,138,64,0)']);
  fill(g, [T[0], row(2), T[2], T[1] + T[3] - row(2)], ['rgba(168,138,96,0)', '#a88a60']);
  for (const u of [0.38, 0.62]) {
    blob(g, T[0] + u * T[2], row(15), 13, 11, '#0a0604', 1);
    blob(g, T[0] + u * T[2], row(15), 7, 7, '#0a0604', 1);
    blob(g, T[0] + u * T[2] - 3, row(15) - 3, 3, 3, '#ffffff', 1);
  }
  g.globalAlpha = 0.35;
  strokes(g, T, ['#8a7448', '#fff8e0'], 160, 8, 1.4, 0, 0.8, rand);
  g.globalAlpha = 1;
  for (let i = 0; i < MAGGOT.length; i++) {
    const y = row(i);
    if (i % 2 === 0) {
      // the crease between two segments
      line(
        g,
        [
          [T[0], y],
          [T[0] + T[2], y],
        ],
        '#6a4a2a',
        16,
        0.25,
      );
      line(
        g,
        [
          [T[0], y],
          [T[0] + T[2], y],
        ],
        '#3a2410',
        3,
        0.7,
      );
      continue;
    }
    // wet shine on the fat, a breathing hole on each flank
    blob(g, 256, y - 5, 130, 8, '#ffffff', 0.6);
    for (const u of [0.24, 0.76]) {
      blob(g, T[0] + u * T[2], y, 13, 11, '#a06a3a', 0.4);
      blob(g, T[0] + u * T[2], y, 6, 5, '#3a1e0c', 1);
    }
  }
  // the mouth: a dark gullet in pink flesh, a ring of teeth pointing in
  const M = MT.mouth;
  fill(g, M, ['#e0a090', '#b86a60']);
  blob(g, M[0] + 64, M[1] + 64, 50, 50, '#1a0404', 1);
  blob(g, M[0] + 64, M[1] + 64, 34, 34, '#1a0404', 1);
  for (let i = 0; i < 10; i++) {
    const [c, s] = [Math.cos(i * 0.628), Math.sin(i * 0.628)];
    line(
      g,
      [
        [M[0] + 64 + c * 46, M[1] + 64 + s * 46],
        [M[0] + 64 + c * 28, M[1] + 64 + s * 28],
      ],
      '#fff4d8',
      7,
    );
  }
  fill(g, MT.hook, ['#1a0e08', '#5a3418', '#a87038']);
  return texture(g);
}

/**
 * Builds the maggot: one fat tube of segments, a round mouth and two hooks.
 * @return {!Object}
 */
function buildMaggot(detail) {
  const k = kit(512, detail);
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'body', 'root', [0, 0.3, 0]);
  bone(k, 'back', 'body', [0, 0.28, -0.21]);
  bone(k, 'tail', 'back', [0, 0.24, -0.51]);
  bone(k, 'front', 'body', [0, 0.28, 0.21]);
  bone(k, 'neck', 'front', [0, 0.24, 0.41]);
  bone(k, 'head', 'neck', [0, 0.2, 0.62]);
  loft(k, MAGGOT_RINGS, {seg: 12, tile: MT.body, front: [0, 1, 0], cap: [true, false], dome: 0.6});
  // the mouth, tilted up a little
  const rim = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rim.push([Math.cos(a) * 0.13, Math.sin(a) * 0.13]);
  }
  slab(k, rim, 0.04, {tile: MT.mouth, bone: 'head', matrix: aim([0, 0.12, 0.83], [0, 1, -0.3]), bulge: 0.02});
  // two hooks to bite with, curving in
  for (const s of [-1, 1]) {
    horn(k, [s * 0.09, 0.1, 0.84], [s * 0.4, -0.15, 1], 0.17, 0.035, {tile: MT.hook, bone: 'head', bend: [-s * 0.7, 0]});
  }
  return finish(k);
}

/**
 * A fat maggot worm, as they plague the kindergarten's garden.
 * @return {!Object}
 */
export function makeMaggot() {
  const m = rig(
    'maggot',
    once('maggot', buildMaggot, () => paintMat(paintMaggot()), DETAIL.maggot),
    1.3,
    1.4,
  );
  m.stride = 1.4;
  m.halfWidth = 0.38;
  // up to the orc's thigh
  m.root.scale.setScalar(1.25);
  return m;
}

// --------------------------------------------------------------- critters

// All critters share one 512 px texture.
const CT = {
  rabbit: [0, 0, 128, 64],
  rabbitHead: [128, 0, 64, 64],
  rabbitLeg: [192, 0, 32, 64],
  rabbitEar: [224, 0, 32, 64],
  frog: [256, 0, 128, 64],
  frogLeg: [384, 0, 64, 64],
  frogEye: [448, 0, 64, 64],
  deer: [0, 64, 256, 128],
  deerHead: [256, 64, 128, 64],
  deerLeg: [384, 64, 32, 128],
  deerEar: [416, 64, 32, 64],
  antler: [448, 64, 32, 64],
  nose: [480, 64, 32, 32],
  white: [480, 96, 32, 32],
  deerNeck: [256, 128, 128, 64],
  wool: [0, 192, 256, 128],
  sheepHead: [256, 192, 128, 64],
  sheepLeg: [384, 192, 32, 128],
  sheepEar: [416, 192, 32, 64],
  crow: [0, 320, 128, 64],
  crowWing: [128, 320, 128, 128],
  crowHead: [256, 320, 64, 64],
  beak: [320, 320, 32, 64],
  crowLeg: [352, 320, 32, 64],
  hen: [384, 320, 128, 64],
  henWing: [384, 384, 128, 64],
  henHead: [0, 448, 64, 64],
  comb: [64, 448, 32, 32],
  henLeg: [96, 448, 32, 64],
  raccoon: [128, 448, 128, 64],
  raccoonHead: [256, 448, 128, 64],
  raccoonTail: [384, 448, 64, 64],
  raccoonLeg: [448, 448, 32, 64],
  raccoonEar: [480, 448, 32, 32],
};

/**
 * Paints the shared critter texture.
 * @return {!THREE.Texture}
 */
function paintCritters() {
  const g = canvas(512);
  const rand = rng(41);
  const soft = (r, stops, hairs, n = 1) => {
    fill(g, r, stops);
    g.globalAlpha = 0.4;
    strokes(g, r, hairs, Math.round(r[2] * r[3] * 0.02 * n), 8, 1.5, 0, 0.5, rand);
    g.globalAlpha = 1;
  };
  // rabbit: grey-brown, a pale belly, dark eyes
  furTile(g, CT.rabbit, ['#7a6248', '#9a8268'], ['#e8e0d0', '#c8b8a0'], ['#b8a48a', '#5a4632'], rand);
  furTile(g, CT.rabbitHead, ['#7a6248', '#9a8268'], ['#e8e0d0', '#c8b8a0'], ['#b8a48a', '#5a4632'], rand);
  for (const u of [0.32, 0.68]) {
    blob(g, CT.rabbitHead[0] + u * 64, CT.rabbitHead[1] + 34, 6, 6, '#0a0604', 1);
    blob(g, CT.rabbitHead[0] + u * 64 - 1, CT.rabbitHead[1] + 32, 1.5, 1.5, '#ffffff', 1);
  }
  blob(g, CT.rabbitHead[0] + 32, CT.rabbitHead[1] + 4, 6, 4, '#c87a7a', 1);
  soft(CT.rabbitLeg, ['#8a7258', '#d8ccb8'], ['#5a4632', '#e8e0d0']);
  fill(g, CT.rabbitEar, ['#5a4632', '#8a7258']);
  blob(g, CT.rabbitEar[0] + 16, CT.rabbitEar[1] + 36, 9, 24, '#e8a8a0', 0.8);
  // frog: green with dark spots and a yellow belly
  const F = CT.frog;
  const fg = g.createLinearGradient(F[0], 0, F[0] + F[2], 0);
  fg.addColorStop(0, '#e8d070');
  fg.addColorStop(0.3, '#5a9a2a');
  fg.addColorStop(0.5, '#3a7a1a');
  fg.addColorStop(0.7, '#5a9a2a');
  fg.addColorStop(1, '#e8d070');
  g.fillStyle = fg;
  g.fillRect(...F);
  for (let i = 0; i < 18; i++) {
    blob(g, F[0] + 30 + rand() * 68, F[1] + rand() * 64, 5, 4, '#1a3a0a', 0.7);
  }
  fill(g, CT.frogLeg, ['#4a8a22', '#7aaa3a']);
  for (let i = 0; i < 6; i++) {
    blob(g, CT.frogLeg[0] + rand() * 64, CT.frogLeg[1] + rand() * 64, 5, 4, '#1a3a0a', 0.6);
  }
  fill(g, CT.frogEye, ['#4a8a22', '#c8a020']);
  blob(g, CT.frogEye[0] + 32, CT.frogEye[1] + 18, 16, 10, '#d8b830', 1);
  blob(g, CT.frogEye[0] + 32, CT.frogEye[1] + 18, 10, 5, '#000000', 1);
  // roe deer: red-brown summer coat, white rump, white throat
  furTile(g, CT.deer, ['#7a3e1a', '#a85a2a'], ['#e8d8c0', '#c8986a'], ['#c87a40', '#5a2a10', '#b86a3a'], rand);
  fill(g, [CT.deer[0] + 90, CT.deer[1] + CT.deer[3] - 22, 76, 22], ['rgba(250,245,235,0)', '#f4ece0']);
  furTile(g, CT.deerHead, ['#6a3a1a', '#a0582a'], ['#d8c0a0', '#b88a5a'], ['#c87a40', '#4a2410'], rand);
  for (const u of [0.3, 0.7]) {
    blob(g, CT.deerHead[0] + u * 128, CT.deerHead[1] + 30, 9, 7, '#0a0604', 1);
    blob(g, CT.deerHead[0] + u * 128 - 2, CT.deerHead[1] + 28, 2, 2, '#ffffff', 1);
  }
  fill(g, [CT.deerHead[0], CT.deerHead[1], 128, 10], ['#1a1210', 'rgba(40,30,20,0)']);
  // the neck wraps with its front (throat) in the middle of the tile
  furTile(g, CT.deerNeck, ['#c8986a', '#b0703a'], ['#7a3e1a', '#9a5226'], ['#c87a40', '#5a2a10'], rand);
  blob(g, CT.deerNeck[0] + 64, CT.deerNeck[1] + 14, 16, 10, '#f4ece0', 0.9);
  soft(CT.deerLeg, ['#a85a2a', '#8a4a22', '#4a2a14'], ['#c87a40', '#5a2a10']);
  fill(g, [CT.deerLeg[0], CT.deerLeg[1] + 112, 32, 16], ['#2a1a10', '#0a0604']);
  fill(g, CT.deerEar, ['#5a3018', '#9a5a30']);
  blob(g, CT.deerEar[0] + 16, CT.deerEar[1] + 36, 10, 20, '#d8b8a0', 0.7);
  fill(g, CT.antler, ['#f0e4c8', '#a88a60', '#5a4028']);
  fill(g, CT.nose, ['#2a2220', '#0a0808']);
  fill(g, CT.white, ['#ffffff', '#e8e0d4']);
  // sheep: lumpy cream wool, a dark face and legs
  const Wl = CT.wool;
  fill(g, Wl, ['#f4eee0', '#e0d6c0', '#b8ac94']);
  for (let i = 0; i < 260; i++) {
    const x = Wl[0] + rand() * Wl[2];
    const y = Wl[1] + rand() * Wl[3];
    blob(g, x + 2, y + 3, 9, 8, '#8a7e68', 0.35);
    blob(g, x - 1, y - 1, 7, 6, '#fffaf0', 0.6);
  }
  soft(CT.sheepHead, ['#3a3430', '#2a2420', '#4a423c'], ['#5a524a', '#1a1614']);
  for (const u of [0.3, 0.7]) {
    blob(g, CT.sheepHead[0] + u * 128, CT.sheepHead[1] + 30, 7, 5, '#e8c860', 1);
    blob(g, CT.sheepHead[0] + u * 128, CT.sheepHead[1] + 30, 5, 2, '#000000', 1);
  }
  soft(CT.sheepLeg, ['#3a3430', '#1a1614'], ['#5a524a', '#000000']);
  fill(g, CT.sheepEar, ['#2a2420', '#4a3a34']);
  // crow: black with a blue sheen
  soft(CT.crow, ['#2a2e3a', '#14161c', '#0a0a0e'], ['#3a4258', '#000000'], 2);
  const CW = CT.crowWing;
  fill(g, CW, ['#262a36', '#101218']);
  for (let i = 0; i < 12; i++) {
    line(
      g,
      [
        [CW[0] + i * 11 + 4, CW[1]],
        [CW[0] + i * 11 + 8, CW[1] + CW[3]],
      ],
      '#3a4258',
      3,
      0.7,
    );
    line(
      g,
      [
        [CW[0] + i * 11 + 9, CW[1]],
        [CW[0] + i * 11 + 12, CW[1] + CW[3]],
      ],
      '#000000',
      2,
      0.6,
    );
  }
  soft(CT.crowHead, ['#2a2e3a', '#101218'], ['#3a4258', '#000000'], 2);
  for (const u of [0.3, 0.7]) {
    blob(g, CT.crowHead[0] + u * 64, CT.crowHead[1] + 30, 4, 4, '#3a2a10', 1);
    blob(g, CT.crowHead[0] + u * 64 - 1, CT.crowHead[1] + 29, 1.2, 1.2, '#ffffff', 1);
  }
  fill(g, CT.beak, ['#5a5a60', '#2a2a30', '#101012']);
  fill(g, CT.crowLeg, ['#3a3a3a', '#1a1a1a']);
  // hen: red-brown with light speckles, a red comb, yellow legs and beak
  soft(CT.hen, ['#c0703a', '#9a4a22', '#6a2e14'], ['#e0a060', '#5a2410'], 2);
  for (let i = 0; i < 40; i++) {
    blob(g, CT.hen[0] + rand() * CT.hen[2], CT.hen[1] + rand() * CT.hen[3], 2.5, 2, '#f0d0a0', 0.6);
  }
  const HW = CT.henWing;
  fill(g, HW, ['#a85a2a', '#7a3a18']);
  for (let i = 0; i < 12; i++) {
    line(
      g,
      [
        [HW[0] + i * 11 + 4, HW[1]],
        [HW[0] + i * 11 + 8, HW[1] + HW[3]],
      ],
      '#d89050',
      3,
      0.7,
    );
    line(
      g,
      [
        [HW[0] + i * 11 + 9, HW[1]],
        [HW[0] + i * 11 + 12, HW[1] + HW[3]],
      ],
      '#4a1c08',
      2,
      0.6,
    );
  }
  soft(CT.henHead, ['#c87a40', '#a0582a'], ['#e0a060', '#5a2410'], 2);
  for (const u of [0.3, 0.7]) {
    blob(g, CT.henHead[0] + u * 64, CT.henHead[1] + 30, 4, 4, '#2a1a08', 1);
    blob(g, CT.henHead[0] + u * 64 - 1, CT.henHead[1] + 29, 1.2, 1.2, '#ffffff', 1);
  }
  fill(g, CT.comb, ['#f03a2a', '#b8180e']);
  fill(g, CT.henLeg, ['#f0c040', '#c89020']);
  // raccoon: grizzled grey, a black mask under white brows, a ringed tail;
  // the snout is at the top of the head tile, its crown in the middle column
  furTile(g, CT.raccoon, ['#5a5650', '#7a7468'], ['#a8a090', '#8a8478'], ['#2a2622', '#c8c0b0', '#4a4640'], rand, 1.5);
  const RH = CT.raccoonHead;
  furTile(g, RH, ['#6a6458', '#8a8478'], ['#d8d2c8', '#a8a090'], ['#3a3630', '#e8e4dc'], rand);
  blob(g, RH[0] + 64, RH[1] + 4, 80, 16, '#f0ece4', 1);
  const oval = (x, y, rx, ry, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(RH[0] + x, RH[1] + y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  for (const u of [0.34, 0.66]) {
    const out = u < 0.5 ? -1 : 1;
    oval(u * 128, 40, 17, 3.5, '#f4f0e8');
    oval(u * 128, 28, 19, 8, '#100e0c');
    oval(u * 128 + out * 14, 33, 12, 7, '#100e0c');
    oval(u * 128 - 1, 27, 1.8, 1.8, '#ffffff');
  }
  g.fillStyle = '#2a2622';
  g.fillRect(RH[0] + 62, RH[1] + 10, 4, 34);
  const RT = CT.raccoonTail;
  soft(RT, ['#8a8478', '#6a6458'], ['#c8c0b0', '#3a3630'], 2);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#24201c';
    g.fillRect(RT[0], RT[1] + i * 13, RT[2], 7);
  }
  soft(CT.raccoonLeg, ['#6a6458', '#3a3630', '#141210'], ['#8a8478', '#000000']);
  fill(g, CT.raccoonEar, ['#e8e4dc', '#2a2622', '#2a2622']);
  return texture(g);
}

let critterMat = null;

/**
 * The material all critters share.
 * @return {!THREE.Material}
 */
function crittersPaint() {
  critterMat = critterMat || paintMat(paintCritters());
  return critterMat;
}

/**
 * Lofts a body lying along z from a table of rings: z, y, side, top,
 * bottom radius, bone.
 * @param {!Object} k
 * @param {!Array<!Array>} rings
 * @param {!Object} o loft options
 */
function bodyAlongZ(k, rings, o) {
  loft(
    k,
    rings.map(([z, y, rs, rt = rs, rb = rt, bone, to, w]) => ({at: [0, y, z], r: [rs, rt, rb], bone, to, w})),
    {front: [0, 1, 0], ...o},
  );
}

const RABBIT = {
  body: [0, 0.12, 0],
  front: [0, 0.13, 0.06],
  back: [0, 0.12, -0.06],
  neck: [0, 0.16, 0.1],
  head: [0, 0.19, 0.13],
  jaw: [0, 0.16, 0.17],
  tail: [0, 0.14, -0.12],
  tail2: [0, 0.15, -0.14],
  fl: {hip: [0.04, 0.1, 0.07], knee: [0.04, 0.05, 0.08], ankle: [0.04, 0.012, 0.08]},
  bl: {hip: [0.055, 0.11, -0.07], knee: [0.06, 0.07, -0.02], ankle: [0.055, 0.015, -0.07]},
};

/**
 * Builds a wild rabbit, or the Wolpertinger: a rabbit with a buck's antlers,
 * a crow's wings and fangs.
 * @param {number} detail
 * @param {boolean=} monster
 * @return {!Object}
 */
function buildRabbit(detail, monster = false) {
  const k = kit(512, detail);
  quadBones(k, RABBIT);
  bodyAlongZ(
    k,
    [
      [-0.13, 0.12, 0.05, 0.05, 0.05, 'back'],
      [-0.09, 0.125, 0.085, 0.085, 0.075, 'back'],
      [-0.02, 0.125, 0.08, 0.08, 0.07, 'body'],
      [0.05, 0.135, 0.065, 0.065, 0.06, 'front'],
      [0.1, 0.16, 0.045, 0.045, 0.045, 'neck'],
    ],
    {seg: 10, tile: CT.rabbit, dome: 0.6},
  );
  bodyAlongZ(
    k,
    [
      [0.09, 0.18, 0.045, 0.05, 0.045],
      [0.13, 0.19, 0.05, 0.05, 0.045],
      [0.18, 0.175, 0.035, 0.035, 0.035],
      [0.2, 0.17, 0.02, 0.02, 0.02],
    ],
    {seg: 10, tile: CT.rabbitHead, bone: 'head', dome: 0.6},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.02, 0.21, 0.12], r: [0.018, 0.008]},
        {at: [s * 0.035, 0.29, 0.1], r: [0.022, 0.008]},
        {at: [s * 0.045, 0.35, 0.07], r: [0.006, 0.004]},
      ],
      {seg: 6, tile: CT.rabbitEar, bone: 'head', front: [0, 0, 1], flip: s < 0},
    );
  }
  loft(
    k,
    [
      {at: [0, 0.14, -0.13], r: 0.03},
      {at: [0, 0.15, -0.16], r: 0.025},
    ],
    {seg: 8, tile: CT.white, bone: 'tail', dome: 0.8},
  );
  quadLegs(k, RABBIT, CT.rabbitLeg, [0.015, 0.012, 0.016, 0.022, 0.03], 0.025);
  for (const s of monster ? [-1, 1] : []) {
    // antlers in front of the ears, each with a tine
    horn(k, [s * 0.015, 0.23, 0.15], [s * 0.5, 1, 0.2], 0.13, 0.008, {tile: CT.antler, bone: 'head', bend: [0, -0.2]});
    horn(k, [s * 0.035, 0.28, 0.16], [s * 0.3, 0.5, 1], 0.05, 0.005, {tile: CT.antler, bone: 'head'});
    horn(k, [s * 0.015, 0.165, 0.195], [0, -1, 0.15], 0.03, 0.004, {tile: CT.white, bone: 'head'});
    // wings, half spread
    const wing = [
      [0.02, 0.03],
      [0.14, 0.05],
      [0.24, 0],
      [0.2, -0.06],
      [0.1, -0.09],
      [0.02, -0.05],
    ].map(([x, z]) => [x * s, z]);
    slab(k, wing, 0.008, {
      tile: CT.crowWing,
      bone: 'body',
      matrix: new THREE.Matrix4()
        .makeRotationX(Math.PI / 2)
        .premultiply(new THREE.Matrix4().makeRotationZ(s * 0.5))
        .setPosition(s * 0.05, 0.19, 0),
    });
  }
  return finish(k);
}

const FROG = {
  body: [0, 0.05, 0],
  front: [0, 0.05, 0.03],
  back: [0, 0.05, -0.03],
  neck: [0, 0.055, 0.05],
  head: [0, 0.06, 0.06],
  jaw: [0, 0.04, 0.08],
  tail: [0, 0.05, -0.07],
  tail2: [0, 0.05, -0.08],
  fl: {hip: [0.04, 0.04, 0.04], knee: [0.05, 0.02, 0.05], ankle: [0.05, 0.005, 0.06]},
  bl: {hip: [0.045, 0.045, -0.05], knee: [0.08, 0.03, -0.02], ankle: [0.06, 0.005, -0.07]},
};

/**
 * Builds a pond frog.
 * @return {!Object}
 */
function buildFrog(detail) {
  const k = kit(512, detail);
  quadBones(k, FROG);
  bodyAlongZ(
    k,
    [
      [-0.07, 0.045, 0.03, 0.025, 0.02, 'back'],
      [-0.04, 0.05, 0.055, 0.035, 0.03, 'back'],
      [0.02, 0.055, 0.06, 0.035, 0.03, 'front'],
      [0.07, 0.05, 0.045, 0.025, 0.025, 'head'],
      [0.095, 0.045, 0.02, 0.015, 0.015, 'head'],
    ],
    {seg: 10, tile: CT.frog, dome: 0.5},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.03, 0.07, 0.05], r: 0.016},
        {at: [s * 0.03, 0.085, 0.055], r: 0.014},
      ],
      {
        seg: 8,
        tile: CT.frogEye,
        bone: 'head',
        dome: 0.9,
        front: [0, 0, 1],
      },
    );
  }
  quadLegs(k, FROG, CT.frogLeg, [0.012, 0.01, 0.012, 0.015, 0.02], 0.02);
  return finish(k);
}

const DEER = {
  body: [0, 0.85, -0.05],
  front: [0, 0.88, 0.25],
  back: [0, 0.86, -0.35],
  neck: [0, 1.0, 0.36],
  head: [0, 1.3, 0.5],
  jaw: [0, 1.24, 0.58],
  tail: [0, 0.95, -0.58],
  tail2: [0, 0.9, -0.62],
  fl: {hip: [0.11, 0.8, 0.26], knee: [0.11, 0.45, 0.28], ankle: [0.11, 0.1, 0.27]},
  bl: {hip: [0.11, 0.82, -0.42], knee: [0.12, 0.55, -0.32], ankle: [0.11, 0.15, -0.48]},
};

/**
 * Builds a roe buck with small antlers.
 * @return {!Object}
 */
function buildDeer(detail) {
  const k = kit(512, detail);
  quadBones(k, DEER);
  bodyAlongZ(
    k,
    [
      [-0.6, 0.92, 0.06, 0.06, 0.06, 'back'],
      [-0.54, 0.91, 0.14, 0.13, 0.15, 'back'],
      [-0.36, 0.89, 0.17, 0.15, 0.17, 'back'],
      [-0.1, 0.87, 0.16, 0.15, 0.16, 'body'],
      [0.14, 0.89, 0.17, 0.15, 0.19, 'body', 'front', 0.5],
      [0.3, 0.93, 0.15, 0.14, 0.18, 'front'],
      [0.38, 0.98, 0.1, 0.1, 0.1, 'front'],
    ],
    {seg: 12, tile: CT.deer, cap: [true, true], dome: 0.4},
  );
  loft(
    k,
    [
      {at: [0, 0.95, 0.3], r: [0.1, 0.13, 0.1], bone: 'front'},
      {at: [0, 1.1, 0.4], r: [0.08, 0.1, 0.08], bone: 'neck'},
      {at: [0, 1.26, 0.47], r: [0.07, 0.08, 0.07], bone: 'neck', to: 'head', w: 0.6},
    ],
    {seg: 10, tile: CT.deerNeck, cap: [false, false]},
  );
  bodyAlongZ(
    k,
    [
      [0.42, 1.32, 0.075, 0.08, 0.08],
      [0.5, 1.33, 0.085, 0.085, 0.08],
      [0.6, 1.28, 0.06, 0.06, 0.06],
      [0.7, 1.23, 0.04, 0.035, 0.04],
    ],
    {seg: 10, tile: CT.deerHead, bone: 'head', dome: 0.5},
  );
  loft(
    k,
    [
      {at: [0, 1.235, 0.7], r: 0.03},
      {at: [0, 1.23, 0.73], r: 0.022},
    ],
    {seg: 8, tile: CT.nose, bone: 'head', dome: 0.8},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.06, 1.38, 0.47], r: [0.035, 0.012]},
        {at: [s * 0.12, 1.45, 0.44], r: [0.04, 0.012]},
        {at: [s * 0.17, 1.49, 0.42], r: [0.006, 0.004]},
      ],
      {seg: 6, tile: CT.deerEar, bone: 'head', front: [0, 0, 1], flip: s < 0},
    );
    horn(k, [s * 0.035, 1.39, 0.5], [s * 0.2, 1, 0.1], 0.24, 0.018, {tile: CT.antler, bone: 'head', bend: [0, -0.2]});
    horn(k, [s * 0.05, 1.5, 0.51], [s * 0.1, 0.6, 1], 0.08, 0.01, {tile: CT.antler, bone: 'head'});
    horn(k, [s * 0.065, 1.58, 0.49], [s * 0.2, 0.4, -1], 0.07, 0.009, {tile: CT.antler, bone: 'head'});
  }
  loft(
    k,
    [
      {at: DEER.tail, r: 0.04},
      {at: DEER.tail2, r: 0.03},
    ],
    {seg: 6, tile: CT.white, bone: 'tail', dome: 0.6},
  );
  quadLegs(k, DEER, CT.deerLeg, [0.025, 0.022, 0.032, 0.05, 0.08], 0.02);
  return finish(k);
}

const SHEEP = {
  body: [0, 0.62, -0.05],
  front: [0, 0.64, 0.25],
  back: [0, 0.62, -0.3],
  neck: [0, 0.7, 0.42],
  head: [0, 0.72, 0.52],
  jaw: [0, 0.62, 0.64],
  tail: [0, 0.68, -0.55],
  tail2: [0, 0.55, -0.6],
  fl: {hip: [0.14, 0.45, 0.26], knee: [0.14, 0.25, 0.28], ankle: [0.14, 0.07, 0.27]},
  bl: {hip: [0.14, 0.47, -0.32], knee: [0.14, 0.28, -0.27], ankle: [0.14, 0.07, -0.33]},
};

/**
 * Builds a woolly sheep with a black face.
 * @return {!Object}
 */
function buildSheep(detail) {
  const k = kit(512, detail);
  quadBones(k, SHEEP);
  bodyAlongZ(
    k,
    [
      [-0.56, 0.66, 0.12, 0.12, 0.12, 'back'],
      [-0.49, 0.66, 0.27, 0.27, 0.27, 'back'],
      [-0.3, 0.67, 0.33, 0.33, 0.32, 'back'],
      [0.0, 0.68, 0.34, 0.34, 0.33, 'body'],
      [0.25, 0.7, 0.32, 0.32, 0.3, 'front'],
      [0.42, 0.71, 0.24, 0.24, 0.22, 'front'],
      [0.5, 0.72, 0.12, 0.12, 0.12, 'neck'],
    ],
    {
      seg: 20,
      tile: CT.wool,
      dome: 0.6,
      shape: (p, u, v, i, j) => {
        // lumpy wool
        const c = new THREE.Vector3(0, 0.67, p.z);
        const bump = 1 + 0.07 * Math.sin(j * 2.1 + i * 1.7) * Math.sin(j * 1.3 - i * 2.3 + 1);
        p.sub(c).multiplyScalar(bump).add(c);
      },
    },
  );
  bodyAlongZ(
    k,
    [
      [0.46, 0.76, 0.08, 0.09, 0.08],
      [0.54, 0.75, 0.09, 0.09, 0.085],
      [0.64, 0.68, 0.065, 0.06, 0.06],
      [0.7, 0.64, 0.045, 0.04, 0.04],
    ],
    {seg: 10, tile: CT.sheepHead, bone: 'head', dome: 0.5},
  );
  // a woolly cap
  loft(
    k,
    [
      {at: [0, 0.8, 0.47], r: 0.08},
      {at: [0, 0.84, 0.5], r: 0.065},
    ],
    {seg: 10, tile: CT.wool, bone: 'head', dome: 0.8, front: [0, 0, 1]},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.07, 0.78, 0.52], r: [0.015, 0.03]},
        {at: [s * 0.16, 0.76, 0.5], r: [0.012, 0.03]},
        {at: [s * 0.2, 0.74, 0.49], r: [0.005, 0.005]},
      ],
      {seg: 6, tile: CT.sheepEar, bone: 'head', front: [0, 1, 0], flip: s < 0},
    );
  }
  quadLegs(k, SHEEP, CT.sheepLeg, [0.03, 0.025, 0.03, 0.04, 0.06], 0.01);
  return finish(k);
}

const RACCOON = {
  body: [0, 0.3, -0.02],
  front: [0, 0.28, 0.14],
  back: [0, 0.33, -0.16],
  neck: [0, 0.3, 0.24],
  head: [0, 0.31, 0.29],
  jaw: [0, 0.26, 0.36],
  tail: [0, 0.34, -0.29],
  tail2: [0, 0.3, -0.44],
  fl: {hip: [0.07, 0.24, 0.15], knee: [0.07, 0.13, 0.16], ankle: [0.07, 0.03, 0.15]},
  bl: {hip: [0.08, 0.27, -0.18], knee: [0.08, 0.15, -0.12], ankle: [0.08, 0.03, -0.2]},
};

/**
 * Builds a raccoon: a hunched grey back, a masked face and a bushy ringed
 * tail.
 * @return {!Object}
 */
function buildRaccoon(detail) {
  const k = kit(512, detail);
  quadBones(k, RACCOON);
  bodyAlongZ(
    k,
    [
      [-0.3, 0.32, 0.06, 0.06, 0.06, 'back'],
      [-0.25, 0.33, 0.13, 0.12, 0.12, 'back'],
      [-0.13, 0.33, 0.15, 0.14, 0.14, 'back'],
      [0.0, 0.3, 0.14, 0.13, 0.13, 'body'],
      [0.12, 0.28, 0.12, 0.11, 0.11, 'front'],
      [0.2, 0.29, 0.09, 0.08, 0.08, 'front'],
      [0.24, 0.3, 0.06, 0.06, 0.06, 'neck'],
    ],
    {seg: 12, tile: CT.raccoon, cap: [true, true], dome: 0.5},
  );
  bodyAlongZ(
    k,
    [
      [0.2, 0.31, 0.065, 0.065, 0.06],
      [0.26, 0.315, 0.09, 0.075, 0.07],
      [0.31, 0.3, 0.065, 0.055, 0.05],
      [0.36, 0.28, 0.03, 0.026, 0.024],
      [0.38, 0.275, 0.014, 0.012, 0.012],
    ],
    {seg: 10, tile: CT.raccoonHead, bone: 'head', dome: 0.5},
  );
  loft(
    k,
    [
      {at: [0, 0.276, 0.375], r: 0.015},
      {at: [0, 0.276, 0.392], r: 0.01},
    ],
    {seg: 8, tile: CT.nose, bone: 'head', dome: 0.8},
  );
  for (const s of [-1, 1]) {
    loft(
      k,
      [
        {at: [s * 0.045, 0.365, 0.25], r: [0.03, 0.008]},
        {at: [s * 0.06, 0.4, 0.245], r: [0.024, 0.007]},
        {at: [s * 0.065, 0.42, 0.24], r: [0.006, 0.003]},
      ],
      {seg: 6, tile: CT.raccoonEar, bone: 'head', front: [0, 0, 1], flip: s < 0},
    );
  }
  loft(
    k,
    [
      {at: [0, 0.34, -0.27], r: 0.035, bone: 'tail'},
      {at: [0, 0.33, -0.35], r: 0.05, bone: 'tail'},
      {at: [0, 0.3, -0.45], r: 0.052, bone: 'tail2'},
      {at: [0, 0.27, -0.55], r: 0.04, bone: 'tail2'},
      {at: [0, 0.25, -0.61], r: 0.012, bone: 'tail2'},
    ],
    {seg: 8, tile: CT.raccoonTail, dome: 0.4},
  );
  quadLegs(k, RACCOON, CT.raccoonLeg, [0.022, 0.018, 0.022, 0.035, 0.05], 0.02);
  return finish(k);
}

const CROW = {
  body: [0, 0.18, 0],
  neck: [0, 0.24, 0.08],
  head: [0, 0.28, 0.12],
  tail: [0, 0.2, -0.1],
};

/**
 * Builds a crow with wings that fold along the body, or a plump hen with a
 * comb.
 * @param {number} detail
 * @param {boolean=} hen
 * @return {!Object}
 */
function buildCrow(detail, hen = false) {
  const k = kit(512, detail);
  const t = hen
    ? {body: CT.hen, wing: CT.henWing, head: CT.henHead, beak: CT.henLeg, leg: CT.henLeg}
    : {body: CT.crow, wing: CT.crowWing, head: CT.crowHead, beak: CT.beak, leg: CT.crowLeg};
  // a hen is rounder
  const fat = hen ? 1.45 : 1;
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'body', 'root', CROW.body);
  bone(k, 'neck', 'body', CROW.neck);
  bone(k, 'head', 'neck', CROW.head);
  bone(k, 'tail', 'body', CROW.tail);
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    bone(k, 'wing' + sd, 'body', [s * 0.065, 0.24, 0.03]);
    bone(k, 'tip' + sd, 'wing' + sd, [s * 0.2, 0.23, 0.01]);
    bone(k, 'leg' + sd, 'body', [s * 0.03, 0.13, 0]);
  }
  bodyAlongZ(
    k,
    [
      [-0.11, 0.19 + (fat - 1) * 0.06, 0.03 * fat, 0.03 * fat, 0.03 * fat, 'body'],
      [-0.06, 0.19, 0.065 * fat, 0.07 * fat, 0.075 * fat, 'body'],
      [0.02, 0.2, 0.075 * fat, 0.075 * fat, 0.08 * fat, 'body'],
      [0.08, 0.23, 0.055, 0.055, 0.055, 'neck'],
      [0.11, 0.26, 0.045, 0.045, 0.045, 'head'],
    ],
    {seg: 10, tile: t.body, cap: [true, false]},
  );
  bodyAlongZ(
    k,
    [
      [0.09, 0.28, 0.045, 0.05, 0.045],
      [0.13, 0.29, 0.05, 0.05, 0.045],
      [0.16, 0.285, 0.035, 0.035, 0.03],
    ],
    {seg: 10, tile: t.head, bone: 'head', dome: 0.4},
  );
  horn(k, [0, 0.282, 0.155], [0, -0.2, 1], hen ? 0.045 : 0.08, 0.026, {tile: t.beak, bone: 'head', seg: 6});
  if (hen) {
    // the comb on top and the wattle under the beak
    slab(
      k,
      [
        [-0.05, 0],
        [0.04, 0],
        [0.05, 0.03],
        [0.02, 0.05],
        [0, 0.035],
        [-0.02, 0.055],
        [-0.04, 0.035],
      ],
      0.014,
      {
        tile: CT.comb,
        bone: 'head',
        matrix: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0.315, 0.13),
      },
    );
    loft(
      k,
      [
        {at: [0, 0.265, 0.165], r: 0.012},
        {at: [0, 0.235, 0.16], r: 0.016},
      ],
      {seg: 5, tile: CT.comb, bone: 'head'},
    );
  }
  // fan tail
  slab(
    k,
    [
      [-0.035, 0],
      [0.035, 0],
      [0.06, -0.15],
      [0.02, -0.17],
      [-0.02, -0.17],
      [-0.06, -0.15],
    ],
    0.012,
    {
      tile: t.wing,
      bone: 'tail',
      // a hen's tail sticks up
      matrix: new THREE.Matrix4().makeRotationX(hen ? 2.3 : Math.PI / 2).setPosition(0, hen ? 0.24 : 0.2, hen ? -0.12 : -0.08),
    },
  );
  const flat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const inner = [
      [0.04, 0.05],
      [0.2, 0.04],
      [0.2, -0.1],
      [0.12, -0.12],
      [0.04, -0.06],
    ].map(([x, z]) => [x * s, z]);
    slab(k, inner, 0.012, {tile: t.wing, bone: 'wing' + sd, matrix: flat.clone().setPosition(0, 0.24, 0.0)});
    const outer = [
      [0.19, 0.04],
      [0.3, 0.03],
      [0.4, -0.02],
      [0.42, -0.06],
      [0.36, -0.07],
      [0.37, -0.1],
      [0.3, -0.1],
      [0.3, -0.12],
      [0.24, -0.11],
      [0.19, -0.1],
    ].map(([x, z]) => [x * s, z]);
    slab(k, outer, 0.01, {tile: t.wing, bone: 'tip' + sd, matrix: flat.clone().setPosition(0, 0.24, 0.0)});
    loft(
      k,
      [
        {at: [s * 0.03, 0.14, 0], r: 0.01},
        {at: [s * 0.03, 0.01, 0.01], r: 0.007},
        {at: [s * 0.03, 0.005, 0.05], r: 0.005},
      ],
      {seg: 5, tile: t.leg, bone: 'leg' + sd},
    );
  }
  return finish(k);
}

/**
 * A critter: 'rabbit', 'crow', 'frog', 'deer', 'sheep', 'hen', 'raccoon' or
 * 'wolpertinger' (a hare with antlers, fangs and wings). Rabbits
 * and frogs hop, deer and sheep graze, and a crow that goes faster than
 * 2.5 m/s takes off and flies about 3 m up (lower than that it hops on the
 * ground).
 * @param {string} kind
 * @return {!Object}
 */
export function makeCritter(kind) {
  switch (kind) {
    case 'rabbit':
      return Object.assign(rig('rabbit', once('rabbit', buildRabbit, crittersPaint, DETAIL.critter), 0.6, 0.4), {
        stride: 0.5,
        halfWidth: 0.07,
      });
    case 'wolpertinger':
      return Object.assign(
        rig(
          'rabbit',
          once('wolpertinger', d => buildRabbit(d, true), crittersPaint, DETAIL.human),
          0.6,
          0.4,
        ),
        {stride: 0.5, halfWidth: 0.07},
      );
    case 'frog':
      return Object.assign(rig('frog', once('frog', buildFrog, crittersPaint, DETAIL.critter), 0.4, 0.2), {stride: 0.3, halfWidth: 0.04});
    case 'deer':
      return Object.assign(rig('deer', once('deer', buildDeer, crittersPaint, DETAIL.critter), 1.9, 1.6), {stride: 1.5, halfWidth: 0.16});
    case 'sheep':
      return Object.assign(rig('sheep', once('sheep', buildSheep, crittersPaint, DETAIL.critter), 1.3, 1.4), {stride: 1.0, halfWidth: 0.3});
    case 'raccoon':
      return Object.assign(rig('raccoon', once('raccoon', buildRaccoon, crittersPaint, DETAIL.critter), 0.5, 0.7), {
        stride: 0.45,
        halfWidth: 0.12,
      });
    case 'crow':
      return Object.assign(rig('crow', once('crow', buildCrow, crittersPaint, DETAIL.critter), 0.7, 4), {stride: 0.25, air: 0});
    case 'hen': {
      const m = Object.assign(
        rig(
          'hen',
          once('hen', d => buildCrow(d, true), crittersPaint, [0.9, 0.4]),
          0.7,
          4,
        ),
        {stride: 0.25, air: 0},
      );
      m.root.scale.setScalar(1.35);
      return m;
    }
  }
  throw new Error(`no critter ${kind}`);
}

// ------------------------------------------------------------ held things

// The 256 px texture of everything carried or held.
const HT = {
  wood: [0, 0, 32, 256],
  bark: [32, 0, 64, 128],
  rings: [32, 128, 64, 64],
  metal: [32, 192, 64, 64],
  sack: [96, 0, 96, 96],
  wicker: [96, 96, 96, 64],
  apples: [96, 160, 96, 96],
  bread: [192, 0, 64, 64],
  beer: [192, 64, 64, 96],
  foam: [192, 160, 64, 32],
  line: [192, 192, 64, 64],
};

let heldMat = null;

/**
 * Paints wood, bark, iron, sackcloth, wicker, apples, bread and beer.
 * @return {!THREE.Material}
 */
function paintHeld() {
  const g = canvas(256);
  const rand = rng(31);
  fill(g, HT.wood, ['#9a7048', '#6a4a2a']);
  strokes(g, HT.wood, ['#4a3018', '#b88a58'], 40, 40, 1.5, 0, 0.1, rand);
  fill(g, HT.bark, ['#6a5038', '#4a3424', '#2a1c12']);
  strokes(g, HT.bark, ['#2a1a0e', '#8a7058', '#5a4430'], 90, 24, 3, 0, 0.3, rand);
  fill(g, HT.rings, ['#e0c088', '#c8a068']);
  for (let r = 4; r < 30; r += 5) {
    g.strokeStyle = 'rgba(110,70,30,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(HT.rings[0] + 32, HT.rings[1] + 32, r, 0, Math.PI * 2);
    g.stroke();
  }
  fill(g, HT.metal, ['#d8dce0', '#8a9098', '#4a4e56']);
  blob(g, HT.metal[0] + 32, HT.metal[1] + 16, 30, 10, '#ffffff', 0.4);
  fill(g, HT.sack, ['#d8c498', '#b8a070', '#8a744a']);
  strokes(g, HT.sack, ['#7a6440', '#e8d8b0'], 120, 12, 1.5, Math.PI / 2, 0.2, rand);
  strokes(g, HT.sack, ['#7a6440', '#e8d8b0'], 120, 12, 1.5, 0, 0.2, rand);
  mottle(g, HT.sack, ['#6a5434', '#f0e0b8'], 20, 20, 0.3, rand);
  fill(g, HT.wicker, ['#c8a060', '#8a6430']);
  for (let y = HT.wicker[1]; y < HT.wicker[1] + HT.wicker[3]; y += 8) {
    for (let x = HT.wicker[0] + ((y / 8) % 2) * 6; x < HT.wicker[0] + HT.wicker[2]; x += 12) {
      blob(g, x + 6, y + 4, 6, 3, '#e8c890', 0.7);
    }
    line(
      g,
      [
        [HT.wicker[0], y],
        [HT.wicker[0] + HT.wicker[2], y],
      ],
      '#5a3a18',
      1.5,
      0.6,
    );
  }
  fill(g, HT.apples, ['#f0e0b8', '#c8a060']);
  for (let i = 0; i < 14; i++) {
    const x = HT.apples[0] + 10 + rand() * 76;
    const y = HT.apples[1] + 10 + rand() * 76;
    blob(g, x, y, 13, 13, i % 3 ? '#c8281a' : '#8ab030', 1);
    blob(g, x - 4, y - 4, 4, 4, '#ffffff', 0.5);
  }
  fill(g, HT.bread, ['#e8a858', '#b86a28', '#7a4214']);
  for (let i = 0; i < 4; i++) {
    line(
      g,
      [
        [HT.bread[0] + 8 + i * 14, HT.bread[1] + 10],
        [HT.bread[0] + 16 + i * 14, HT.bread[1] + 54],
      ],
      '#f8d8a0',
      4,
      0.8,
    );
  }
  fill(g, HT.beer, ['#f8c040', '#e09018', '#a85a08']);
  for (let i = 0; i < 12; i++) {
    blob(g, HT.beer[0] + rand() * 64, HT.beer[1] + rand() * 96, 2, 2, '#fff8d0', 0.8);
  }
  for (let i = 0; i < 6; i++) {
    line(
      g,
      [
        [HT.beer[0] + 4 + i * 11, HT.beer[1]],
        [HT.beer[0] + 4 + i * 11, HT.beer[1] + 96],
      ],
      '#fff4c0',
      2,
      0.35,
    );
  }
  fill(g, HT.foam, ['#ffffff', '#f4ecd8']);
  fill(g, HT.line, ['#f0f0e8', '#d0d0c8']);
  return paintMat(texture(g));
}

/**
 * A straight pole along +y from a to b.
 * @param {!Object} k
 * @param {number} a
 * @param {number} b
 * @param {number} r
 * @param {!Array<number>} tile
 */
function pole(k, a, b, r, tile = HT.wood) {
  loft(
    k,
    [
      {at: [0, a, 0], r},
      {at: [0, b, 0], r: r * 0.85},
    ],
    {seg: 6, tile, bone: 'grip'},
  );
}

/**
 * Builds something to hold, with its grip at the origin; tools run along +y.
 * @param {string} kind
 * @return {!THREE.BufferGeometry}
 */
function buildHeld(kind) {
  const k = kit(256, 1);
  bone(k, 'grip', null, [0, 0, 0]);
  switch (kind) {
    case 'log':
      // three logs, ends showing
      for (const [x, z] of [
        [-0.09, 0],
        [0.09, 0],
        [0, 0.15],
      ]) {
        loft(
          k,
          [
            {at: [x, -0.75, z], r: 0.095},
            {at: [x, 0, z], r: 0.1},
            {at: [x, 0.75, z], r: 0.09},
          ],
          {seg: 7, tile: HT.bark, bone: 'grip', dome: 0.05},
        );
      }
      break;
    case 'sack':
      loft(
        k,
        [
          {at: [0, -0.36, 0], r: [0.12, 0.08]},
          {at: [0, -0.26, 0], r: [0.24, 0.17]},
          {at: [0, 0.05, 0], r: [0.27, 0.19]},
          {at: [0, 0.26, 0], r: [0.2, 0.14]},
          {at: [0, 0.34, 0], r: [0.05, 0.04]},
          {at: [0, 0.42, 0], r: [0.08, 0.05]},
        ],
        {seg: 10, tile: HT.sack, bone: 'grip', dome: 0.5},
      );
      break;
    case 'basket':
      loft(
        k,
        [
          {at: [0, -0.4, 0], r: 0.12},
          {at: [0, -0.22, 0], r: 0.19},
          {at: [0, -0.18, 0], r: 0.2},
        ],
        {seg: 10, tile: HT.wicker, bone: 'grip', cap: [true, false]},
      );
      loft(
        k,
        [
          {at: [0, -0.24, 0], r: 0.18},
          {at: [0, -0.16, 0], r: 0.12},
        ],
        {seg: 10, tile: HT.apples, bone: 'grip', cap: [false, true], dome: 0.6},
      );
      loft(
        k,
        [
          {at: [0, -0.2, -0.19], r: 0.015},
          {at: [0, 0.0, -0.08], r: 0.015},
          {at: [0, 0.0, 0.08], r: 0.015},
          {at: [0, -0.2, 0.19], r: 0.015},
        ],
        {seg: 4, tile: HT.wicker, bone: 'grip'},
      );
      break;
    case 'bread':
      loft(
        k,
        [
          {at: [0, -0.16, 0], r: 0.04},
          {at: [0, -0.08, 0], r: 0.08},
          {at: [0, 0.08, 0], r: 0.08},
          {at: [0, 0.16, 0], r: 0.04},
        ],
        {seg: 8, tile: HT.bread, bone: 'grip', dome: 0.6},
      );
      break;
    case 'mug':
      // a Seidla: a glass of beer with a head of foam, handle at the grip
      loft(
        k,
        [
          {at: [0.08, -0.08, 0], r: 0.055},
          {at: [0.08, 0.08, 0], r: 0.06},
        ],
        {seg: 10, tile: HT.beer, bone: 'grip', cap: [true, false]},
      );
      loft(
        k,
        [
          {at: [0.08, 0.075, 0], r: 0.063},
          {at: [0.08, 0.1, 0], r: 0.05},
        ],
        {seg: 10, tile: HT.foam, bone: 'grip', dome: 0.6},
      );
      loft(
        k,
        [
          {at: [0.025, 0.05, 0], r: 0.012},
          {at: [0, 0.0, 0], r: 0.014},
          {at: [0.025, -0.05, 0], r: 0.012},
        ],
        {seg: 4, tile: HT.line, bone: 'grip'},
      );
      break;
    case 'rod':
      loft(
        k,
        [
          {at: [0, -0.4, 0], r: 0.025},
          {at: [0, 1.2, 0], r: 0.014},
          {at: [0, 2.8, 0], r: 0.006},
        ],
        {seg: 5, tile: HT.wood, bone: 'grip'},
      );
      // the line hangs from the tip (the rod is held out at about 40 degrees)
      loft(
        k,
        [
          {at: [0, 2.8, 0], r: 0.006},
          {at: [0, 0.76, 2.46], r: 0.006},
        ],
        {seg: 3, tile: HT.line, bone: 'grip'},
      );
      break;
    case 'pitchfork':
      pole(k, -0.6, 1.0, 0.025);
      loft(
        k,
        [
          {at: [-0.1, 1.0, 0], r: 0.018},
          {at: [0.1, 1.0, 0], r: 0.018},
        ],
        {seg: 4, tile: HT.metal, bone: 'grip', front: [0, 1, 0]},
      );
      for (const x of [-0.1, 0, 0.1]) {
        horn(k, [x, 1.0, 0], [0, 1, 0], 0.32, 0.016, {tile: HT.metal, bone: 'grip', seg: 4});
      }
      break;
    case 'hammer':
      pole(k, -0.08, 0.3, 0.022);
      loft(
        k,
        [
          {at: [-0.06, 0.3, 0], r: 0.035},
          {at: [0.09, 0.3, 0], r: 0.03},
        ],
        {seg: 6, tile: HT.metal, bone: 'grip', sq: 4, front: [0, 1, 0]},
      );
      break;
    case 'axe':
      pole(k, -0.1, 0.75, 0.025);
      slab(
        k,
        [
          [0, -0.02],
          [0.18, -0.08],
          [0.2, 0.08],
          [0, 0.07],
        ],
        0.03,
        {tile: HT.metal, bone: 'grip', matrix: new THREE.Matrix4().makeTranslation(0.01, 0.66, 0)},
      );
      break;
    case 'shovel':
      pole(k, -0.2, 0.9, 0.022);
      slab(
        k,
        [
          [-0.1, 0],
          [0.1, 0],
          [0.11, 0.22],
          [0, 0.3],
          [-0.11, 0.22],
        ],
        0.02,
        {
          tile: HT.metal,
          bone: 'grip',
          matrix: new THREE.Matrix4().makeTranslation(0, -0.5, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)),
        },
      );
      break;
    case 'broom':
      pole(k, -0.3, 1.0, 0.022);
      loft(
        k,
        [
          {at: [0, -0.3, 0], r: 0.04},
          {at: [0, -0.55, 0], r: 0.09},
          {at: [0, -0.62, 0], r: 0.1},
        ],
        {seg: 8, tile: HT.wicker, bone: 'grip'},
      );
      break;
  }
  return finish(k).geo;
}

// Where a held thing sits: the bone, then for a villager and for an orc the
// place in the bone's space and a turn (x, y, z).
const GRIP = {
  log: ['chest', [-0.24, 0.3, 0.02, 1.57, 0, 0.25], [-0.5, 0.5, 0, 1.57, 0, 0.3]],
  sack: ['chest', [-0.2, 0.32, -0.05, 0.3, 0, 1.2], [-0.42, 0.5, -0.05, 0.3, 0, 1.2]],
  basket: ['handL', [0.01, -0.08, 0.02, 0, 0, 0], [0.01, -0.14, 0.04, 0, 0, 0]],
  bread: ['handL', [0.02, -0.1, 0.03, 0, 0, 0.2], [0.02, -0.14, 0.05, 0, 0, 0.2]],
  mug: ['handR', [-0.02, -0.1, 0.03, 1.57, 0, 0], [-0.02, -0.14, 0.05, 1.57, 0, 0]],
  rod: ['handR', [-0.01, -0.1, 0.03, 2.13, 0, 0], [-0.01, -0.14, 0.05, 2.13, 0, 0]],
  pitchfork: ['handR', [-0.01, -0.1, 0.03, 1.4, 0, 0], [-0.01, -0.14, 0.05, 1.4, 0, 0]],
  hammer: ['handR', [-0.01, -0.1, 0.03, 1.57, 0, 0], [-0.01, -0.14, 0.05, 1.57, 0, 0]],
  axe: ['handR', [-0.01, -0.1, 0.03, 1.57, 0, 0], [-0.01, -0.14, 0.05, 1.57, 0, 0]],
  shovel: ['handR', [-0.01, -0.1, 0.03, 1.4, 0, 0], [-0.01, -0.14, 0.05, 1.4, 0, 0]],
  broom: ['handR', [-0.01, -0.1, 0.03, 1.4, 0, 0], [-0.01, -0.14, 0.05, 1.4, 0, 0]],
};
const HELD = new Map();

/**
 * Puts something in a model's hand or on its shoulder, or takes it away.
 * @param {!Object} m
 * @param {?string} kind log, sack, basket, bread, mug, rod, pitchfork,
 *     hammer, axe, shovel, broom; null for empty hands.
 */
export function hold(m, kind) {
  if ((m.held && m.held.name) === (kind || undefined)) {
    return;
  }
  if (m.held) {
    m.held.removeFromParent();
    m.held = null;
  }
  if (!kind) {
    return;
  }
  heldMat = heldMat || paintHeld();
  if (!HELD.has(kind)) {
    HELD.set(kind, buildHeld(kind));
  }
  const mesh = new THREE.Mesh(HELD.get(kind), heldMat);
  mesh.name = kind;
  mesh.castShadow = true;
  const [where, human, orc] = GRIP[kind];
  const [x, y, z, rx, ry, rz] = m.kind === 'peon' || m.kind === 'grunt' || m.kind === 'orc' ? orc : human;
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  if (m.kind === 'peon' || m.kind === 'grunt' || m.kind === 'orc') {
    mesh.scale.setScalar(1.3);
  }
  m.b[where].add(mesh);
  m.held = mesh;
}

// -------------------------------------------------------------- animation

const TAU = Math.PI * 2;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = t => t * t * (3 - 2 * t);

// Blows, as poses to swing through: bone, axis (x, y, z, or py for a
// lift), angle. First the wind-up, then the hit.
const CHOP = [
  [
    ['armR', 'x', -2.8],
    ['armL', 'x', -2.6],
    ['foreR', 'x', -0.8],
    ['foreL', 'x', -0.9],
    ['armL', 'z', -0.45],
    ['armR', 'z', 0.15],
    ['chest', 'x', -0.3],
    ['spine', 'x', -0.1],
    ['chest', 'y', 0.25],
    ['head', 'x', 0.1],
    ['handR', 'x', -0.4],
  ],
  [
    ['armR', 'x', -0.7],
    ['armL', 'x', -0.6],
    ['foreR', 'x', -0.3],
    ['foreL', 'x', -0.4],
    ['armL', 'z', -0.55],
    ['armR', 'z', 0.25],
    ['chest', 'x', 0.4],
    ['spine', 'x', 0.3],
    ['chest', 'y', -0.15],
    ['hips', 'py', -0.14],
    ['thighL', 'x', -0.6],
    ['thighR', 'x', -0.3],
    ['shinL', 'x', 0.7],
    ['shinR', 'x', 0.6],
    ['head', 'x', -0.3],
    ['handR', 'x', 0.8],
  ],
];
const SWEEP = [
  [
    ['armR', 'x', -1.3],
    ['armL', 'x', -1.2],
    ['armR', 'z', -0.5],
    ['armL', 'z', -0.7],
    ['foreR', 'x', -0.5],
    ['foreL', 'x', -0.6],
    ['chest', 'y', -0.9],
    ['spine', 'y', -0.3],
    ['chest', 'x', -0.1],
    ['head', 'y', 0.6],
  ],
  [
    ['armR', 'x', -1.4],
    ['armL', 'x', -1.2],
    ['armR', 'z', 0.4],
    ['armL', 'z', -0.2],
    ['foreR', 'x', -0.2],
    ['foreL', 'x', -0.5],
    ['chest', 'y', 0.9],
    ['spine', 'y', 0.3],
    ['chest', 'x', 0.2],
    ['hips', 'py', -0.1],
    ['thighL', 'x', -0.4],
    ['shinL', 'x', 0.5],
    ['head', 'y', -0.5],
  ],
];
// A villager points or waves while talking.
const GESTURE = [
  [
    ['armR', 'x', -1.1],
    ['armR', 'z', 0.2],
    ['foreR', 'x', -0.9],
    ['head', 'x', 0.1],
  ],
  [
    ['armR', 'x', -1.4],
    ['armR', 'z', 0.35],
    ['foreR', 'x', -0.5],
    ['head', 'x', -0.1],
  ],
];

// Jobs held as a pose: carrying, guarding, sitting. Bone, axis, angle as
// above. The moving ones (chopping, hammering, digging, drinking, fishing,
// waving) are worked out in act().
const CARRY = [
  ['armR', 'x', -2.5],
  ['armR', 'z', -0.35],
  ['foreR', 'x', -1.7],
  ['head', 'y', 0.15],
];
const BASKET = [
  ['armL', 'x', 0],
  ['armL', 'z', 0.12],
  ['foreL', 'x', -0.25],
];
const MUG = [
  ['armR', 'x', -0.3],
  ['foreR', 'x', -1.3],
  ['foreR', 'y', 0.3],
];
const GUARD = [
  ['armR', 'x', -0.25],
  ['armR', 'z', -0.1],
  ['foreR', 'x', -1.3],
  ['armL', 'x', -0.3],
  ['armL', 'z', 0.25],
  ['foreL', 'x', -0.35],
];
const SIT = [
  ['thighL', 'x', -1.45],
  ['thighR', 'x', -1.45],
  ['shinL', 'x', 1.4],
  ['shinR', 'x', 1.4],
  ['thighL', 'z', 0.1],
  ['thighR', 'z', -0.1],
  ['footL', 'x', 0.05],
  ['footR', 'x', 0.05],
  ['spine', 'x', 0.12],
  ['armL', 'x', -0.55],
  ['armR', 'x', -0.55],
  ['foreL', 'x', -0.5],
  ['foreR', 'x', -0.5],
];
const FISH = [
  ['armR', 'x', -0.8],
  ['foreR', 'x', -0.45],
  ['armL', 'x', -0.9],
  ['armL', 'z', -0.35],
  ['foreL', 'x', -0.6],
];
// Acts that only move the arms, so they go on while walking.
const ARMS_ONLY = ['carry', 'basket', 'mug', 'guard'];

/**
 * Plays a model's job on top of standing or walking: m.act names it ('' for
 * none), m.seat is how far the hips sink when sitting. A new act fades in
 * after the old one has faded out.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} still 1 standing, 0 walking.
 */
function act(m, dt, still) {
  const want = m.act || '';
  if (want !== (m.shown || '')) {
    m.actK = Math.max(0, (m.actK || 0) - dt * 3);
    if (m.actK === 0) {
      m.shown = want;
      m.actT = 0;
    }
  } else {
    m.actK = Math.min(1, (m.actK || 0) + dt * 3);
  }
  m.actT = (m.actT || 0) + dt;
  const k = ease(m.actK) * (ARMS_ONLY.includes(m.shown) ? 1 : still);
  const t = m.actT;
  if (!m.shown || k <= 0) {
    return;
  }
  switch (m.shown) {
    case 'carry':
      pose(m, CARRY, k);
      return;
    case 'basket':
      pose(m, BASKET, k * 0.8);
      return;
    case 'guard':
      pose(m, GUARD, k);
      return;
    case 'mug':
      sip(m, k, t);
      return;
    case 'toast':
      pose(
        m,
        [
          ['armR', 'x', -1.3],
          ['armR', 'z', 0.3],
          ['foreR', 'x', -0.3],
          ['head', 'x', -0.2],
        ],
        k,
      );
      return;
    case 'sit':
      pose(m, SIT, k);
      m.b.hips.position.y -= (m.seat ?? 0.45) * k;
      if (m.held && m.held.name === 'mug') {
        sip(m, k, t);
      }
      return;
    case 'chop':
      // swing an axe down onto the block, again and again
      swing(m, CHOP, t % 1.7, 0.6, 0.15, 0.7);
      return;
    case 'hammer': {
      const a = (1 + Math.sin(t * 8)) / 2;
      pose(
        m,
        [
          ['armR', 'x', -0.7 - a * 1.1],
          ['foreR', 'x', -0.5 - a * 0.6],
          ['chest', 'x', 0.25],
          ['spine', 'x', 0.15],
          ['armL', 'x', -0.6],
          ['foreL', 'x', -0.9],
          ['head', 'x', 0.3],
        ],
        k,
      );
      return;
    }
    case 'dig': {
      const a = (1 + Math.sin(t * 2.6)) / 2;
      pose(
        m,
        [
          ['spine', 'x', 0.15 + a * 0.3],
          ['chest', 'x', 0.1 + a * 0.2],
          ['armR', 'x', -0.5 - a * 0.5],
          ['armL', 'x', -0.9 - a * 0.4],
          ['foreR', 'x', -0.5],
          ['foreL', 'x', -0.4],
          ['armL', 'z', -0.3],
          ['head', 'x', 0.2],
        ],
        k,
      );
      return;
    }
    case 'fish': {
      // now and then a tug on the line
      const tug = clamp01(Math.sin(((t % 6) / 6) * TAU * 3) * 4 - 3) * (t % 18 < 6 ? 1 : 0);
      pose(m, FISH, k);
      pose(
        m,
        [
          ['armR', 'x', -1.2],
          ['armL', 'x', -1.3],
        ],
        k * tug,
      );
      return;
    }
    case 'wave':
      pose(
        m,
        [
          ['armR', 'z', -2.6],
          ['armR', 'x', -0.3],
          ['foreR', 'x', -0.4],
          ['foreR', 'z', 0.5 * Math.sin(t * 9)],
          ['head', 'x', -0.1],
        ],
        k,
      );
      return;
    case 'cheer': {
      // kids: both arms up and a hop
      const hop = Math.abs(Math.sin(t * 6));
      pose(
        m,
        [
          ['armR', 'z', -2.5],
          ['armL', 'z', 2.5],
          ['foreR', 'x', -0.3],
          ['foreL', 'x', -0.3],
        ],
        k,
      );
      m.b.hips.position.y += hop * 0.12 * k;
      return;
    }
  }
}

/**
 * Holds a Seidla, with a long pull every few seconds.
 * @param {!Object} m
 * @param {number} k
 * @param {number} t Seconds into the act.
 */
function sip(m, k, t) {
  const pull = clamp01(Math.sin(((t % 7) / 7) * TAU) * 3 - 2.2);
  pose(m, MUG, k);
  pose(
    m,
    [
      ['armR', 'x', -0.75],
      ['armR', 'z', 0.25],
      ['foreR', 'x', -2.4],
      ['head', 'x', -0.35],
    ],
    k * pull,
  );
}

/**
 * Turns bones towards a pose.
 * @param {!Object} m
 * @param {!Array<!Array>} list bone, axis, angle
 * @param {number} k 0 keeps the bones, 1 is the pose.
 */
function pose(m, list, k) {
  for (const [name, axis, v] of list) {
    const b = m.b[name];
    if (axis === 'py') {
      b.position.y += (b.userData.rest.y + v - b.position.y) * k;
    } else if (axis === 'pz') {
      b.position.z += (b.userData.rest.z + v - b.position.z) * k;
    } else {
      b.rotation[axis] += (v - b.rotation[axis]) * k;
    }
  }
}

/**
 * Swings through a blow: wind-up, hit, back to where the body was.
 * @param {!Object} m
 * @param {!Array<!Array<!Array>>} blow wind-up and hit poses
 * @param {number} t Seconds since the blow started.
 * @param {number} up Seconds of wind-up.
 * @param {number} down Seconds to hit.
 * @param {number} back Seconds to recover.
 */
function swing(m, blow, t, up, down, back) {
  if (t >= up + down + back) {
    return;
  }
  if (t < up) {
    pose(m, blow[0], ease(t / up));
    return;
  }
  if (t < up + down) {
    pose(m, blow[0], 1);
    pose(m, blow[1], ease((t - up) / down));
    return;
  }
  pose(m, blow[1], 1 - ease((t - up - down) / back));
}

/**
 * Time, gait and the slow things every model does.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 * @param {number} stride Metres per step cycle when walking.
 */
function tick(m, dt, speed, stride) {
  m.time += dt;
  m.hit += dt;
  const k = Math.min(1, dt * 8);
  m.move += (clamp01(speed / 1.4) - m.move) * k;
  m.run += (clamp01((speed - 2) / 4) - m.run) * Math.min(1, dt * 5);
  m.phase += ((dt * speed) / (stride * (1 + 0.7 * m.run))) * TAU;
  m.fall = m.fallen > m.fall ? Math.min(m.fallen, m.fall + dt * 2.2) : m.fallen;
  m.lookIn -= dt;
  if (m.lookIn <= 0) {
    m.lookTo = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.6;
    m.lookIn = 1.5 + Math.random() * 4;
  }
  m.look += (m.lookTo * (1 - m.move) - m.look) * Math.min(1, dt * 3);
  for (const b of m.mesh.skeleton.bones) {
    b.rotation.set(0, 0, 0);
    b.position.copy(b.userData.rest);
    b.scale.set(1, 1, 1);
  }
}

/**
 * Two legs: breathe and look around, walk, run with a bounce, swing the
 * axe, fall on the back.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateBiped(m, dt, speed) {
  const hero = m.kind === 'orc';
  // orcs and trolls stoop and hold their arms out
  const orc = m.kind !== 'human';
  tick(m, dt, speed, m.stride || (hero ? 1.5 : 1.2));
  const b = m.b;
  const mv = m.move;
  const rn = m.run * mv;
  const ph = m.phase;
  const breathe = Math.sin(m.time * 1.8);
  const still = 1 - mv;
  b.hips.position.y += Math.abs(Math.cos(ph)) * (0.025 + 0.1 * rn) * mv - 0.06 * rn - (orc ? 0.03 : 0);
  b.hips.rotation.y = -Math.sin(ph) * 0.12 * mv;
  b.spine.rotation.x = (orc ? 0.12 : 0.02) + mv * 0.05 + rn * 0.25;
  b.chest.rotation.x = -0.03 * breathe * still;
  b.chest.rotation.y = Math.sin(ph) * 0.18 * mv;
  b.chest.position.y += 0.008 * breathe * still;
  b.neck.rotation.x = -b.spine.rotation.x * 0.7;
  b.head.rotation.y = m.look;
  b.head.rotation.x = 0.04 * breathe * still - 0.1 * rn;
  for (const [sd, sg, off] of [
    ['L', 1, 0],
    ['R', -1, Math.PI],
  ]) {
    const p = ph + off;
    const thigh = -Math.sin(p) * (0.42 + 0.45 * m.run) * mv - 0.08;
    const shin = (Math.max(0, Math.cos(p)) * (0.5 + 1.0 * m.run) + 0.15 * m.run) * mv + 0.14;
    b['thigh' + sd].rotation.x = thigh;
    b['thigh' + sd].rotation.z = sg * (orc ? 0.06 : 0.02);
    b['shin' + sd].rotation.x = shin;
    b['foot' + sd].rotation.x = -(thigh + shin) * 0.7;
    const arm = Math.sin(p) * (0.35 + 0.5 * m.run) * mv;
    b['arm' + sd].rotation.x = arm + 0.02 * breathe * still;
    b['arm' + sd].rotation.z = sg * ((orc ? 0.1 : -0.12) + 0.03 * breathe * still + 0.15 * rn);
    b['fore' + sd].rotation.x = -(orc ? 0.3 : 0.15) - (0.25 + 0.9 * m.run) * mv - Math.max(0, -arm) * 0.6;
  }
  if (hero) {
    // the axe rests on the right shoulder
    b.armR.rotation.x = -0.4 + Math.sin(ph) * 0.1 * mv;
    b.armR.rotation.z = -0.15;
    b.foreR.rotation.x = -1.5 + 0.03 * breathe * still;
  }
  b.loinF.rotation.x = -mv * (0.1 + 0.35 * m.run) + Math.sin(ph * 2) * 0.08 * mv;
  b.loinB.rotation.x = mv * (0.15 + 0.45 * m.run) + Math.sin(ph * 2 + 1) * 0.08 * mv;
  if (hero) {
    swing(m, m.hitKind ? SWEEP : CHOP, m.hit, 0.2, 0.12, 0.45);
  } else {
    if (m.idle === 'hips' && !m.act) {
      // hands on the hips
      pose(
        m,
        [
          ['armL', 'z', 0.5],
          ['armR', 'z', -0.5],
          ['armL', 'x', 0.2],
          ['armR', 'x', 0.2],
          ['foreL', 'x', -0.25],
          ['foreR', 'x', -0.25],
          ['foreL', 'z', -1.9],
          ['foreR', 'z', 1.9],
        ],
        still,
      );
    }
    // now and then a villager talks with the hands
    m.gestureIn -= dt;
    if (m.gestureIn <= 0) {
      m.gestureIn = 5 + Math.random() * 8;
      if (still > 0.9 && m.hit > 2) {
        m.hit = 0;
      }
    }
    swing(m, GESTURE, m.hit, 0.35, 0.5, 0.7);
  }
  act(m, dt, still);
  for (const sd of ['L', 'R']) {
    b['shoulder' + sd].rotation.x = b['arm' + sd].rotation.x * 0.2;
    b['shoulder' + sd].rotation.z = b['arm' + sd].rotation.z * 0.3;
  }
  if (m.fall > 0) {
    const f = m.fall;
    const fe = f * f;
    b.root.rotation.x = -1.48 * fe;
    b.root.position.y = 0.34 * fe;
    pose(
      m,
      [
        ['thighL', 'x', -0.7],
        ['thighR', 'x', -0.3],
        ['shinL', 'x', 1.1],
        ['shinR', 'x', 0.5],
        ['armL', 'z', 1.2],
        ['armR', 'z', -1.0],
        ['armL', 'x', -0.4],
        ['armR', 'x', -0.2],
        ['foreL', 'x', -0.6],
        ['foreR', 'x', -0.3],
        ['head', 'y', 0.7],
        ['head', 'x', -0.2],
        ['spine', 'x', 0],
        ['chest', 'y', 0.1],
      ],
      ease(f),
    );
  }
}

// A boar drops its head, then tosses its tusks up while lunging; a wolf
// lunges with its jaws open and snaps them shut.
const GORE = [
  [
    ['neck', 'x', 0.5],
    ['head', 'x', 0.25],
    ['body', 'pz', -0.12],
    ['front', 'x', 0.12],
  ],
  [
    ['neck', 'x', -0.4],
    ['head', 'x', -0.45],
    ['body', 'pz', 0.3],
    ['front', 'x', -0.15],
    ['jaw', 'x', 0.2],
  ],
];
const BITE = [
  [
    ['neck', 'x', -0.15],
    ['body', 'pz', -0.15],
    ['front', 'x', -0.12],
    ['jaw', 'x', 0.7],
    ['back', 'x', 0.1],
  ],
  [
    ['neck', 'x', 0.15],
    ['head', 'x', 0.1],
    ['body', 'pz', 0.35],
    ['front', 'x', 0.08],
    ['jaw', 'x', 0],
  ],
];

/**
 * Four legs: graze and look around, trot, gallop, lunge, fall on the side.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateBeast(m, dt, speed) {
  tick(m, dt, speed, m.stride);
  const b = m.b;
  const mv = m.move;
  const rn = m.run * mv;
  const ph = m.phase;
  const still = 1 - mv;
  const breathe = Math.sin(m.time * 2.4);
  // a raccoon bites and carries its tail like a wolf
  const wolf = m.kind === 'wolf' || m.kind === 'raccoon';
  // graze (boar: root in the dirt) or sniff when not looking around
  const graze = m.lookTo === 0 && m.lookIn > 0.6 ? 1 : 0;
  m.graze += (graze * still - m.graze) * Math.min(1, dt * 2.5);
  b.body.position.y += Math.abs(Math.sin(ph)) * (0.025 + 0.07 * rn) * mv;
  b.body.rotation.x = Math.sin(ph) * 0.07 * rn;
  b.front.rotation.x = -Math.cos(ph) * 0.08 * rn;
  b.back.rotation.x = Math.cos(ph) * 0.1 * rn;
  b.front.position.y += 0.008 * breathe * still;
  b.body.rotation.z = Math.sin(ph) * 0.04 * mv * (1 - m.run);
  for (const [leg, trot, gallop] of [
    ['FL', 0, 0],
    ['FR', Math.PI, 0.7],
    ['BL', Math.PI, Math.PI],
    ['BR', 0, Math.PI + 0.7],
  ]) {
    const p = ph + trot * (1 - m.run) + gallop * m.run;
    const front = leg[0] === 'F';
    const a = -Math.sin(p) * (0.38 + 0.4 * m.run) * mv;
    const lift = Math.max(0, Math.cos(p)) * (0.6 + 0.7 * m.run) * mv;
    b['upper' + leg].rotation.x = a;
    b['lower' + leg].rotation.x = front ? lift : -lift * 0.8;
    b['foot' + leg].rotation.x = front ? -lift * 0.3 - a * 0.5 : lift * 0.6 - a * 0.5;
  }
  b.neck.rotation.x = m.graze * (wolf ? 0.45 : 0.55) - Math.cos(ph * 2) * 0.05 * mv - rn * (wolf ? 0.15 : 0);
  b.head.rotation.x = m.graze * (0.25 + Math.sin(m.time * (wolf ? 5 : 8)) * 0.1) + 0.02 * breathe * still;
  b.neck.rotation.y = m.look * 0.4;
  b.head.rotation.y = m.look * 0.5;
  b.jaw.rotation.x = wolf ? 0.05 + 0.15 * rn + m.graze * 0.1 : 0.03;
  b.tail.rotation.y = Math.sin(m.time * (wolf ? 2 : 5)) * 0.35 * still + Math.sin(ph) * 0.25 * mv;
  b.tail.rotation.x = wolf ? -0.35 * rn + 0.05 * breathe : -0.4 - 0.4 * mv;
  b.tail2.rotation.y = b.tail.rotation.y * 0.8;
  swing(m, wolf ? BITE : GORE, m.hit, 0.15, 0.12, 0.35);
  if (m.fall > 0) {
    const f = m.fall;
    const fe = f * f;
    b.root.rotation.z = (Math.PI / 2) * fe;
    b.root.position.y = m.halfWidth * fe;
    pose(
      m,
      [
        ['upperFL', 'x', -0.3],
        ['upperFR', 'x', -0.1],
        ['upperBL', 'x', 0.3],
        ['upperBR', 'x', 0.15],
        ['lowerFL', 'x', 0.2],
        ['lowerBL', 'x', -0.2],
        ['neck', 'x', 0.1],
        ['neck', 'y', 0],
        ['head', 'x', 0.2],
        ['jaw', 'x', wolf ? 0.4 : 0.15],
        ['tail', 'x', 0.3],
      ],
      ease(f),
    );
  }
}

// A maggot rears up, then slams its mouth down on its prey.
const CHOMP = [
  [
    ['front', 'x', -0.55],
    ['neck', 'x', -0.5],
    ['head', 'x', -0.3],
    ['body', 'pz', -0.1],
  ],
  [
    ['front', 'x', 0.1],
    ['neck', 'x', 0.25],
    ['head', 'x', 0.3],
    ['body', 'pz', 0.3],
  ],
];

/**
 * No legs: a maggot crawls by bunching up into a hump, back half first, and
 * stretching out again; its fat pulses when it lies still, it rears to bite
 * and rolls on its back, curled up, when dead.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateMaggot(m, dt, speed) {
  tick(m, dt, speed, m.stride);
  const b = m.b;
  const mv = m.move;
  const rear = (0.5 - 0.5 * Math.cos(m.phase)) * mv;
  const fore = (0.5 - 0.5 * Math.cos(m.phase - 1.2)) * mv;
  const breathe = Math.sin(m.time * 2.4) * 0.03 * (1 - mv);
  // the ends stay on the ground while the middle lifts
  b.body.position.y += (rear + fore) * 0.06;
  b.back.rotation.x = -rear * 0.3;
  b.tail.rotation.x = rear * 0.2;
  b.front.rotation.x = fore * 0.3;
  // the head is held off the ground, higher when it looks around
  b.neck.rotation.x = -0.2 - fore * 0.2 - Math.abs(m.look) * 0.25;
  b.neck.rotation.y = m.look * 0.4;
  b.head.rotation.y = m.look * 0.5;
  b.root.scale.set(1 + breathe, 1 + breathe + (rear + fore) * 0.03, 1 - (rear + fore) * 0.05);
  swing(m, CHOMP, m.hit, 0.15, 0.12, 0.35);
  if (m.fall > 0) {
    const turn = 2.9 * m.fall * m.fall;
    b.root.rotation.z = turn;
    b.root.position.y = m.halfWidth * (1 - Math.cos(turn));
    pose(
      m,
      [
        ['front', 'x', 0.5],
        ['neck', 'x', 0.5],
        ['neck', 'y', 0],
        ['head', 'x', 0.4],
        ['head', 'y', 0],
        ['back', 'x', -0.5],
        ['tail', 'x', -0.5],
      ],
      ease(m.fall),
    );
  }
}

/**
 * Hoppers (rabbits, frogs): sniff, sit up, hop.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateHop(m, dt, speed) {
  tick(m, dt, speed, m.stride);
  const b = m.b;
  const mv = m.move;
  const still = 1 - mv;
  const rabbit = m.kind === 'rabbit';
  m.graze += ((m.lookTo === 0 && m.lookIn > 0.6 ? 1 : 0) * still - m.graze) * Math.min(1, dt * 3);
  const air = Math.max(0, Math.sin(m.phase)) * mv;
  b.body.position.y += air * (rabbit ? 0.12 : 0.08) + (rabbit ? 0.03 * m.graze : 0);
  b.body.rotation.x = -Math.cos(m.phase) * 0.3 * mv - (rabbit ? 0.6 : 0) * m.graze;
  for (const sd of ['L', 'R']) {
    b['upperB' + sd].rotation.x = air * 0.9 + (rabbit ? 0.6 * m.graze : 0);
    b['lowerB' + sd].rotation.x = -air * 0.7;
    b['upperF' + sd].rotation.x = -air * 0.7 + (rabbit ? 0.7 * m.graze : 0);
  }
  b.head.rotation.x = rabbit ? Math.sin(m.time * 14) * 0.04 * still + 0.5 * m.graze : 0;
  b.head.rotation.y = m.look * 0.5;
  b.body.scale.y = rabbit ? 1 : 1 + Math.sin(m.time * 5) * 0.04 * still;
  if (m.fall > 0) {
    b.root.rotation.z = (Math.PI / 2) * m.fall * m.fall;
    b.root.position.y = m.halfWidth * m.fall;
  }
}

const FOLD_L = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)),
);
const FOLD_R = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)),
);

/**
 * A crow: hops and pecks on the ground, takes off when fast, flaps its
 * wings in the air.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateBird(m, dt, speed) {
  tick(m, dt, Math.min(speed, 1.5), m.stride);
  const b = m.b;
  m.air += ((speed > 2.5 ? 1 : 0) - m.air) * Math.min(1, dt * 1.5);
  const air = m.air;
  const ground = 1 - air;
  const mv = m.move * ground;
  m.graze += ((m.lookTo === 0 && m.lookIn > 0.6 ? 1 : 0) * (1 - m.move) * ground - m.graze) * Math.min(1, dt * 4);
  b.body.position.y += Math.max(0, Math.sin(m.phase)) * 0.05 * mv + air * (3 + Math.sin(m.time * 13) * 0.06);
  b.body.rotation.x = 0.15 * air + 0.2 * m.graze;
  b.neck.rotation.x = 0.6 * m.graze;
  b.head.rotation.x = m.graze * Math.max(0, Math.sin(m.time * 9)) * 0.6;
  b.head.rotation.y = m.look * 0.8 * ground;
  b.tail.rotation.x = -0.2 * ground + Math.sin(m.time * 3) * 0.05;
  const flap = Math.sin(m.time * 13);
  const tip = Math.sin(m.time * 13 - 0.8);
  for (const [sd, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    // folded wings lie along the sides, span back, leading edge up
    const w = b['wing' + sd];
    w.rotation.z = s * (0.15 + flap * 0.75);
    w.quaternion.slerp(s > 0 ? FOLD_L : FOLD_R, ground);
    w.position.x += s * 0.02 * ground;
    w.scale.setScalar(1 - 0.25 * ground);
    b['tip' + sd].rotation.z = s * tip * 0.45 * air;
    // the hand folds back over the arm, the same side up
    b['tip' + sd].rotation.y = s * 2.9 * ground;
    b['tip' + sd].rotation.x = Math.PI * ground;
    b['leg' + sd].rotation.x = 1.2 * air + Math.sin(m.phase + (s > 0 ? 0 : Math.PI)) * 0.3 * mv;
  }
  if (m.fall > 0) {
    b.root.rotation.z = (Math.PI / 2) * m.fall;
    b.root.position.y = 0.08 * m.fall - air * 3 * m.fall;
  }
}

/**
 * Moves a model for one frame: breathing and looking around when standing,
 * walking or running by speed, a blow after strike(), and a fall when dead.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed Metres per second.
 */
export function animate(m, dt, speed) {
  if (m.lazy) {
    // seen from afar: pose every few frames, catching up on the time missed
    m.owed = (m.owed || 0) + dt;
    if (++m.skipped < m.lazy) {
      return;
    }
    dt = m.owed;
    m.owed = 0;
    m.skipped = 0;
  }
  switch (m.kind) {
    case 'orc':
    case 'human':
    case 'peon':
    case 'grunt':
    case 'troll':
      animateBiped(m, dt, speed);
      return;
    case 'boar':
    case 'wolf':
    case 'deer':
    case 'sheep':
    case 'raccoon':
      animateBeast(m, dt, speed);
      return;
    case 'maggot':
      animateMaggot(m, dt, speed);
      return;
    case 'rabbit':
    case 'frog':
      animateHop(m, dt, speed);
      return;
    case 'crow':
    case 'hen':
      // a hen never goes fast enough to fly
      animateBird(m, dt, speed);
      return;
  }
}

// Beyond this many metres a model shows its cheap mesh and is posed less often.
export const FAR = 60;

/**
 * Picks a model's level of detail by its distance from the camera.
 * @param {!Object} m
 * @param {number} d metres
 */
export function lod(m, d) {
  const far = d > FAR;
  m.mesh.geometry = far ? m.far : m.near;
  if (m.held) {
    m.held.visible = !far;
  }
  // every 2nd frame from 60 m, every 4th from 120 m
  m.lazy = far ? (d > FAR * 2 ? 4 : 2) : 0;
}

/**
 * Starts a blow: an axe swing for the orc, a lunge for beasts, a gesture
 * for villagers.
 * @param {!Object} m
 */
export function strike(m) {
  m.hit = 0;
  m.hitKind = Math.random() < 0.35 ? 1 : 0;
}
