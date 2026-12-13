// Procedural poses, movement and level of detail for all actor rigs.
import * as THREE from 'three';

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
