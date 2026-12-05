/**
 * @fileoverview Money, loot and the bag. Coins as in the old days: 100
 * copper make a silver, 100 silver a gold. No drawing here, so
 * tools/check.js can run it in Node.
 */

// Everything that can lie in a bag: name, icon, quality ('poor' grey junk,
// 'common' white, 'uncommon' green) and what a trader pays for one, in
// copper.
export const ITEMS = {
  hauer: {name: 'Abgebrochener Hauer', icon: '🦷', quality: 'poor', price: 9},
  schwarte: {name: 'Zähe Schwarte', icon: '🥓', quality: 'poor', price: 6},
  keule: {name: 'Wildschweinkeule', icon: '🍖', quality: 'common', price: 22},
  pelz: {name: 'Zerzauster Wolfspelz', icon: '🧶', quality: 'poor', price: 28},
  zahn: {name: 'Wolfszahn', icon: '🦷', quality: 'poor', price: 16},
  schleim: {name: 'Klebriger Madenschleim', icon: '🫧', quality: 'poor', price: 4},
  geweih: {name: 'Kleines Rehgeweih', icon: '🦌', quality: 'poor', price: 35},
  rehfell: {name: 'Rehfell', icon: '🟫', quality: 'common', price: 30},
  altehauer: {name: 'Hauer des Alten Keilers', icon: '🐗', quality: 'uncommon', price: 450},
  seidla: {name: 'Leeres Seidla', icon: '🍺', quality: 'poor', price: 3},
};

// What each kind of beast may carry: copper per level (from, to), and items
// with their chance.
const DROPS = {
  boar: {coins: [2, 6], items: [['hauer', 0.45], ['schwarte', 0.35], ['keule', 0.2]]},
  wolf: {coins: [3, 8], items: [['pelz', 0.4], ['zahn', 0.45]]},
  maggot: {coins: [1, 3], items: [['schleim', 0.6]]},
  buck: {coins: [2, 7], items: [['geweih', 0.35], ['rehfell', 0.25]]},
  keiler: {coins: [25, 40], items: [['altehauer', 1], ['schwarte', 1], ['keule', 0.8]]},
};

// Anything at all, now and then: a lost beer mug.
const STRAY = [['seidla', 0.05]];

export const BAG_SLOTS = 16;
export const STACK = 20;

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
  const parts = [[g, 'Gold'], [s, 'Silber'], [c, 'Kupfer']].filter(([n]) => n);
  return parts.length ? parts.map(([n, w]) => `${n} ${w}`).join(' ') : '0 Kupfer';
}

/**
 * An empty bag: slots of [id, count], null when free.
 * @return {!Array<?Array>}
 */
export const newBag = () => Array(BAG_SLOTS).fill(null);

/**
 * Puts one piece into the bag: onto a stack of its kind with room, or into
 * a free slot.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {boolean} Whether it fitted.
 */
export function stow(bag, id) {
  const stack = bag.find(s => s && s[0] === id && s[1] < STACK);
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
  const bag = newBag();
  if (!Array.isArray(saved)) {
    return bag;
  }
  saved.slice(0, BAG_SLOTS).forEach((s, i) => {
    if (Array.isArray(s) && s[0] in ITEMS && Number.isInteger(s[1]) && s[1] > 0) {
      bag[i] = [s[0], Math.min(s[1], STACK)];
    }
  });
  return bag;
}
