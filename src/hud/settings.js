import * as binds from '../binds.js';
import {DAY_MINUTES} from '../daylight.js';
import {$, add, isOpen} from './elements.js';
import {toggle} from './windows.js';

// The action waiting for its new key in the settings, if any.
let waiting = null;

let tipsBack = null;

/**
 * What the settings offer to bring the tips back.
 * @param {function()} fn
 */
export function onTipsBack(fn) {
  tipsBack = fn;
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
  // Opening another window can also close settings. Start each visit with no pending key.
  waiting = null;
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
    if (!waiting || !isOpen('settings')) {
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
