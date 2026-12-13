import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServerWorld} from '../../src/multiplayer/world.js';

test('server world and offline fallback', () => {
  // Small stand-ins for the scene so switching worlds can run without WebGL.
  const removed = [];
  const model = () => ({
    visible: true,
    removeFromParent() {
      removed.push(this);
    },
    position: {
      set(...coords) {
        this.coords = coords;
      },
    },
  });
  const plate = () => ({
    remove() {
      removed.push(this);
    },
  });
  const beast = kind => ({kind, model: {root: model()}, plate: plate()});
  const makeItem = (what, x, y) => ({what, x, y, model: model(), plate: plate()});
  const local = beast('boar');
  const sword = makeItem('sword', 1, 2);
  const herb = makeItem('kraut', 3, 4);
  const mobs = [local];
  const items = [herb, sword];
  let target;
  let aggro = 0;
  const world = createServerWorld(mobs, items, {
    beast,
    makeItem,
    spawn: m => (m.model.root.visible = true),
    place: (plate, at) => (plate.at = at),
    label: m => (m.plate.level = m.level),
    track: (m, ...pos) => m.snaps.push(pos),
    groundAt: () => 6,
    deselect(m) {
      if (m === target) target = null;
    },
    aggro: () => aggro++,
  });

  const boar = {kind: 'boar', id: 1, x: 2, y: 3, face: 0, hp: 0, maxHp: 120, level: 2, state: 'dead'};
  const snapshot = {mobs: [boar], items: [{id: 1, what: 'kraut', x: 7, y: 8, away: true}]};
  world.enter(snapshot);
  assert.equal(local.model.root.visible, false);
  assert.equal(herb.model.visible, false);
  assert.deepEqual(items, [sword, world.item(1)]);
  assert.equal(world.item(1).away, Infinity);
  world.updateItem({id: 1, x: 8, y: 9, away: false});
  assert.deepEqual(items[1].model.position.coords, [8, 6, 9]);
  assert.equal(items[1].away, 0);

  const m = world.mob(1);
  assert.equal(m.model.fallen, 1);
  assert.equal(m.maxHp, 120);
  target = m;
  world.spawn({...boar, hp: 120, state: 'idle'});
  assert.equal(mobs.length, 1);
  assert.equal(mobs[0], m, 'respawn reuses the existing model');
  assert.equal(target, null);
  assert.equal(m.dead, false);
  assert.equal(m.snaps.length, 1);
  const tick = [1, 5, 6, 0.1, 4, 110, 'fight', 7];
  world.updateMobs({list: [tick, [99]]});
  world.updateMobs({list: [tick]});
  assert.equal(aggro, 1, 'sound only on entering combat');
  assert.deepEqual(m.snaps.at(-1), [5, 6, 0.1, 4]);
  assert.deepEqual([m.hp, m.tag], [110, 7]);
  target = m;
  world.updateMobs({list: [], out: [1, 99]});
  assert.equal(target, null);
  assert.equal(m.model.root.visible, false);
  world.updateMobs({list: [tick]});
  assert.equal(m.out, false);

  world.enter(snapshot);
  assert.notEqual(world.mob(1), m, 'a new welcome replaces the previous server objects');
  assert.equal(removed.length, 4);
  world.leave();
  assert.equal(removed.length, 8);
  assert.equal(world.mob(1), undefined);
  assert.equal(world.item(1), undefined);
  assert.deepEqual(mobs, [local]);
  assert.ok(local.model.root.visible);
  assert.deepEqual(items, [herb, sword]);
});
