import {weaponDamage} from './player.js';

export const GLOBAL_COOLDOWN = 1.5;
export const HEAVY = {rage: 20, cooldown: 4};

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const reach = beast => 3.6 + beast.size;
export const isEnemy = target => !!target && !target.poi && !target.dead;
export const roll = ([low, high], random = Math.random) => Math.round(low + random() * (high - low));

// Tab favours beasts in front of the camera and skips the current target.
export function nearestTarget(player, mobs, yaw) {
  let best = null;
  let score = Infinity;
  for (const m of mobs) {
    const d = distance(player, m);
    if (m.dead || m.out || d > 40 || m === player.target) {
      continue;
    }
    const ahead = Math.cos(Math.atan2(m.x - player.x, m.y - player.y) - yaw);
    const candidate = d * (2 - ahead);
    if (candidate < score) {
      score = candidate;
      best = m;
    }
  }
  return best;
}

export function startHeavyBlow(player) {
  const target = player.target;
  if (player.dead || !isEnemy(target)) {
    return 'target';
  }
  if (player.gcd > 0 || player.strikeCd > 0) {
    return 'cooldown';
  }
  if (player.rage < HEAVY.rage) {
    return 'rage';
  }
  if (distance(player, target) > reach(target)) {
    return 'range';
  }
  player.rage -= HEAVY.rage;
  player.gcd = GLOBAL_COOLDOWN;
  player.strikeCd = HEAVY.cooldown;
  player.auto = true;
  return null;
}

export function startAutoSwing(player) {
  const target = player.target;
  if (!player.auto || player.dead || !isEnemy(target) || player.swing > 0 || distance(player, target) > reach(target)) {
    return false;
  }
  player.swing = 2.2;
  player.rage = Math.min(100, player.rage + 9);
  return true;
}

export function meleeDamage(player, heavy, random = Math.random) {
  const damage = roll(weaponDamage(player), random);
  return heavy ? Math.round(damage * 1.6 + 6) : damage;
}
