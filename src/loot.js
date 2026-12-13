/**
 * @fileoverview Money, loot, gear, potions and the bag. Coins as in the old
 * days: 100 copper make a silver, 100 silver a gold. No drawing here, so
 * tests/unit/loot-check.js can run it in Node.
 */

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

  // weapons
  axt: {
    name: 'Rostige Axt',
    icon: '🪓',
    quality: 'common',
    price: 5,
    kind: 'gear',
    slot: 'weapon',
    lvl: 1,
    power: 1,
    lore: 'Mehr Rost als Axt, aber sie gehört dir.',
  },
  knueppel: {
    name: 'Eichenknüppel',
    icon: '🏏',
    quality: 'common',
    price: 30,
    kind: 'gear',
    slot: 'weapon',
    lvl: 2,
    power: 1.1,
    str: 1,
    lore: 'Fränkische Eiche. Argumentiert zuverlässig.',
  },
  beil: {
    name: 'Holzfällerbeil',
    icon: '🪓',
    quality: 'uncommon',
    price: 90,
    kind: 'gear',
    slot: 'weapon',
    lvl: 3,
    power: 1.2,
    str: 2,
    lore: 'Hat schon ganz andere Stämme gesehen.',
  },
  hackl: {
    name: 'Metzgers Hackbeil',
    icon: '🔪',
    quality: 'uncommon',
    price: 160,
    kind: 'gear',
    slot: 'weapon',
    lvl: 5,
    power: 1.25,
    str: 2,
    sta: 1,
    lore: 'Der Metzger Braun vermisst es. Sag nichts.',
  },
  mistgabel: {
    name: 'Mistgabel vom Bauernhof',
    icon: '🔱',
    quality: 'uncommon',
    price: 140,
    kind: 'gear',
    slot: 'weapon',
    lvl: 4,
    power: 1.2,
    sta: 2,
    lore: 'Drei Zinken, und alle haben schon viel erlebt.',
  },
  stab: {
    name: 'Försterstab',
    icon: '🦯',
    quality: 'uncommon',
    price: 150,
    kind: 'gear',
    slot: 'weapon',
    lvl: 4,
    power: 1,
    int: 4,
    lore: 'Zeigt, wo der Wald aufhört und der Ärger anfängt.',
  },
  keilerzahn: {
    name: 'Keilerzahn-Axt',
    icon: '🪓',
    quality: 'rare',
    price: 600,
    kind: 'gear',
    slot: 'weapon',
    lvl: 6,
    power: 1.4,
    str: 3,
    sta: 2,
    lore: 'Der Alte Keiler beißt weiter, nur jetzt für dich.',
  },
  schwert: {
    name: 'Schwert der tausend Wahrheiten',
    icon: '🗡️',
    quality: 'epic',
    price: 2500,
    kind: 'gear',
    slot: 'weapon',
    lvl: 1,
    power: 1.5,
    str: 5,
    sta: 5,
    int: 5,
    lore: 'Tausend Wahrheiten, und jede tut weh.',
  },

  // armour
  kappe: {
    name: 'Lederkappe',
    icon: '🧢',
    quality: 'common',
    price: 20,
    kind: 'gear',
    slot: 'head',
    lvl: 1,
    armor: 5,
    lore: 'Hält den Kopf warm und die Ohren an.',
  },
  feuerhelm: {
    name: 'Alter Feuerwehrhelm',
    icon: '⛑️',
    quality: 'rare',
    price: 400,
    kind: 'gear',
    slot: 'head',
    lvl: 6,
    armor: 20,
    sta: 2,
    lore: 'Baujahr 1958. Riecht noch nach Frühschoppen.',
  },
  wams: {
    name: 'Lederwams',
    icon: '🦺',
    quality: 'common',
    price: 40,
    kind: 'gear',
    slot: 'chest',
    lvl: 1,
    armor: 12,
    lore: 'Speckig, aber es hält was aus.',
  },
  wolfsweste: {
    name: 'Wolfsfellweste',
    icon: '🧥',
    quality: 'uncommon',
    price: 180,
    kind: 'gear',
    slot: 'chest',
    lvl: 4,
    armor: 20,
    sta: 2,
    lore: 'Im Winter warm, im Sommer ein Fehler.',
  },
  kettenhemd: {
    name: 'Kettenhemd',
    icon: '👕',
    quality: 'rare',
    price: 700,
    kind: 'gear',
    slot: 'chest',
    lvl: 8,
    armor: 40,
    str: 2,
    lore: 'Tausend Ringe, jeder von Hand gebogen. Angeblich.',
  },
  lederhose: {
    name: 'Lederhose',
    icon: '🩳',
    quality: 'common',
    price: 35,
    kind: 'gear',
    slot: 'legs',
    lvl: 1,
    armor: 10,
    lore: 'Wird nie gewaschen. Das gehört so.',
  },
  trachtenhose: {
    name: 'Trachtenhose',
    icon: '👖',
    quality: 'uncommon',
    price: 160,
    kind: 'gear',
    slot: 'legs',
    lvl: 5,
    armor: 16,
    str: 1,
    sta: 1,
    lore: 'Für die Kerwa und für Beerdigungen.',
  },
  // the Graue Fürst's: one piece drops each time he falls
  fuerstenhaube: {
    name: 'Wolfshaube des Grauen Fürsten',
    icon: '🐺',
    quality: 'epic',
    price: 1800,
    kind: 'gear',
    slot: 'head',
    lvl: 15,
    armor: 32,
    str: 3,
    sta: 5,
    lore: 'Sein Kopf, dein Kopf. Er schaut noch immer grimmig.',
  },
  fuerstenpelz: {
    name: 'Pelz des Grauen Fürsten',
    icon: '🧥',
    quality: 'epic',
    price: 2600,
    kind: 'gear',
    slot: 'chest',
    lvl: 15,
    armor: 64,
    str: 5,
    sta: 6,
    lore: 'Grau wie der Winter im Steigerwald. Und genauso warm.',
  },
  fuerstenhose: {
    name: 'Wolfsleder des Grauen Fürsten',
    icon: '👖',
    quality: 'epic',
    price: 2200,
    kind: 'gear',
    slot: 'legs',
    lvl: 15,
    armor: 44,
    str: 4,
    sta: 5,
    lore: 'Gegerbt von Zul’mok. Nicht fragen, womit.',
  },
  fuerstenpfoten: {
    name: 'Pfoten des Grauen Fürsten',
    icon: '🐾',
    quality: 'epic',
    price: 1600,
    kind: 'gear',
    slot: 'feet',
    lvl: 15,
    armor: 26,
    str: 2,
    sta: 4,
    int: 2,
    lore: 'Lautlos wie er. Bis zum ersten Kronkorken.',
  },
  haferl: {
    name: 'Haferlschuhe',
    icon: '👞',
    quality: 'common',
    price: 25,
    kind: 'gear',
    slot: 'feet',
    lvl: 1,
    armor: 6,
    lore: 'Eingelaufen von drei Generationen.',
  },
  stiefel: {
    name: 'Wanderstiefel',
    icon: '🥾',
    quality: 'uncommon',
    price: 120,
    kind: 'gear',
    slot: 'feet',
    lvl: 4,
    armor: 10,
    sta: 1,
    lore: 'Kennen den Steigerwald besser als du.',
  },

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

  // things a quest gives to carry
  gelbesack: {
    name: 'Rolle Gelbe Säcke',
    icon: '🟨',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Abholung ist am Donnerstag. Nicht am Mittwoch!',
  },
  diebesgut: {
    name: 'Claudias Diebesgut',
    icon: '📦',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Bier, Schnaps, Zigaretten. Das Nötigste eben.',
  },
  leinen: {
    name: 'Ballen Leinen',
    icon: '🧵',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Riecht nach Bach und ein bisschen nach Waschbär.',
  },
  // filled at the brook, for the Johannifeuer: the hero carries `max` at once
  // the steam buggy that blew up on the field east of Kleinwachenroth
  buggyteil: {
    name: 'Buggyteil',
    icon: '🔩',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Zahnrad, Feder oder Ventil. Oder ein Löffel. Bernhard nimmt alles.',
  },
  // from the Schwallclub's store to the Kellerfest
  festzeug: {
    name: 'Festzeug',
    icon: '🍻',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Bierbank, Fässla, Lampion oder Zapfhahn. Schwer ist alles.',
  },
  // the Christmas trees the Schwallclub collects after Epiphany, and the money tied to them
  christbaum: {
    name: 'Christbaum mit Kuvert',
    icon: '🎄',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Nadelt. Am Kuvert steht: Für die Kita. Nicht für Pasi.',
  },
  spenden: {
    name: 'Spenden für die Kita',
    icon: '✉️',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Acht Kuverts, 160 Euro. Pasi hat zweimal nachgezählt.',
  },
  // for the Kinderfasching in the Ebrachtalhalle
  lichterkette: {
    name: 'Lichterkette',
    icon: '💡',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Zwanzig Lämpchen, achtzehn gehen. Wie jedes Jahr.',
  },
  lautsprecher: {
    name: 'Lautsprecher vom Toxicity',
    icon: '🔊',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Auf dem Regler klebt ein Zettel: NICHT UNTER 11.',
  },
  // carried between the fire brigade and Bernhard's workshop, there and back
  motor: {
    name: 'Pumpenmotor der Feuerwehr',
    icon: '⚙️',
    quality: 'common',
    price: 0,
    kind: 'quest',
    lore: 'Baujahr 1958. Wiegt einen Zentner und riecht nach Altöl.',
  },
  // bought at the Grönert's while Bernhard wants one: the only thing of a quest with a price
  nos: {
    name: 'Flasche N.O.S.',
    icon: '🧯',
    quality: 'uncommon',
    price: 40,
    kind: 'quest',
    lore: 'Nitro-Odem-Sud. Vor Gebrauch nicht schütteln. Nach Gebrauch gut festhalten.',
  },
  wasser: {
    name: 'Eimer Wasser',
    icon: '🪣',
    quality: 'common',
    price: 0,
    kind: 'quest',
    max: 2,
    lore: 'Aus dem Bach am Sportplatz. Nicht trinken.',
  },

  // spell scrolls: read one to learn its spell (spells.js)
  rolle_heil: {
    name: 'Schriftrolle: Heilende Woge',
    icon: '📜',
    quality: 'uncommon',
    price: 15,
    kind: 'scroll',
    spell: 'heal',
    lvl: 3,
    lore: 'Zul’moks Handschrift. Lesbar ist anders.',
  },
  rolle_regen: {
    name: 'Schriftrolle: Lebensquell',
    icon: '📜',
    quality: 'uncommon',
    price: 25,
    kind: 'scroll',
    spell: 'regen',
    lvl: 4,
    lore: 'Am Rand klebt etwas. Besser nicht fragen.',
  },
  rolle_kraft: {
    name: 'Schriftrolle: Bärenkraft',
    icon: '📜',
    quality: 'uncommon',
    price: 50,
    kind: 'scroll',
    spell: 'might',
    lvl: 6,
    lore: 'Riecht nach Bär. Woher auch immer.',
  },
  rolle_flamme: {
    name: 'Schriftrolle: Flammenschock',
    icon: '📜',
    quality: 'uncommon',
    price: 40,
    kind: 'scroll',
    spell: 'flame',
    lvl: 5,
    lore: 'Die Ecken sind angekokelt.',
  },
  rolle_stein: {
    name: 'Schriftrolle: Steinhaut',
    icon: '📜',
    quality: 'rare',
    price: 75,
    kind: 'scroll',
    spell: 'stone',
    lvl: 7,
    lore: 'Schwerer, als Pergament sein sollte.',
  },
  rolle_kette: {
    name: 'Schriftrolle: Kettenblitz',
    icon: '📜',
    quality: 'rare',
    price: 200,
    kind: 'scroll',
    spell: 'chain',
    lvl: 10,
    lore: 'Knistert, wenn man sie aufrollt.',
  },
};

