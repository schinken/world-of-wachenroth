// Quest givers: where they stand (a place of the map), how they look, and
// what they say when they have nothing for you.
export const NPCS = [
  {
    id: 'flo',
    name: 'Rainer',
    title: 'Häuptling von Wachenroth',
    poi: 'townhall',
    look: {shirt: '#2b2b2b', vest: '#7a1f1a', pants: '#3a2a1a', beard: '#3a2a1a', hair: '#2a1f18'},
    chat: 'Wachenroth braucht Leute wie dich. Schau dich um, irgendwer hat immer was zu tun.',
  },
  {
    id: 'metzger',
    name: 'Metzger Braun',
    title: 'Metzgerei Braun',
    poi: 'butcher',
    look: {shirt: '#f2f2ee', apron: true, fat: true, pants: '#3a2a1a', beard: '#8a5a30', hair: '#8a5a30'},
    chat: 'A Bratwurscht geht immer. Komm später wieder.',
  },
  {
    id: 'baeck',
    name: 'Der Bäck',
    title: 'Wachenröther Bäck',
    poi: 'bakery',
    look: {shirt: '#ffffff', hat: 'toque', pants: '#d8d0c0', apron: true, hair: '#c8a060'},
    chat: 'Der Ofen ist heiß, die Brezn sind gleich fertig.',
  },
  {
    id: 'wirtin',
    name: 'Wirtin vom Grünen Baum',
    title: 'Gasthaus Grüner Baum',
    poi: 'inn',
    // brews potions from herbs
    brewer: true,
    look: {shirt: '#f4efe0', dress: '#2f6a3a', apron: true, hair: '#7a3a1a'},
    chat: 'Setz dich, ein Seidla geht aufs Haus. Aber nur eins!',
  },
  {
    id: 'foerster',
    name: 'Der Förster',
    title: 'Wald am Johann-Philipp-Ring',
    poi: 'forest',
    look: {shirt: '#4a6a3a', vest: '#3a4a2a', pants: '#4a3322', hat: '#3a5a2a', beard: '#6a6a6a', hair: '#6a6a6a'},
    chat: 'Im Steigerwald ist es ruhig geworden. Fast zu ruhig.',
  },
  {
    id: 'pasi',
    name: 'Pasi',
    title: 'Schwallclub',
    poi: 'club',
    look: {shirt: '#2a4a8a', vest: '#f2f2ee', pants: '#2a2a2a', beard: '#d8b060', hair: '#e0c070'},
    chat: 'Perkele! Ein Seidla geht immer. Und ein K1 erst recht.',
  },
  {
    id: 'randy',
    name: 'Randy Marsh',
    title: 'Hat seit Tagen nicht geschlafen',
    // by the Hauptstraße, off it
    at: [1467.4, 942.4],
    look: {shirt: '#4a78b8', pants: '#2a3a5a', beard: '#4a2e18', hair: '#4a2e18'},
    chat: 'Ich spiel nur noch eine Runde. Dann geh ich ins Bett. Ehrlich.',
  },
  {
    id: 'kunni',
    name: 'Erzieherin Kunni',
    title: 'Kita Villa Kunterbunt',
    // beside the Kita's door, in the garden
    at: [1424, 767.5],
    look: {shirt: '#f0c84a', dress: '#3a7a5a', apron: true, hair: '#c0502a'},
    chat: 'Ich hab alle Händ voll zu tun. Und der Max hockt scho wieder auf dem Zaun.',
  },
  {
    id: 'pizzaiolo',
    name: 'Alvaro',
    title: 'Pizzeria La Vite',
    poi: 'lavite',
    look: {shirt: '#ffffff', hat: 'toque', apron: true, pants: '#2a2a2a', beard: '#1a1410', hair: '#1a1410'},
    chat: 'Mamma mia, ein Ork! Setz dich, aber fass mir den Ofen net an.',
  },
  {
    id: 'kommandant',
    name: 'Der Kommandant',
    title: 'Feuerwehr Wachenroth',
    poi: 'firestation',
    look: {shirt: '#2a3a6a', vest: '#c8a020', pants: '#2a3a6a', helmet: '#e8e4d8', beard: '#5a4030', hair: '#5a4030'},
    chat: 'Wir sind immer einsatzbereit. Gleich nach dem Frühschoppen.',
  },
  {
    id: 'klaerwaerter',
    name: 'Der Klärwärter',
    title: 'Kläranlage',
    poi: 'sewage',
    look: {shirt: '#d8701a', pants: '#d8701a', hat: '#3a4a2a', beard: '#8a8a88', hair: '#8a8a88'},
    chat: 'Riechen? Was soll hier riechen? Man gewöhnt sich an alles.',
  },
  {
    id: 'michi',
    name: 'Michi',
    title: 'Hühnerwart vom Schwallclub',
    poi: 'schul22',
    look: {shirt: '#6a8a4a', pants: '#4a3322', hat: '#5a4a2a', hair: '#4a3020', beard: '#4a3020'},
    chat: 'Meine Hennen ham heut sieben Eier g’legt! Die Berta is a Wucht.',
  },
  {
    id: 'claudia',
    name: 'Claudia',
    title: 'Edeka Claudia',
    poi: 'shop',
    // buys what the hero brings in
    vendor: true,
    look: {shirt: '#f8e040', dress: '#1a4a9a', apron: true, hair: '#c89040'},
    chat: 'Die Edeka hat bis achte offen! Heut im Angebot: Bier. Wie immer.',
  },
  {
    id: 'groenert',
    name: 'Der Grönert',
    title: 'Lagerhaus Grönert',
    poi: 'warehouse',
    vendor: true,
    // on the lane in front of the warehouse, not behind its hedge
    at: [1658.2, 863],
    look: {shirt: '#3a5a3a', pants: '#3a3a2a', long: true, hair: '#8a8a8a', beard: '#8a8a8a', fat: true},
    chat: 'Dünger, Saatgut, Futter. Und ganz hinten im Regal Sachen, nach denen keiner fragt.',
  },
  {
    id: 'zulmok',
    name: 'Zul’mok',
    title: 'Schamane im Hordenlager',
    // by the fire of the Horde camp south-west of the village
    at: [1129.6, 1253.4],
    vendor: true,
    look: {troll: true, skin: '#5a8ab8', hair: '#5a8ab8', pants: '#6a4a2a', mohawk: '#d0401a'},
    chat: 'Die Geister flüstern, Mann. Bring Gold, und Zul’mok lehrt dich ihre Worte.',
  },
  {
    id: 'gerda',
    name: 'Oma Gerda',
    title: 'Ringstraße',
    // in her front garden on the Ringstraße, in the north-west
    at: [1097.8, 608.3],
    look: {shirt: '#e8e0f0', dress: '#5a3a7a', apron: true, hair: '#dcdcd8', fat: true},
    chat: 'Früher hat mein Willi den Garten gemacht. Jetzt mach ich’s halt allein, so gut es geht.',
  },
  {
    id: 'herbert',
    name: 'Herbert',
    title: 'An der Leite',
    // in the new houses in the north-east
    at: [1859, 630],
    look: {shirt: '#ece4cc', vest: '#3a6a3a', pants: '#4a4a3a', hat: '#c8a860', beard: '#a0a098', hair: '#a0a098'},
    chat: 'Im Neubaugebiet ist der Rasen heilig. Achtzehn Millimeter, keinen mehr.',
  },
  {
    id: 'brigitte',
    name: 'Brigitte',
    title: 'Bürgerbüro der Gemeinde',
    // by the Rathaus, beside Rainer
    at: [1509.2, 987.5],
    look: {shirt: '#f4f0e8', vest: '#2a4a7a', pants: '#2a2a3a', hair: '#8a5a3a'},
    chat: 'Bürgerbüro, Montag bis Freitag. Und donnerstags bis halb sieben, wegen der Leute, die arbeiten.',
  },
  {
    id: 'waltraud',
    name: 'Waltraud',
    title: 'Schneiderin im Murk',
    // on the forecourt, beside the main door of the Bekleidungshaus
    at: [1890.5, 818],
    vendor: true,
    look: {shirt: '#f0e8d8', dress: '#7a2a3a', apron: true, hair: '#b8b0a8'},
    chat: 'Ein Saum, ein Knopf, ein Hosenbein zu lang? Bring’s rein, des mach ich dir bis morgen.',
  },
  {
    id: 'bernhard',
    name: 'Bernhard',
    title: 'Mechanic Monkeys',
    poi: 'garage',
    // in front of his workshop in Kleinwachenroth, by the road
    at: [1759, 1466],
    look: {shirt: '#5a6a7a', pants: '#4a5a6a', long: true, hair: '#2a2018', beard: '#2a2018'},
    chat: 'Mechanic Monkeys: mir richten alles. Sogar Wagenräder.',
  },
  {
    id: 'josef',
    name: 'Josef',
    title: 'Kellerfest vom Schwallclub',
    // on the Kellerfest's ground by the Albacher Straße
    at: [1371, 697],
    look: {shirt: '#f0ece0', vest: '#1a1a1a', pants: '#1a1a1a', long: true, hat: '#1a1a1a', hair: '#6a4a2a', beard: '#6a4a2a'},
    chat: 'Wer misst, misst Mist. I mess zweimal. Und dann stell i die Bänk auf.',
  },
  {
    id: 'elferrat',
    name: 'Der Elferratspräsident',
    title: 'Kinderfasching, Ebrachtalhalle',
    // at the Ebrachtalhalle's west door
    at: [1448.5, 810.4],
    look: {shirt: '#f2f2ee', vest: '#c8202a', pants: '#c8202a', hat: '#e8c020', beard: '#8a8a88', hair: '#8a8a88', fat: true},
    chat: 'Wachenroth, Helau! Äh, Alaaf. Was sagt mer bei uns eigentlich?',
  },
  {
    id: 'clown',
    name: 'Clown Pepe',
    title: 'Vor dem Gasthof Linsner',
    // outside the Linsner, where the Weißwürste are
    at: [1406.6, 912.3],
    look: {shirt: '#e03a2a', vest: '#f0d020', pants: '#2a6ad0', hat: '#30b040', hair: '#ff7a1a'},
    chat: 'Tröööt! Heut bin i ausgebucht. Oder morgen. Wann war noch mal Fasching?',
  },
];

// The guild the hero joins, and who is in it.
export const GUILD = {
  name: 'Schwallclub',
  members: [
    ['Rainer', 'Häuptling'],
    ['Pasi', 'Braumeister'],
    ['Mara', 'Schankwirtin'],
    ['Michi', 'Hühnerwart'],
    ['Bernhard', 'Schrauber'],
    ['Josef', 'Zimmermann'],
  ],
};
