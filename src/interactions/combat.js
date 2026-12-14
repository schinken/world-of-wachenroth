// Connect local actions and server-confirmed combat to the same feedback and rewards.
import {strike} from '../actors.js';
import * as sfx from '../audio/sfx.js';
import {beastType} from '../data/beasts.js';
import {advanceCast, applyFriendlySpell, beginSpell, chainTargets, releaseSpell, spellHitDamage} from '../game/casting.js';
import {distance, hitBeast, hitPlayer, isEnemy, meleeDamage, retaliate, revive, startAutoSwing, startHeavyBlow} from '../game/combat.js';
import {rollLoot} from '../game/looting.js';
import {killExperience} from '../game/progression.js';
import {advanceCombatTimers, startBandage} from '../game/recovery.js';
import * as hud from '../hud.js';
import * as net from '../net.js';
import {credit} from '../quests.js';
import {spell} from '../spells.js';
import {createCombatTimers} from './combat-timers.js';

const COMBAT_ERRORS = {
  unknown: 'Diesen Zauber kennst du noch nicht',
  mana: 'Nicht genug Mana',
  lost: 'Ziel verloren',
  target: 'Kein Ziel',
  cooldown: 'Noch nicht bereit',
  rage: 'Nicht genug Wut',
  range: 'Zu weit entfernt',
};

const SPELL_NAMES = {heulen: 'Heulen des Grauen Fürsten', frost: 'Frostbiss des Grauen Fürsten'};

const voiceOf = kind => beastType(kind).voice ?? kind;

export function playAggro(m, x, y) {
  sfx.play(`${voiceOf(m.kind)}-aggro`, x, y);
}

export function respawn(me, world) {
  [me.x, me.y] = world.freeSpot(...world.POI.cemetery, 0.7);
  revive(me);
  me.model.fallen = 0;
  hud.dead(false);
  hud.log('Du erwachst am Friedhof.', 'system');
}