// What a trader sells, by the villager's id. A quest's thing is on the
// shelf only while the quest wants it.
export const SHOPS = {
  groenert: ['knueppel', 'mistgabel', 'hackl', 'stab', 'kappe', 'wams', 'lederhose', 'haferl', 'stiefel', 'kettenhemd', 'nos'],
  claudia: ['heiltrank', 'manatrank'],
  zulmok: ['rolle_heil', 'rolle_regen', 'rolle_flamme', 'rolle_kraft', 'rolle_stein', 'rolle_kette'],
  waltraud: ['beutel'],
};

// What the inn brews: the potion, its herbs, and what the brewing costs.
export const RECIPES = [
  {make: 'heiltrank', needs: [['kraut', 2]], fee: 5},
  {make: 'manatrank', needs: [['pilz', 2]], fee: 5},
];

/** @return {string} What an item is: 'junk', 'gear', 'potion', 'scroll', 'herb', 'bag' or 'quest'. */
export const kindOf = id => ITEMS[id].kind || 'junk';

/** @return {number} What a trader asks for an item. */
export const buyPrice = id => ITEMS[id].price * 4;

// What each kind of beast may carry: copper per level (from, to), items with
// their chance, and `one` of a list for sure.
const DROPS = {
  boar: {
    coins: [2, 6],
    items: [
      ['hauer', 0.45],
      ['schwarte', 0.35],
      ['keule', 0.2],
      ['beil', 0.02],
      ['kappe', 0.03],
      ['haferl', 0.03],
    ],
  },
  wolf: {
    coins: [3, 8],
    items: [
      ['pelz', 0.4],
      ['zahn', 0.45],
      ['wolfsweste', 0.04],
      ['stiefel', 0.03],
      ['beil', 0.02],
    ],
  },
  maggot: {
    coins: [1, 3],
    items: [
      ['schleim', 0.6],
      ['kappe', 0.02],
    ],
  },
  buck: {
    coins: [2, 7],
    items: [
      ['geweih', 0.35],
      ['rehfell', 0.25],
      ['lederhose', 0.04],
      ['trachtenhose', 0.015],
      ['feuerhelm', 0.005],
    ],
  },
  waschbaer: {
    coins: [2, 7],
    items: [
      ['waschbaerfell', 0.4],
      ['socke', 0.35],
      ['haferl', 0.03],
      ['kappe', 0.03],
    ],
  },
  dieb: {
    coins: [4, 10],
    items: [
      ['dietrich', 0.4],
      ['seidla', 0.2],
      ['kappe', 0.04],
    ],
  },
  keiler: {
    coins: [25, 40],
    items: [
      ['altehauer', 1],
      ['schwarte', 1],
      ['keule', 0.8],
      ['keilerzahn', 0.35],
      ['trachtenhose', 0.2],
    ],
  },
  bursche: {
    coins: [3, 8],
    items: [
      ['seidla', 0.5],
      ['kerwaband', 0.35],
      ['lederhose', 0.04],
      ['haferl', 0.04],
    ],
  },
  alpha: {
    coins: [8, 14],
    items: [
      ['pelz', 0.6],
      ['zahn', 0.6],
      ['wolfsweste', 0.1],
      ['kettenhemd', 0.05],
      ['fuerstenpfoten', 0.02],
    ],
  },
  // and one piece of his armour, always (`one`)
  fuerst: {
    coins: [60, 90],
    items: [
      ['pelz', 1],
      ['zahn', 1],
      ['kettenhemd', 0.3],
    ],
    one: ['fuerstenhaube', 'fuerstenpelz', 'fuerstenhose', 'fuerstenpfoten'],
  },
  wolpertinger: {
    coins: [20, 35],
    items: [
      ['wolpertingergeweih', 1],
      ['rehfell', 1],
      ['kettenhemd', 0.25],
      ['feuerhelm', 0.25],
    ],
  },
};

