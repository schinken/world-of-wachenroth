/**
 * @fileoverview Everybody who moves: the orc you play, the villagers, boars
 * and wolves. Chunky, slightly lopsided blocks, animated by swinging limbs.
 * Every model faces +z.
 */

import * as THREE from 'three';
import {lumpy} from './mesh.js';
import {aim, blob, bone, canvas, edges, fill, finish, horn, kit, line, loft, mottle, rivet, rng, roundShade, skinned, slab, stitches, strokes, texture} from './actor-kit.js';

const mats = new Map();
const geos = new Map();

/**
 * A flat-shaded material, one per colour.
 * @param {string} color
 * @return {!THREE.Material}
 */
function mat(color) {
  if (!mats.has(color)) {
    mats.set(color, new THREE.MeshLambertMaterial({color, flatShading: true}));
  }
  return mats.get(color);
}

/**
 * Adds a lumpy block to a part of the body.
 * @param {!THREE.Object3D} parent
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @return {!THREE.Mesh}
 */
function block(parent, w, h, d, color, x, y, z) {
  const key = `b${w},${h},${d}`;
  if (!geos.has(key)) {
    geos.set(key, lumpy(new THREE.BoxGeometry(w, h, d), Math.min(w, h, d) * 0.12, geos.size));
  }
  const mesh = new THREE.Mesh(geos.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Adds a horn, tusk or spike: a cone pointing up.
 * @param {!THREE.Object3D} parent
 * @param {number} r
 * @param {number} h
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @return {!THREE.Mesh}
 */
function spike(parent, r, h, color, x, y, z) {
  const key = `c${r},${h}`;
  if (!geos.has(key)) {
    geos.set(key, new THREE.ConeGeometry(r, h, 5));
  }
  const mesh = new THREE.Mesh(geos.get(key), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * A joint that limbs hang from.
 * @param {!THREE.Object3D} parent
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} phase Where in the stride this limb is.
 * @param {number} swing How far it swings.
 * @return {!THREE.Group}
 */
function joint(parent, x, y, z, phase, swing) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData = {phase, swing};
  parent.add(g);
  return g;
}

/**
 * The parts every model has.
 * @param {number} height Where the name plate goes.
 * @return {!Object}
 */
function model(height) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  return {root, body, limbs: [], arm: null, height, step: 0, strike: 0, fallen: 0};
}

const SKIN = '#5f8f3a';
const LEATHER = '#5a3a22';
const IRON = '#4a4a52';
const BONE = '#e8dcc0';

// ------------------------------------------------------------ shared parts

const built = new Map();

/**
 * Builds a model's mesh once and keeps it for the next one of its kind.
 * @param {string} key
 * @param {function(): !Object} make Returns {geo, bones, material}.
 * @return {!Object}
 */
function once(key, make) {
  if (!built.has(key)) {
    built.set(key, make());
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
    kind, root, mesh, b: bones, height,
    fallen: 0, fall: 0,
    time: Math.random() * 10, phase: 0, move: 0, run: 0,
    hit: 9, hitKind: 0, look: 0, lookTo: 0, lookIn: 2,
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
  for (const [side, s] of [['L', 1], ['R', -1]]) {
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
};

/**
 * Paints the orc: green skin with painted muscles, leather, iron, bone.
 * @return {!THREE.Texture}
 */
function paintOrc() {
  const g = canvas(1024);
  const rand = rng(7);
  const skin = ['#9cb452', '#76923a', '#58742c', '#3e5420'];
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
    line(g, [[cx + s * 6, ty(1.56)], [cx + s * 50, ty(1.52)], [cx + s * 110, ty(1.6)], [cx + s * 128, ty(1.72)]], '#26400f', 9, 0.6);
    // ribs and flanks
    for (let i = 0; i < 3; i++) {
      line(g, [[cx + s * 118, ty(1.46 - i * 0.07)], [cx + s * 150, ty(1.42 - i * 0.07)]], '#2c4a12', 5, 0.35);
    }
    // shoulder blades and the big back
    blob(g, T[0] + (s > 0 ? T[2] - 60 : 60), ty(1.7), 60, 70, '#a8d060', 0.4);
    blob(g, T[0] + (s > 0 ? T[2] - 90 : 90), ty(1.45), 50, 60, '#2c4a12', 0.3);
  }
  line(g, [[cx, ty(1.92)], [cx, ty(1.56)]], '#2c4a12', 6, 0.4);
  // abs: three rows of two
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      blob(g, cx + s * 26, ty(1.44 - i * 0.12), 26, 22, '#a8d060', 0.5);
    }
    line(g, [[cx - 50, ty(1.38 - i * 0.12)], [cx + 50, ty(1.38 - i * 0.12)]], '#2c4a12', 5, 0.45);
  }
  line(g, [[cx, ty(1.52)], [cx, ty(1.1)]], '#2c4a12', 6, 0.5);
  blob(g, cx, ty(1.12), 9, 7, '#1a2a08', 0.8);
  // spine down the back
  line(g, [[T[0] + 2, ty(1.9)], [T[0] + 2, ty(1.1)]], '#203810', 10, 0.5);
  line(g, [[T[0] + T[2] - 2, ty(1.9)], [T[0] + T[2] - 2, ty(1.1)]], '#203810', 10, 0.5);
  // war paint: dark claw stripes over the left pec
  for (let i = 0; i < 3; i++) {
    line(g, [[cx + 40 + i * 18, ty(1.84)], [cx + 56 + i * 20, ty(1.62)], [cx + 54 + i * 22, ty(1.5)]], '#4a1410', 8, 0.75);
  }
  // a leather strap from the right shoulder over the chest
  const strap = [[cx - 150, ty(1.98)], [cx - 60, ty(1.7)], [cx + 70, ty(1.3)], [cx + 120, ty(1.0)]];
  line(g, strap, '#2a160a', 46);
  line(g, strap, '#6a4222', 36);
  line(g, strap.map(([x, y]) => [x - 3, y - 6]), '#8a5a30', 10, 0.7);
  for (let i = 0; i < 4; i++) {
    const t = 0.15 + i * 0.25;
    const a = strap[Math.floor(t * 3)];
    const b = strap[Math.floor(t * 3) + 1];
    const f = t * 3 - Math.floor(t * 3);
    rivet(g, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 7, '#b8b0a0');
  }
  const back = [[T[0] + T[2] - 40, ty(1.98)], [T[0] + T[2] - 100, ty(1.4)], [T[0] + T[2] - 140, ty(1.0)]];
  line(g, back, '#2a160a', 46);
  line(g, back, '#6a4222', 36);
  // leather below the belt
  fill(g, [T[0], ty(0.99), T[2], T[1] + T[3] - ty(0.99)], ['#5a3a20', '#3a2412']);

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
    line(g, [[hx + s * 6, hy(0.6)], [hx + s * 30, hy(0.64)], [hx + s * 50, hy(0.6)]], '#1a2a0a', 7, 0.9);
    // cheekbones
    blob(g, hx + s * 44, hy(0.42), 26, 16, '#a8d060', 0.5);
    // war paint under the eyes
    line(g, [[hx + s * 16, hy(0.47)], [hx + s * 40, hy(0.38)]], '#4a1410', 5, 0.7);
  }
  // nose and a wide snarl of a mouth
  blob(g, hx, hy(0.42), 18, 14, '#a8d060', 0.6);
  for (const s of [-1, 1]) {
    blob(g, hx + s * 8, hy(0.38), 5, 4, '#1a2a08', 0.9);
  }
  line(g, [[hx - 46, hy(0.3)], [hx - 20, hy(0.26)], [hx + 20, hy(0.26)], [hx + 46, hy(0.3)]], '#1a1006', 6, 0.9);
  for (let i = -2; i <= 2; i++) {
    blob(g, hx + i * 9, hy(0.255), 4, 3, '#e8dcb0', 0.9);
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
  line(g, [[ax - 40, A[1] + A[3] * 0.38], [ax + 40, A[1] + A[3] * 0.4]], '#26400f', 6, 0.4);
  for (let i = 0; i < 3; i++) {
    line(g, [[A[0] + 30 + i * 16, A[1] + A[3] * 0.08], [A[0] + 40 + i * 20, A[1] + A[3] * 0.3]], '#4a1410', 7, 0.6);
  }

  // hands, ears
  skinTile(OT.hand);
  for (let i = 0; i < 4; i++) {
    line(g, [[OT.hand[0] + 40 + i * 16, OT.hand[1] + 30], [OT.hand[0] + 40 + i * 16, OT.hand[1] + 90]], '#26400f', 4, 0.5);
  }
  skinTile(OT.ear);
  blob(g, OT.ear[0] + 64, OT.ear[1] + 64, 40, 30, '#2c4a12', 0.5);

  // leather legs with wraps
  const L = OT.leg;
  fill(g, L, ['#6a4826', '#4a3018', '#3a2412']);
  strokes(g, L, ['#7a5430', '#3a2410', '#5a3a1e'], 140, 30, 3, 0, 0.4, rand);
  roundShade(g, L, '#1a0e04', 0.5);
  for (let i = 0; i < 6; i++) {
    const y = L[1] + L[3] * (0.62 + i * 0.06);
    line(g, [[L[0], y + 6], [L[0] + L[2], y - 6]], '#c8b088', 9, 0.9);
    line(g, [[L[0], y + 10], [L[0] + L[2], y - 2]], '#6a5a40', 2, 0.8);
  }
  edges(g, L, 0.05, 0.05, 0.5);

  // boots
  const B = OT.boot;
  fill(g, B, ['#4a2e18', '#2a180a']);
  mottle(g, B, ['#6a4222', '#1a0e04'], 30, 30, 0.4, rand);
  stitches(g, B[0], B[1] + 70, B[0] + B[2], B[1] + 70, '#c8a878', 10);

  // fur
  const F = OT.fur;
  fill(g, F, ['#7a5a3a', '#4a3420']);
  strokes(g, F, ['#b8946a', '#2a1a0e', '#6a4a2e', '#9a7a52'], 400, 18, 3, 0, 0.8, rand);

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
    line(g, [[M[0] + rand() * M[2], M[1] + rand() * M[3] * 0.7], [M[0] + rand() * M[2], M[1] + rand() * M[3] * 0.7]], '#1a1c20', 2, 0.4);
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
  line(g, [[BU[0] + 40, BU[1] + 90], [BU[0] + 30, BU[1] + 64]], '#fff4d0', 7);
  line(g, [[BU[0] + 88, BU[1] + 90], [BU[0] + 98, BU[1] + 64]], '#fff4d0', 7);
  blob(g, BU[0] + 50, BU[1] + 36, 30, 14, '#ffffff', 0.5);

  // the war cloth: dark red, black hem, a painted sign
  const C = OT.cloth;
  fill(g, C, ['#a8241a', '#7a140e', '#4a0a06']);
  strokes(g, C, ['#c03024', '#5a0c08'], 120, 60, 3, 0, 0.15, rand);
  fill(g, [C[0], C[1] + C[3] - 34, C[2], 34], ['#1a1008', '#0a0604']);
  for (let i = 0; i < 9; i++) {
    blob(g, C[0] + 14 + i * 28, C[1] + C[3] - 40, 10, 6, '#e8c060', 0.7);
  }
  line(g, [[C[0] + 128, C[1] + 60], [C[0] + 128, C[1] + 170]], '#1a0a04', 14);
  line(g, [[C[0] + 92, C[1] + 80], [C[0] + 128, C[1] + 120], [C[0] + 164, C[1] + 80]], '#1a0a04', 14);
  line(g, [[C[0] + 100, C[1] + 150], [C[0] + 156, C[1] + 150]], '#1a0a04', 14);

  // the axe: dark wood, a bright edge
  const WD = OT.wood;
  fill(g, WD, ['#6a4a2a', '#4a3018']);
  strokes(g, WD, ['#2a1808', '#8a6a40'], 60, 50, 2, 0, 0.1, rand);
  for (let i = 0; i < 8; i++) {
    line(g, [[WD[0], WD[1] + 150 + i * 10], [WD[0] + WD[2], WD[1] + 156 + i * 10]], '#c8a878', 5, 0.9);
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
  return texture(g);
}

/**
 * Builds the orc's mesh.
 * @return {!Object}
 */
function buildOrc() {
  const k = kit(1024);
  const J = ORC;
  bipedBones(k, J);
  // torso: barrel chest, hunched back, thick neck
  const torso = [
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
  loft(
    k,
    torso.map(([y, z, rs, rf, rb, bone, to, w]) => ({at: [0, y, z], r: [rs, rf, rb], bone, to, w})),
    {seg: 16, tile: OT.torso, sq: 2.3, cap: [true, true]}
  );
  // head: jutting jaw, low brow
  const head = [
    [1.9, 0.42, 0.12, 0.08, 0.12],
    [1.95, 0.4, 0.19, 0.15, 0.15],
    [2.02, 0.37, 0.2, 0.15, 0.17],
    [2.08, 0.35, 0.18, 0.15, 0.18],
    [2.13, 0.34, 0.17, 0.17, 0.18],
    [2.19, 0.31, 0.15, 0.1, 0.16],
    [2.24, 0.28, 0.09, 0.05, 0.1],
  ];
  loft(
    k,
    head.map(([y, z, rs, rf, rb]) => ({at: [0, y, z], r: [rs, rf, rb]})),
    {seg: 14, tile: OT.head, bone: 'head', sq: 2.2, dome: 0.6}
  );
  // broad flat nose
  loft(k, [{at: [0, 2.1, 0.48], r: [0.045, 0.02]}, {at: [0, 2.05, 0.53], r: [0.06, 0.03]}], {
    seg: 8,
    tile: OT.ear,
    bone: 'head',
    front: [0, 1, 0],
  });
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
    {seg: 8, tile: OT.hair, bone: 'head'}
  );
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 'L' : 'R';
    // pointed ears, swept back
    loft(
      k,
      [
        {at: [s * 0.15, 2.1, 0.3], r: [0.02, 0.05]},
        {at: [s * 0.25, 2.13, 0.24], r: [0.015, 0.035]},
        {at: [s * 0.33, 2.17, 0.17], r: [0.005, 0.008]},
      ],
      {seg: 6, tile: OT.ear, bone: 'head', front: [0, 1, 0], flip: s < 0}
    );
    // tusks out of the underbite
    horn(k, [s * 0.1, 1.98, 0.5], [s * 0.25, 1, 0.15], 0.13, 0.028, {tile: OT.bone, bone: 'head', bend: [s * 0.3, -0.2]});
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
      {seg: 12, tile: OT.arm, flip: s < 0}
    );
    // leather bracer
    loft(
      k,
      [
        {at: mix(wr, el, 0.02), r: 0.15},
        {at: mix(wr, el, 0.2), r: 0.18},
        {at: mix(wr, el, 0.5), r: 0.22},
      ],
      {seg: 12, tile: OT.bracer, bone: 'fore' + sd, cap: [false, false], flip: s < 0}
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
      {seg: 10, tile: OT.hand, bone: 'hand' + sd, sq: 3, dome: 0.5, flip: s < 0}
    );
    horn(k, [fist[0] - s * 0.06, fist[1] - 0.04, fist[2] + 0.1], [-s * 0.3, -0.6, 1], 0.12, 0.045, {tile: OT.hand, bone: 'hand' + sd});
    // giant pauldron with spikes
    const pc = side([0.64, 1.86, -0.02], s);
    const pd = [s * 0.6, 1, 0];
    const pr = 0.36;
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
      {seg: 14, tile: OT.metal, bone: 'shoulder' + sd, dome: 0.3, matrix: aim(pc, pd, 0), flip: s < 0}
    );
    for (const [a, h, l] of [
      [0, 0.24, 0.42],
      [0.9, 0.16, 0.3],
      [-0.9, 0.16, 0.3],
    ]) {
      const base = new THREE.Vector3(Math.sin(a) * 0.18, h, Math.cos(a) * 0.18)
        .applyMatrix4(aim(pc, pd, 0));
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
      {seg: 12, tile: OT.leg, flip: s < 0, cap: [false, false]}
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
      {seg: 10, tile: OT.boot, bone: 'foot' + sd, front: [0, 1, 0], sq: 2.6, dome: 0.6}
    );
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
      }
    );
  }
  // belt and buckle
  loft(
    k,
    [
      {at: [0, 0.92, 0.01], r: [0.37, 0.29, 0.28]},
      {at: [0, 1.08, 0.02], r: [0.38, 0.3, 0.29]},
    ],
    {seg: 16, tile: OT.belt, bone: 'hips', cap: [false, false], sq: 2.3}
  );
  slab(
    k,
    [[-0.11, -0.09], [0.11, -0.09], [0.13, 0.09], [-0.13, 0.09]],
    0.05,
    {tile: OT.buckle, bone: 'hips', matrix: aim([0, 1.0, 0.31], [0, 1, 0]), bulge: 0.015}
  );
  // war cloth front and back
  const cloth = [[-0.2, 0], [0.2, 0], [0.17, -0.42], [0.2, -0.56], [0.06, -0.5], [0, -0.58], [-0.06, -0.5], [-0.2, -0.56], [-0.17, -0.42]];
  slab(k, cloth, 0.025, {tile: OT.cloth, bone: 'loinF', matrix: aim([0, 0.97, 0.31], [0, 1, 0.12])});
  slab(k, cloth, 0.025, {tile: OT.cloth, bone: 'loinB', matrix: aim([0, 0.97, -0.3], [0, 1, -0.12])});
  // the two-handed axe in the right hand
  const grip = [-J.wrist[0] - 0.01, J.wrist[1] - 0.1, J.wrist[2] + 0.04];
  const dir = [0, 0.35, 1];
  const haft = aim(grip, dir, 0);
  loft(
    k,
    [
      {at: [0, -0.4, 0], r: 0.04},
      {at: [0, -0.3, 0], r: 0.032},
      {at: [0, 1.0, 0], r: 0.03},
      {at: [0, 1.25, 0], r: 0.036},
    ],
    {seg: 7, tile: OT.wood, bone: 'handR', matrix: haft}
  );
  horn(k, new THREE.Vector3(0, 1.25, 0).applyMatrix4(haft).toArray(), dir, 0.22, 0.04, {tile: OT.metal, bone: 'handR'});
  horn(k, new THREE.Vector3(0, -0.4, 0).applyMatrix4(haft).toArray(), [0, -0.35, -1], 0.1, 0.045, {tile: OT.metal, bone: 'handR'});
  const head0 = new THREE.Vector3(0, 1.06, 0).applyMatrix4(haft).toArray();
  const blade = [[0.03, 0.13], [0.16, 0.18], [0.34, 0.36], [0.42, 0.24], [0.47, 0.08], [0.48, -0.06], [0.44, -0.24], [0.36, -0.4], [0.16, -0.2], [0.03, -0.12]];
  for (const s of [-1, 1]) {
    const pts = blade.map(([x, y]) => [x * s, y]);
    slab(k, pts, 0.035, {tile: OT.blade, bone: 'handR', bulge: 0.02, matrix: aim(head0, dir, Math.PI / 2)});
  }
  const made = finish(k);
  made.material = paintMat(paintOrc());
  return made;
}

