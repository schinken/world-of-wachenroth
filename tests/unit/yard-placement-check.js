import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlacement, overlap} from '../../src/buildings/yard/placement.js';
import {fileDoor, pushOut} from '../../src/world/collision.js';

const west = {box: [1170, 1070, 1300, 1160]};
const east = {box: [1500, 1095, 1640, 1215]};

test('yard stock uses the separating axes of both rotated boxes', () => {
  const tilted = [0, 0, Math.PI / 4, 1, 1];
  for (const [x, expected] of [
    [1.85, true],
    [2, false],
  ]) {
    const square = [x, 0, 0, 0.5, 0.5];
    assert.equal(overlap(tilted, square), expected);
    assert.equal(overlap(square, tilted), expected);
  }
});

test('yard placement leaves buildings, doors, access routes and plant equipment clear', () => {
  const house = {p: [1180, 1080, 1190, 1080, 1190, 1090, 1180, 1090]};
  fileDoor(1195, 1085, 1);
  const misses = [];
  const {take} = createPlacement([house], [west, east], misses);
  for (const [x, y, reason] of [
    [1185, 1085, 'house'],
    [1191, 1085, 'house'],
    [1195, 1085, 'door'],
    [1430, 1169, 'way'],
    [1258, 1132, 'plant'],
    [1296, 1137.5, 'taken'],
    [1330, 1135, 'taken'],
  ]) {
    assert.equal(take(x, y, 0, 1, 1), null);
    assert.equal(misses.at(-1)[2].split(' ')[0], reason);
  }
  assert.equal(take(1191, 1085, 0, 1, 1, {wall: 0}), west);
});

test('loose stock reserves space without blocking the player, and each build has its own reservations', () => {
  const {take} = createPlacement([], [west, east], []);
  assert.equal(take(1200, 1100, 0, 2, 2, {loose: true}), west);
  assert.equal(take(1200, 1100, 0, 2, 2), null);
  assert.deepEqual(pushOut(1200.5, 1100, 0.5), [1200.5, 1100]);
  assert.equal(take(1630, 1200, 0, 2, 2), east);
  assert.notDeepEqual(pushOut(1630.5, 1200, 0.5), [1630.5, 1200]);
  const next = createPlacement([], [west, east], []);
  assert.equal(next.take(1200, 1100, 0, 2, 2), west);
});
