import {distance} from '../game/combat.js';

// Others are drawn this many milliseconds in the past, between two updates.
const DELAY = 100;

// The server supplies movement, but the client times the death animation.
export function followBeast(beast, player, dt) {
  follow(beast);
  if (beast.dead) {
    beast.speed = 0;
    beast.deadFor += dt;
  }
  return distance(player, beast);
}

/**
 * Remembers where the server says something is now.
 * @param {!Object} o
 * @param {number} x
 * @param {number} y
 * @param {number} face
 * @param {number} speed
 * @param {number=} z
 */
export function track(o, x, y, face, speed, z = 0) {
  const snaps = o.snaps || (o.snaps = []);
  snaps.push({t: performance.now(), x, y, z, face, speed});
  if (snaps.length > 30) {
    snaps.shift();
  }
}

/**
 * Moves something to where it was DELAY ms ago, between the two updates
 * around that moment, so it glides instead of jumping 10 times a second.
 * @param {!Object} o Gets x, y, z, face and speed.
 */
export function follow(o) {
  const snaps = o.snaps;
  if (!snaps || !snaps.length) {
    return;
  }
  const t = performance.now() - DELAY;
  const i = snaps.findIndex(s => s.t >= t);
  if (i <= 0) {
    Object.assign(o, pick(snaps[i < 0 ? snaps.length - 1 : 0]));
    return;
  }
  const a = snaps[i - 1];
  const b = snaps[i];
  const k = (t - a.t) / (b.t - a.t);
  const turn = Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face));
  o.x = a.x + (b.x - a.x) * k;
  o.y = a.y + (b.y - a.y) * k;
  o.z = a.z + (b.z - a.z) * k;
  o.face = a.face + turn * k;
  o.speed = b.speed;
  snaps.splice(0, i - 1);
}

/**
 * @param {!Object} s
 * @return {!Object}
 */
const pick = s => ({x: s.x, y: s.y, z: s.z, face: s.face, speed: s.speed});
