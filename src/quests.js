/**
 * @fileoverview Who lives in Wachenroth, what they want done, and the quest
 * log. No drawing here, so tools/check.js can run it in Node.
 */

// Quest givers: where they stand (a place of the map), how they look, and
// what they say when they have nothing for you.
export const NPCS = [
  {
    id: 'flo',
    name: 'Flo',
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
    // by the Rathaus, beside Flo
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
    ['Flo', 'Häuptling'],
    ['Pasi', 'Braumeister'],
    ['Mara', 'Schankwirtin'],
    ['Michi', 'Hühnerwart'],
    ['Bernhard', 'Schrauber'],
    ['Josef', 'Zimmermann'],
  ],
};

// The quests. A goal is killing (`kill`) or picking up (`collect`) n of
// something, or just going to see somebody (`talk`): with an ender other
// than the giver, that is carrying something to them. `deliver` brings one
// of something to each of several people (`to`); its progress is a bit per
// person, so each counts once. A `collect` goal may take something to deal
// with each find (`with`: water for a fire), picked up in the world too.
// What a trader sells counts as found when it is bought. Besides `xp` a
// quest may pay `copper`.
export const QUESTS = [
  {
    id: 'welcome',
    title: 'Ein Fremder in Wachenroth',
    giver: 'flo',
    ender: 'metzger',
    needs: [],
    goal: {kind: 'talk', what: 'metzger', n: 1},
    task: 'Sprich mit Metzger Braun in der Metzgerei.',
    text:
      'Na, wen ham mer denn da? Ein Ork in Wachenroth! Keine Sorge, hier wird jeder gebraucht. ' +
      'Der Metzger Braun hat Ärger mit den Wildschweinen. Geh rüber zur Metzgerei, er wartet schon.',
    done: 'Flo schickt dich? Endlich einer mit ordentlich Kraft in den Armen. Ich hab Arbeit für dich.',
    xp: 80,
  },
  {
    id: 'boars',
    title: 'Wildschweinplage',
    giver: 'metzger',
    ender: 'metzger',
    needs: ['welcome'],
    goal: {kind: 'kill', what: 'boar', n: 10, label: 'Wildschweine erlegt'},
    task: 'Erlege 10 Wildschweine auf den Wiesen südlich vom Dorf.',
    text:
      'Die Wildsäu wühlen uns die ganzen Wiesen südlich vom Dorf um, bis runter zum Weiher. ' +
      'Und meine Bratwürste machen sich auch nicht von allein. Erleg mir zehn Stück, dann reden wir weiter.',
    done:
      'Zehn Stück! Das gibt Bratwürste bis zur Kerwa. Der Förster droben im Wald am Johann-Philipp-Ring ' +
      'hat übrigens Ärger mit Wölfen. Schau mal bei ihm vorbei, ganz im Norden.',
    xp: 300,
  },
  {
    id: 'sheaves',
    title: 'Ohne Mehl koa Brezn',
    giver: 'baeck',
    ender: 'baeck',
    needs: [],
    goal: {kind: 'collect', what: 'sheaf', n: 8, label: 'Weizengarben'},
    task: 'Sammle 8 Weizengarben auf dem Acker westlich vom Dorf.',
    text:
      'Mir ist das Mehl ausgegangen, und der Laster vom Lagerhaus steckt irgendwo im Graben. ' +
      'Auf dem Acker westlich vom Dorf liegen noch Weizengarben. Bring mir acht, sonst gibt’s morgen keine Brezn!',
    done: 'Acht Garben, wunderbar! Morgen früh riecht das ganze Dorf nach frischen Brezn.',
    xp: 250,
  },
  {
    id: 'carp',
    title: 'Aischgründer Karpfen',
    giver: 'wirtin',
    ender: 'wirtin',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'carp', n: 5, label: 'Karpfen gefangen'},
    task: 'Fang 5 Karpfen im Weiher südlich vom Dorf.',
    text:
      'Ohne Karpfen ist ein fränkisches Wirtshaus kein Wirtshaus. Im Weiher südlich vom Dorf blubbert’s ordentlich. ' +
      'Fang mir fünf, aber gib Acht auf die Wildsäu da unten!',
    done: 'Prachtexemplare! Die kommen heut Abend gebacken auf den Tisch.',
    xp: 250,
  },
  {
    id: 'wolves',
    title: 'Die Wölfe vom Steigerwald',
    giver: 'foerster',
    ender: 'foerster',
    needs: ['boars'],
    goal: {kind: 'kill', what: 'wolf', n: 6, label: 'Wölfe vertrieben'},
    task: 'Vertreibe 6 Wölfe im Wald westlich vom Förster.',
    text:
      'Seit dem Sommer streunen Wölfe durch meinen Wald. Die Rehe sind weg, und die Pilzsammler trauen sich nicht mehr raus. ' +
      'Westlich von hier treiben sie sich herum. Vertreib mir sechs von ihnen.',
    done: 'Gut gemacht. Jetzt hört man wieder die Vögel. Aber das war noch nicht alles.',
    xp: 400,
  },
  {
    id: 'keiler',
    title: 'Der Alte Keiler',
    giver: 'foerster',
    ender: 'flo',
    needs: ['wolves'],
    goal: {kind: 'kill', what: 'keiler', n: 1, label: 'Der Alte Keiler erlegt'},
    task: 'Erlege den Alten Keiler im Wald hinter der Mühle, dann berichte Flo.',
    text:
      'Die Wölfe waren nicht das eigentliche Problem. Im Wald östlich vom Dorf, hinter der Mühle, haust der Alte Keiler. ' +
      'Riesig ist er, und älter als ich. Bring ihn zur Strecke und erzähl Flo davon. Nimm dich in Acht!',
    done:
      'Den Alten Keiler? Allein? Respekt. Ab heute gehörst du zu Wachenroth. ' +
      'Die Kerwa wird dieses Jahr dir zu Ehren gefeiert!',
    xp: 800,
  },
  {
    id: 'schwallclub',
    title: 'Aufnahme in den Schwallclub',
    giver: 'pasi',
    ender: 'pasi',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'keg', n: 6, label: 'Bierfässla'},
    task: 'Sammle 6 Bierfässla, die der Laster vom Getränke Braun verloren hat.',
    text:
      'Du willst in den Schwallclub? Perkele, dann musst du dich erst beweisen! ' +
      'Der Laster vom Getränke Braun hat in der Kurve beim ehemaligen Getränke Braun in Kleinwachenroth seine Fässla verloren. ' +
      'Bring mir sechs davon, bevor die Wildsäu sie aussaufen.',
    done:
      'Sechs Fässla, und keins leer! Willkommen im Schwallclub. Ab heute trägst du unseren Namen. ' +
      'Und jetzt: ein K1 auf den Neuen!',
    xp: 300,
    guild: true,
  },
  {
    id: 'grinden',
    title: 'Grinden',
    giver: 'randy',
    ender: 'randy',
    needs: ['welcome'],
    goal: {kind: 'kill', what: 'boar', n: 20, label: 'Wildschweine gegrindet'},
    task: 'Erlege 20 Wildschweine, um stark genug für das Schwert zu werden.',
    text:
      'Hey, du! Ja, du, der Ork! Da draußen läuft einer rum, der jeden umhaut, und keiner kann was dagegen machen. ' +
      'Den schaffen wir nur mit dem Schwert der tausend Wahrheiten. Aber so wie wir jetzt sind, haben wir keine Chance. ' +
      'Wir müssen grinden. Zwanzig Wildsäu auf den Wiesen, mindestens. Ich hab extra Hot Pockets gekauft.',
    done:
      'Zwanzig! Mein Rücken ist hin und ich glaub, ich hab seit Dienstag nicht mehr geduscht. Egal! ' +
      'Jetzt sind wir so weit. Jetzt holen wir das Schwert.',
    xp: 350,
  },
  {
    id: 'schwert',
    title: 'Das Schwert der tausend Wahrheiten',
    giver: 'randy',
    ender: 'randy',
    needs: ['grinden'],
    goal: {kind: 'collect', what: 'sword', n: 1, label: 'Schwert der tausend Wahrheiten'},
    task: 'Zieh das Schwert der tausend Wahrheiten aus dem Stein im Steigerwald, bei den Wölfen.',
    text:
      'Droben im Steigerwald, mitten zwischen den Wölfen, steckt es in einem Stein. ' +
      'Das Schwert der tausend Wahrheiten! Zieh es raus, bevor’s ein anderer kriegt. Ich halt hier die Stellung.',
    done:
      'Du hast es! Das Schwert der tausend Wahrheiten! Nimm du es, du hast es dir verdient. ' +
      'Ich muss jetzt erst mal was essen. Und vielleicht schlafen.',
    xp: 500,
    sword: true,
  },
  {
    id: 'maggots',
    title: 'Maden im Sandkasten',
    giver: 'kunni',
    ender: 'kunni',
    needs: ['welcome'],
    goal: {kind: 'kill', what: 'maggot', n: 8, label: 'Madenwürmer erschlagen'},
    task: 'Erschlage 8 Madenwürmer im Garten vom Kindergarten.',
    text:
      'Allmächd, gut dass du da bist! Bei uns im Garten wimmelt’s von Madenwürmern, jeder so dick wie a Bierfässla. ' +
      'Die Kinder trauen sich nimmer in den Sandkasten, und der Max wollt scho einen mit heimnehmen. ' +
      'Hau mir acht von den Viechern weg, bevor eins die Kleinen beißt!',
    done:
      'Acht Stück, und der Sandkasten gehört wieder den Kindern! ' +
      'Die Kleinen ham dir a Bild gemalt: ein grüner Ork mit einer Axt. Häng’s dir fei auf.',
    xp: 200,
  },
  {
    id: 'ofen',
    title: 'Kalter Ofen',
    giver: 'pizzaiolo',
    ender: 'pizzaiolo',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'scheit', n: 6, label: 'Buchenscheite'},
    task: 'Sammle 6 Buchenscheite im Wäldchen westlich vom Edeka.',
    text:
      'Mamma mia, mein Holzofen ist kalt! Ohne Feuer koa Pizza, und ohne Pizza koa La Vite. ' +
      'Der Holzlaster kommt erst nächste Woch. Im Wäldchen westlich vom Edeka liegen Buchenscheite rum. ' +
      'Bring mir sechs Stück, aber nur Buche! Fichte stinkt.',
    done: 'Perfetto! Hörst du, wie das knistert? Jetzt wird der Ofen richtig heiß.',
    xp: 300,
  },
  {
    id: 'salami',
    title: 'Salami nach Art des Hauses',
    giver: 'pizzaiolo',
    ender: 'pizzaiolo',
    needs: ['ofen'],
    goal: {kind: 'kill', what: 'boar', n: 8, label: 'Wildschweine für die Salami'},
    task: 'Erlege 8 Wildschweine für die Salami von La Vite.',
    text:
      'Der Ofen ist heiß, aber die Salami ist aus. Mein Geheimnis: Salami di cinghiale, vom fränkischen Wildschwein. ' +
      'Auf den Wiesen südlich vom Dorf wühlen genug davon. Erleg mir acht Stück. Der Metzger Braun muss ja net alles kriegen.',
    done: 'Bellissimo! Die hängen jetzt zum Trocknen im Keller. Und die erste Bestellung ist schon da!',
    xp: 400,
  },
  {
    id: 'diavolo',
    title: 'Pizza-Express',
    giver: 'pizzaiolo',
    ender: 'kommandant',
    needs: ['salami'],
    goal: {kind: 'talk', what: 'kommandant', n: 1},
    task: 'Bring die Pizza Diavolo zum Kommandanten der Feuerwehr.',
    text:
      'Mein Fahrer ist krank, und die Bestellungen stapeln sich bis zur Decke! Du springst ein. ' +
      'Die Feuerwehr hat eine Diavolo bestellt, extra scharf. Die können ja löschen. ' +
      'Lauf rüber zur Feuerwehr, solang sie noch heiß ist. Und schüttel den Karton net!',
    done:
      'Endlich, die Diavolo! Wir ham scho gedacht, die kommt nimmer. ' +
      'Allmächd, ist die scharf... Wasser! Nein, ein Seidla! Danke, Ork.',
    xp: 250,
  },
  {
    id: 'klaeranlage',
    title: 'Eine Salami für die Kläranlage',
    giver: 'kommandant',
    ender: 'klaerwaerter',
    needs: ['diavolo'],
    goal: {kind: 'talk', what: 'klaerwaerter', n: 1},
    task: 'Bring die Pizza Salami zum Klärwärter, ganz im Osten.',
    text:
      'Moment, da ist noch ein Karton. Pizza Salami, für den Klärwärter draußen an der Kläranlage. ' +
      'Wir würden ja selber fahren, aber das Löschfahrzeug ist beim Frühschoppen. Also, die Mannschaft ist es. ' +
      'Der Weg ist weit, ganz im Osten hinterm Dorf. Halt dir die Nase zu.',
    done: 'Eine Salami? Für mich? Das hat noch keiner gemacht, hier rausgelaufen. Ehrlich, mir kommen die Tränen. Oder ist das das Becken?',
    xp: 350,
  },
  {
    id: 'extrakaese',
    title: 'Mit extra Käse',
    giver: 'klaerwaerter',
    ender: 'flo',
    needs: ['klaeranlage'],
    goal: {kind: 'talk', what: 'flo', n: 1},
    task: 'Bring die letzte Pizza zu Flo am Rathaus.',
    text:
      'Halt, du hast da noch eine im Karton. Mit extra Käse, und auf dem Zettel steht "Flo". ' +
      'Und ein Tiramisu! Bring’s ihm zum Rathaus, bevor der Käse kalt wird. Der Flo wird sonst grantig.',
    done:
      'Mit extra Käse! Du kennst mich. La Vite will dich übrigens fest anstellen, hab ich gehört. ' +
      'Das Tiramisu behalt ich. Vermittlungsgebühr.',
    xp: 400,
  },
  {
    id: 'huehner',
    title: 'Hühnerjagd',
    giver: 'michi',
    ender: 'michi',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'henne', n: 6, label: 'Hühner eingefangen'},
    task: 'Fang 6 ausgebüxte Hühner rund um Michis Hof.',
    text:
      'Notfall! Einer hat das Gatter offen gelassen, und jetzt sind meine Hühner ausgebüxt. ' +
      'Die rennen in der ganzen Straße rum, und der Fuchs wartet nur drauf. Fang mir sechs ein! ' +
      'Die hauen ab, wenn du kommst, aber nach ein paar Metern geht ihnen die Puste aus: Dann pack zu! ' +
      'Und wenn meine Mama dich fragt: Du bist kein Hühnerdieb. Die hält jeden für einen.',
    done: 'Alle wieder im Stall! Die Berta hat sogar gleich ein Ei gelegt, vor Schreck. Da, nimm’s mit.',
    xp: 300,
  },
  {
    id: 'kerwa',
    title: 'Kerwa ausgraben',
    giver: 'flo',
    ender: 'flo',
    needs: ['keiler'],
    goal: {kind: 'collect', what: 'fass', n: 3, label: 'Kerwafässer ausgegraben'},
    task: 'Grab die 3 Kerwafässer aus, die rund um den Festplatz versteckt sind.',
    text:
      'Die Kerwa wird dir zu Ehren gefeiert, aber erst muss sie ausgegraben werden! ' +
      'Die Kerwasburschen haben letztes Jahr drei Fässer rund um den Festplatz verbuddelt. Zwei mit Wasser, eins mit Bier. ' +
      'Find alle drei, bevor es die Burschen aus Höchstadt tun.',
    done:
      'Drei Fässer! Und das mit dem Bier ist sogar noch voll. Die Kerwa ist eröffnet! ' +
      'Ozapft is, wie die in München sagen. Bei uns sagt man: Prost, Ork!',
    xp: 600,
  },
  {
    id: 'k1',
    title: 'Pasis K1',
    giver: 'pasi',
    ender: 'claudia',
    needs: ['schwallclub'],
    goal: {kind: 'talk', what: 'claudia', n: 1},
    task: 'Hol bei Claudia im Edeka "etwas Alkohol" für Pasis K1.',
    text:
      'Heut mach ich meinen berühmten K1! Was da drin ist, ist streng geheim. Perkele, frag net! ' +
      'Ich brauch drei Zutaten. Erstens: etwas Alkohol. Die Claudia im Edeka weiß schon, welchen. ' +
      'Sag ihr, Pasi schickt dich. Und sag ihr net, wofür.',
    done:
      'Etwas Alkohol für den Pasi? Ich weiß Bescheid. Da, die zwei Flaschen. ' +
      'Nein, nicht die, die ganz hinten. Mit dem Totenkopf. Pass auf, dass du nix verschüttest.',
    xp: 200,
  },
  {
    id: 'lakupiippu',
    title: 'Lakupiippu',
    giver: 'claudia',
    ender: 'groenert',
    needs: ['k1'],
    goal: {kind: 'talk', what: 'groenert', n: 1},
    task: 'Hol beim Grönert im Lagerhaus Lakupiippu für Pasis K1.',
    text:
      'Was steht noch auf dem Zettel? "Lakupiippu". Was soll das sein? Sowas führ ich net. ' +
      'Frag mal den Grönert im Lagerhaus, Am Graben. Der hat Sachen im Regal, die kennt sonst keiner.',
    done:
      'Lakupiippu? Lakritzpfeifen aus Finnland! Hab ich seit Jahren im Regal, keiner kauft die. ' +
      'Außer dem Pasi. Nimm alle, die sind eh scho ganz steif.',
    xp: 250,
  },
  {
    id: 'k1metzger',
    title: 'Was von der Metzgerei',
    giver: 'groenert',
    ender: 'metzger',
    needs: ['lakupiippu'],
    goal: {kind: 'talk', what: 'metzger', n: 1},
    task: 'Hol bei Metzger Braun die letzte Zutat für Pasis K1.',
    text:
      'Und die letzte Zutat? Da steht nur "was von der Metzgerei". Mehr will ich ehrlich gesagt gar net wissen. ' +
      'Geh rüber zum Metzger Braun. Der weiß bestimmt, was der Finne meint.',
    done:
      'Für den K1? Ah ja. Da, das Glasl. Was drin ist, sag ich net, sonst schmeckt’s dir nimmer. ' +
      'Und jetzt bring alles schnell zum Pasi, bevor’s anfängt zu gären.',
    xp: 250,
  },
  {
    id: 'k1fertig',
    title: 'Ein K1 auf Wachenroth',
    giver: 'metzger',
    ender: 'pasi',
    needs: ['k1metzger'],
    goal: {kind: 'talk', what: 'pasi', n: 1},
    task: 'Bring die drei Zutaten zu Pasi in den Schwallclub.',
    text:
      'Jetzt hast du alles: etwas Alkohol, die Lakritzpfeifen und mein Glasl. ' +
      'Ab zum Pasi in den Schwallclub. Und wenn er dir einen anbietet: Trink langsam.',
    done:
      'Alles da! Jetzt kommt alles in den Topf, umrühren, und... fertig! Der K1! ' +
      'Du kriegst den ersten. Kippis! Na, spürst du’s? Das ist Finnland. Das ist Wachenroth. Das ist K1.',
    xp: 500,
  },
  {
    id: 'unkraut',
    title: 'Unkraut im Vorgarten',
    giver: 'gerda',
    ender: 'gerda',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'unkraut', n: 8, label: 'Unkraut gejätet'},
    task: 'Jäte 8 Büschel Unkraut in den Vorgärten an der Ringstraße.',
    text:
      'Schau dir das an! Löwenzahn, Giersch, Brennnesseln, überall. Am Sonntag kommt der Pfarrer vorbei, ' +
      'und wenn mein Vorgarten so ausschaut, redet die ganze Ringstraße. Meine Knie machen das nimmer mit. ' +
      'Jät mir acht Büschel raus, Bub, sei so gut.',
    done: 'Sauber! Jetzt kann der Pfarrer ruhig vorbeikommen. Da, nimm a Stück Zwetschgenbaames, frisch vom Blech.',
    xp: 250,
  },
  {
    id: 'heckenschere',
    title: 'Die geliehene Heckenschere',
    giver: 'gerda',
    ender: 'herbert',
    needs: ['unkraut'],
    goal: {kind: 'talk', what: 'herbert', n: 1},
    task: 'Bring dem Herbert An der Leite seine Heckenschere zurück, ganz im Nordosten.',
    text:
      'Der Herbert drüben An der Leite hat mir vor drei Jahren seine Heckenschere geliehen. ' +
      'Langsam sollt er sie wiederkriegen, sonst denkt er noch, ich hätt sie behalten. ' +
      'Bringst du sie ihm? Ganz im Nordosten, bei den neuen Häusern. Und sag ihm, die Hecke ist schön geworden.',
    done:
      'Meine Heckenschere! Die hab ich drei Jahre gesucht. Schönen Gruß an die Gerda. ' +
      'Und wo du schon mal da bist: Ich könnt einen starken Ork gebrauchen.',
    xp: 300,
  },
  {
    id: 'gartenzwerge',
    title: 'Gartenzwerge in Not',
    giver: 'herbert',
    ender: 'herbert',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'zwerg', n: 6, label: 'Gartenzwerge gerettet'},
    task: 'Find Herberts 6 Gartenzwerge, versteckt in den Gärten An der Leite.',
    text:
      'Jemand hat meine Gartenzwerge entführt! Alle sechs, über Nacht! Bestimmt die Kerwasburschen, ' +
      'die machen das jedes Jahr. Sie haben sie in den Gärten rundum versteckt, ich hab einen hinterm Komposter gesehen. ' +
      'Bring mir alle zurück. Der mit der Laterne heißt Gustav, auf den pass besonders auf.',
    done: 'Gustav! Und die anderen! Endlich ist der Vorgarten wieder komplett. Die Nachbarn haben schon gelacht.',
    xp: 300,
  },
  {
    id: 'laub',
    title: 'Laub für den Kompost',
    giver: 'herbert',
    ender: 'herbert',
    needs: ['gartenzwerge'],
    goal: {kind: 'collect', what: 'laub', n: 10, label: 'Laubhaufen eingesammelt'},
    task: 'Sammle 10 Laubhaufen von den Gehwegen und Rasen An der Leite.',
    text:
      'Der Herbst ist da, und die Linden werfen ab wie verrückt. Ein ordentlicher Kompost braucht Laub, ' +
      'und auf dem Gehweg ist es eh verboten, wegen der Rutschgefahr. Sammel mir zehn Haufen, ' +
      'bevor der Wind alles zum Nachbarn weht. Der beschwert sich sonst wieder bei der Gemeinde.',
    done: 'Zehn Haufen! Da wird der Kompost ein Gedicht. Im Frühjahr gibt’s die besten Tomaten im ganzen Neubaugebiet.',
    xp: 350,
  },
  {
    id: 'grillfest',
    title: 'Grillfest An der Leite',
    giver: 'herbert',
    ender: 'metzger',
    needs: ['laub'],
    goal: {kind: 'talk', what: 'metzger', n: 1},
    task: 'Hol Herberts dreißig Bratwürste bei Metzger Braun ab.',
    text:
      'Heut Abend ist Grillfest im Neubaugebiet, und ich hab die Bratwürste vergessen! ' +
      'Die Holzkohle liegt schon bereit. Lauf runter zum Metzger Braun und hol die Bestellung ab: ' +
      'dreißig Stück, auf den Namen Herbert. Aber renn, die Nachbarn kommen um sieben.',
    done: 'Dreißig Bratwürste für den Herbert, ich weiß Bescheid. Da hast du sie, frisch aus dem Rauch. Und lass dir keine klauen!',
    xp: 250,
  },
  {
    id: 'grillfest2',
    title: 'Bratwürste fürs Grillfest',
    giver: 'metzger',
    ender: 'herbert',
    needs: ['grillfest'],
    goal: {kind: 'talk', what: 'herbert', n: 1},
    task: 'Bring die Bratwürste zu Herbert An der Leite, bevor die Kohle durch ist.',
    text: 'Jetzt aber fix zurück zum Herbert, bevor die Holzkohle durch ist. Und nicht unterwegs naschen, ich zähl nach!',
    done:
      'Rechtzeitig! Die Kohle glüht schon. Bleib doch und iss mit, die erste Bratwurst ist für dich. ' +
      'Mit Senf und einem Seidla, wie es sich gehört.',
    xp: 400,
  },
  {
    id: 'gelbesaecke',
    title: 'Gelbe Säcke für Wachenroth',
    giver: 'brigitte',
    ender: 'brigitte',
    needs: ['welcome'],
    goal: {kind: 'deliver', what: 'gelbesack', to: ['gerda', 'herbert', 'michi', 'kunni', 'randy'], n: 5, label: 'Gelbe Säcke verteilt'},
    task: 'Bring je eine Rolle Gelbe Säcke zu Oma Gerda, Herbert, Michi, Kunni und Randy.',
    text:
      'Allmächd, schon wieder! Die Müllfirma hat die Gelben Säcke net richtig verteilt, ' +
      'und jetzt ruft das halbe Dorf bei mir an. Hier ist ein Packen. Bring jedem, der sich beschwert hat, eine Rolle: ' +
      'der Oma Gerda an der Ringstraße, dem Herbert An der Leite, dem Michi in der Schulstraße, ' +
      'der Kunni in der Kita und dem Randy an der Hauptstraße. Und sag ihnen: Abholung ist am Donnerstag. Net am Mittwoch!',
    done:
      'Alle versorgt? Dann klingelt mein Telefon vielleicht endlich mal net. ' +
      'Wenn die Müllfirma wüsste, was die uns für Arbeit macht. Ich schreib denen einen Brief. Einen strengen.',
    xp: 450,
    // what each says when the roll comes
    thanks: {
      gerda: 'Endlich! Ich hab meinen Joghurtbecher schon im Flur gestapelt, der Willi hätt geschimpft.',
      herbert: 'Na also. Im Neubaugebiet wird nämlich ordentlich getrennt, net wie bei den Alten unten im Dorf.',
      michi: 'Super, danke! Die Hennen haben schon an den Verpackungen gepickt.',
      kunni: 'Gott sei Dank! Bei uns fallen jeden Tag zwanzig Quetschbeutel an. Die Kinder sagen danke!',
      randy: 'Gelbe Säcke? Echt jetzt? Die Pizzakartons stapeln sich bis zur Decke. Ich hab seit Tagen nichts weggeworfen.',
    },
  },
  {
    id: 'diebe',
    title: 'Einbruch im Edeka',
    giver: 'claudia',
    ender: 'claudia',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'diebesgut', n: 2, label: 'Diebesgut zurückgeholt'},
    task: 'Erlege die zwei Nachtdiebe beim alten Bahnhof und hol Claudias Diebesgut zurück.',
    text:
      'Heut Nacht ist bei mir eingebrochen worden! Zwei Kerle, schwarz angezogen, mit Mützen. ' +
      'Kisten voll Bier, Schnaps und die ganzen Zigaretten haben sie mitgenommen. ' +
      'Die Polizei aus Höchstadt kommt frühestens nächste Woch. Die Spuren führen runter zum alten Bahnhof. ' +
      'Find die zwei, gib ihnen eine Lektion und bring mir meine Ware zurück!',
    done:
      'Meine Ware! Und kaum was kaputt. Nimm dir was aus dem Regal, geht aufs Haus. ' +
      'Und wenn die zwei nochmal kommen, weiß ich, wen ich anruf.',
    xp: 500,
  },
  {
    id: 'leinen',
    title: 'Leinen für den Murk',
    giver: 'waltraud',
    ender: 'waltraud',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'leinen', n: 6, label: 'Ballen Leinen'},
    task: 'Hol Waltraud sechs Ballen Leinen von den Waschbären an der Reichen Ebrach, östlich der Kläranlage.',
    text:
      'Gestern kam die Lieferung Leinen für die Trachtenwochen, sechs Ballen, feinstes Leinen aus Franken. ' +
      'Ich hab sie hinten zum Lüften aufgehängt, und heut früh: alles weg! Nur Pfotenabdrücke und eine Socke. ' +
      'Waschbären, sag ich dir. Seit die da sind, ist nix mehr sicher, keine Mülltonne, kein Dachboden, keine Wäscheleine. ' +
      'Die haben ihre Baue unten an der Reichen Ebrach, hinter der Kläranlage. Hol mir mein Leinen zurück, bevor die es im Bach waschen!',
    done:
      'Alle sechs! Ein bisschen zerknittert und es riecht nach Bach, aber des wasch ich raus. ' +
      'Jetzt kann ich die Dirndl doch noch nähen. Und wenn du mal was Feines zum Anziehen brauchst: Du weißt, wo der Murk ist.',
    xp: 450,
  },
  {
    id: 'waid',
    title: 'Blau wie früher',
    giver: 'waltraud',
    ender: 'waltraud',
    needs: ['leinen'],
    goal: {kind: 'collect', what: 'waid', n: 8, label: 'Färberwaid geerntet'},
    task: 'Ernte acht Büschel Färberwaid auf dem Acker südöstlich vom Murk.',
    text:
      'Sauber ist es wieder, aber weiß. Für die Trachtenwochen brauch ich blaue Schürzen, und zwar richtig gefärbt, net aus der Tube. ' +
      'Früher hat man in Franken mit Färberwaid gefärbt, das war das Blau der Bauern. Gelb blüht er, aber in den Blättern steckt das Blau. ' +
      'Auf dem Acker südöstlich vom Murk wächst noch welcher, seit der alte Bauer ihn mal angebaut hat. Bring mir acht Büschel, dann setz ich die Brühe an.',
    done:
      'Schön frisch! Jetzt kommen die Blätter in den Topf und dürfen ein paar Tage gären. Riechen tut des, sag ich dir, des willst net wissen. ' +
      'Und dann das Wunder: Das Leinen kommt gelbgrün aus der Brühe und wird an der Luft blau, vor deinen Augen. Komm zu den Trachtenwochen, dann siehst du’s an den Schürzen.',
    xp: 500,
  },
  {
    id: 'baam',
    title: 'Der Baam ist weg',
    giver: 'flo',
    ender: 'wirtin',
    needs: ['boars'],
    goal: {kind: 'talk', what: 'wirtin', n: 1},
    task: 'Frag die Wirtin vom Grünen Baum, wer den Maibaum geklaut hat.',
    text:
      'Sauerei! Schau auf den Dorfplatz: leer! Heut Nacht hat einer unseren Maibaum umgelegt und mitgenommen. ' +
      'Zwanzig Meter Baam, weg wie ein Zahnstocher. Die Wirtin vom Grünen Baum sperrt als Letzte zu, die sieht alles. ' +
      'Frag sie, wer das war.',
    done:
      'Den Baam? Freilich hab ich das gesehen. Um drei in der Früh, ein Bulldog mit Langholzwagen, ' +
      'und obendrauf hocken sechs Burschen aus Höchstadt und singen. Die ham net mal das Licht ausgemacht.',
    xp: 150,
  },
  {
    id: 'burschen',
    title: 'Höchstadter Burschen',
    giver: 'wirtin',
    ender: 'wirtin',
    needs: ['baam'],
    goal: {kind: 'kill', what: 'bursche', n: 6, label: 'Höchstadter Burschen verdroschen'},
    task: 'Verdrisch 6 Höchstadter Burschen auf der Wiese östlich vom ehemaligen Getränke Braun in Kleinwachenroth, an der Straße nach Höchstadt. Der Bulldog und der Maibaum stehen noch bei ihnen.',
    text:
      'Weit sind sie net gekommen. Der Bulldog ist ihnen auf der großen Wiese östlich vom ehemaligen Getränke Braun in Kleinwachenroth verreckt, ' +
      'gleich an der Straße nach Höchstadt. Da hocken sie jetzt, bewachen ihre Beute und saufen unser Bier. ' +
      'Geh hin und zeig ihnen, was ein Wachenrother Ork ist. Allen sechs!',
    done:
      'Alle sechs? Und keiner singt mehr? Recht so. Die laufen jetzt heim nach Höchstadt, zu Fuß. ' +
      'Bloß liegt unser Baam immer noch draußen im Gras.',
    xp: 500,
  },
  {
    id: 'maibaum',
    title: 'Der Baam kommt heim',
    giver: 'wirtin',
    ender: 'flo',
    needs: ['burschen'],
    goal: {kind: 'collect', what: 'maibaum', n: 1, label: 'Maibaum aufgeladen'},
    task: 'Lad den Maibaum auf der Wiese der Höchstadter auf und bring ihn zu Flo.',
    text:
      'Einer muss den Baam heimtragen, und du bist der Einzige im Dorf, der zwanzig Meter Fichte auf die Schulter kriegt. ' +
      'Er liegt noch auf der Wiese, wo du die Burschen verdroschen hast. Hol ihn und bring ihn zum Flo. ' +
      'Und sag ihm: Die Auslöse zahlen diesmal die Höchstadter!',
    done:
      'Der Baam! Und alle Zunftzeichen noch dran! Mannsbilder, aufstellen! Hau ruck ... da steht er wieder. ' +
      'Ab heut heißt du bei uns der Baamträger. Schau ihn dir an, wenn du über den Dorfplatz gehst: Der steht wegen dir.',
    xp: 600,
  },
  {
    id: 'sau',
    title: 'Die Sau ist los',
    giver: 'metzger',
    ender: 'metzger',
    needs: ['boars'],
    goal: {kind: 'collect', what: 'sau', n: 1, label: 'Rosi eingefangen'},
    task: 'Fang die Sau Rosi ein, die bei der Metzgerei herumrennt. Treib sie gegen eine Wand, einen Zaun oder einen Baum.',
    text:
      'Allmächd, die Rosi ist ausgebüxt! Meine beste Zuchtsau, zweihundert Kilo, und rennt wie der Teufel. ' +
      'Die läuft hier ums Haus rum. Hinterherrennen bringt nix, der geht die Puste net aus. ' +
      'Du musst sie in die Enge treiben: gegen eine Hauswand, einen Zaun, einen Baum. Erst wenn sie nimmer weiterkann, pack zu!',
    done:
      'Rosi! Mei Mädla! Und kein Kratzer dran. Keine Angst, die kommt net in die Wurst, die Rosi kriegt bei mir das Gnadenbrot. ' +
      'Du kriegst dafür a Paar Bratwürst. Von einer anderen.',
    xp: 400,
  },
  {
    id: 'johannifeuer',
    title: 'Johannifeuer',
    giver: 'kommandant',
    ender: 'kommandant',
    needs: ['welcome'],
    goal: {kind: 'collect', what: 'brand', n: 8, with: 'wasser', label: 'Brandnester gelöscht'},
    task: 'Lösch 8 Brandnester am Sportplatz, ganz im Westen. Wasser schöpfst du im Bach an der Straße daneben: zwei Eimer auf einmal.',
    text:
      'Allmächd! Das Johannifeuer am Sportplatz ist außer Kontrolle, die Funken fliegen bis zum Sportheim! ' +
      'Wir täten ja ausrücken, aber die Mannschaft sitzt noch beim Frühschoppen, und das Löschfahrzeug springt net an. ' +
      'Lauf du! Ganz im Westen, am Sportplatz. Im Bach an der Straße kannst du Eimer füllen, zwei trägst du auf einmal. ' +
      'Lösch die Brandnester, bevor uns der Rasen abbrennt!',
    done:
      'Alles aus? Und das Sportheim steht noch? Respekt, Kamerad. Ab heut bist du Ehrenmitglied der Feuerwehr Wachenroth. ' +
      'Die Uniform passt dir zwar net, aber der Durst, der passt.',
    xp: 500,
  },
  {
    id: 'wolpertinger',
    title: 'Der Wolpertinger',
    giver: 'foerster',
    ender: 'foerster',
    needs: ['keiler'],
    goal: {kind: 'kill', what: 'wolpertinger', n: 1, label: 'Wolpertinger erlegt'},
    task: 'Erlege den Wolpertinger auf der Lichtung tief im Wald östlich vom Förster. Allein schaffst du ihn kaum: Nimm jemanden mit.',
    text:
      'Du hast den Alten Keiler erlegt, also lachst du mich vielleicht net aus. Tief im Wald östlich von hier, auf einer Lichtung, ' +
      'haust ein Viech: ein Has, groß wie ein Kalb, mit Geweih, Flügeln und Reißzähnen. Der Wolpertinger. ' +
      'Mein Großvater hat ihn gesehen, und keiner hat ihm geglaubt. Allein kommst du gegen den net an: Nimm jemanden mit. ' +
      'Und bring mir einen Beweis!',
    done:
      'Das Geweih ... er ist es wirklich. Sechzig Jahr lang ham sie meinen Großvater einen Spinner genannt. ' +
      'Behalt es, du hast es dir verdient. Aber erzähl es jedem, hörst du? Jedem!',
    xp: 1200,
  },
  {
    id: 'gebraeu',
    title: 'Zul’moks Gebräu',
    giver: 'zulmok',
    ender: 'zulmok',
    needs: ['welcome'],
    goal: {kind: 'kill', what: 'geist', n: 5, label: 'Ruhelose Geister erlöst'},
    task: 'Erlöse 5 ruhelose Geister auf der Wiese überm Fluss, nördlich vom Hordenlager.',
    text:
      'Die Geister flüstern, Mann, und heut flüstern sie laut. Auf der Wiese überm Fluss, nördlich vom Lager, ' +
      'finden die alten Wachenrother keine Ruh. Du siehst sie net? Klar siehst du sie net. Trink das. Frag net, was drin ist. ' +
      'Na? Jetzt siehst du sie, Mann. Schick fünf von ihnen heim zu den Ahnen. Das Gebräu hält, bis du fertig bist.',
    done:
      'Still ist es, Mann. Die Ahnen danken dir. Der violette Schleier geht gleich weg. ' +
      'Der Geschmack bleibt noch ein paar Tage, das ist normal.',
    xp: 450,
  },
  {
    id: 'spritze',
    title: 'Die alte Spritzn',
    giver: 'kommandant',
    ender: 'bernhard',
    needs: ['welcome'],
    goal: {kind: 'deliver', what: 'motor', to: ['bernhard'], n: 1, label: 'Pumpenmotor abgeliefert'},
    task:
      'Trag den Pumpenmotor zu Bernhard in Kleinwachenroth: die Straße am Bahnhof vorbei nach Süden, ' +
      'über die Reiche Ebrach und durch den Ort durch. Seine Werkstatt steht am Südende, kurz vor den Äckern.',
    text:
      'Unsere Tragkraftspritze, Baujahr 1958, springt nimmer an. Bei der letzten Übung hat sie bloß noch gehustet, ' +
      'und ohne Spritzn sind wir a Gesangsverein mit Helm. Der Bernhard von den Mechanic Monkeys in Kleinwachenroth ' +
      'richtet alles. Trag ihm den Motor runter. Und heb aus den Knien, des Trumm wiegt an Zentner!',
    thanks: {bernhard: 'Stell ihn da auf die Werkbank. Net auf mein Fuß! … Uff. Danke.'},
    done:
      'Der Pumpenmotor von der Feuerwehr? Den hat mein Opa scho g’richtet. Lass schauen … ' +
      'Kolbenringe hin, a Ventil verzogen, und a Zahnrad fehlt ganz. Des wird wieder. Aber dafür brauch ich Teile.',
    xp: 250,
  },
  {
    id: 'buggyteile',
    title: 'Mechanic Monkeys',
    giver: 'bernhard',
    ender: 'bernhard',
    needs: ['spritze'],
    goal: {kind: 'collect', what: 'buggyteil', n: 8, label: 'Buggyteile'},
    task: 'Sammle 8 Buggyteile auf dem Acker östlich von Kleinwachenroth, gleich hinter den letzten Häusern.',
    text:
      'Teile für an Motor von 1958 gibt’s nimmer, die mach ich mir selber passend. Gestern hat’s auf dem Acker ' +
      'östlich vom Ort an Dampfbuggy zerrissen: Kessel geplatzt, Teile übers ganze Feld. Dem Fahrer is nix passiert, ' +
      'der sucht bloß noch sein Hut. Sammel mir acht Stück zam: Zahnräder, Federn, Ventile, was halt rumliegt.',
    done:
      'Zahnräder, a Feder, zwei Ventile … und des da is a Löffel. Egal, passt alles. ' +
      'Gib mir a Stund und a Seidla, dann läuft die Spritzn wieder.',
    xp: 400,
  },
  {
    id: 'nos',
    title: 'Für an guten Kunden',
    giver: 'bernhard',
    ender: 'bernhard',
    needs: ['buggyteile'],
    goal: {kind: 'collect', what: 'nos', n: 1, label: 'N.O.S. besorgt'},
    task: 'Kauf beim Grönert vor dem Lagerhaus, neben der Feuerwehr, eine Flasche N.O.S. (Handeln) und bring sie Bernhard.',
    text:
      'Ich hab an Kunden, der will, dass sein Dampfbuggy schneller is als dem Pfarrer sei Segen. Dafür brauch ich N.O.S.: ' +
      'Nitro-Odem-Sud. Der Grönert im Lagerhaus hat des Zeug ganz hinten im Regal, gleich neben dem Rattengift. ' +
      'Kauf mir a Flasche, du kriegst dei Geld mit Aufschlag wieder. Und net schütteln!',
    done:
      'Net g’schüttelt? Sauber. Der Kunde kriegt sein N.O.S., du kriegst dei Geld, und ich hab nix g’sehn. ' +
      'Wenn’s heut Nacht in Kleinwachenroth kracht: Mir war’n des net.',
    xp: 350,
    copper: 500,
  },
  {
    id: 'laeuft',
    title: 'Läuft wieder',
    giver: 'bernhard',
    ender: 'kommandant',
    needs: ['buggyteile'],
    goal: {kind: 'deliver', what: 'motor', to: ['kommandant'], n: 1, label: 'Pumpenmotor zurückgebracht'},
    task: 'Trag den gerichteten Pumpenmotor zurück zum Kommandanten bei der Feuerwehr.',
    text:
      'Fertig! Schnurrt wie a Katz. Ich hab ihm bei der Gelegenheit a bissl mehr Dampf geben, ' +
      'des sagst dem Kommandanten aber net. Trag ihn wieder nauf zur Feuerwehr. Und heb aus den Knien!',
    thanks: {kommandant: 'Da ist er ja! Stell ihn hin, ich zieh gleich mal an …'},
    done:
      'Erster Zug, und er läuft! Und wie! Der Strahl geht ja bis nüber zum Lagerhaus. ' +
      'Was hat der Bernhard da gemacht? Egal. Die Wehr dankt, Kamerad. Beim nächsten Frühschoppen geht dei Seidla auf uns.',
    xp: 500,
  },
  {
    id: 'kellerfest',
    title: 'Kellerfest',
    giver: 'pasi',
    ender: 'josef',
    needs: ['schwallclub'],
    goal: {kind: 'collect', what: 'festzeug', n: 6, label: 'Festzeug geholt'},
    task:
      'Hol 6 Teile Festzeug am Lager des Schwallclubs, über der Reichen Ebrach südöstlich vom alten Bahnhof, ' +
      'und bring sie Josef auf den Festplatz an der Albacher Straße, nördlich der Metzgerei.',
    text:
      'Perkele, Samstag ist Kellerfest, und es steht noch nix! Bierbänk, Fässla, Lampions, der Zapfhahn: ' +
      'Alles liegt im Lager vom Schwallclub, gleich hinter der Brücke überm Bach, südöstlich vom alten Bahnhof. ' +
      'Der Josef baut schon droben an der Albacher Straße auf und flucht, weil er nix zum Aufbauen hat. ' +
      'Schaff ihm sechs Sachen hin. Und probier net vom Bier, des zählt der Josef nach!',
    done:
      'Na endlich! Die Bänk stell i da hin, die Lampions in die Linde, und des Fass … des Fass is ja scho angezapft. ' +
      'Egal. Samstag um sechse geht’s los. Du bist eingeladen, du hast ja eh schon g’schafft.',
    xp: 400,
  },
  {
    id: 'fasching',
    title: 'Kinderfasching',
    giver: 'pasi',
    ender: 'elferrat',
    needs: ['schwallclub'],
    goal: {kind: 'collect', what: 'lichterkette', n: 4, label: 'Lichterketten'},
    task:
      'Hol 4 Lichterketten am Lager des Schwallclubs, über der Reichen Ebrach südöstlich vom alten Bahnhof, ' +
      'und bring sie dem Elferratspräsidenten an die Ebrachtalhalle, neben der Schule.',
    text:
      'Heut Nachmittag ist Kinderfasching in der Ebrachtalhalle, und wer macht die Technik? Der Schwallclub, wie jedes Jahr. ' +
      'Bloß hat’s keiner vorbereitet. Die Lichterketten hängen im Lager, hinter der Brücke überm Bach. ' +
      'Bring dem Elferrat vier Stück an die Halle. Und knot sie net zam, des hab i letztes Jahr scho g’macht.',
    done:
      'Lichterketten! Helau! Die hängen mer gleich über die Bühne. ' +
      'Aber Musik ham mer noch keine, und der Clown is a net da. Kannst du no was für uns tun?',
    xp: 300,
  },
  {
    id: 'boxen',
    title: 'Ohne Musik koa Polonaise',
    giver: 'elferrat',
    ender: 'elferrat',
    needs: ['fasching'],
    goal: {kind: 'collect', what: 'lautsprecher', n: 2, label: 'Lautsprecher'},
    task: 'Hol 2 Lautsprecher, die das Toxicity an der Hauptstraße vor die Tür gestellt hat, und bring sie zur Ebrachtalhalle.',
    text:
      'Unsere Anlage hat der Hausmeister beim Sommerfest gegrillt, frag net. Das Toxicity an der Hauptstraße leiht uns zwei Boxen, ' +
      'die stehen scho draußen vor der Tür. Bring sie her. Aber dreh fei net auf, die sind für Heavy Metal eingestellt.',
    done:
      'Die sind ja größer als die Kinder! Gut, dann leiser drehen. ' +
      'Jetzt fehlt bloß noch der Clown.',
    xp: 300,
  },
  {
    id: 'clown',
    title: 'Wo ist der Clown?',
    giver: 'elferrat',
    ender: 'clown',
    needs: ['fasching'],
    goal: {kind: 'talk', what: 'clown', n: 1},
    task: 'Find Clown Pepe vor dem Gasthof Linsner an der Hauptstraße und erinner ihn an den Kinderfasching.',
    text:
      'Der Clown Pepe hätte um zwei da sein sollen. Jetzt ist es halb drei, und die Kinder werfen scho mit Konfetti nach mir. ' +
      'Der hockt bestimmt beim Linsner bei die Weißwürscht. Geh hin und sag ihm, dass heut Fasching ist. Heut!',
    done:
      'Heut?! Ich dacht, des is nächste Woch! Tröööt! Sag dem Elferrat, ich komm. ' +
      'Ich muss bloß noch die Nase finden. Und die Schuh. Und vielleicht a Weißwurscht für unterwegs.',
    xp: 250,
  },
  {
    id: 'tannenbaum',
    title: 'O Tannenbaum',
    giver: 'pasi',
    ender: 'pasi',
    needs: ['schwallclub'],
    goal: {kind: 'collect', what: 'christbaum', n: 8, label: 'Christbäume eingesammelt'},
    task: 'Sammle 8 Christbäume ein, die die Leute überall in Wachenroth vor ihrem Haus an den Straßenrand gestellt haben.',
    text:
      'Nach Dreikönig sammelt der Schwallclub wie jedes Jahr die Christbäume ein. Die Leute stellen sie vors Haus an die Straße, ' +
      'und an jedem hängt ein Kuvert mit einer Spende für den Kindergarten. Heuer fehlt uns ein Fahrer, der Bulldog steht scho vorm Club. ' +
      'Sammel mir acht Bäume ein, die stehen überall im Dorf am Straßenrand. Und die Kuverts bleiben dran, Perkele!',
    done:
      'Acht Bäume, acht Kuverts. Die Bäume fahr i nachher zur Sammelstelle am Containerplatz. ' +
      'Und die Spenden … 160 Euro! Des muss gleich zur Kunni in die Kita.',
    xp: 400,
  },
  {
    id: 'spenden',
    title: 'Für die Villa Kunterbunt',
    giver: 'pasi',
    ender: 'kunni',
    needs: ['tannenbaum'],
    goal: {kind: 'deliver', what: 'spenden', to: ['kunni'], n: 1, label: 'Spenden abgegeben'},
    task: 'Bring die 160 Euro Spenden zu Erzieherin Kunni in die Kita Villa Kunterbunt.',
    text:
      'Hier, die Kuverts. 160 Euro für die Kita. Bring’s der Kunni in die Villa Kunterbunt, bevor die zumacht. ' +
      'Und nix abzweigen für a Seidla, i hab nachgezählt!',
    thanks: {kunni: 'Für uns? Hundertsechzig Euro! Davon kaufen mer an neuen Sandkasten. Oder Pflaster. Wahrscheinlich Pflaster.'},
    done: 'Sag dem Schwallclub danke von allen Kindern. Die malen euch was. Es wird ein grüner Ork mit Christbaum.',
    xp: 250,
  },
];

