/**
 * @fileoverview Sound effects, made up as they play like the music: the
 * hero's steps and blows, the beasts, the critters, the chimes of quests and
 * levels, and the long beds of wind, water and fire. A world sound is placed:
 * quieter with distance from the hero, panned by where it lies from the
 * camera's view, not played at all beyond its reach. The pure parts at the
 * top need no browser, so tests/unit/audio-check.js can test them.
 */

import {context} from './music.js';
import * as volume from './volume.js';

// Sounds this close play at full loudness; farther ones fall off.
const NEAR = 5;
// Sounds farther than this many metres are not played, unless they say so.
const FAR = 80;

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
const TRIM = {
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
function reach(name) {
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

// ------------------------------------------------------------------ sound

// Master loudness of the effects; the music plays at 0.14 under it.
const VOLUME = 0.55;
// How many one-shots may sound at once; world sounds wait for room.
const MAX = 12;

let ctx = null;
let shots = null; // the bus of one-shots
let around = null; // the bus of ambient sounds and beds
let verb = null; // a small room's echo, fed from both
let NOISE = null;
let CRACKLE = null;
let lx = 0;
let ly = 0;
let yaw = 0;
// When the one-shots now sounding end.
const ends = [];
// The beds by name: {gain, pan}.
const beds = new Map();
// When each one-shot last started.
const started = new Map();

/**
 * Builds the buses on the music's AudioContext once it exists.
 * @return {boolean} Whether sound can play.
 */
function wake() {
  if (ctx) {
    return true;
  }
  const c = context();
  if (!c) {
    return false;
  }
  setup(c);
  volume.listen(loudness);
  return true;
}

/**
 * Makes the buses, the echo and the noise on a context.
 * @param {!BaseAudioContext} c
 */
function setup(c) {
  ctx = c;
  // a soft limiter, so a pile of blows never clips
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.knee.value = 6;
  limit.ratio.value = 8;
  limit.attack.value = 0.002;
  limit.release.value = 0.15;
  limit.connect(ctx.destination);
  shots = ctx.createGain();
  around = ctx.createGain();
  shots.connect(limit);
  around.connect(limit);
  shots.gain.value = VOLUME * level('sfx');
  around.gain.value = VOLUME * level('ambient');
  verb = ctx.createConvolver();
  verb.buffer = echo(1.1);
  const back = ctx.createGain();
  back.gain.value = 0.35;
  verb.connect(back).connect(shots);
  NOISE = noiseBuffer(2);
  CRACKLE = crackleBuffer(3);
}

/**
 * A volume from the settings, 0..1.
 * @param {string} kind
 * @return {number}
 */
function level(kind) {
  return volume.get(kind);
}

/**
 * Follows a volume slider.
 * @param {string} kind 'music', 'ambient' or 'sfx'.
 * @param {number} v
 */
function loudness(kind, v) {
  if (kind === 'sfx') {
    shots.gain.setTargetAtTime(VOLUME * v, ctx.currentTime, 0.05);
  } else if (kind === 'ambient') {
    around.gain.setTargetAtTime(VOLUME * v, ctx.currentTime, 0.05);
  }
}

/**
 * Where the ears are: the hero, and the camera's heading for left and right.
 * @param {number} x
 * @param {number} y
 * @param {number} heading
 */
export function listen(x, y, heading) {
  lx = x;
  ly = y;
  yaw = heading;
}

/**
 * Plays a sound once: at a point of the world, or for the hero (no point).
 * @param {string} name One of SOUNDS.
 * @param {number=} x
 * @param {number=} y
 */
export function play(name, x, y) {
  const bus = ambientSound(name) ? 'ambient' : 'sfx';
  if (!wake() || !level(bus)) {
    return;
  }
  const t = ctx.currentTime + 0.01;
  // the same sound twice at once (seven levels in one go) sounds once
  if (t - (started.get(name) ?? -1) < 0.05) {
    return;
  }
  started.set(name, t);
  while (ends.length && ends[0] <= t) {
    ends.shift();
  }
  let gain = 1;
  let pan = 0;
  if (x !== undefined) {
    const [far, near] = reach(name);
    const s = spatial(x - lx, y - ly, yaw, far, near);
    // ponytail: world sounds simply drop when the cap is full; a priority
    // queue would keep the nearest ones
    if (!s || s[0] < 0.01 || ends.length >= MAX) {
      return;
    }
    [gain, pan] = s;
  } else if (ends.length >= MAX + 4) {
    return;
  }
  STATS[name] = (STATS[name] || 0) + 1;
  voice(name, t, gain, pan, bus === 'ambient' ? around : shots);
}

// How often each sound played, for tools.
export const STATS = {};

/**
 * Builds one sound into its own little bus and lets it stop itself.
 * @param {string} name
 * @param {number} t
 * @param {number} gain
 * @param {number} pan
 * @param {!AudioNode} bus
 */
function voice(name, t, gain, pan, bus) {
  const g = ctx.createGain();
  g.gain.value = gain * (TRIM[name] ?? 1);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  g.connect(p).connect(bus);
  // far sounds sound more of the echo
  const send = ctx.createGain();
  send.gain.value = 0.15 + 0.5 * (1 - gain);
  p.connect(send).connect(verb);
  last = null;
  lastEnd = 0;
  sound(name, g, t);
  ends.push(lastEnd);
  ends.sort((a, b) => a - b);
  if (last) {
    last.onended = () => {
      g.disconnect();
      p.disconnect();
      send.disconnect();
    };
  }
}

/**
 * The recipe for each sound, built into `d` from time t.
 * @param {string} name
 * @param {!AudioNode} d
 * @param {number} t
 */
function sound(name, d, t) {
  const [kind, what] = name.split('-');
  switch (kind) {
    case 'step':
      step(what, d, t);
      return;
    case 'boar':
      boar(what, d, t, 1);
      return;
    case 'keiler':
      boar(what, d, t, 0.62);
      return;
    case 'buck':
      // ponytail: a boar's voice, higher; a bark of its own if it grates
      boar(what, d, t, 1.6);
      return;
    case 'wolf':
      wolf(what, d, t);
      return;
    case 'maggot':
      maggot(what, d, t);
      return;
    case 'quest':
      chime(what === 'take' ? [880, 1174.7] : [587.3, 740, 880, 1174.7], d, t);
      return;
  }
  switch (name) {
    case 'jump':
      whoosh(d, t, 300, 1400, 0.22, 0.3);
      return;
    case 'land':
      thump(d, t, 110, 45, 0.15, 0.6);
      hiss(d, t, 0.1, 'lowpass', 400, 1, 0.35);
      return;
    case 'swing':
      swing(d, t);
      return;
    case 'hit':
      hit(d, t, 1);
      return;
    case 'crit':
      hit(d, t, 1.3);
      ring(d, t + 0.01, [1180, 1755, 2410, 3190], 0.7, 0.16);
      thump(d, t, 90, 38, 0.3, 0.5);
      return;
    case 'miss':
      whoosh(d, t, 1800, 5000, 0.14, 0.28);
      return;
    case 'bolt':
      // a crack and the thunder under it
      whoosh(d, t, 7000, 500, 0.22, 0.5);
      thump(d, t + 0.02, 150, 40, 0.4, 0.55);
      return;
    case 'hurt':
      grunt(d, t, 115 * vary(0.1), 92, 0.28, [650, 1080], 0.9);
      return;
    case 'die':
      grunt(d, t, 140, 52, 1.15, [700, 1150], 0.9);
      thump(d, t + 0.95, 80, 38, 0.25, 0.6);
      return;
    case 'bandage':
      for (let i = 0; i < 6; i++) {
        hiss(d, t + i * 0.1 + Math.random() * 0.04, 0.06 + Math.random() * 0.05, 'bandpass', 2500 + Math.random() * 1500, 1.5, 0.3);
      }
      return;
    case 'gathered':
      chime([1046.5, 1568], d, t, 0.6);
      return;
    case 'levelup':
      fanfare(d, t);
      return;
    case 'guild':
      horn(d, t, [146.8, 220, 293.7], 0.3, 0.9);
      chime([587.3, 880, 1174.7], d, t + 0.75, 0.8);
      return;
    case 'open':
      whoosh(d, t, 1400, 3600, 0.16, 0.22);
      thump(d, t + 0.1, 140, 90, 0.08, 0.25);
      return;
    case 'close':
      whoosh(d, t, 3600, 1400, 0.12, 0.2);
      thump(d, t + 0.06, 120, 80, 0.07, 0.3);
      return;
    case 'chat':
      tone('sine', d, t, 1320, 1560, 0.002, 0.07, 0.12);
      return;
    case 'error':
      buzz(d, t);
      return;
    case 'mumble':
      mumble(d, t);
      return;
    case 'crow':
      for (let i = 0, n = (2 + Math.random() * 2) | 0; i < n; i++) {
        caw(d, t + i * 0.32);
      }
      return;
    case 'sheep':
      baa(d, t);
      return;
    case 'frog':
      croak(d, t);
      croak(d, t + 0.4);
      return;
    case 'deer':
      grunt(d, t, 330, 240, 0.16, [900, 1700], 1.2);
      hiss(d, t, 0.12, 'bandpass', 1200, 1, 0.2);
      return;
    case 'hen':
      cluck(d, t);
      return;
    case 'bird':
      song(d, t);
      return;
    case 'chuff':
      hiss(d, t, 0.2, 'bandpass', 650, 0.8, 0.6);
      hiss(d, t + 0.02, 0.3, 'highpass', 4000, 0.7, 0.12);
      return;
    case 'clink':
      ring(d, t, [2210, 3370, 4730], 0.3, 0.25);
      hiss(d, t, 0.02, 'highpass', 3000, 1, 0.4);
      return;
    case 'chop':
      tone('triangle', d, t, 220, 130, 0.001, 0.1, 0.5);
      hiss(d, t, 0.06, 'bandpass', 900, 1.2, 0.45);
      return;
  }
}

// ------------------------------------------------------------ the pieces

// The last source made for the sound being built and when it ends.
let last = null;
let lastEnd = 0;

/**
 * A random factor near 1.
 * @param {number} spread
 * @return {number}
 */
const vary = spread => 1 + (Math.random() * 2 - 1) * spread;

/**
 * Starts a source and remembers it if it is the last to end.
 * @param {!AudioScheduledSourceNode} s
 * @param {number} t
 * @param {number} end
 */
function run(s, t, end) {
  s.start(t, s.buffer ? Math.random() * 1.5 : undefined);
  s.stop(end);
  if (end >= lastEnd) {
    last = s;
    lastEnd = end;
  }
}

/**
 * A gain that swells to `peak` in `attack` seconds and dies in `decay`.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} peak
 * @param {number} attack
 * @param {number} decay
 * @return {!GainNode}
 */
function env(d, t, peak, attack, decay) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(1e-4, t + attack + decay);
  g.connect(d);
  return g;
}

/**
 * A filter feeding d.
 * @param {!AudioNode} d
 * @param {string} type
 * @param {number} f
 * @param {number} q
 * @return {!BiquadFilterNode}
 */
function filter(d, type, f, q) {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(d);
  return b;
}

/**
 * Noise from the shared buffer, starting somewhere random.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} end
 * @return {!AudioBufferSourceNode}
 */
function noise(d, t, end) {
  const s = ctx.createBufferSource();
  s.buffer = NOISE;
  s.loop = true;
  s.connect(d);
  run(s, t, end);
  return s;
}

/**
 * A burst of filtered noise.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} len
 * @param {string} type
 * @param {number} f
 * @param {number} q
 * @param {number} peak
 */
function hiss(d, t, len, type, f, q, peak) {
  noise(filter(env(d, t, peak, 0.004, len), type, f, q), t, t + len + 0.05);
}

/**
 * A gliding tone.
 * @param {string} type
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} f0
 * @param {number} f1 Where it glides to over the sound.
 * @param {number} attack
 * @param {number} decay
 * @param {number} peak
 * @return {!OscillatorNode}
 */
function tone(type, d, t, f0, f1, attack, decay, peak) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
  o.connect(env(d, t, peak, attack, decay));
  run(o, t, t + attack + decay + 0.05);
  return o;
}

