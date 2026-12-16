import {SKILLS, spell} from '../data/spells.js';
import {GLOBAL_COOLDOWN, distance, isEnemy, roll} from './combat.js';
import {spellDamage, updatePools} from './player.js';

// Spells, gathering and travelling home share a single interruptible timer.
// Clear the finished cast before the caller applies its effects.
export function advanceCast(player, dt) {
  const cast = player.cast;
  if (!cast) {
    return null;
  }
  cast.t += dt;
  if (cast.t < cast.total) {
    return null;
  }
  player.cast = null;
  return cast;
}

// The stone uses the shared cast timer. Moving or taking damage interrupts
// the cast, so only a completed trip starts the cooldown.
export function beginHome(player) {
  if (player.dead || player.cast?.home) {
    return {error: 'unavailable'};
  }
  if (player.cds.heim > 0) {
    return {error: 'cooldown', remaining: player.cds.heim};
  }
  const stone = SKILLS.find(skill => skill.id === 'heim');
  player.auto = false;
  player.cast = {home: stone, t: 0, total: stone.cast, label: stone.name};
  return {};
}

export function finishHome(player, stone, inn, freeSpot) {
  // Stay within the server's HOME_R of the inn.
  [player.x, player.y] = freeSpot(inn.x + 3, inn.y + 3, 0.7);
  player.cds.heim = stone.cd;
}

// Validate resources before changing selection. For hostile spells the caller
// can select a nearby enemy just as Tab would. A null target means self.
export function beginSpell(player, id, selectNearest) {
  const sp = spell(id);
  if (!sp || !player.spells.includes(id)) {
    return {error: 'unknown'};
  }
  if (player.dead || player.gcd > 0 || player.cds[id] > 0 || player.cast) {
    return {error: 'cooldown'};
  }
  if (player.mana < sp.mana) {
    return {error: 'mana'};
  }

  let target = null;
  if (sp.friendly) {
    if (player.target?.player) {
      target = player.target;
      if (target.dead || distance(player, target) > sp.range) {
        return {error: 'range'};
      }
    }
  } else if (sp.range) {
    if (!isEnemy(player.target)) {
      selectNearest?.();
    }
    target = player.target;
    if (!isEnemy(target)) {
      return {error: 'target'};
    }
    if (distance(player, target) > sp.range) {
      return {error: 'range'};
    }
    player.face = Math.atan2(target.x - player.x, target.y - player.y);
  }
  player.chase = false;
  if (sp.cast) {
    player.cast = {spell: id, at: target, t: 0, total: sp.cast, label: sp.name};
  }
  return {target};
}

// A moving target gets five metres of leeway while the spell is casting.
// Check the original target again before spending mana or starting timers.
export function releaseSpell(player, sp, target, players) {
  if (target && (target.dead || distance(player, target) > sp.range + 5 || (target.player && !players.has(target.id)))) {
    return 'lost';
  }
  if (player.mana < sp.mana) {
    return 'mana';
  }
  player.mana -= sp.mana;
  player.gcd = GLOBAL_COOLDOWN;
  player.cds[sp.id] = sp.cd;
  return null;
}

// Local spells and spells received from another player use the same effects.
export function applyFriendlySpell(player, sp) {
  if (!sp || player.dead) {
    return null;
  }
  const healing = sp.heal ? Math.round(player.maxHp * sp.heal) : 0;
  if (healing) {
    player.hp = Math.min(player.maxHp, player.hp + healing);
  }
  if (sp.buff) {
    player.buffs[sp.id] = sp.buff;
    updatePools(player);
  }
  return {healing};
}

// The first hit is immediate. Later hits are rolled when each jump lands.
export function spellHitDamage(player, sp, jump = 0, random = Math.random) {
  const damage = roll(spellDamage(player), random) * sp.hit;
  if (jump === 0) {
    return Math.round(damage + 4);
  }
  return Math.round(damage * (0.7 - 0.15 * (jump - 1)) + 2);
}

export function chainTargets(mobs, target, jumps) {
  return mobs
    .filter(m => m !== target && !m.dead && distance(m, target) < 10)
    .sort((a, b) => distance(a, target) - distance(b, target))
    .slice(0, jumps);
}
