// Sound names, volume balance, audibility and surface selection.

// Sounds this close play at full loudness; farther ones fall off.
const NEAR = 5;
// Sounds farther than this many metres are not played, unless they say so.
export const FAR = 80;

/**
 * How loud a sound at dx, dy from the listener plays and where in stereo.
 * The camera looks along yaw, map x east and y south: (sin yaw, cos yaw).
 * @param {number} dx
 * @param {number} dy
 * @param {number} yaw
 * @param {number=} far Beyond this it is not heard.
 * @param {number=} near Full loudness up to here.
 * @return {?Array<number>} [gain 0..1, pan -1 left..1 right], or null.
 */
export function spatial(dx, dy, yaw, far = FAR, near = NEAR) {
  const d = Math.hypot(dx, dy);
  if (d >= far) {
    return null;
  }
  const gain = Math.min(1, near / Math.max(d, 1e-3)) * (1 - d / far);
  if (d < 1e-3) {
    return [gain, 0];
  }
  // the camera's right is (-cos yaw, sin yaw); close sounds stay nearer the middle
  const side = (-dx * Math.cos(yaw) + dy * Math.sin(yaw)) / d;
  return [gain, side * 0.8 * Math.min(1, d / 3)];
}

/**
 * What the hero's feet land on.
 * @param {{deck: boolean, house: boolean, water: boolean, stone: boolean}} o
 *     On a bridge or dock, inside a house, wading, on cobbles.
 * @return {string} 'wood', 'water', 'stone' or 'grass'.
 */
export function surface(o) {
  if (o.deck || o.house) {
    return 'wood';
  }
  if (o.water) {
    return 'water';
  }
  return o.stone ? 'stone' : 'grass';
}

// Every one-shot sound, for tools/sfx.js.
export const SOUNDS = [
  'step-grass',
  'step-stone',
  'step-wood',
  'step-water',
  'jump',
  'land',
  'swing',
  'hit',
  'crit',
  'miss',
  'hurt',
  'die',
  'bandage',
  'gathered',
  'bolt',
  'levelup',
  'quest-take',
  'quest-done',
  'guild',
  'open',
  'close',
  'chat',
  'error',
  'mumble',
  'boar-snort',
  'boar-grunt',
  'boar-aggro',
  'boar-bite',
  'boar-die',
  'keiler-snort',
  'keiler-grunt',
  'keiler-aggro',
  'keiler-bite',
  'keiler-die',
  'maggot-aggro',
  'maggot-bite',
  'maggot-die',
  'buck-aggro',
  'buck-bite',
  'buck-die',
  'wolf-aggro',
  'wolf-bite',
  'wolf-die',
  'wolf-howl',
  'crow',
  'sheep',
  'frog',
  'deer',
  'hen',
  'bird',
  'chuff',
  'clink',
  'chop',
];
// The long beds, for tools/sfx.js.
export const BEDS = ['wind', 'water', 'fire', 'murmur', 'wash', 'steam', 'cast'];

/**
 * Whether a sound belongs to the world around rather than the fight: it then
 * follows the ambient volume.
 * @param {string} name
 * @return {boolean}
 */
export function ambientSound(name) {
  return SOUNDS.indexOf(name) >= SOUNDS.indexOf('wolf-howl') || name === 'mumble';
}

// Each sound's loudness against the others, tuned with tools/sfx.js so the
// fight sits a little above the quiet music and the world a little below.
export const TRIM = {
  // steps stay well under everything: the user found them far too loud
  'step-grass': 0.4,
  'step-water': 0.4,
  'step-stone': 0.2,
  'step-wood': 0.2,
  land: 0.35,
  miss: 1.4,
  hit: 0.75,
  crit: 0.6,
  hurt: 0.6,
  die: 0.6,
  levelup: 0.65,
  guild: 0.3,
  open: 0.7,
  close: 0.7,
  mumble: 0.4,
  'boar-snort': 2.5,
  'keiler-snort': 2.5,
  'boar-grunt': 0.8,
  'keiler-grunt': 0.6,
  'keiler-bite': 0.8,
  'keiler-die': 0.8,
  'wolf-aggro': 0.55,
  'wolf-bite': 0.7,
  crow: 0.7,
  sheep: 0.7,
  hen: 0.7,
  deer: 0.4,
  clink: 0.5,
  // the beds, at full loudness
  wind: 0.28,
  water: 0.5,
  fire: 0.5,
  murmur: 0.75,
  wash: 0.25,
  steam: 0.25,
  cast: 0.28,
};

// How far a sound carries, in metres: [far, near].
export function reach(name) {
  switch (name) {
    case 'wolf-howl':
      return [420, 90];
    case 'keiler-aggro':
    case 'keiler-die':
      return [120, 10];
    case 'chuff':
    case 'crow':
    case 'deer':
      return [100, 8];
    case 'mumble':
    case 'bird':
    case 'hen':
    case 'clink':
    case 'chop':
      return [45, 4];
    default:
      return [FAR, NEAR];
  }
}
