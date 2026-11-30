/**
 * @fileoverview Who lives and works in Wachenroth besides the quest givers:
 * how they look, what they do and where. Plain data for ambient.js.
 */

// How people look (see makeVillager in actors.js).
export const LOOKS = {
  pasi: {shirt: '#eef2f8', vest: '#2a5aa8', pants: '#3a3a48', long: true, hair: '#e8d090', beard: '#d8b878'},
  mara: {shirt: '#f4efe0', dress: '#8a1f2a', apron: true, hair: '#3a2418'},
  michi: {shirt: '#6a8a4a', pants: '#4a3322', hat: '#5a4a2a', hair: '#4a3020', beard: '#4a3020'},
  bernhard: {shirt: '#5a6a7a', pants: '#4a5a6a', long: true, hair: '#2a2018', beard: '#2a2018'},
  josef: {shirt: '#f0ece0', vest: '#1a1a1a', pants: '#1a1a1a', long: true, hat: '#1a1a1a', hair: '#6a4a2a', beard: '#6a4a2a'},
  doris: {shirt: '#f4efe0', dress: '#5a3a7a', apron: true, hair: '#b8b0a8', fat: true},
  gumbrecht: {shirt: '#e86a1a', pants: '#3a3a3a', long: true, helmet: '#f4f4f0', hair: '#5a4a3a'},
  groenert: {shirt: '#3a5a3a', pants: '#3a3a2a', long: true, hair: '#8a8a8a', beard: '#8a8a8a', fat: true},
  claudia: {shirt: '#f8e040', dress: '#1a4a9a', apron: true, hair: '#c89040'},
  man1: {shirt: '#f0ece0', vest: '#3a5a2a', pants: '#5a3a20', hat: '#3a4a2a', hair: '#5a3a20'},
  man2: {shirt: '#d8c8a0', pants: '#4a3322', hair: '#2a1a10', beard: '#2a1a10'},
  man3: {shirt: '#e8e4d8', vest: '#5a2a1a', pants: '#3a3a3a', long: true, hat: '#4a4a4a', hair: '#d8d8d0', beard: '#d8d8d0', fat: true},
  man4: {shirt: '#8a2a2a', pants: '#3a2a1a', hair: '#8a5a30'},
  woman1: {shirt: '#f4efe0', dress: '#2a4a8a', apron: true, hair: '#c8a060'},
  woman2: {shirt: '#f4efe0', dress: '#6a2a2a', apron: true, hair: '#4a2a18'},
  woman3: {shirt: '#e8e0d0', dress: '#3a3a3a', apron: true, hair: '#d0ccc8', fat: true},
  woman4: {shirt: '#f8f4e8', dress: '#2a6a5a', hair: '#7a3a1a'},
  kid1: {kid: true, shirt: '#e8d040', pants: '#5a3a20', hair: '#c89048'},
  kid2: {kid: true, shirt: '#f0f0f0', dress: '#d04060', hair: '#e0c070'},
  kid3: {kid: true, shirt: '#5a8ad0', pants: '#3a3a5a', long: true, hair: '#4a2a18'},
  kid4: {kid: true, shirt: '#f4efe0', dress: '#40a060', hair: '#8a4a20'},
  worker: {shirt: '#2a4a8a', pants: '#2a4a8a', long: true, helmet: '#f0c020', hair: '#4a3020'},
  worker2: {shirt: '#2a4a8a', pants: '#2a4a8a', long: true, helmet: '#f0c020', hair: '#2a1a10', beard: '#2a1a10'},
  fireman: {shirt: '#1a2a4a', pants: '#1a2a4a', long: true, helmet: '#e0e0d8', hair: '#3a2a1a', beard: '#3a2a1a'},
  farmer: {shirt: '#a8b8c8', pants: '#4a4a3a', long: true, hat: '#8a7a50', hair: '#6a5a40', beard: '#6a5a40'},
  priest: {shirt: '#1a1a1a', pants: '#1a1a1a', long: true, hair: '#9a9a9a'},
  teacher: {shirt: '#f4a0b0', pants: '#3a4a6a', long: true, hair: '#a06030'},
  troll1: {troll: true, skin: '#5a8ab8', hair: '#5a8ab8', pants: '#6a4a2a', mohawk: '#d0401a'},
  troll2: {troll: true, skin: '#4a9a8a', hair: '#4a9a8a', pants: '#4a3a2a', mohawk: '#e8d040'},
};

