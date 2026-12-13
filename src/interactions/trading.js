import {distance} from '../game/combat.js';
import {brewPotion, buyItem, recipesFor, sellJunk, sellStack, stockFor} from '../game/trade.js';
import * as hud from '../hud.js';
import {ITEMS, RECIPES, moneyText} from '../loot.js';
import {send} from '../net.js';
import * as sfx from '../audio/sfx.js';

const TRADE_ERRORS = {
  funds: 'Nicht genug Geld',
  bagLimit: 'Mehr Taschen kannst du nicht tragen',
  full: 'Dein Rucksack ist voll',
  herbs: 'Dir fehlen Kräuter',
};

// Shops and brewers share the vendor window. Only shops buy from the bag.
export function createTradeWindow(player, {drawBag, bagFull, showQuestProgress, tip, save}) {
  let trader = null;
  let brewing = false;

  function open(npc) {
    hud.dialog(null);
    trader = npc;
    brewing = false;
    if (!hud.isOpen('bag')) {
      drawBag(false);
    }
    refreshShop();
  }

  function drawShop() {
    const {bag, copper, level} = player;
    const stock = stockFor(player, trader.id);
    hud.vendor({name: trader.name, bag, copper, stock, level}, sellSlot, () => reportSales(sellJunk(player)), buy);
  }

  function redrawIfOpen() {
    if (trader && hud.isOpen('vendor')) {
      if (brewing) {
        refreshBrewer();
      } else {
        drawShop();
      }
    }
  }

  function refreshShop() {
    drawShop();
    drawBag();
    save();
  }

  function buy(id) {
    const {error, price, kind, quests} = buyItem(player, id);
    if (error === 'full') {
      bagFull();
      return;
    }
    if (error) {
      hud.warn(TRADE_ERRORS[error], true);
      return;
    }
    if (kind === 'bag') {
      hud.log(`Dein Rucksack hat jetzt ${player.bag.length} Plätze.`, 'xp');
    }
    send({t: 'bought', copper: price, items: 1});
    sfx.play('clink');
    hud.log(`Gekauft: [${ITEMS[id].name}] für ${moneyText(price)}.`, 'xp');
    showQuestProgress(quests);
    tip(kind === 'scroll' ? 'scroll' : kind === 'gear' ? 'gear' : 'bag');
    refreshShop();
  }

  function reportSales(sales) {
    for (const {id, quantity, copper} of sales) {
      send({t: 'sold', copper, items: quantity});
      hud.log(`Verkauft: [${ITEMS[id].name}]${quantity > 1 ? ` ×${quantity}` : ''} für ${moneyText(copper)}.`, 'xp');
    }
    if (sales.length) {
      sfx.play('clink');
    }
    refreshShop();
  }

  function sellSlot(slot) {
    const sale = sellStack(player, slot);
    reportSales(sale ? [sale] : []);
  }

  function sellFromBag(slot) {
    if (!trader || brewing || !hud.isOpen('vendor')) {
      return false;
    }
    sellSlot(slot);
    return true;
  }

  function openBrewer(npc) {
    hud.dialog(null);
    trader = npc;
    brewing = true;
    refreshBrewer();
  }

  function refreshBrewer() {
    hud.brew({name: trader.name, copper: player.copper, recipes: recipesFor(player)}, make);
  }

  function make(index) {
    const {error, price, id} = brewPotion(player, RECIPES[index]);
    if (error) {
      hud.warn(TRADE_ERRORS[error], true);
      return;
    }
    send({t: 'bought', copper: price, items: 0});
    sfx.play('gathered');
    hud.log(`${trader.name} braut dir einen [${ITEMS[id].name}].`, 'xp');
    drawBag();
    refreshBrewer();
    save();
  }

  function closeIfDistant() {
    if (trader && distance(player, trader) > 9) {
      hud.vendor(null);
      trader = null;
    }
  }

  return {open, openBrewer, sellFromBag, redrawIfOpen, closeIfDistant};
}
