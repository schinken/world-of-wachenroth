// Hero state and saves, without a renderer or a server.
import assert from 'node:assert/strict';
import {heroSave} from '../src/game/persistence.js';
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

// Runtime objects can contain cycles. Only the persistent fields belong in a save.
first.model = {owner: first};
first.target = first;
const saved = heroSave(first);
assert.deepEqual(Object.keys(saved).sort(), 'bag bar copper gear level log name spells tips x xp y'.split(' '));
assert.deepEqual(JSON.parse(JSON.stringify(saved)), saved);
console.log('player state and saves ok');
