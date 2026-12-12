// Transactions update the hero. The caller reports each sale to the server
// and shows it in the log, even when selling all junk in one click.
import {ITEMS, kindOf, sell} from '../loot.js';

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
