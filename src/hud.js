/**
 * @fileoverview The screen around the world: unit frames, the action bar,
 * the quest tracker, the minimap, name plates, combat text and dialogs.
 */

import * as binds from './binds.js';
import {DAY_MINUTES} from './daylight.js';
import {ITEMS, SLOTS, STATS, buyPrice, coins} from './loot.js';
import * as sfx from './sfx.js';
import {ground, onGround, PX} from './world.js';

const $ = id => document.getElementById(id);

export const isOpen = id => !$(id).hidden;

// The frames, bars and plates are refreshed every frame; these only touch the
// page when something changed, so the browser does not lay it out again.

/**
 * @param {!Element} el
 * @param {string} text
 */
function setText(el, text) {
  if (el.textContent !== text) {
    el.textContent = text;
  }
}

/**
 * @param {!Element} el
 * @param {string} name
 * @param {string} value
 */
function setStyle(el, name, value) {
  if (el.style[name] !== value) {
    el.style[name] = value;
  }
}

/**
 * Fills a unit frame: name, level, health and rage.
 * @param {string} id 'unit' or 'target'
 * @param {?Object} u name, level, hp, maxHp, rage (optional), kind
 */
export function frame(id, u) {
  const el = $(id);
  if (el.hidden !== !u) {
    el.hidden = !u;
  }
  if (!u) {
    return;
  }
  const cls = `frame ${u.hostile ? 'hostile' : 'friendly'} ${u.elite ? 'elite' : ''}`;
  if (el.className !== cls) {
    el.className = cls;
  }
  setText(el.querySelector('.name'), u.name);
  const guild = el.querySelector('.guild');
  if (guild) {
    setText(guild, u.guild ? `<${u.guild}>` : '');
  }
  setText(el.querySelector('.lvl'), u.elite ? `${u.level}+` : `${u.level}`);
  setText(el.querySelector('.portrait'), u.icon);
  bar(el.querySelector('.hp'), u.hp, u.maxHp);
  const rage = el.querySelector('.rage');
  if (rage.hidden !== (u.rage === undefined)) {
    rage.hidden = u.rage === undefined;
  }
  if (u.rage !== undefined) {
    bar(rage, u.rage, 100);
  }
  const mana = el.querySelector('.mana');
  if (mana) {
    bar(mana, u.mana, Math.round(u.maxMana));
  }
}

/**
 * Sets a bar's fill and number.
 * @param {!Element} el
 * @param {number} v
 * @param {number} max
 */
function bar(el, v, max) {
  setStyle(el.firstElementChild, 'width', `${+((100 * Math.max(0, v)) / max).toFixed(1)}%`);
  setText(el.lastElementChild, `${Math.max(0, Math.ceil(v))} / ${max}`);
}

/**
 * The purple experience bar along the bottom.
 * @param {number} xp
 * @param {number} need
 * @param {number} level
 */
export function xp(xp, need, level) {
  bar($('xp'), xp, need);
  setText($('xp').lastElementChild, `Stufe ${level} · ${xp} / ${need} EP`);
}

// ------------------------------------------------------- drag and drop

// What is being dragged: from the action bar {from: 'bar', slot}, the bag
// {from: 'bag', slot, id}, the character {from: 'gear', where, id}, or the
// spellbook {from: 'book', kind, id}. The game says what a drop does.
let dragging = null;
let onDrop = () => {};

/**
 * Tells the HUD what to do when something is dropped.
 * @param {function(!Object, ?Object)} fn Gets what was dragged and where it
 *     went ({to: 'bar', slot}, {to: 'bag', slot}, {to: 'gear', where}), or
 *     null for nowhere.
 */
export function onDropped(fn) {
  onDrop = fn;
}

/**
 * Lets an element be picked up.
 * @param {!Element} el
 * @param {!Object} what
 */
function draggable(el, what) {
  el.draggable = true;
  el.ondragstart = e => {
    dragging = what;
    e.dataTransfer.setData('text/plain', '');
    e.dataTransfer.effectAllowed = 'move';
  };
  el.ondragend = e => {
    // dropped where nothing takes it
    if (dragging && e.dataTransfer.dropEffect === 'none') {
      onDrop(dragging, null);
    }
    dragging = null;
  };
}

/**
 * Lets things be dropped on an element.
 * @param {!Element} el
 * @param {!Object} where
 */
