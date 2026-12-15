import assert from 'node:assert/strict';
import {test} from 'node:test';
import {list, meshOf, poly, tiles, uvIn, withTiles} from '../../src/buildings/house-mesh.js';

test('nested building passes restore all tile tables after completion or failure', () => {
  const initial = tiles();
  const main = {wall: [0, 0, 0.5, 0.5]};
  const homes = {wall: [0, 0.5, 0.5, 1]};
  const works = {wall: [0.5, 0.5, 1, 1]};
  withTiles({main, homes}, () => {
    assert.deepEqual(uvIn('wall', 0.5, 0), [0.25, 0.5]);
    assert.deepEqual(uvIn('wall', 0.5, 0, 'homes'), [0.25, 1]);
    const point = withTiles({main: works}, () => uvIn('wall', 0.5, 0));
    assert.deepEqual(point, [0.75, 1]);
    assert.equal(tiles(), main);
    assert.throws(
      () =>
        withTiles({main: works, homes: works}, () => {
          assert.equal(tiles(), works);
          throw new Error('aborted build');
        }),
      /aborted build/,
    );
    assert.equal(tiles(), main);
    assert.deepEqual(uvIn('wall', 0.5, 1, 'homes'), [0.25, 0.5]);
  });
  assert.equal(tiles(), initial);
});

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
