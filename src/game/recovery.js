import {spell} from '../data/spells.js';
import {updatePools} from './player.js';

export const BANDAGE = {cooldown: 40, duration: 6, fraction: 0.4};

export function startBandage(player) {
  if (player.dead || player.bandageCd > 0) {
    return false;
  }
  player.bandageCd = BANDAGE.cooldown;
  player.heal = player.maxHp * BANDAGE.fraction;
  return true;
}

// Cooldowns and buffs keep ticking while dead. Healing and mana recovery stop.
export function advanceCombatTimers(player, dt) {
  player.swing -= dt;
  player.gcd -= dt;
  player.strikeCd -= dt;
  player.bandageCd -= dt;
  player.potionCd -= dt;
  for (const id of Object.keys(player.cds)) {
    player.cds[id] -= dt;
  }
  for (const id of Object.keys(player.buffs)) {
    const hot = spell(id).hot;
    if (hot && !player.dead) {
      player.hp = Math.min(player.maxHp, player.hp + player.maxHp * hot * Math.min(dt, player.buffs[id]));
    }
    if ((player.buffs[id] -= dt) <= 0) {
      delete player.buffs[id];
      updatePools(player);
    }
  }
  player.calm += dt;
  if (!player.dead) {
    recover(player, dt);
  }
}

function recover(player, dt) {
  if (player.heal > 0) {
    const h = Math.min(player.heal, player.maxHp * BANDAGE.fraction * (dt / BANDAGE.duration));
    player.heal -= h;
    player.hp = Math.min(player.maxHp, player.hp + h);
  }
  const resting = player.calm > 5;
  if (resting) {
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.05 * dt);
    player.rage = Math.max(0, player.rage - 4 * dt);
  }
  // mana comes back slowly, faster at rest
  player.mana = Math.min(player.maxMana, player.mana + player.maxMana * (resting ? 0.04 : 0.012) * dt);
}
