import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGameHandler} from '../../src/multiplayer/messages.js';

test('server combat and gathering messages', () => {
  const beast = {model: {fallen: 0}, hp: 100, blow: true};
  const item = {what: 'sheaf', away: Infinity};
  const world = {mob: id => id === 4 && beast, item: id => id === 8 && item};
  const hero = {target: beast, auto: true};
  const calls = [];
  const record =
    name =>
    (...args) =>
      calls.push([name, ...args]);
  const receive = createGameHandler(world, hero, {
    takeSpell: record('buff'),
    collect: record('collect'),
    howl: record('howl'),
    showDamage: record('damage'),
    playHit: record('sound'),
    showBite: record('animation'),
    hitMe: record('bite'),
    spellHit: record('spell'),
    die: record('credit'),
    playDeath: record('death'),
  });
  const send = msg => receive(msg, 10);

  send({t: 'unknown'});
  send({t: 'kill', mob: 99, by: 10});
  send({t: 'gathered', item: 99});
  assert.equal(calls.length, 0);
  send({t: 'gathered', item: 8});
  send({t: 'buff', spell: 'might', name: 'Berta'});
  send({t: 'mobcast', mob: 4, time: 3});
  assert.deepEqual(calls.splice(0), [
    ['collect', item],
    ['buff', 'might', 'Berta'],
    ['howl', beast, 3],
  ]);

  send({t: 'mobhit', mob: 4, hp: 80, by: 10, dmg: 20, crit: false});
  assert.equal(beast.hp, 80);
  send({t: 'mobhit', mob: 4, hp: 50, by: 11, dmg: 30, crit: true});
  assert.equal(beast.hp, 50);
  assert.deepEqual(calls.splice(0), [
    ['damage', beast, 20, false, true],
    ['sound', beast, true],
  ]);

  send({t: 'bite', mob: 4, target: 10, dmg: 7});
  send({t: 'bite', mob: 4, target: 10, dmg: 8, spell: 'frost'});
  send({t: 'bite', mob: 4, target: 11, dmg: 9});
  hero.dead = true;
  send({t: 'bite', mob: 4, target: 10, dmg: 10});
  assert.deepEqual(calls.splice(0), [
    ['bite', beast, 7],
    ['spell', beast, 8, 'frost'],
    ['animation', beast],
    ['animation', beast],
  ]);

  send({t: 'kill', mob: 4, by: 11});
  assert.deepEqual(calls.splice(0), [['death', beast]]);
  assert.equal(hero.auto, false);
  assert.deepEqual([beast.hp, beast.dead, beast.state], [0, true, 'dead']);
  for (const credit of [{by: 10}, {by: 11, with: [10]}]) {
    // A tick can already show a corpse when the reward arrives.
    beast.model.fallen = 0.5;
    send({t: 'kill', mob: 4, ...credit});
    assert.deepEqual(calls.splice(0), [['credit', beast]]);
    assert.equal(beast.model.fallen, 0.5);
  }
});
