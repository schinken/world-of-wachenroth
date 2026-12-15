import {fileTrunk, groundAt} from '../../world.js';
import {WHITE, lin, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {bar, block, cover, frame, gable, heap, vary} from '../village-kit.js';
import {grow} from './site.js';

/**
 * The garden: a picket fence round it and a playground in the style of the
 * Horde, chunky logs and hides: a sandpit, a climbing tower with a slide,
 * swings, a seesaw and a play hut.
 * @param {!Object} s
 * @param {function(): number} r
 */
export function playground(s, r) {
  const m = s.detail;
  const garden = [
    [1411.5, 763],
    [1411.5, 789.5],
    [1445.5, 789.5],
    [1455.5, 772],
    [1456, 765],
  ];
  for (let i = 0; i + 1 < garden.length; i++) {
    // a gate in the south side, by the road: the way in to the maggots
    picketFence(s, garden[i], garden[i + 1], r, i === 1 ? 18 : -1);
  }
  // a sandpit framed with logs
  // north of the hedge that crosses the garden, clear of its trees
  const sp = [1432.5, 771];
  const pit = [
    [sp[0] - 3, sp[1] - 2.2],
    [sp[0] + 3, sp[1] - 2.2],
    [sp[0] + 3, sp[1] + 2.2],
    [sp[0] - 3, sp[1] + 2.2],
  ];
  cover(s.ground, pit, 'heap', '#e8d0a0', r, 2, 0.12);
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = pit[i];
    const [bx, by] = pit[(i + 1) % 4];
    rod(m, [ax, groundAt(ax, ay) + 0.12, ay], [bx, groundAt(bx, by) + 0.12, by], 0.3, 0.3, 6, 'woodLight');
  }
  heap(m, sp[0] + 1, sp[1] + 0.5, 1.2, 0.5, '#e8d0a0', r);
  bucket(m, sp[0] - 1.5, sp[1] - 0.8, '#e83a3a');
  bucket(m, sp[0] - 0.8, sp[1] + 1.2, '#3a8ae8');
  climbTower(s, 1421.5, 775.5);
  swings(s, 1450.5, 769);
  seesaw(m, 1441, 766.5);
  playHut(s, 1439, 787.5, r);
  grow(s, 1410, 762, 1457, 791);
}

/**
 * A picket fence of dark brown boards from a to b, low enough to jump.
 * @param {!Object} s
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {function(): number} r
 * @param {number=} gate Metres from a to the middle of a gate, or -1.
 */
function picketFence(s, a, b, r, gate = -1) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const open = t => gate >= 0 && Math.abs(t - gate) < 1.1;
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const P = (t, z) => {
    const x = a[0] + d[0] * t;
    const y = a[1] + d[1] * t;
    return [x, groundAt(x, y) + z, y];
  };
  for (const z of [0.35, 0.85]) {
    for (let t = 0; t < len; t += 0.5) {
      if (!open(t) && !open(t + 0.5)) {
        bar(s.detail, P(t, z), P(Math.min(len, t + 0.5), z), 0.06, 'woodDark');
      }
    }
  }
  if (gate >= 0) {
    // the gate posts
    for (const t of [gate - 1.15, gate + 1.15]) {
      rod(s.detail, P(t, -0.1), P(t, 1.3), 0.14, 0.14, 4, 'woodDark');
    }
  }
  for (let t = 0.1; t < len; t += 0.16) {
    if (open(t)) {
      continue;
    }
    const h = 1.05;
    quadT(
      s.detail,
      P(t, -0.1),
      P(t + 0.09, -0.1),
      P(t + 0.09, h - 0.06),
      P(t, h - 0.06),
      'woodDark',
      vary('#ffffff', r, 0.3),
      1,
      [0, 0, 0.3, 1],
    );
    poly(
      s.detail,
      [P(t, h - 0.06), P(t + 0.09, h - 0.06), P(t + 0.045, h + 0.04)],
      [uvIn('woodDark', 0, 0), uvIn('woodDark', 0.3, 0), uvIn('woodDark', 0.15, 0.3)],
      WHITE,
      1,
    );
  }
  // seen from afar: one strip
  for (let t = 0; t < len; t += 1) {
    const t1 = Math.min(len, t + 1);
    if (!open(t) && !open(t1)) {
      quadT(s.main, P(t, 0), P(t1, 0), P(t1, 0.9), P(t, 0.9), 'woodDark', lin('#a08070'), 0.8, [0, 0, 1, 0.6]);
    }
  }
  // posts close enough that nobody slips through, but low: a jump clears them
  for (let t = 0; t <= len; t += 0.6) {
    if (!open(t)) {
      fileTrunk(a[0] + d[0] * t, a[1] + d[1] * t, 0.25, true);
    }
  }
}

/**
 * A little bucket.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {string} hex
 */
function bucket(m, x, y, hex) {
  const g = groundAt(x, y) + 0.1;
  rod(m, [x, g, y], [x, g + 0.28, y], 0.24, 0.3, 6, 'white', lin(hex));
}

/**
 * A climbing tower on four logs: a platform, a pointed hide roof, a ladder
 * and a slide down to the sand.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 */
