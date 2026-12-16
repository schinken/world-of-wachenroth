import {beastStats, denLevels} from '../data/beasts.js';
import {distance, reach} from './combat.js';
import {walkTowards} from './movement.js';

const TAU = Math.PI * 2;
export const LEASH = 55;

// Sample the disk uniformly. A crowded den can fall back to a nearby free spot.
export function pickDenSpot(den, world, random = Math.random) {
  for (let i = 0; i < 50; i++) {
    const a = random() * TAU;
    const d = Math.sqrt(random()) * den.r;
    const x = den.x + Math.cos(a) * d;
    const y = den.y + Math.sin(a) * d;
    if (!world.blocked(x, y, 1)) {
      return [x, y];
    }
  }
  return world.freeSpot(den.x, den.y);
}

// Respawn in place so the scene, target and den keep the same reference.
export function spawnBeast(m, world, random = Math.random) {
  const [x, y] = pickDenSpot(m.den, world, random);
  const [low, high] = denLevels(m.den);
  const level = low + Math.floor(random() * (high - low + 1));
  const stats = beastStats(m.kind, level);
  Object.assign(m, {
    ...stats,
    level,
    hp: stats.maxHp,
    x,
    y,
    hx: x,
    hy: y,
    tx: x,
    ty: y,
    wait: random() * 4,
    state: 'idle',
    dead: false,
    deadFor: 0,
    loot: null,
    swing: 1,
    howl: undefined,
    frost: undefined,
    casting: 0,
  });
}

// The Graue Fürst's spells, shared with the server:
// every 12 s he stands and howls for 2.5 s, then hits everyone within 12 m
// for 1.8 times his hardest bite; every 8 s his frost bites one who stands
// 8 to 35 m off for his hardest bite. A group spreads out and runs in.
export const FURY = {howlEvery: 12, howlCast: 2.5, howlR: 12, howlHit: 1.8, frostEvery: 8, frostNear: 8, frostFar: 35};

// Called while fighting a living hero. Howling pauses other attacks and
// both cooldowns. Frost can land while the boss is still chasing.
export function advanceBoss(m, dt, d, events) {
  if (m.casting > 0) {
    m.casting -= dt;
    m.speed = 0;
    if (m.casting <= 0 && d <= FURY.howlR) {
      events.spellHit(m, Math.round(m.hit[1] * FURY.howlHit), 'heulen');
    }
    return true;
  }
  m.howl = (m.howl ?? FURY.howlEvery / 2) - dt;
  m.frost = (m.frost ?? FURY.frostEvery / 2) - dt;
  if (m.howl <= 0) {
    [m.howl, m.casting] = [FURY.howlEvery, FURY.howlCast];
    events.howl(m, FURY.howlCast);
    return true;
  }
  if (m.frost <= 0) {
    m.frost = FURY.frostEvery;
    if (d >= FURY.frostNear && d <= FURY.frostFar) {
      events.spellHit(m, m.hit[1], 'frost');
    }
  }
  return false;
}

// Offline only. Return the distance used for this tick so the renderer can
// reuse it. Quest beasts stay hidden until the player accepts their quest.
export function advanceBeast(m, player, dt, events, random = Math.random) {
  m.speed = 0;
  if (m.den.quest && !(m.den.quest in player.log.active)) {
    if (!m.asleep) {
      Object.assign(m, {asleep: true, dead: true, state: 'dead', deadFor: 99, loot: null});
      events.deselect(m);
    }
    return null;
  }
  if (m.asleep) {
    m.asleep = false;
    events.spawn(m);
  }
  const d = distance(m, player);
  if (m.dead) {
    m.deadFor += dt;
    if (m.deadFor > m.respawn) {
      events.deselect(m);
      events.spawn(m);
    }
  } else if (m.state === 'idle') {
    graze(m, dt, random);
    // Quest beasts attack even if the hero has outlevelled them.
    if (!player.dead && d < m.aggro && (player.level <= m.level + 4 || m.den.quest)) {
      m.state = 'fight';
      events.aggro(m);
    }
  } else if (m.state === 'fight') {
    fight(m, player, dt, d, events);
  } else if (m.state === 'home') {
    returnHome(m, dt);
  }
  return d;
}

function graze(m, dt, random) {
  m.wait -= dt;
  if (m.wait > 0) {
    return;
  }
  if (Math.hypot(m.tx - m.x, m.ty - m.y) < 0.5) {
    const angle = random() * TAU;
    m.tx = m.hx + Math.cos(angle) * random() * m.roam;
    m.ty = m.hy + Math.sin(angle) * random() * m.roam;
    m.wait = 2 + random() * 5;
  } else {
    walkTowards(m, m.tx, m.ty, 1.6, dt);
  }
}

function fight(m, player, dt, d, events) {
  player.calm = Math.min(player.calm, 0);
  if (player.dead || Math.hypot(m.x - m.hx, m.y - m.hy) > LEASH) {
    m.state = 'home';
    return;
  }
  if (m.boss && advanceBoss(m, dt, d, events)) {
    return;
  }
  if (d > reach(m) - 0.4) {
    walkTowards(m, player.x, player.y, m.run, dt);
    m.swing = Math.max(m.swing, 0.6);
    return;
  }
  m.face = Math.atan2(player.x - m.x, player.y - m.y);
  m.swing -= dt;
  if (m.swing <= 0) {
    m.swing = 2;
    events.bite(m);
  }
}

function returnHome(m, dt) {
  m.hp = m.maxHp;
  m.casting = 0;
  m.howl = m.frost = undefined;
  walkTowards(m, m.hx, m.hy, 11, dt);
  if (Math.hypot(m.x - m.hx, m.y - m.hy) < 1) {
    m.state = 'idle';
    m.tx = m.x;
    m.ty = m.y;
  }
}
