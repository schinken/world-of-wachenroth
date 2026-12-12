import assert from 'node:assert/strict';
import {createPlayer} from '../src/game/player.js';
import {sellJunk, sellStack} from '../src/game/trade.js';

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
