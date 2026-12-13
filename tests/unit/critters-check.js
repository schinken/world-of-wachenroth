import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceCritter} from '../../src/game/critters.js';

test('critter movement', () => {
  function critter(kind) {
    const den = {kind, x: 10, y: 20, r: 8, shy: 5};
    return {den, x: 10, y: 20, tx: 10, ty: 20, flee: 0, wait: 0, speed: 0};
  }

  const nearby = {x: 10, y: 19};
  const far = {x: 10, y: 0};
  const straight = () => 0.5;
  for (const [kind, speed] of [
    ['frog', 2.5],
    ['crow', 7],
    ['rabbit', 6],
  ]) {
    const animal = critter(kind);
    advanceCritter(animal, nearby, 0.25, 1, straight);
    assert.equal(animal.y, 20 + speed * 0.25, kind);
    assert.equal(animal.flee, 1.25);
    advanceCritter(animal, far, 0.25, animal.y, straight);
    assert.equal(animal.y, 20 + speed * 0.5, 'keep fleeing after the hero leaves');
    assert.equal(animal.flee, 1);
  }

  // A fallen hero does not frighten a frog. It chooses a spot, waits, then walks.
  const frog = critter('frog');
  advanceCritter(frog, {...nearby, dead: true}, 0.1, 1, () => 0.25);
  assert.deepEqual([frog.tx, frog.ty, frog.wait, frog.flee], [12, 20, 3.5, 0]);
  advanceCritter(frog, far, 3, 20);
  assert.equal(frog.speed, 0);
  advanceCritter(frog, far, 0.5, 20);
  assert.equal(frog.x, 10.4);
});
