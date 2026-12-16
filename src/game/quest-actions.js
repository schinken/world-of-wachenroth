// Quest actions that update both the quest log and the hero's inventory.
import {ITEMS} from '../data/items.js';
import {canStow, count, stow, take} from './bag.js';
import {awardExperience} from './progression.js';
import {accept, deliver, finish} from './quest-log.js';

export function acceptQuest(player, q) {
  const {kind, what, to} = q.goal;
  const quantity = kind === 'deliver' ? to.length : 0;
  if (quantity && !canStow(player.bag, what, quantity)) {
    return {error: 'full'};
  }
  if (!accept(player.log, q.id)) {
    return {error: 'unavailable'};
  }
  for (let i = 0; i < quantity; i++) {
    stow(player.bag, what);
  }
  return {quantity};
}

// A villager can be waiting for two different deliveries at once. Older
// saves may already have the quest without all its delivery items.
export function deliverTo(player, npcId) {
  const deliveries = deliver(player.log, npcId);
  for (const q of deliveries) {
    take(player.bag, q.goal.what);
  }
  return deliveries;
}

// Finish and grant every reward before the UI or a level-up can trigger a save.
export function completeQuest(player, q) {
  const {bag, log} = player;
  const item = q.sword ? 'schwert' : null;
  if (item && !canStow(bag, item)) {
    return {error: 'full'};
  }
  if (!finish(log, q.id)) {
    return {error: 'unavailable'};
  }

  const {kind, what, n, with: tool} = q.goal;
  if (kind === 'collect' && ITEMS[what]?.kind === 'quest') {
    take(bag, what, Math.min(n, count(bag, what)));
  }
  if (tool) {
    take(bag, tool, count(bag, tool));
  }
  if (item) {
    stow(bag, item);
  }
  const copper = q.copper || 0;
  player.copper += copper;
  const levels = [];
  awardExperience(player, q.xp, level => levels.push(level));
  return {xp: q.xp, levels, copper, item, guild: !!q.guild};
}
