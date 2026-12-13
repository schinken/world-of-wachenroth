import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFrameClock} from '../../src/rendering/timing.js';

test('frame pacing and automatic resolution', () => {
  let scale = 0;
  const ratios = [];
  const tick = createFrameClock({
    renderScale: () => scale,
    deviceRatio: () => 2,
    setPixelRatio: ratio => ratios.push(ratio),
  });
  assert.deepEqual(ratios, [1.5]);
  assert.equal(tick(0, 60, true), 0);
  assert.equal(tick(8, 60, true), null);
  assert.equal(tick(16, 60, true), 0.016, 'elapsed time includes skipped callbacks');
  assert.equal(tick(20, 30, true), 0.004, 'a new cap starts immediately');
  assert.equal(tick(1020, 30, true), 0.05, 'resuming clamps simulation time');

  // A 144 Hz display should still deliver 60 frames in a second at a 60 fps cap.
  let frames = 0;
  for (let i = 0; i < 144; i++) {
    if (tick(2000 + (i * 1000) / 144, 60, false) !== null) frames++;
  }
  assert.equal(frames, 60);

  let now = 3000;
  function advance(count, running = true) {
    for (let i = 0; i < count; i++) {
      now += 40;
      tick(now, 0, running);
    }
  }
  advance(100, false);
  advance(89);
  now += 1000;
  advance(1);
  advance(89);
  assert.deepEqual(ratios, [1.5], 'title frames and samples before a pause do not count');
  advance(1);
  assert.deepEqual(ratios, [1.5, 1.25]);
  advance(270);
  assert.deepEqual(ratios, [1.5, 1.25, 1, 0.75], 'automatic scale stops at the floor');
  scale = 2;
  advance(100);
  assert.equal(ratios.at(-1), 2, 'manual resolution stays fixed');
  scale = 0;
  advance(1);
  assert.equal(ratios.at(-1), 1.5, 'returning to automatic starts at the device limit');
});