// Anything at all, now and then: a lost beer mug.
const STRAY = [['seidla', 0.05]];

export const BAG_SLOTS = 16;
// With every bag bought (server/src/db.rs BAG_MAX).
export const BAG_MAX = 32;
export const STACK = 20;

/**
 * What a slain beast carries.
 * @param {string} kind
 * @param {number} level
 * @param {function(): number=} rand
 * @return {{copper: number, items: !Array<string>}} Item ids, one per piece.
 */
export function roll(kind, level, rand = Math.random) {
  const d = DROPS[kind];
  if (!d) {
    return {copper: 0, items: []};
  }
  const [lo, hi] = d.coins;
  const copper = Math.round(level * (lo + rand() * (hi - lo)));
  const items = [...d.items, ...STRAY].filter(([, chance]) => rand() < chance).map(([id]) => id);
  if (d.one) {
    items.push(d.one[Math.floor(rand() * d.one.length)]);
  }
  return {copper, items};
}

/**
 * Copper as gold, silver and copper.
 * @param {number} copper
 * @return {{g: number, s: number, c: number}}
 */
export function coins(copper) {
  return {g: Math.floor(copper / 10000), s: Math.floor(copper / 100) % 100, c: copper % 100};
}

/**
 * Money as the chat writes it: "1 Gold 4 Silber 20 Kupfer", leaving out what
 * is nought.
 * @param {number} copper
 * @return {string}
 */
