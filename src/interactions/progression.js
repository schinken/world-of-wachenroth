import * as sfx from '../audio/sfx.js';
import {awardExperience} from '../game/progression.js';
import * as hud from '../hud.js';
import {send} from '../net.js';

// Combat awards experience here. Quests already applied their rewards, so
// they only use the display and level callbacks.
export function createProgression(me, {screenAt, tip, save, guild, effects}) {
  function gainXp(n) {
    if (!n) {
      return;
    }
    showExperience(n);
    awardExperience(me, n, onLevelUp);
    save();
  }

  function showExperience(n) {
    const at = screenAt(me.x, me.y, 3);
    if (at) {
      hud.float(at[0], at[1] - 30, `+${n} EP`, 'xp');
    }
  }

  function onLevelUp(level) {
    send({t: 'level', level});
    sfx.play('levelup');
    if (level === 3) {
      tip('spells');
    }
    if (level === 10) {
      tip('group');
    }
    hud.banner(`Stufe ${level}`, 'Du bist stärker geworden!');
    guild.celebrateLevel();
    hud.log(`Glückwunsch, du hast Stufe ${level} erreicht!`, 'quest');
    effects.levelUp();
  }

  return {gainXp, showExperience, onLevelUp};
}
