// Plays the whole quest chain without graphics. Run: node tests/unit/check.js
import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {BEASTS, beastStats} from '../../src/data/beasts.js';
import {GATHERABLES} from '../../src/data/gatherables.js';
import {MAP} from '../../map.js';
import {DENS, ITEM_DENS, RIDE} from '../../src/data/spawns.js';
import * as L from '../../src/loot.js';
import {NPCS, QUESTS, accept, cleanLog, credit, deliver, done, finish, mark, newLog, offers} from '../../src/quests.js';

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

test('quest chain', () => {
  const log = newLog();
  assert.equal(mark(log, 'flo'), 'take');
  assert.equal(mark(log, 'metzger'), '', 'the butcher waits until Flo sends you');
  accept(log, 'maggots');
  assert.equal(log.active.maggots, undefined, 'the maggots wait until you are welcome');
  assert.equal(mark(log, 'kunni'), '');
  accept(log, 'welcome');
  assert.equal(mark(log, 'metzger'), 'ready', 'a talk quest is ready at once');
  assert.ok(finish(log, 'welcome'));
  assert.deepEqual(
    offers(log, 'metzger').take.map(q => q.id),
    ['boars'],
  );

  // one quest at a time from each giver: Pasi has several open, gives only one
  const club = {active: {}, done: ['welcome', 'schwallclub']};
  assert.ok(offers(club, 'pasi').take.length > 1);
  accept(club, offers(club, 'pasi').take[0].id);
  assert.deepEqual(offers(club, 'pasi').take, [], 'Pasi waits until his quest is done');

  accept(log, 'boars');
  for (let i = 0; i < 9; i++) {
    credit(log, 'boar');
  }
  assert.equal(finish(log, 'boars'), false, 'nine boars are not ten');
  assert.equal(mark(log, 'metzger'), 'busy');
  credit(log, 'boar');
  credit(log, 'boar');
  assert.equal(log.active.boars, 10, 'kills past the goal do not count');
  assert.ok(finish(log, 'boars'));

  // the side quest at the kindergarten
  assert.equal(mark(log, 'kunni'), 'take');
  accept(log, 'maggots');
  for (let i = 0; i < 7; i++) {
    credit(log, 'maggot');
  }
  assert.equal(finish(log, 'maggots'), false, 'seven maggots are not eight');
  credit(log, 'maggot');
  assert.equal(mark(log, 'kunni'), 'ready');
  assert.ok(finish(log, 'maggots'));

  accept(log, 'keiler');
  assert.equal(log.active.keiler, undefined, 'the boss needs the wolves first');
  for (const [id, what, n] of [
    ['sheaves', 'sheaf', 8],
    ['carp', 'carp', 5],
    ['wolves', 'wolf', 6],
    ['keiler', 'keiler', 1],
    ['schwallclub', 'keg', 6],
    ['grinden', 'boar', 20],
    ['schwert', 'sword', 1],
    ['huehner', 'henne', 6],
    ['ofen', 'scheit', 6],
    ['salami', 'boar', 8],
    ['kerwa', 'fass', 3],
    ['unkraut', 'unkraut', 8],
    ['gartenzwerge', 'zwerg', 6],
    ['laub', 'laub', 10],
    ['diebe', 'diebesgut', 2],
    ['leinen', 'leinen', 6],
    ['waid', 'waid', 8],
    // the maypole: asking the innkeeper counts nothing
    ['baam', '', 0],
    ['burschen', 'bursche', 6],
    ['maibaum', 'maibaum', 1],
    ['sau', 'sau', 1],
    ['johannifeuer', 'brand', 8],
    ['wolpertinger', 'wolpertinger', 1],
    ['gebraeu', 'geist', 5],
  ]) {
    accept(log, id);
    for (let i = 0; i < n; i++) {
      credit(log, what);
    }
    assert.ok(finish(log, id), id);
  }
  // the pizza run: each box is handed in where it goes, not at La Vite
  for (const [id, to] of [
    ['diavolo', 'kommandant'],
    ['klaeranlage', 'klaerwaerter'],
    ['extrakaese', 'flo'],
  ]) {
    accept(log, id);
    assert.equal(mark(log, 'pizzaiolo'), '', `${id}: nothing at La Vite`);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
    );
    assert.ok(finish(log, id), id);
  }
  // the yellow bags: one to each who waits, each only once
  accept(log, 'gelbesaecke');
  const bags = QUESTS.find(q => q.id === 'gelbesaecke');
  assert.equal(deliver(log, 'pasi').length, 0, 'Pasi waits for none');
  for (const who of bags.goal.to) {
    assert.equal(deliver(log, who).length, 1, who);
    assert.equal(deliver(log, who).length, 0, `${who} only once`);
  }
  assert.equal(done(log, bags), bags.goal.to.length);
  assert.deepEqual(
    offers(log, 'brigitte').ready.map(q => q.id),
    ['gelbesaecke'],
  );
  assert.ok(finish(log, 'gelbesaecke'));
  // Bernhard: the fire brigade's motor there and back, parts and N.O.S. between;
  // and the Kellerfest's things, handed in to Josef
  for (const [id, what, n, to] of [
    ['spritze', '', 0, 'bernhard'],
    ['buggyteile', 'buggyteil', 8, 'bernhard'],
    ['nos', 'nos', 1, 'bernhard'],
    ['laeuft', '', 0, 'kommandant'],
    ['kellerfest', 'festzeug', 6, 'josef'],
    ['fasching', 'lichterkette', 4, 'elferrat'],
    ['boxen', 'lautsprecher', 2, 'elferrat'],
    ['clown', '', 0, 'clown'],
    ['tannenbaum', 'christbaum', 8, 'pasi'],
    ['spenden', '', 0, 'kunni'],
  ]) {
    accept(log, id);
    for (let i = 0; i < n; i++) {
      credit(log, what);
    }
    deliver(log, to);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
      id,
    );
    assert.ok(finish(log, id), id);
  }
  assert.equal(QUESTS.find(q => q.id === 'nos').copper, 500, 'Bernhard pays for the N.O.S.');
  // the Graue Fürst always leaves one piece of his epic armour
  for (let i = 0; i < 50; i++) {
    const epics = L.roll('fuerst', 15).items.filter(id => L.ITEMS[id].quality === 'epic');
    assert.equal(epics.length, 1, 'one epic piece from the Fürst');
  }
  // QUESTS.md lists every quest
  const listed = fs.readFileSync(new URL('../../QUESTS.md', import.meta.url), 'utf8');
  for (const q of QUESTS) {
    assert.ok(listed.includes(`| ${q.title} |`), `QUESTS.md lacks ${q.title}`);
  }
  assert.deepEqual(
    cleanLog({active: {gone: 1, unkraut: 2}, done: ['welcome', 'gone']}),
    {active: {unkraut: 2}, done: ['welcome']},
    'quests no more drop out of a save',
  );
  // Pasi's K1: three shops, then back to him
  for (const [id, to] of [
    ['k1', 'claudia'],
    ['lakupiippu', 'groenert'],
    ['k1metzger', 'metzger'],
    ['k1fertig', 'pasi'],
    ['heckenschere', 'herbert'],
    ['grillfest', 'metzger'],
    ['grillfest2', 'herbert'],
  ]) {
    accept(log, id);
    assert.deepEqual(
      offers(log, to).ready.map(q => q.id),
      [id],
    );
    assert.ok(finish(log, id), id);
  }
  assert.equal(log.done.length, QUESTS.length);
  for (const n of NPCS) {
    assert.equal(mark(log, n.id), '', `${n.id} has nothing left`);
  }
  for (const q of QUESTS) {
    assert.ok(NPCS.some(n => n.id === q.giver) && NPCS.some(n => n.id === q.ender), q.id);
  }
});

