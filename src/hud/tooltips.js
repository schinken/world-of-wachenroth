import {ITEMS, SLOTS, STATS} from '../data/items.js';
import {add, money} from './elements.js';

/**
 * An item as its tooltip tells it: name, where worn, stats, level, use and
 * a line about it, each with the class that colours it.
 * @param {string} id
 * @return {!Array<!Array<string>>} [text, class]
 */
function describe(id) {
  const it = ITEMS[id];
  const lines = [[it.name, `name ${it.quality}`]];
  if (it.kind === 'quest') {
    lines.push(['Questgegenstand', '']);
  }
  if (it.slot) {
    lines.push([SLOTS.find(([k]) => k === it.slot)[1] + (it.power ? ` · ${Math.round(it.power * 100)} % Wucht` : ''), '']);
    for (const [k, name] of STATS) {
      if (it[k]) {
        lines.push([k === 'armor' ? `${it[k]} ${name}` : `+${it[k]} ${name}`, '']);
      }
    }
  }
  if (it.lvl) {
    lines.push([`Benötigt Stufe ${it.lvl}`, '']);
  }
  const use = [
    it.heal && `Benutzen: Stellt ${it.heal * 100} % deiner Gesundheit wieder her.`,
    it.mana && `Benutzen: Stellt ${it.mana * 100} % deines Manas wieder her.`,
    it.kind === 'scroll' && 'Benutzen: Lehrt dich diesen Zauber.',
    it.kind === 'herb' && 'Die Wirtin im Grünen Baum braut daraus Tränke.',
    it.kind === 'bag' && `Waltraud näht ihn an: ${it.slots} Plätze mehr im Rucksack.`,
  ];
  lines.push(...use.filter(Boolean).map(text => [text, 'use']));
  lines.push([`„${it.lore}“`, 'lore']);
  return lines;
}

/**
 * What an item tells: its name in the colour of its quality, where it is
 * worn, its stats, what it needs and does, a line about it, what a trader
 * pays for it, and what a click does here.
 * @param {!Element} box
 * @param {string} id
 * @param {string=} hint
 */
export function itemLines(box, id, hint = '') {
  const it = ITEMS[id];
  for (const [text, cls] of describe(id)) {
    add(box, 'p', text, cls);
  }
  if (it.price && it.kind !== 'bag' && it.kind !== 'quest') {
    money(add(box, 'p', 'Verkaufspreis:', 'sell'), it.price);
  }
  if (hint) {
    add(box, 'p', hint, 'hint');
  }
}

/**
 * Lets an element tell of an item when the mouse is over it.
 * @param {!Element} el
 * @param {string} id
 * @param {string=} hint
 */
export function itemTip(el, id, hint = '') {
  el.tells = box => itemLines(box, id, hint);
}

/** @return {string} Seconds as a cooldown is told: "8 s", "15 min". */
const rest = secs => (secs >= 60 ? `${secs / 60} min` : `${secs} s`);

/**
 * What a spell or one of the hero's own moves tells: its cost and cast
 * time, how far it reaches, how long it rests, what it does.
 * @param {!Element} box
 * @param {!Object} sp name, text, and what it has of mana, cast, range, cd, lore
 * @param {string=} hint
 */
export function spellTip(box, sp, hint = '') {
  add(box, 'p', sp.name, 'name common');
  if (sp.mana) {
    add(box, 'p', `${sp.mana} Mana`);
  }
  const lines = [
    sp.cast ? `${sp.cast} s Zauberzeit` : sp.mana ? 'Sofort' : '',
    sp.range ? `${sp.range} m Reichweite` : '',
    sp.cd ? `${rest(sp.cd)} Abklingzeit` : '',
  ];
  for (const line of lines.filter(Boolean)) {
    add(box, 'p', line);
  }
  add(box, 'p', sp.text, 'use');
  if (sp.lore) {
    add(box, 'p', `„${sp.lore}“`, 'lore');
  }
  if (hint) {
    add(box, 'p', hint, 'hint');
  }
}
