/**
 * @fileoverview Quiet background music, made up as it plays: soft string
 * pads, a plucked lute, a wandering flute and a low bass, all in D dorian. In
 * the village it is warmer and brighter; out in the woods and fields it turns
 * darker and a Horde drum joins in. The notes come from `bar()`, which needs no
 * browser, so tools/check.js can test them.
 */

// D dorian, as semitones above D
const SCALE = [0, 2, 3, 5, 7, 9, 10];
// Chords as scale degrees of their root (0 = D): a few progressions, each
// four bars long, one chord per bar.
const VILLAGE = [
  [0, 3, 6, 4],
  [0, 5, 3, 4],
  [3, 4, 0, 0],
];
const WILD = [
  [0, 6, 5, 6],
  [0, 0, 6, 4],
  [5, 6, 0, 0],
];
const BEAT = 60 / 66; // seconds per beat
const BEATS = 4;
const D3 = 146.83;
// How loud the music plays: quiet, under everything else.
const VOLUME = 0.14;

/**
 * A repeatable random number in [0, 1) for a bar and a slot.
 * @param {number} bar
 * @param {number} k
 * @return {number}
 */
function rand(bar, k) {
  let h = Math.imul(bar + 1, 374761393) + Math.imul(k + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The frequency of a scale step: step 0 is D3, 7 is D4, negative goes down.
 * @param {number} step
 * @return {number}
 */
export function freq(step) {
  const octave = Math.floor(step / 7);
  const semi = SCALE[((step % 7) + 7) % 7] + 12 * octave;
  return D3 * 2 ** (semi / 12);
}

/**
 * The notes of one bar.
 * @param {number} n Which bar since the music started.
 * @param {string} mood 'village' or 'wild'.
 * @return {!Array<!Object>} Notes: {voice, step, beat (start in beats), len
 *     (beats), loud (0..1)}; voice is pad, lute, flute, bass or drum.
 */
export function bar(n, mood) {
  const songs = mood === 'village' ? VILLAGE : WILD;
  const song = songs[Math.floor(n / 4 / 2) % songs.length];
  const root = song[n % 4];
  const chord = [root, root + 2, root + 4];
  const notes = [];
  // the pad holds the chord for the whole bar
  for (const s of chord) {
    notes.push({voice: 'pad', step: s, beat: 0, len: BEATS, loud: 1});
  }
  notes.push({voice: 'bass', step: root - 7, beat: 0, len: BEATS, loud: 1});
  // the lute rolls the chord up and down in eighths, now and then resting
  const roll = [0, 1, 2, 3, 2, 1, 2, 1];
  for (let i = 0; i < 8; i++) {
    if (mood === 'wild' && i % 2) {
      continue;
    }
    if (rand(n, i) < 0.15) {
      continue;
    }
    const s = roll[i] === 3 ? chord[0] + 7 : chord[roll[i]];
    notes.push({voice: 'lute', step: s + 7, beat: i / 2, len: 1.5, loud: i === 0 ? 1 : 0.7});
  }
  // the flute sings every other bar: steps near the last note, chord tones
  // on the strong beats
  if (n % 2 === 1 || rand(n, 40) < 0.3) {
    let s = chord[Math.floor(rand(n, 41) * 3)] + 14;
    for (let b = 0; b < BEATS; b++) {
      if (rand(n, 50 + b) < 0.3) {
        continue;
      }
      const len = rand(n, 60 + b) < 0.4 && b < BEATS - 1 ? 2 : 1;
      notes.push({voice: 'flute', step: s, beat: b, len, loud: 0.8});
      b += len - 1;
      const move = Math.floor(rand(n, 70 + b) * 5) - 2;
      s = Math.max(chord[0] + 10, Math.min(chord[0] + 18, s + move));
      if (b % 2 === 1) {
        // land on a chord tone for the next strong beat
        s = chord.map(c => c + 14).reduce((a, c) => (Math.abs(c - s) < Math.abs(a - s) ? c : a));
      }
    }
  }
  // out in the wild a low drum, like a war drum heard from afar
  if (mood === 'wild') {
    notes.push({voice: 'drum', step: 0, beat: 0, len: 1, loud: 1});
    notes.push({voice: 'drum', step: 0, beat: 2, len: 1, loud: 0.6});
    if (rand(n, 80) < 0.5) {
      notes.push({voice: 'drum', step: 0, beat: 2.5, len: 1, loud: 0.4});
    }
  }
  return notes;
}

// ------------------------------------------------------------------ sound

const KEY = 'wow-music';
let ctx = null;
let master = null;
let wet = null;
let on = true;
let mood = 'village';
let next = 0; // time of the next bar
let count = 0; // bars played
let timer = 0;

/**
 * Whether the music is switched on.
 * @return {boolean}
 */
export const playing = () => on;

/**
 * Starts the music; call from a click, browsers only allow sound after one.
 */
export function start() {
  try {
    on = localStorage.getItem(KEY) !== 'off';
  } catch {
    // no storage: music stays on
  }
  if (ctx) {
    return;
  }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = on ? VOLUME : 0;
  master.connect(ctx.destination);
  // a soft hall: a convolver fed with decaying noise
  wet = ctx.createConvolver();
  wet.buffer = hall(3.2);
  const send = ctx.createGain();
  send.gain.value = 0.6;
  wet.connect(send).connect(master);
  next = ctx.currentTime + 0.3;
  timer = setInterval(schedule, 100);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}

/**
 * Turns the music on or off, and remembers it.
 * @return {boolean} Whether it is on now.
 */
export function toggle() {
  on = !on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // not remembered then
  }
  if (master) {
    master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, 0.4);
  }
  return on;
}