test('loot', () => {
  // money and loot
  assert.deepEqual(L.coins(10203), {g: 1, s: 2, c: 3});
  assert.equal(L.moneyText(10203), '1 Gold 2 Silber 3 Kupfer');
  assert.equal(L.moneyText(500), '5 Silber');
  assert.equal(L.moneyText(0), '0 Kupfer');
  const lucky = L.roll('keiler', 6, () => 0);
  assert.equal(lucky.copper, 150, 'the Alter Keiler carries 25 copper a level at least');
  assert.ok(lucky.items.includes('altehauer'), 'and always his tusk');
  assert.deepEqual(L.roll('boar', 3, () => 0.999).items, [], 'no luck, no items');
  assert.deepEqual(L.roll('nobody', 3), {copper: 0, items: []});
  const pack = L.newBag();
  for (let i = 0; i < L.STACK + 1; i++) {
    assert.ok(L.stow(pack, 'zahn'));
  }
  assert.deepEqual(
    pack.slice(0, 2),
    [
      ['zahn', L.STACK],
      ['zahn', 1],
    ],
    'a full stack starts a new one',
  );
  pack.fill(['pelz', L.STACK], 2);
  assert.ok(!L.stow(pack, 'altehauer') && !L.stow(pack, 'pelz'), 'a full bag takes no more');
  assert.equal(L.sell(pack, 0), L.ITEMS.zahn.price * L.STACK);
  assert.equal(pack[0], null);
  assert.equal(L.sell(pack, 0), 0, 'an empty slot fetches nothing');
  assert.deepEqual(L.bagFrom([['zahn', 3], ['gibtsnet', 1], ['pelz', -2], 'x', ['pelz', 99]]).slice(0, 5), [
    ['zahn', 3],
    null,
    null,
    null,
    ['pelz', L.STACK],
  ]);
  assert.equal(L.bagFrom(null).length, L.BAG_SLOTS);
  // a bag bought makes it longer, and it stays that long
  const grown = L.newBag();
  assert.ok(L.grow(grown, 'beutel'));
  assert.equal(grown.length, L.BAG_SLOTS + 4);
  grown[17] = ['zahn', 2];
  assert.deepEqual(L.bagFrom(JSON.parse(JSON.stringify(grown))), grown, 'a longer bag is kept as it was');
  while (L.grow(grown, 'beutel'));
  assert.equal(grown.length, L.BAG_MAX, 'no more than every bag bought');
  assert.equal(L.bagFrom(Array(99).fill(null)).length, L.BAG_MAX);
});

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

