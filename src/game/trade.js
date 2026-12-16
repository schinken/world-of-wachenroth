// Transactions update the hero. The caller reports each sale to the server
// and shows it in the log, even when selling all junk in one click.
import {ITEMS, RECIPES, SHOPS, kindOf} from '../data/items.js';
import {count, grow, sell, stow, take} from './bag.js';
import {wantsItem} from './gathering.js';
import {credit} from './quest-log.js';

/** @return {number} What a trader asks for an item. */
export const buyPrice = id => ITEMS[id].price * 4;

export function stockFor(player, npcId) {
  return (SHOPS[npcId] || []).filter(id => kindOf(id) !== 'quest' || wantsItem(player.log, id));
}

// Only charge the player and advance quests once the item fits.
export function buyItem(player, id) {
  const price = buyPrice(id);
  if (player.copper < price) {
    return {error: 'funds'};
  }
  const kind = kindOf(id);
  if (kind === 'bag') {
    if (!grow(player.bag, id)) {
      return {error: 'bagLimit'};
    }
  } else if (!stow(player.bag, id)) {
    return {error: 'full'};
  }
  player.copper -= price;
  return {price, kind, quests: credit(player.log, id)};
}

export function sellStack(player, slot) {
  const stack = player.bag[slot];
  if (!stack || kindOf(stack[0]) === 'quest') {
    return null;
  }
  const [id, quantity] = stack;
  const copper = sell(player.bag, slot);
  player.copper += copper;
  return copper ? {id, quantity, copper} : null;
}

export function sellJunk(player) {
  const sales = [];
  player.bag.forEach((stack, slot) => {
    if (stack && ITEMS[stack[0]].quality === 'poor') {
      const sale = sellStack(player, slot);
      if (sale) {
        sales.push(sale);
      }
    }
  });
  return sales;
}

export function recipesFor(player) {
  return RECIPES.map(recipe => ({
    ...recipe,
    have: recipe.needs.map(([id, n]) => [id, n, count(player.bag, id)]),
  }));
}

export function brewPotion(player, recipe) {
  const {bag} = player;
  if (player.copper < recipe.fee) {
    return {error: 'funds'};
  }
  if (!recipe.needs.every(([id, n]) => count(bag, id) >= n)) {
    return {error: 'herbs'};
  }

  // Using the last herbs can free a slot. Restore them if the potion
  // still doesn't fit, keeping the bag reference used by the UI.
  const before = bag.map(stack => stack && [...stack]);
  for (const [id, n] of recipe.needs) {
    take(bag, id, n);
  }
  if (!stow(bag, recipe.make)) {
    bag.splice(0, bag.length, ...before);
    return {error: 'full'};
  }
  player.copper -= recipe.fee;
  return {price: recipe.fee, id: recipe.make};
}
