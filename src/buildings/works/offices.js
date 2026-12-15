import {MAP} from '../../../map.js';
import {fileTrunk, groundAt, pip} from '../../world.js';
import {WHITE, drum, lin, quadT, rod} from '../house-mesh.js';
import {bar, block, cover, extent, flat, frame, gable, groundRange} from '../village-kit.js';
import {centre, edgeOf, face, facingEdge, groundOf, longestDir, outline, quadBox, signOn, wp} from './geometry.js';
import {FRONT_EAST, FRONT_WEST, HQ_MAIN, HQ_WING} from './layout.js';
import {BLUE, CONC, IRON} from './palette.js';

/**
 * Plaster walls round an outline in storeys, each bay a tile from pick().
 * @param {!Object} m
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {number} e Eaves.
 * @param {number} storey
 * @param {number} bayW
 * @param {function(!Object, number, number, number): string} pick Edge,
 *     bay, storey, bays.
 * @param {string} hex
 */
function storeys(m, q, base, e, storey, bayW, pick, hex) {
  const tint = lin(hex);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.4) {
      continue;
    }
    const nb = Math.max(1, Math.round(E.len / bayW));
    const ns = Math.max(1, Math.round((e - base) / storey));
    const sh = (e - base) / ns;
    for (let c = 0; c < nb; c++) {
      const s0 = (E.len * c) / nb;
      const s1 = (E.len * (c + 1)) / nb;
      // a plinth into the ground
      const g0 = groundOf(E, s0) - 0.4;
      const g1 = groundOf(E, s1) - 0.4;
      face(m, E, s0, s1, [g0, base, g1, base], 0, 'plinth', lin('#c8c4ba'), [
        0,
        1,
        Math.max(0, 1 - (base - g0) / 2.5),
        1,
        Math.max(0, 1 - (base - g1) / 2.5),
        1,
      ]);
      for (let k = 0; k < ns; k++) {
        const tile = pick(E, c, k, nb);
        const z0 = base + k * sh;
        face(m, E, s0, s1, [z0, z0 + sh, z0, z0 + sh], 0, tile, tile === 'entrance' ? WHITE : tint, [0, 1, 0, 1, 0, 1]);
      }
    }
  }
}

/**
 * A hip roof of tiles over a part of a building: eaves a little out, a
 * ridge cap, gutters.
 * @param {!Object} p
 * @param {!Array<!Array<number>>} q
 * @param {number} e
 * @param {number} rise
 * @param {string} hex
 * @param {function(): number} r
 * @return {!Object} The roof's eaves and ridge.
 */
function hipRoof(p, q, e, rise, hex, r) {
  const F = frame(...centre(q), longestDir(q));
  const ext = extent(F, q);
  const R = gable(p.main, F, ext, e, rise, 0.6, 'tiles', hex, r, {hip: true, cell: 3});
  gable(p.inner, F, ext, e, rise, 0.6, 'tiles', hex, r, {hip: true, cell: 12});
  rod(p.main, [R.R0[0], R.R0[1] + 0.05, R.R0[2]], [R.R1[0], R.R1[1] + 0.05, R.R1[2]], 0.3, 0.3, 4, 'tiles', lin(hex, 0.8), 1, Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    const a = R.E[i];
    const b = R.E[(i + 1) % 4];
    rod(p.detail, [a[0], a[1] - 0.08, a[2]], [b[0], b[1] - 0.08, b[2]], 0.18, 0.18, 6, 'iron', lin('#8a8e94'));
  }
  // the eaves' underside, so the roof has a thickness from below
  flat(p.main, q, e - 0.05, 'plaster', '#d8d4ca', r, 6, 0.6);
  return {F, ext, R};
}

/**
 * The head office: five storeys of ribbon windows in blue frames under a
 * hip roof of red tiles, the low wing at its corner with the door, the KR
 * high on the street front.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
export function headOffice(p, b, r, ctx) {
  const all = outline(b.p);
  const [, hi] = groundRange(all);
  const base = hi + 0.2;
  const main = outline(HQ_MAIN.flat());
  const wing = outline(HQ_WING.flat());
  const e = hi + 16;
  storeys(p.main, main, base, e, 3.1, 3, (E, c, k) => (k === 0 && E.len > 14 && c % 4 === 1 ? 'entrance' : 'hqBay'), '#f2ecdc');
  storeys(p.inner, main, base, e, 3.1, 6, () => 'hqBay', '#f2ecdc');
  hipRoof(p, main, e, 5.4, '#b0624a', r);
  const ew = hi + 8.8;
  storeys(p.main, wing, base, ew, 3.1, 3, (E, c, k) => (k === 0 && c === 1 && E.len > 6 ? 'entrance' : 'hqBay'), '#f2ecdc');
  hipRoof(p, wing, ew, 1.5, '#b0624a', r);
  // the KR towards the street, high on the front
  const E = facingEdge(main, [1660, 1110]);
  signOn(p.main, E, E.len / 2, e - 2.2, 4.4, 3.3, 'kr');
  const W = facingEdge(wing, [1590, 1120]);
  canopy(p, W, W.len / 2, base + 3, 3.4, 2.2);
  ctx.keepDoor([W.A[0] + (W.d[0] * W.len) / 2, W.A[1] + (W.d[1] * W.len) / 2], W.n);
  ctx.own(b, e + 5.4);
}

/**
 * A flat canopy over a door: a white slab on two thin posts.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s
 * @param {number} z
 * @param {number} w
 * @param {number} deep
 */