/**
 * A low falling thud.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} f0
 * @param {number} f1
 * @param {number} len
 * @param {number} peak
 */
function thump(d, t, f0, f1, len, peak) {
  tone('sine', d, t, f0, f1, 0.003, len, peak);
}

/**
 * Air cut fast: noise through a band that sweeps.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} f0
 * @param {number} f1
 * @param {number} len
 * @param {number} peak
 */
function whoosh(d, t, f0, f1, len, peak) {
  const b = filter(env(d, t, peak, len * 0.4, len * 0.6), 'bandpass', f0, 1.6);
  b.frequency.exponentialRampToValueAtTime(f1, t + len);
  noise(b, t, t + len + 0.05);
}

/**
 * The axe through the air: up the band and down again.
 * @param {!AudioNode} d
 * @param {number} t
 */
function swing(d, t) {
  const b = filter(env(d, t, 0.55, 0.09, 0.22), 'bandpass', 380, 1.8);
  b.frequency.exponentialRampToValueAtTime(2200 * vary(0.1), t + 0.12);
  b.frequency.exponentialRampToValueAtTime(700, t + 0.3);
  noise(b, t, t + 0.35);
}

/**
 * A meaty blow: a thud, a slap of noise and a crunch.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} k How heavy.
 */
function hit(d, t, k) {
  thump(d, t, 150 * vary(0.08), 55, 0.16 * k, 0.75 * k);
  const b = filter(env(d, t, 0.55 * k, 0.001, 0.09 * k), 'lowpass', 1800, 0.7);
  b.frequency.exponentialRampToValueAtTime(400, t + 0.1);
  noise(b, t, t + 0.15 * k);
  hiss(d, t + 0.012, 0.05, 'bandpass', 900 * vary(0.15), 1, 0.3 * k);
}