/**
 * The hero: a hulking, green, tusked brute with spiked pauldrons and a
 * two-handed axe.
 * @return {!Object}
 */
export function makeOrc() {
  return rig('orc', once('orc', buildOrc), 2.6, 2.4);
}

/**
 * A villager in Franconian dress.
 * @param {!Object} look shirt, vest, pants, hat ('toque' for a baker), dress,
 *     apron, beard, hair, fat
 * @return {!Object}
 */
export function makeVillager(look) {
  const m = model(2.2);
  const b = m.body;
  const skin = look.skin || '#e8b896';
  const wide = look.fat ? 0.2 : 0;
  for (const s of [-1, 1]) {
    const leg = joint(b, s * 0.13, 0.9, 0, s > 0 ? 0 : Math.PI, 0.6);
    if (!look.dress) {
      block(leg, 0.2, 0.42, 0.22, look.pants || '#4a3322', 0, -0.2, 0);
    }
    block(leg, 0.17, 0.36, 0.19, '#eeeae0', 0, -0.58, 0);
    block(leg, 0.2, 0.12, 0.3, '#2a1f18', 0, -0.84, 0.04);
    m.limbs.push(leg);
  }
  if (look.dress) {
    block(b, 0.62, 0.62, 0.5, look.dress, 0, 0.72, 0);
  }
  block(b, 0.56 + wide, 0.62, 0.34 + wide, look.shirt || '#f0ece0', 0, 1.22, 0);
  if (look.vest) {
    block(b, 0.6 + wide, 0.42, 0.38 + wide, look.vest, 0, 1.28, 0);
  }
  if (look.apron) {
    block(b, 0.5 + wide, 0.84, 0.04, '#f4f2ea', 0, 0.98, 0.2 + wide / 2);
  }
  const head = joint(b, 0, 1.68, 0.02, 0, 0);
  block(head, 0.34, 0.36, 0.34, skin, 0, 0, 0);
  block(head, 0.07, 0.1, 0.06, skin, 0, -0.02, 0.19);
  for (const s of [-1, 1]) {
    block(head, 0.05, 0.05, 0.02, '#2a2018', s * 0.08, 0.05, 0.17);
  }
  block(head, 0.36, 0.1, 0.36, look.hair || '#5a3a20', 0, 0.18, -0.02);
  if (look.beard) {
    block(head, 0.3, 0.16, 0.1, look.beard, 0, -0.14, 0.16);
  }
  if (look.hat === 'toque') {
    block(head, 0.3, 0.34, 0.3, '#ffffff', 0, 0.36, 0);
  } else if (look.hat) {
    block(head, 0.5, 0.05, 0.5, look.hat, 0, 0.2, 0);
    block(head, 0.3, 0.2, 0.3, look.hat, 0, 0.32, 0);
    block(head, 0.03, 0.28, 0.03, '#f0e6c8', 0.12, 0.42, -0.1).rotation.z = -0.4;
  }
  for (const s of [-1, 1]) {
    const arm = joint(b, s * (0.34 + wide / 2), 1.48, 0, s > 0 ? Math.PI : 0, 0.4);
    block(arm, 0.16, 0.5, 0.18, look.shirt || '#f0ece0', 0, -0.25, 0);
    block(arm, 0.14, 0.14, 0.14, skin, 0, -0.56, 0);
    m.limbs.push(arm);
  }
  return m;
}

