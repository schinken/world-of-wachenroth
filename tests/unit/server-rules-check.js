import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {serverRules} from '../../tools/export-rules.js';

test('the rules bundled with the Rust server match the game', () => {
  const snapshot = JSON.parse(readFileSync(new URL('../../server/src/rules.json', import.meta.url), 'utf8'));
  assert.deepEqual(snapshot, serverRules, 'Update server/src/rules.json with node tools/export-rules.js');
});