function canopy(p, E, s, z, w, deep) {
  const c = wp(E, s, deep / 2, z);
  quadBox(
    p.main,
    c,
    [(E.d[0] * w) / 2, 0, (E.d[1] * w) / 2],
    [0, 0.15, 0],
    [(E.n[0] * deep) / 2, 0, (E.n[1] * deep) / 2],
    'white',
    lin('#f4f4f0'),
    'white',
  );
  for (const k of [-1, 1]) {
    const f = wp(E, s + k * (w / 2 - 0.2), deep - 0.2, 0);
    bar(p.detail, [f[0], groundAt(f[0], f[2]), f[2]], [f[0], z, f[2]], 0.1, 'iron', lin('#c8ccd2'));
  }
}

/**
 * The "Kaspar Röckelein" house: white plaster under grey louvres and a hip
 * roof, a glass door up a flight of steps under a canopy, the name in blue
 * script above it, a low wing to the west; before it a paved square with
 * Röckelein's bell hanging in a steel triangle, behind a wall of blocks.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
export function frontHouse(p, b, r, ctx) {
  const all = outline(b.p);
  const [, hi] = groundRange(all);
  const base = hi + 0.6;
  const east = outline(FRONT_EAST.flat());
  const west = outline(FRONT_WEST.flat());
  const e = hi + 10.6;
  // the front looks onto the forecourt it shares with the head office
  const front = facingEdge(east, [1630, 1140]);
  storeys(
    p.main,
    east,
    base,
    e,
    3.3,
    2.8,
    (E, c, k, nb) => (E.A === front.A && k === 0 && c === Math.floor(nb / 2) ? 'entrance' : 'frontBay'),
    '#f6f4ee',
  );
  storeys(p.inner, all, base, e, 3.3, 6, () => 'frontBay', '#f6f4ee');
  hipRoof(p, east, e, 3.6, '#7a6a5e', r);
  const ew = hi + 10.2;
  storeys(p.main, west, base, ew, 3.3, 2.8, () => 'frontBay', '#f2f0ea');
  // a green roof on the wing, as the aerial photo shows
  flat(p.main, west, ew + 0.3, 'gravel', '#7a9a48', r, 4, 0.95);
  for (let i = 0; i < west.length; i++) {
    const E = edgeOf(west, i);
    face(p.main, E, 0, E.len + 0.3, [ew - 0.2, ew + 0.6, ew - 0.2, ew + 0.6], 0.3, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  // the door: steps up, the canopy, the name above
  const mid = front.len / 2;
  canopy(p, front, mid, base + 3.1, 5.2, 2.8);
  signOn(p.main, front, mid, base + 4.6, 8.6, 1.48, 'script');
  for (let k = 0; k < 4; k++) {
    const c = wp(front, mid, 0.6 + k * 0.35, 0);
    const g = groundAt(c[0], c[2]);
    block(
      p.main,
      c[0],
      c[2],
      g - 0.3,
      2.2,
      (base - g + 0.3 - k * 0.15) / 2,
      0.18 + (3 - k) * 0.18,
      Math.atan2(front.d[1], front.d[0]),
      'conc',
      lin('#c8c4bc'),
    );
  }
  ctx.keepDoor([front.A[0] + front.d[0] * mid, front.A[1] + front.d[1] * mid], front.n);
  // the square, the low wall of blocks and the bell
  const sq = wp(front, mid + 4.2, 4.4, 0);
  bell(p, sq[0], sq[2], Math.atan2(front.d[1], front.d[0]));
  const corners = [wp(front, -1, 0.5, 0), wp(front, front.len + 1, 0.5, 0), wp(front, front.len + 1, 7.6, 0), wp(front, -1, 7.6, 0)].map(
    c => [c[0], c[2]],
  );
  cover(p.ground, corners, 'paving', '#d8d4cc', r, 3, 0.05);
  // a low wall of blocks towards the road
  for (let k = 0; k < 3; k++) {
    const [x, , y] = wp(front, front.len + 0.8, 1.9 + k * 2.2, 0);
    block(p.main, x, y, groundAt(x, y) - 0.3, 1.1, 0.55, 0.22, Math.atan2(front.n[1], front.n[0]), 'stoneWall', lin('#c4c0b6'), 'conc');
  }
  // flags of the firm by the road
  for (const t of [0.5, 0.57, 0.64]) {
    const x = 1622 + 34 * t - 0.76 * 3.2;
    const y = 1113 + 40 * t + 0.65 * 3.2;
    if (!MAP.buildings.some(o => pip(x, y, o.p))) {
      flagpole(p, x, y, 0.86);
    }
  }
  ctx.own(b, e + 3.6);
}

/**
 * A white flagpole with a brass knob, the firm's banner hanging from its
 * crossbar, a little blown out.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a The way the banner faces, in radians.
 */
