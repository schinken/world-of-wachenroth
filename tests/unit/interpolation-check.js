import assert from 'node:assert/strict';
import {test} from 'node:test';
import {follow, track} from '../../src/multiplayer/interpolation.js';

test('movement lags by one tick and turns the short way across the angle boundary', t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const player = {};
  track(player, 1, 2, Math.PI - 0.1, 0);
  now = 100;
  track(player, 5, 8, -Math.PI + 0.1, 8, 2);
  now = 150;
  follow(player);
  assert.deepEqual([player.x, player.y, player.z, player.speed], [3, 5, 1, 8]);
  assert.ok(Math.abs(player.face - Math.PI) < 1e-10);
});

test('movement stays within the last 30 snapshots even when updates stop', t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const beast = {x: 4};
  follow(beast);
  assert.equal(beast.x, 4);
  for (; now < 35; now++) track(beast, now, 0, 0, 1);
  assert.equal(beast.snaps.length, 30);
  follow(beast);
  assert.equal(beast.x, 5);
  now = 500;
  follow(beast);
  assert.equal(beast.x, 34);
  assert.equal(beast.z, 0);
});
