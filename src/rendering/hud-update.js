// Translate live game state into the values displayed by the HUD widgets.
import {beastType} from '../data/beasts.js';
import {actionBarState} from '../game/action-bar.js';
import {xpToLevel} from '../quests.js';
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
