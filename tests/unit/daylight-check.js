import assert from 'node:assert/strict';
import {test} from 'node:test';

test('daylight', async () => {
  // the light by the clock: something always stands above the land
  const daylight = await import('../../src/daylight.js');
  for (let h = 0; h <= 24; h += 0.25) {
    const l = daylight.at(h);
    assert.ok(l.from && l.to && l.mix >= 0 && l.mix <= 1, `colours at ${h}`);
    assert.ok(l.dir[1] >= 0 && Math.abs(Math.hypot(...l.dir) - 1) < 1e-9, `the light at ${h}`);
    assert.ok(l.power >= 0 && l.power <= 1);
  }
  const DAY = daylight.DAY_MINUTES * 60000;
  assert.equal(daylight.hourAt(0), 0);
  assert.equal(daylight.hourAt(DAY * 7.5), 12, 'noon half a day on, whichever day');
  assert.ok(Math.abs(daylight.hourAt(Date.now() + DAY) - daylight.hourAt(Date.now())) < 1e-3, 'a day later is the same hour');
  assert.ok(daylight.at(13).dir[1] > 0.85 && daylight.at(13).to.stars === 0, 'a high sun at noon');
  assert.equal(daylight.at(1).from.stars, 1, 'stars at night');
  assert.ok(daylight.at(7).dir[0] > 0 && daylight.at(18).dir[0] < 0, 'the sun rises in the east');
  assert.ok(daylight.at(5.5).power < 1e-9 && daylight.at(20.5).power < 1e-9, 'no light while the moon takes over');
});
