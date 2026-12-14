import * as binds from '../binds.js';
import {readScroll} from '../game/inventory.js';
import * as hud from '../hud.js';
import {ITEMS} from '../data/items.js';
import * as sfx from '../audio/sfx.js';
import {SKILLS, SPELLS, actionSlot, dropOnBar} from '../spells.js';

export function createShortcuts(player, {skills, castSpell, useItem, save}) {
  // Shortcuts belong to slots. A skill or spell can move to another slot.
  function actionKey(kind, id) {
    const slot = actionSlot(player.bar, kind, id);
    return slot < 0 ? '' : binds.label(binds.code(`slot${slot + 1}`));
  }

  // A click and a key press both use the current contents of the slot.
  function useBar(i) {
    const slot = player.bar[i];
    if (slot) useAbility(...slot);
  }

  function useAbility(kind, id) {
    if (kind === 'skill') {
      skills[id]();
    } else if (kind === 'item') {
      useItem(id);
    } else {
      castSpell(id);
    }
  }

  // A null destination means a shortcut was dragged off the bar.
  function drop(source, slot) {
    if (slot === null) {
      player.bar[source.slot] = null;
    } else {
      dropOnBar(player.bar, source, slot);
    }
    spellbook(true);
    save();
  }

  /** The spellbook: every spell, known or where to learn it. */
  function spellbook(redraw = false) {
    if (redraw && !hud.isOpen('spellbook')) {
      return;
    }
    hud.spellbook(
      [
        ...SKILLS.map(sk => ({...sk, kind: 'skill', known: true, key: actionKey('skill', sk.id)})),
        ...SPELLS.map(sp => ({
          ...sp,
          kind: 'spell',
          known: player.spells.includes(sp.id),
          key: actionKey('spell', sp.id),
          from: Object.values(ITEMS).find(it => it.spell === sp.id),
        })),
      ],
      useAbility,
      redraw,
    );
  }

  /**
   * Reads a scroll: its spell is the hero's from now on.
   * @param {string} id Scroll item.
   * @return {boolean} Whether it was learnt.
   */
  function learn(id) {
    const {error, level, spell: sp, slot} = readScroll(player, id);
    if (error === 'known') {
      hud.warn('Diesen Zauber kennst du schon', true);
      return false;
    }
    if (error) {
      hud.warn(error === 'level' ? `Erst ab Stufe ${level}` : 'Schriftrolle fehlt im Rucksack', true);
      return false;
    }
    spellbook(true);
    sfx.play('quest-done');
    hud.banner(
      sp.name,
      slot < 0
        ? 'Neuer Zauber! Zieh ihn aus dem Zauberbuch (P) auf die Leiste.'
        : `Neuer Zauber! Taste ${binds.label(binds.code(`slot${slot + 1}`))}`,
    );
    hud.log(`Du hast ${sp.name} gelernt.`, 'quest');
    return true;
  }

  return {actionKey, useBar, drop, spellbook, learn};
}
