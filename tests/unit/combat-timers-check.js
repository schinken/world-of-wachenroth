import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCombatTimers} from '../../src/interactions/combat-timers.js';

test('chain jumps and rate-limited hits cannot follow the player into another world', t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1000});
  const timers = createCombatTimers(Date.now);
  const hits = [];
  timers.serverHit(() => hits.push('swing'));
  timers.serverHit(() => hits.push('blow'));
  timers.after(200, () => hits.push('jump'));
  t.mock.timers.tick(100);
  assert.deepEqual(hits, ['swing']);
  timers.cancel();
  timers.serverHit(() => hits.push('new world'));
  t.mock.timers.tick(0);
  assert.deepEqual(hits, ['swing', 'new world']);
  t.mock.timers.tick(1000);
  assert.deepEqual(hits, ['swing', 'new world']);
});

test('server hits stay spaced out when several swings arrive in a burst', t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1000});
  const timers = createCombatTimers(Date.now);
  const hits = [];
  const hit = () => hits.push(Date.now());
  timers.serverHit(hit);
  t.mock.timers.tick(0);
  t.mock.timers.tick(100);
  timers.serverHit(hit);
  timers.serverHit(hit);
  t.mock.timers.tick(649);
  assert.equal(hits.length, 1);
  t.mock.timers.tick(1);
  t.mock.timers.tick(750);
  assert.deepEqual(hits, [1000, 1750, 2500]);
});
