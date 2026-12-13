import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceBeast, advanceBoss, pickDenSpot, spawnBeast} from '../../src/game/beasts.js';
import {createPlayer} from '../../src/game/player.js';

test('boss abilities', () => {
  const boss = {hit: [83, 127]};
  const attacks = [];
  const events = {
    howl: (m, seconds) => attacks.push(['howl', seconds]),
    spellHit: (m, damage, spell) => attacks.push([spell, damage]),
  };
  assert.equal(advanceBoss(boss, 4, 8, events), false);
  assert.equal(advanceBoss(boss, 2, 20, events), true);
  assert.equal(advanceBoss(boss, 2.5, 12, events), true);
  assert.deepEqual(attacks, [
    ['frost', 127],
    ['howl', 2.5],
    ['heulen', 229],
  ]);
  assert.deepEqual([boss.howl, boss.frost], [12, 6], 'cooldowns pause during a howl');
  assert.equal(advanceBoss(boss, 6, 35, events), false);
  assert.deepEqual(attacks.pop(), ['frost', 127]);
  attacks.length = 0;
  advanceBoss(boss, 6, 2, events);
  advanceBoss(boss, 2.5, 12.01, events);
  advanceBoss(boss, 2, 35.01, events);
  advanceBoss(boss, 8, 7.99, events);
  assert.deepEqual(attacks, [['howl', 2.5]], 'escaping the howl and both edges of frost range');
});

test('den placement, respawning and offline behaviour', () => {
  const den = {kind: 'boar', x: 100, y: 120, r: 10, levels: [4, 5]};
  const open = {blocked: () => false};
  const draws = [0, 0.25, 0.99, 0.5];
  const beast = {kind: den.kind, den, dead: true, hp: 0, loot: {}, casting: 2};
  spawnBeast(beast, open, () => draws.shift());
  assert.deepEqual([beast.x, beast.y, beast.hx, beast.hy, beast.tx, beast.ty], [105, 120, 105, 120, 105, 120]);
  assert.deepEqual([beast.level, beast.hp, beast.maxHp, beast.wait], [5, 150, 150, 2]);
  assert.deepEqual([beast.state, beast.dead, beast.loot, beast.casting], ['idle', false, null, 0]);
  let attempts = 0;
  const crowded = {blocked: () => ++attempts > 0, freeSpot: (x, y) => [x - 12, y]};
  assert.deepEqual(pickDenSpot(den, crowded), [88, 120]);
  assert.equal(attempts, 50);
  const player = {...createPlayer(), x: 108, y: 120, level: 20};
  const actions = [];
  const reactions = {
    spawn(m) {
      actions.push('spawn');
      spawnBeast(m, open, () => 0);
    },
    aggro: () => actions.push('aggro'),
    bite: () => actions.push('bite'),
    deselect: () => actions.push('deselect'),
  };
  const tick = dt => advanceBeast(beast, player, dt, reactions, () => 0.5);
  tick(2);
  assert.equal(beast.state, 'idle', 'lower level beasts ignore the hero');
  assert.equal(beast.tx, 98);
  assert.equal(beast.wait, 4.5);
  tick(4);
  assert.equal(beast.x, 105);
  tick(0.5);
  assert.equal(beast.x, 104.2);
  beast.den.quest = 'boars';
  assert.equal(tick(0.1), null);
  tick(0.1);
  assert.deepEqual(actions, ['deselect'], 'hide once while the quest is inactive');
  player.log.active.boars = 0;
  tick(0.1);
  assert.deepEqual(actions, ['deselect', 'spawn', 'aggro']);
  beast.swing = 0;
  tick(0.5);
  assert.equal(beast.x, 103.2);
  assert.equal(beast.swing, 0.6);
  player.x = beast.x + 1;
  tick(0.6);
  assert.equal(actions.at(-1), 'bite');
  assert.equal(beast.swing, 2);
  assert.equal(player.calm, 0);
  beast.x = beast.hx + 56;
  beast.hp = 1;
  tick(0.1);
  assert.equal(beast.state, 'home');
  tick(6);
  assert.deepEqual([beast.state, beast.x, beast.hp], ['idle', beast.hx, beast.maxHp]);
  Object.assign(beast, {dead: true, deadFor: 0, loot: {}});
  tick(beast.respawn);
  assert.ok(beast.dead);
  tick(0.01);
  assert.deepEqual(actions.slice(-2), ['deselect', 'spawn']);
  assert.equal(beast.loot, null);
});