export const quest = id => QUESTS.find(q => q.id === id);

/**
 * An empty quest log: what is under way (with progress) and what is done.
 * @return {!Object}
 */
export const newLog = () => ({active: {}, done: []});

/**
 * Whether a quest can be taken now.
 * @param {!Object} log
 * @param {!Object} q
 * @return {boolean}
 */
export function canTake(log, q) {
  // one at a time from each giver: finish theirs before they give the next
  const busy = Object.keys(log.active).some(id => quest(id)?.giver === q.giver);
  return !busy && !log.done.includes(q.id) && q.needs.every(id => log.done.includes(id));
}

/**
 * Whether a quest under way can be handed in.
 * @param {!Object} log
 * @param {!Object} q
 * @return {boolean}
 */
export function isReady(log, q) {
  return q.id in log.active && (q.goal.kind === 'talk' || done(log, q) >= q.goal.n);
}

/**
 * How far a quest under way has come: kills, finds, or people reached.
 * @param {!Object} log
 * @param {!Object} q
 * @return {number}
 */
export function done(log, q) {
  const n = log.active[q.id] || 0;
  if (q.goal.kind !== 'deliver') {
    return n;
  }
  return q.goal.to.filter((_, i) => n & (1 << i)).length;
}

/**
 * Hands one of the things of a `deliver` quest to somebody waiting for it.
 * @param {!Object} log
 * @param {string} npc
 * @return {!Array<!Object>} The quests that moved on.
 */