/**
 * A metallic ring: inharmonic partials dying away.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {!Array<number>} fs
 * @param {number} len
 * @param {number} peak
 */
function ring(d, t, fs, len, peak) {
  fs.forEach((f, i) => tone('sine', d, t, f, f * 0.995, 0.001, len / (1 + i * 0.3), peak / (1 + i * 0.6)));
}

/**
 * A voice: a saw gliding from f0 to f1 through two formants, like a vowel.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} f0
 * @param {number} f1
 * @param {number} len
 * @param {!Array<number>} formants
 * @param {number} peak
 */
function grunt(d, t, f0, f1, len, formants, peak) {
  const e = env(d, t, peak, 0.02, len);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len);
  for (const f of formants) {
    o.connect(filter(e, 'bandpass', f, 5));
  }
  // and a little of the raw voice for body
  o.connect(filter(e, 'lowpass', 400, 0.7));
  run(o, t, t + len + 0.06);
}

/**
 * A fanfare for a new level: a rising D major call of brass, and sparkles.
 * @param {!AudioNode} d
 * @param {number} t
 */
function fanfare(d, t) {
  horn(d, t, [293.7, 370, 440], 0.13, 0.25);
  horn(d, t + 0.39, [587.3], 0.9, 0.3);
  horn(d, t + 0.39, [293.7, 440], 0.9, 0.18);
  for (let i = 0; i < 7; i++) {
    tone('sine', d, t + 0.45 + i * 0.09, 2349 * 2 ** ((i % 4) / 12), 2400, 0.002, 0.4, 0.05);
  }
}

