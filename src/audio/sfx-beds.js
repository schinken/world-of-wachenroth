import {TRIM} from './sfx-settings.js';
import {vary} from './sfx-synth.js';

// Continuous background loops share the mixer's noise buffers.
export function createBeds({ctx, NOISE, CRACKLE, filter}) {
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

  return makeBed;
}
