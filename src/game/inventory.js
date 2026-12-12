import {ITEMS, take} from '../loot.js';
import {placeSpell, spell, spellsFrom} from '../spells.js';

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

// A full action bar still leaves the new spell available in the book.
export function readScroll(player, id) {
  const scroll = ITEMS[id];
  if (scroll?.kind !== 'scroll') {
    return {error: 'missing'};
  }
  if (player.spells.includes(scroll.spell)) {
    return {error: 'known'};
  }
  if (player.level < scroll.lvl) {
    return {error: 'level', level: scroll.lvl};
  }
  if (!take(player.bag, id)) {
    return {error: 'missing'};
  }
  player.spells = spellsFrom([...player.spells, scroll.spell]);
  return {spell: spell(scroll.spell), slot: placeSpell(player.bar, scroll.spell)};
}
