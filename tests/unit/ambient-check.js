import assert from 'node:assert/strict';
import {test} from 'node:test';
import {step} from '../../src/ambient/movement.js';
import {findPath} from '../../src/game/pathfinding.js';

test('pedestrians take the shorter connected road, regardless of road width', () => {
  const nodes = [0, 0, 1, 4, 1, 0, 2, 0, 10, 10];
  const links = [[1, 6, 2, 2], [0, 6, 3, 6], [0, 2, 3, 2], [1, 6, 2, 2], []];
  assert.deepEqual(findPath(nodes, links, 0, 3), [0, 2, 3]);
  assert.deepEqual(findPath(nodes, links, 0, 4), []);
  assert.deepEqual(findPath(nodes, links, 0, 0), [0]);
});

test('a stuck walker skips a waypoint and can still reach the destination', () => {
  const walker = {x: 0, y: 0, face: 0, path: [5, 0, 0, 2], wp: 0, pace: 1, best: 5, stuck: 3};
  assert.equal(step(walker, 0.05), false);
  assert.equal(walker.wp, 1);
  assert.equal(walker.stuck, 0);
  for (let i = 0; i < 100; i++) {
    if (step(walker, 0.05)) {
      assert.ok(Math.hypot(walker.x, walker.y - 2) < 0.35);
      return;
    }
  }
  assert.fail('walker did not arrive');
});