/**
 * A wild boar; the old tusker is bigger, darker and has red eyes.
 * @param {boolean} old
 * @return {!Object}
 */
export function makeBoar(old) {
  const m = model(old ? 2.4 : 1.5);
  const b = m.body;
  const fur = old ? '#2b1e17' : '#4a3426';
  block(b, 0.72, 0.62, 1.15, fur, 0, 0.66, 0);
  block(b, 0.6, 0.2, 0.9, old ? '#1a120c' : '#33241a', 0, 1.0, -0.05);
  for (let k = 0; k < 5; k++) {
    spike(b, 0.06, 0.24, '#20160f', 0, 1.15, 0.42 - k * 0.2);
  }
  const head = joint(b, 0, 0.64, 0.62, 0, 0);
  block(head, 0.5, 0.46, 0.5, fur, 0, 0, 0.12);
  block(head, 0.26, 0.22, 0.26, '#8a6a5a', 0, -0.08, 0.44);
  for (const s of [-1, 1]) {
    spike(head, old ? 0.05 : 0.035, old ? 0.28 : 0.18, BONE, s * 0.13, 0.02, 0.44).rotation.x = -0.4;
    spike(head, 0.07, 0.18, fur, s * 0.17, 0.27, 0.02);
    block(head, 0.05, 0.05, 0.03, old ? '#ff3a10' : '#120c08', s * 0.15, 0.09, 0.37);
  }
  for (const [x, z, phase] of [
    [-0.22, 0.38, 0],
    [0.22, 0.38, Math.PI],
    [-0.22, -0.38, Math.PI],
    [0.22, -0.38, 0],
  ]) {
    const leg = joint(b, x, 0.38, z, phase, 0.6);
    block(leg, 0.16, 0.36, 0.17, '#3a2a1e', 0, -0.17, 0);
    block(leg, 0.17, 0.08, 0.19, '#1a120c', 0, -0.36, 0.01);
    m.limbs.push(leg);
  }
  block(b, 0.06, 0.24, 0.06, fur, 0, 0.82, -0.6).rotation.x = 0.5;
  if (old) {
    m.root.scale.setScalar(1.8);
  }
  return m;
}