// Where villagers like to go.
const VILLAGE = [
  'church', 'townhall', 'bakery', 'butcher', 'adler', 'inn', 'maras', 'bank', 'school', 'hall', 'firestation',
  'kindergarten', 'schreinerei', 'club', 'dentist', 'linsner', 'market', 'market', 'lavite', 'cemetery', 'drinks',
];

// The middle of the village.
const CENTRE = ['church', 'townhall', 'market', 'market', 'adler', 'inn', 'maras', 'schreinerei', 'bank', 'dentist', 'linsner'];

// Everybody. name and title make the plate (no name: the title alone, in
// the plate's name line); group picks what they say (see ambient-talk.js);
// job and its fields what they do:
// - stroll: walk between places (POIs, or 'market'), now and then home
//   (with homeHold and homeAct there);
// - vendor: stand behind market stall `stall`;
// - stand: stay at a POI's door (`at`), doing act with hold;
// - seat: sit at the beer table by the club or the Grüner Baum, the bench
//   by the church or the camp fire;
// - haul: work at `from` (a woodpile or a POI) with tool and work act, carry
//   load to one of `to`, and again;
// - guard: stand by village gate `gate`; patrol: walk between gates;
// - kids: play tag in `area`; farm: work the wheat field; fish: at the dock
//   or on the shore; camp: chop, train, or stand by the fire at the Horde
//   camp.
export const CAST = [
  // the Schwallclub, the hero's guild
  {name: 'Pasi', title: 'Schwallclub', look: 'pasi', group: 'club', job: 'stroll', home: 'club', homeHold: 'mug', homeAct: 'mug', places: ['maras', 'adler', 'bakery', 'drinks', 'market'],
    says: ['Perkele!', 'Wer will an K1? Selbstg\'macht!', 'In Finnland is des Bier stärker.', 'Sauna is wie Bier, nur heißer.']},
  {name: 'Mara', title: 'Schwallclub', look: 'mara', group: 'club', job: 'stroll', home: 'maras', homeAct: '', places: ['club', 'market', 'bakery', 'butcher'],
    says: ['Heut gibt\'s Schäufele in der Marktschänke!', 'Kommt\'s rein, die Marktschänke hat offen!', 'Wer hat sei Seidla net zahlt?']},
  {name: 'Michi', title: 'Schwallclub', look: 'michi', group: 'club', job: 'stroll', home: 'schul22', homeHold: 'basket', homeAct: 'basket', places: ['club', 'club', 'bakery', 'market'],
    says: ['Meine Hennen ham heut sieben Eier g\'legt!', 'Hat wer mei Henne g\'sehn? Die Berta is wieder ausbüxt.', 'Frische Eier, wer mag?']},
  {name: 'Bernhard', title: 'Schwallclub', look: 'bernhard', group: 'club', job: 'stroll', home: 'club', homeHold: 'mug', homeAct: 'mug', places: ['garage', 'drinks', 'maras', 'firestation'],
    says: ['Mechanic Monkeys: mir richten alles. Sogar Wagenräder.', 'Wer hat scho\' wieder sein Karren in Graben g\'fahren?', 'Des quietscht? Des muss so.']},
  {name: 'Josef', title: 'Schwallclub', look: 'josef', group: 'club', job: 'stroll', home: 'schreinerei', homeHold: 'hammer', homeAct: 'hammer', places: ['club', 'club', 'adler', 'linsner'],
    says: ['Wer misst, misst Mist. I mess zweimal.', 'Des Holz is guat, des wird a schöner Tisch.', 'Eiche hält ewig.']},
  {name: 'Stammgast', title: 'Schwallclub', look: 'man3', group: 'club', job: 'seat', seat: 'club', hold: 'mug'},
  {name: 'Stammgast', title: 'Schwallclub', look: 'man2', group: 'club', job: 'seat', seat: 'club', hold: 'mug'},

  // the cast from the village
  {name: 'Doris', look: 'doris', group: 'villager', job: 'stroll', home: 'schul22', places: ['bakery', 'church', 'butcher', 'market', 'cemetery'], hold: 'basket',
    says: ['Michi, zieh dir a Jacken an!', 'Der Bub kümmert sich mehr um sei Hennen als um sei Mutter.']},
  {name: 'Gumbrecht', title: 'Baufirma', look: 'gumbrecht', group: 'worker', job: 'haul', from: 'gumbrecht', tool: 'shovel', work: 'dig', load: 'sack', to: ['works', 'townhall', 'hall'],
    says: ['Mein Minibagger schafft mehr wie zehn Peons!', 'Die Straß muss auf, des hilft nix.']},
  {name: 'Grönert', title: 'Lagerhaus', look: 'groenert', group: 'villager', job: 'haul', from: 'warehouse', work: '', load: 'sack', to: ['sammelstelle', 'firestation', 'bakery'],
    says: ['Im Lagerhaus is Saatgut kommen.', 'Futter für die Hennen? Frag\'n Michi.']},
  {name: 'Claudia', title: 'Edeka', look: 'claudia', group: 'villager', job: 'stand', at: 'shop', act: '',
    says: ['Die Edeka hat bis achte offen!', 'Frische Brezn san aus, kommt\'s morgen wieder.', 'Heut im Angebot: Bier. Wie immer.']},

  // villagers about their day
  {title: 'Dorfbewohner', look: 'man1', group: 'villager', job: 'stroll', places: VILLAGE},
  {title: 'Dorfbewohner', look: 'man2', group: 'villager', job: 'stroll', places: VILLAGE, hold: 'bread'},
  {title: 'Dorfbewohner', look: 'man3', group: 'villager', job: 'stroll', places: VILLAGE},
  {title: 'Dorfbewohner', look: 'man4', group: 'villager', job: 'stroll', places: VILLAGE},
  {title: 'Dorfbewohnerin', look: 'woman1', group: 'villager', job: 'stroll', places: VILLAGE, hold: 'basket'},
  {title: 'Dorfbewohnerin', look: 'woman2', group: 'villager', job: 'stroll', places: VILLAGE},
  {title: 'Dorfbewohnerin', look: 'woman3', group: 'villager', job: 'stroll', places: VILLAGE, hold: 'basket'},
  {title: 'Dorfbewohnerin', look: 'woman4', group: 'villager', job: 'stroll', places: VILLAGE, hold: 'bread'},
  {title: 'Dorfbewohner', look: 'man1', group: 'villager', job: 'stroll', places: VILLAGE},
  {title: 'Dorfbewohnerin', look: 'woman2', group: 'villager', job: 'stroll', places: VILLAGE, hold: 'basket'},
  {title: 'Dorfbewohner', look: 'man2', group: 'villager', job: 'stroll', places: CENTRE},
  {title: 'Dorfbewohnerin', look: 'woman4', group: 'villager', job: 'stroll', places: CENTRE, hold: 'basket'},
  {title: 'Dorfbewohner', look: 'man3', group: 'villager', job: 'stroll', places: CENTRE},
  {title: 'Dorfbewohnerin', look: 'woman1', group: 'villager', job: 'stroll', places: CENTRE, hold: 'bread'},
  {title: 'Dorfbewohnerin', look: 'woman2', group: 'villager', job: 'stroll', places: ['market', 'market', 'church', 'bakery'], hold: 'basket'},
  {title: 'Dorfbewohner', look: 'man1', group: 'villager', job: 'stroll', places: ['market', 'market', 'adler', 'inn']},
  {title: 'Dorfbewohner', look: 'man3', group: 'villager', job: 'stand', at: 'adler', act: 'mug', hold: 'mug'},
  {title: 'Dorfbewohner', look: 'man4', group: 'villager', job: 'stand', at: 'adler', act: ''},
  {title: 'Gast', look: 'man1', group: 'villager', job: 'seat', seat: 'inn', hold: 'mug'},
  {title: 'Gast', look: 'woman2', group: 'villager', job: 'seat', seat: 'inn', hold: 'mug'},
  {title: 'Gast', look: 'man2', group: 'villager', job: 'seat', seat: 'inn', hold: 'mug'},
  {title: 'Dorfbewohner', look: 'man4', group: 'villager', job: 'seat', seat: 'church'},
  {title: 'Dorfbewohnerin', look: 'woman3', group: 'villager', job: 'seat', seat: 'church'},
  {title: 'Dorfbewohnerin', look: 'woman1', group: 'villager', job: 'stand', at: 'bakery', act: '', hold: 'bread'},
  {title: 'Dorfbewohnerin', look: 'woman4', group: 'villager', job: 'stand', at: 'bakery', act: '', hold: 'basket'},
  {title: 'Pfarrer', look: 'priest', group: 'villager', job: 'stroll', places: ['church', 'cemetery', 'church', 'townhall'],
    says: ['Grüß Gott.', 'Am Sonntag um zehne is Messe in St. Gertrud.', 'Gott segne euch, auch die Orks.']},
  {title: 'Feuerwehr', look: 'fireman', group: 'villager', job: 'stand', at: 'firestation', act: '',
    says: ['Am Samstag is Feuerwehrfest!', 'Wo\'s brennt, san mir da.']},
  {title: 'Feuerwehr', look: 'fireman', group: 'villager', job: 'stand', at: 'firestation', act: 'mug', hold: 'mug'},

  // the market on the square
  {title: 'Bäckerei', look: 'woman1', group: 'villager', job: 'vendor', stall: 0},
  {title: 'Metzgerei Braun', look: 'man2', group: 'villager', job: 'vendor', stall: 1},
  {title: 'Fischhändler', look: 'man1', group: 'villager', job: 'vendor', stall: 2},
  {title: 'Obst und Gemüse', look: 'woman2', group: 'villager', job: 'vendor', stall: 3},
  {name: 'Zun\'ja', title: 'Gewürzhändler', look: 'troll2', group: 'troll', job: 'vendor', stall: 4},

  // Röckelein
  {title: 'Röckelein', look: 'worker', group: 'worker', job: 'haul', from: 'works', tool: 'shovel', work: 'dig', load: 'sack', to: ['depot']},
  {title: 'Röckelein', look: 'worker2', group: 'worker', job: 'haul', from: 'depot', tool: '', work: '', load: 'sack', to: ['works']},
  {title: 'Röckelein', look: 'worker2', group: 'worker', job: 'stand', at: 'works', act: 'hammer', hold: 'hammer'},
  {title: 'Röckelein', look: 'worker', group: 'worker', job: 'stand', at: 'depot', act: 'dig', hold: 'shovel'},

  // the Kita Villa Kunterbunt and the playground
  {title: 'Erzieherin', look: 'teacher', group: 'villager', job: 'stand', at: 'kindergarten', act: '',
    says: ['Nicht so wild, Kinder!', 'Max, runter vom Zaun!', 'Gleich gibt\'s Brotzeit!']},
  {title: 'Kind', look: 'kid1', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid2', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid3', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid4', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid1', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid4', group: 'kid', job: 'kids', area: 'kindergarten'},
  {title: 'Kind', look: 'kid3', group: 'kid', job: 'kids', area: 'playground'},
  {title: 'Kind', look: 'kid2', group: 'kid', job: 'kids', area: 'playground'},
  {title: 'Kind', look: 'kid1', group: 'kid', job: 'kids', area: 'playground'},

  // the Horde: peons carry wood to the ovens, grunts keep the gates
  {title: 'Peon', model: 'peon', group: 'peon', job: 'haul', from: 'woodpile', tool: 'axe', work: 'chop', load: 'log', to: ['bakery', 'inn', 'adler', 'club']},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'haul', from: 'woodpile', tool: 'axe', work: 'chop', load: 'log', to: ['butcher', 'maras', 'townhall']},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'haul', from: 'woodpile', tool: 'axe', work: 'chop', load: 'log', to: ['bakery', 'schreinerei', 'inn']},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'haul', from: 'woodpile', tool: '', work: '', load: 'sack', to: ['market', 'adler', 'maras']},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'haul', from: 'woodpile', tool: 'axe', work: 'chop', load: 'log', to: ['school', 'hall', 'kindergarten']},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'guard', gate: 0},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'guard', gate: 1},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'guard', gate: 2},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'guard', gate: 3},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'patrol', gates: [0, 1]},
  {title: 'Wache', model: 'grunt', group: 'grunt', job: 'patrol', gates: [2, 3]},
  {title: 'Grunt', model: 'grunt', group: 'grunt', job: 'camp', role: 'train'},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'camp', role: 'chop'},
  {title: 'Peon', model: 'peon', group: 'peon', job: 'camp', role: 'sit'},
  {name: 'Zul\'mok', title: 'Schamane', look: 'troll1', group: 'troll', job: 'camp', role: 'fire'},

  // out in the fields and at the pond
  {title: 'Bauer', look: 'farmer', group: 'villager', job: 'farm', hold: 'pitchfork',
    says: ['Die Garben san für\'n Bäck, gell!', 'Die Krähen fressen mir alles weg.', 'Bald is Erntedank.']},
  {title: 'Bäuerin', look: 'woman3', group: 'villager', job: 'farm', hold: 'basket'},
  {name: 'Jabu', title: 'Angler', look: 'troll1', group: 'troll', job: 'fish', where: 'dock',
    says: ['Die Karpfen beißen heut net, Mann.', 'Psst! Du verscheuchst die Fische, Mann.', 'Der große Karpfen, der gehört mir, Mann.']},
  {title: 'Angler', look: 'man3', group: 'villager', job: 'fish', where: 'shore',
    says: ['Psst!', 'Gestern hab i an Karpfen g\'habt, so groß!', 'Aischgründer Karpfen, des is was G\'scheits.']},
];
