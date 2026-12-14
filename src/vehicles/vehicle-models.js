/**
 * @fileoverview The machines of Wachenroth as dwarf and goblin steam
 * contraptions: riveted iron, brass, big wheels and smoke stacks. Each
 * model is built once from parts with painted textures out of one atlas
 * (vehicle-textures.js), in full and as a coarser far version.
 *
 * A model is built in its own space: ground at y 0, nose towards +x, its
 * right side towards +z. What turns (wheels, flywheels, the mixer drum) is
 * a part of its own, built about its own z axis, so it can spin.
 */

import {withDetail} from './vehicle-kit.js';
import {wheelBag} from './wheels.js';
import {buggy} from './models/buggy.js';
import {tractor} from './models/tractor.js';
import {trailer} from './models/trailer.js';
import {drumBag, mixer} from './models/mixer.js';
import {lorry} from './models/lorry.js';
import {dumper} from './models/dumper.js';
import {digger} from './models/digger.js';
import {fireEngine} from './models/fire-engine.js';

export {at, tint} from './vehicle-kit.js';
export {geometryOf, material} from './vehicle-material.js';

// The colours of the dwarf cars.
export const CAR_COLORS = ['#b8322a', '#2e7a3a', '#2a5aa8', '#c8902a', '#6a3a8a', '#d8d0b8', '#3a3a40'];

/**
 * Builds a vehicle body, its moving parts, dimensions and attachment points.
 * Each part has a shape key, position, axis (turn and lean), spin rate
 * and steering flag. Road parts spin with distance, time parts continuously.
 * @param {string} name 'buggy:<colour index>', 'tractor:<paint index>', 'trailer:<load>',
 *     'mixer', 'lorry', 'dumper', 'digger' or 'fire'.
 * @param {boolean} low The far version.
 * @return {!Object}
 */
export function model(name, low) {
  return grown(withDetail(low, () => buildModel(name)));
}

function buildModel(name) {
  const [kind, arg] = name.split(':');
  switch (kind) {
    case 'buggy':
      return buggy(CAR_COLORS[+arg], 17 + +arg);
    case 'tractor':
      return tractor(+arg);
    case 'trailer':
      return trailer(arg);
    case 'mixer':
      return mixer();
    case 'lorry':
      return lorry();
    case 'dumper':
      return dumper();
    case 'digger':
      return digger();
    default:
      return fireEngine();
  }
}

// Everything is built a size too big, the way the world is: next to an orc
// a machine built true to size looks like a toy.
const SCALE = 1.25;

/**
 * Scales a built model by SCALE, its parts and measures with it.
 * @param {!Object} out
 * @return {!Object}
 */
function grown(out) {
  out.body.pos = out.body.pos.map(v => v * SCALE);
  for (const p of out.parts) {
    p.at = p.at.map(v => v * SCALE);
    if (p.spin === 'road') {
      p.rate /= SCALE;
    }
  }
  out.stacks = out.stacks.map(q => q.map(v => v * SCALE));
  out.seat = out.body.seat && out.body.seat.map(v => v * SCALE);
  out.len *= SCALE;
  out.wid *= SCALE;
  out.hook = out.hook && out.hook.map(v => v * SCALE);
  out.bar = out.bar && out.bar * SCALE;
  return out;
}

/**
 * Builds a turning part by its key.
 * @param {string} key
 * @param {boolean} low
 * @return {!Object}
 */
export function partBag(key, low) {
  const out = withDetail(low, () => {
    if (key === 'drum') return drumBag();
    const [, r, w, color, type] = key.split(':');
    return wheelBag(+r, +w, color, type);
  });
  out.pos = out.pos.map(v => v * SCALE);
  return out;
}