function flagpole(p, x, y, a) {
  const g = groundAt(x, y);
  const h = 9;
  rod(p.main, [x, g - 0.2, y], [x, g + h, y], 0.16, 0.1, 6, 'white', lin('#f0f0ee'));
  rod(p.main, [x, g + h, y], [x, g + h + 0.25, y], 0.24, 0.24, 6, 'brass');
  block(p.detail, x, y, g - 0.1, 0.3, 0.12, 0.3, a, 'conc', lin(CONC));
  const d = [Math.cos(a), Math.sin(a)];
  bar(
    p.detail,
    [x - d[0] * 0.05, g + h - 0.3, y - d[1] * 0.05],
    [x + d[0] * 1.3, g + h - 0.3, y + d[1] * 1.3],
    0.05,
    'white',
    lin('#e0e0e0'),
  );
  // three strips, each a little out of line: the cloth moves in the wind
  const n = [-d[1], d[0]];
  const waves = [0, 0.18, -0.08, 0.12];
  for (let k = 0; k < 3; k++) {
    const s0 = 0.1 + k * 0.4;
    const s1 = s0 + 0.4;
    const P = (s, z, wv) => [x + d[0] * s + n[0] * wv, g + h - 0.3 - z, y + d[1] * s + n[1] * wv];
    quadT(
      p.main,
      P(s0, 3.6, waves[k] * 1.4),
      P(s1, 3.6, waves[k + 1] * 1.4),
      P(s1, 0, waves[k + 1]),
      P(s0, 0, waves[k]),
      'flag',
      WHITE,
      1,
      [k / 3, 0, (k + 1) / 3, 1],
    );
  }
  fileTrunk(x, y, 0.3);
}

/**
 * Röckelein's bell: bronze, hanging in a tall triangle of grey steel on a
 * plinth in a bed of white gravel with clipped box balls.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a Along the triangle.
 */
function bell(p, x, y, a) {
  const g = groundAt(x, y);
  const d = [Math.cos(a), Math.sin(a)];
  const steel = lin('#8a9098');
  block(p.main, x, y, g - 0.2, 3.4, 0.25, 1.0, a, 'conc', lin('#d4d0c6'));
  const half = 2.8;
  const h = 5.4;
  const L = [x - d[0] * half, g + 0.3, y - d[1] * half];
  const R = [x + d[0] * half, g + 0.3, y + d[1] * half];
  const T = [x, g + 0.3 + h, y];
  for (const [u, v] of [
    [L, T],
    [R, T],
    [L, R],
  ]) {
    rod(p.main, u, v, 0.42, 0.42, 4, 'iron', steel, 1, Math.PI / 4);
  }
  // a small plate at the apex
  block(p.main, x, y, g + h + 0.4, 0.35, 0.22, 0.12, a, 'brass', WHITE, 'brass');
  // the bell: a lathe of bronze rings, the crown, the clapper
  const top = g + h - 0.35;
  const prof = [
    [0, 0.18],
    [0.12, 0.36],
    [0.35, 0.42],
    [0.7, 0.48],
    [1.0, 0.62],
    [1.18, 0.78],
    [1.25, 0.8],
  ];
  for (let k = 0; k + 1 < prof.length; k++) {
    rod(p.main, [x, top - prof[k][0], y], [x, top - prof[k + 1][0], y], prof[k][1] * 2, prof[k + 1][1] * 2, 12, 'bronze', WHITE);
  }
  rod(p.main, [x, top - 1.25, y], [x, top - 1.26, y], 1.6, 0.2, 12, 'dark');
  rod(p.main, [x, top, y], [x, top + 0.3, y], 0.18, 0.18, 6, 'iron', lin(IRON));
  rod(p.detail, [x, top - 0.9, y], [x, top - 1.45, y], 0.08, 0.2, 6, 'iron', lin(IRON));
  // the gravel bed and the box balls
  const n = [-d[1], d[0]];
  cover(
    p.ground,
    [
      [x - d[0] * 4 - n[0] * 1.8, y - d[1] * 4 - n[1] * 1.8],
      [x + d[0] * 4 - n[0] * 1.8, y + d[1] * 4 - n[1] * 1.8],
      [x + d[0] * 4 + n[0] * 1.8, y + d[1] * 4 + n[1] * 1.8],
      [x - d[0] * 4 + n[0] * 1.8, y - d[1] * 4 + n[1] * 1.8],
    ],
    'heap',
    '#f4f2ec',
    () => 0.5,
    2,
    0.07,
  );
  for (const [s, o] of [
    [-3.4, 1.1],
    [-1.6, -1.2],
    [1.2, 1.3],
    [3.3, -1],
    [0, 1.5],
    [-3.2, -1.1],
  ]) {
    const bx = x + d[0] * s + n[0] * o;
    const by = y + d[1] * s + n[1] * o;
    drum(p.main, [bx, groundAt(bx, by) - 0.05, by], 0.32, 0.42, 0.35, 7, 'white', lin('#3a6a2a'));
    drum(p.main, [bx, groundAt(bx, by) + 0.3, by], 0.42, 0.1, 0.32, 7, 'white', lin('#4a7a34'));
  }
  fileTrunk(x, y, 1.2);
  fileTrunk(x - d[0] * half, y - d[1] * half, 0.4);
  fileTrunk(x + d[0] * half, y + d[1] * half, 0.4);
}