export function createCombat(
  me,
  mobs,
  {select, targetNearest, dismount, screenAt, effects, tip, gainXp, showQuestProgress, goHome, finishGathering},
) {
  const timers = createCombatTimers();

  /**
   * Starts the fight with the target: the hero runs up to it by himself and
   * swings whenever it is in reach, until told otherwise.
   */
  function attack() {
    if (!isEnemy(me.target)) {
      targetNearest();
    }
    if (!isEnemy(me.target)) {
      hud.warn('Kein Ziel', true);
      return;
    }
    dismount();
    me.auto = true;
    me.chase = true;
    me.stuck = 0;
  }

  function heavyBlow() {
    const error = startHeavyBlow(me);
    if (error) {
      hud.warn(COMBAT_ERRORS[error], true);
      if (error === 'range') {
        attack();
      }
      return;
    }
    dismount();
    swing(true);
  }

  function swing(heavy = false) {
    sfx.play('swing');
    strike(me.model);
    hurt(me.target, meleeDamage(me, heavy), heavy);
  }

  function castSpell(id) {
    const {error, target} = beginSpell(me, id, targetNearest);
    if (error) {
      hud.warn(COMBAT_ERRORS[error], true);
      return;
    }
    dismount();
    if (!me.cast) {
      release(id, target);
    }
  }

  /** Resolve instant and timed spells at the moment they take effect. */
  function release(id, t) {
    const sp = spell(id);
    const error = releaseSpell(me, sp, t, net.players);
    if (error) {
      hud.warn(COMBAT_ERRORS[error], true);
      return;
    }
    tip('mana');
    if (sp.friendly && t) {
      // the other player's game heals or strengthens them; the server carries it
      net.send({t: 'cast', target: t.id, spell: id});
      sfx.play('bandage');
      hud.log(`${sp.name} auf ${t.name}.`, 'combat');
      return;
    }
    if (sp.hit) {
      zap(sp, t);
    } else {
      takeSpell(id);
    }
  }

  /** A direct spell, followed by any jumps to nearby beasts. */
  function zap(sp, target) {
    me.auto = me.target === target;
    effects.zap(sp.id, target);
    sfx.play('bolt', target.x, target.y);
    hurt(target, spellHitDamage(me, sp), true, true);
    if (!sp.jumps) {
      return;
    }
    chainTargets(mobs, target, sp.jumps).forEach((beast, i) => {
      const jump = i + 1;
      timers.after(200 * jump, () => {
        if (!beast.dead) {
          hurt(beast, spellHitDamage(me, sp, jump), true, true);
        }
      });
    });
  }

  /**
   * A friendly spell lands on the hero, theirs or another player's: a heal at
   * once, or a buff for a while.
   * @param {string} id
   * @param {string=} from Who cast it, if not the hero.
   */
  function takeSpell(id, from = '') {
    const sp = spell(id);
    const effect = applyFriendlySpell(me, sp);
    if (!effect) {
      return;
    }
    if (effect.healing) {
      const at = screenAt(me.x, me.y, 2.4);
      if (at) {
        hud.float(at[0], at[1], `+${effect.healing}`, 'heal');
      }
    }
    sfx.play(sp.armor ? 'crit' : 'bandage');
    if (from) {
      hud.log(`${from} wirkt ${sp.name} auf dich.`, 'combat');
    }
  }

  /** Verband: heals 40 % over six seconds. */
  function bandage() {
    if (!startBandage(me)) {
      hud.warn('Noch nicht bereit', true);
      return;
    }
    dismount();
    sfx.play('bandage');
    hud.log('Du legst einen Verband an.', 'combat');
  }

  /**
   * Hits a beast.
   * @param {!Object} m
   * @param {number} dmg
   * @param {boolean=} special
   * @param {boolean=} spell From afar: the server lets it reach farther.
   */
  function hurt(m, dmg, special = false, spell = false) {
    const hit = hitBeast(me, m, dmg);
    if (!hit) {
      sfx.play('miss', m.x, m.y);
      hud.warn('Ausgewichen');
      return;
    }
    const {amount: n, crit} = hit;
    playHit(m, crit || special);
    if (m.id) {
      // Show damage only once the server confirms the hit.
      m.blow = special;
      timers.serverHit(() => net.send({t: 'hit', mob: m.id, dmg: n, crit, spell}));
      return;
    }
    showDamage(m, n, crit, special);
    if (m.hp <= 0) {
      die(m);
    }
  }

  function playHit(m, crit) {
    sfx.play(crit ? 'crit' : 'hit', m.x, m.y);
  }

  function showDamage(m, amount, crit, special) {
    const at = screenAt(m.x, m.y, m.model.height);
    if (at) {
      hud.float(at[0], at[1], crit ? `${amount}!` : `${amount}`, crit || special ? 'crit' : 'hit');
    }
  }

  function playDeath(m) {
    sfx.play(`${voiceOf(m.kind)}-die`, m.x, m.y);
  }

  function showBite(m) {
    strike(m.model);
    sfx.play(`${voiceOf(m.kind)}-bite`, m.x, m.y);
  }

  /**
   * The Fürst starts to howl: a ring round him and a warning.
   * @param {!Object} m
   * @param {number} secs
   */
  function howl(m, secs) {
    effects.howl(m, secs);
    sfx.play('wolf-aggro', m.x, m.y);
    if (distance(me, m) < 60) {
      hud.warn(`${m.name} holt Luft zum Heulen: raus aus dem Kreis!`, true);
    }
  }

  /**
   * A spell of the Fürst hits the hero.
   * @param {!Object} m
   * @param {number} dmg
   * @param {string} spell
   */
  function spellHit(m, dmg, spell) {
    hud.log(`${SPELL_NAMES[spell]} trifft dich.`, 'combat');
    sfx.play('crit');
    hitMe(m, dmg);
  }

  /**
   * A beast falls: experience, quest credit, and back to its den later.
   * @param {!Object} m
   */
  function die(m) {
    m.dead = true;
    m.state = 'dead';
    playDeath(m);
    m.hp = 0;
    me.auto = false;
    const gain = killExperience(me, m);
    hud.log(`${m.name} stirbt.${gain ? ` Du erhältst ${gain} Erfahrung.` : ''}`, 'xp');
    showQuestProgress(credit(me.log, m.kind));
    gainXp(gain);
    m.loot = rollLoot(me, m);
    if (m.loot) {
      tip('loot');
    }
  }

  /**
   * A beast hits the hero.
   * @param {!Object} m
   * @param {number=} damage Rolled here offline, by the server online.
   */
  function hitMe(m, damage) {
    const dmg = hitPlayer(me, m, damage);
    retaliate(me, m, select);
    showBite(m);
    sfx.play('hurt');
    const at = screenAt(me.x, me.y, 2.6);
    if (at) {
      hud.float(at[0], at[1], `-${dmg}`, 'hurt');
    }
    if (me.dead) {
      dismount();
      sfx.play('die');
      me.auto = false;
      me.model.fallen = 1;
      hud.dead(true);
      for (const b of mobs) {
        if (b.state === 'fight') {
          b.state = 'home';
        }
      }
    }
  }

  /**
   * Swings, rage, healing and gathering.
   * @param {number} dt
   */
  function update(dt) {
    advanceCombatTimers(me, dt);
    if (me.dead) {
      return;
    }
    if (startAutoSwing(me)) {
      swing();
    }
    const cast = advanceCast(me, dt);
    if (!cast) {
      return;
    }
    if (cast.home) {
      goHome(cast.home);
    } else if (cast.spell) {
      release(cast.spell, cast.at);
    } else {
      finishGathering(cast.item);
    }
  }

  return {
    cancelPending: timers.cancel,
    attack,
    heavyBlow,
    bandage,
    castSpell,
    update,
    events: {takeSpell, howl, showDamage, playHit, showBite, spellHit, hitMe, die, playDeath},
  };
}
