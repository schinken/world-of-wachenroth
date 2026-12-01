/**
 * @fileoverview How loud music, the world around and the effects play, each
 * 0..1, and all of them together, set with the sliders behind the speaker
 * button and remembered.
 */

const KEY = 'wow-volume';
// Quiet by default: background, not foreground.
const LEVEL = {all: 1, music: 0.35, ambient: 0.5, sfx: 0.6};
const listeners = [];

try {
  Object.assign(LEVEL, JSON.parse(localStorage.getItem(KEY)) || {});
} catch {
  // no storage or nothing saved: the defaults
}

/**
 * Where a slider stands.
 * @param {string} kind 'all', 'music', 'ambient' or 'sfx'
 * @return {number} 0..1
 */
export const slider = kind => LEVEL[kind];

/**
 * How loud one kind plays: its own slider times the one for all.
 * @param {string} kind 'music', 'ambient' or 'sfx'
 * @return {number} 0..1
 */
export const get = kind => LEVEL[kind] * LEVEL.all;

/**
 * Sets a slider, remembers it and tells the listeners how loud what plays now.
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
  // the slider for all changes every kind
  for (const k of kind === 'all' ? ['music', 'ambient', 'sfx'] : [kind]) {
    for (const fn of listeners) {
      fn(k, get(k));
    }
  }
}

/**
 * Calls fn(kind, value) whenever a level changes.
 * @param {function(string, number)} fn
 */
export function listen(fn) {
  listeners.push(fn);
}
