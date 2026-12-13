import {TIPS} from '../data/tips.js';
import {ITEMS, bagFrom, count, gearFrom} from '../loot.js';
import {cleanLog} from '../quests.js';
import {barFrom, spellsFrom} from '../spells.js';
import {createPlayer, updatePools} from './player.js';

// The browser and the server use the same hero format. Keep transient
// fields (including the model, target and mount) out of both saves.
const SAVE = 'world-of-wachenroth';

export function heroSave(player) {
  const {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar} = player;
  return {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar};
}

// Keep the live player and its model. New heroes and saves without a usable
// position start near Flo, facing him.
export function restorePlayer(player, saved, name, {npcs, freeSpot}) {
  Object.assign(player, playerFromSave(saved, name));
  if (!saved || !Number.isFinite(player.x) || !Number.isFinite(player.y)) {
    const flo = npcs.find(n => n.id === 'flo');
    [player.x, player.y] = freeSpot(flo.x + 6, flo.y + 4, 0.7);
    player.face = Math.atan2(flo.x - player.x, flo.y - player.y);
  }
  player.heading = player.face;
}

// The title supplies the name even when the server keeps only hero data.
export function playerFromSave(saved, name) {
  const player = createPlayer();
  player.name = name;
  if (!saved) {
    return player;
  }

  player.level = saved.level;
  player.xp = saved.xp;
  player.x = saved.x;
  player.y = saved.y;
  player.log = cleanLog(saved.log);
  player.bag = bagFrom(saved.bag);
  player.copper = Number.isInteger(saved.copper) && saved.copper > 0 ? saved.copper : 0;
  player.spells = spellsFrom(saved.spells);
  player.bar = barFrom(saved.bar, player.spells, id => Object.hasOwn(ITEMS, id));
  const seen = saved.tips?.seen;
  player.tips = {off: !!saved.tips?.off, seen: Array.isArray(seen) ? seen.filter(id => Object.hasOwn(TIPS, id)) : []};

  // Saves from before gear keep the starter axe. An empty gear object
  // means the player deliberately took everything off.
  if (saved.gear) {
    player.gear = gearFrom(saved.gear);
  }
  // The sword used to be a quest reward without an inventory item.
  if (player.log.done.includes('schwert') && player.gear.weapon !== 'schwert' && !count(player.bag, 'schwert')) {
    player.gear.weapon = 'schwert';
  }
  updatePools(player, {refill: true});
  return player;
}

// Access to localStorage itself can throw in a private window. The game
// can still run and send saves to the server.
export function readLocalHero() {
  try {
    return JSON.parse(localStorage.getItem(SAVE));
  } catch {
    return null;
  }
}

export function writeLocalHero(hero) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(hero));
  } catch {
    // No local save available.
  }
}

export function forgetLocalHero() {
  try {
    localStorage.removeItem(SAVE);
  } catch {
    // No local save available.
  }
}