/**
 * Where the hero is: the village or the wild. Takes effect at the next bar.
 * @param {string} where 'village' or 'wild'
 */
export function setMood(where) {
  mood = where;
}

/**
 * Renders some seconds of music without playing them, for tools: the same
 * voices into an offline context.
 * @param {number} secs
 * @param {string} where 'village' or 'wild'
 * @return {!Promise<!AudioBuffer>}
 */
export async function render(secs, where) {
  const keep = [ctx, master, wet, mood];
  ctx = new OfflineAudioContext(2, Math.floor(44100 * secs), 44100);
  master = ctx.createGain();
  master.gain.value = VOLUME;
  master.connect(ctx.destination);
  wet = ctx.createConvolver();
  wet.buffer = hall(3.2);
  const send = ctx.createGain();
  send.gain.value = 0.6;
  wet.connect(send).connect(master);
  mood = where;
  for (let n = 0, t = 0.1; t < secs; n++, t += BEATS * BEAT) {
    for (const note of bar(n, where)) {
      play(note, t + note.beat * BEAT);
    }
  }
  const out = await ctx.startRendering();
  [ctx, master, wet, mood] = keep;
  return out;
}

/** Plans the bars that start within the next half second. */
function schedule() {
  if (!ctx) {
    return;
  }
  while (next < ctx.currentTime + 0.5) {
    for (const note of bar(count, mood)) {
      play(note, next + note.beat * BEAT);
    }
    next += BEATS * BEAT;
    count++;
  }
}

/**
 * Plays one note.
 * @param {!Object} note
 * @param {number} t When, in AudioContext time.
 */
function play(note, t) {
  const f = freq(note.step);
  const len = note.len * BEAT;
  switch (note.voice) {
    case 'pad':
      pad(f, t, len, mood === 'village' ? 1400 : 800);
      return;
    case 'bass':
      tone('sine', f, t, len, 0.09, 0.08, 1.2);
      return;
    case 'lute':
      pluck(f, t, note.loud);
      return;
    case 'flute':
      flute(f, t, len, note.loud);
      return;
    case 'drum':
      drum(t, note.loud);
      return;
  }
}

/**
 * A note with an envelope, sent dry and into the hall.
 * @param {string} type Oscillator type.
 * @param {number} f
 * @param {number} t
 * @param {number} len
 * @param {number} loud
 * @param {number} attack
 * @param {number} release
 * @return {!Array} [oscillator, gain]
 */
function tone(type, f, t, len, loud, attack, release) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(loud, t + attack);
  g.gain.setValueAtTime(loud, t + Math.max(attack, len - release));
  g.gain.linearRampToValueAtTime(0, t + len + release);
  o.connect(g);
  g.connect(master);
  g.connect(wet);
  o.start(t);
  o.stop(t + len + release + 0.1);
  return [o, g];
}

/**
 * Soft strings: two detuned saws through a low-pass filter, slow to swell.
 * @param {number} f
 * @param {number} t
 * @param {number} len
 * @param {number} bright Filter cutoff in Hz.
 */
function pad(f, t, len, bright) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = bright;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.035, t + 1.2);
  g.gain.setValueAtTime(0.035, t + len - 0.4);
  g.gain.linearRampToValueAtTime(0, t + len + 1.5);
  filter.connect(g);
  g.connect(master);
  g.connect(wet);
  for (const cents of [-7, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = cents;
    o.connect(filter);
    o.start(t);
    o.stop(t + len + 1.6);
  }
}

/**
 * A plucked lute string: bright at first, dying away.
 * @param {number} f
 * @param {number} t
 * @param {number} loud
 */
function pluck(f, t, loud) {
  const o = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(f * 6, t);
  filter.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.6);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.11 * loud, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
  o.connect(filter).connect(g);
  g.connect(master);
  g.connect(wet);
  o.start(t);
  o.stop(t + 1.7);
}

/**
 * A breathy flute: a sine with a little vibrato coming in late.
 * @param {number} f
 * @param {number} t
 * @param {number} len
 * @param {number} loud
 */
function flute(f, t, len, loud) {
  const [o] = tone('sine', f, t, len, 0.05 * loud, 0.12, 0.3);
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = 5;
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(len, 0.8));
  lfo.connect(depth).connect(o.frequency);
  lfo.start(t);
  lfo.stop(t + len + 0.4);
}

/**
 * A low drum far away: a falling thump and a little noise.
 * @param {number} t
 * @param {number} loud
 */
function drum(t, loud) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.35);
  g.gain.setValueAtTime(0.22 * loud, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.6);
  o.connect(g);
  g.connect(master);
  g.connect(wet);
  o.start(t);
  o.stop(t + 0.7);
}

/**
 * The echo of a hall: stereo noise that dies away.
 * @param {number} secs
 * @return {!AudioBuffer}
 */
function hall(secs) {
  const n = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
  }
  return buf;
}
