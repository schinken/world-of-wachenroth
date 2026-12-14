// Loot rolls, prices, currency and the public inventory API.
import {DROPS, STRAY} from './data/drops.js';
import {ITEMS} from './data/items.js';

export {ITEMS};
export {RECIPES, SHOPS, SLOTS, STATS, kindOf} from './data/items.js';
export {BAG_MAX, BAG_SLOTS, STACK, bagFrom, canStow, count, grow, newBag, sell, stow, take} from './game/bag.js';
export {armorCut, gearFrom, gearStats} from './game/equipment.js';

/** @return {number} What a trader asks for an item. */
export const buyPrice = id => ITEMS[id].price * 4;

/**
 * What a slain beast carries.
 * @param {string} kind
 * @param {number} level
 * @param {function(): number=} rand
 * @return {{copper: number, items: !Array<string>}} Item ids, one per piece.
 */
export function roll(kind, level, rand = Math.random) {
  const d = DROPS[kind];
  if (!d) {
    return {copper: 0, items: []};
  }
  const [lo, hi] = d.coins;
  const copper = Math.round(level * (lo + rand() * (hi - lo)));
  const items = [...d.items, ...STRAY].filter(([, chance]) => rand() < chance).map(([id]) => id);
  if (d.one) {
    items.push(d.one[Math.floor(rand() * d.one.length)]);
  }
  return {copper, items};
}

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
