import * as THREE from 'three';
import {
  bannerLine,
  bannerParts,
  barricade,
  drum,
  grave,
  hideWall,
  hut,
  pavilion,
  skeleton,
  skullPole,
  spikeRow,
  tepee,
  totem,
  tusks,
  watchtower,
} from './prop-camp.js';
import {fireBag} from './prop-effects.js';
import {brazierParts, campfire, dummy, lanternPost, tiki, torch, weaponRack} from './prop-gear.js';
import {at, bag, bale, crate, sack, withDetail} from './prop-kit.js';
import {barrel, boat, cart, haystack, pile, stall, well, woodpile} from './prop-market.js';
import {VILLAGE_KINDS, villageProp} from './prop-village.js';
import {bones, boulder, bramble, fencePost, mushrooms, pebbles, roost, spikyHut, spire, stump, thornWall} from './prop-wild.js';

// ------------------------------------------------------------- templates

// Every prop by name, with how many variants of it are built.
export const KINDS = [
  ['barrel', 2],
  ['crate', 2],
  ['pile', 6],
  ['cart', 4],
  ['haystack', 2],
  ['bale', 1],
  ['boulder', 6],
  ['rock', 6],
  ['spire', 6],
  ['skeleton', 3],
  ['watchtower', 2],
  ['barricade', 3],
  ['tepee', 3],
  ['hut', 1],
  ['totem', 3],
  ['drum', 1],
  ['campfire', 3],
  ['weaponRack', 2],
  ['dummy', 2],
  ['torch', 3],
  ['tiki', 3],
  ['lanternPost', 3],
  ['well', 1],
  ['stall', 4],
  ['mushrooms', 4],
  ['bramble', 4],
  ['spikyHut', 3],
  ['thornWall', 3],
  ['boat', 1],
  ['roost', 1],
  ['fencePost', 4],
  ['stump', 6],
  ['pebbles', 8],
  ['bones', 4],
  ['brazier', 1],
  ['skullPole', 3],
  ['sacks', 3],
  ['spikeRow', 3],
  ['hideWall', 3],
  ['tusks', 6],
  ['bannerLine', 2],
  ['pavilion', 3],
  ['woodpile', 3],
  ['grave', 3],
  ['banner', 1],
  ...VILLAGE_KINDS,
];

const TEMPLATES = new Map();

/**
 * A prop built in its own space, made once per variant and detail.
 * @param {string} name
 * @param {number} v Variant.
 * @param {boolean=} low The far version.
 * @return {!Object} A bag b and a bag of flames f.
 */
export function template(name, v, low = false) {
  const key = `${name}:${v}:${low ? 1 : 0}`;
  if (TEMPLATES.has(key)) {
    return TEMPLATES.get(key);
  }
  const b = bag();
  const f = fireBag();
  const seed = 101 + v * 37;
  withDetail(low, () => buildTemplate(name, v, b, f, seed));
  const t = {b, f};
  TEMPLATES.set(key, t);
  return t;
}

function buildTemplate(name, v, b, f, seed) {
  switch (name) {
    case 'barrel':
      barrel(b, 0.32 + v * 0.04, 0.9 + v * 0.1);
      break;
    case 'crate':
      crate(b, 0.75 + v * 0.2);
      break;
    case 'pile':
      pile(b, seed);
      break;
    case 'cart':
      cart(b, v % 2 === 0, seed);
      break;
    case 'haystack':
      haystack(b, seed);
      break;
    case 'bale':
      bale(b, new THREE.Matrix4());
      break;
    case 'boulder':
      boulder(
        b,
        seed,
        [
          [1.1, 0.9, 0.85],
          [1, 1, 1],
          [1.15, 0.85, 0.75],
          [0.85, 0.9, 0.95],
          [1.05, 0.95, 0.9],
          [1.2, 0.95, 0.8],
        ][v],
      );
      break;
    case 'rock':
      boulder(
        b,
        seed,
        [
          [1.1, 0.9, 0.85],
          [1, 1, 1],
          [1.15, 0.85, 0.75],
          [0.85, 0.9, 0.95],
          [1.05, 0.95, 0.9],
          [1.2, 0.95, 0.8],
        ][v],
        0,
      );
      break;
    case 'spire':
      spire(b, seed, 1);
      break;
    case 'skeleton':
      skeleton(b, seed, 1);
      break;
    case 'watchtower':
      watchtower(b, seed);
      break;
    case 'barricade':
      barricade(b, 5 + v, seed);
      break;
    case 'tepee':
      tepee(b, seed);
      break;
    case 'hut':
      hut(b);
      break;
    case 'totem':
      totem(b, seed);
      break;
    case 'drum':
      drum(b);
      break;
    case 'campfire':
      campfire(b, f, seed, v > 0);
      break;
    case 'weaponRack':
      weaponRack(b, seed);
      break;
    case 'dummy':
      dummy(b, seed);
      break;
    case 'torch':
      torch(b, f, seed);
      break;
    case 'tiki':
      tiki(b, f, seed);
      break;
    case 'lanternPost':
      lanternPost(b, seed, v === 2);
      break;
    case 'well':
      well(b);
      break;
    case 'stall':
      stall(b, seed + v);
      break;
    case 'mushrooms':
      mushrooms(b, seed);
      break;
    case 'bramble':
      bramble(b, seed, 1);
      break;
    case 'spikyHut':
      spikyHut(b, seed);
      break;
    case 'thornWall':
      thornWall(b, 5 + v, seed);
      break;
    case 'boat':
      boat(b);
      break;
    case 'roost':
      roost(b, seed);
      break;
    case 'fencePost':
      fencePost(b, seed);
      break;
    case 'stump':
      stump(b, seed);
      break;
    case 'pebbles':
      pebbles(b, seed);
      break;
    case 'bones':
      bones(b, seed);
      break;
    case 'brazier':
      brazierParts(b, null);
      break;
    case 'skullPole':
      skullPole(b, seed);
      break;
    case 'spikeRow':
      spikeRow(b, 6 + v * 2, seed);
      break;
    case 'hideWall':
      hideWall(b, 6.4 + v * 3.2, seed);
      break;
    case 'tusks':
      tusks(b, 3.2 + v * 2);
      break;
    case 'bannerLine':
      bannerLine(b, 8 + v * 4);
      break;
    case 'woodpile':
      woodpile(b, seed);
      break;
    case 'pavilion':
      pavilion(b, seed);
      break;
    case 'grave':
      grave(b, v);
      break;
    case 'sacks':
      for (let k = 0; k < 2 + v; k++) {
        sack(b, at(Math.cos(k * 2.1) * 0.5, 0, Math.sin(k * 2.1) * 0.5), seed + k);
      }
      break;
    case 'banner':
      bannerParts(b);
      break;
    default:
      villageProp(name, v, b, seed);
  }
}
