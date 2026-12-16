export const VILLAGE = [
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
    task: 'Bring die letzte Pizza zu Rainer am Rathaus.',
    text:
      'Halt, du hast da noch eine im Karton. Mit extra Käse, und auf dem Zettel steht "Rainer". ' +
      'Und ein Tiramisu! Bring’s ihm zum Rathaus, bevor der Käse kalt wird. Der Rainer wird sonst grantig.',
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
];
