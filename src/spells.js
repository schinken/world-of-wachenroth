/**
 * @fileoverview The hero's spells: what each costs and does. The Blitzschlag
 * is known from the start; the others are learnt from scrolls (data/items.js).
 * No drawing here, so tests/unit/action-bar-check.js can run it in Node.
 */

// id, name, icon, the key's action (binds.js), mana, cast time and cooldown
// in seconds, range in metres (0: on the hero), and what it does: `hit`
// times the spell damage; `heal` a share of health at once; a `buff` for so
// many seconds that gives `str`, `armor` or heals `hot` of health a second.
// A `friendly` spell goes to the player in the target, else to the hero.
export const SPELLS = [
  {
    id: 'bolt',
    name: 'Blitzschlag',
    icon: '⚡',
    action: 'bolt',
    mana: 15,
    cast: 1.5,
    cd: 6,
    range: 30,
    hit: 1.2,
    text: 'Ein Blitz aus der Ferne.',
  },
  {
    id: 'heal',
    name: 'Heilende Woge',
    icon: '💚',
    action: 'heal',
    mana: 30,
    cast: 2,
    cd: 0,
    range: 40,
    friendly: true,
    heal: 0.35,
    text: 'Heilt 35 % der Gesundheit, deine oder die eines anderen Spielers.',
  },
  {
    id: 'flame',
    name: 'Flammenschock',
    icon: '🔥',
    action: 'flame',
    mana: 25,
    cast: 0,
    cd: 8,
    range: 20,
    hit: 1,
    text: 'Sofort, aus bis zu 20 m.',
  },
  {
    id: 'regen',
    name: 'Lebensquell',
    icon: '🌿',
    action: 'regen',
    mana: 35,
    cast: 0,
    cd: 10,
    range: 40,
    friendly: true,
    buff: 12,
    hot: 0.04,
    text: '12 Sekunden lang 4 % Gesundheit pro Sekunde, für dich oder einen anderen Spieler.',
  },
  {
    id: 'might',
    name: 'Bärenkraft',
    icon: '💪',
    action: 'might',
    mana: 30,
    cast: 0,
    cd: 5,
    range: 40,
    friendly: true,
    buff: 60,
    str: 6,
    text: 'Eine Minute lang 6 Stärke mehr, für dich oder einen anderen Spieler.',
  },
  {
    id: 'stone',
    name: 'Steinhaut',
    icon: '🪨',
    action: 'stone',
    mana: 40,
    cast: 0,
    cd: 60,
    range: 0,
    buff: 20,
    armor: 60,
    text: '20 Sekunden lang 60 Rüstung mehr.',
  },
  {
    id: 'chain',
    name: 'Kettenblitz',
    icon: '🌩️',
    action: 'chain',
    mana: 45,
    cast: 2,
    cd: 12,
    range: 30,
    hit: 1,
    jumps: 2,
    text: 'Springt auf zwei Gegner in der Nähe über.',
  },
  {
    id: 'renew',
    name: 'Urquell',
    icon: '✨',
    action: 'renew',
    mana: 60,
    cast: 0,
    cd: 90,
    range: 0,
    heal: 1,
    text: 'Heilt dich sofort ganz.',
  },
  {
    id: 'ward',
    name: 'Ahnenschild',
    icon: '🛡️',
    action: 'ward',
    mana: 50,
    cast: 0,
    cd: 120,
    range: 0,
    buff: 20,
    armor: 150,
    hot: 0.03,
    text: '20 Sekunden lang 150 Rüstung mehr und 3 % Gesundheit pro Sekunde.',
  },
  {
    id: 'storm',
    name: 'Feuersturm',
    icon: '☄️',
    action: 'storm',
    mana: 70,
    cast: 2.5,
    cd: 20,
    // jumps reach 10 m past the target: the server takes spells up to 36 m
    range: 25,
    hit: 2.2,
    jumps: 4,
    text: 'Trifft hart und springt auf vier Gegner in der Nähe über.',
  },
];

/** @return {?Object} A spell by id. */
export const spell = id => SPELLS.find(s => s.id === id) || null;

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

// The hero's own moves, no mana: they go on the action bar like spells.
export const SKILLS = [
  {id: 'attack', name: 'Angriff', icon: '⚔️', text: 'Zum Ziel laufen und von selbst zuschlagen.'},
  {id: 'heavy', name: 'Wuchtschlag', icon: '🪓', text: 'Ein harter Schlag für 20 Wut.'},
  {id: 'bandage', name: 'Verband', icon: '🩹', text: 'Heilt 40 % in sechs Sekunden.'},
  // every hero has it: `cast` seconds of standing still, then home at the inn
  {
    id: 'heim',
    name: 'Stammtischstein',
    icon: '🍻',
    cast: 10,
    cd: 180,
    text: 'Bringt dich heim an den Stammtisch im Grünen Baum. Zehn Sekunden stillstehen, alle 3 Minuten.',
    lore: 'Ein Kiesel aus dem Biergarten. Er findet immer heim.',
  },
];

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
    ((s[0] === 'skill' && SKILLS.some(k => k.id === s[1])) ||
      (s[0] === 'spell' && known.includes(s[1])) ||
      (s[0] === 'item' && isItem(s[1])));
  return placeStone(Array.from({length: BAR_SIZE}, (_, i) => (ok(saved[i]) ? [saved[i][0], saved[i][1]] : null)));
}