test('keys', async () => {
  // the keys: an action per key, a key per action, whatever is rebound
  const binds = await import('../../src/binds.js');
  assert.equal(binds.action('KeyW'), 'forward');
  assert.equal(binds.action('Digit4'), 'slot4');
  assert.equal(binds.codeOf({code: 'ShiftRight'}), 'Shift', 'both Shift keys are one');
  binds.bind('jump', 'KeyW');
  assert.deepEqual([binds.code('jump'), binds.code('forward')], ['KeyW', 'Space'], 'a taken key swaps');
  binds.bind('jump', 'Escape');
  assert.equal(binds.code('jump'), 'KeyW', 'Escape stays the way out');
  binds.bind('quests', 'KeyK');
  assert.deepEqual([binds.action('KeyK'), binds.action('KeyL')], ['quests', undefined]);
  assert.equal(new Set(binds.ACTIONS.map(([id]) => binds.code(id))).size, binds.ACTIONS.length, 'no key twice');
  binds.reset();
  assert.deepEqual([binds.code('jump'), binds.code('quests')], ['Space', 'KeyL']);
  assert.deepEqual(['Space', 'KeyF', 'Digit1', 'Shift'].map(binds.label), ['Leertaste', 'F', '1', 'Shift']);
});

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

test('stone', async () => {
  // the stone that brings the hero home: at the end of every bar, new or saved
  const SP = await import('../../src/spells.js');
  assert.deepEqual(SP.defaultBar(['bolt']).at(-1), ['skill', 'heim']);
  const savedBar = Array(SP.BAR_SIZE).fill(null);
  savedBar[0] = ['skill', 'attack'];
  savedBar[11] = ['item', 'heiltrank'];
  assert.deepEqual(SP.barFrom(savedBar, ['bolt'], () => true)[10], ['skill', 'heim'], 'a saved bar gets it in its last free slot');
  const stoned = SP.barFrom([['skill', 'heim']], ['bolt'], () => true);
  assert.equal(stoned.filter(s => s && s[1] === 'heim').length, 1, 'and only once');
  assert.ok(
    !SP.barFrom(Array(SP.BAR_SIZE).fill(['skill', 'attack']), ['bolt'], () => true).some(s => s[1] === 'heim'),
    'a full bar is left alone',
  );
});
