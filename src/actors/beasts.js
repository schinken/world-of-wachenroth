// Boars, wolves and maggots.
import * as THREE from 'three';
import {aim, blob, bone, canvas, edges, fill, finish, horn, kit, line, loft, mottle, rng, slab, strokes, texture} from '../actor-kit.js';
import {DETAIL, mix, once, paintMat, rig} from './rig.js';
import {furTile, quadBones, quadLegs} from './quadrupeds.js';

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
