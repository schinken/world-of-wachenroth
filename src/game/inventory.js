import {ITEMS} from '../data/items.js';
import {spell} from '../data/spells.js';
import {stow, take} from './bag.js';
import {updatePools} from './player.js';
import {placeSpell, spellsFrom} from './spellbook.js';

// Health and mana potions share a cooldown, including on the action bar.
export const POTION_COOLDOWN = 60;

export function swapBagSlots(player, from, to) {
  const {bag} = player;
  [bag[from], bag[to]] = [bag[to], bag[from]];
}

export function canDiscard(stack) {
  return !!stack && ITEMS[stack[0]].kind !== 'quest';
}

// The stack can move or disappear while its confirmation is open.
export function discardStack(player, stack) {
  const slot = player.bag.indexOf(stack);
  if (slot < 0 || !canDiscard(stack)) {
    return false;
  }
  player.bag[slot] = null;
  return true;
}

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

/** @return {boolean} Whether the hero can learn from this item now. */
export function canLearn(player, id) {
  const scroll = ITEMS[id];
  return scroll?.kind === 'scroll' && !player.spells.includes(scroll.spell) && player.level >= scroll.lvl;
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

// Swapping uses the incoming item's slot, so it works even with a full bag.
export function equip(player, slot) {
  const id = player.bag[slot]?.[0];
  const item = ITEMS[id];
  if (item?.kind !== 'gear') {
    return {error: 'notGear'};
  }
  if (player.level < item.lvl) {
    return {error: 'level', level: item.lvl};
  }
  const old = player.gear[item.slot];
  player.gear[item.slot] = id;
  player.bag[slot] = old ? [old, 1] : null;
  updatePools(player);
  return {item};
}

// A click uses the first free slot. A drop prefers the requested slot,
// swapping matching gear and leaving unrelated stacks in place.
export function unequip(player, where, slot) {
  const id = player.gear[where];
  if (!id) {
    return {error: 'missing'};
  }
  const target = player.bag[slot];
  if (target && ITEMS[target[0]].slot === where) {
    return equip(player, slot);
  }
  if (target === null) {
    player.bag[slot] = [id, 1];
  } else if (!stow(player.bag, id)) {
    return {error: 'full'};
  }
  delete player.gear[where];
  updatePools(player);
  return {item: ITEMS[id]};
}