export function deliver(log, npc) {
  const moved = [];
  for (const id of Object.keys(log.active)) {
    const q = quest(id);
    const i = q.goal.kind === 'deliver' ? q.goal.to.indexOf(npc) : -1;
    if (i >= 0 && !(log.active[id] & (1 << i))) {
      log.active[id] |= 1 << i;
      moved.push(q);
    }
  }
  return moved;
}

/**
 * A log from a save with the quests that are no more taken out.
 * @param {!Object} log
 * @return {!Object}
 */
export function cleanLog(log) {
  const known = id => QUESTS.some(q => q.id === id);
  const active = {};
  for (const [id, n] of Object.entries(log?.active || {})) {
    if (known(id)) {
      active[id] = n;
    }
  }
  return {active, done: (log?.done || []).filter(known)};
}

/**
 * Takes a quest.
 * @param {!Object} log
 * @param {string} id
 * @return {boolean} Whether the quest was added.
 */
export function accept(log, id) {
  if (!canTake(log, quest(id))) {
    return false;
  }
  log.active[id] = 0;
  return true;
}

/**
 * Counts a kill or a find for every quest that wants it.
 * @param {!Object} log
 * @param {string} what
 * @return {!Array<!Object>} The quests that moved on.
 */
export function credit(log, what) {
  const moved = [];
  for (const id of Object.keys(log.active)) {
    const q = quest(id);
    if (q.goal.what === what && (q.goal.kind === 'kill' || q.goal.kind === 'collect') && log.active[id] < q.goal.n) {
      log.active[id]++;
      moved.push(q);
    }
  }
  return moved;
}

