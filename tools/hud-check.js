import assert from 'node:assert/strict';
import {createPlayer} from '../src/game/player.js';
import {drawPlayerHud} from '../src/rendering/hud-update.js';
import {spell} from '../src/spells.js';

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
console.log('player and target HUD ok');
