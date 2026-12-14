import assert from 'node:assert/strict';
import {test} from 'node:test';
import {isLow, withDetail} from '../../src/vehicles/vehicle-kit.js';
import {CAR_COLORS, model, partBag} from '../../src/vehicles/vehicle-models.js';

const names = [
  ...CAR_COLORS.map((_, i) => `buggy:${i}`),
  'tractor:0',
  'tractor:1',
  'tractor:2',
  'trailer:hay',
  'trailer:sacks',
  'trailer:gravel',
  'trailer:empty',
  'mixer',
  'lorry',
  'dumper',
  'digger',
  'fire',
];

function checkDetail(name, full, far) {
  assert.ok(far.pos.length > 0 && far.pos.length < full.pos.length, name);
  for (const shape of [full, far]) {
    assert.equal(shape.pos.length % 9, 0, name);
    assert.ok(shape.pos.every(Number.isFinite), name);
  }
}

test('distant vehicles keep their dimensions, attachment points and moving parts', () => {
  const keys = new Set();
  for (const name of names) {
    const {body, ...spec} = model(name, false);
    const {body: farBody, ...farSpec} = model(name, true);
    assert.deepEqual(farSpec, spec, name);
    checkDetail(name, body, farBody);
    for (const part of spec.parts) keys.add(part.key);
  }
  for (const key of keys) {
    checkDetail(key, partBag(key, false), partBag(key, true));
  }
});

test('nested vehicle builds restore the previous detail level even on failure', () => {
  function failBuild() {
    assert.equal(isLow(), true);
    assert.equal(withDetail(false, isLow), false);
    assert.equal(isLow(), true);
    throw new Error('incomplete part');
  }
  assert.throws(() => withDetail(true, failBuild), /incomplete part/);
  assert.equal(isLow(), false);
});