/**
 * Hands in a quest.
 * @param {!Object} log
 * @param {string} id
 * @return {boolean} Whether it was ready.
 */
export function finish(log, id) {
  if (!isReady(log, quest(id))) {
    return false;
  }
  delete log.active[id];
  log.done.push(id);
  return true;
}

/**
 * What somebody has for you: quests to hand in, quests to take, and quests
 * still under way that end with them.
 * @param {!Object} log
 * @param {string} npc
 * @return {{ready: !Array, take: !Array, busy: !Array}}
 */
export function offers(log, npc) {
  return {
    ready: QUESTS.filter(q => q.ender === npc && isReady(log, q)),
    take: QUESTS.filter(q => q.giver === npc && canTake(log, q)),
    busy: QUESTS.filter(q => q.ender === npc && q.id in log.active && !isReady(log, q)),
  };
}

/**
 * The sign over somebody's head: a gold ? to hand in, a gold ! for a new
 * quest, a grey ? while one is under way.
 * @param {!Object} log
 * @param {string} npc
 * @return {string} 'ready', 'take', 'busy' or ''.
 */
export function mark(log, npc) {
  const o = offers(log, npc);
  return o.ready.length ? 'ready' : o.take.length ? 'take' : o.busy.length ? 'busy' : '';
}

/**
 * Experience needed to go from one level to the next.
 * @param {number} level
 * @return {number}
 */
export const xpToLevel = level => 150 * level;
