// Quest log rules and the public quest API used by the game and console.
import {QUESTS} from './data/quests.js';

export {GUILD, NPCS} from './data/npcs.js';
export {QUESTS};

export const quest = id => QUESTS.find(q => q.id === id);

/**
 * An empty quest log: what is under way (with progress) and what is done.
 * @return {!Object}
 */
export const newLog = () => ({active: {}, done: []});

/**
 * Whether a quest can be taken now.
 * @param {!Object} log
 * @param {!Object} q
 * @return {boolean}
 */
export function canTake(log, q) {
  // one at a time from each giver: finish theirs before they give the next
  const busy = Object.keys(log.active).some(id => quest(id)?.giver === q.giver);
  return !busy && !log.done.includes(q.id) && q.needs.every(id => log.done.includes(id));
}

/**
 * Whether a quest under way can be handed in.
 * @param {!Object} log
 * @param {!Object} q
 * @return {boolean}
 */
export function isReady(log, q) {
  return q.id in log.active && (q.goal.kind === 'talk' || done(log, q) >= q.goal.n);
}

/**
 * How far a quest under way has come: kills, finds, or people reached.
 * @param {!Object} log
 * @param {!Object} q
 * @return {number}
 */
export function done(log, q) {
  const n = log.active[q.id] || 0;
  if (q.goal.kind !== 'deliver') {
    return n;
  }
  return q.goal.to.filter((_, i) => n & (1 << i)).length;
}

/**
 * Hands one of the things of a `deliver` quest to somebody waiting for it.
 * @param {!Object} log
 * @param {string} npc
 * @return {!Array<!Object>} The quests that moved on.
 */
export function deliver(log, npc) {
  const moved = [];
  for (const id of Object.keys(log.active)) {
    const q = quest(id);
    const i = q.goal.kind === 'deliver' ? q.goal.to.indexOf(npc) : -1;
    if (i >= 0 && !(log.active[id] & (1 << i))) {
      log.active[id] |= 1 << i;
      moved.push(q);
    }
  }
  return moved;
}

/**
 * A log from a save with the quests that are no more taken out.
 * @param {!Object} log
 * @return {!Object}
 */
export function cleanLog(log) {
  const known = id => QUESTS.some(q => q.id === id);
  const active = {};
  for (const [id, n] of Object.entries(log?.active || {})) {
    if (known(id)) {
      active[id] = n;
    }
  }
  return {active, done: (log?.done || []).filter(known)};
}

/**
 * Takes a quest.
 * @param {!Object} log
 * @param {string} id
 * @return {boolean} Whether the quest was added.
 */
export function accept(log, id) {
  if (!canTake(log, quest(id))) {
    return false;
  }
  log.active[id] = 0;
  return true;
}

/**
 * Counts a kill or a find for every quest that wants it.
 * @param {!Object} log
 * @param {string} what
 * @return {!Array<!Object>} The quests that moved on.
 */
export function credit(log, what) {
  const moved = [];
  for (const id of Object.keys(log.active)) {
    const q = quest(id);
    if (q.goal.what === what && (q.goal.kind === 'kill' || q.goal.kind === 'collect') && log.active[id] < q.goal.n) {
      log.active[id]++;
      moved.push(q);
    }
  }
  return moved;
}

/**
 * Hands in a quest.
 * @param {!Object} log
 * @param {string} id
 * @return {boolean} Whether it was ready.
 */
export function finish(log, id) {
  if (!isReady(log, quest(id))) {
    return false;
  }
  delete log.active[id];
  log.done.push(id);
  return true;
}

/**
 * What somebody has for you: quests to hand in, quests to take, and quests
 * still under way that end with them.
 * @param {!Object} log
 * @param {string} npc
 * @return {{ready: !Array, take: !Array, busy: !Array}}
 */
export function offers(log, npc) {
  return {
    ready: QUESTS.filter(q => q.ender === npc && isReady(log, q)),
    take: QUESTS.filter(q => q.giver === npc && canTake(log, q)),
    busy: QUESTS.filter(q => q.ender === npc && q.id in log.active && !isReady(log, q)),
  };
}

/**
 * The sign over somebody's head: a gold ? to hand in, a gold ! for a new
 * quest, a grey ? while one is under way.
 * @param {!Object} log
 * @param {string} npc
 * @return {string} 'ready', 'take', 'busy' or ''.
 */
export function mark(log, npc) {
  const o = offers(log, npc);
  return o.ready.length ? 'ready' : o.take.length ? 'take' : o.busy.length ? 'busy' : '';
}

/**
 * Experience needed to go from one level to the next.
 * @param {number} level
 * @return {number}
 */
export const xpToLevel = level => 150 * level;
