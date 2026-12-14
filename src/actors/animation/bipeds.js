import {TAU, clamp01, ease, pose, swing, tick} from './poses.js';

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
 * Two legs: breathe and look around, walk, run with a bounce, swing the
 * axe, fall on the back.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 */
export function animateBiped(m, dt, speed) {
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
