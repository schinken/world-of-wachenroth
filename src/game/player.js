// One hero's gameplay state. The browser attaches the model after creation.
import {spell} from '../data/spells.js';
import {newBag} from './bag.js';
import {gearStats} from './equipment.js';
import {newLog} from './quest-log.js';
import {defaultBar} from './spellbook.js';

export function createPlayer() {
  const spells = ['bolt'];
  const player = {
    name: '',
    x: 0,
    y: 0,
    lift: 0, // height above the ground while jumping
    climb: 0,
    face: 0,
    heading: 0, // where W runs: the hero's own way, apart from the camera
    autorun: false,
    walk: false,
    level: 1,
    xp: 0,
    rage: 0,
    buffs: {}, // seconds left of each buff on the hero, by spell id
    potionCd: 0,
    cds: {}, // spell cooldowns by id
    target: null,
    auto: false,
    swing: 0,
    gcd: 0,
    strikeCd: 0,
    bandageCd: 0,
    chase: false, // running to the target by himself
    stuck: 0, // seconds of running without getting closer
    heal: 0, // health still to come from a bandage
    calm: 99, // seconds since the last blow
    cast: null,
    dead: false,
    speed: 0,
    mount: null, // the machine he rides
    log: newLog(),
    bag: newBag(),
    copper: 0,
    gear: {weapon: 'axt'},
    spells,
    bar: defaultBar(spells),
    tips: {off: false, seen: []},
  };
  updatePools(player, {refill: true});
  return player;
}

// A buff adds to equipment temporarily. Equipment alone sets stamina and intelligence.
export function playerStats(player) {
  const stats = gearStats(player.gear);
  for (const id of Object.keys(player.buffs)) {
    const buff = spell(id);
    stats.str += buff.str || 0;
    stats.armor += buff.armor || 0;
  }
  return stats;
}

export function weaponDamage(player, stats = playerStats(player)) {
  return [8 + 3 * player.level, 12 + 4 * player.level].map(v => Math.round(v * stats.power + stats.str));
}

export function spellDamage(player, stats = playerStats(player)) {
  return [6 + 3 * player.level, 10 + 4 * player.level].map(v => Math.round(v * (1 + 0.04 * stats.int)));
}

// Starting a session or gaining a level fills both pools. Changing gear
// can lower the caps but never restores lost health or spent mana.
export function updatePools(player, {refill = false} = {}) {
  const stats = playerStats(player);
  player.maxHp = 80 + 25 * player.level + 10 * stats.sta;
  player.maxMana = 40 + 12 * player.level + 15 * stats.int;
  player.hp = refill ? player.maxHp : Math.min(player.hp, player.maxHp);
  player.mana = refill ? player.maxMana : Math.min(player.mana, player.maxMana);
}