function climbTower(s, x, y) {
  const m = s.detail;
  const g = groundAt(x, y);
  const h = 1.6;
  const w = 1.1;
  const corners = [
    [-w, -w],
    [w, -w],
    [w, w],
    [-w, w],
  ];
  for (const [dx, dy] of corners) {
    rod(m, [x + dx, g - 0.3, y + dy], [x + dx, g + h + 1.9, y + dy], 0.26, 0.22, 6, 'woodLight');
    fileTrunk(x + dx, y + dy, 0.2);
  }
  block(m, x, y, g + h - 0.12, w + 0.1, 0.08, w + 0.1, 0, 'planks', lin('#c09870'));
  for (const [ax, ay, bx, by] of [
    [-w, -w, w, -w],
    [w, -w, w, w],
    [-w, w, -w, -w],
  ]) {
    rod(m, [x + ax, g + h + 0.75, y + ay], [x + bx, g + h + 0.75, y + by], 0.12, 0.12, 5, 'woodLight');
  }
  // a hide roof like a little tent, red and yellow
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = corners[k];
    const [bx, by] = corners[(k + 1) % 4];
    const z0 = g + h + 1.7;
    poly(
      s.main,
      [
        [x + ax * 1.25, z0, y + ay * 1.25],
        [x + bx * 1.25, z0, y + by * 1.25],
        [x, z0 + 1.3, y],
      ],
      [uvIn('hide', 0, 0), uvIn('hide', 1, 0), uvIn('hide', 0.5, 1)],
      lin(k % 2 ? '#d84a3a' : '#e8c040'),
      0.95,
    );
  }
  spike(m, [x, g + h + 2.95, y], [0, 1, 0], 0.6, 0.12);
  // the ladder on the west, the slide to the east
  for (const v of [-0.35, 0.35]) {
    rod(m, [x - w - 0.9, g - 0.1, y + v], [x - w, g + h, y + v], 0.08, 0.08, 4, 'wood');
  }
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    bar(m, [x - w - 0.9 + 0.9 * t, g + h * t, y - 0.35], [x - w - 0.9 + 0.9 * t, g + h * t, y + 0.35], 0.05, 'wood');
  }
  const s0 = [x + w, g + h, y];
  const s1 = [x + w + 2.8, groundAt(x + w + 2.8, y) + 0.25, y];
  quadT(
    m,
    [s0[0], s0[1], s0[2] + 0.38],
    [s1[0], s1[1], s1[2] + 0.38],
    [s1[0], s1[1], s1[2] - 0.38],
    [s0[0], s0[1], s0[2] - 0.38],
    'iron',
    lin('#e8b030'),
    1.05,
  );
  for (const v of [-0.4, 0.4]) {
    rod(m, [s0[0], s0[1] + 0.15, s0[2] + v], [s1[0], s1[1] + 0.15, s1[2] + v], 0.1, 0.1, 4, 'white', lin('#d84a3a'));
  }
}

/**
 * Swings: two A-frames of logs, a beam across and two seats on ropes.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 */
function swings(s, x, y) {
  const m = s.detail;
  const g = groundAt(x, y);
  const h = 2.5;
  for (const dx of [-1.8, 1.8]) {
    for (const dy of [-0.9, 0.9]) {
      rod(m, [x + dx, g - 0.2, y + dy], [x + dx, g + h, y], 0.2, 0.18, 6, 'woodLight');
      fileTrunk(x + dx, y + dy, 0.2);
    }
  }
  rod(m, [x - 2.1, g + h, y], [x + 2.1, g + h, y], 0.24, 0.24, 6, 'wood');
  for (const dx of [-0.8, 0.8]) {
    for (const dy of [-0.2, 0.2]) {
      rod(m, [x + dx, g + h, y + dy * 0.3], [x + dx, g + 0.55, y + dy], 0.03, 0.03, 3, 'dark');
    }
    block(m, x + dx, y, g + 0.5, 0.25, 0.04, 0.22, Math.PI / 2, 'planks', lin(dx < 0 ? '#d84a3a' : '#3a8ae8'));
  }
}

/**
 * A seesaw: a plank on a block, handles at both ends.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 */
function seesaw(m, x, y) {
  const g = groundAt(x, y);
  block(m, x, y, g - 0.1, 0.3, 0.3, 0.25, 0, 'woodDark');
  rod(m, [x - 1.9, g + 0.2, y], [x + 1.9, g + 0.7, y], 0.28, 0.28, 4, 'planks', lin('#e8c040'));
  for (const [dx, dz] of [
    [-1.5, 0.25],
    [1.5, 0.65],
  ]) {
    rod(m, [x + dx, g + dz, y], [x + dx, g + dz + 0.45, y], 0.06, 0.06, 4, 'dark');
  }
}

/**
 * A little play hut of planks with a shingled gable roof.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {function(): number} r
 */
function playHut(s, x, y, r) {
  const m = s.detail;
  const g = groundAt(x, y);
  block(m, x, y, g - 0.2, 1.1, 0.8, 0.9, 0, 'planks', lin('#c8a070'));
  gable(m, frame(x, y, 0), [-1.1, -0.9, 1.1, 0.9], g + 1.4, 0.9, 0.25, 'shingle', '#c05030', r, {cell: 1.2});
  block(m, x, y + 0.92, g, 0.3, 0.5, 0.03, 0, 'dark');
  fileTrunk(x, y, 1.2);
}
