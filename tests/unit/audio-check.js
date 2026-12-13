import assert from 'node:assert/strict';
import {test} from 'node:test';

test('music', async () => {
  // the music: every note in D dorian, the flute in its range, drums only outside
  const {bar, freq} = await import('../../src/audio/music.js');
  const D = 146.83;
  const dorian = [0, 2, 3, 5, 7, 9, 10];
  for (let n = 0; n < 64; n++) {
    for (const mood of ['village', 'wild']) {
      const notes = bar(n, mood);
      assert.ok(notes.some(x => x.voice === 'pad') && notes.some(x => x.voice === 'bass'), `bar ${n} has a chord`);
      assert.equal(
        notes.some(x => x.voice === 'drum'),
        mood === 'wild',
        `drums in bar ${n} ${mood}`,
      );
      for (const x of notes) {
        const semi = Math.round(12 * Math.log2(freq(x.step) / D));
        assert.ok(dorian.includes(((semi % 12) + 12) % 12), `${x.voice} in key`);
        assert.ok(x.beat >= 0 && x.beat < 4, `${x.voice} inside the bar`);
        if (x.voice === 'flute') {
          assert.ok(freq(x.step) > 400 && freq(x.step) < 1600, 'flute in range');
        }
      }
    }
  }
});

test('sfx', async () => {
  // the sound effects: where a sound sits, what the hero walks on
  const {spatial, surface, ambientSound, SOUNDS} = await import('../../src/audio/sfx.js');
  assert.equal(spatial(0, 100, 0), null, 'too far is not heard');
  assert.ok(spatial(0, 2, 0)[0] > 0.95, 'close is near full loudness');
  assert.ok(spatial(0, 40, 0)[0] < spatial(0, 20, 0)[0], 'farther is quieter');
  // the camera looks south (yaw 0): east is on its left, west on its right
  assert.ok(spatial(10, 0, 0)[1] < -0.5, 'east is left looking south');
  assert.ok(spatial(-10, 0, 0)[1] > 0.5, 'west is right looking south');
  assert.ok(spatial(0, 10, Math.PI / 2)[1] > 0.5, 'south is right looking east (as the D key walks)');
  assert.ok(Math.abs(spatial(0, 10, 0)[1]) < 1e-9, 'straight ahead is in the middle');
  assert.equal(surface({deck: true, water: true}), 'wood', 'a bridge over a river is planks');
  assert.equal(surface({house: true, stone: true}), 'wood', 'inside a house is planks');
  assert.equal(surface({water: true, stone: true}), 'water');
  assert.equal(surface({stone: true}), 'stone');
  assert.equal(surface({}), 'grass');
  assert.ok(ambientSound('wolf-howl') && ambientSound('crow') && !ambientSound('hit') && !ambientSound('wolf-bite'));
  assert.equal(new Set(SOUNDS).size, SOUNDS.length);
});

test('volume', async () => {
  // the volume: the slider for all scales every kind and tells the listeners
  const volume = await import('../../src/audio/volume.js');
  const heard = [];
  volume.listen((kind, v) => heard.push([kind, v]));
  volume.set('all', 0.5);
  assert.equal(volume.get('music'), 0.175);
  assert.equal(volume.slider('music'), 0.35, 'its own slider stays where it was');
  assert.deepEqual(heard, [
    ['music', 0.175],
    ['ambient', 0.25],
    ['sfx', 0.3],
  ]);
  volume.set('sfx', 1);
  assert.deepEqual(heard.at(-1), ['sfx', 0.5]);
});
