import * as sfx from '../audio/sfx.js';
import {$, add} from './elements.js';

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
