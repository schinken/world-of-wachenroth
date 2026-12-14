import assert from 'node:assert/strict';
import {test} from 'node:test';
import {KINDS, cardShape, shapeOf} from '../../src/trees/tree-shapes.js';

test('all plant models provide indexed triangles and the attributes used by the wind and lighting shaders', () => {
  for (const kind of KINDS) {
    const {index, attributes} = shapeOf(kind);
    const vertices = attributes.position.count;
    assert.ok(index.count > 0 && index.count % 3 === 0, kind);
    assert.ok(
      index.array.every(i => i < vertices),
      kind,
    );
    for (const name of ['position', 'normal', 'uv', 'color', 'sway', 'face']) {
      assert.equal(attributes[name].count, vertices, `${kind} ${name}`);
      assert.ok(attributes[name].array.every(Number.isFinite), `${kind} ${name}`);
    }
  }
  assert.throws(() => shapeOf('unknown'), /no plant unknown/);
});

test('distant plants use an upright card and optionally a second card for the overhead view', () => {
  const upright = cardShape(false);
  const both = cardShape(true);
  assert.deepEqual([...upright.attributes.card.array], [0, 0, 0, 0]);
  assert.deepEqual([...both.attributes.card.array], [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.equal(upright.index.count, 6);
  assert.equal(both.index.count, 12);
});
