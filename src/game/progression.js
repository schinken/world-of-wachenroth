import {updatePools} from './player.js';

export const MAX_LEVEL = 20;

/**
 * Experience needed to go from one level to the next.
 * @param {number} level
 * @return {number}
 */
export const xpToLevel = level => 150 * level;

export function killExperience(player, beast) {
  if (beast.level <= player.level - 5) {
    return 0;
  }
  const multiplier = beast.boss ? 8 : beast.elite ? 3 : 1;
  return Math.round((20 + 12 * beast.level) * multiplier);
}

// A single reward can cross multiple levels. Report each one in order so
// the server and tutorial see every milestone, including intermediate ones.
export function awardExperience(player, amount, onLevel) {
  if (!amount) {
    return;
  }
  player.xp += amount;
  while (player.level < MAX_LEVEL && player.xp >= xpToLevel(player.level)) {
    player.xp -= xpToLevel(player.level);
    player.level++;
    updatePools(player, {refill: true});
    onLevel(player.level);
  }
}
