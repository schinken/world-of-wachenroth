// Hero state and saves, without a renderer or a server.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {awardExperience, killExperience} from '../../src/game/progression.js';
import {advanceCombatTimers} from '../../src/game/recovery.js';
import {heroSave, playerFromSave, restorePlayer} from '../../src/game/persistence.js';
import {createPlayer, playerStats, spellDamage, updatePools, weaponDamage} from '../../src/game/player.js';

const legacy = {level: 8, xp: 40, x: 1250, y: 1300, log: {done: ['welcome', 'retired'], active: {boars: 3}}};

const initial = structuredClone(createPlayer());

test('hero restoration and starting position', () => {
  const first = createPlayer();
  const next = createPlayer();
  first.bag[0] = ['zahn', 2];
  first.gear.weapon = 'schwert';
  first.spells.push('heal');
  first.bar[0][1] = 'heim';
  first.tips.seen.push('start');
  first.log.active.boars = 2;
  first.buffs.might = 30;
  first.cds.bolt = 4;
  assert.deepEqual(next, initial, 'heroes do not share mutable state');
  assert.equal(next.gear.weapon, 'axt');
  assert.deepEqual(next.spells, ['bolt']);
  assert.deepEqual(next.bar[0], ['skill', 'attack']);
  assert.equal(next.bag[0], null);

  // Runtime objects can contain cycles. Only the persistent fields belong in a save.
  first.model = {owner: first};
  first.target = first;
  const saved = heroSave(first);
  assert.deepEqual(Object.keys(saved).sort(), 'bag bar copper gear level log name spells tips x xp y'.split(' '));
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), saved);
  const restored = playerFromSave(JSON.parse(JSON.stringify(saved)), 'Berta');
  assert.deepEqual(heroSave(restored), {...saved, name: 'Berta'});
  assert.deepEqual(restored.buffs, {});
  assert.equal(restored.target, null);
  assert.deepEqual(playerFromSave(null, 'Arni'), {...initial, name: 'Arni'});

  // An older realm can send a hero without a name, gear, tips or action bar.
  const live = createPlayer();
  const model = {owner: live};
  live.model = model;
  const village = {
    npcs: [{id: 'flo', x: 10, y: 20}],
    freeSpot(x, y, radius) {
      assert.deepEqual([x, y, radius], [16, 24, 0.7]);
      return [17, 25];
    },
  };
  for (const data of [null, {...legacy, x: undefined}, {...legacy, y: NaN}]) {
    restorePlayer(live, data, 'Arni', village);
    assert.deepEqual([live.x, live.y], [17, 25]);
    assert.equal(live.face, Math.atan2(-7, -5));
    assert.equal(live.heading, live.face);
    assert.equal(live.level, data ? 8 : 1);
  }
  restorePlayer(live, {...legacy, x: 0}, 'Berta', village);
  assert.deepEqual([live.name, live.x, live.y, live.heading], ['Berta', 0, 1300, 0]);
  assert.equal(live.model, model);
});

test('player state, stats and saves', () => {
  const old = playerFromSave(legacy, 'Arni');
  assert.equal(old.name, 'Arni');
  assert.deepEqual(old.gear, {weapon: 'axt'});
  assert.deepEqual(old.bar, initial.bar);
  assert.deepEqual(old.log, {done: ['welcome'], active: {boars: 3}});
  assert.deepEqual(playerFromSave({...legacy, gear: {}}, 'Arni').gear, {}, 'deliberately unequipped');

  const reward = {...legacy, log: {done: ['schwert']}};
  assert.equal(playerFromSave(reward, 'Arni').gear.weapon, 'schwert');
  const carried = playerFromSave({...reward, bag: [['schwert', 1]]}, 'Arni');
  assert.equal(carried.gear.weapon, 'axt', 'a sword in the bag is not granted twice');
  assert.deepEqual(carried.bag[0], ['schwert', 1]);

  const stale = playerFromSave(
    {
      ...legacy,
      copper: -1,
      spells: ['heal', 'retired'],
      bar: [
        ['spell', 'heal'],
        ['spell', 'retired'],
      ],
      tips: {off: true, seen: ['start', 'retired']},
    },
    'Arni',
  );
  assert.equal(stale.copper, 0);
  assert.deepEqual(stale.spells, ['bolt', 'heal']);
  assert.deepEqual(stale.bar.slice(0, 2), [['spell', 'heal'], null]);
  assert.deepEqual(stale.tips, {off: true, seen: ['start']});

  // Level 8, plus the old quest reward and two temporary buffs.
  const fighter = playerFromSave(reward, 'Arni');
  assert.deepEqual([fighter.hp, fighter.mana], [330, 211]);
  fighter.buffs = {might: 30, stone: 10};
  assert.equal(playerStats(fighter).armor, 60);
  assert.deepEqual(weaponDamage(fighter), [59, 77]);
  assert.deepEqual(spellDamage(fighter), [36, 50]);
  fighter.gear.weapon = 'axt';
  updatePools(fighter);
  assert.deepEqual([fighter.hp, fighter.mana], [280, 136], 'removing gear clamps both pools');
  fighter.gear.weapon = 'schwert';
  updatePools(fighter);
  assert.deepEqual([fighter.hp, fighter.mana], [280, 136], 'equipping gear does not heal');
  assert.deepEqual([fighter.maxHp, fighter.maxMana], [330, 211]);
});

