// Hero state and saves, without a renderer or a server.
import assert from 'node:assert/strict';
import {createPlayer} from '../src/game/player.js';

const first = createPlayer();
const next = createPlayer();
const initial = structuredClone(next);
first.bag[0] = ['zahn', 2];
first.gear.weapon = 'schwert';
first.spells.push('heal');
first.bar[0][1] = 'heim';
first.tips.seen.push('start');
first.log.active.boars = 2;
first.buffs.might = 30;
first.cds.bolt = 4;
assert.deepEqual(next, initial, 'heroes do not share mutable state');
assert.equal(next.gear.weapon, 'axt');
assert.deepEqual(next.spells, ['bolt']);
assert.deepEqual(next.bar[0], ['skill', 'attack']);
assert.equal(next.bag[0], null);
console.log('player state ok');
