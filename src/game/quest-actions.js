// Quest actions that update both the quest log and the hero's inventory.
import {canStow, stow, take} from '../loot.js';
import {accept, deliver} from '../quests.js';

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
