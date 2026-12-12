// Model factories for both local beasts and beasts sent by the server.
import {makeBoar, makeCritter, makeMaggot, makeVillager, makeWolf} from '../actors.js';

const MODELS = {
  boar: () => makeBoar(false),
  keiler: () => makeBoar(true),
  wolf: makeWolf,
  alpha: () => makePackWolf('alpha'),
  fuerst: () => makePackWolf('fuerst'),
  dieb: () => makeVillager(THIEF),
  bursche: () => makeVillager(LAD),
  geist: makeGhost,
  wolpertinger: makeWolpertinger,
  waschbaer: makeRaccoon,
  maggot: makeMaggot,
  buck: makeBuck,
};

export function beastModel(kind) {
  return Object.hasOwn(MODELS, kind) ? MODELS[kind]() : MODELS.boar();
}

/**
 * A buck: the deer of the woods, a head taller.
 * @return {!Object}
 */
function makeBuck() {
  const model = makeCritter('deer');
  model.root.scale.setScalar(1.2);
  model.height *= 1.2;
  return model;
}

/**
 * A raccoon, half as big again as a real one, up to the orc's knee.
 * @return {!Object}
 */
function makeRaccoon() {
  const model = makeCritter('raccoon');
  model.root.scale.setScalar(1.5);
  model.height *= 1.5;
  return model;
}

// The thieves: black clothes and caps.
const THIEF = {shirt: '#2a2a30', vest: '#16161a', pants: '#1a1a22', hat: '#141414', beard: '#3a2a1a', hair: '#2a1a10'};
// The lads from Höchstadt, dressed for their Kerwa; and the ghosts, pale.
const LAD = {shirt: '#f2f2ee', vest: '#2a5a8a', pants: '#5a4020', hat: '#2a3a2a', hair: '#8a6a3a'};
const GHOST = {shirt: '#d8e8f0', vest: '#a8c0d0', pants: '#b0c4d0', hat: '#c0d0dc', beard: '#e8f0f4', hair: '#e8f0f4', skin: '#d0e4f0'};

/**
 * A ghost: a villager of old, pale and half there.
 * @return {!Object}
 */
function makeGhost() {
  const model = makeVillager(GHOST);
  // the villagers of a look share their paint: the ghosts get their own
  makeGhost.paint ||= Object.assign(model.mesh.material.clone(), {transparent: true, opacity: 0.55, emissiveIntensity: 0.7});
  model.mesh.material = makeGhost.paint;
  model.mesh.castShadow = false;
  return model;
}

/**
 * The Wolpertinger: a hare as big as a calf, with antlers, wings and fangs.
 * @return {!Object}
 */
function makeWolpertinger() {
  const model = makeCritter('wolpertinger');
  model.root.scale.setScalar(6);
  // its plate goes 1.8 times as high, as for every elite
  model.height = 1.5;
  return model;
}

/**
 * A wolf of the pack in the north: a head bigger, the Fürst much bigger.
 * @param {string} kind
 * @return {!Object}
 */
function makePackWolf(kind) {
  const model = makeWolf();
  const k = kind === 'fuerst' ? 2.2 : 1.5;
  model.root.scale.setScalar(k);
  model.height *= k;
  return model;
}
