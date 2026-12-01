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
    at: [1462, 948],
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
// something, or just going to see somebody (`talk`).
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
      'Der Laster vom Getränke Braun hat in der Kurve beim Getränkemarkt seine Fässla verloren. ' +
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
  return !(q.id in log.active) && !log.done.includes(q.id) && q.needs.every(id => log.done.includes(id));
}

/**
 * Whether a quest under way can be handed in.
 * @param {!Object} log
 * @param {!Object} q
 * @return {boolean}
 */
export function isReady(log, q) {
  return q.id in log.active && (q.goal.kind === 'talk' || log.active[q.id] >= q.goal.n);
}

/**
 * Takes a quest.
 * @param {!Object} log
 * @param {string} id
 */
export function accept(log, id) {
  if (canTake(log, quest(id))) {
    log.active[id] = 0;
  }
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
    if (q.goal.what === what && q.goal.kind !== 'talk' && log.active[id] < q.goal.n) {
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
