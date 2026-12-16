// Health and bite are multipliers relative to a boar of the same level.
// Export changes to the multiplayer server with node tools/export-rules.js.
export const BEASTS = {
  boar: {name: 'Wildschwein', icon: '🐗', levels: [1, 3]},
  wolf: {name: 'Steigerwaldwolf', icon: '🐺', levels: [3, 5], aggro: 13, run: 7.2},
  keiler: {name: 'Der Alte Keiler', icon: '🐗', elite: true, hp: 3.5, bite: 1.3},
  // Ten share a small garden. They see only what's right in front of them.
  maggot: {
    name: 'Madenwurm',
    icon: '🐛',
    levels: [2, 3],
    hp: 0.6,
    bite: 0.6,
    aggro: 3,
    run: 3.5,
    roam: 3,
    respawn: 60,
  },
  buck: {name: 'Rehbock', icon: '🦌'},
  alpha: {
    name: 'Leitwolf',
    icon: '🐺',
    voice: 'wolf',
    levels: [12, 13],
    elite: true,
    hp: 4,
    bite: 1.5,
    run: 7.6,
    respawn: 90,
  },
  fuerst: {
    name: 'Der Graue Fürst',
    icon: '🐺',
    voice: 'wolf',
    levels: [15, 15],
    elite: true,
    boss: true,
    hp: 30,
    bite: 2.6,
    aggro: 20,
    run: 7.6,
    roam: 4,
    respawn: 300,
    size: 2.2,
  },
  dieb: {
    name: 'Nachtdieb',
    icon: '🦹',
    voice: 'buck',
    levels: [5, 6],
    questDrop: ['diebesgut', 1],
    hp: 1.3,
    bite: 1.1,
    aggro: 10,
    roam: 6,
    respawn: 120,
  },
  waschbaer: {name: 'Diebischer Waschbär', icon: '🦝', voice: 'buck', questDrop: ['leinen', 0.6]},
  bursche: {name: 'Höchstadter Bursche', icon: '🍺', voice: 'buck'},
  geist: {name: 'Ruheloser Geist', icon: '👻', voice: 'buck'},
  wolpertinger: {
    name: 'Der Wolpertinger',
    icon: '🐇',
    voice: 'wolf',
    elite: true,
    hp: 6,
    bite: 1.6,
    run: 7.6,
    roam: 4,
    respawn: 300,
  },
};

export function beastType(kind) {
  return Object.hasOwn(BEASTS, kind) ? BEASTS[kind] : BEASTS.boar;
}

export function denLevels(den) {
  return den.levels ?? beastType(den.kind).levels ?? [6, 6];
}

export function beastProfile(kind) {
  const {
    name,
    hp = 1,
    bite = 1,
    elite = false,
    boss = false,
    aggro = elite ? 16 : 9,
    run = 6.4,
    roam = 14,
    respawn = elite ? 60 : 25,
    size = elite ? 1.6 : 0.8,
  } = beastType(kind);
  return {name, hp, bite, aggro, run, roam, respawn, size, elite, boss};
}

export function beastStats(kind, level) {
  const {name, hp, bite, aggro, run, roam, respawn, size, elite, boss} = beastProfile(kind);
  return {
    name,
    maxHp: Math.round((40 + 22 * level) * hp),
    hit: [2 + 2 * level, 4 + 3 * level].map(v => Math.round(v * bite)),
    aggro,
    run,
    roam,
    respawn,
    size,
    elite,
    boss,
  };
}
