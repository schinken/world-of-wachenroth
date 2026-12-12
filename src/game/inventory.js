import {ITEMS, take} from '../loot.js';

// Health and mana potions share a cooldown, including on the action bar.
export const POTION_COOLDOWN = 60;

export function drinkPotion(player, id) {
  if (player.dead || player.potionCd > 0) {
    return {error: 'unavailable'};
  }
  const item = ITEMS[id];
  if (item?.kind !== 'potion' || !take(player.bag, id)) {
    return {error: 'missing'};
  }
  player.potionCd = POTION_COOLDOWN;
  if (item.heal) {
    player.hp = Math.min(player.maxHp, player.hp + player.maxHp * item.heal);
  }
  if (item.mana) {
    player.mana = Math.min(player.maxMana, player.mana + player.maxMana * item.mana);
  }
  return {item};
}
