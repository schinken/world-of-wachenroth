import assert from 'node:assert/strict';
import {test} from 'node:test';
import {list, meshOf, poly} from '../../src/buildings/house-mesh.js';

test('growing and merging house lists preserves triangle positions, UVs and shading', () => {
  const lower = list();
  const upper = list();
  const uv = [
    [0, 0],
    [1, 0],
    [0, 1],
  ];
  const tint = [1, 0.5, 0.25];
  const positions = [];
  for (let i = 0; i < 400; i++) {
    const points = [
      [i, 0, 0],
      [i, 1, 0],
      [i, 0, 1],
    ];
    poly(i < 399 ? lower : upper, points, uv, tint, [0.25, 0.5, 1]);
    positions.push(...points.flat());
  }
  const {geometry} = meshOf([lower, list(), upper], null);
  const {position, uv: coords, color} = geometry.attributes;
  assert.deepEqual(position.array, new Float32Array(positions));
  for (let i = 0; i < position.count; i++) {
    assert.deepEqual([coords.getX(i), coords.getY(i)], uv[i % 3]);
    assert.deepEqual([color.getX(i), color.getY(i), color.getZ(i), color.getW(i)], [...tint, [0.25, 0.5, 1][i % 3]]);
  }
});
