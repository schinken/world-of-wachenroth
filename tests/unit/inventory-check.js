import assert from 'node:assert/strict';
import {test} from 'node:test';
import {canDiscard, canLearn, discardStack, drinkPotion, equip, readScroll, swapBagSlots, unequip} from '../../src/game/inventory.js';
import {createPlayer} from '../../src/game/player.js';
import {advanceCombatTimers} from '../../src/game/recovery.js';
import {actionSlot, dropOnBar, placeSpell} from '../../src/spells.js';

test('bag moves and discard confirmation', () => {
  const bagOwner = createPlayer();
  const marked = ['zahn', 2];
  const other = ['zahn', 2];
  const questItem = ['diebesgut', 1];
  bagOwner.bag = [marked, other, questItem, null];
  assert.ok(canDiscard(marked));
  assert.ok(!canDiscard(questItem));
  assert.ok(!discardStack(bagOwner, questItem));
  swapBagSlots(bagOwner, 0, 1);
  assert.ok(discardStack(bagOwner, marked));
  assert.equal(bagOwner.bag[0], other, 'keep the identical stack now occupying the old slot');
  swapBagSlots(bagOwner, 0, 3);
  assert.ok(!discardStack(bagOwner, marked), 'a stale confirmation cannot remove another stack');
  assert.deepEqual(bagOwner.bag, [null, null, questItem, other]);
});

test('potions', () => {
  const hero = createPlayer();
  hero.hp = 10;
  hero.bag[0] = ['heiltrank', 2];
  hero.bag[1] = ['manatrank', 1];
  hero.dead = true;
  assert.equal(drinkPotion(hero, 'heiltrank').error, 'unavailable');
  hero.dead = false;
  drinkPotion(hero, 'heiltrank');
  assert.equal(hero.hp, 52);
  assert.equal(hero.bag[0][1], 1);
  assert.equal(hero.potionCd, 60);
  advanceCombatTimers(hero, 59);
  assert.equal(drinkPotion(hero, 'manatrank').error, 'unavailable');
  assert.deepEqual(hero.bag[1], ['manatrank', 1]);
  advanceCombatTimers(hero, 1);
  hero.mana = hero.maxMana - 1;
  drinkPotion(hero, 'manatrank');
  assert.equal(hero.mana, hero.maxMana);
  assert.equal(hero.bag[1], null);
  advanceCombatTimers(hero, 60);
  assert.equal(drinkPotion(hero, 'manatrank').error, 'missing');
  assert.equal(hero.potionCd, 0);
});

test('scrolls', () => {
  const learner = createPlayer();
  learner.bag[0] = ['rolle_heil', 2];
  assert.deepEqual(readScroll(learner, 'rolle_heil'), {error: 'level', level: 3});
  assert.ok(!canLearn(learner, 'rolle_heil'));
  learner.level = 5;
  assert.ok(canLearn(learner, 'rolle_heil'));
  assert.ok(!canLearn(learner, 'heiltrank'));
  assert.equal(readScroll(learner, 'rolle_flamme').error, 'missing');
  const learned = readScroll(learner, 'rolle_heil');
  assert.equal(learned.spell.id, 'heal');
  assert.equal(learned.slot, 4);
  assert.deepEqual(learner.bar[4], ['spell', 'heal']);
  assert.equal(readScroll(learner, 'rolle_heil').error, 'known');
  // known now: a shop click sells it again
  assert.ok(!canLearn(learner, 'rolle_heil'));
  assert.deepEqual(learner.bag[0], ['rolle_heil', 1]);
  learner.bar = learner.bar.map(s => s || ['item', 'heiltrank']);
  const full = structuredClone(learner.bar);
  learner.bag[1] = ['rolle_flamme', 1];
  assert.equal(readScroll(learner, 'rolle_flamme').slot, -1);
  assert.deepEqual(learner.bar, full);
  assert.deepEqual(learner.spells, ['bolt', 'heal', 'flame']);
  assert.equal(learner.bag[1], null);
});

test('action bar', () => {
  const shortcuts = createPlayer().bar;
  dropOnBar(shortcuts, {from: 'book', kind: 'spell', id: 'heal'}, 5);
  dropOnBar(shortcuts, {from: 'bag', id: 'heiltrank'}, 6);
  dropOnBar(shortcuts, {from: 'bar', slot: 5}, 6);
  assert.deepEqual(shortcuts[5], ['item', 'heiltrank']);
  assert.equal(actionSlot(shortcuts, 'spell', 'heal'), 6);
  assert.equal(placeSpell(shortcuts, 'heal'), 6, 'preserve an existing shortcut');
  assert.equal(shortcuts[4], null);
});

test('equipment', () => {
  const wearer = createPlayer();
  wearer.bag = [
    ['schwert', 1],
    ['knueppel', 1],
    ['zahn', 2],
  ];
  equip(wearer, 0);
  assert.deepEqual(wearer.bag[0], ['axt', 1]);
  assert.deepEqual([wearer.maxHp, wearer.maxMana], [155, 127]);
  assert.deepEqual([wearer.hp, wearer.mana], [105, 52], 'new gear does not heal');
  const equipped = structuredClone(wearer);
  assert.deepEqual(unequip(wearer, 'weapon', 1), {error: 'level', level: 2});
  assert.equal(unequip(wearer, 'weapon', 2).error, 'full');
  assert.equal(unequip(wearer, 'weapon').error, 'full');
  assert.deepEqual(wearer, equipped, 'failed moves leave gear and stats intact');
  wearer.hp = wearer.maxHp;
  wearer.mana = wearer.maxMana;
  unequip(wearer, 'weapon', 0);
  assert.equal(wearer.gear.weapon, 'axt');
  assert.deepEqual([wearer.hp, wearer.mana], [105, 52], 'swapping gear clamps both pools');
  wearer.bag.push(null, null);
  unequip(wearer, 'weapon', 4);
  assert.deepEqual(wearer.bag.slice(3), [null, ['axt', 1]], 'prefer the chosen empty slot');
  equip(wearer, 4);
  unequip(wearer, 'weapon', 2);
  assert.deepEqual(wearer.bag.slice(2), [['zahn', 2], ['axt', 1], null], 'fall back to the first free slot');
  assert.deepEqual(wearer.gear, {});
});
