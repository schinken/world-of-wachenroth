import {beastStats, denLevels} from '../data/beasts.js';

const TAU = Math.PI * 2;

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
    ...stats, level, hp: stats.maxHp,
    x, y, hx: x, hy: y, tx: x, ty: y, wait: random() * 4,
    state: 'idle', dead: false, deadFor: 0, loot: null,
    swing: 1, howl: undefined, frost: undefined, casting: 0,
  });
}

// The Graue Fürst's spells (server/src/world.rs HOWL_* and FROST_* alike):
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
