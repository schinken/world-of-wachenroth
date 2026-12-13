import {coins} from '../loot.js';

export const $ = id => document.getElementById(id);

export const isOpen = id => !$(id).hidden;

// The frames, bars and plates are refreshed every frame; these only touch the
// page when something changed, so the browser does not lay it out again.

/**
 * @param {!Element} el
 * @param {string} text
 */
export function setText(el, text) {
  if (el.textContent !== text) {
    el.textContent = text;
  }
}

/**
 * @param {!Element} el
 * @param {string} name
 * @param {string} value
 */
export function setStyle(el, name, value) {
  if (el.style[name] !== value) {
    el.style[name] = value;
  }
}

/**
 * Adds an element with a text to another.
 * @param {!Element} to
 * @param {string} tag
 * @param {string} text
 * @param {string=} cls
 * @return {!Element}
 */
export function add(to, tag, text, cls = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  to.append(el);
  return el;
}

/**
 * Money in coins: gold, silver and copper, each only from the first one that
 * is not nought.
 * @param {!Element} to
 * @param {number} copper
 */
export function money(to, copper) {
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
