import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlayer} from '../../src/game/player.js';
import {brewPotion, buyItem, recipesFor, sellJunk, sellStack, stockFor} from '../../src/game/trade.js';
import {BAG_MAX, RECIPES} from '../../src/loot.js';

test('sales', () => {
  const seller = createPlayer();
  seller.bag[0] = ['nos', 1];
  seller.bag[1] = ['zahn', 3];
  seller.bag[2] = ['kraut', 2];
  seller.bag[3] = ['hauer', 2];
  assert.equal(sellStack(seller, 0), null, 'quest items stay in the bag');
  assert.equal(sellStack(seller, 4), null);
  assert.deepEqual(sellJunk(seller), [
    {id: 'zahn', quantity: 3, copper: 48},
    {id: 'hauer', quantity: 2, copper: 18},
  ]);
  assert.deepEqual(seller.bag.slice(0, 4), [['nos', 1], null, ['kraut', 2], null]);
  assert.deepEqual(sellJunk(seller), []);
  assert.equal(seller.copper, 66);
  assert.deepEqual(sellStack(seller, 2), {id: 'kraut', quantity: 2, copper: 6});
  assert.equal(seller.copper, 72);
});

test('purchases', () => {
  const buyer = createPlayer();
  assert.ok(!stockFor(buyer, 'groenert').includes('nos'));
  buyer.log.active.nos = 0;
  assert.ok(stockFor(buyer, 'groenert').includes('nos'));
  buyer.bag = Array.from({length: BAG_MAX}, () => ['zahn', 1]);
  assert.equal(buyItem(buyer, 'nos').error, 'funds');
  buyer.copper = 500;
  const before = structuredClone(buyer);
  assert.equal(buyItem(buyer, 'nos').error, 'full');
  assert.equal(buyItem(buyer, 'beutel').error, 'bagLimit');
  assert.deepEqual(buyer, before, 'failed purchases keep money, inventory and quest progress');
  buyer.bag[0] = null;
  const purchase = buyItem(buyer, 'nos');
  assert.deepEqual(
    purchase.quests.map(q => q.id),
    ['nos'],
  );
  assert.equal(buyer.log.active.nos, 1);
  assert.ok(!stockFor(buyer, 'groenert').includes('nos'));
  assert.equal(buyer.copper, 340);
  assert.deepEqual(buyer.bag[0], ['nos', 1]);
});

test('brewing', () => {
  const guest = createPlayer();
  const healing = RECIPES.find(r => r.make === 'heiltrank');
  assert.equal(brewPotion(guest, healing).error, 'funds');
  guest.copper = 5;
  assert.equal(brewPotion(guest, healing).error, 'herbs');
  guest.bag = [
    ['kraut', 3],
    ['hauer', 2],
  ];
  const bag = guest.bag;
  const original = structuredClone(guest);
  assert.equal(brewPotion(guest, healing).error, 'full');
  assert.deepEqual(guest, original, 'return the herbs and keep the fee when the potion does not fit');
  assert.equal(guest.bag, bag);
  bag[0][1] = 2;
  const herbs = () => recipesFor(guest).find(r => r.make === 'heiltrank').have;
  assert.deepEqual(herbs(), [['kraut', 2, 2]]);
  assert.deepEqual(brewPotion(guest, healing), {price: 5, id: 'heiltrank'});
  assert.deepEqual(bag[0], ['heiltrank', 1], 'using the last herbs frees a slot');
  assert.equal(guest.copper, 0);
  assert.deepEqual(herbs(), [['kraut', 2, 0]]);
});