/**
 * A grey wolf of the Steigerwald.
 * @return {!Object}
 */
export function makeWolf() {
  const m = model(1.8);
  const b = m.body;
  const fur = '#7d7a74';
  block(b, 0.46, 0.46, 1.15, fur, 0, 0.82, 0);
  block(b, 0.56, 0.56, 0.42, '#6a665f', 0, 0.88, 0.34);
  const head = joint(b, 0, 1.02, 0.7, 0, 0);
  block(head, 0.36, 0.34, 0.38, fur, 0, 0, 0.05);
  block(head, 0.2, 0.16, 0.3, '#8e8a84', 0, -0.06, 0.32);
  block(head, 0.08, 0.06, 0.04, '#1a1a1a', 0, -0.02, 0.48);
  for (const s of [-1, 1]) {
    spike(head, 0.07, 0.2, fur, s * 0.12, 0.25, -0.02);
    block(head, 0.05, 0.04, 0.03, '#e8c040', s * 0.1, 0.07, 0.24);
  }
  for (const [x, z, phase] of [
    [-0.16, 0.38, 0],
    [0.16, 0.38, Math.PI],
    [-0.16, -0.4, Math.PI],
    [0.16, -0.4, 0],
  ]) {
    const leg = joint(b, x, 0.62, z, phase, 0.7);
    block(leg, 0.13, 0.62, 0.14, '#6a665f', 0, -0.31, 0);
    m.limbs.push(leg);
  }
  block(b, 0.12, 0.12, 0.6, fur, 0, 0.9, -0.78).rotation.x = -0.6;
  return m;
}

