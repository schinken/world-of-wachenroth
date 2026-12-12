import assert from 'node:assert/strict';
import {movementInput} from '../src/game/movement.js';

// Use action names as keys so these checks do not depend on saved bindings.
const input = (keys, buttons = 0) => movementInput(new Set(keys), buttons, action => action);
assert.equal(input(['turnLeft']).turn, 1);
assert.equal(input(['turnLeft'], 2).turn, 0);
assert.equal(input(['turnLeft'], 2).side, -1);
assert.equal(input(['turnRight', 'right'], 2).side, 1);
assert.equal(input(['turnRight', 'ArrowLeft'], 2).turn, 1);
assert.equal(input([], 3).forward, true);
assert.equal(input(['ArrowDown']).back, true);
assert.equal(input(['ArrowUp']).forward, true);
assert.equal(movementInput(new Set(['KeyI']), 0, action => action === 'forward' ? 'KeyI' : action).forward, true);
console.log('movement controls ok');
