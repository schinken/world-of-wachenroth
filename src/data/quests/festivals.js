export const FESTIVALS = [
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
    done: 'Die sind ja größer als die Kinder! Gut, dann leiser drehen. ' + 'Jetzt fehlt bloß noch der Clown.',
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
