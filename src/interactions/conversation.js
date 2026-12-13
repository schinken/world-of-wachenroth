import {distance} from '../game/combat.js';
import {acceptQuest, completeQuest, deliverTo} from '../game/quest-actions.js';
import * as hud from '../hud.js';
import {ITEMS, moneyText} from '../loot.js';
import {send} from '../net.js';
import * as Q from '../quests.js';
import * as sfx from '../audio/sfx.js';

export function createConversation(
  player,
  tradeWindow,
  {dismount, bagFull, showQuestProgress, redrawBag, save, phase, refreshQuests, showExperience, onLevelUp, celebrateQuest},
) {
  function closeIfDistant() {
    if (hud.dialogSpeaker && distance(player, hud.dialogSpeaker) > 9) {
      hud.dialog(null);
    }
  }

  function talk(npc) {
    if (distance(player, npc) > 7) {
      hud.warn('Zu weit entfernt', true);
      return;
    }
    dismount();
    // A delivery takes priority over quest offers and trading.
    const handed = deliverTo(player, npc.id);
    if (handed.length) {
      sfx.play('gathered');
      showQuestProgress(handed);
      redrawBag();
      save();
      hud.dialog({
        speaker: npc,
        title: handed.map(q => q.title).join(' · '),
        text: handed.map(q => q.thanks?.[npc.id] || 'Danke!').join(' '),
        buttons: [{label: 'Gern geschehen', act: () => talk(npc)}],
      });
      return;
    }

    const dialog = offerFor(npc);
    if (npc.vendor) {
      dialog.buttons.push({label: 'Handeln', act: () => tradeWindow.open(npc)});
    }
    if (npc.brewer) {
      dialog.buttons.push({label: 'Tränke brauen', act: () => tradeWindow.openBrewer(npc)});
    }
    hud.dialog({...dialog, speaker: npc});
  }

  function offerFor(npc) {
    const offers = Q.offers(player.log, npc.id);
    if (offers.ready.length) {
      const q = offers.ready[0];
      return {
        title: q.title,
        text: q.done,
        xp: q.xp,
        copper: q.copper,
        buttons: [{label: 'Quest abschließen', act: () => handIn(npc, q)}],
      };
    }
    if (offers.take.length) {
      const q = offers.take[0];
      return {
        title: q.title,
        text: q.text,
        goal: q.task,
        xp: q.xp,
        copper: q.copper,
        buttons: [{label: 'Annehmen', act: () => take(q)}, {label: 'Ablehnen'}],
      };
    }
    if (offers.busy.length) {
      const q = offers.busy[0];
      return {title: q.title, text: `Und, wie läuft’s? ${q.task}`, buttons: [{label: 'Bin dran'}]};
    }
    return {title: npc.name, text: npc.chat, buttons: [{label: 'Servus'}]};
  }

  function take(q) {
    const {error, quantity} = acceptQuest(player, q);
    if (error === 'full') {
      bagFull();
      return;
    }
    if (error) {
      hud.dialog(null);
      return;
    }
    phase();
    sfx.play('quest-take');
    hud.log(`Quest angenommen: ${q.title}`, 'quest');
    if (quantity) {
      hud.log(`Du erhältst ${quantity}× [${ITEMS[q.goal.what].name}].`, 'xp');
      redrawBag();
    }
    refreshQuests();
    hud.dialog(null);
    save();
  }

  /**
   * Hands a quest in, then shows what else the villager has.
   * @param {!Object} npc
   * @param {!Object} q
   */
  function handIn(npc, q) {
    const reward = completeQuest(player, q);
    if (reward.error === 'full') {
      bagFull();
      return;
    }
    if (reward.error) {
      return;
    }
    phase();
    sfx.play('quest-done');
    hud.log(`Quest abgeschlossen: ${q.title}`, 'quest');
    showReward(reward);
    refreshQuests();
    const mark = Q.mark(player.log, npc.id);
    if (mark === 'take' || mark === 'ready') {
      talk(npc);
    } else {
      hud.dialog(null);
    }
    if (!Object.keys(player.log.active).length && player.log.done.length === Q.QUESTS.length) {
      hud.banner('Held von Wachenroth', 'Alle Quests erledigt. Danke fürs Spielen!');
    }
  }

  function showReward(reward) {
    showExperience(reward.xp);
    reward.levels.forEach(onLevelUp);
    save();
    if (reward.copper) {
      send({t: 'loot', copper: reward.copper, items: []});
      hud.log(`Du erhältst ${moneyText(reward.copper)}.`, 'xp');
      sfx.play('clink');
    }
    if (reward.item) {
      const name = ITEMS[reward.item].name;
      hud.log(`Du erhältst [${name}].`, 'xp');
      hud.banner(name, 'Klick es im Rucksack an, um es anzulegen!');
    }
    redrawBag();
    celebrateQuest(reward.guild);
  }

  return {talk, closeIfDistant};
}