/**
 * An office of the works: plaster in storeys with windows in blue frames,
 * a hip or gable roof of tiles, the sign, a door with a canopy.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} w
 * @param {function(): number} r
 * @param {!Object} ctx
 */
export function office(p, b, w, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const base = hi + 0.15;
  const rise = Math.min(4.5, Math.max(2.2, b.t || 3));
  const e = base + Math.max(3, (b.h || 6) - (b.r === 'p' ? 1.2 : 0));
  const E0 = facingEdge(q, w.front);
  const mid = E0.len / 2;
  storeys(
    p.main,
    q,
    base,
    e,
    3.1,
    2.8,
    (E, c, k, nb) => (E.A === E0.A && k === 0 && c === Math.floor(nb / 2) ? 'entrance' : k === 0 ? 'frontBay' : 'hqBay'),
    '#f2eee2',
  );
  storeys(p.inner, q, base, e, 3.1, 6, () => 'hqBay', '#f2eee2');
  hipRoof(p, q, e, rise, w.roof, r);
  const size = w.sign === 'signWorks' ? Math.min(9, E0.len - 2) : Math.min(7, E0.len - 2);
  signOn(p.main, E0, mid, e - 0.7, size, size / (w.sign === 'signWorks' ? 6.4 : 6), w.sign);
  canopy(p, E0, mid, base + 2.7, 2.6, 1.6);
  ctx.keepDoor([E0.A[0] + E0.d[0] * mid, E0.A[1] + E0.d[1] * mid], E0.n);
  ctx.own(b, e + rise);
}

/**
 * An open shelter: a roof of sheets on blue iron posts with knee braces.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
export function shelter(p, b, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + Math.max(3, b.h || 4);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const n = Math.max(1, Math.round(E.len / 6));
    for (let k = 0; k < n; k++) {
      const [x, , y] = wp(E, (E.len * k) / n, 0, 0);
      bar(p.main, [x, groundAt(x, y) - 0.2, y], [x, z, y], 0.35, 'iron', lin(BLUE));
      block(p.detail, x, y, groundAt(x, y) - 0.1, 0.35, 0.2, 0.35, 0, 'conc', lin(CONC));
      fileTrunk(x, y, 0.3);
      bar(p.detail, [x, z - 1.2, y], wp(E, (E.len * k) / n + 1.2, 0, z), 0.12, 'iron', lin(BLUE));
    }
    face(p.main, E, 0, E.len, [z - 0.5, z + 0.25, z - 0.5, z + 0.25], 0.05, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  flat(p.main, q, z + 0.2, 'roofFc', '#b0b2b0', r, 6, 0.95);
  flat(p.main, q, z + 0.15, 'iron', '#6a6c70', r, 6, 0.55);
  // open: the hero walks under it, so it is not filed as a house
  ctx.grow(
    ...q.reduce(
      (e, [x, y]) => [Math.min(e[0], x), Math.min(e[1], y), Math.max(e[2], x), Math.max(e[3], y)],
      [Infinity, Infinity, -Infinity, -Infinity],
    ),
  );
}
