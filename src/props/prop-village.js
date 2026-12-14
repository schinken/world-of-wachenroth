/**
 * @fileoverview The props of a lived-in village and its fields, in the
 * style of Goldshire and Lakeshire: wagons and carts, hay, barrels and
 * crates, firewood, troughs and a pump, street lamps and shop signs, flower
 * boxes, benches, laundry, beehives, scarecrows, gates, milestones, wayside
 * crosses and shrines, a maypole, coops, dog houses and outhouses.
 *
 * Built with prop-kit.js and placed by prop-village-placement.js.
 */

import * as carts from './village/carts.js';
import * as farming from './village/farming.js';
import * as furniture from './village/furniture.js';
import * as decorations from './village/decorations.js';
import * as structures from './village/structures.js';

// Each builder receives the triangle bag, variant number and random seed.
const MODELS = [
  ['wagon', 3, carts.wagon],
  ['carriage', 2, carts.carriage],
  ['brokenCart', 1, (b, v, seed) => carts.brokenCart(b, seed)],
  ['handcart', 4, carts.handcart],
  ['wheelbarrow', 2, carts.wheelbarrow],
  ['roundBale', 3, farming.roundBale],
  ['baleStack', 2, farming.baleStack],
  ['grain', 2, farming.grain],
  ['barrelStack', 2, farming.barrelStack],
  ['crateStack', 2, farming.crateStack],
  ['appleCrates', 2, farming.appleCrates],
  ['firewood', 2, farming.firewood],
  ['trough', 2, furniture.trough],
  ['pump', 1, furniture.pump],
  ['streetLamp', 2, decorations.streetLamp],
  ['shopSign', 8, decorations.shopSign],
  ['flowerBox', 3, decorations.flowerBox],
  ['bench', 2, furniture.bench],
  ['picnic', 1, (b, v, seed) => furniture.picnic(b, seed)],
  ['laundry', 2, furniture.laundry],
  ['beehives', 1, farming.beehives],
  ['scarecrow', 2, farming.scarecrow],
  ['feeder', 1, farming.feeder],
  ['gate', 3, structures.gate],
  ['milestone', 1, decorations.milestone],
  ['wayCross', 1, (b, v, seed) => decorations.wayCross(b, seed)],
  ['marterl', 1, decorations.marterl],
  ['mailbox', 2, decorations.mailbox],
  ['ladder', 1, furniture.ladder],
  ['anvil', 1, furniture.anvil],
  ['grindstone', 1, furniture.grindstone],
  ['coop', 1, structures.coop],
  ['doghouse', 1, structures.doghouse],
  ['outhouse', 1, structures.outhouse],
  ['stoneWall', 2, structures.stoneWall],
  ['pumpkins', 2, farming.pumpkins],
  ['maypole', 1, (b, v, seed) => decorations.maypole(b, seed)],
];
export const VILLAGE_KINDS = MODELS.map(([name, count]) => [name, count]);
const builders = new Map(MODELS.map(([name, , build]) => [name, build]));

// How far off, in metres, the small ones are still drawn.
export const VILLAGE_CLUTTER = [
  ['wagon', 260],
  ['carriage', 260],
  ['brokenCart', 200],
  ['baleStack', 220],
  ['roundBale', 320],
  ['scarecrow', 260],
  ['wayCross', 300],
  ['marterl', 260],
  ['streetLamp', 240],
  ['coop', 200],
  ['feeder', 180],
  ['outhouse', 180],
  ['stoneWall', 220],
  ['flowerBox', 70],
  ['pumpkins', 80],
  ['mailbox', 90],
  ['appleCrates', 90],
  ['grain', 100],
  ['anvil', 90],
  ['grindstone', 100],
  ['ladder', 110],
  ['wheelbarrow', 100],
  ['bench', 110],
  ['picnic', 120],
  ['doghouse', 110],
  ['milestone', 130],
  ['handcart', 130],
  ['beehives', 120],
  ['laundry', 130],
  ['trough', 130],
  ['pump', 140],
  ['shopSign', 150],
  ['barrelStack', 150],
  ['crateStack', 150],
  ['firewood', 150],
  ['gate', 160],
];

/**
 * Builds a village prop's template.
 * @param {string} name
 * @param {number} v
 * @param {!Object} b
 * @param {number} seed
 * @return {boolean} Whether the name was one of these.
 */
export function villageProp(name, v, b, seed) {
  const build = builders.get(name);
  if (!build) return false;
  build(b, v, seed);
  return true;
}