/**
 * Brass: two detuned saws through a filter that opens, one note after the
 * other.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {!Array<number>} notes
 * @param {number} each Seconds per note; the last one rings out.
 * @param {number} peak
 */
function horn(d, t, notes, each, peak) {
  notes.forEach((f, i) => {
    const at = t + i * each;
    const len = i === notes.length - 1 ? Math.max(each, 0.7) : each;
    const e = env(d, at, peak, 0.03, len);
    const b = filter(e, 'lowpass', 500, 1.5);
    b.frequency.linearRampToValueAtTime(f * 6, at + 0.06);
    b.frequency.exponentialRampToValueAtTime(f * 2, at + len);
    for (const c of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = c;
      o.connect(b);
      run(o, at, at + len + 0.08);
    }
  });
}

/**
 * Bells, one after the other, the last one ringing longest.
 * @param {!Array<number>} notes
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number=} loud
 */
function chime(notes, d, t, loud = 1) {
  notes.forEach((f, i) => {
    const at = t + i * 0.13;
    const len = i === notes.length - 1 ? 1.1 : 0.5;
    tone('sine', d, at, f, f, 0.003, len, 0.22 * loud);
    tone('sine', d, at, f * 2.76, f * 2.76, 0.002, len * 0.4, 0.06 * loud);
  });
}

/**
 * "Nope": two detuned low squares.
 * @param {!AudioNode} d
 * @param {number} t
 */
function buzz(d, t) {
  const e = env(filter(d, 'lowpass', 900, 0.7), t, 0.2, 0.005, 0.2);
  for (const f of [118, 125]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    o.connect(e);
    run(o, t, t + 0.25);
  }
}

/**
 * A villager's mumble: a few quick made-up syllables.
 * @param {!AudioNode} d
 * @param {number} t
 */
function mumble(d, t) {
  const pitch = 150 + Math.random() * 110;
  for (let i = 0, n = (3 + Math.random() * 3) | 0; i < n; i++) {
    const f = pitch * vary(0.12);
    grunt(d, t + i * 0.09, f, f * 0.92, 0.07, [500 + Math.random() * 400, 1200 + Math.random() * 700], 0.5);
  }
}

