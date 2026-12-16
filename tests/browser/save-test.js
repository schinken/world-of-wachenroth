// Start at the title with an older browser save. Run with
// node tools/shot.js --title --js "$(cat tests/browser/save-test.js)" --out shots/save.png
const key = 'world-of-wachenroth';
const {readLocalHero, forgetLocalHero} = await import('/src/local-hero.js');
for (const broken of ['{', '[]', 'true']) {
  localStorage.setItem(key, broken);
  if (readLocalHero() !== null) throw new Error('A broken save should count as missing');
}
forgetLocalHero();
if (localStorage.getItem(key) !== null || readLocalHero() !== null) throw new Error('Did not forget the local hero');

const bag = Array(20).fill(null);
bag[18] = ['heiltrank', 3];
localStorage.setItem(
  key,
  JSON.stringify({
    name: 'Old',
    level: 8,
    xp: 40,
    x: 1250,
    y: 1300,
    log: {done: ['welcome', 'schwert', 'retired'], active: {boars: 3, retired: 2}},
    bag,
    copper: 1234,
    spells: ['heal'],
    bar: [['spell', 'heal']],
    tips: {off: true, seen: ['start', 'retired']},
  }),
);
window.dispatchEvent(new Event('pagehide'));
if (readLocalHero()?.name !== 'Old') throw new Error('Leaving the title screen overwrote the saved hero');
document.getElementById('name').value = 'Gromsch';
wow.start(false);
const {me} = wow;
if (me.name !== 'Gromsch' || me.level !== 8 || me.xp !== 40 || me.x !== 1250 || me.y !== 1300) {
  throw new Error('The saved hero did not start at the saved level and position with the chosen name');
}
if (wow.gear.weapon !== 'schwert' || me.hp !== 330 || me.mana !== 211) {
  throw new Error('The legacy quest sword and its health and mana bonuses were not restored');
}
if (wow.bag.length !== 20 || wow.bag[18]?.[1] !== 3 || wow.copper !== 1234 || wow.bar[0]?.[1] !== 'heal') {
  throw new Error('Lost bag slots, money or action bar');
}

// A change in the running game writes the upgraded hero back to the same slot.
wow.gainXp(10);
const saved = JSON.parse(localStorage.getItem(key));
const fields = 'bag bar copper gear level log name spells tips x xp y';
if (Object.keys(saved).sort().join(' ') !== fields || saved.xp !== 50 || saved.name !== me.name) {
  throw new Error('Unexpected save format or stale hero');
}
if (
  saved.log.active.boars !== 3 ||
  'retired' in saved.log.active ||
  saved.log.done.includes('retired') ||
  saved.tips.seen.join() !== 'start' ||
  !saved.tips.off ||
  saved.spells.join() !== 'bolt,heal'
) {
  throw new Error('Quest, spell or tip migration failed');
}
wow.copper += 1;
Object.defineProperty(document, 'hidden', {configurable: true, value: true});
try {
  document.dispatchEvent(new Event('visibilitychange'));
  if (readLocalHero().copper !== 1235) throw new Error('Hiding the tab did not save the hero');
} finally {
  delete document.hidden;
  document.dispatchEvent(new Event('visibilitychange'));
}
wow.copper += 1;
window.dispatchEvent(new Event('pagehide'));
if (readLocalHero().copper !== 1236) throw new Error('Leaving the page did not save the hero');
return 'browser save ok';
