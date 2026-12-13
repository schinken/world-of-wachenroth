// Villager models and their clothing, faces and headwear.
import * as THREE from 'three';
import {blob, canvas, edges, fill, finish, horn, kit, line, loft, mottle, rivet, rng, roundShade, strokes, texture} from '../actor-kit.js';
import {DETAIL, bipedBones, mix, once, paintMat, rig, side} from './rig.js';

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
