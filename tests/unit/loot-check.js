import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BEASTS} from '../../src/data/beasts.js';
import {DROPS, STRAY} from '../../src/data/drops.js';
import {SPELLS} from '../../src/data/spells.js';
import * as L from '../../src/loot.js';

test('drops, shops and recipes reference known items', () => {
  function checkItem(id) {
    assert.ok(Object.hasOwn(L.ITEMS, id), 'Unknown item ' + id);
  }

  for (const [kind, drop] of Object.entries(DROPS)) {
    assert.ok(Object.hasOwn(BEASTS, kind), 'Unknown beast ' + kind);
    for (const [id] of drop.items) checkItem(id);
    for (const id of drop.one || []) checkItem(id);
  }
  for (const [id] of STRAY) checkItem(id);
  for (const beast of Object.values(BEASTS)) {
    if (beast.questDrop) checkItem(beast.questDrop[0]);
  }
  for (const stock of Object.values(L.SHOPS)) {
    for (const id of stock) checkItem(id);
  }
  for (const recipe of L.RECIPES) {
    checkItem(recipe.make);
    for (const [id] of recipe.needs) checkItem(id);
  }
});

test('each spell after Blitzschlag has a matching scroll', () => {
  const scrolls = Object.values(L.ITEMS).filter(item => item.kind === 'scroll');
  const learned = SPELLS.map(spell => spell.id).filter(id => id !== 'bolt');
  assert.deepEqual(scrolls.map(item => item.spell).sort(), learned.sort());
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
