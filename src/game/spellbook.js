import {SKILLS, SPELLS, spell} from '../data/spells.js';

/**
 * Spells from a save: known ones only, the Blitzschlag always.
 * @param {*} saved
 * @return {!Array<string>}
 */
export function spellsFrom(saved) {
  const known = new Set(['bolt']);
  if (Array.isArray(saved)) {
    saved.filter(id => spell(id)).forEach(id => known.add(id));
  }
  return SPELLS.map(s => s.id).filter(id => known.has(id));
}

// The action bar: twelve slots on 1 to 0, - and =, as in the old game. A
// slot holds [kind, id]: 'skill', 'spell' or 'item' (an item of data/items.js), or
// null when empty.
export const BAR_SIZE = 12;

export function actionSlot(bar, kind, id) {
  return bar.findIndex(s => s && s[0] === kind && s[1] === id);
}

// Dragging within the bar swaps shortcuts. Other sources leave the
// original item or spell in place and create a shortcut.
export function dropOnBar(bar, source, slot) {
  if (source.from === 'bar') {
    [bar[slot], bar[source.slot]] = [bar[source.slot], bar[slot]];
  } else {
    bar[slot] = [source.from === 'book' ? source.kind : 'item', source.id];
  }
}

// Where a spell learnt goes by itself: the first of these slots that is free.
const SPELL_SLOTS = [3, 4, 5, 6, 7, 10, 11, 9, 8];

/**
 * Puts a spell on the bar if it is not there and a slot is free.
 * @param {!Array<?Array<string>>} bar
 * @param {string} id
 * @return {number} The existing or new slot, or -1 if there is no room.
 */
export function placeSpell(bar, id) {
  const existing = actionSlot(bar, 'spell', id);
  if (existing >= 0) {
    return existing;
  }
  const free = SPELL_SLOTS.find(i => !bar[i]);
  if (free === undefined) {
    return -1;
  }
  bar[free] = ['spell', id];
  return free;
}

/**
 * The bar a hero starts with: the moves, the spells they know, the potions.
 * @param {!Array<string>} known
 * @return {!Array<?Array<string>>}
 */
export function defaultBar(known) {
  const bar = Array(BAR_SIZE).fill(null);
  ['attack', 'heavy', 'bandage'].forEach((id, i) => (bar[i] = ['skill', id]));
  bar[8] = ['item', 'heiltrank'];
  bar[9] = ['item', 'manatrank'];
  known.forEach(id => placeSpell(bar, id));
  return placeStone(bar);
}

/**
 * Puts the stone that brings the hero home at the end of the bar, in its
 * last free slot, unless it is on it already.
 * @param {!Array<?Array<string>>} bar
 * @return {!Array<?Array<string>>} The same bar.
 */
export function placeStone(bar) {
  const free = bar.lastIndexOf(null);
  if (free >= 0 && !bar.some(s => s && s[1] === 'heim')) {
    bar[free] = ['skill', 'heim'];
  }
  return bar;
}

/**
 * A bar from a save, with what is unknown left out and the stone on it;
 * none saved: the default.
 * @param {*} saved
 * @param {!Array<string>} known Spells known.
 * @param {function(string): boolean} isItem
 * @return {!Array<?Array<string>>}
 */
export function barFrom(saved, known, isItem) {
  if (!Array.isArray(saved)) {
    return defaultBar(known);
  }
  const ok = s =>
    Array.isArray(s) &&
    typeof s[1] === 'string' &&
    ((s[0] === 'skill' && SKILLS.some(k => k.id === s[1])) ||
      (s[0] === 'spell' && known.includes(s[1])) ||
      (s[0] === 'item' && isItem(s[1])));
  return placeStone(Array.from({length: BAR_SIZE}, (_, i) => (ok(saved[i]) ? [saved[i][0], saved[i][1]] : null)));
}
