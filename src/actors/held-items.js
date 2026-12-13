import * as THREE from 'three';
import {blob, bone, canvas, fill, finish, horn, kit, line, loft, mottle, rng, slab, strokes, texture} from '../actor-kit.js';
import {paintMat} from './rig.js';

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
