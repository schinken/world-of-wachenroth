import {ITEMS, kindOf} from '../data/items.js';

export const BAG_SLOTS = 16;
// With every bag bought (server/src/db.rs BAG_MAX).
export const BAG_MAX = 32;
export const STACK = 20;

/**
 * An empty bag: slots of [id, count], null when free.
 * @return {!Array<?Array>}
 */
export const newBag = () => Array(BAG_SLOTS).fill(null);

// Check the whole delivery before adding any of it to the bag.
export function canStow(bag, id, amount = 1) {
  const stacks = kindOf(id) !== 'gear';
  for (const slot of bag) {
    if (!slot) {
      amount -= stacks ? STACK : 1;
    } else if (stacks && slot[0] === id) {
      amount -= STACK - slot[1];
    }
    if (amount <= 0) {
      return true;
    }
  }
  return false;
}

/**
 * Puts one piece into the bag: onto a stack of its kind with room, or into
 * a free slot.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {boolean} Whether it fitted.
 */
export function stow(bag, id) {
  // gear does not stack
  const stack = kindOf(id) !== 'gear' && bag.find(s => s && s[0] === id && s[1] < STACK);
  if (stack) {
    stack[1]++;
    return true;
  }
  const free = bag.indexOf(null);
  if (free < 0) {
    return false;
  }
  bag[free] = [id, 1];
  return true;
}

/**
 * Sells the stack in a slot.
 * @param {!Array<?Array>} bag
 * @param {number} slot
 * @return {number} Copper paid.
 */
export function sell(bag, slot) {
  const s = bag[slot];
  if (!s) {
    return 0;
  }
  bag[slot] = null;
  return ITEMS[s[0]].price * s[1];
}

/**
 * A bag from a save, with anything unknown or broken left out.
 * @param {*} saved
 * @return {!Array<?Array>}
 */
export function bagFrom(saved) {
  if (!Array.isArray(saved)) {
    return newBag();
  }
  // as long as it was: bags bought made it longer
  const bag = Array(Math.min(BAG_MAX, Math.max(BAG_SLOTS, saved.length))).fill(null);
  saved.slice(0, bag.length).forEach((s, i) => {
    if (Array.isArray(s) && typeof s[0] === 'string' && Object.hasOwn(ITEMS, s[0]) && Number.isInteger(s[1]) && s[1] > 0) {
      bag[i] = [s[0], Math.min(s[1], kindOf(s[0]) === 'gear' ? 1 : STACK)];
    }
  });
  return bag;
}

/**
 * Sews a bought bag on: more slots, up to BAG_MAX.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {boolean} Whether the hero can carry one more.
 */
export function grow(bag, id) {
  const more = ITEMS[id].slots;
  if (bag.length + more > BAG_MAX) {
    return false;
  }
  bag.push(...Array(more).fill(null));
  return true;
}

/**
 * How many of an item are in the bag.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {number}
 */
export const count = (bag, id) => bag.reduce((n, s) => n + (s && s[0] === id ? s[1] : 0), 0);

/**
 * Takes n of an item out of the bag, from the last stacks first.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @param {number} n
 * @return {boolean} Whether there were that many.
 */
export function take(bag, id, n = 1) {
  if (count(bag, id) < n) {
    return false;
  }
  for (let i = bag.length - 1; i >= 0 && n > 0; i--) {
    const s = bag[i];
    if (s && s[0] === id) {
      const k = Math.min(n, s[1]);
      s[1] -= k;
      n -= k;
      if (!s[1]) {
        bag[i] = null;
      }
    }
  }
  return true;
}
