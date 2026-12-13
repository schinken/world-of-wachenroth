import {distance} from '../game/combat.js';
import {takeLoot} from '../game/looting.js';
import * as hud from '../hud.js';
import {ITEMS, kindOf, moneyText} from '../loot.js';
import {send} from '../net.js';
import * as sfx from '../audio/sfx.js';

export function createLootWindow(player, {dismount, bagFull, showQuestProgress, tip, redrawBag, save}) {
  let beast = null;

  function open(target) {
    if (distance(player, target) > 5) {
      hud.warn('Zu weit entfernt', true);
      return;
    }
    dismount();
    beast = target;
    redraw();
  }

  function close() {
    beast = null;
    hud.loot(null);
  }

  function closeIfDistant() {
    if (beast && (!beast.loot || distance(player, beast) > 6)) {
      close();
    }
  }

  function redraw() {
    if (!beast?.loot) {
      close();
      return;
    }
    hud.loot(beast.loot, pickUp, () => pickUp());
  }

  function take(slot) {
    const {error, copper, item, quests} = takeLoot(player, beast, slot);
    if (error === 'full') {
      bagFull();
    }
    if (error) {
      return false;
    }
    if (copper) {
      send({t: 'loot', copper, items: []});
      hud.log(`Du erhältst ${moneyText(copper)}.`, 'xp');
      sfx.play('clink');
    } else {
      send({t: 'loot', copper: 0, items: [item]});
      hud.log(`Du erhältst Beute: [${ITEMS[item].name}].`, 'xp');
      showQuestProgress(quests);
      sfx.play('gathered');
      tip(kindOf(item) === 'gear' ? 'gear' : 'bag');
    }
    return true;
  }

  // With no slot, take everything from the last item down to the coins.
  // Report each pickup separately, then refresh both windows once.
  function pickUp(slot) {
    if (!beast?.loot) {
      return;
    }
    const first = slot ?? beast.loot.items.length - 1;
    const last = slot ?? -1;
    let changed = false;
    for (let i = first; beast.loot && i >= last; i--) {
      if (take(i)) {
        changed = true;
      }
    }
    if (changed) {
      redraw();
      redrawBag();
      save();
    }
  }

  return {open, closeIfDistant};
}
