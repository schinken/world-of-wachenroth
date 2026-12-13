import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {BEASTS, beastStats} from '../../src/data/beasts.js';
import {GATHERABLES} from '../../src/data/gatherables.js';
import {MAP} from '../../map.js';
import {DENS, ITEM_DENS, RIDE} from '../../src/data/spawns.js';
import {QUESTS} from '../../src/quests.js';

test('spawns and beast stats', () => {
  // The server can be deployed first with new kinds the current client
  // doesn't use yet. Every local kind must already exist online, except
  // for the sword, which stays personal to each hero.
  const spawns = JSON.parse(fs.readFileSync(new URL('../../server/spawns.json', import.meta.url), 'utf8'));
  for (const {kind, quest} of DENS) {
    assert.ok(Object.hasOwn(BEASTS, kind), `missing beast definition: ${kind}`);
    if (quest) {
      assert.ok(
        QUESTS.some(q => q.id === quest),
        `unknown quest for ${kind}: ${quest}`,
      );
    }
    assert.ok(
      spawns.dens.some(d => d.kind === kind && d.quest === quest),
      `missing server den: ${kind} (${quest || 'always'})`,
    );
  }
  for (const {what} of ITEM_DENS) {
    assert.ok(Object.hasOwn(GATHERABLES, what), `missing gathering definition: ${what}`);
    if (what !== 'sword') {
      assert.ok(
        spawns.items.some(i => i.what === what),
        `missing server gathering spot: ${what}`,
      );
    }
  }
  assert.ok(!spawns.items.some(i => i.what === 'sword'), 'the sword stays local');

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

  // Same examples as stats_match_the_game in server/src/world.rs.
  for (const [kind, level, hp, hit] of [
    ['keiler', 6, 602, [18, 29]],
    ['maggot', 3, 64, [5, 8]],
    ['wolpertinger', 10, 1560, [35, 54]],
    ['fuerst', 15, 11100, [83, 127]],
  ]) {
    const stats = beastStats(kind, level);
    assert.deepEqual([stats.maxHp, stats.hit], [hp, hit], kind);
  }
});