function droppable(el, where) {
  el.ondragover = e => {
    if (dragging) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    }
  };
  el.ondrop = e => {
    e.preventDefault();
    const what = dragging;
    dragging = null;
    if (what) {
      onDrop(what, where);
    }
  };
}

// ------------------------------------------------------------ tooltips

// Whatever the mouse is over tells about itself in a box by the pointer, as
// in the old game: an element's `tells` fills the box (`tip` is taken: the
// page's #tip is window.tip).
const tipBox = $('tooltip');
let tipOf = null;

/**
 * Shows the box of what the mouse moved onto beside the pointer; a click or
 * a drag puts it away, so it never tells of what is no longer there.
 * @param {!Event} e
 */
function hover(e) {
  const el = (e.type === 'mousemove' && !dragging && e.composedPath().find(n => n.tells)) || null;
  if (el !== tipOf) {
    tipOf = el;
    tipBox.hidden = !el;
    tipBox.innerHTML = '';
    el?.tells(tipBox);
  }
  if (!el) {
    return;
  }
  // above the pointer, or below it where there is no room; never off the page
  const {width, height} = tipBox.getBoundingClientRect();
  const top = e.clientY - height - 14;
  tipBox.style.left = `${Math.max(4, Math.min(e.clientX + 14, innerWidth - width - 4))}px`;
  tipBox.style.top = `${top < 4 ? Math.min(e.clientY + 22, innerHeight - height - 4) : top}px`;
}
for (const type of ['mousemove', 'mousedown', 'dragstart', 'keydown']) {
  addEventListener(type, hover, true);
}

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

// Menu buttons invoke the same actions as shortcuts without generating
// key events that can be mistaken for a new binding in settings.
export function onMenuClick(fn) {
  for (const el of $('micro').children) {
    const {action} = el.dataset;
    el.addEventListener('mousedown', e => e.preventDefault());
    el.onclick = action === 'settings' ? settings : () => fn(action);
  }
}

$('gear').addEventListener('mousedown', e => e.preventDefault());
$('gear').addEventListener('click', settings);

/**
 * How many bag slots are free, on the bag button.
 * @param {number} n
 */
export function freeSlots(n) {
  setText($('micro').querySelector('[data-action=bag] b'), `${n}`);
}

/**
 * The buffs on the hero, under their frame: icon and seconds left.
 * @param {!Array<{icon: string, name: string, left: number}>} list
 */
export function buffs(list) {
  const el = $('buffs');
  const text = list.map(b => `${b.icon} ${Math.ceil(b.left)}`).join('  ');
  setText(el, text);
  el.title = list.map(b => b.name).join(', ');
}

let tipsBack = null;

/**
 * A tip on parchment, with a button that turns tips off for good.
 * @param {?string} text Or null to close.
 * @param {function()=} off
 */
export function tip(text, off) {
  const el = $('tip');
  el.hidden = !text;
  if (!text) {
    return;
  }
  el.innerHTML = '';
  add(el, 'b', 'Tipp');
  add(el, 'p', text);
  const row = add(el, 'div', '', 'buttons');
  add(row, 'button', 'Verstanden').onclick = () => (el.hidden = true);
  add(row, 'button', 'Keine Tipps mehr', 'plain').onclick = () => {
    el.hidden = true;
    off();
  };
  sfx.play('open');
}

/**
 * What the settings offer to bring the tips back.
 * @param {function()} fn
 */
export function onTipsBack(fn) {
  tipsBack = fn;
}

/**
 * A line in the chat box.
 * @param {string} text
 * @param {string=} kind 'quest', 'xp', 'combat', 'system'
 */
export function log(text, kind = 'system') {
  if (kind === 'say' || kind === 'guild') {
    sfx.play('chat');
  }
  const line = document.createElement('div');
  line.className = kind;
  line.textContent = text;
  const chat = $('chat');
  chat.append(line);
  while (chat.children.length > 40) {
    chat.firstChild.remove();
  }
  chat.scrollTop = chat.scrollHeight;
}

/**
 * Opens or closes the chat line over the chat box.
 * @param {boolean} show
 */
export function typing(show) {
  const el = $('say');
  el.hidden = !show;
  if (show) {
    el.focus();
    return;
  }
  el.value = '';
  el.blur();
}

let warnTimer = 0;
/**
 * Yellow or red text in the middle of the screen, like "Zu weit entfernt".
 * @param {string} text
 * @param {boolean=} error
 */
