import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceCast, beginHome, finishHome} from '../../src/game/casting.js';
import {createPlayer} from '../../src/game/player.js';

test('the home stone spends its cooldown only on arrival', () => {
  const player = createPlayer();
  player.auto = true;
  beginHome(player);
  assert.equal(player.auto, false);
  assert.equal(advanceCast(player, 9), null);
  assert.equal(beginHome(player).error, 'unavailable');
  const cast = advanceCast(player, 1);
  assert.equal(player.cds.heim, undefined);
  finishHome(player, cast.home, {x: 10, y: 20}, (x, y, radius) => {
    assert.deepEqual([x, y, radius], [13, 23, 0.7]);
    return [12, 24];
  });
  assert.deepEqual([player.x, player.y], [12, 24]);
  assert.deepEqual(beginHome(player), {error: 'cooldown', remaining: 180});
  assert.equal(player.cast, null);
  player.cds.heim = 0;
  player.dead = true;
  assert.equal(beginHome(player).error, 'unavailable');
  assert.equal(player.cast, null);
});
