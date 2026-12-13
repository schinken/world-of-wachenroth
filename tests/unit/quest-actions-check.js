import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlayer} from '../../src/game/player.js';
import {acceptQuest, completeQuest, deliverTo} from '../../src/game/quest-actions.js';
import {heroSave, playerFromSave} from '../../src/game/persistence.js';
import {count, STACK} from '../../src/loot.js';
import {done, quest} from '../../src/quests.js';

test('quest acceptance and deliveries', () => {
  const courier = createPlayer();
  const bags = quest('gelbesaecke');
  assert.equal(acceptQuest(courier, bags).error, 'unavailable');
  courier.log.done.push('welcome', 'tannenbaum');
  courier.bag = [['gelbesack', STACK - 4]];
  const before = structuredClone(courier);
  assert.equal(acceptQuest(courier, bags).error, 'full');
  assert.deepEqual(courier, before, 'a delivery must fit in full before acceptance');
  courier.bag = [null, null];
  assert.equal(acceptQuest(courier, bags).quantity, 5);
  assert.equal(acceptQuest(courier, bags).error, 'unavailable');
  assert.equal(count(courier.bag, 'gelbesack'), 5);
  assert.equal(acceptQuest(courier, quest('spenden')).quantity, 1);
  assert.deepEqual(
    deliverTo(courier, 'kunni').map(q => q.id),
    ['gelbesaecke', 'spenden'],
  );
  assert.deepEqual(deliverTo(courier, 'kunni'), []);
  assert.equal(done(courier.log, bags), 1);
  assert.equal(count(courier.bag, 'gelbesack'), 4);
  assert.equal(count(courier.bag, 'spenden'), 0);
});

test('quest rewards', () => {
  const customer = createPlayer();
  customer.log.active.nos = 0;
  const nos = quest('nos');
  assert.equal(completeQuest(customer, nos).error, 'unavailable');
  customer.bag[0] = ['nos', 1];
  customer.log.active.nos = 1;
  const payment = completeQuest(customer, nos);
  assert.deepEqual(payment.levels, [2]);
  assert.deepEqual([customer.xp, customer.copper, customer.bag[0]], [200, 500, null]);
  assert.equal(completeQuest(customer, nos).error, 'unavailable');
  assert.deepEqual([customer.xp, customer.copper], [200, 500], 'only reward a quest once');

  const hero = createPlayer();
  hero.log.active.schwert = 1;
  hero.bag = [['zahn', 1]];
  assert.equal(completeQuest(hero, quest('schwert')).error, 'full');
  assert.equal(hero.log.active.schwert, 1, 'keep the completed objective until the reward fits');
  assert.equal(hero.xp, 0);
  hero.bag[0] = null;
  const reward = completeQuest(hero, quest('schwert'));
  assert.deepEqual(reward.levels, [2, 3]);
  assert.equal(reward.item, 'schwert');
  const restored = playerFromSave(heroSave(hero), 'Arni');
  assert.equal(count(restored.bag, 'schwert'), 1);
  assert.equal(restored.gear.weapon, 'axt', 'the saved sword stays in the bag');
  hero.log.active.schwallclub = 6;
  assert.ok(completeQuest(hero, quest('schwallclub')).guild);
  assert.ok(hero.log.done.includes('schwallclub'));
});