export function warn(text, error = false) {
  if (error) {
    sfx.play('error');
  }
  const el = $('warn');
  el.textContent = text;
  el.className = error ? 'error show' : 'show';
  clearTimeout(warnTimer);
  warnTimer = setTimeout(() => (el.className = ''), 2200);
}

/**
 * Big golden words: a zone name or a new level.
 * @param {string} text
 * @param {string=} sub
 */
export function banner(text, sub = '') {
  const el = $('banner');
  el.innerHTML = '';
  const big = document.createElement('b');
  big.textContent = text;
  const small = document.createElement('span');
  small.textContent = sub;
  el.append(big, small);
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

/**
 * A number or word that floats up from a spot on the screen.
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {string} kind 'hit', 'crit', 'hurt', 'heal', 'xp'
 */
export function float(x, y, text, kind) {
  const el = document.createElement('div');
  el.className = `float ${kind}`;
  el.textContent = text;
  el.style.left = `${x + (Math.random() - 0.5) * 40}px`;
  el.style.top = `${y}px`;
  $('plates').append(el);
  setTimeout(() => el.remove(), 1300);
}

/**
 * A name plate over somebody's head.
 * @param {string} name
 * @param {string} kind 'npc', 'hostile', 'item'
 * @param {string=} title
 * @return {!Element}
 */
export function plate(name, kind, title = '') {
  const el = document.createElement('div');
  el.className = `plate ${kind}`;
  el.innerHTML = '<i class="mark"></i><b></b><small></small><div class="hp"><i></i></div>';
  el.querySelector('b').textContent = name;
  el.querySelector('small').textContent = title ? `<${title}>` : '';
  $('plates').append(el);
  return el;
}

/**
 * Puts a name plate on the screen, or hides it.
 * @param {!Element} el
 * @param {?Array<number>} at Screen x, y, or null to hide.
 * @param {!Object=} o mark ('take', 'ready', 'busy'), hp fraction, selected,
 *     tapped (another player owns the kill)
 */
export function place(el, at, o = {}) {
  if (!at) {
    setStyle(el, 'display', 'none');
    return;
  }
  setStyle(el, 'display', '');
  el.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
  if (el.dataset.mark !== (o.mark || '')) {
    el.dataset.mark = o.mark || '';
  }
  el.classList.toggle('selected', !!o.selected);
  el.classList.toggle('tapped', !!o.tapped);
  el.classList.toggle('hurt', o.hp !== undefined && o.hp < 1);
  if (o.hp !== undefined) {
    setStyle(el.querySelector('.hp i'), 'width', `${+(o.hp * 100).toFixed(1)}%`);
  }
}

/**
 * The quests under way, on the right side of the screen.
 * @param {!Array<{title: string, line: string, ready: boolean}>} list
 */
export function tracker(list) {
  const el = $('tracker');
  el.innerHTML = list.length ? '<h3>Quests</h3>' : '';
  for (const q of list) {
    const box = document.createElement('div');
    box.className = q.ready ? 'ready' : '';
    const title = document.createElement('b');
    title.textContent = q.title;
    const line = document.createElement('span');
    line.textContent = q.line;
    box.append(title, line);
    el.append(box);
  }
}

// Only conversations close when the player walks away from the speaker.
export let dialogSpeaker = null;

/**
 * The parchment dialog, optionally tied to a speaker.
 * @param {?Object} d title, text, goal, xp and buttons [{label, act}], or
 *     null to close
 */
export function dialog(d) {
  dialogSpeaker = d?.speaker ?? null;
  const el = $('dialog');
  if (el.hidden === !!d) {
    sfx.play(d ? 'open' : 'close');
  }
  el.hidden = !d;
  if (!d) {
    return;
  }
  el.innerHTML = '';
  const h = document.createElement('h2');
  h.textContent = d.title;
  const p = document.createElement('p');
  p.textContent = d.text;
  el.append(h, p);
  if (d.goal) {
    const h3 = document.createElement('h3');
    h3.textContent = 'Ziel';
    const g = document.createElement('p');
    g.textContent = d.goal;
    el.append(h3, g);
  }
  if (d.xp) {
    const h3 = document.createElement('h3');
    h3.textContent = 'Belohnung';
    const g = document.createElement('p');
    g.textContent = `${d.xp} Erfahrung`;
    if (d.copper) {
      g.append(' und ');
      money(g, d.copper);
    }
    el.append(h3, g);
  }
  const row = document.createElement('div');
  row.className = 'buttons';
  for (const b of d.buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    btn.onclick = () => (b.act ? b.act() : dialog(null));
    row.append(btn);
  }
  el.append(row);
  row.firstChild.focus();
}

/**
 * The cast bar while gathering or bandaging.
 * @param {?Object} c label, t (seconds done), total
 */
let casting = null;
let castEnd = 0;

export function cast(c) {
  const el = $('cast');
  const now = performance.now();
  if (c) {
    casting = c;
    castEnd = 0;
    el.className = 'bar';
    el.hidden = false;
    setStyle(el.firstElementChild, 'width', `${+((100 * c.t) / c.total).toFixed(1)}%`);
    setText(el.lastElementChild, c.label);
    return;
  }
  if (casting) {
    // it ended: green if it went through, red if it was broken off
    const done = casting.t >= casting.total - 0.08;
    el.className = `bar ${done ? 'done' : 'broken'}`;
    setStyle(el.firstElementChild, 'width', '100%');
    setText(el.lastElementChild, done ? casting.label : 'Unterbrochen');
    casting = null;
    castEnd = now;
  }
  if (castEnd && now - castEnd > 600) {
    castEnd = 0;
    el.hidden = true;
  }
}

/**
 * The death screen.
 * @param {boolean} show
 */
export function dead(show) {
  $('dead').hidden = !show;
}

const mini = $('minimap').querySelector('canvas');
const mg = mini.getContext('2d');
let drawn = '';
// How many metres the map shows across.
let span = 260;

/**
 * Switches between the round map in the corner and a big one that shows
 * more of the land.
 */
export function bigMap() {
  const big = $('minimap').classList.toggle('big');
  mini.width = mini.height = big ? 520 : 170;
  span = big ? 1200 : 260;
  drawn = '';
}
/**
 * The round map in the corner: the painted ground around you, north up,
 * with quest givers, the things a quest wants, the other players and your
 * arrow.
 * @param {number} x
 * @param {number} y
 * @param {number} face Your heading, in the scene's turn.
 * @param {!Array<{x: number, y: number, mark: string}>} pins `mark` is a
 *     quest giver's mark ('' for none), 'item' or 'player'.
 */
export function minimap(x, y, face, pins) {
  const key = `${x.toFixed(1)} ${y.toFixed(1)} ${face.toFixed(2)} ${pins.map(p => `${p.mark}${p.x.toFixed(0)},${p.y.toFixed(0)}`).join()}`;
  if (key === drawn) {
    return;
  }
  drawn = key;
  const size = mini.width;
  const [gx, gy] = onGround(x, y);
  const s = span * PX;
  // past the edge of the land there is nothing to draw
  mg.fillStyle = '#241a12';
  mg.fillRect(0, 0, size, size);
  mg.drawImage(ground, gx - s / 2, gy - s / 2, s, s, 0, 0, size, size);
  const k = size / span;
  mg.font = 'bold 18px Georgia, serif';
  mg.textAlign = 'center';
  mg.textBaseline = 'middle';
  for (const p of pins) {
    let px = size / 2 + (p.x - x) * k;
    let py = size / 2 + (p.y - y) * k;
    const d = Math.hypot(px - size / 2, py - size / 2);
    const max = size / 2 - 10;
    if (d > max) {
      px = size / 2 + ((px - size / 2) * max) / d;
      py = size / 2 + ((py - size / 2) * max) / d;
    }
    mg.lineWidth = 3;
    mg.strokeStyle = '#000';
    mg.fillStyle = PIN[p.mark] || (p.mark ? '#ffd200' : '#7fdc4a');
    const sign = p.mark === 'take' ? '!' : ['', 'item', 'player', 'kraut', 'pilz'].includes(p.mark) ? '•' : '?';
    mg.strokeText(sign, px, py);
    mg.fillText(sign, px, py);
  }
  mg.save();
  mg.translate(size / 2, size / 2);
  mg.rotate(-face + Math.PI);
  mg.beginPath();
  mg.moveTo(0, -9);
  mg.lineTo(6, 7);
  mg.lineTo(0, 3);
  mg.lineTo(-6, 7);
  mg.closePath();
  mg.fillStyle = '#ffe27a';
  mg.strokeStyle = '#000';
  mg.lineWidth = 1.5;
  mg.fill();
  mg.stroke();
  mg.restore();
}

// ---------------------------------------------------------------- windows

// The windows a key opens; one at a time.
const WINDOWS = ['roster', 'questlog', 'who', 'settings', 'bag', 'loot', 'vendor', 'character', 'spellbook'];
// The action waiting for its new key in the settings, if any.
let waiting = null;

// The colour of a pin on the minimap that is not a quest sign.
const PIN = {player: '#6ab8ff', busy: '#b0b0b0', kraut: '#9aff4a', pilz: '#d0884a'};

/**
 * Closes whichever window is open.
 * @return {boolean} Whether one was.
 */
function closeWindows(keepBag = false) {
  const open = WINDOWS.filter(id => !$(id).hidden && !(keepBag && id === 'bag'));
  open.forEach(id => ($(id).hidden = true));
  waiting = null;
  return open.length > 0;
}

// Escape dismisses the conversation before closing any open windows.
export function dismiss() {
  if (!$('dialog').hidden) {
    dialog(null);
    return true;
  }
  return closeWindows();
}

/**
 * Opens a window, empty, in place of any other; closes it if it was open.
 * The bag stays open beside the others, as in the old game.
 * @param {string} id
 * @return {?Element} The window, if it is open now.
 */
function toggle(id) {
  const el = $(id);
  const was = !el.hidden;
  if (id !== 'bag') {
    closeWindows(true);
  }
  if (was) {
    el.hidden = true;
    return null;
  }
  el.innerHTML = '';
  el.hidden = false;
  return el;
}

/**
 * Adds an element with a text to another.
 * @param {!Element} to
 * @param {string} tag
 * @param {string} text
 * @param {string=} cls
 * @return {!Element}
 */
function add(to, tag, text, cls = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  to.append(el);
  return el;
}

/**
 * The guild window: members, their rank, and where they are. Toggles.
 * @param {?Object} guild name and members [name, rank], or null if the hero
 *     is in no guild.
 */
export function roster(guild) {
  const el = toggle('roster');
  if (!el) {
    return;
  }
  add(el, 'h2', guild ? `<${guild.name}>` : 'Keine Gilde', 'guild');
  if (!guild) {
    add(el, 'p', 'Pasi im Schwallclub nimmt neue Mitglieder auf.');
  }
  const places = ['Schwallclub', 'Grüner Baum', 'Marktschänke', 'Röckelein', 'Rathaus', 'Steigerwald'];
  for (const [name, rank] of guild ? guild.members : []) {
    add(el, 'div', `${name} · ${rank} · ${places[(Math.random() * places.length) | 0]}`, 'member');
  }
}

/**
 * The quest log: what is under way, with its story, and what is done.
 * Toggles; with `redraw` it only brings an open log up to date.
 * @param {!Array<{title: string, text: string, line: string, ready: boolean, xp: number}>} active
 * @param {!Array<string>} done Titles.
 * @param {boolean=} redraw
 */
export function questLog(active, done, redraw = false) {
  const el = redraw ? !$('questlog').hidden && $('questlog') : toggle('questlog');
  if (!el) {
    return;
  }
  el.innerHTML = '';
  add(el, 'h2', 'Questlog');
  if (!active.length) {
    add(el, 'p', 'Keine Quest angenommen. Wer ein gelbes ! über dem Kopf trägt, hat Arbeit für dich.');
  }
  for (const q of active) {
    add(el, 'h3', q.title);
    add(el, 'p', q.text);
    add(el, 'p', `${q.line} · Belohnung: ${q.xp} EP`, q.ready ? 'goal ready' : 'goal');
  }
  if (done.length) {
    add(el, 'h3', 'Abgeschlossen');
    add(el, 'p', done.join(' · '), 'done');
  }
}

/**
 * Money in coins: gold, silver and copper, each only from the first one that
 * is not nought.
 * @param {!Element} to
 * @param {number} copper
 */
function money(to, copper) {
  const box = add(to, 'span', '', 'money');
  const {g, s, c} = coins(copper);
  for (const [n, cls] of [
    [g, 'gold'],
    [s, 'silver'],
    [c, 'copper'],
  ]) {
    if (n || cls === 'copper' || box.childElementCount) {
      add(box, 'span', `${n}`, cls);
    }
  }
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

/**
 * Who is on the server, as it is when the window opens. Toggles.
 * @param {?Array<{name: string, level: number, guild: string}>} list The
 *     hero first; null while playing alone.
 */
export function who(list) {
  const el = toggle('who');
  if (!el) {
    return;
  }
  add(el, 'h2', list ? `Online (${list.length})` : 'Nicht online');
  if (!list) {
    add(el, 'p', 'Du spielst lokal. Mit „Beitreten“ auf dem Titelbild kommst du auf den Server, wenn er läuft.');
  }
  for (const p of list || []) {
    add(el, 'div', `${p.name} · Stufe ${p.level}${p.guild ? ` · <${p.guild}>` : ''}`, 'member');
  }
}

/**
 * Writes the keys as they are set: on the action bar and under the title.
 */
export function keyLabels() {
  const k = id => binds.label(binds.code(id));
  [...$('bar').children].forEach((el, i) => (el.querySelector('kbd').textContent = k(`slot${i + 1}`)));
  for (const el of $('micro').children) {
    const key = el.dataset.action === 'settings' ? 'Esc' : k(el.dataset.action);
    el.title = `${el.dataset.name} (${key})`;
  }
  $('hints').textContent =
    `${k('forward')} ${k('back')} laufen · ${k('turnLeft')} ${k('turnRight')} drehen · ${k('left')} ${k('right')} seitwärts · links ziehen: Kamera · rechts ziehen: lenken · beide Maustasten: laufen · ${k('autorun')}: automatisch laufen · ` +
    `Klick: Ziel wählen · Rechtsklick: angreifen, reden, sammeln · ${k('slot1')} bis ${k('slot12')}: Aktionsleiste · ` +
    `${k('target')}: nächstes Ziel · ${k('interact')}: reden/sammeln/einsteigen · ${k('map')}: Karte · ` +
    `${k('quests')}: Questlog · ${k('bag')}: Rucksack · ${k('character')}: Charakter · ${k('spellbook')}: Zauberbuch · ${k('jump')}: springen · Esc: Einstellungen und alle Tasten`;
}
keyLabels();

// Frames a second at most: 30 spares a laptop's battery and fan, 0 is as
// many as the screen shows. Remembered in this browser.
const FPS_KEY = 'wow-fps';
let fps = 60;
try {
  const n = Number(localStorage.getItem(FPS_KEY) ?? 60);
  fps = [0, 30, 60].includes(n) ? n : 60;
} catch {
  // no storage: the default
}
/** @return {number} The most frames a second, 0 for no limit. */
export const fpsCap = () => fps;

const SCALE_KEY = 'wow-render-scale';
const SCALES = [
  [0, 'Automatisch'],
  [0.75, '75 %'],
  [1, '100 %'],
  [1.5, '150 %'],
];
let scale = 0;
try {
  const saved = Number(localStorage.getItem(SCALE_KEY));
  if (SCALES.some(([value]) => value === saved)) {
    scale = saved;
  }
} catch {
  // no storage: use automatic scaling
}
/** @return {number} Render pixels per CSS pixel, 0 for automatic scaling. */
export const renderScale = () => scale;

/**
 * Fills the settings with graphics options and key bindings.
 * @param {!Element} el
 */
function drawSettings(el) {
  el.innerHTML = '';
  add(el, 'h2', 'Einstellungen');
  add(el, 'h3', 'Grafik');
  add(el, 'p', 'Weniger Bilder pro Sekunde schonen Akku und Lüfter, gerade am Laptop.');
  const row = add(el, 'div', 'Bilder pro Sekunde', 'key');
  const choices = add(row, 'span');
  for (const [n, text] of [
    [30, '30'],
    [60, '60'],
    [0, 'unbegrenzt'],
  ]) {
    add(choices, 'button', text, n === fps ? 'on' : '').onclick = () => {
      fps = n;
      try {
        localStorage.setItem(FPS_KEY, String(n));
      } catch {
        // private window: for this visit only
      }
      drawSettings(el);
    };
  }
  const scaleRow = add(el, 'div', '3D-Auflösung', 'key');
  const scaleChoices = add(scaleRow, 'span');
  for (const [value, text] of SCALES) {
    const button = add(scaleChoices, 'button', text, value === scale ? 'on' : '');
    button.setAttribute('aria-pressed', String(value === scale));
    button.onclick = () => {
      scale = value;
      try {
        localStorage.setItem(SCALE_KEY, String(value));
      } catch {
        // private window: for this visit only
      }
      drawSettings(el);
    };
  }
  add(el, 'h3', 'Tasten');
  add(el, 'p', 'Klick auf eine Taste und drück die neue. Esc bricht ab. Hatte die neue Taste schon eine Aufgabe, tauschen die beiden.');
  for (const [id, text] of binds.ACTIONS) {
    const row = add(el, 'div', text, 'key');
    add(row, 'button', waiting === id ? 'Taste drücken …' : binds.label(binds.code(id)), waiting === id ? 'waiting' : '').onclick = () => {
      waiting = id;
      drawSettings(el);
    };
  }
  add(el, 'button', 'Alle Tasten zurücksetzen', 'plain').onclick = () => {
    binds.reset();
    waiting = null;
    drawSettings(el);
    keyLabels();
  };
  if (tipsBack) {
    add(el, 'button', 'Tipps wieder anzeigen', 'plain').onclick = () => {
      tipsBack();
      add(el, 'p', 'Die Tipps kommen wieder.');
    };
  }
  add(el, 'h3', 'Fest belegt');
  for (const line of [
    'Linke Maustaste ziehen: Kamera um den Helden drehen.',
    'Rechte Maustaste ziehen: Held und Kamera drehen; dabei gehen A und D seitwärts.',
    'Beide Maustasten: vorwärts laufen und mit der Maus lenken. Maustaste 4: automatisch laufen.',
    'Mausrad: Kamera näher oder weiter.',
    'Klick: Ziel wählen. Rechtsklick: angreifen, reden, sammeln, plündern.',
    'Pfeiltasten: ↑ ↓ laufen, ← → drehen.',
    'Enter: chatten (nur auf dem Server).',
    'Esc: Fenster schließen, Ziel abwählen, sonst dieses Menü.',
  ]) {
    add(el, 'p', line);
  }
  add(el, 'h3', 'Sonstiges');
  for (const line of [
    'Lautstärke: der Lautsprecher 🔊 an der Minikarte.',
    `Tageszeit: ein Tag im Spiel dauert ${DAY_MINUTES} Minuten, für alle Spieler gleich.`,
    'Spielstand: liegt in diesem Browser (Name, Stufe, Erfahrung, Ort, Quests) und wird laufend gespeichert. ' +
      'Ein anderer Browser oder ein anderes Gerät fängt neu an; auf dem Server liegt nichts davon.',
  ]) {
    add(el, 'p', line);
  }
}

/** The settings window. Toggles. */
export function settings() {
  const el = toggle('settings');
  if (el) {
    drawSettings(el);
  }
}

// The next key pressed is the new one of the action that waits; nobody else
// hears of it.
addEventListener(
  'keydown',
  e => {
    if (!waiting) {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    binds.bind(waiting, binds.codeOf(e));
    waiting = null;
    drawSettings($('settings'));
    keyLabels();
  },
  true,
);
// a clicked button does not keep the keyboard, so Space still jumps; one
// that can be dragged must not be held, or it never starts to move
for (const id of WINDOWS) {
  $(id).addEventListener('mousedown', e => {
    const btn = e.target.closest('button');
    if (btn && !btn.draggable) {
      e.preventDefault();
    }
  });
  // after a drag the keyboard goes back to the game
  $(id).addEventListener('dragend', () => document.activeElement?.blur());
}

/**
 * The speaker button by the minimap opens sliders for everything, music,
 * the world around and the effects. Neither keeps the keyboard, so Space still jumps.
 * @param {function(string): number} get Where a kind's slider stands, 0..1.
 * @param {function(string, number)} set
 */
export function volumePanel(get, set) {
  const panel = $('volume');
  const button = $('music');
  const icon = () => (button.textContent = get('all') > 0 && ['music', 'ambient', 'sfx'].some(k => get(k) > 0) ? '🔊' : '🔇');
  for (const input of panel.querySelectorAll('input')) {
    input.value = Math.round(get(input.dataset.kind) * 100);
    input.addEventListener('input', () => {
      set(input.dataset.kind, input.value / 100);
      icon();
    });
    input.addEventListener('pointerup', () => input.blur());
  }
  button.addEventListener('mousedown', e => e.preventDefault());
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    button.blur();
  });
  icon();
}
