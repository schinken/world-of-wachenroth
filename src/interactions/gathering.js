import {beginGathering, collectGathered, wantsItem} from '../game/gathering.js';
import * as hud from '../hud.js';
import {ITEMS} from '../data/items.js';
import {send} from '../net.js';
import * as sfx from '../audio/sfx.js';

export function createGathering(player, {bagFull, dismount, redrawBag, relocate, save, showQuestProgress, tip}) {
  /**
   * Starts gathering something, with a cast bar.
   * @param {!Object} item
   */
  function start(item) {
    const result = beginGathering(player, item);
    if (result.error) {
      gatheringWarning(result);
      return;
    }
    dismount();
  }

  function gatheringWarning({error, tool}) {
    if (error === 'full') {
      bagFull();
    } else if (error === 'range') {
      hud.warn('Zu weit entfernt', true);
    } else if (error === 'tool') {
      hud.warn(`Dazu brauchst du: ${ITEMS[tool].name}`, true);
    } else if (error === 'limit') {
      hud.warn('Mehr kannst du nicht tragen', true);
    }
  }

  function finish(item) {
    if (!wantsItem(player.log, item.what) || item.away) {
      return;
    }
    if (item.id) {
      // Online, wait for the server to confirm collection.
      send({t: 'gather', item: item.id});
      return;
    }
    if (!collect(item)) {
      return;
    }
    item.away = 30;
    if (item.den?.roam) {
      relocate(item);
    }
  }

  function collect({what}) {
    const result = collectGathered(player, what);
    if (result.error) {
      gatheringWarning(result);
      return false;
    }
    sfx.play('gathered');
    for (let i = 0; i < result.quantity; i++) {
      hud.log(`Du erhältst [${ITEMS[what].name}].`, 'xp');
    }
    if (result.quantity || result.tool) {
      redrawBag();
    }
    if (result.herb) {
      send({t: 'loot', copper: 0, items: [what]});
      tip('herb');
    }
    showQuestProgress(result.quests);
    save();
    return true;
  }

  return {start, finish, collect};
}
