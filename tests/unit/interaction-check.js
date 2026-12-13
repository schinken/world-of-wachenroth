import assert from 'node:assert/strict';
import {test} from 'node:test';
import {nearestInteraction} from '../../src/game/interaction.js';
import {createPlayer} from '../../src/game/player.js';

test('nearby interactions', () => {
  const player = createPlayer();
  player.x = player.y = 0;
  const npc = {x: 4, y: 0};
  const herb = {x: 0, y: 4, what: 'kraut'};
  const beast = {x: -4, y: 0, dead: true, loot: {copper: 1}};
  const ride = {x: 0, y: -4};
  const scene = {npcs: [npc], items: [herb], mobs: [beast], rides: [ride]};
  const nearest = () => nearestInteraction(player, scene);

  // Equal distances prefer villagers, then gathering, loot and finally rides.
  assert.deepEqual(nearest(), {action: 'talk', target: npc});
  npc.x = 7;
  assert.deepEqual(nearest(), {action: 'gather', target: herb});
  herb.away = 1;
  assert.deepEqual(nearest(), {action: 'loot', target: beast});
  beast.out = true;
  assert.deepEqual(nearest(), {action: 'mount', target: ride});

  // A visible quest prop is not necessarily ready to pick up.
  scene.items.push({what: 'maibaum', x: 1, y: 0});
  scene.mobs.push({...beast, out: false, dead: false}, {...beast, out: false, loot: null});
  ride.y = -5;
  assert.equal(nearest().target, npc);
  npc.x = 7.01;
  assert.equal(nearest(), null);
  beast.out = false;
  beast.x = -6;
  assert.equal(nearest().target, beast);
});
