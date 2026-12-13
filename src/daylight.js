// The light of the game's own day: where the sun or the moon stands and
// what colours the hour has. No three.js in here, so tests/unit/daylight-check.js can run it.

// A day of the game lasts this many minutes: five minutes an hour, so an
// evening of play sees sun, dusk and night (the old World of Warcraft follows
// the real clock, and who plays after work only ever sees the night).
export const DAY_MINUTES = 120;

/**
 * The hour of the game's day at a moment of the real clock: the same for
 * everybody whose clock is right, with no server telling it.
 * @param {number} ms Milliseconds since 1970, as Date.now().
 * @return {number} 0 to 24.
 */
export const hourAt = ms => ((ms / (DAY_MINUTES * 60000)) % 1) * 24;

const NIGHT = {
  sun: '#9fb4f0',
  sunPower: 1.5,
  sky: '#7088c8',
  ground: '#3a4264',
  skyPower: 1.5,
  haze: '#263458',
  top: '#070b1e',
  glow: '#27375c',
  disc: '#cfd8f0',
  stars: 1,
  shade: 0.3,
  lamps: 1,
};
const DAY = {
  sun: '#ffd8a0',
  sunPower: 3.0,
  sky: '#cfdcff',
  ground: '#7a5a3a',
  skyPower: 1.25,
  haze: '#aab6cc',
  top: '#2a63b8',
  glow: '#f0cf96',
  disc: '#fff0c8',
  stars: 0,
  shade: 1,
  lamps: 0,
};
const DAWN = {
  sun: '#ff9c60',
  sunPower: 1.6,
  sky: '#b0a8c8',
  ground: '#6a4a3a',
  skyPower: 1.35,
  haze: '#c9a9a4',
  top: '#3c5a9c',
  glow: '#ffb478',
  disc: '#ffd0a0',
  stars: 0,
  shade: 0.75,
  lamps: 0.6,
};
const DUSK = {...DAWN, sun: '#ff8a50', haze: '#c49a94', top: '#34467e', glow: '#ff9a5c', disc: '#ffc090'};

// The hours at which the light is exactly one of the above; in between it blends.
const KEYS = [
  [0, NIGHT],
  [4.5, NIGHT],
  [6, DAWN],
  [8, DAY],
  [17.5, DAY],
  [19.5, DUSK],
  [21.5, NIGHT],
  [24, NIGHT],
];
const RISE = 5.5;
const SET = 20.5;

/**
 * The light at an hour of the day.
 * @param {number} hour 0 to 24.
 * @return {{from: !Object, to: !Object, mix: number, dir: !Array<number>, power: number}}
 *     Two sets of colours and how far the hour is from the first to the
 *     second; where the sun (by night the moon) stands, x east, y up, z
 *     south; and how much of its light is there, none while it sits on the
 *     horizon, so nobody sees the moon take over from the sun.
 */
export function at(hour) {
  const k = KEYS.findIndex(([h]) => h > hour);
  const [h0, from] = KEYS[k - 1] || KEYS.at(-2);
  const [h1, to] = KEYS[k] || KEYS.at(-1);
  const day = hour >= RISE && hour < SET;
  const a = (day ? (hour - RISE) / (SET - RISE) : ((hour - SET + 24) % 24) / (24 - SET + RISE)) * Math.PI;
  const dir = [Math.cos(a), Math.sin(a), 0.45];
  const len = Math.hypot(...dir);
  return {from, to, mix: (hour - h0) / (h1 - h0), dir: dir.map(v => v / len), power: Math.min(1, Math.sin(a) * 8)};
}
