// Spawn areas for local play. tools/export-spawns.js uses the same areas on the game map.

// Where the beasts live: centre, radius, how many; `levels` when they are
// not the usual ones of their kind.
export const DENS = [
  {kind: 'boar', x: 1250, y: 1330, r: 150, n: 16},
  {kind: 'wolf', x: 1620, y: 120, r: 100, n: 10},
  {kind: 'keiler', x: 2040, y: 1070, r: 4, n: 1},
  // the kindergarten's garden
  {kind: 'maggot', x: 1433, y: 778, r: 8, n: 10},
  // the two thieves who broke into Claudia's shop, hiding at the old station
  // only while the quest is under way (on the server: while anyone has it)
  {kind: 'dieb', x: 1660.7, y: 1090.9, r: 10, n: 2, levels: [5, 6], quest: 'diebe'},
  // raccoons on the bank of the Reiche Ebrach, with Murk's linen in their dens
  {kind: 'waschbaer', x: 2205, y: 1000, r: 30, n: 8, levels: [4, 6]},
  // bucks in the crops, to grind on: the farther out, the stronger
  {kind: 'buck', x: 1450, y: 400, r: 70, n: 8, levels: [4, 6]},
  {kind: 'buck', x: 1500, y: 1660, r: 80, n: 8, levels: [7, 9]},
  {kind: 'buck', x: 300, y: 720, r: 100, n: 8, levels: [10, 13]},
  // more to grind on all round the village, up to the hero's last levels
  {kind: 'buck', x: 760, y: 560, r: 80, n: 8, levels: [3, 5]},
  {kind: 'boar', x: 950, y: 280, r: 110, n: 10, levels: [3, 5]},
  {kind: 'buck', x: 2080, y: 690, r: 80, n: 8, levels: [5, 7]},
  {kind: 'wolf', x: 2000, y: 200, r: 90, n: 8, levels: [6, 8]},
  {kind: 'boar', x: 1850, y: 1640, r: 100, n: 10, levels: [8, 10]},
  {kind: 'wolf', x: 500, y: 1600, r: 120, n: 10, levels: [11, 14]},
  {kind: 'wolf', x: 220, y: 1080, r: 90, n: 8, levels: [14, 17]},
  {kind: 'boar', x: 2300, y: 1560, r: 100, n: 10, levels: [16, 19]},
  // deep in the Steigerwald up north: a pack too strong to face alone
  {kind: 'alpha', x: 1207, y: 70, r: 22, n: 4, levels: [12, 13]},
  {kind: 'fuerst', x: 1207, y: 62, r: 3, n: 1, levels: [15, 15]},
  // the wolves that guard the sword in the stone, while somebody is after it
  {kind: 'wolf', x: 1600, y: 150, r: 9, n: 2, quest: 'schwert'},
  // the lads from Höchstadt who stole the maypole, stranded by the road east
  {kind: 'bursche', x: 2170, y: 1200, r: 14, n: 6, levels: [4, 5], quest: 'burschen'},
  // restless ghosts on the meadow across the river from the Horde camp, for
  // whoever drank Zul'mok's brew
  {kind: 'geist', x: 1095, y: 1170, r: 16, n: 5, levels: [4, 5], quest: 'gebraeu'},
  // the Wolpertinger in its clearing (trees.js) deep in the eastern wood: for two
  {kind: 'wolpertinger', x: 2240, y: 400, r: 3, n: 1, levels: [10, 10]},
];

// The ride from the Förster to the Wolpertinger's clearing, along the forest
// tracks: trees.js keeps it open and grassy, so it shows the way.
export const RIDE = [
  1754, 230, 1822, 266, 1862, 283, 1898, 292, 1970, 291, 1986, 283, 2031, 218, 2069, 244, 2125, 259, 2177, 291, 2131, 339, 2145, 358, 2181,
  380, 2231, 395,
];

