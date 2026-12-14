import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WHITE, at, bag} from '../../src/rendering/atlas-geometry.js';
import {createAtlasShapes} from '../../src/rendering/atlas-shapes.js';

const shapes = createAtlasShapes([1, 1], [1]);

test('prop wood grain and vehicle body panels retain different UVs and undersides', () => {
  const prop = bag();
  const panel = bag();
  shapes.box(prop, at(0, 0, 0), 2, 1, 3, 0, WHITE, 0, {alignGrain: true});
  shapes.box(panel, at(0, 0, 0), 2, 1, 3, 0, WHITE, 0, {omitBottom: true});
  assert.equal(prop.pos.length / 9, 12);
  assert.equal(panel.pos.length / 9, 10);
  assert.deepEqual(prop.uv.slice(0, 6), [0, 0, 0, 3, 1, 3]);
  assert.deepEqual(panel.uv.slice(0, 6), [0, 0, 3, 0, 3, 1]);
});

test('a buried post skips its lower cap, while a pipe keeps both ends', () => {
  const post = bag();
  const pipe = bag();
  const path = [
    [0, -1, 0],
    [0, 1, 0],
  ];
  shapes.tube(post, path, [1, 1], 4, 1, WHITE, 0, 0, {skipBuriedCaps: true});
  shapes.tube(pipe, path, [1, 1], 4, 1, WHITE, 0, 0, {repeatAlongPath: true, mirrorStartCap: true});
  assert.equal(post.pos.length / 9, 12);
  assert.equal(pipe.pos.length / 9, 16);
  assert.equal(post.uv[3], 0);
  assert.equal(pipe.uv[3], -2);
});
