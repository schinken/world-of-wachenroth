import {beastType} from '../data/beasts.js';
import {roll, stow} from '../loot.js';
import {credit} from '../quests.js';
import {wantsItem} from './gathering.js';

// Quest drops depend on the hero's current goals, including in shared fights.
export function rollLoot(player, beast, random = Math.random) {
  const {copper, items} = roll(beast.kind, beast.level, random);
  const [what, chance] = beastType(beast.kind).questDrop || [];
  if (what && wantsItem(player.log, what) && random() < chance) {
    items.push(what);
  }
  return copper || items.length ? {name: beast.name, copper, items} : null;
}

// Slot -1 holds the coins. Leave items on the beast until they fit in the bag.
export function takeLoot(player, beast, slot) {
  const loot = beast.loot;
  if (!loot) {
    return {error: 'empty'};
  }
  let result;
  if (slot === -1) {
    if (!loot.copper) {
      return {error: 'empty'};
    }
    result = {copper: loot.copper};
    player.copper += loot.copper;
    loot.copper = 0;
  } else {
    const item = loot.items[slot];
    if (!item) {
      return {error: 'empty'};
    }
    if (!stow(player.bag, item)) {
      return {error: 'full'};
    }
    loot.items.splice(slot, 1);
    result = {item, quests: credit(player.log, item)};
  }
  if (!loot.copper && !loot.items.length) {
    beast.loot = null;
  }
  return result;
}
