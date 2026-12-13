import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {BEASTS, beastStats} from '../../src/data/beasts.js';
import {GATHERABLES} from '../../src/data/gatherables.js';
import {MAP} from '../../map.js';
import {DENS, ITEM_DENS, RIDE} from '../../src/data/spawns.js';
import {QUESTS} from '../../src/quests.js';

test('shared spawns and the ride to the Wolpertinger', () => {
  // The server can be deployed first with new kinds the current client
  // doesn't use yet. Every local kind must already exist online, except
  // for the sword, which stays personal to each hero.
  const spawns = JSON.parse(fs.readFileSync(new URL('../../server/spawns.json', import.meta.url), 'utf8'));
  for (const den of DENS) {
    const {kind, quest, x, y} = den;
    assert.ok(Object.hasOwn(BEASTS, kind), `missing beast definition: ${kind}`);
    if (quest) {
      assert.ok(
        QUESTS.some(q => q.id === quest),
        `unknown quest for ${kind}: ${quest}`,
      );
    }
    const online = spawns.dens.find(d => d.kind === kind && d.x === x && d.y === y);
    assert.ok(online, `missing server den: ${kind} at ${x},${y}`);
    const {spots, ...definition} = online;
    assert.deepEqual(definition, den);
    assert.ok(spots.length >= den.n, `too few spawn spots for ${kind}`);
  }
  assert.equal(new Set(spawns.items.map(i => i.id)).size, spawns.items.length, 'unique server item IDs');
  const counts = new Map();
  for (const {what, n} of ITEM_DENS) {
    assert.ok(Object.hasOwn(GATHERABLES, what), `missing gathering definition: ${what}`);
    counts.set(what, (counts.get(what) || 0) + n);
  }
  for (const [what, n] of counts) {
    assert.equal(spawns.items.filter(i => i.what === what).length, what === 'sword' ? 0 : n, `server gathering count: ${what}`);
  }

  // The ride to the Wolpertinger runs from the Förster to its den, on tracks.
  const den = DENS.find(d => d.kind === 'wolpertinger');
  assert.ok(Math.hypot(RIDE[0] - MAP.pois.forest[0], RIDE[1] - MAP.pois.forest[1]) < 15, 'ride starts at the Förster');
  assert.ok(Math.hypot(RIDE.at(-2) - den.x, RIDE.at(-1) - den.y) < 30, 'ride ends at the Wolpertinger');
  for (let i = 0; i < RIDE.length; i += 2) {
    const on = MAP.roads.some(
      r => r.t === 'track' && r.p.some((v, k) => k % 2 === 0 && Math.hypot(v - RIDE[i], r.p[k + 1] - RIDE[i + 1]) < 2),
    );
    assert.ok(on, `ride point ${RIDE[i]},${RIDE[i + 1]} is on a track`);
  }
});

test('client beast stats match the shared server examples', () => {
  const cases = JSON.parse(fs.readFileSync(new URL('../../server/tests/beast-stats.json', import.meta.url), 'utf8'));
  for (const kind of Object.keys(BEASTS))
    assert.ok(
      cases.some(c => c.kind === kind),
      `missing example for ${kind}`,
    );
  for (const {kind, level, ...expected} of cases) {
    const {maxHp, hit, aggro, run, roam, respawn, size} = beastStats(kind, level);
    assert.deepEqual({maxHp, hit, aggro, run, roam, respawn, size}, expected, `${kind} level ${level}`);
  }
});