/**
 * Footsteps: soft on grass, clicky on cobbles, hollow on planks, splashing
 * in water.
 * @param {string} what
 * @param {!AudioNode} d
 * @param {number} t
 */
function step(what, d, t) {
  const k = vary(0.15);
  switch (what) {
    case 'stone':
      hiss(d, t, 0.035, 'bandpass', 2600 * k, 1.2, 0.5);
      hiss(d, t + 0.025, 0.02, 'highpass', 5000, 0.7, 0.2);
      thump(d, t, 180, 90, 0.05, 0.22);
      return;
    case 'wood':
      tone('triangle', d, t, 165 * k, 130, 0.002, 0.12, 0.45);
      tone('triangle', d, t, 270 * k, 230, 0.002, 0.07, 0.15);
      hiss(d, t, 0.09, 'bandpass', 520 * k, 3, 0.35);
      return;
    case 'water': {
      const b = filter(env(d, t, 0.4, 0.01, 0.2), 'bandpass', 800 * k, 0.8);
      b.frequency.exponentialRampToValueAtTime(2400, t + 0.15);
      noise(b, t, t + 0.25);
      for (let i = 0; i < 3; i++) {
        const f = 500 + Math.random() * 600;
        tone('sine', d, t + 0.05 + i * 0.05 + Math.random() * 0.03, f, f * 1.7, 0.003, 0.05, 0.1);
      }
      return;
    }
    default:
      hiss(d, t, 0.08, 'lowpass', 750 * k, 0.8, 0.5);
      hiss(d, t + 0.035, 0.05, 'lowpass', 1100 * k, 0.8, 0.22);
  }
}

/**
 * A boar, or deeper and louder the old keiler.
 * @param {string} what snort, grunt, aggro, bite or die.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} p Pitch: 1 a boar, lower the keiler.
 */
function boar(what, d, t, p) {
  const big = p < 1 ? 1.4 : 1;
  switch (what) {
    case 'snort':
      hiss(d, t, 0.12, 'bandpass', 450 * p, 3, 0.55 * big);
      hiss(d, t + 0.17, 0.1, 'bandpass', 520 * p, 3, 0.4 * big);
      return;
    case 'grunt':
      rough(d, t, 95 * p * vary(0.1), 78 * p, 0.24, 22, 0.55 * big);
      return;
    case 'aggro':
      squeal(d, t, [750 * p, 1150 * p, 900 * p], 0.45, 0.4 * big);
      return;
    case 'bite':
      rough(d, t, 110 * p, 85 * p, 0.16, 26, 0.5 * big);
      hiss(d, t + 0.05, 0.06, 'bandpass', 1300, 1, 0.4 * big);
      return;
    case 'die':
      squeal(d, t, [1000 * p, 900 * p, 250 * p], 0.9, 0.42 * big);
      thump(d, t + 0.7, 90 * p, 40, 0.2, 0.5 * big);
      return;
  }
}

/**
 * A wolf: growl on aggro, snarl and snap on biting, yelp on dying, howl.
 * @param {string} what aggro, bite, die or howl.
 * @param {!AudioNode} d
 * @param {number} t
 */
function wolf(what, d, t) {
  switch (what) {
    case 'aggro':
      rough(d, t, 78, 72, 0.8, 28, 0.7, 0.15);
      return;
    case 'bite':
      rough(d, t, 140, 120, 0.2, 30, 0.45);
      hiss(d, t, 0.15, 'bandpass', 1800, 1, 0.3);
      hiss(d, t + 0.12, 0.025, 'highpass', 3000, 0.7, 0.5);
      return;
    case 'die':
      squeal(d, t, [900, 1500, 700], 0.22, 0.35);
      squeal(d, t + 0.28, [800, 1200, 500], 0.3, 0.22);
      return;
    case 'howl':
      howl(d, t);
      return;
  }
}

/**
 * A maggot: a wet chitter on aggro, a squelching snap on biting, a squeak
 * and a splat on dying.
 * @param {string} what aggro, bite or die.
 * @param {!AudioNode} d
 * @param {number} t
 */
function maggot(what, d, t) {
  switch (what) {
    case 'aggro':
      squeal(d, t, [1500, 2300, 1900], 0.28, 0.32);
      hiss(d, t, 0.25, 'bandpass', 2600, 2, 0.35);
      return;
    case 'bite':
      hiss(d, t, 0.1, 'bandpass', 700, 2, 0.5);
      hiss(d, t + 0.08, 0.03, 'highpass', 3200, 0.7, 0.4);
      return;
    case 'die':
      squeal(d, t, [1900, 1700, 500], 0.3, 0.25);
      hiss(d, t + 0.25, 0.22, 'lowpass', 500, 1, 0.55);
      thump(d, t + 0.25, 120, 50, 0.12, 0.3);
      return;
  }
}

