// The preview schedules more voices than the live mixer allows. They must
// never take a slot from an effect played in the game at the same time.
const sfx = await import('/src/audio/sfx.js');
const count = sfx.STATS.levelup ?? 0;
const effects = sfx.render(sfx.SOUNDS, 1);
sfx.play('levelup');
if (sfx.STATS.levelup !== count + 1) throw new Error('Offline preview blocked live playback');
const ambience = sfx.render(sfx.BEDS, 1);
for (const buffer of await Promise.all([effects, ambience])) {
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    if (!samples.every(Number.isFinite) || !samples.some(v => Math.abs(v) > 0.001)) {
      throw new Error('Expected audible, finite stereo samples');
    }
  }
}
