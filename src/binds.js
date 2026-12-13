// Which key does what, as the player has set it. No drawing here, so
// tests/unit/input-check.js can run it in Node.

const KEY = 'world-of-wachenroth-keys';

// Everything a key can be set for: id, what the settings call it, and the
// key it has at first (a KeyboardEvent.code, see codeOf()).
export const ACTIONS = [
  ['forward', 'Vorwärts laufen', 'KeyW'],
  ['back', 'Rückwärts laufen', 'KeyS'],
  ['turnLeft', 'Nach links drehen (mit rechter Maustaste: seitwärts)', 'KeyA'],
  ['turnRight', 'Nach rechts drehen (mit rechter Maustaste: seitwärts)', 'KeyD'],
  ['left', 'Seitwärts nach links', 'KeyQ'],
  ['right', 'Seitwärts nach rechts', 'KeyE'],
  ['autorun', 'Automatisch laufen (auch Maustaste 4)', 'NumLock'],
  ['walk', 'Gehen oder laufen', 'NumpadDivide'],
  ['sprint', 'Sprinten (halten)', 'Shift'],
  ['jump', 'Springen', 'Space'],
  ['slot1', 'Aktionsleiste, Feld 1', 'Digit1'],
  ['slot2', 'Aktionsleiste, Feld 2', 'Digit2'],
  ['slot3', 'Aktionsleiste, Feld 3', 'Digit3'],
  ['slot4', 'Aktionsleiste, Feld 4', 'Digit4'],
  ['slot5', 'Aktionsleiste, Feld 5', 'Digit5'],
  ['slot6', 'Aktionsleiste, Feld 6', 'Digit6'],
  ['slot7', 'Aktionsleiste, Feld 7', 'Digit7'],
  ['slot8', 'Aktionsleiste, Feld 8', 'Digit8'],
  ['slot9', 'Aktionsleiste, Feld 9', 'Digit9'],
  ['slot10', 'Aktionsleiste, Feld 10', 'Digit0'],
  ['slot11', 'Aktionsleiste, Feld 11', 'Minus'],
  ['slot12', 'Aktionsleiste, Feld 12', 'Equal'],
  ['target', 'Nächsten Gegner wählen', 'Tab'],
  ['interact', 'Reden, sammeln, plündern, ein- und absteigen', 'KeyF'],
  ['map', 'Große Karte', 'KeyM'],
  ['quests', 'Questlog', 'KeyL'],
  ['bag', 'Rucksack', 'KeyB'],
  ['character', 'Charakter', 'KeyC'],
  ['spellbook', 'Zauberbuch', 'KeyP'],
  ['guild', 'Gilde', 'KeyJ'],
  ['who', 'Wer ist online', 'KeyO'],
];

const DEFAULTS = Object.fromEntries(ACTIONS.map(([id, , code]) => [id, code]));
const BOUND = {...DEFAULTS};
try {
  const stored = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const [id, code] of Object.entries(stored)) {
    if (id in BOUND && typeof code === 'string' && free(code)) {
      BOUND[id] = code;
    }
  }
  // a key the player kept stays theirs: an action new since then, or one
  // whose first key moved onto it, goes without a key
  for (const id of Object.keys(BOUND)) {
    if (!(id in stored) && Object.keys(stored).some(o => o !== id && o in BOUND && stored[o] === BOUND[id])) {
      BOUND[id] = '';
    }
  }
} catch {
  // no storage or nothing saved: the defaults
}

/**
 * Whether a key may be given to an action: Escape and Enter keep their own
 * work (close, chat).
 * @param {string} code
 * @return {boolean}
 */
export function free(code) {
  return !['Escape', 'Enter', 'NumpadEnter'].includes(code);
}

/**
 * The key of an event, the left and right Shift, Ctrl and Alt taken as one.
 * @param {!KeyboardEvent} e
 * @return {string}
 */
export const codeOf = e => e.code.replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');

/** @return {string} The key of an action. */
export const code = action => BOUND[action];

/** @return {string|undefined} The action of a key, if it has one. */
export const action = code => (code ? Object.keys(BOUND).find(id => BOUND[id] === code) : undefined);

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(BOUND));
  } catch {
    // private window: the keys hold until the page closes
  }
}

/**
 * Gives an action a key. An action that had this key gets the old one of
 * the first, so no two ever share a key.
 * @param {string} id
 * @param {string} code
 */
export function bind(id, code) {
  const other = action(code);
  if (!free(code) || other === id) {
    return;
  }
  if (other) {
    BOUND[other] = BOUND[id];
  }
  BOUND[id] = code;
  save();
}

/** Every action back to its first key. */
export function reset() {
  Object.assign(BOUND, DEFAULTS);
  save();
}

const NAMES = {
  Space: 'Leertaste',
  Control: 'Strg',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  NumLock: 'Num Lock',
  NumpadDivide: 'Num /',
  Minus: '-',
  Equal: '=',
};

/**
 * What is written on a key.
 * ponytail: letters as on a QWERTY board, so Y and Z read swapped on a
 * German one; navigator.keyboard.getLayoutMap() knows better where it exists.
 * @param {string} code
 * @return {string}
 */
export const label = code => (code ? NAMES[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ') : '–');