/**
 * Moves the limbs for one frame: a stride when walking, a breath when
 * standing, an axe blow when striking, and a fall when dead.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed Metres per second.
 */
function animateOld(m, dt, speed) {
  m.step += dt * (2 + speed * 1.5);
  const amount = Math.min(1, speed / 4);
  for (const limb of m.limbs) {
    limb.rotation.x = Math.sin(m.step + limb.userData.phase) * limb.userData.swing * amount;
  }
  m.body.position.y = Math.abs(Math.sin(m.step)) * 0.06 * amount + Math.sin(m.step * 0.3) * 0.01;
  if (m.strike > 0) {
    m.strike = Math.max(0, m.strike - dt);
    const t = 1 - m.strike / 0.45;
    if (m.arm) {
      // up and back, then down hard
      m.arm.rotation.x = t < 0.4 ? (-t / 0.4) * 2.6 : -2.6 + ((t - 0.4) / 0.6) * 3.4;
    } else {
      m.body.rotation.x = Math.sin(t * Math.PI) * 0.35;
    }
  }
  m.root.rotation.z = m.fallen * (Math.PI / 2);
}

// -------------------------------------------------------------- animation

const TAU = Math.PI * 2;
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = t => t * t * (3 - 2 * t);

// Blows, as poses to swing through: bone, axis (x, y, z, or py for a
// lift), angle. First the wind-up, then the hit.
const CHOP = [
  [
    ['armR', 'x', -2.8], ['armL', 'x', -2.6], ['foreR', 'x', -0.8], ['foreL', 'x', -0.9],
    ['armL', 'z', -0.45], ['armR', 'z', 0.15], ['chest', 'x', -0.3], ['spine', 'x', -0.1],
    ['chest', 'y', 0.25], ['head', 'x', 0.1], ['handR', 'x', -0.4],
  ],
  [
    ['armR', 'x', -0.7], ['armL', 'x', -0.6], ['foreR', 'x', -0.3], ['foreL', 'x', -0.4],
    ['armL', 'z', -0.55], ['armR', 'z', 0.25], ['chest', 'x', 0.4], ['spine', 'x', 0.3],
    ['chest', 'y', -0.15], ['hips', 'py', -0.14], ['thighL', 'x', -0.6], ['thighR', 'x', -0.3],
    ['shinL', 'x', 0.7], ['shinR', 'x', 0.6], ['head', 'x', -0.3], ['handR', 'x', 0.8],
  ],
];
const SWEEP = [
  [
    ['armR', 'x', -1.3], ['armL', 'x', -1.2], ['armR', 'z', -0.5], ['armL', 'z', -0.7],
    ['foreR', 'x', -0.5], ['foreL', 'x', -0.6], ['chest', 'y', -0.9], ['spine', 'y', -0.3],
    ['chest', 'x', -0.1], ['head', 'y', 0.6],
  ],
  [
    ['armR', 'x', -1.4], ['armL', 'x', -1.2], ['armR', 'z', 0.4], ['armL', 'z', -0.2],
    ['foreR', 'x', -0.2], ['foreL', 'x', -0.5], ['chest', 'y', 0.9], ['spine', 'y', 0.3],
    ['chest', 'x', 0.2], ['hips', 'py', -0.1], ['thighL', 'x', -0.4], ['shinL', 'x', 0.5],
    ['head', 'y', -0.5],
  ],
];
// A villager points or waves while talking.
const GESTURE = [
  [['armR', 'x', -1.1], ['armR', 'z', 0.2], ['foreR', 'x', -0.9], ['head', 'x', 0.1]],
  [['armR', 'x', -1.4], ['armR', 'z', 0.35], ['foreR', 'x', -0.5], ['head', 'x', -0.1]],
];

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
  const orc = m.kind === 'orc';
  tick(m, dt, speed, orc ? 1.5 : 1.2);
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
  for (const [sd, sg, off] of [['L', 1, 0], ['R', -1, Math.PI]]) {
    const p = ph + off;
    const thigh = -Math.sin(p) * (0.42 + 0.45 * m.run) * mv - 0.08;
    const shin = (Math.max(0, Math.cos(p)) * (0.5 + 1.0 * m.run) + 0.15 * m.run) * mv + 0.14;
    b['thigh' + sd].rotation.x = thigh;
    b['thigh' + sd].rotation.z = sg * (orc ? 0.06 : 0.02);
    b['shin' + sd].rotation.x = shin;
    b['foot' + sd].rotation.x = -(thigh + shin) * 0.7;
    const arm = Math.sin(p) * (0.35 + 0.5 * m.run) * mv;
    b['arm' + sd].rotation.x = arm + 0.02 * breathe * still;
    b['arm' + sd].rotation.z = sg * ((orc ? 0.1 : 0.06) + 0.03 * breathe * still + 0.15 * rn);
    b['fore' + sd].rotation.x = -(orc ? 0.3 : 0.15) - (0.25 + 0.9 * m.run) * mv - Math.max(0, -arm) * 0.6;
  }
  if (orc) {
    // the axe hand stays up and ready
    b.armR.rotation.x -= 0.2;
    b.foreR.rotation.x -= 0.25;
  }
  b.loinF.rotation.x = -mv * (0.1 + 0.35 * m.run) + Math.sin(ph * 2) * 0.08 * mv;
  b.loinB.rotation.x = mv * (0.15 + 0.45 * m.run) + Math.sin(ph * 2 + 1) * 0.08 * mv;
  if (orc) {
    swing(m, m.hitKind ? SWEEP : CHOP, m.hit, 0.2, 0.12, 0.45);
  } else {
    swing(m, GESTURE, m.hit, 0.3, 0.4, 0.6);
  }
  for (const sd of ['L', 'R']) {
    b['shoulder' + sd].rotation.x = b['arm' + sd].rotation.x * 0.2;
    b['shoulder' + sd].rotation.z = b['arm' + sd].rotation.z * 0.3;
  }
  if (m.fall > 0) {
    const f = m.fall;
    const fe = f * f;
    b.root.rotation.x = -1.48 * fe;
    b.root.position.y = 0.34 * fe;
    pose(m, [
      ['thighL', 'x', -0.7], ['thighR', 'x', -0.3], ['shinL', 'x', 1.1], ['shinR', 'x', 0.5],
      ['armL', 'z', 1.2], ['armR', 'z', -1.0], ['armL', 'x', -0.4], ['armR', 'x', -0.2],
      ['foreL', 'x', -0.6], ['foreR', 'x', -0.3], ['head', 'y', 0.7], ['head', 'x', -0.2],
      ['spine', 'x', 0], ['chest', 'y', 0.1],
    ], ease(f));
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
  switch (m.kind) {
    case 'orc':
    case 'human':
      animateBiped(m, dt, speed);
      return;
    case 'boar':
    case 'wolf':
      animateBeast(m, dt, speed);
      return;
  }
  animateOld(m, dt, speed);
}

/**
 * Starts a blow: an axe swing for the orc, a lunge for beasts, a gesture
 * for villagers.
 * @param {!Object} m
 */
export function strike(m) {
  m.hit = 0;
  m.hitKind = Math.random() < 0.35 ? 1 : 0;
  m.strike = 0.45;
}

/**
 * Placeholder until the beasts are rebuilt.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
function animateBeast(m, dt, speed) {
  animateOld(m, dt, speed);
}
