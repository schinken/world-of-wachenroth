import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import * as L from '../../src/loot.js';
import {NPCS, QUESTS, accept, cleanLog, credit, deliver, done, finish, mark, newLog, offers} from '../../src/quests.js';

test('quest chain', () => {
  const log = newLog();
  assert.equal(mark(log, 'flo'), 'take');
  assert.equal(mark(log, 'metzger'), '', 'the butcher waits until Rainer sends you');
  accept(log, 'maggots');
  assert.equal(log.active.maggots, undefined, 'the maggots wait until you are welcome');
  assert.equal(mark(log, 'kunni'), '');
  accept(log, 'welcome');
  assert.equal(mark(log, 'metzger'), 'ready', 'a talk quest is ready at once');
  assert.ok(finish(log, 'welcome'));
  assert.deepEqual(
    offers(log, 'metzger').take.map(q => q.id),
    ['boars'],
  );

  // one quest at a time from each giver: Pasi has several open, gives only one
  const club = {active: {}, done: ['welcome', 'schwallclub']};
  assert.deepEqual(
    offers(club, 'pasi').take.map(q => q.id),
    ['k1', 'kellerfest', 'fasching', 'tannenbaum'],
  );
  accept(club, offers(club, 'pasi').take[0].id);
  assert.deepEqual(offers(club, 'pasi').take, [], 'Pasi waits until his quest is done');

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

  // the side quest at the kindergarten
  assert.equal(mark(log, 'kunni'), 'take');
  accept(log, 'maggots');
  for (let i = 0; i < 7; i++) {
    credit(log, 'maggot');
  }
  assert.equal(finish(log, 'maggots'), false, 'seven maggots are not eight');
  credit(log, 'maggot');
  assert.equal(mark(log, 'kunni'), 'ready');
  assert.ok(finish(log, 'maggots'));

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
    ['huehner', 'henne', 6],
    ['ofen', 'scheit', 6],
    ['salami', 'boar', 8],
    ['kerwa', 'fass', 3],
    ['unkraut', 'unkraut', 8],
    ['gartenzwerge', 'zwerg', 6],
    ['laub', 'laub', 10],
    ['diebe', 'diebesgut', 2],
    ['leinen', 'leinen', 6],
    ['waid', 'waid', 8],
    // the maypole: asking the innkeeper counts nothing
    ['baam', '', 0],
    ['burschen', 'bursche', 6],
    ['maibaum', 'maibaum', 1],
    ['sau', 'sau', 1],
    ['johannifeuer', 'brand', 8],
    ['wolpertinger', 'wolpertinger', 1],
    ['gebraeu', 'geist', 5],
  ]) {
    accept(log, id);
    for (let i = 0; i < n; i++) {
      credit(log, what);
    }
    assert.ok(finish(log, id), id);
  }
  // the pizza run: each box is handed in where it goes, not at La Vite
  for (const [id, to] of [
    ['diavolo', 'kommandant'],
    ['klaeranlage', 'klaerwaerter'],
    ['extrakaese', 'flo'],
  ]) {
    accept(log, id);
    assert.equal(mark(log, 'pizzaiolo'), '', `${id}: nothing at La Vite`);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
    );
    assert.ok(finish(log, id), id);
  }
  // the yellow bags: one to each who waits, each only once
  accept(log, 'gelbesaecke');
  const bags = QUESTS.find(q => q.id === 'gelbesaecke');
  assert.equal(deliver(log, 'pasi').length, 0, 'Pasi waits for none');
  for (const who of bags.goal.to) {
    assert.equal(deliver(log, who).length, 1, who);
    assert.equal(deliver(log, who).length, 0, `${who} only once`);
  }
  assert.equal(done(log, bags), bags.goal.to.length);
  assert.deepEqual(
    offers(log, 'brigitte').ready.map(q => q.id),
    ['gelbesaecke'],
  );
  assert.ok(finish(log, 'gelbesaecke'));
  // Bernhard: the fire brigade's motor there and back, parts and N.O.S. between;
  // and the Kellerfest's things, handed in to Josef
  for (const [id, what, n, to] of [
    ['spritze', '', 0, 'bernhard'],
    ['buggyteile', 'buggyteil', 8, 'bernhard'],
    ['nos', 'nos', 1, 'bernhard'],
    ['laeuft', '', 0, 'kommandant'],
    ['kellerfest', 'festzeug', 6, 'josef'],
    ['fasching', 'lichterkette', 4, 'elferrat'],
    ['boxen', 'lautsprecher', 2, 'elferrat'],
    ['clown', '', 0, 'clown'],
    ['tannenbaum', 'christbaum', 8, 'pasi'],
    ['spenden', '', 0, 'kunni'],
  ]) {
    accept(log, id);
    for (let i = 0; i < n; i++) {
      credit(log, what);
    }
    deliver(log, to);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
      id,
    );
    assert.ok(finish(log, id), id);
  }
  assert.equal(QUESTS.find(q => q.id === 'nos').copper, 500, 'Bernhard pays for the N.O.S.');
  // the Graue Fürst always leaves one piece of his epic armour
  for (let i = 0; i < 50; i++) {
    const epics = L.roll('fuerst', 15).items.filter(id => L.ITEMS[id].quality === 'epic');
    assert.equal(epics.length, 1, 'one epic piece from the Fürst');
  }
  // QUESTS.md lists every quest
  const listed = fs.readFileSync(new URL('../../QUESTS.md', import.meta.url), 'utf8');
  for (const q of QUESTS) {
    assert.ok(listed.includes(`| ${q.title} |`), `QUESTS.md lacks ${q.title}`);
  }
  assert.deepEqual(
    cleanLog({active: {gone: 1, unkraut: 2}, done: ['welcome', 'gone']}),
    {active: {unkraut: 2}, done: ['welcome']},
    'quests no more drop out of a save',
  );
  // Pasi's K1: three shops, then back to him
  for (const [id, to] of [
    ['k1', 'claudia'],
    ['lakupiippu', 'groenert'],
    ['k1metzger', 'metzger'],
    ['k1fertig', 'pasi'],
    ['heckenschere', 'herbert'],
    ['grillfest', 'metzger'],
    ['grillfest2', 'herbert'],
  ]) {
    accept(log, id);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
    );
    assert.ok(finish(log, id), id);
  }
  assert.equal(log.done.length, QUESTS.length);
  for (const n of NPCS) {
    assert.equal(mark(log, n.id), '', `${n.id} has nothing left`);
  }
  for (const q of QUESTS) {
    assert.ok(NPCS.some(n => n.id === q.giver) && NPCS.some(n => n.id === q.ender), q.id);
  }
});
