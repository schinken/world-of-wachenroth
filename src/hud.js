/**
 * @fileoverview The screen around the world: unit frames, the action bar,
 * the quest tracker, the minimap, name plates, combat text and dialogs.
 */

import * as sfx from './sfx.js';
import {ground, onGround, PX} from './world.js';

const $ = id => document.getElementById(id);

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

/**
 * Shows the cooldowns and what can be used on the action bar.
 * @param {!Array<{left: number, total: number, ok: boolean}>} slots
 */
export function actions(slots) {
  slots.forEach((s, i) => {
    const el = $('bar').children[i];
    const cd = s.left > 0 ? `${Math.round((360 * s.left) / s.total)}deg` : '0deg';
    if (el.style.getPropertyValue('--cd') !== cd) {
      el.style.setProperty('--cd', cd);
    }
    el.classList.toggle('off', !s.ok);
    el.classList.toggle('on', !!s.active);
  });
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

/**
 * The quest dialog on parchment.
 * @param {?Object} d title, text, goal, xp and buttons [{label, act}], or
 *     null to close
 */
export function dialog(d) {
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
export function cast(c) {
  const el = $('cast');
  if (el.hidden !== !c) {
    el.hidden = !c;
  }
  if (c) {
    setStyle(el.firstElementChild, 'width', `${+((100 * c.t) / c.total).toFixed(1)}%`);
    setText(el.lastElementChild, c.label);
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
    mg.fillStyle = p.mark === 'player' ? '#6ab8ff' : p.mark === 'busy' ? '#b0b0b0' : p.mark ? '#ffd200' : '#7fdc4a';
    const sign = p.mark === 'take' ? '!' : ['', 'item', 'player'].includes(p.mark) ? '•' : '?';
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

/**
 * The guild window: members, their rank, and where they are. Toggles.
 * @param {?Object} guild name and members [name, rank], or null if the hero
 *     is in no guild.
 */
export function roster(guild) {
  const el = $('roster');
  if (!el.hidden) {
    el.hidden = true;
    return;
  }
  el.innerHTML = '';
  const h = document.createElement('h2');
  h.textContent = guild ? `<${guild.name}>` : 'Keine Gilde';
  el.append(h);
  if (!guild) {
    const p = document.createElement('p');
    p.textContent = 'Pasi im Schwallclub nimmt neue Mitglieder auf.';
    el.append(p);
  }
  const places = ['Schwallclub', 'Grüner Baum', 'Marktschänke', 'Röckelein', 'Rathaus', 'Steigerwald'];
  for (const [name, rank] of guild ? guild.members : []) {
    const row = document.createElement('div');
    row.className = 'member';
    row.textContent = `${name} · ${rank} · ${places[(Math.random() * places.length) | 0]}`;
    el.append(row);
  }
  el.hidden = false;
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
