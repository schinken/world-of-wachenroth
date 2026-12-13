import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceVehicle, tow} from '../../src/game/driving.js';
import {shuttle} from '../../src/vehicles/routes.js';

function mixer() {
  const vehicle = {m: {len: 4, wid: 2}, speed: 0, steer: 0, dist: 0};
  shuttle(
    vehicle,
    [
      [0, 0],
      [100, 0],
    ],
    4,
    8,
  );
  return vehicle;
}

test('shuttles use opposite lanes and stop at both ends', () => {
  const v = mixer();
  const stops = v.route.loop.filter(point => point[2]);
  assert.deepEqual(stops, [
    [100, 1.6, 8],
    [0, -1.6, 8],
  ]);
  v.x = 100;
  advanceVehicle(v, 0.1, null, [v], []);
  assert.equal(v.route.wait, 7.9);
  assert.equal(v.speed, 0);
});

test('traffic waits for the hero or a pedestrian in its lane, then pulls away', () => {
  const v = mixer();
  const ahead = {x: 3, y: v.y};
  advanceVehicle(v, 0.1, ahead, [v], []);
  assert.equal(v.x, 0);
  advanceVehicle(v, 0.1, null, [v], [ahead]);
  assert.equal(v.x, 0);
  advanceVehicle(v, 0.1, null, [v], [{x: 3, y: v.y + 4}]);
  assert.ok(v.x > 0);
  assert.equal(v.y, 1.6);
});

test('a trailing wagon stays one drawbar length from the tractor hitch', () => {
  const tractor = {x: 12, y: 7, a: Math.PI / 2, m: {hook: [-2]}, speed: 3};
  const wagon = {x: 9, y: 1, m: {bar: 4}, dist: 10};
  tow(tractor, wagon, 0.3);
  assert.ok(Math.abs(Math.hypot(wagon.x - 12, wagon.y - 5) - 4) < 1e-9);
  assert.equal(wagon.dist, 10.3);
  assert.equal(wagon.speed, tractor.speed);
});
