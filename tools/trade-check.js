import assert from 'node:assert/strict';
import {createPlayer} from '../src/game/player.js';
import {buyItem, sellJunk, sellStack} from '../src/game/trade.js';
import {BAG_MAX} from '../src/loot.js';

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
console.log('sales ok');

const buyer = createPlayer();
buyer.log.active.nos = 0;
buyer.bag = Array.from({length: BAG_MAX}, () => ['zahn', 1]);
assert.equal(buyItem(buyer, 'nos').error, 'funds');
buyer.copper = 500;
const before = structuredClone(buyer);
assert.equal(buyItem(buyer, 'nos').error, 'full');
assert.equal(buyItem(buyer, 'beutel').error, 'bagLimit');
assert.deepEqual(buyer, before, 'failed purchases keep money, inventory and quest progress');
buyer.bag[0] = null;
const purchase = buyItem(buyer, 'nos');
assert.deepEqual(purchase.quests.map(q => q.id), ['nos']);
assert.equal(buyer.log.active.nos, 1);
assert.equal(buyer.copper, 340);
assert.deepEqual(buyer.bag[0], ['nos', 1]);
console.log('purchases ok');
