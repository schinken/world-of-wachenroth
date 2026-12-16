import {ITEMS} from '../data/items.js';
import {TIPS} from '../data/tips.js';
import {bagFrom, count} from './bag.js';
import {gearFrom} from './equipment.js';
import {createPlayer, updatePools} from './player.js';
import {cleanLog} from './quest-log.js';
import {barFrom, spellsFrom} from './spellbook.js';

// The browser and the server use the same hero format. Keep transient
// fields (including the model, target and mount) out of both saves.
export function heroSave(player) {
  const {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar} = player;
  return {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar};
}

// The title and multiplayer greeting need the level before the hero is restored.
export function savedLevel(saved) {
  return Number.isSafeInteger(saved?.level) && saved.level > 0 ? saved.level : 1;
}

// Keep the live player and its model. New heroes and saves without a usable
// position start near Rainer, facing him.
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

  player.level = savedLevel(saved);
  player.xp = Number.isSafeInteger(saved.xp) && saved.xp >= 0 ? saved.xp : 0;
  player.x = saved.x;
  player.y = saved.y;
  player.log = cleanLog(saved.log);
  player.bag = bagFrom(saved.bag);
  player.copper = Number.isInteger(saved.copper) && saved.copper > 0 ? saved.copper : 0;
  player.spells = spellsFrom(saved.spells);
  player.bar = barFrom(saved.bar, player.spells, id => Object.hasOwn(ITEMS, id));
  const seen = saved.tips?.seen;
  player.tips = {
    off: !!saved.tips?.off,
    seen: Array.isArray(seen) ? seen.filter(id => typeof id === 'string' && Object.hasOwn(TIPS, id)) : [],
  };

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
