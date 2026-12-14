/**
 * A random factor near 1.
 * @param {number} spread
 * @return {number}
 */
export const vary = spread => 1 + (Math.random() * 2 - 1) * spread;

// Each mixer owns its buffers and tracks the last source of each one-shot.
export function createSynth(ctx) {
  const impulse = echo(1.1);
  const NOISE = noiseBuffer(2);
  const CRACKLE = crackleBuffer(3);
  let last = null;
  let lastEnd = 0;

  function schedule(build) {
    last = null;
    lastEnd = 0;
    build();
    return {last, lastEnd};
  }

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

  return {ctx, impulse, NOISE, CRACKLE, schedule, run, env, filter, noise, hiss, tone, thump, whoosh};
}
