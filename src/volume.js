/**
 * @fileoverview How loud music, the world around and the effects play, each
 * 0..1, set with the sliders behind the speaker button and remembered.
 */

const KEY = 'wow-volume';
// Quiet by default: background, not foreground.
const LEVEL = {music: 0.35, ambient: 0.5, sfx: 0.6};
const listeners = [];

try {
  Object.assign(LEVEL, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  // no storage or nothing saved: the defaults
}

/**
 * How loud one kind plays.
 * @param {string} kind 'music', 'ambient' or 'sfx'
 * @return {number} 0..1
 */
export const get = kind => LEVEL[kind];

/**
 * Sets how loud one kind plays, remembers it and tells the listeners.
 * @param {string} kind
 * @param {number} value 0..1
 */
export function set(kind, value) {
  LEVEL[kind] = Math.max(0, Math.min(1, value));
  try {
    localStorage.setItem(KEY, JSON.stringify(LEVEL));
  } catch {
    // not remembered then
  }
  for (const fn of listeners) {
    fn(kind, LEVEL[kind]);
  }
}

/**
 * Calls fn(kind, value) whenever a level changes.
 * @param {function(string, number)} fn
 */
export function listen(fn) {
  listeners.push(fn);
}
