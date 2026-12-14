// Combat rules without a scene, sound or a server.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceCast, applyFriendlySpell, beginSpell, chainTargets, releaseSpell, spellHitDamage} from '../../src/game/casting.js';
import {SPELLS, spell} from '../../src/spells.js';
import {ITEMS} from '../../src/data/items.js';
import {hitBeast, hitPlayer, meleeDamage, nearestTarget, retaliate, revive, startAutoSwing, startHeavyBlow} from '../../src/game/combat.js';
import {createPlayer, spellDamage} from '../../src/game/player.js';
import {advanceCombatTimers, startBandage} from '../../src/game/recovery.js';

test('retaliation keeps the selected enemy and leaves riders in control', () => {
  const hero = createPlayer();
  const attacker = {kind: 'boar'};
  const other = {kind: 'wolf'};
  const select = target => (hero.target = target);
  select(other);
  retaliate(hero, attacker, select);
  assert.equal(hero.target, other);
  assert.equal(hero.auto, false);
  other.dead = true;
  hero.mount = {};
  retaliate(hero, attacker, select);
  assert.equal(hero.target, other);
  assert.equal(hero.auto, false);
  hero.mount = null;
  retaliate(hero, attacker, select);
  assert.equal(hero.target, attacker);
  assert.equal(hero.auto, true);
});

