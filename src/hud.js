// Public HUD functions used by the game and its interaction handlers.
import {ITEMS, SLOTS, STATS, buyPrice} from './loot.js';
import * as sfx from './sfx.js';
import {$, add, money, setText} from './hud/elements.js';
import {draggable, droppable} from './hud/pointer.js';
import {closeWindows, toggle} from './hud/windows.js';

export {isOpen} from './hud/elements.js';
export {buffs, cast, dead, frame, place, plate, xp} from './hud/status.js';
export {banner, float, log, tip, typing, warn} from './hud/notifications.js';
export {bigMap, minimap} from './hud/minimap.js';
export {onDropped} from './hud/pointer.js';
export {dialog, dialogSpeaker, dismiss, questLog, roster, tracker, who} from './hud/windows.js';
export {fpsCap, keyLabels, onMenuClick, onTipsBack, renderScale, settings, volumePanel} from './hud/settings.js';

/**
 * What an item tells: its name in the colour of its quality, where it is
 * worn, its stats, what it needs and does, a line about it, what a trader
 * pays for it, and what a click does here.
 * @param {!Element} box
 * @param {string} id
 * @param {string=} hint
 */
function itemLines(box, id, hint = '') {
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
function itemTip(el, id, hint = '') {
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
function spellTip(box, sp, hint = '') {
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

// ---------------------------------------------------------- action bar

/**
 * The twelve slots of the action bar: icon, cooldown, what can be used.
 * @param {!Array<?{icon: string, name: string, text: string, left: number, total: number, ok: boolean, active: (boolean|undefined), far: (boolean|undefined), mana: (boolean|undefined), count: (number|undefined)}>} slots
 *     `far`: out of reach, the icon turns red; `mana`: not enough of it, blue.
 */
export function actions(slots) {
  [...$('bar').children].forEach((el, i) => {
    const s = slots[i];
    setText(el.querySelector('.icon'), s ? s.icon : '');
    el.shown = s;
    setText(el.querySelector('b'), s && s.count !== undefined ? `${s.count}` : '');
    const cd = s && s.left > 0 ? `${Math.round((360 * s.left) / s.total)}deg` : '0deg';
    if (el.style.getPropertyValue('--cd') !== cd) {
      el.style.setProperty('--cd', cd);
    }
    el.classList.toggle('empty', !s);
    el.classList.toggle('off', !!s && !s.ok);
    el.classList.toggle('on', !!s && !!s.active);
    el.classList.toggle('far', !!s && !!s.far);
    el.classList.toggle('nomana', !!s && !!s.mana);
    el.draggable = !!s;
  });
}

// every slot can be picked up, dropped on and clicked, and tells what is in it
[...$('bar').children].forEach((el, i) => {
  draggable(el, {from: 'bar', slot: i});
  droppable(el, {to: 'bar', slot: i});
  el.tells = box => {
    const s = el.shown;
    if (!s) {
      add(box, 'p', 'Leer: zieh einen Zauber aus dem Zauberbuch (P) oder etwas aus dem Rucksack (B) hierher.', 'hint');
    } else if (s.item) {
      itemLines(box, s.item);
    } else {
      spellTip(box, s);
    }
  };
});

/**
 * Clicking a slot of the action bar.
 * @param {function(number)} fn
 */
export function onBarClick(fn) {
  [...$('bar').children].forEach((el, i) => (el.onclick = () => fn(i)));
}

/**
 * How many bag slots are free, on the bag button.
 * @param {number} n
 */
export function freeSlots(n) {
  setText($('micro').querySelector('[data-action=bag] b'), `${n}`);
}

/**
 * A bag slot: the item's icon and how many, in the colour of its quality.
 * @param {!Element} to
 * @param {?Array} s [id, count] or null
 * @return {!Element}
 */
function slot(to, s) {
  const el = add(to, 'div', s ? ITEMS[s[0]].icon : '', s ? `slot ${ITEMS[s[0]].quality}` : 'slot');
  if (s) {
    itemTip(el, s[0]);
    if (s[1] > 1) {
      add(el, 'small', `${s[1]}`);
    }
  }
  return el;
}

/**
 * The bag: its slots and the hero's money. Toggles.
 * @param {!Array<?Array>} bag
 * @param {number} copper
 * @param {boolean=} redraw Only draw it again if it is open.
 */
export function bag(bag, copper, redraw = false, use = null) {
  const el = redraw ? !$('bag').hidden && $('bag') : toggle('bag');
  if (!el) {
    return;
  }
  el.innerHTML = '';
  add(el, 'h2', 'Rucksack');
  const grid = add(el, 'div', '', 'slots');
  // four rows: bags bought make it wider, not taller
  grid.style.gridTemplateColumns = `repeat(${bag.length / 4}, 52px)`;
  bag.forEach((s, i) => {
    const box = slot(grid, s);
    droppable(box, {to: 'bag', slot: i});
    if (s) {
      itemTip(box, s[0], 'Klick: benutzen · ziehen: auf die Leiste, an den Körper, anders sortieren · aus dem Rucksack heraus: wegwerfen');
      draggable(box, {from: 'bag', slot: i, id: s[0]});
      if (use) {
        box.onclick = () => use(i);
      }
    }
  });
  money(add(el, 'p', '', 'purse'), copper);
}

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
 * The character window: worn gear, each slot a click to take it off, and
 * the hero's numbers. Toggles.
 * @param {!Object} c name, level, gear, rows [label, value]
 * @param {function(string)} off
 * @param {boolean=} redraw
 */
export function character(c, off, redraw = false) {
  const el = redraw ? !$('character').hidden && $('character') : toggle('character');
  if (!el) {
    return;
  }
  el.innerHTML = '';
  add(el, 'h2', `${c.name} · Stufe ${c.level}`);
  for (const [k, label] of SLOTS) {
    const id = c.gear[k];
    const row = add(el, 'button', '', `loot ${id ? ITEMS[id].quality : ''}`);
    add(row, 'span', id ? ITEMS[id].icon : '·', 'icon');
    add(row, 'span', id ? ITEMS[id].name : `(${label}: nichts)`);
    add(row, 'small', label);
    droppable(row, {to: 'gear', where: k});
    if (id) {
      itemTip(row, id, 'Klick oder in den Rucksack ziehen: ablegen');
      row.onclick = () => off(k);
      draggable(row, {from: 'gear', where: k, id});
    }
  }
  const table = add(el, 'div', '', 'statrows');
  for (const [k, v] of c.rows) {
    add(table, 'span', k);
    add(table, 'b', v);
  }
}

/**
 * The spellbook: every spell, how to cast it, and where to learn those not
 * yet known. A click on a known one casts it. Toggles.
 * @param {!Array<!Object>} list
 * @param {function(string, string)} cast
 * @param {boolean=} redraw Refresh the open book without toggling it.
 */
export function spellbook(list, cast, redraw = false) {
  const el = redraw ? $('spellbook') : toggle('spellbook');
  if (!el) {
    return;
  }
  el.innerHTML = '';
  add(el, 'h2', 'Zauberbuch');
  for (const sp of list) {
    const row = add(el, 'button', '', `loot ${sp.known ? 'common' : 'poor'}`);
    add(row, 'span', sp.icon, 'icon');
    const txt = add(row, 'span', '');
    add(txt, 'b', `${sp.name}${sp.known ? ` [${sp.key}]` : ''}`);
    const cost = sp.kind === 'skill' ? '' : ` ${sp.mana} Mana${sp.cast ? `, ${sp.cast} s` : ', sofort'}.`;
    add(txt, 'small', `${cost} ${sp.text}${sp.known ? '' : ` Lernen: ${sp.from.name}, ab Stufe ${sp.from.lvl}.`}`);
    if (sp.known) {
      row.onclick = () => cast(sp.kind, sp.id);
      row.tells = box => spellTip(box, sp, 'Klick: benutzen · auf die Aktionsleiste ziehen');
      draggable(row, {from: 'book', kind: sp.kind, id: sp.id});
    }
  }
}

/**
 * What a slain beast carries: its coins and things, each taken with a
 * click, or all at once.
 * @param {?Object} l name, copper, items (ids), or null to close
 * @param {function(number)} take Index into items, or -1 for the coins.
 * @param {function()} takeAll
 */
export function loot(l, take, takeAll) {
  const el = $('loot');
  if (!l) {
    el.hidden = true;
    return;
  }
  if (el.hidden) {
    closeWindows(true);
    el.hidden = false;
    sfx.play('open');
  }
  el.innerHTML = '';
  add(el, 'h2', l.name);
  if (l.copper) {
    const row = add(el, 'button', '', 'loot');
    money(row, l.copper);
    row.onclick = () => take(-1);
  }
  l.items.forEach((id, i) => {
    const row = add(el, 'button', '', `loot ${ITEMS[id].quality}`);
    add(row, 'span', ITEMS[id].icon, 'icon');
    add(row, 'span', ITEMS[id].name);
    itemTip(row, id, 'Klick: nehmen');
    row.onclick = () => take(i);
  });
  const all = add(el, 'button', 'Alles nehmen', 'all');
  all.onclick = takeAll;
  all.focus();
}

/**
 * A trader's window: what is in the bag and what each stack fetches. Junk
 * goes all at once.
 * @param {?Object} v name, bag, copper, or null to close
 * @param {function(number)} sellSlot
 * @param {function()} sellJunk
 */
export function vendor(v, sellSlot, sellJunk, buy) {
  const el = $('vendor');
  if (!v) {
    el.hidden = true;
    return;
  }
  if (el.hidden) {
    closeWindows(true);
    el.hidden = false;
    sfx.play('open');
  }
  el.innerHTML = '';
  add(el, 'h2', v.name);
  if (v.stock.length) {
    add(el, 'h3', 'Zu kaufen');
    for (const id of v.stock) {
      const it = ITEMS[id];
      const row = add(el, 'button', '', `loot ${it.quality}${it.lvl > v.level ? ' locked' : ''}`);
      add(row, 'span', it.icon, 'icon');
      add(row, 'span', it.name);
      money(row, buyPrice(id));
      itemTip(row, id, 'Klick: kaufen');
      row.onclick = () => buy(id);
    }
    add(el, 'h3', 'Verkaufen');
  }
  // a quest's things are not for sale
  const goods = v.bag.map((s, i) => [s, i]).filter(([s]) => s && ITEMS[s[0]].kind !== 'quest');
  if (!goods.length) {
    add(el, 'p', 'Dein Rucksack ist leer. Bring mir was, dann zahl ich auch.');
  }
  for (const [s, i] of goods) {
    const row = add(el, 'button', '', `loot ${ITEMS[s[0]].quality}`);
    add(row, 'span', ITEMS[s[0]].icon, 'icon');
    add(row, 'span', `${ITEMS[s[0]].name}${s[1] > 1 ? ` ×${s[1]}` : ''}`);
    money(row, ITEMS[s[0]].price * s[1]);
    itemTip(row, s[0], 'Klick: verkaufen');
    row.onclick = () => sellSlot(i);
  }
  if (goods.some(([s]) => ITEMS[s[0]].quality === 'poor')) {
    add(el, 'button', 'Allen Plunder verkaufen', 'all').onclick = sellJunk;
  }
  money(add(el, 'p', 'Dein Geld: ', 'purse'), v.copper);
}

/**
 * The inn's brewing: each recipe, the herbs it needs (and how many the hero
 * has) and its fee. Uses the trader's window.
 * @param {?Object} b name, copper, recipes [{make, needs, fee, have: [id, n, has]}], or null
 * @param {function(number)} make
 */
export function brew(b, make) {
  const el = $('vendor');
  if (!b) {
    el.hidden = true;
    return;
  }
  if (el.hidden) {
    closeWindows(true);
    el.hidden = false;
    sfx.play('open');
  }
  el.innerHTML = '';
  add(el, 'h2', `${b.name}: Tränke brauen`);
  b.recipes.forEach((r, i) => {
    const can = r.have.every(([, n, has]) => has >= n);
    const row = add(el, 'button', '', `loot ${can ? ITEMS[r.make].quality : 'poor'}`);
    add(row, 'span', ITEMS[r.make].icon, 'icon');
    const txt = add(row, 'span', '');
    add(txt, 'b', ITEMS[r.make].name);
    add(txt, 'small', ` aus ${r.have.map(([id, n, has]) => `${n}× ${ITEMS[id].name} (${has})`).join(', ')}`);
    money(row, r.fee);
    itemTip(row, r.make, 'Klick: brauen');
    row.onclick = () => make(i);
  });
  add(el, 'p', 'Kräuter und Pilze wachsen auf den Wiesen und im Wald rund ums Dorf.');
  money(add(el, 'p', 'Dein Geld: ', 'purse'), b.copper);
}
