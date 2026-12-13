import {distance} from './combat.js';
import {wantsItem} from './gathering.js';

// Keep the first candidate on ties. The loot window checks its own shorter
// opening range so players still get the "too far away" message.
export function nearestInteraction(player, {npcs, items, mobs, rides}) {
  let nearest = null;
  let best = Infinity;
  function consider(action, target) {
    const d = distance(player, target);
    if (d > 7 || (action === 'mount' && d >= 5)) {
      return;
    }
    if (d < best) {
      nearest = {action, target};
      best = d;
    }
  }

  for (const npc of npcs) {
    consider('talk', npc);
  }
  for (const item of items) {
    if (!item.away && wantsItem(player.log, item.what)) {
      consider('gather', item);
    }
  }
  for (const mob of mobs) {
    if (mob.dead && mob.loot && !mob.out) {
      consider('loot', mob);
    }
  }
  for (const ride of rides) {
    consider('mount', ride);
  }
  return nearest;
}
