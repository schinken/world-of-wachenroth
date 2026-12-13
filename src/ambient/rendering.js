import * as THREE from 'three';
import {animate, lod, makeGrunt, makePeon, makeVillager} from '../actors.js';
import * as hud from '../hud.js';
import {standAt} from '../props/props.js';
import {LOOKS} from './cast.js';
import {SHOW} from './common.js';

// Name plates show this close, speech bubbles this close.
const PLATE = 13;
const BUBBLE = 40;

/** Adds the look of speech bubbles and the small name plates. */
export function addStyle() {
  const style = document.createElement('style');
  style.textContent = `
    .amb-say {
      position: absolute; left: 0; top: 0; max-width: 210px; padding: 4px 9px 5px;
      background: rgba(12, 8, 4, 0.72); color: #fff8e8; border: 1px solid #c8a050;
      border-radius: 10px; font: 15px/1.2 Alegreya, Georgia, serif; text-align: center;
      white-space: normal; width: max-content; pointer-events: none;
      text-shadow: 0 1px 1px #000;
    }
    .amb-say::after {
      content: ''; position: absolute; left: 50%; bottom: -8px; margin-left: -7px;
      border: 7px solid transparent; border-top-color: #c8a050; border-bottom: 0;
    }
    .plate.amb b { font-size: 12px; color: #9fe57a; }
    .plate.amb small { font-size: 11px; }
    .plate.amb .mark { display: none; }
    #chat .say { color: #f4f0e8; }
  `;
  document.head.append(style);
}

/**
 * Makes somebody's model.
 * @param {!Object} def
 * @return {!Object}
 */
export function makeModel(def) {
  switch (def.model) {
    case 'peon':
      return makePeon();
    case 'grunt':
      return makeGrunt();
    default:
      return makeVillager(LOOKS[def.look]);
  }
}

/**
 * Shows a speech bubble over somebody.
 * @param {!Object} a
 * @param {string} text
 */
export function say(a, text) {
  if (!a.bubble) {
    a.bubble = document.createElement('div');
    a.bubble.className = 'amb-say';
    a.bubble.style.display = 'none';
    document.getElementById('plates').append(a.bubble);
  }
  a.bubble.textContent = text;
  a.sayT = 2.5 + text.length * 0.05;
}

const v3 = new THREE.Vector3();

/**
 * Where a point above somebody lands on the screen, or null off it.
 * @param {!Object} a
 * @param {number} up
 * @param {!THREE.Camera} camera
 * @return {?Array<number>}
 */
function screenAt(a, up, camera) {
  v3.set(a.x, standAt(a.x, a.y) + up, a.y).project(camera);
  if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) {
    return null;
  }
  return [((v3.x + 1) / 2) * innerWidth, ((1 - v3.y) / 2) * innerHeight];
}

/**
 * Poses and places somebody's model, plate and bubble.
 * @param {!Object} a
 * @param {number} dt
 * @param {!THREE.Camera} camera
 */
export function draw(a, dt, camera) {
  const m = a.model;
  const show = a.dist < SHOW;
  m.root.visible = show;
  const height = m.height * m.root.scale.y;
  const talking = a.bubble && a.sayT > 0;
  if (a.bubble) {
    a.sayT -= dt;
    const at = show && talking && a.dist < BUBBLE ? screenAt(a, height + 0.25, camera) : null;
    a.bubble.style.display = at ? '' : 'none';
    if (at) {
      a.bubble.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
    }
  }
  if (a.dist < PLATE && !a.plate) {
    const def = a.def;
    a.plate = hud.plate(def.name || def.title, 'npc amb', def.name ? def.title || '' : '');
  }
  if (a.plate) {
    hud.place(a.plate, show && a.dist < PLATE && !talking ? screenAt(a, height, camera) : null);
  }
  if (!show) {
    return;
  }
  lod(m, Math.hypot(a.x - camera.position.x, a.y - camera.position.z));
  // the sun's shadow map only reaches so far round the hero
  m.mesh.castShadow = a.dist < 60;
  m.root.position.set(a.x, standAt(a.x, a.y), a.y);
  m.root.rotation.y = a.face;
  m.act = a.waveT > 0 ? (a.def.group === 'kid' ? 'cheer' : 'wave') : a.act;
  animate(m, dt, a.speed);
}
