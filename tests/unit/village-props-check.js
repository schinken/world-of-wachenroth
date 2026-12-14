import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bag, withDetail} from '../../src/props/prop-kit.js';
import {VILLAGE_CLUTTER, VILLAGE_KINDS, villageProp} from '../../src/props/prop-village.js';

test('each village prop has a unique name and builds every variant at both detail levels', () => {
  const names = new Set(VILLAGE_KINDS.map(([name]) => name));
  assert.equal(names.size, VILLAGE_KINDS.length);
  for (const [name] of VILLAGE_CLUTTER) assert.ok(names.has(name), name);
  for (const [name, count] of VILLAGE_KINDS) {
    for (let v = 0; v < count; v++) {
      for (const low of [false, true]) {
        const b = bag();
        withDetail(low, () => assert.equal(villageProp(name, v, b, 42), true, name));
        assert.ok(b.pos.length > 0 && b.pos.length % 9 === 0, name);
        assert.ok(b.pos.every(Number.isFinite), name);
      }
    }
  }
  assert.equal(villageProp('unknown', 0, bag(), 42), false);
});
