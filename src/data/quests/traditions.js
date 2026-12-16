export const TRADITIONS = [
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
    task: 'Lad den Maibaum auf der Wiese der Höchstadter auf und bring ihn zu Rainer.',
    text:
      'Einer muss den Baam heimtragen, und du bist der Einzige im Dorf, der zwanzig Meter Fichte auf die Schulter kriegt. ' +
      'Er liegt noch auf der Wiese, wo du die Burschen verdroschen hast. Hol ihn und bring ihn zum Rainer. ' +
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
];
