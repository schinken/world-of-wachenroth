import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createTileLayout} from '../../src/buildings/texture-atlas.js';

test('building tiles take the lowest free columns, breaking ties on the left', () => {
  const {tiles, reserve} = createTileLayout('shop atlas', 128, 32);
  assert.deepEqual(reserve('door', 32, 96), [0, 0, 32, 96]);
  assert.deepEqual(reserve('sign', 48, 32), [32, 0, 48, 32]);
  assert.deepEqual(reserve('post', 32, 64), [96, 0, 32, 64]);
  assert.deepEqual(reserve('window', 64, 64), [32, 32, 64, 64]);
  // The sign reserves two columns, but the UVs stop inside the painted width.
  assert.deepEqual(tiles.sign, [35 / 128, 3 / 128, 77 / 128, 29 / 128]);
  assert.deepEqual(tiles.window, [35 / 128, 35 / 128, 93 / 128, 93 / 128]);
});

test('a failed placement leaves space and tile coordinates intact', () => {
  const {tiles, reserve} = createTileLayout('homes atlas', 128, 64);
  reserve('wall', 64, 128);
  assert.throws(() => reserve('roof', 128, 64), /homes atlas full at roof/);
  assert.throws(() => reserve('wide', 192, 32), /homes atlas full at wide/);
  assert.deepEqual(reserve('door', 64, 128), [64, 0, 64, 128]);
  assert.deepEqual(Object.keys(tiles), ['wall', 'door']);
});
