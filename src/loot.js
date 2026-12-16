// Currency formatting and the public inventory API.
export {ITEMS, RECIPES, SHOPS, SLOTS, STATS, kindOf} from './data/items.js';
export {BAG_MAX, BAG_SLOTS, STACK, bagFrom, canStow, count, grow, newBag, sell, stow, take} from './game/bag.js';
export {armorCut, gearFrom, gearStats} from './game/equipment.js';
export {roll} from './game/looting.js';
export {buyPrice} from './game/trade.js';

/**
 * Copper as gold, silver and copper.
 * @param {number} copper
 * @return {{g: number, s: number, c: number}}
 */
export function coins(copper) {
  return {g: Math.floor(copper / 10000), s: Math.floor(copper / 100) % 100, c: copper % 100};
}

/**
 * Money as the chat writes it: "1 Gold 4 Silber 20 Kupfer", leaving out what
 * is nought.
 * @param {number} copper
 * @return {string}
 */
export function moneyText(copper) {
  const {g, s, c} = coins(copper);
  const parts = [
    [g, 'Gold'],
    [s, 'Silber'],
    [c, 'Kupfer'],
  ].filter(([n]) => n);
  return parts.length ? parts.map(([n, w]) => `${n} ${w}`).join(' ') : '0 Kupfer';
}
