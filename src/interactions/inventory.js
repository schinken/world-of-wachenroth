import * as binds from '../binds.js';
import {canDiscard, discardStack, drinkPotion, equip, readScroll, swapBagSlots, unequip} from '../game/inventory.js';
import {playerStats, spellDamage, weaponDamage} from '../game/player.js';
import * as hud from '../hud.js';
import {ITEMS, STATS, armorCut, kindOf} from '../loot.js';
import * as sfx from '../sfx.js';
import {dropOnBar} from '../spells.js';
import {createTradeWindow} from './trading.js';

export function createInventory(player, {save, showGear, showQuestProgress, tip}) {
  const tradeWindow = createTradeWindow(player, {bagFull, showQuestProgress, drawBag, tip, save});

  function toggleBag() {
    drawBag(false);
  }

  function drawBag(redraw = true) {
    hud.bag(player.bag, player.copper, redraw, clickSlot);
  }

  // Shop rows refer to bag slots, so a swap or shortcut can change what they sell.
  function redrawBag() {
    drawBag();
    tradeWindow.redrawIfOpen();
  }

  // Only direct bag clicks sell. Shortcuts and equipment drops always use the item.
  function clickSlot(i) {
    if (!player.dead && player.bag[i] && !tradeWindow.sellFromBag(i)) {
      useSlot(i);
    }
  }

  // Item shortcuts use the first matching stack.
  function useItem(id) {
    const i = player.bag.findIndex(s => s && s[0] === id);
    if (i < 0) {
      hud.warn(`Kein ${ITEMS[id].name} im Rucksack`, true);
      return;
    }
    useSlot(i);
  }

  // The drop target determines the action. Dropping outside a window
  // removes a shortcut immediately, but bag items require confirmation.
  function drop(source, target) {
    if (!target) {
      if (source.from === 'bag') {
        discard(source.slot);
      } else if (source.from === 'bar') {
        player.bar[source.slot] = null;
        save();
      }
      return;
    }
    if (target.to === 'bar') {
      dropOnBar(player.bar, source, target.slot);
      save();
    } else if (target.to === 'bag') {
      if (source.from === 'gear') {
        removeGear(source.where, target.slot);
      } else if (source.from === 'bag') {
        swapBagSlots(player, source.slot, target.slot);
        redrawBag();
        save();
      }
    } else if (target.to === 'gear' && source.from === 'bag') {
      if (ITEMS[source.id].slot !== target.where) {
        hud.warn('Das passt da nicht hin', true);
        return;
      }
      useSlot(source.slot);
    }
  }

  /**
   * Out of the bag and onto the ground: thrown away for good, after asking.
   * @param {number} i Bag slot.
   */
  function discard(i) {
    const stack = player.bag[i];
    if (!stack) {
      return;
    }
    if (!canDiscard(stack)) {
      hud.warn('Das brauchst du noch', true);
      return;
    }
    const name = `[${ITEMS[stack[0]].name}]${stack[1] > 1 ? ` ×${stack[1]}` : ''}`;
    hud.dialog({
      title: 'Wegwerfen?',
      text: `${name} ist dann für immer weg.`,
      // keeping comes first: a key meant for the game presses the first button
      buttons: [
        {label: 'Behalten'},
        {
          label: 'Wegwerfen',
          act: () => {
            hud.dialog(null);
            if (!discardStack(player, stack)) {
              return;
            }
            hud.log(`Weggeworfen: ${name}.`, 'system');
            redrawBag();
            save();
          },
        },
      ],
    });
  }

  /** Says the bag is full, and the first time what to do about it. */
  function bagFull() {
    hud.warn('Dein Rucksack ist voll', true);
    tip('full');
  }

  // A click chooses a free slot. Dragging gear specifies a destination.
  function removeGear(where, slot) {
    if (showGearChange(unequip(player, where, slot))) {
      redrawBag();
      character(true);
      save();
    }
  }

  function showGearChange({error, level}) {
    if (error === 'full') {
      bagFull();
      return false;
    }
    if (error) {
      hud.warn(error === 'level' ? `Erst ab Stufe ${level}` : 'Das kann man nicht anlegen', true);
      return false;
    }
    showGear();
    return true;
  }

  /**
   * Use a bag item from a click, a shortcut or an equipment drop.
   * @param {number} i
   */
  function useSlot(i) {
    const id = player.bag[i]?.[0];
    if (!id || player.dead) {
      return;
    }
    const kind = kindOf(id);
    switch (kind) {
      case 'gear': {
        if (!showGearChange(equip(player, i))) {
          return;
        }
        sfx.play('open');
        hud.log(`Angelegt: [${ITEMS[id].name}].`, 'system');
        break;
      }
      case 'potion': {
        const {error, item} = drinkPotion(player, id);
        if (error) {
          hud.warn(error === 'unavailable' ? 'Noch nicht bereit' : `Du hast keinen ${ITEMS[id].name}`, true);
          return;
        }
        sfx.play('gathered');
        hud.log(`Du trinkst einen ${item.name}.`, 'combat');
        break;
      }
      case 'scroll':
        if (!learn(id)) {
          return;
        }
        break;
      default:
        hud.warn(kind === 'quest' ? 'Das gehört zu einer Quest' : 'Das kauft dir ein Händler ab', true);
        return;
    }
    redrawBag();
    if (kind !== 'potion') {
      character(true);
    }
    save();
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

  /**
   * The character window: what is worn and what it makes of the hero.
   * @param {boolean=} redraw Only if it is open.
   */
  function character(redraw = false) {
    const stats = playerStats(player);
    const dmg = weaponDamage(player, stats);
    const magic = spellDamage(player, stats);
    hud.character(
      {
        name: player.name,
        level: player.level,
        gear: player.gear,
        rows: [
          ['Schaden', `${dmg[0]}–${dmg[1]}`],
          ['Zauberschaden', `${magic[0]}–${magic[1]}`],
          ['Gesundheit', `${player.maxHp}`],
          ['Mana', `${player.maxMana}`],
          ...STATS.map(([k, name]) => [name, `${stats[k]}`]),
          ['Schutz gegen Stufe ' + player.level, `${Math.round(100 * armorCut(stats.armor, player.level))} %`],
        ],
      },
      removeGear,
      redraw,
    );
  }

  return {toggleBag, redrawBag, bagFull, useItem, drop, character, tradeWindow};
}
