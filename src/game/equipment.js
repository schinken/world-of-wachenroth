import {ITEMS, SLOTS, STATS} from '../data/items.js';

/**
 * Worn gear from a save: slot to item id, only what fits the slot.
 * @param {*} saved
 * @return {!Object<string, string>}
 */
export function gearFrom(saved) {
  const gear = {};
  for (const [slot] of SLOTS) {
    const id = saved && typeof saved === 'object' ? saved[slot] : null;
    if (typeof id === 'string' && ITEMS[id]?.slot === slot) {
      gear[slot] = id;
    }
  }
  return gear;
}

/**
 * Everything worn adds up: stats, and the weapon's power (bare fists 0.8).
 * @param {!Object<string, string>} gear
 * @return {{str: number, sta: number, int: number, armor: number, power: number}}
 */
export function gearStats(gear) {
  const out = {str: 0, sta: 0, int: 0, armor: 0, power: gear.weapon ? ITEMS[gear.weapon].power : 0.8};
  for (const id of Object.values(gear)) {
    for (const [k] of STATS) {
      out[k] += ITEMS[id][k] || 0;
    }
  }
  return out;
}

/**
 * How much of a beast's bite armour takes away: more against weak beasts,
 * at most 60 %.
 * @param {number} armor
 * @param {number} level The beast's.
 * @return {number} 0..0.6
 */
export const armorCut = (armor, level) => Math.min(0.6, armor / (armor + 40 + 15 * level));
