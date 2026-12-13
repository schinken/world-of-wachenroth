import {hash} from '../world-math.js';
import {model} from './vehicle-models.js';

// Every machine: its model, where it is, and its instances in the batch.
export const VEHICLES = [];

// Built models by name.
const MODELS = new Map();

/**
 * A built model, by name.
 * @param {string} name
 * @return {!Object}
 */
export function spec(name) {
  if (!MODELS.has(name)) {
    MODELS.set(name, model(name, false));
  }
  return MODELS.get(name);
}

/**
 * A new machine.
 * @param {string} name
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading: 0 east, PI/2 south.
 * @return {!Object}
 */
export function make(name, x, y, a) {
  const puff = hash(Math.round(x), Math.round(y));
  const v = {name, m: spec(name), x, y, a, dist: 0, steer: 0, speed: 0, lod: 0, body: -1, ids: [], puff, warm: puff < 0.4};
  VEHICLES.push(v);
  return v;
}
