/**
 * @fileoverview The hero's spells: what each costs and does. The Blitzschlag
 * is known from the start; the others are learnt from scrolls (loot.js).
 * No drawing here, so tools/check.js can run it in Node.
 */

// id, name, icon, the key's action (binds.js), mana, cast time and cooldown
// in seconds, range in metres (0: on the hero), and what it does: `hit`
// times the spell damage; `heal` a share of health at once; a `buff` for so
// many seconds that gives `str`, `armor` or heals `hot` of health a second.
// A `friendly` spell goes to the player in the target, else to the hero.
export const SPELLS = [
  {id: 'bolt', name: 'Blitzschlag', icon: '⚡', action: 'bolt', mana: 15, cast: 1.5, cd: 6, range: 30, hit: 1.2,
    text: 'Ein Blitz aus der Ferne.'},
  {id: 'heal', name: 'Heilende Woge', icon: '💚', action: 'heal', mana: 30, cast: 2, cd: 0, range: 40, friendly: true, heal: 0.35,
    text: 'Heilt 35 % der Gesundheit, deine oder die eines anderen Spielers.'},
  {id: 'flame', name: 'Flammenschock', icon: '🔥', action: 'flame', mana: 25, cast: 0, cd: 8, range: 20, hit: 1,
    text: 'Sofort, aus bis zu 20 m.'},
  {id: 'regen', name: 'Lebensquell', icon: '🌿', action: 'regen', mana: 35, cast: 0, cd: 10, range: 40, friendly: true, buff: 12, hot: 0.04,
    text: '12 Sekunden lang 4 % Gesundheit pro Sekunde, für dich oder einen anderen Spieler.'},
  {id: 'might', name: 'Bärenkraft', icon: '💪', action: 'might', mana: 30, cast: 0, cd: 5, range: 40, friendly: true, buff: 60, str: 6,
    text: 'Eine Minute lang 6 Stärke mehr, für dich oder einen anderen Spieler.'},
  {id: 'stone', name: 'Steinhaut', icon: '🪨', action: 'stone', mana: 40, cast: 0, cd: 60, range: 0, buff: 20, armor: 60,
    text: '20 Sekunden lang 60 Rüstung mehr.'},
  {id: 'chain', name: 'Kettenblitz', icon: '🌩️', action: 'chain', mana: 45, cast: 2, cd: 12, range: 30, hit: 1, jumps: 2,
    text: 'Springt auf zwei Gegner in der Nähe über.'},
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