/**
 * A rough low voice: a saw shaken by a fast tremolo, through a low-pass.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {number} f0
 * @param {number} f1
 * @param {number} len
 * @param {number} rate Tremolo in Hz.
 * @param {number} peak
 * @param {number=} attack
 */
function rough(d, t, f0, f1, len, rate, peak, attack = 0.02) {
  const e = env(d, t, peak, attack, len);
  const trem = ctx.createGain();
  trem.gain.value = 0.6;
  trem.connect(filter(e, 'lowpass', 650, 1.2));
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = rate;
  const depth = ctx.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(trem.gain);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + attack + len);
  o.connect(trem);
  run(lfo, t, t + attack + len + 0.05);
  run(o, t, t + attack + len + 0.06);
}

/**
 * A squeal: a saw up and down with vibrato, nasal.
 * @param {!AudioNode} d
 * @param {number} t
 * @param {!Array<number>} fs Start, top (at a quarter) and end pitch.
 * @param {number} len
 * @param {number} peak
 */
function squeal(d, t, fs, len, peak) {
  const e = env(d, t, peak, 0.02, len);
  const b = filter(filter(e, 'lowpass', 3500, 0.7), 'bandpass', 1500, 1.2);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(fs[0], t);
  o.frequency.exponentialRampToValueAtTime(fs[1], t + len * 0.25);
  o.frequency.exponentialRampToValueAtTime(fs[2], t + len);
  vibrato(o, t, len, 11, fs[1] * 0.04);
  o.connect(b);
  run(o, t, t + len + 0.06);
}

/**
 * Wobbles an oscillator's pitch.
 * @param {!OscillatorNode} o
 * @param {number} t
 * @param {number} len
 * @param {number} rate
 * @param {number} depth In Hz.
 */
function vibrato(o, t, len, rate, depth) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const g = ctx.createGain();
  g.gain.value = depth;
  lfo.connect(g).connect(o.frequency);
  run(lfo, t, t + len + 0.06);
}

/**
 * A wolf howling far off: a long rising and falling call.
 * @param {!AudioNode} d
 * @param {number} t
 */
function howl(d, t) {
  const e = ctx.createGain();
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(0.5, t + 0.5);
  e.gain.setValueAtTime(0.5, t + 1.7);
  e.gain.linearRampToValueAtTime(0, t + 2.8);
  e.connect(d);
  const o = ctx.createOscillator();
  o.type = 'triangle';
  const k = vary(0.08);
  o.frequency.setValueAtTime(380 * k, t);
  o.frequency.exponentialRampToValueAtTime(620 * k, t + 0.6);
  o.frequency.exponentialRampToValueAtTime(570 * k, t + 1.8);
  o.frequency.exponentialRampToValueAtTime(420 * k, t + 2.8);
  vibrato(o, t, 2.8, 5, 7);
  o.connect(filter(e, 'lowpass', 1400, 0.7));
  run(o, t, t + 2.85);
}

/**
 * A crow's caw.
 * @param {!AudioNode} d
 * @param {number} t
 */
function caw(d, t) {
  const e = env(d, t, 0.5, 0.01, 0.2);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(540 * vary(0.05), t);
  o.frequency.exponentialRampToValueAtTime(440, t + 0.2);
  vibrato(o, t, 0.2, 55, 60);
  o.connect(filter(e, 'bandpass', 1300, 3));
  o.connect(filter(e, 'bandpass', 2400, 4));
  run(o, t, t + 0.25);
}

/**
 * A sheep's bleat.
 * @param {!AudioNode} d
 * @param {number} t
 */
function baa(d, t) {
  const e = env(d, t, 0.8, 0.06, 0.65);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  const f = 230 * vary(0.1);
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.7);
  vibrato(o, t, 0.7, 7, 16);
  o.connect(filter(e, 'bandpass', 750, 5));
  o.connect(filter(e, 'bandpass', 1150, 6));
  run(o, t, t + 0.75);
}

/**
 * A frog's croak: a buzz chopped into pulses.
 * @param {!AudioNode} d
 * @param {number} t
 */
