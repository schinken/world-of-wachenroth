import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3} from 'three';
import {at, bag, corner, geometryOf, put} from '../../src/rendering/atlas-geometry.js';

test('correcting triangle winding keeps each corner with its UV, tint, tile and glow', () => {
  const part = bag();
  const normal = new Vector3(0, 0, -1);
  const points = [new Vector3(), new Vector3(1, 0, 0), new Vector3(0, 1, 0)];
  points.forEach((point, i) => corner(part, point, normal, i, 0, [0, i, 1], 4 + i, i / 2));
  const body = bag();
  put(body, part, at(1, 2, 3, 0, [2, 3, 4]));
  const {position, uv, color, tileGlow} = geometryOf(body, (x, y) => y).attributes;
  assert.deepEqual([...position.array], [1, 2, 3, 1, 5, 3, 3, 2, 3]);
  assert.deepEqual([...uv.array], [0, 0, 2, 0, 1, 0]);
  assert.deepEqual([...color.array], [0, 0, 1, 0, 2, 1, 0, 1, 1]);
  assert.deepEqual([...tileGlow.array], [4, 0, 2, 6, 1, 5, 5, 0.5, 2]);
});
