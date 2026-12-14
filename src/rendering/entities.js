import {makeCritter, makeVillager} from '../actors.js';
import {gatherable} from '../data/gatherables.js';
import {CRITTER_DENS, DENS, ITEM_DENS} from '../data/spawns.js';
import {pickDenSpot, spawnBeast} from '../game/beasts.js';
import * as hud from '../hud.js';
import {banner, brazier, standAt as groundAt} from '../props/props.js';
import {NPCS} from '../data/npcs.js';
import * as trees from '../trees/trees.js';
import * as world from '../world.js';
import {beastModel} from './beast-models.js';
import {itemModel} from './gatherable-models.js';

const {POI} = world;
const TAU = Math.PI * 2;

// Around a quest giver: where their banner and brazier may stand.
const BESIDE = [
  [2.5, 1],
  [-2.5, -1.5],
  [1, 2.5],
  [-1.5, 2.5],
  [2.5, -1.5],
  [-2.5, 1],
  [1, -2.5],
  [-1, -2.5],
];

/**
 * A free spot beside a quest giver, off the road, not taken yet.
 * @param {number} x
 * @param {number} y
 * @param {!Array<!Array<number>>} taken
 * @return {!Array<number>}
 */
function beside(x, y, taken) {
  for (const [dx, dy] of BESIDE) {
    const p = world.freeSpot(x + dx, y + dy, 0.6);
    if (!trees.onRoad(...p) && taken.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.2)) {
      taken.push(p);
      return p;
    }
  }
  return world.freeSpot(x + BESIDE[taken.length][0], y + BESIDE[taken.length][1], 0.6);
}

// Critters, gathering spots and the spawn exporter use the same map.
export const inDen = den => pickDenSpot(den, world);

export function spawn(m) {
  spawnBeast(m, world);
  m.model.fallen = 0;
  m.model.root.visible = true;
  label(m);
}

/**
 * Writes a beast's name and level on its plate.
 * @param {!Object} m
 */
export function label(m) {
  m.plate.querySelector('b').textContent = `${m.name} (${m.level}${m.elite ? '+' : ''})`;
}

// Keep these arrays stable when a server snapshot replaces the local entities.
// Both modes use the same scene factories for models and name plates.
export function createEntities(scene) {
  const flames = [];

  const npcs = NPCS.map(d => {
    const [x, y] = world.freeSpot(...(d.at || POI[d.poi]), 1.5);
    const model = makeVillager(d.look);
    scene.add(model.root);
    const taken = [];
    const [bx, by] = beside(x, y, taken);
    scene.add(banner(bx, by));
    const [fx, fy] = beside(x, y, taken);
    const fire = brazier(fx, fy);
    flames.push(fire.userData.flame);
    scene.add(fire);
    const npc = {...d, poi: d.poi || 'street', x, y, face: 0, model, plate: hud.plate(d.name, 'npc', d.title)};
    model.root.userData.owner = npc;
    return npc;
  });

  /**
   * A new beast in the scene, with its name plate, not yet placed.
   * @param {string} kind
   * @return {!Object}
   */
  function beast(kind) {
    const model = beastModel(kind);
    const m = {kind, model, face: Math.random() * TAU, speed: 0};
    m.plate = hud.plate('', 'hostile');
    model.root.userData.owner = m;
    scene.add(model.root);
    return m;
  }

  // The beasts in play: our own offline, the server's online.
  const mobs = [];
  for (const den of DENS) {
    for (let i = 0; i < den.n; i++) {
      const m = beast(den.kind);
      m.den = den;
      spawn(m);
      mobs.push(m);
    }
  }

  // ------------------------------------------------------- critters

  const critters = [];
  for (const den of CRITTER_DENS) {
    for (let i = 0; i < den.n; i++) {
      const [x, y] = inDen(den);
      const model = makeCritter(den.kind);
      scene.add(model.root);
      critters.push({den, model, x, y, tx: x, ty: y, face: Math.random() * TAU, wait: Math.random() * 5, flee: 0, speed: 0});
    }
  }

  /**
   * Something to gather, in the scene with its name plate.
   * @param {string} what
   * @param {number} x
   * @param {number} y
   * @return {!Object}
   */
  function makeItem(what, x, y) {
    const model = itemModel(what);
    const {name, runner} = gatherable(what);
    const item = {what, x, y, model, away: 0, name, runner};
    if (runner) {
      Object.assign(item, {hx: x, hy: y, tx: x, ty: y, face: Math.random() * TAU, speed: 0, wait: 0, flee: 0, puff: 0});
    }
    model.position.set(x, groundAt(x, y), y);
    model.rotation.y = Math.random() * TAU;
    model.userData.owner = item;
    item.plate = hud.plate(item.name, 'item');
    scene.add(model);
    return item;
  }

  // The things to gather in play: our own offline, the server's (and our own
  // sword) online.
  const items = [];
  for (const den of ITEM_DENS) {
    for (let i = 0; i < den.n; i++) {
      let x;
      let y;
      if (den.what === 'carp') {
        // spread over the pond
        const a = (i / den.n) * TAU;
        [x, y] = [den.x + Math.cos(a) * 18, den.y + Math.sin(a) * 9];
      } else {
        [x, y] = inDen(den);
      }
      const it = makeItem(den.what, x, y);
      it.den = den;
      items.push(it);
    }
  }
  return {npcs, flames, mobs, critters, items, beast, makeItem};
}
