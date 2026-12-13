import {ITEMS, SLOTS, buyPrice} from '../loot.js';
import * as sfx from '../audio/sfx.js';
import {$, add, money, setText} from './elements.js';
import {draggable, droppable} from './pointer.js';
import {itemTip} from './tooltips.js';
import {closeWindows, toggle} from './windows.js';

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

// Loot, trading and brewing redraw in place and leave the bag open alongside them.
function itemWindow(id, data) {
  const el = $(id);
  if (!data) {
    el.hidden = true;
    return null;
  }
  if (el.hidden) {
    closeWindows(true);
    el.hidden = false;
    sfx.play('open');
  }
  el.innerHTML = '';
  return el;
}

/**
 * What a slain beast carries: its coins and things, each taken with a
 * click, or all at once.
 * @param {?Object} drop name, copper, items (ids), or null to close
 * @param {function(number)} take Index into items, or -1 for the coins.
 * @param {function()} takeAll
 */
export function loot(drop, take, takeAll) {
  const el = itemWindow('loot', drop);
  if (!el) {
    return;
  }
  add(el, 'h2', drop.name);
  if (drop.copper) {
    const row = add(el, 'button', '', 'loot');
    money(row, drop.copper);
    row.onclick = () => take(-1);
  }
  drop.items.forEach((id, i) => {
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
 * @param {?Object} shop name, bag, copper, or null to close
 * @param {function(number)} sellSlot
 * @param {function()} sellJunk
 */
export function vendor(shop, sellSlot, sellJunk, buy) {
  const el = itemWindow('vendor', shop);
  if (!el) {
    return;
  }
  add(el, 'h2', shop.name);
  if (shop.stock.length) {
    add(el, 'h3', 'Zu kaufen');
    for (const id of shop.stock) {
      const it = ITEMS[id];
      const row = add(el, 'button', '', `loot ${it.quality}${it.lvl > shop.level ? ' locked' : ''}`);
      add(row, 'span', it.icon, 'icon');
      add(row, 'span', it.name);
      money(row, buyPrice(id));
      itemTip(row, id, 'Klick: kaufen');
      row.onclick = () => buy(id);
    }
    add(el, 'h3', 'Verkaufen');
  }
  // a quest's things are not for sale
  const goods = shop.bag.map((s, i) => [s, i]).filter(([s]) => s && ITEMS[s[0]].kind !== 'quest');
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
  money(add(el, 'p', 'Dein Geld: ', 'purse'), shop.copper);
}

/**
 * The inn's brewing: each recipe, the herbs it needs (and how many the hero
 * has) and its fee. Uses the trader's window.
 * @param {?Object} brewing name, copper, recipes [{make, needs, fee, have: [id, n, has]}], or null
 * @param {function(number)} make
 */
export function brew(brewing, make) {
  const el = itemWindow('vendor', brewing);
  if (!el) {
    return;
  }
  add(el, 'h2', `${brewing.name}: Tränke brauen`);
  brewing.recipes.forEach((r, i) => {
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
  money(add(el, 'p', 'Dein Geld: ', 'purse'), brewing.copper);
}
