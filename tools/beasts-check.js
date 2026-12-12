import assert from 'node:assert/strict';
import {pickDenSpot, spawnBeast} from '../src/game/beasts.js';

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
