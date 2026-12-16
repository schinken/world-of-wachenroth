// The bar describes shortcuts as they are now. Using one still runs the
// corresponding skill, spell or item checks when the player presses it.
import {ITEMS} from '../data/items.js';
import {SKILLS, spell} from '../data/spells.js';
import {count} from './bag.js';
import {GLOBAL_COOLDOWN, HEAVY, distance, isEnemy, reach} from './combat.js';
import {POTION_COOLDOWN} from './inventory.js';
import {BANDAGE} from './recovery.js';

export function actionBarState(player) {
  const target = player.target;
  const enemy = isEnemy(target);
  const away = target ? distance(player, target) : 0;
  const far = enemy && away > reach(target);
  return player.bar.map(slot => {
    if (!slot) {
      return null;
    }
    const [kind, id] = slot;
    if (kind === 'skill') {
      return skillState(player, id, enemy, far);
    }
    if (kind === 'spell') {
      return spellState(player, id, enemy, away);
    }
    return itemState(player, id);
  });
}

function skillState(player, id, enemy, far) {
  const skill = SKILLS.find(s => s.id === id);
  switch (id) {
    case 'attack':
      return {...skill, left: 0, total: 1, ok: enemy, active: player.auto, far};
    case 'heavy':
      return {...skill, left: Math.max(player.gcd, player.strikeCd), total: HEAVY.cooldown, ok: enemy && player.rage >= HEAVY.rage, far};
    case 'heim':
      return {...skill, left: player.cds.heim || 0, total: skill.cd, ok: !player.dead, active: !!player.cast?.home};
    case 'bandage':
      return {...skill, left: player.bandageCd, total: BANDAGE.cooldown, ok: player.hp < player.maxHp};
  }
}

function spellState(player, id, enemy, away) {
  const sp = spell(id);
  // Friendly spells fall back to the hero unless another player is selected.
  const range = sp.friendly && !player.target?.player ? 0 : away;
  return {
    ...sp,
    left: Math.max(player.gcd, player.cds[id] || 0),
    total: sp.cd || GLOBAL_COOLDOWN,
    ok: player.mana >= sp.mana && (!sp.range || sp.friendly || enemy),
    far: !!sp.range && range > sp.range,
    mana: player.mana < sp.mana,
  };
}

function itemState(player, id) {
  const item = ITEMS[id];
  const n = count(player.bag, id);
  return {
    item: id,
    icon: item.icon,
    name: item.name,
    text: 'Aus dem Rucksack',
    left: item.kind === 'potion' ? player.potionCd : 0,
    total: POTION_COOLDOWN,
    ok: n > 0,
    count: n,
  };
}
