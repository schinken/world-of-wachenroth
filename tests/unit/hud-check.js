import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlayer} from '../../src/game/player.js';
import {drawPlayerHud, drawWorldHud} from '../../src/rendering/hud-update.js';
import {spell} from '../../src/spells.js';

test('HUD, nameplates and minimap', () => {
  const hero = createPlayer();
  const shown = {};
  const hud = {
    frame: (id, frame) => (shown[id] = frame),
    xp: (xp, need, level) => (shown.xp = [xp, need, level]),
    actions: slots => (shown.bar = slots),
    freeSlots: count => (shown.free = count),
    buffs: list => (shown.buffs = list),
    cast: cast => (shown.cast = cast),
  };

  hero.bag[0] = ['heiltrank', 2];
  hero.buffs.might = 25;
  hero.cast = {label: 'Angeln', t: 1, total: 2.5};
  drawPlayerHud(hud, hero, 'Schwallclub');
  assert.equal(shown.unit.guild, 'Schwallclub');
  assert.equal(shown.target, null);
  assert.equal(shown.free, hero.bag.length - 1);
  assert.equal(shown.bar[8].count, 2);
  assert.deepEqual(shown.buffs, [{name: spell('might').name, icon: spell('might').icon, left: 25}]);
  hero.cast.t = 2;
  assert.equal(shown.cast.t, 1, 'keep the progress that the player actually saw');

  hero.cast = null;
  hero.target = {name: 'Berta', poi: 'player', player: true, level: 7, x: 15, y: 0};
  drawPlayerHud(hud, hero, '');
  assert.equal(shown.cast, null);
  assert.deepEqual([shown.target.level, shown.target.hp, shown.target.hostile], [7, 100, false]);
  hero.target = {kind: 'boar', level: 4, elite: true, hp: 18, maxHp: 120, x: 15, y: 0};
  drawPlayerHud(hud, hero, '');
  assert.deepEqual([shown.target.hp, shown.target.maxHp, shown.target.elite, shown.target.hostile], [18, 120, true, true]);
  const plates = new Map();
  const worldHud = {
    place: (plate, at, state) => plates.set(plate, {at, ...state}),
    minimap: (x, y, face, pins) => (shown.pins = pins),
  };
  const project = (x, y, height) => [x, y, height];
  const flo = {id: 'flo', plate: 'flo', x: 5, y: 0, model: {height: 2}};
  const mob = {plate: 'mob', x: 44, y: 0, model: {height: 2}, hp: 25, maxHp: 50, elite: true, tag: 2};
  const item = (what, x, visible = true) => ({plate: what, what, x, y: 0, model: {visible}});
  const world = {
    npcs: [flo],
    mobs: [mob],
    items: [item('kraut', 24), item('pilz', 90), item('carp', 100), item('sheaf', 2, false)],
    players: [{snaps: []}, {x: 4, y: 6, snaps: [{}]}],
    playerId: 1,
  };
  hero.target = mob;
  drawWorldHud(worldHud, hero, project, world);
  assert.deepEqual(plates.get('mob'), {at: [44, 0, 3.6], selected: true, hp: 0.5, tapped: true});
  assert.deepEqual(plates.get('kraut').at, [24, 0, 1.6]);
  assert.equal(plates.get('carp').at, null);
  assert.equal(plates.get('sheaf').at, null);
  assert.deepEqual(
    shown.pins.map(p => p.mark),
    ['kraut', 'item', 'take', 'player'],
  );
  assert.equal(plates.get('flo').mark, shown.pins[2].mark);

  hero.log.active.welcome = 0;
  world.npcs.push({...flo, id: 'metzger', plate: 'metzger', x: 70});
  mob.out = true;
  world.items[0].model.visible = false;
  drawWorldHud(worldHud, hero, project, world);
  assert.equal(plates.get('mob').at, null);
  assert.equal(plates.get('kraut').at, null);
  assert.equal(plates.get('flo').mark, '');
  assert.equal(plates.get('metzger').at, null, 'the plate is out of range but the quest stays on the map');
  assert.deepEqual(
    shown.pins.map(p => p.mark),
    ['item', '', 'ready', 'player'],
  );
});
