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
