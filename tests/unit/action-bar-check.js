import assert from 'node:assert/strict';
import {test} from 'node:test';
import {actionBarState} from '../../src/game/action-bar.js';
import {GLOBAL_COOLDOWN, HEAVY, reach} from '../../src/game/combat.js';
import {createPlayer} from '../../src/game/player.js';

test('action bar state', () => {
  const hero = createPlayer();
  const initial = actionBarState(hero);
  assert.equal(initial[0].ok, false);
  assert.equal(initial[2].ok, false);
  assert.equal(initial[3].ok, false);
  assert.equal(initial[4], null);
  assert.equal(initial[8].count, 0);

  const boar = {x: 0, y: 0, size: 0.8};
  boar.x = reach(boar);
  Object.assign(hero, {target: boar, auto: true, rage: HEAVY.rage, gcd: 1, strikeCd: 2, potionCd: 12});
  hero.hp--;
  hero.bag[0] = ['heiltrank', 2];
  hero.bag[1] = ['heiltrank', 3];
  hero.spells.push('heal');
  hero.bar[4] = ['spell', 'heal'];
  const before = structuredClone(hero);
  const [attack, heavy, bandage, bolt, heal, , , , potion] = actionBarState(hero);
  assert.deepEqual(hero, before, 'reading the action bar leaves gameplay unchanged');
  assert.deepEqual([attack.active, attack.ok, attack.far], [true, true, false]);
  assert.deepEqual([heavy.ok, heavy.far, heavy.left], [true, false, 2]);
  assert.ok(bandage.ok);
  assert.deepEqual([bolt.ok, bolt.left], [true, 1]);
  assert.deepEqual([heal.ok, heal.total], [true, GLOBAL_COOLDOWN]);
  assert.deepEqual([potion.count, potion.left], [5, 12]);

  boar.x = 50;
  hero.mana = hero.rage = 0;
  const far = actionBarState(hero);
  assert.ok(far[0].far && far[1].far && far[3].far);
  assert.ok(!far[1].ok && !far[3].ok && far[3].mana);
  assert.equal(far[4].far, false, 'a friendly spell on the hero ignores distance to the beast');
  hero.target = {player: true, poi: 'player', x: 50, y: 0};
  hero.cast = {home: true};
  const friendly = actionBarState(hero);
  assert.ok(friendly[4].far);
  assert.equal(friendly[0].ok, false);
  assert.ok(friendly[11].active);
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
