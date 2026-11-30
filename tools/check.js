// Plays the whole quest chain without graphics. Run: node tools/check.js
import assert from 'node:assert/strict';
import {NPCS, QUESTS, accept, credit, finish, mark, newLog, offers} from '../src/quests.js';

const log = newLog();
assert.equal(mark(log, 'flo'), 'take');
assert.equal(mark(log, 'metzger'), '', 'the butcher waits until Flo sends you');
accept(log, 'welcome');
assert.equal(mark(log, 'metzger'), 'ready', 'a talk quest is ready at once');
assert.ok(finish(log, 'welcome'));
assert.deepEqual(offers(log, 'metzger').take.map(q => q.id), ['boars']);

accept(log, 'boars');
for (let i = 0; i < 9; i++) {
  credit(log, 'boar');
}
assert.equal(finish(log, 'boars'), false, 'nine boars are not ten');
assert.equal(mark(log, 'metzger'), 'busy');
credit(log, 'boar');
credit(log, 'boar');
assert.equal(log.active.boars, 10, 'kills past the goal do not count');
assert.ok(finish(log, 'boars'));

accept(log, 'keiler');
assert.equal(log.active.keiler, undefined, 'the boss needs the wolves first');
for (const [id, what, n] of [
  ['sheaves', 'sheaf', 8],
  ['carp', 'carp', 5],
  ['wolves', 'wolf', 6],
  ['keiler', 'keiler', 1],
  ['schwallclub', 'keg', 6],
  ['grinden', 'boar', 20],
  ['schwert', 'sword', 1],
]) {
  accept(log, id);
  for (let i = 0; i < n; i++) {
    credit(log, what);
  }
  assert.ok(finish(log, id), id);
}
assert.equal(log.done.length, QUESTS.length);
for (const n of NPCS) {
  assert.equal(mark(log, n.id), '', `${n.id} has nothing left`);
}
for (const q of QUESTS) {
  assert.ok(NPCS.some(n => n.id === q.giver) && NPCS.some(n => n.id === q.ender), q.id);
}
console.log('quest chain ok');