test('damaged saves keep usable progress and start with finite stats', () => {
  for (const data of [{}, {level: 0, xp: -1}, {level: '8', xp: '40'}]) {
    const hero = playerFromSave(data, 'Arni');
    assert.deepEqual([hero.level, hero.xp, hero.hp, hero.mana], [1, 0, initial.hp, initial.mana]);
  }
  const hero = playerFromSave({...legacy, log: {done: {}, active: {boars: 3, wolves: 'bad'}}}, 'Arni');
  assert.deepEqual(hero.log, {done: [], active: {boars: 3, wolves: 0}});
  assert.equal(hero.level, 8);
  assert.equal(hero.xp, 40);
});

test('only string IDs from the catalogs survive in saved bags, shortcuts and tips', () => {
  const hero = playerFromSave(
    {
      ...legacy,
      bag: [
        ['constructor', 1],
        [['zahn'], 1],
        ['zahn', 2],
      ],
      bar: [
        ['item', ['zahn']],
        ['item', 'zahn'],
      ],
      tips: {seen: [['start'], 'start']},
    },
    'Arni',
  );
  assert.deepEqual(hero.bag.slice(0, 3), [null, null, ['zahn', 2]]);
  assert.deepEqual(hero.bar.slice(0, 2), [null, ['item', 'zahn']]);
  assert.deepEqual(hero.tips.seen, ['start']);
});

test('progression', () => {
  // Quest and combat rewards use the same level thresholds and cap.
  const hero = createPlayer();
  hero.hp = hero.mana = 1;
  const levels = [];
  const onLevel = level => levels.push([level, hero.xp, hero.hp, hero.mana]);
  awardExperience(hero, 451, onLevel);
  assert.deepEqual(levels, [
    [2, 301, 130, 64],
    [3, 1, 155, 76],
  ]);
  hero.level = 19;
  awardExperience(hero, 6000, onLevel);
  assert.equal(hero.level, 20);
  assert.equal(hero.xp, 3151, 'keep excess experience at the cap');
  assert.equal(levels.length, 3);
  assert.equal(killExperience(hero, {level: 15, boss: true}), 0);
  assert.equal(killExperience(hero, {level: 16}), 212);
  assert.equal(killExperience(hero, {level: 16, elite: true}), 636);
  assert.equal(killExperience(hero, {level: 16, elite: true, boss: true}), 1696);
});

test('cooldowns and recovery', () => {
  // A buff that expires halfway through a tick heals only for its remaining time.
  const wounded = {...createPlayer(), hp: 10, mana: 0, rage: 3, calm: 4, buffs: {regen: 0.5}};
  advanceCombatTimers(wounded, 1);
  assert.deepEqual(wounded.buffs, {});
  assert.equal(wounded.hp, 12.1);
  assert.equal(wounded.mana, 0.624);
  assert.equal(wounded.rage, 3, 'still in combat at five seconds');
  wounded.heal = 2;
  advanceCombatTimers(wounded, 1);
  assert.equal(wounded.heal, 0);
  assert.equal(wounded.hp, 19.35, 'last bandage healing plus rest');
  assert.equal(wounded.mana, 2.704);
  assert.equal(wounded.rage, 0);
  advanceCombatTimers(wounded, 30);
  assert.equal(wounded.hp, wounded.maxHp);
  assert.equal(wounded.mana, wounded.maxMana);

  const dead = {...createPlayer(), dead: true, hp: 0, mana: 0, heal: 5, buffs: {regen: 1}, cds: {bolt: 3}, potionCd: 4};
  advanceCombatTimers(dead, 2);
  assert.deepEqual(dead.buffs, {});
  assert.deepEqual([dead.hp, dead.mana, dead.heal], [0, 0, 5]);
  assert.deepEqual([dead.cds.bolt, dead.potionCd], [1, 2]);
});