export const ITEM_DENS = [
  {what: 'sheaf', x: 955, y: 1040, r: 55, n: 12},
  {what: 'carp', x: 1153, y: 1561, r: 0, n: 6},
  // the kegs the drinks lorry lost in the bend by the drinks market
  {what: 'keg', x: 1860, y: 1313, r: 30, n: 8},
  // the sword in the stone, among the wolves
  {what: 'sword', x: 1600, y: 150, r: 0, n: 1},
  // weeds in the front gardens of the Ringstraße
  {what: 'unkraut', x: 1097.8, y: 608.3, r: 40, n: 12},
  // Herbert's garden gnomes, hidden round An der Leite, and the leaves there
  {what: 'zwerg', x: 1859, y: 630, r: 55, n: 7},
  {what: 'laub', x: 1859, y: 630, r: 40, n: 14},
  // woad for Waltraud's blue dye, on the field south-east of Murk
  {what: 'waid', x: 1954, y: 905, r: 30, n: 10},
  // herbs for the inn's potions, here and there; each grows again elsewhere
  {what: 'kraut', x: 1250, y: 1330, r: 140, n: 6, roam: true},
  {what: 'kraut', x: 760, y: 560, r: 80, n: 4, roam: true},
  {what: 'kraut', x: 2100, y: 1000, r: 110, n: 5, roam: true},
  {what: 'kraut', x: 650, y: 417, r: 50, n: 3, roam: true},
  {what: 'pilz', x: 783, y: 760, r: 25, n: 4, roam: true},
  {what: 'pilz', x: 1750, y: 228, r: 60, n: 5, roam: true},
  {what: 'pilz', x: 2011, y: 1061, r: 70, n: 5, roam: true},
  {what: 'pilz', x: 1636, y: 114, r: 40, n: 3, roam: true},
  // beech logs for La Vite's oven, in the wood west of the Edeka
  {what: 'scheit', x: 783, y: 760, r: 20, n: 9},
  // Michi's hens, run off round his yard
  {what: 'henne', x: 1422, y: 598, r: 30, n: 8},
  // the Kerwa's barrels, buried round the fairground
  {what: 'fass', x: 1297, y: 958, r: 90, n: 3},
  // the stolen maypole, where the lads from Höchstadt got stuck with it
  {what: 'maibaum', x: 2170, y: 1200, r: 0, n: 1},
  // the butcher's sow, run off behind his shop
  {what: 'sau', x: 1326, y: 772, r: 0, n: 1},
  // the Johannifeuer out of hand on the sports ground, and where to fill
  // buckets on the bank of the brook beside it
  {what: 'brand', x: 540, y: 500, r: 16, n: 10},
  {what: 'wasser', x: 507, y: 526.7, r: 0, n: 1},
  {what: 'wasser', x: 524.3, y: 531.3, r: 0, n: 1},
  {what: 'wasser', x: 540, y: 539, r: 0, n: 1},
  {what: 'wasser', x: 555.4, y: 547.3, r: 0, n: 1},
  // what is left of the steam buggy that blew up on the field east of
  // Kleinwachenroth, for Bernhard
  {what: 'buggyteil', x: 1900, y: 1470, r: 35, n: 10},
  // the Kellerfest's things, by the Schwallclub's store across the brook
  {what: 'festzeug', x: 1703, y: 1166, r: 10, n: 8},
  // the Kinderfasching's lights, in the same store, and the speakers the
  // Toxicity put out for it
  {what: 'lichterkette', x: 1700, y: 1152, r: 8, n: 6},
  {what: 'lautsprecher', x: 1212, y: 880, r: 6, n: 3},
  // last year's Christmas trees, put out all over Wachenroth at the street
  // side in front of a house (picked with world.indoors and trees.onRoad)
  ...[
    [1387, 1022.5],
    [1182, 821],
    [1353.8, 631.3],
    [1507, 896],
    [1713, 734],
    [1475.5, 630],
    [1487, 720],
    [1579.5, 837],
    [1328.8, 787.7],
    [1611.5, 654],
    [1588.5, 1003.5],
    [1386, 914.5],
  ].map(([x, y]) => ({what: 'christbaum', x, y, r: 0, n: 1})),
];

// Harmless life: where the critters live, how many, and how close the hero
// may come before they run off.
export const CRITTER_DENS = [
  {kind: 'rabbit', x: 1150, y: 1200, r: 160, n: 10, shy: 7},
  {kind: 'rabbit', x: 2100, y: 1000, r: 120, n: 6, shy: 7},
  {kind: 'crow', x: 950, y: 1040, r: 70, n: 6, shy: 6},
  {kind: 'crow', x: 1500, y: 600, r: 120, n: 5, shy: 6},
  {kind: 'frog', x: 1153, y: 1561, r: 30, n: 6, shy: 2},
  {kind: 'deer', x: 1700, y: 300, r: 80, n: 4, shy: 16},
  {kind: 'deer', x: 1950, y: 1150, r: 60, n: 3, shy: 16},
  {kind: 'sheep', x: 2150, y: 900, r: 40, n: 10, shy: 3},
];