test('combat', () => {
  const fighter = createPlayer();
  const boar = {x: 0, y: 5, size: 0.4, level: 1};
  const behind = {...boar, y: -3};
  const beasts = [behind, boar, {...boar, y: 1, dead: true}, {...boar, y: 2, out: true}];
  assert.equal(nearestTarget(fighter, beasts, 0), boar);
  assert.equal(nearestTarget(fighter, beasts, Math.PI), behind);
  assert.equal(nearestTarget(fighter, [{...boar, y: 41}], 0), null);
  assert.equal(startHeavyBlow(fighter), 'target');
  fighter.target = boar;
  assert.equal(nearestTarget(fighter, beasts, 0), behind);
  assert.equal(startHeavyBlow(fighter), 'rage');
  fighter.rage = 20;
  assert.equal(startHeavyBlow(fighter), 'range');
  assert.deepEqual([fighter.rage, fighter.gcd, fighter.strikeCd], [20, 0, 0]);
  fighter.y = 1;
  assert.equal(startHeavyBlow(fighter), null, 'the edge of melee range counts');
  assert.deepEqual([fighter.rage, fighter.gcd, fighter.strikeCd], [0, 1.5, 4]);
  assert.equal(startHeavyBlow(fighter), 'cooldown');
  assert.equal(startAutoSwing(fighter), true, 'auto attacks have a separate timer');
  assert.deepEqual([fighter.rage, fighter.swing], [9, 2.2]);
  assert.equal(startAutoSwing(fighter), false);
  fighter.swing = 0;
  fighter.rage = 98;
  assert.equal(startAutoSwing(fighter), true);
  assert.equal(fighter.rage, 100);
  assert.equal(
    meleeDamage(fighter, false, () => 0),
    11,
  );
  assert.equal(
    meleeDamage(fighter, true, () => 0.999),
    32,
  );

  const local = {...boar, hp: 100, state: 'idle'};
  const online = {...local, id: 1};
  assert.equal(hitBeast(fighter, {...local, state: 'home'}, 20), null);
  assert.equal(hitBeast(fighter, {...local, dead: true}, 20), null);
  assert.equal(fighter.calm, 99);
  assert.deepEqual(
    hitBeast(fighter, online, 20, () => 0.09),
    {amount: 40, crit: true},
  );
  assert.equal(online.hp, 100, 'wait for server confirmation');
  assert.equal(fighter.calm, 0);
  assert.deepEqual(
    hitBeast(fighter, local, 20, () => 0.1),
    {amount: 20, crit: false},
  );
  assert.deepEqual([local.hp, local.state], [80, 'fight']);

  const defender = createPlayer();
  defender.buffs.stone = 10;
  defender.cast = {spell: 'bolt'};
  assert.equal(hitPlayer(defender, boar, 20), 10);
  assert.deepEqual([defender.hp, defender.rage, defender.calm, defender.cast], [95, 5, 0, null]);
  defender.cast = {item: {}};
  assert.equal(hitPlayer(defender, boar, 1), 1);
  assert.equal(defender.cast, null);
  hitPlayer(defender, boar, 500);
  assert.deepEqual([defender.dead, defender.hp], [true, 0]);
  assert.equal(startBandage(defender), false);
  revive(defender);
  assert.deepEqual([defender.dead, defender.hp, defender.rage], [false, 63, 0]);
  assert.ok(startBandage(defender));
  advanceCombatTimers(defender, 3);
  assert.deepEqual([defender.hp, defender.heal, defender.bandageCd], [84, 21, 37]);
  assert.equal(startBandage(defender), false);

  const caster = createPlayer();
  const bolt = spell('bolt');
  const enemy = {...boar, x: 30, y: 0};
  const selectEnemy = () => {
    caster.target = enemy;
  };
  assert.equal(beginSpell(caster, 'heal', selectEnemy).error, 'unknown');
  caster.mana = 14;
  assert.equal(beginSpell(caster, 'bolt', selectEnemy).error, 'mana');
  assert.equal(caster.target, null, 'a failed mana check should not change selection');
  caster.mana = 15;
  assert.equal(beginSpell(caster, 'bolt').error, 'target');
  assert.equal(beginSpell(caster, 'bolt', selectEnemy).target, enemy);
  assert.equal(caster.face, Math.PI / 2);
  assert.equal(caster.cast.at, enemy);
  assert.equal(caster.mana, 15);
  assert.equal(beginSpell(caster, 'bolt', selectEnemy).error, 'cooldown');
  assert.equal(advanceCast(caster, 1), null);
  caster.target = behind;
  assert.equal(advanceCast(caster, 0.5).at, enemy, 'finish on the original target');
  assert.equal(advanceCast(caster, 1), null, 'finish only once');
  enemy.x = 35.1;
  assert.equal(releaseSpell(caster, bolt, enemy), 'lost');
  assert.deepEqual([caster.mana, caster.gcd, caster.cds.bolt], [15, 0, undefined]);
  enemy.x = 35;
  assert.equal(releaseSpell(caster, bolt, enemy), null);
  assert.deepEqual([caster.mana, caster.gcd, caster.cds.bolt], [0, 1.5, 6]);

  const healer = createPlayer();
  healer.spells.push('heal');
  const ally = {player: true, poi: 'player', id: 2, x: 41, y: 0};
  healer.target = ally;
  assert.equal(beginSpell(healer, 'heal').error, 'range', 'do not redirect a distant ally’s heal to self');
  ally.x = 40;
  assert.equal(beginSpell(healer, 'heal').target, ally);
  assert.equal(releaseSpell(healer, spell('heal'), ally, new Map()), 'lost');
  assert.equal(healer.mana, healer.maxMana);
  assert.equal(advanceCast(healer, 2.1).at, ally);
  healer.target = enemy;
  assert.equal(beginSpell(healer, 'heal').target, null, 'targeting a beast heals self');

  const recipient = createPlayer();
  recipient.hp = 100;
  assert.equal(applyFriendlySpell(recipient, spell('heal')).healing, 37, 'show the rolled heal even at the health cap');
  assert.equal(recipient.hp, 105);
  recipient.buffs.might = 2;
  applyFriendlySpell(recipient, spell('might'));
  assert.equal(recipient.buffs.might, 60);
  assert.equal(
    meleeDamage(recipient, false, () => 0),
    17,
  );
  recipient.dead = true;
  assert.equal(applyFriendlySpell(recipient, spell('stone')), null);
  assert.equal(recipient.buffs.stone, undefined);

  const chain = spell('chain');
  const nearby = [boar, {...boar, x: 10}, {...boar, x: 5}, {...boar, x: 1, dead: true}, {...boar, x: 2}, {...boar, x: 9}];
  assert.deepEqual(
    chainTargets(nearby, boar, chain.jumps).map(m => m.x),
    [2, 5],
  );
  assert.deepEqual(
    chainTargets(nearby, boar, 5).map(m => m.x),
    [2, 5, 9],
  );
  assert.deepEqual(
    [0, 1, 2].map(jump => spellHitDamage(caster, chain, jump, () => 0)),
    [13, 8, 7],
  );
  assert.equal(
    spellHitDamage(caster, bolt, 0, () => 0),
    15,
  );
});

test('a critical spell with the most intelligence stays under the server hit cap', () => {
  const best = {};
  Object.values(ITEMS)
    .filter(item => item.int)
    .forEach(item => (best[item.slot] = Math.max(best[item.slot] || 0, item.int)));
  const int = Object.values(best).reduce((a, b) => a + b, 0);
  const hero = createPlayer();
  for (hero.level = 1; hero.level <= 20; hero.level++) {
    // server/src/world/commands.rs on_hit
    const cap = 5.5 * (12 + 4 * hero.level) + 70;
    for (const sp of SPELLS.filter(s => s.hit)) {
      const hit = 2 * (spellDamage(hero, {int})[1] * sp.hit + 4);
      assert.ok(hit <= cap, `${sp.id} at level ${hero.level}: ${hit} > ${cap}`);
    }
  }
});
