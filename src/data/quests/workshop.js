export const WORKSHOP = [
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
];
