import {ease, pose, swing, tick} from './poses.js';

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
export function animateBeast(m, dt, speed) {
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
export function animateMaggot(m, dt, speed) {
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
export function animateHop(m, dt, speed) {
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
