// One hero's gameplay state. The browser attaches the model after creation.
import {newBag} from '../loot.js';
import {newLog} from '../quests.js';
import {defaultBar} from '../spells.js';

export function createPlayer() {
  const spells = ['bolt'];
  return {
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
    hp: 105,
    maxHp: 105,
    rage: 0,
    mana: 52,
    maxMana: 52,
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
}
