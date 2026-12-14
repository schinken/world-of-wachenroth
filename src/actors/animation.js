// Select the motion for each rig and reduce update frequency at a distance.
import {animateBiped} from './animation/bipeds.js';
import {animateBeast, animateHop, animateMaggot} from './animation/ground-animals.js';
import {animateBird} from './animation/birds.js';

/**
 * Moves a model for one frame: breathing and looking around when standing,
 * walking or running by speed, a blow after strike(), and a fall when dead.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed Metres per second.
 */
export function animate(m, dt, speed) {
  if (m.lazy) {
    // seen from afar: pose every few frames, catching up on the time missed
    m.owed = (m.owed || 0) + dt;
    if (++m.skipped < m.lazy) {
      return;
    }
    dt = m.owed;
    m.owed = 0;
    m.skipped = 0;
  }
  switch (m.kind) {
    case 'orc':
    case 'human':
    case 'peon':
    case 'grunt':
    case 'troll':
      animateBiped(m, dt, speed);
      return;
    case 'boar':
    case 'wolf':
    case 'deer':
    case 'sheep':
    case 'raccoon':
      animateBeast(m, dt, speed);
      return;
    case 'maggot':
      animateMaggot(m, dt, speed);
      return;
    case 'rabbit':
    case 'frog':
      animateHop(m, dt, speed);
      return;
    case 'crow':
    case 'hen':
      // a hen never goes fast enough to fly
      animateBird(m, dt, speed);
      return;
  }
}

// Beyond this many metres a model shows its cheap mesh and is posed less often.
export const FAR = 60;

/**
 * Picks a model's level of detail by its distance from the camera.
 * @param {!Object} m
 * @param {number} d metres
 */
export function lod(m, d) {
  const far = d > FAR;
  m.mesh.geometry = far ? m.far : m.near;
  if (m.held) {
    m.held.visible = !far;
  }
  // every 2nd frame from 60 m, every 4th from 120 m
  m.lazy = far ? (d > FAR * 2 ? 4 : 2) : 0;
}

/**
 * Starts a blow: an axe swing for the orc, a lunge for beasts, a gesture
 * for villagers.
 * @param {!Object} m
 */
export function strike(m) {
  m.hit = 0;
  m.hitKind = Math.random() < 0.35 ? 1 : 0;
}
