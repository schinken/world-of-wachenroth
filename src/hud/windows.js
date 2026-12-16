import * as sfx from '../audio/sfx.js';
import {$, add, money} from './elements.js';

// The windows a key opens; one at a time.
const WINDOWS = ['roster', 'questlog', 'who', 'settings', 'bag', 'loot', 'vendor', 'character', 'spellbook'];

/**
 * Closes whichever window is open.
 * @return {boolean} Whether one was.
 */
export function closeWindows(keepBag = false) {
  const open = WINDOWS.filter(id => !$(id).hidden && !(keepBag && id === 'bag'));
  open.forEach(id => ($(id).hidden = true));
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
export function toggle(id) {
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
 * Toggle the online list or refresh it after a change in membership or progress.
 * @param {?Array<{name: string, level: number, guild: string}>} list The
 *     hero first; null while playing alone.
 * @param {boolean=} redraw
 */
export function who(list, redraw = false) {
  const el = redraw ? $('who') : toggle('who');
  if (!el) {
    return;
  }
  el.innerHTML = '';
  add(el, 'h2', list ? `Online (${list.length})` : 'Nicht online');
  if (!list) {
    add(el, 'p', 'Du spielst lokal. Mit „Beitreten“ auf dem Titelbild kommst du auf den Server, wenn er läuft.');
  }
  for (const p of list || []) {
    add(el, 'div', `${p.name} · Stufe ${p.level}${p.guild ? ` · <${p.guild}>` : ''}`, 'member');
  }
}
