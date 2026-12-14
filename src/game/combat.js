import {armorCut} from './equipment.js';
import {playerStats, weaponDamage} from './player.js';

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

// The server confirms damage to its own beasts. Only offline beasts lose
// health here, and both modes use the same critical hit roll.
export function hitBeast(player, beast, damage, random = Math.random) {
  if (beast.dead || beast.state === 'home') {
    return null;
  }
  const crit = random() < 0.1;
  const amount = crit ? damage * 2 : damage;
  player.calm = 0;
  if (!beast.id) {
    beast.hp -= amount;
    beast.state = 'fight';
  }
  return {amount, crit};
}

// Both offline rolls and server hits are reduced by the hero's armour.
export function hitPlayer(player, beast, damage = roll(beast.hit)) {
  const reduction = armorCut(playerStats(player).armor, beast.level);
  const amount = Math.max(1, Math.round(damage * (1 - reduction)));
  player.hp = Math.max(0, player.hp - amount);
  player.rage = Math.min(100, player.rage + 5);
  player.calm = 0;
  player.cast = null;
  if (player.hp === 0) {
    player.dead = true;
  }
  return amount;
}

// A nearby attacker can replace a friendly or dead target, but never interrupt
// another fight or turn a rider back towards the attacker.
export function retaliate(player, attacker, select) {
  if (player.auto || player.mount) {
    return;
  }
  if (!isEnemy(player.target)) {
    select(attacker);
  }
  player.auto = player.target === attacker;
}

export function revive(player) {
  player.dead = false;
  player.hp = Math.round(player.maxHp * 0.6);
  player.rage = 0;
}
