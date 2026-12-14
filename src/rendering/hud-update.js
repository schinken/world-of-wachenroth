// Translate live game state into the values displayed by the HUD widgets.
import {beastType} from '../data/beasts.js';
import {actionBarState} from '../game/action-bar.js';
import {distance} from '../game/combat.js';
import {ITEMS} from '../data/items.js';
import {mark, xpToLevel} from '../quests.js';
import {spell} from '../spells.js';

function targetFrame(target) {
  if (!target) {
    return null;
  }
  // Villagers and other players have no health data in the client.
  const friendly = target.poi || target.player;
  return {
    name: target.name,
    level: target.poi && !target.player ? '' : target.level,
    hp: friendly ? 100 : target.hp,
    maxHp: friendly ? 100 : target.maxHp,
    hostile: !friendly,
    elite: target.elite,
    icon: target.player ? '🧌' : target.poi ? '🧑' : beastType(target.kind).icon,
  };
}

export function drawPlayerHud(hud, player, guild) {
  const {name, level, hp, maxHp, rage, mana, maxMana, cast} = player;
  hud.frame('unit', {name, guild, level, hp, maxHp, rage, mana, maxMana, icon: '🪓'});
  hud.frame('target', targetFrame(player.target));
  hud.xp(player.xp, xpToLevel(level), level);
  hud.actions(actionBarState(player));
  hud.freeSlots(player.bag.filter(slot => !slot).length);
  hud.buffs(
    Object.entries(player.buffs).map(([id, left]) => {
      const {icon, name} = spell(id);
      return {icon, name, left};
    }),
  );
  // Keep the last rendered cast time for the completion or interruption flash.
  hud.cast(cast && {label: cast.label, t: cast.t, total: cast.total});
}

// Draw pins in layer order so players stay visible over other markers.
export function drawWorldHud(hud, player, screenAt, {npcs, mobs, items, players, playerId}) {
  const pins = [];
  for (const item of items) {
    if (!item.model.visible) {
      hud.place(item.plate, null);
      continue;
    }
    const d = distance(player, item);
    hud.place(item.plate, d < 25 ? screenAt(item.x, item.y, 1.6) : null);
    // Quest items are marked across the map. Herbs appear only nearby.
    const herb = ITEMS[item.what]?.kind === 'herb';
    if (!herb || d < 90) {
      pins.push({x: item.x, y: item.y, mark: herb ? item.what : 'item'});
    }
  }

  for (const npc of npcs) {
    const marker = mark(player.log, npc.id);
    const at = distance(player, npc) < 70 ? screenAt(npc.x, npc.y, npc.model.height) : null;
    hud.place(npc.plate, at, {mark: marker, selected: player.target === npc});
    pins.push({x: npc.x, y: npc.y, mark: marker});
  }

  // A boss is marked across the map, so he can be found in the woods.
  for (const mob of mobs) {
    if (!mob.dead && beastType(mob.kind).boss) {
      pins.push({x: mob.x, y: mob.y, mark: 'boss'});
    }
  }

  for (const other of players) {
    if (other.snaps.length) {
      pins.push({x: other.x, y: other.y, mark: 'player'});
    }
  }
  hud.minimap(player.x, player.y, player.face, pins);

  for (const mob of mobs) {
    const visible = !mob.dead && !mob.out && distance(player, mob) < 45;
    const at = visible ? screenAt(mob.x, mob.y, mob.model.height * (mob.elite ? 1.8 : 1)) : null;
    hud.place(mob.plate, at, {
      hp: mob.hp / mob.maxHp,
      selected: player.target === mob,
      tapped: !!mob.tag && mob.tag !== playerId,
    });
  }
}
