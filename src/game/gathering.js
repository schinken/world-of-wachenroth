// Gathering rules shared by solo play and server-confirmed pickups.
import {gatherable} from '../data/gatherables.js';
import {ITEMS} from '../data/items.js';
import {canStow, count, stow, take} from './bag.js';
import {distance} from './combat.js';
import {credit, isReady, quest} from './quest-log.js';

function wantedGoal(log, what) {
  for (const id of Object.keys(log.active)) {
    const q = quest(id);
    if ((q.goal.what === what || q.goal.with === what) && !isReady(log, q)) {
      return q.goal;
    }
  }
}

// Also used for quest drops, vendor stock and visibility on the map.
export function wantsItem(log, what) {
  return ITEMS[what]?.kind === 'herb' || !!wantedGoal(log, what);
}

// The stolen maypole can be seen before its quest, but only collected during it.
export function isGatherableVisible(log, {what, away}) {
  return !away && (wantsItem(log, what) || (what === 'maibaum' && !log.done.includes('maibaum')));
}

// Server-owned spots stay away indefinitely until a server message restores them.
export function advanceGatherable(item, log, dt) {
  item.away = Math.max(0, item.away - dt);
  return isGatherableVisible(log, item);
}

function gatheringRequirements({log, bag}, what) {
  const thing = ITEMS[what];
  const herb = thing?.kind === 'herb';
  const goal = wantedGoal(log, what);
  if (!herb && !goal) {
    return {error: 'inactive'};
  }
  // Herbs go in the bag one at a time, water fills both buckets. Other
  // finds count towards their objective without adding a physical item.
  const quantity = thing?.max ? thing.max - count(bag, what) : herb ? 1 : 0;
  if (thing?.max && quantity <= 0) {
    return {error: 'limit'};
  }
  if (thing && !canStow(bag, what, quantity || 1)) {
    return {error: 'full'};
  }
  const tool = goal?.what === what ? goal.with : undefined;
  if (tool && !count(bag, tool)) {
    return {error: 'tool', tool};
  }
  return {quantity, herb, tool};
}

export function beginGathering(player, item) {
  if (item.away) {
    return {error: 'inactive'};
  }
  const result = gatheringRequirements(player, item.what);
  if (result.error) {
    return result;
  }
  const {range, duration, action} = gatherable(item.what);
  if (distance(player, item) > range) {
    return {error: 'range'};
  }
  player.cast = {item, t: 0, total: duration, label: action};
  return result;
}

// Inventory and objectives can change during the cast or server round trip.
// A confirmed spot may already be marked away by the server.
export function collectGathered(player, what) {
  const result = gatheringRequirements(player, what);
  if (result.error) {
    return result;
  }
  for (let i = 0; i < result.quantity; i++) {
    stow(player.bag, what);
  }
  if (result.tool) {
    take(player.bag, result.tool);
  }
  return {...result, quests: credit(player.log, what)};
}