function croak(d, t) {
  const e = env(d, t, 0.5, 0.02, 0.28);
  const chop = ctx.createGain();
  chop.gain.value = 0.5;
  chop.connect(filter(e, 'bandpass', 380, 2));
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = 30;
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  lfo.connect(depth).connect(chop.gain);
  const o = ctx.createOscillator();
  o.type = 'square';
  o.frequency.value = 95 * vary(0.1);
  o.connect(chop);
  run(lfo, t, t + 0.35);
  run(o, t, t + 0.35);
}

/**
 * A hen: buk, buk, bagawk.
 * @param {!AudioNode} d
 * @param {number} t
 */
function cluck(d, t) {
  for (let i = 0; i < 3; i++) {
    grunt(d, t + i * 0.13, 460 * vary(0.05), 380, 0.06, [1000, 2200], 0.5);
  }
  squeal(d, t + 0.45, [520, 720, 480], 0.25, 0.25);
}

/**
 * A little bird: a few quick chirps.
 * @param {!AudioNode} d
 * @param {number} t
 */
function song(d, t) {
  const base = 2600 + Math.random() * 1600;
  for (let i = 0, n = (3 + Math.random() * 4) | 0; i < n; i++) {
    const f = base * vary(0.15);
    tone('sine', d, t + i * 0.11, f, f * (Math.random() < 0.5 ? 1.3 : 0.75), 0.005, 0.07, 0.14);
  }
}

// ------------------------------------------------------------------- beds

/**
 * Sets a long-running bed's loudness and place; starts it the first time.
 * Call a few times a second, not every frame.
 * @param {string} name One of BEDS.
 * @param {number} loud 0..1 before distance.
 * @param {number=} x Where it is; none for all round.
 * @param {number=} y
 */
export function bed(name, loud, x, y) {
  if (!wake()) {
    return;
  }
  if (!beds.has(name)) {
    if (!loud) {
      return;
    }
    beds.set(name, makeBed(name, name === 'cast' ? shots : around));
  }
  let gain = loud;
  let pan = 0;
  if (x !== undefined && loud) {
    const s = spatial(x - lx, y - ly, yaw, FAR, 8);
    [gain, pan] = s ? [loud * s[0], s[1]] : [0, 0];
  }
  const b = beds.get(name);
  const t = ctx.currentTime;
  b.gain.gain.setTargetAtTime(gain, t, name === 'cast' ? 0.05 : 0.3);
  b.pan.pan.setTargetAtTime(pan, t, 0.2);
}

/**
 * Builds a bed: its sources run for good, silent until bed() raises it.
 * @param {string} name
 * @param {!AudioNode} bus
 * @return {{gain: !GainNode, pan: !StereoPannerNode}}
 */
function makeBed(name, bus) {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const trim = ctx.createGain();
  trim.gain.value = TRIM[name] ?? 1;
  const pan = ctx.createStereoPanner();
  gain.connect(trim).connect(pan).connect(bus);
  bedSound(name, gain);
  return {gain, pan};
}

/**
 * The sound of each bed, built into d to run for good.
 * @param {string} name
 * @param {!AudioNode} d
 */
function bedSound(name, d) {
  switch (name) {
    case 'wind': {
      // a band of noise that wanders, swelling in gusts
      const gust = sway(d, 0.6, 0.11, 0.35);
      const b = filter(filter(gust, 'lowpass', 1200, 0.5), 'bandpass', 600, 0.7);
      wobble(b.frequency, 0.07, 350);
      loop(NOISE, b);
      return;
    }
    case 'water':
      // babbling: bands of noise jumping about quickly
      for (const [f, q, rate, depth, g] of [
        [1600, 1.5, 3.3, 600, 0.35],
        [700, 2, 5.9, 250, 0.3],
        [3200, 3, 7.7, 900, 0.12],
      ]) {
        const b = filter(sway(d, g, rate * 0.7, g * 0.6), 'bandpass', f, q);
        wobble(b.frequency, rate, depth);
        loop(NOISE, b);
      }
      return;
    case 'fire':
      loop(CRACKLE, filter(sway(d, 0.9, 0.3, 0.2), 'highpass', 300, 0.7));
      loop(NOISE, filter(sway(d, 0.25, 0.5, 0.1), 'lowpass', 260, 0.7));
      return;
    case 'murmur': {
      // many voices far apart: formants of noise, chopped into syllables
      const talk = sway(sway(d, 0.4, 3.1, 0.25), 0.7, 4.3, 0.3);
      for (const [f, q] of [
        [480, 4],
        [1150, 5],
        [2300, 6],
      ]) {
        loop(NOISE, filter(talk, 'bandpass', f, q));
      }
      return;
    }
    case 'wash': {
      // turning brushes: noise swishing round, and the motor
      loop(NOISE, filter(sway(d, 0.4, 2.2, 0.35), 'bandpass', 1100, 0.7));
      const motor = ctx.createOscillator();
      motor.type = 'sawtooth';
      motor.frequency.value = 52;
      motor.connect(filter(sway(d, 0.25, 0.3, 0.05), 'lowpass', 180, 1));
      motor.start();
      return;
    }
    case 'steam':
      // a valve hissing in puffs, and the works rumbling
      loop(NOISE, filter(sway(d, 0.25, 0.6, 0.22), 'highpass', 2500, 0.7));
      loop(NOISE, filter(sway(d, 0.4, 0.2, 0.1), 'lowpass', 180, 0.7));
      return;
    case 'cast': {
      // gathering: a soft shimmering hum
      const shimmer = sway(d, 0.12, 7, 0.06);
      for (const f of [523.3, 784, 1046.5]) {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.connect(shimmer);
        o.start();
      }
      return;
    }
  }
}

