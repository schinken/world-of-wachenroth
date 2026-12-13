import * as THREE from 'three';
import {blob, bone, canvas, fill, finish, horn, kit, line, loft, rng, slab, strokes, texture} from '../actor-kit.js';
import {DETAIL, once, paintMat, rig} from './rig.js';
import {furTile, quadBones, quadLegs} from './quadrupeds.js';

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
