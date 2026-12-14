import * as volume from './volume.js';
import {TRIM, ambientSound} from './sfx-settings.js';
import {createSynth} from './sfx-synth.js';
import {createEffects} from './sfx-effects.js';
import {createBeds} from './sfx-beds.js';

// Master loudness of the effects; the music plays at 0.14 under it.
const VOLUME = 0.55;

// Keep live playback and offline renders on separate audio graphs.
export function createMixer(ctx) {
  // When the one-shots now sounding end.
  const ends = [];
  // The beds by name: {gain, pan}.
  const beds = new Map();
  // a soft limiter, so a pile of blows never clips
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.knee.value = 6;
  limit.ratio.value = 8;
  limit.attack.value = 0.002;
  limit.release.value = 0.15;
  limit.connect(ctx.destination);
  const shots = ctx.createGain();
  const around = ctx.createGain();
  shots.connect(limit);
  around.connect(limit);
  shots.gain.value = VOLUME * volume.get('sfx');
  around.gain.value = VOLUME * volume.get('ambient');
  const verb = ctx.createConvolver();
  const synth = createSynth(ctx);
  verb.buffer = synth.impulse;
  const back = ctx.createGain();
  back.gain.value = 0.35;
  verb.connect(back).connect(shots);
  const sound = createEffects(synth);
  const makeBed = createBeds(synth);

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
   * Builds one sound into its own little bus and lets it stop itself.
   * @param {string} name
   * @param {number} t
   * @param {number} gain
   * @param {number} pan
   */
  function voice(name, t, gain, pan) {
    const bus = ambientSound(name) ? around : shots;
    const g = ctx.createGain();
    g.gain.value = gain * (TRIM[name] ?? 1);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(bus);
    // far sounds sound more of the echo
    const send = ctx.createGain();
    send.gain.value = 0.15 + 0.5 * (1 - gain);
    p.connect(send).connect(verb);
    const {last, lastEnd} = synth.schedule(() => sound(name, g, t));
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

  function setBed(name, loud, position = [1, 0]) {
    if (!beds.has(name)) {
      if (!loud) return;
      beds.set(name, makeBed(name, name === 'cast' ? shots : around));
    }
    const [distanceGain, pan] = position ?? [0, 0];
    const b = beds.get(name);
    const t = ctx.currentTime;
    b.gain.gain.setTargetAtTime(loud * distanceGain, t, name === 'cast' ? 0.05 : 0.3);
    b.pan.pan.setTargetAtTime(pan, t, 0.2);
    return b.gain.gain;
  }

  return {ctx, ends, voice, setBed, loudness};
}
