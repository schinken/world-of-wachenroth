// Public API for live sound effects, spatial playback and offline previews.
import {context} from './music.js';
import * as volume from './volume.js';
import {BEDS, FAR, ambientSound, reach, spatial} from './sfx-settings.js';
import {createMixer} from './sfx-mixer.js';

export {BEDS, ambientSound, spatial};
export {SOUNDS, surface} from './sfx-settings.js';

// How many one-shots may sound at once; world sounds wait for room.
const MAX = 12;
let mixer = null;
let lx = 0;
let ly = 0;
let yaw = 0;
// When each one-shot last started.
const started = new Map();

/**
 * Builds the buses on the music's AudioContext once it exists.
 * @return {boolean} Whether sound can play.
 */
function wake() {
  if (mixer) {
    return true;
  }
  const c = context();
  if (!c) {
    return false;
  }
  mixer = createMixer(c);
  volume.listen(mixer.loudness);
  return true;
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
  if (!wake() || !volume.get(bus)) {
    return;
  }
  const {ctx, ends} = mixer;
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
  mixer.voice(name, t, gain, pan);
}

// How often each sound played, for tools.
export const STATS = {};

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
  const position = x !== undefined && loud ? spatial(x - lx, y - ly, yaw, FAR, 8) : undefined;
  mixer.setBed(name, loud, position);
}

/**
 * Renders sounds without playing them, for tools: all `names` start at once
 * (one-shots, or beds at full loudness) in an offline context, at the
 * volumes the sliders are set to.
 * @param {!Array<string>} names
 * @param {number} secs
 * @return {!Promise<!AudioBuffer>}
 */
export async function render(names, secs) {
  const ctx = new OfflineAudioContext(2, Math.floor(44100 * secs), 44100);
  const preview = createMixer(ctx);
  for (const name of names) {
    if (BEDS.includes(name)) {
      preview.setBed(name, 1).value = 1;
    } else {
      preview.voice(name, 0.05, 1, 0);
    }
  }
  return ctx.startRendering();
}
