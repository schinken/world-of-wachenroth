import {beastStats} from '../data/beasts.js';

// Keep the arrays used by rendering and targeting stable across reconnects.
// Only server objects have IDs. Local models stay in the scene while hidden.
export function createServerWorld(mobs, items, scene) {
  const localMobs = [...mobs];
  const localItems = [...items];
  const byMobId = new Map();
  const byItemId = new Map();

  function clear() {
    for (const index of [byMobId, byItemId]) {
      for (const entity of index.values()) {
        (entity.model.root || entity.model).removeFromParent();
        entity.plate.remove();
      }
      index.clear();
    }
  }

  function enter(snapshot) {
    clear();
    mobs.length = 0;
    for (const m of localMobs) {
      m.model.root.visible = false;
      scene.place(m.plate, null);
    }
    snapshot.mobs.forEach(spawn);

    items.length = 0;
    for (const item of localItems) {
      // The quest sword belongs to the individual hero, even online.
      if (item.what === 'sword') {
        items.push(item);
      } else {
        item.model.visible = false;
        scene.place(item.plate, null);
      }
    }
    for (const {id, what, x, y, away} of snapshot.items) {
      const item = scene.makeItem(what, x, y);
      item.id = id;
      item.away = away ? Infinity : 0;
      byItemId.set(id, item);
      items.push(item);
    }
  }

  function leave() {
    clear();
    mobs.splice(0, mobs.length, ...localMobs);
    items.splice(0, items.length, ...localItems);
    localMobs.forEach(scene.spawn);
  }

  function spawn(o) {
    let m = byMobId.get(o.id);
    if (!m) {
      m = scene.beast(o.kind);
      m.id = o.id;
      byMobId.set(o.id, m);
      mobs.push(m);
    }
    scene.deselect(m);
    const dead = o.state === 'dead';
    Object.assign(m, beastStats(o.kind, o.level), {level: o.level, maxHp: o.maxHp, hp: o.hp, state: o.state, tag: o.tag});
    Object.assign(m, {x: o.x, y: o.y, face: o.face, speed: 0, dead, deadFor: dead ? 10 : 0, snaps: []});
    m.model.fallen = dead ? 1 : 0;
    scene.track(m, o.x, o.y, o.face, 0);
    scene.label(m);
  }

  function updateMobs({list, out = []}) {
    for (const [id, x, y, face, speed, hp, state, tag] of list) {
      const m = byMobId.get(id);
      if (!m) {
        continue;
      }
      m.out = false;
      scene.track(m, x, y, face, speed);
      const dead = state === 'dead';
      if (dead !== m.dead) {
        m.deadFor = 0;
        m.model.fallen = 0;
      }
      if (state === 'fight' && m.state !== 'fight') {
        scene.aggro(m, x, y);
      }
      Object.assign(m, {hp, state, tag, dead});
      if (!dead) {
        m.loot = null;
      }
    }
    // Outside the server's view until a later update brings it back.
    for (const id of out) {
      const m = byMobId.get(id);
      if (m) {
        m.out = true;
        m.model.root.visible = false;
        scene.deselect(m);
      }
    }
  }

  function updateItem({id, away, x, y}) {
    const item = byItemId.get(id);
    if (!item) {
      return;
    }
    item.away = away ? Infinity : 0;
    if (x !== undefined) {
      item.x = x;
      item.y = y;
      item.model.position.set(x, scene.groundAt(x, y), y);
    }
  }

  return {enter, leave, spawn, updateMobs, updateItem, mob: id => byMobId.get(id), item: id => byItemId.get(id)};
}
