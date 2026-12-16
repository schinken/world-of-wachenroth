import {GEAR} from './items/gear.js';
import {QUEST_ITEMS} from './items/quest-items.js';
import {SCROLLS} from './items/scrolls.js';

// Where gear is worn, and what the character window calls it.
export const SLOTS = [
  ['weapon', 'Waffe'],
  ['head', 'Kopf'],
  ['chest', 'Brust'],
  ['legs', 'Beine'],
  ['feet', 'Füße'],
];

// The stats gear gives, as the game writes them.
export const STATS = [
  ['str', 'Stärke'],
  ['sta', 'Ausdauer'],
  ['int', 'Intelligenz'],
  ['armor', 'Rüstung'],
];

// Everything that can lie in a bag: name, icon, quality ('poor' grey junk,
// 'common' white, 'uncommon' green, 'rare' blue, 'epic' purple) and what a
// trader pays for one, in copper; a trader sells for four times that.
// `kind` is 'junk' unless said: 'gear' is worn in `slot` from level `lvl`
// (weapons hit `power` times as hard as the plain axe), a 'potion' heals or
// gives mana, a 'scroll' teaches a spell, a 'herb' is for brewing, a 'bag'
// is never carried: bought, it is sewn on and gives `slots` more room.
// `lore` is a line about it, for its tooltip.
export const ITEMS = {
  hauer: {name: 'Abgebrochener Hauer', icon: '🦷', quality: 'poor', price: 9, lore: 'Der Rest steckt noch irgendwo in einer Eiche.'},
  schwarte: {name: 'Zähe Schwarte', icon: '🥓', quality: 'poor', price: 6, lore: 'Daran kaut man länger als an der Steuererklärung.'},
  keule: {name: 'Wildschweinkeule', icon: '🍖', quality: 'common', price: 22, lore: 'Sonntagsbraten für die ganze Verwandtschaft.'},
  pelz: {name: 'Zerzauster Wolfspelz', icon: '🧶', quality: 'poor', price: 28, lore: 'Riecht nach nassem Hund. Ist ja auch fast einer.'},
  zahn: {name: 'Wolfszahn', icon: '🦷', quality: 'poor', price: 16, lore: 'Der Wolf vermisst ihn nicht mehr.'},
  schleim: {name: 'Klebriger Madenschleim', icon: '🫧', quality: 'poor', price: 4, lore: 'Zieht Fäden. Lange Fäden.'},
  geweih: {name: 'Kleines Rehgeweih', icon: '🦌', quality: 'poor', price: 35, lore: 'Für die Wand über dem Sofa reicht es.'},
  rehfell: {name: 'Rehfell', icon: '🟫', quality: 'common', price: 30, lore: 'Weich, warm und ein bisschen traurig.'},
  altehauer: {
    name: 'Hauer des Alten Keilers',
    icon: '🐗',
    quality: 'uncommon',
    price: 450,
    lore: 'So lang wie ein Unterarm. Der Förster wird Augen machen.',
  },
  seidla: {name: 'Leeres Seidla', icon: '🍺', quality: 'poor', price: 3, lore: 'Ein halber Liter passt rein. Passte.'},
  dietrich: {name: 'Rostiger Dietrich', icon: '🗝️', quality: 'poor', price: 12, lore: 'Öffnet alles, außer dem Edeka nach acht.'},
  waschbaerfell: {name: 'Struppiges Waschbärfell', icon: '🦝', quality: 'poor', price: 18, lore: 'Es hat bis zuletzt etwas festgehalten.'},
  socke: {name: 'Einzelne Socke', icon: '🧦', quality: 'poor', price: 2, lore: 'Die andere hat der Trockner.'},
  kerwaband: {
    name: 'Höchstadter Kerwaband',
    icon: '🎗️',
    quality: 'poor',
    price: 14,
    lore: 'In Höchstadt trägt man das mit Stolz. Hier nicht.',
  },
  // the proof the forester asked for: a trophy, worth a gold piece
  wolpertingergeweih: {
    name: 'Geweih des Wolpertingers',
    icon: '🦌',
    quality: 'rare',
    price: 10000,
    lore: 'Der Beweis. Sechzig Jahre zu spät für den Großvater vom Förster.',
  },

  ...GEAR,

  // herbs and potions
  kraut: {
    name: 'Johanniskraut',
    icon: '🌼',
    quality: 'common',
    price: 3,
    kind: 'herb',
    lore: 'Blüht um Johanni. Die Wirtin weiß, was man draus macht.',
  },
  pilz: {
    name: 'Steinpilz',
    icon: '🍄',
    quality: 'common',
    price: 4,
    kind: 'herb',
    lore: 'Fest, braun und kein Knollenblätterpilz. Wahrscheinlich.',
  },
  heiltrank: {
    name: 'Heiltrank',
    icon: '🍷',
    quality: 'common',
    price: 15,
    kind: 'potion',
    heal: 0.4,
    lore: 'Schmeckt nach Kräutern und ein bisschen nach Obstler.',
  },
  manatrank: {
    name: 'Manatrank',
    icon: '🧪',
    quality: 'common',
    price: 15,
    kind: 'potion',
    mana: 0.4,
    lore: 'Pilzsud. Nase zuhalten hilft.',
  },

  // more room: sewn onto the bag by the seamstress who sells it
  beutel: {
    name: 'Leinenbeutel',
    icon: '👝',
    quality: 'common',
    price: 125,
    kind: 'bag',
    slots: 4,
    lore: 'Von Waltraud genäht. Hält länger als du.',
  },

  ...QUEST_ITEMS,

  ...SCROLLS,
};

// What a trader sells, by the villager's id. A quest's thing is on the
// shelf only while the quest wants it.
export const SHOPS = {
  groenert: ['knueppel', 'mistgabel', 'hackl', 'stab', 'kappe', 'wams', 'lederhose', 'haferl', 'stiefel', 'kettenhemd', 'nos'],
  claudia: ['heiltrank', 'manatrank'],
  zulmok: [
    'rolle_heil',
    'rolle_regen',
    'rolle_flamme',
    'rolle_kraft',
    'rolle_stein',
    'rolle_kette',
    'rolle_urquell',
    'rolle_schild',
    'rolle_sturm',
  ],
  waltraud: ['beutel'],
};

// What the inn brews: the potion, its herbs, and what the brewing costs.
export const RECIPES = [
  {make: 'heiltrank', needs: [['kraut', 2]], fee: 5},
  {make: 'manatrank', needs: [['pilz', 2]], fee: 5},
];

/** @return {string} What an item is: 'junk', 'gear', 'potion', 'scroll', 'herb', 'bag' or 'quest'. */
export const kindOf = id => ITEMS[id].kind || 'junk';