export function moneyText(copper) {
  const {g, s, c} = coins(copper);
  const parts = [
    [g, 'Gold'],
    [s, 'Silber'],
    [c, 'Kupfer'],
  ].filter(([n]) => n);
  return parts.length ? parts.map(([n, w]) => `${n} ${w}`).join(' ') : '0 Kupfer';
}

/**
 * An empty bag: slots of [id, count], null when free.
 * @return {!Array<?Array>}
 */
export const newBag = () => Array(BAG_SLOTS).fill(null);

// Check the whole delivery before adding any of it to the bag.
export function canStow(bag, id, amount = 1) {
  const stacks = kindOf(id) !== 'gear';
  for (const slot of bag) {
    if (!slot) {
      amount -= stacks ? STACK : 1;
    } else if (stacks && slot[0] === id) {
      amount -= STACK - slot[1];
    }
    if (amount <= 0) {
      return true;
    }
  }
  return false;
}

/**
 * Puts one piece into the bag: onto a stack of its kind with room, or into
 * a free slot.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {boolean} Whether it fitted.
 */
export function stow(bag, id) {
  // gear does not stack
  const stack = kindOf(id) !== 'gear' && bag.find(s => s && s[0] === id && s[1] < STACK);
  if (stack) {
    stack[1]++;
    return true;
  }
  const free = bag.indexOf(null);
  if (free < 0) {
    return false;
  }
  bag[free] = [id, 1];
  return true;
}

