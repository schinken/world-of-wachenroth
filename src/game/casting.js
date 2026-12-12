import {spell} from '../spells.js';
import {GLOBAL_COOLDOWN, distance, isEnemy} from './combat.js';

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
