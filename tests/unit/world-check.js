// Map generation and movement queries must work without Three.js or a DOM.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileTrunk, pushOut, unfileTrunk} from '../../src/world/collision.js';
import {POI, buildingAt, signedDistance, toSegment} from '../../src/world/geometry.js';
import {RIVERS, groundAt} from '../../src/world/heights.js';

test('map geometry, heights and collision queries', () => {
  const square = [0, 0, 8, 0, 8, 8, 0, 8];
  assert.equal(signedDistance(4, 4, square), -4);
  assert.equal(signedDistance(11, 12, square), 5);
  assert.deepEqual(toSegment(4, 3, square, 0), [3, 0.5]);
  assert.deepEqual(toSegment(11, 4, square, 0), [5, 1]);

  // The map preparation pass levels walkable floors and keeps rivers flowing downhill.
  const inn = buildingAt(...POI.inn);
  const floor = [];
  for (let i = 0; i < inn.p.length; i += 2) {
    floor.push(groundAt(inn.p[i], inn.p[i + 1]));
  }
  assert.ok(Math.max(...floor) - Math.min(...floor) < 0.05, 'the inn has a level floor');
  assert.ok(RIVERS.length > 0);
  for (const {pts, level, flow} of RIVERS) {
    assert.equal(pts.length, 2 * level.length);
    for (let i = 1; i < level.length; i++) {
      assert.ok((level[i] - level[i - 1]) * flow <= 0, 'water should never rise downstream');
    }
  }

  // A fence across a spatial grid boundary blocks walking but permits a high jump.
  const fence = fileTrunk(31.75, 40, 0.5, true);
  assert.deepEqual(pushOut(32.25, 40, 0.5), [32.75, 40]);
  assert.deepEqual(pushOut(32.25, 40, 0.5, 1), [32.25, 40]);
  unfileTrunk(fence);
  assert.deepEqual(pushOut(32.25, 40, 0.5), [32.25, 40]);
});