/**
 * Loops a buffer into d for good, from a random point.
 * @param {!AudioBuffer} buf
 * @param {!AudioNode} d
 */
function loop(buf, d) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.connect(d);
  s.start(0, Math.random() * buf.duration);
}

/**
 * A gain into d that sways around `base` by `depth` at `rate` Hz.
 * @param {!AudioNode} d
 * @param {number} base
 * @param {number} rate
 * @param {number} depth
 * @return {!GainNode}
 */
function sway(d, base, rate, depth) {
  const g = ctx.createGain();
  g.gain.value = base;
  g.connect(d);
  wobble(g.gain, rate, depth);
  return g;
}

/**
 * Moves an AudioParam up and down with a sine, for good.
 * @param {!AudioParam} param
 * @param {number} rate
 * @param {number} depth
 */
function wobble(param, rate, depth) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate * vary(0.1);
  const g = ctx.createGain();
  g.gain.value = depth;
  lfo.connect(g).connect(param);
  lfo.start();
}

// ---------------------------------------------------------------- buffers

/**
 * White noise.
 * @param {number} secs
 * @return {!AudioBuffer}
 */
function noiseBuffer(secs) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secs), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    d[i] = Math.random() * 2 - 1;
  }
  return buf;
}

/**
 * A fire's crackle: sparse sharp pops of noise, dying fast.
 * @param {number} secs
 * @return {!AudioBuffer}
 */
function crackleBuffer(secs) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.floor(rate * secs), rate);
  const d = buf.getChannelData(0);
  for (let n = 0; n < secs * 14; n++) {
    const at = Math.floor(Math.random() * (d.length - rate * 0.03));
    const loud = 0.2 + Math.random() ** 3 * 0.8;
    const len = Math.floor(rate * (0.002 + Math.random() * 0.012));
    for (let i = 0; i < len; i++) {
      d[at + i] += (Math.random() * 2 - 1) * loud * (1 - i / len) ** 2;
    }
  }
  return buf;
}

/**
 * A small room's echo: stereo noise dying away fast.
 * @param {number} secs
 * @return {!AudioBuffer}
 */
function echo(secs) {
  const n = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4 * 0.5;
    }
  }
  return buf;
}

// ------------------------------------------------------------------ tools

/**
 * Renders sounds without playing them, for tools: all `names` start at once
 * (one-shots, or beds at full loudness) in an offline context, at the
 * volumes the sliders are set to.
 * @param {!Array<string>} names
 * @param {number} secs
 * @return {!Promise<!AudioBuffer>}
 */
export async function render(names, secs) {
  const keep = [ctx, shots, around, verb, NOISE, CRACKLE, [...beds], [...ends]];
  setup(new OfflineAudioContext(2, Math.floor(44100 * secs), 44100));
  beds.clear();
  ends.length = 0;
  for (const name of names) {
    if (BEDS.includes(name)) {
      bed(name, 1);
      beds.get(name).gain.gain.value = 1;
    } else {
      voice(name, 0.05, 1, 0, ambientSound(name) ? around : shots);
    }
  }
  const out = await ctx.startRendering();
  let restore;
  [ctx, shots, around, verb, NOISE, CRACKLE, restore] = keep;
  beds.clear();
  restore.forEach(([k, v]) => beds.set(k, v));
  ends.length = 0;
  ends.push(...keep[7]);
  return out;
}
