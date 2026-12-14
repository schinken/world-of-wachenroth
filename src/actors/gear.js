import * as THREE from 'three';
import {ITEMS} from '../data/items.js';
import {aim, blob, canvas, fill, finish, horn, kit, line, loft, mottle, rng, slab, stitches, strokes, texture} from './actor-kit.js';
import {DETAIL, bipedBones, mix, paintMat, side} from './rig.js';
import {ORC, TORSO} from './orc-shape.js';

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
 * @param {!Array<string>} worn Item ids (data/items.js); unknown ones are skipped.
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
