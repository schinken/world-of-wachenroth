import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rollLoot, takeLoot} from '../../src/game/looting.js';
import {createPlayer} from '../../src/game/player.js';

test('quest drops and looting', () => {
  const hero = createPlayer();
  const beast = {kind: 'waschbaer', level: 4, name: 'Waschbär'};
  const drops = chance => rollLoot(hero, beast, () => chance)?.items || [];
  assert.ok(!drops(0).includes('leinen'));
  hero.log.active.leinen = 5;
  assert.ok(drops(0.59).includes('leinen'));
  assert.ok(!drops(0.6).includes('leinen'));

  hero.bag = [['zahn', 1]];
  beast.loot = {copper: 7, items: ['leinen', 'zahn']};
  assert.equal(takeLoot(hero, beast, 0).error, 'full');
  assert.equal(hero.log.active.leinen, 5);
  assert.deepEqual(takeLoot(hero, beast, 1), {item: 'zahn', quests: []});
  assert.deepEqual(beast.loot.items, ['leinen']);
  assert.deepEqual(takeLoot(hero, beast, -1), {copper: 7});
  assert.equal(takeLoot(hero, beast, -1).error, 'empty');
  assert.equal(hero.copper, 7);
  hero.bag.push(null);
  assert.deepEqual(
    takeLoot(hero, beast, 0).quests.map(q => q.id),
    ['leinen'],
  );
  assert.equal(hero.log.active.leinen, 6);
  assert.ok(!drops(0).includes('leinen'), 'a completed objective stops dropping items');
  assert.equal(beast.loot, null);
  assert.equal(takeLoot(hero, beast, 0).error, 'empty');
});