/**
 * Sells the stack in a slot.
 * @param {!Array<?Array>} bag
 * @param {number} slot
 * @return {number} Copper paid.
 */
export function sell(bag, slot) {
  const s = bag[slot];
  if (!s) {
    return 0;
  }
  bag[slot] = null;
  return ITEMS[s[0]].price * s[1];
}

/**
 * A bag from a save, with anything unknown or broken left out.
 * @param {*} saved
 * @return {!Array<?Array>}
 */
export function bagFrom(saved) {
  if (!Array.isArray(saved)) {
    return newBag();
  }
  // as long as it was: bags bought made it longer
  const bag = Array(Math.min(BAG_MAX, Math.max(BAG_SLOTS, saved.length))).fill(null);
  saved.slice(0, bag.length).forEach((s, i) => {
    if (Array.isArray(s) && s[0] in ITEMS && Number.isInteger(s[1]) && s[1] > 0) {
      bag[i] = [s[0], Math.min(s[1], kindOf(s[0]) === 'gear' ? 1 : STACK)];
    }
  });
  return bag;
}

/**
 * Sews a bought bag on: more slots, up to BAG_MAX.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {boolean} Whether the hero can carry one more.
 */
export function grow(bag, id) {
  const more = ITEMS[id].slots;
  if (bag.length + more > BAG_MAX) {
    return false;
  }
  bag.push(...Array(more).fill(null));
  return true;
}

/**
 * How many of an item are in the bag.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @return {number}
 */
export const count = (bag, id) => bag.reduce((n, s) => n + (s && s[0] === id ? s[1] : 0), 0);

/**
 * Takes n of an item out of the bag, from the last stacks first.
 * @param {!Array<?Array>} bag
 * @param {string} id
 * @param {number} n
 * @return {boolean} Whether there were that many.
 */
export function take(bag, id, n = 1) {
  if (count(bag, id) < n) {
    return false;
  }
  for (let i = bag.length - 1; i >= 0 && n > 0; i--) {
    const s = bag[i];
    if (s && s[0] === id) {
      const k = Math.min(n, s[1]);
      s[1] -= k;
      n -= k;
      if (!s[1]) {
        bag[i] = null;
      }
    }
  }
  return true;
}

/**
 * Worn gear from a save: slot to item id, only what fits the slot.
 * @param {*} saved
 * @return {!Object<string, string>}
 */
export function gearFrom(saved) {
  const gear = {};
  for (const [slot] of SLOTS) {
    const id = saved && typeof saved === 'object' ? saved[slot] : null;
    if (typeof id === 'string' && ITEMS[id]?.slot === slot) {
      gear[slot] = id;
    }
  }
  return gear;
}

/**
 * Everything worn adds up: stats, and the weapon's power (bare fists 0.8).
 * @param {!Object<string, string>} gear
 * @return {{str: number, sta: number, int: number, armor: number, power: number}}
 */
export function gearStats(gear) {
  const out = {str: 0, sta: 0, int: 0, armor: 0, power: gear.weapon ? ITEMS[gear.weapon].power : 0.8};
  for (const id of Object.values(gear)) {
    for (const [k] of STATS) {
      out[k] += ITEMS[id][k] || 0;
    }
  }
  return out;
}

/**
 * How much of a beast's bite armour takes away: more against weak beasts,
 * at most 60 %.
 * @param {number} armor
 * @param {number} level The beast's.
 * @return {number} 0..0.6
 */
export const armorCut = (armor, level) => Math.min(0.6, armor / (armor + 40 + 15 * level));
