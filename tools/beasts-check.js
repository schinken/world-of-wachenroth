import assert from 'node:assert/strict';
import {advanceBoss, pickDenSpot, spawnBeast} from '../src/game/beasts.js';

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
console.log('den placement and respawning ok');

const boss = {hit: [83, 127]};
const attacks = [];
const events = {
  howl: (m, seconds) => attacks.push(['howl', seconds]),
  spellHit: (m, damage, spell) => attacks.push([spell, damage]),
};
assert.equal(advanceBoss(boss, 4, 8, events), false);
assert.equal(advanceBoss(boss, 2, 20, events), true);
assert.equal(advanceBoss(boss, 2.5, 12, events), true);
assert.deepEqual(attacks, [['frost', 127], ['howl', 2.5], ['heulen', 229]]);
assert.deepEqual([boss.howl, boss.frost], [12, 6], 'cooldowns pause during a howl');
assert.equal(advanceBoss(boss, 6, 35, events), false);
assert.deepEqual(attacks.pop(), ['frost', 127]);
attacks.length = 0;
advanceBoss(boss, 6, 2, events);
advanceBoss(boss, 2.5, 12.01, events);
advanceBoss(boss, 2, 35.01, events);
advanceBoss(boss, 8, 7.99, events);
assert.deepEqual(attacks, [['howl', 2.5]], 'escaping the howl and both edges of frost range');
console.log('boss abilities ok');
