import {HEAVY, nearestTarget} from '../game/combat.js';
import {wantsItem} from '../game/gathering.js';
import {nearestInteraction} from '../game/interaction.js';
import * as hud from '../hud.js';
import * as vehicles from '../vehicles/vehicles.js';

// Mouse, Tab and the interaction key share one target and the same actions.
export function createTargeting(me, {npcs, mobs, items, players, view, pick}, {actionKey, attack, gather, loot, talk, mount, dismount}) {
  // whether this session has heard how fighting works
  let taught = false;

  /**
   * Picks a target, or none.
   * @param {?Object} o
   */
  function select(o) {
    if (me.target !== o) {
      me.auto = false;
      me.chase = false;
    }
    me.target = o;
    if (o && !o.poi && !taught) {
      taught = true;
      const attackKey = actionKey('skill', 'attack');
      const bolt = actionKey('spell', 'bolt');
      const heavy = actionKey('skill', 'heavy');
      const bandage = actionKey('skill', 'bandage');
      hud.log(
        [
          `Kampf: Rechtsklick auf den Gegner${attackKey ? ' oder ' + attackKey : ''}, dann läuft dein Held hin und schlägt von selbst zu.`,
          bolt && `${bolt}: Blitzschlag aus der Ferne.`,
          heavy && `${heavy}: Wuchtschlag, wenn du ${HEAVY.rage} Wut hast.`,
          bandage && `${bandage}: Verband.`,
        ]
          .filter(Boolean)
          .join(' '),
        'quest',
      );
    }
  }

  /** Targets the nearest living beast in front, as Tab does. */
  function targetNearest() {
    const best = nearestTarget(me, mobs, view.yaw);
    if (best) {
      select(best);
    }
  }

  /**
   * Select or interact with the object under the pointer.
   * @param {number} x
   * @param {number} y
   * @param {boolean} right Right click acts at once: attack, talk, gather.
   */
  function click(x, y, right) {
    const owner = pick(x, y, [
      ...npcs,
      ...players.values(),
      ...mobs.filter(m => !m.dead || m.loot),
      ...items.filter(i => !i.away && wantsItem(me.log, i.what)),
    ]);
    if (!owner) {
      if (!right) {
        select(null);
      }
      return;
    }
    if (owner.what) {
      gather(owner);
      return;
    }
    if (owner.player) {
      select(owner);
      return;
    }
    if (owner.dead) {
      loot(owner);
      return;
    }
    select(owner);
    if (owner.poi) {
      talk(owner);
    } else if (right) {
      attack();
    }
  }

  /** F: dismount or interact with the closest available target. */
  function interactNearest() {
    if (me.mount) {
      dismount();
      return;
    }
    const rides = vehicles.VEHICLES.filter(vehicles.canRide);
    const near = nearestInteraction(me, {npcs, items, mobs, rides});
    if (!near) {
      hud.warn('Niemand in der Nähe', true);
      return;
    }
    const {action, target} = near;
    if (action === 'mount') {
      mount(target);
    } else if (action === 'loot') {
      loot(target);
    } else if (action === 'gather') {
      gather(target);
    } else if (action === 'talk') {
      select(target);
      talk(target);
    }
  }
  return {click, select, targetNearest, interactNearest};
}
