export const OPENING = [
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
    done: 'Rainer schickt dich? Endlich einer mit ordentlich Kraft in den Armen. Ich hab Arbeit für dich.',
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
    task: 'Erlege den Alten Keiler im Wald hinter der Mühle, dann berichte Rainer.',
    text:
      'Die Wölfe waren nicht das eigentliche Problem. Im Wald östlich vom Dorf, hinter der Mühle, haust der Alte Keiler. ' +
      'Riesig ist er, und älter als ich. Bring ihn zur Strecke und erzähl Rainer davon. Nimm dich in Acht!',
    done: 'Den Alten Keiler? Allein? Respekt. Ab heute gehörst du zu Wachenroth. ' + 'Die Kerwa wird dieses Jahr dir zu Ehren gefeiert!',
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
      'Sechs Fässla, und keins leer! Willkommen im Schwallclub. Ab heute trägst du unseren Namen. ' + 'Und jetzt: ein K1 auf den Neuen!',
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
