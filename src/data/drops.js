// What each kind of beast may carry: copper per level (from, to), items with
// their chance, and `one` of a list for sure.
export const DROPS = {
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
export const STRAY = [['seidla', 0.05]];
