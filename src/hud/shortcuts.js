import {$, add, setText} from './elements.js';
import {draggable, droppable} from './pointer.js';
import {itemLines, spellTip} from './tooltips.js';
import {toggle} from './windows.js';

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
