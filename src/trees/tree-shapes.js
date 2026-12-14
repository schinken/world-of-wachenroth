/**
 * @fileoverview The shapes of trees, bushes and ground cover, one unit high:
 * twisted trunks with flared roots wrapped in painted bark, and crowns of
 * alpha-tested leaf cards whose normals bulge out like a ball so they shade
 * softly. Far away each plant becomes cards with baked pictures of it.
 */

import {broadleaf, dead, fir, palm, steppe} from './tree-models.js';
import {bramble, bush, crossed, fern, jungle, lily} from './undergrowth.js';
import {fallen, palisade, stump} from './timber.js';

export {FADE, plantMaterial} from './tree-material.js';
export {bakeImpostors, cardShape, impostorMaterials} from './tree-impostors.js';

// The game and the tree preview use the same variants, seeds and order.
const builders = new Map([
  ['oak', () => broadleaf('leaf', 5)],
  ['oak2', () => broadleaf('leaf', 9)],
  ['lime', () => broadleaf('lime', 7, 1.25)],
  ['autumn', () => broadleaf('autumn', 6)],
  ['apple', () => broadleaf('bush', 15, 0.9)],
  ['fir', () => fir(3)],
  ['fir2', () => fir(4, 0.75)],
  ['steppe', () => steppe('steppe', 8)],
  ['steppe2', () => steppe('steppe', 12)],
  ['dead', () => dead(10)],
  ['palm', () => palm(16)],
  ['bramble', () => bramble(17)],
  ['bush', () => bush('bush', 11)],
  ['shrub', () => bush('leaf', 14)],
  ['drybush', () => bush('autumn', 21)],
  ['stump', () => stump(18)],
  ['log', () => fallen(19)],
  ['fern', () => fern(13)],
  ['jungle', () => jungle(22)],
  ['grass', () => crossed('grass', 3, 0.6)],
  ['flowers', () => crossed('flowers', 3, 0.6)],
  ['hay', () => crossed('hay', 3, 0.6)],
  ['mushroom', () => crossed('mushroom', 2, 0)],
  ['reed', () => crossed('reed', 3, 0.5)],
  ['lily', lily],
  ['palisade', () => palisade(20)],
]);
export const KINDS = [...builders.keys()];

/**
 * Builds the shape of a kind of plant.
 * @param {string} kind
 * @return {!THREE.BufferGeometry}
 */
export function shapeOf(kind) {
  const build = builders.get(kind);
  if (!build) throw new Error(`no plant ${kind}`);
  return build();
}
