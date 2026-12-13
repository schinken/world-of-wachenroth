// The socket handles other players and chat. These messages affect the
// shared world or the local hero. Unknown IDs can be ignored.
export function createGameHandler(world, player, events) {
  function receive(msg, playerId) {
    switch (msg.t) {
      case 'buff':
        events.takeSpell(msg.spell, msg.name);
        return;
      case 'mobs':
        world.updateMobs(msg);
        return;
      case 'spawn':
        world.spawn(msg.mob);
        return;
      case 'item':
        world.updateItem(msg);
        return;
      case 'gathered': {
        const item = world.item(msg.item);
        if (item) {
          events.collect(item);
        }
        return;
      }
    }

    const m = world.mob(msg.mob);
    if (!m) {
      return;
    }
    switch (msg.t) {
      case 'mobcast':
        events.howl(m, msg.time);
        break;
      case 'mobhit':
        m.hp = msg.hp;
        if (msg.by === playerId) {
          // Our own hit already sounded when the hero swung.
          events.showDamage(m, msg.dmg, msg.crit, m.blow);
        } else {
          events.playHit(m, msg.crit);
        }
        break;
      case 'bite':
        if (msg.target !== playerId || player.dead) {
          events.showBite(m);
        } else if (msg.spell) {
          events.spellHit(m, msg.dmg, msg.spell);
        } else {
          events.hitMe(m, msg.dmg);
        }
        break;
      case 'kill':
        killed(m, msg.by === playerId || msg.with?.includes(playerId));
        break;
    }
  }

  function killed(m, credited) {
    // A movement update can report death before the credit message arrives.
    if (!m.dead) {
      m.deadFor = 0;
      m.model.fallen = 0;
    }
    if (credited) {
      events.die(m);
      return;
    }
    if (!m.dead) {
      events.playDeath(m);
    }
    Object.assign(m, {dead: true, state: 'dead', hp: 0});
    if (player.target === m) {
      player.auto = false;
    }
  }

  return receive;
}
