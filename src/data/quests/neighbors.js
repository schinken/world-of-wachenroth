export const NEIGHBORS = [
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
];
