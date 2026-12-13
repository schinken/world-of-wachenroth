import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dismountPlayer, mountPlayer, movePlayer, movementInput} from '../../src/game/movement.js';
import {createPlayer} from '../../src/game/player.js';

// Use action names as keys so these checks do not depend on saved bindings.
const input = (keys, buttons = 0) => movementInput(new Set(keys), buttons, action => action);

test('movement controls', () => {
  assert.equal(input(['turnLeft']).turn, 1);
  assert.equal(input(['turnLeft'], 2).turn, 0);
  assert.equal(input(['turnLeft'], 2).side, -1);
  assert.equal(input(['turnRight', 'right'], 2).side, 1);
  assert.equal(input(['turnRight', 'ArrowLeft'], 2).turn, 1);
  assert.equal(input([], 3).forward, true);
  assert.equal(input(['ArrowDown']).back, true);
  assert.equal(input(['ArrowUp']).forward, true);
  assert.equal(movementInput(new Set(['KeyI']), 0, action => (action === 'forward' ? 'KeyI' : action)).forward, true);
});

test('running, jumping, chasing and mounts', () => {
  const world = {W: 500, H: 600, pushOut: (x, y) => [x, y]};
  const player = {...createPlayer(), x: 100, y: 100, cast: {spell: 'bolt'}, chase: true};
  const view = {yaw: 0};
  const step = (keys, dt, buttons = 0) => movePlayer(player, input(keys, buttons), view, world, dt);
  step(['forward', 'sprint', 'right'], 0.5);
  assert.ok(Math.abs(Math.hypot(player.x - 100, player.y - 100) - 6) < 1e-10, 'diagonal sprint is normalized');
  assert.equal(player.cast, null);
  assert.equal(player.chase, false);
  step(['back', 'sprint'], 0.1);
  assert.equal(player.speed, 4.5);
  assert.equal(player.face, player.heading);
  step(['turnLeft'], 0.5, 1);
  assert.equal(view.yaw, 0, 'orbit holds the camera while the player turns');
  assert.equal(player.heading, Math.PI / 2);
  step(['forward'], 0.1, 2);
  assert.equal(player.heading, view.yaw);
  player.walk = true;
  step(['forward', 'sprint'], 0.1);
  assert.equal(player.speed, 2.5);
  player.walk = false;
  player.y = world.H - 15;
  step(['forward', 'jump'], 0.05);
  assert.equal(player.y, world.H - 15);
  assert.equal(player.climb, 6);
  assert.ok(player.lift > 0);
  for (let frame = 0; frame < 20; frame++) {
    step([], 0.05);
  }
  assert.deepEqual([player.lift, player.climb], [0, 0]);

  Object.assign(player, {x: 100, y: 100, auto: true, chase: true, target: {x: 130, y: 100, size: 1}});
  step([], 0.25);
  assert.equal(player.x, 102, 'an automatic chase runs toward the target');
  world.pushOut = () => [102, 100];
  for (let frame = 0; frame < 4; frame++) {
    assert.equal(step([], 0.25), undefined);
  }
  assert.equal(step([], 0.05), 'blocked');
  assert.equal(player.chase, false);
  assert.equal(step([], 0.05), undefined, 'only warn once when stuck');
  const vehicle = {x: 100, y: 120, a: 0, m: {wid: 3}};
  const vehicles = {
    takeSeat(v, rider) {
      v.rider = rider;
      return true;
    },
    leaveSeat(v) {
      v.rider = null;
    },
  };
  player.dead = true;
  assert.equal(mountPlayer(player, vehicle, vehicles), false);
  player.dead = false;
  assert.ok(mountPlayer(player, vehicle, vehicles));
  assert.deepEqual([player.x, player.y, player.face], [100, 120, Math.PI / 2]);
  world.pushOut = (x, y, radius) => {
    assert.equal(radius, vehicle.rider ? 1.5 : 0.6);
    return [x, y];
  };
  step(['forward', 'jump'], 0.1);
  assert.deepEqual([player.speed, player.lift], [15, 0]);
  assert.ok(dismountPlayer(player, vehicles, world));
  assert.deepEqual([player.x, player.y, player.mount, vehicle.rider], [100, 117.7, null, null]);
  assert.equal(dismountPlayer(player, vehicles, world), false);
});
