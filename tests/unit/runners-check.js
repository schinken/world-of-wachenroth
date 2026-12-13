import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gatherable} from '../../src/data/gatherables.js';
import {advanceRunner} from '../../src/game/runners.js';

test('quest animal movement and escapes', () => {
  const player = {x: 0, y: -3, log: {active: {huehner: 0, sau: 0}}};
  const open = () => false;
  const straight = () => 0.5;

  function animal(what) {
    return {what, runner: gatherable(what).runner, x: 0, y: 0, hx: 0, hy: 0, tx: 0, ty: 0, flee: 0, puff: 0, wait: 0};
  }

  // Starting a sprint, crossing the grab range and escaping happen on separate steps.
  const hen = animal('henne');
  player.cast = {item: hen};
  advanceRunner(hen, player, 0.05, open, straight);
  assert.deepEqual([hen.y, hen.ty, hen.flee], [0, 10, 1.2]);
  assert.equal(advanceRunner(hen, player, 0.25, open), 'active');
  assert.equal(hen.y, 2.25);
  assert.equal(player.cast.item, hen);
  assert.equal(advanceRunner(hen, player, 0.25, open), 'escaped');
  assert.equal(player.cast, null);
  advanceRunner(hen, player, 0.7, open);
  assert.equal(hen.puff, 3);
  player.y = hen.y - 1;
  advanceRunner(hen, player, 0.5, open);
  assert.deepEqual([hen.flee, hen.puff, hen.speed], [0, 2.5, 0]);

  // A rested hen near the leash turns back across its patch.
  advanceRunner(hen, player, 2.5, open);
  advanceRunner(hen, player, 0.05, open, straight);
  assert.equal(hen.ty, -hen.runner.leash);
  hen.away = 30;
  assert.equal(advanceRunner(hen, player, 0.05, open), 'inactive');
  assert.deepEqual([hen.x, hen.y, hen.tx, hen.ty, hen.flee, hen.puff], [0, 0, 0, 0, 0, 0]);

  // Rosi can slip around the second side of a wall, but cannot go through a corner.
  const sow = animal('sau');
  player.y = -1;
  advanceRunner(sow, player, 0.05, open, straight);
  const wall = x => x >= 0;
  advanceRunner(sow, player, 0.1, wall, () => 0.25);
  assert.deepEqual([sow.x, sow.y], [0, 0]);
  assert.ok(sow.tx < 0 && sow.ty > 0);
  advanceRunner(sow, player, 0.1, () => true, straight);
  assert.deepEqual([sow.x, sow.y, sow.tx, sow.ty], [0, 0, 0, 0]);
  advanceRunner(sow, player, 1, open);
  assert.equal(sow.puff, 0);
  delete player.log.active.sau;
  assert.equal(advanceRunner(sow, player, 0.05, open), 'inactive');
});
