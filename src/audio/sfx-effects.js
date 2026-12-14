import {vary} from './sfx-synth.js';

// Bind the sound recipes once per audio context.
export function createEffects({ctx, env, filter, hiss, noise, run, thump, tone, whoosh}) {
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

  return sound;
}
