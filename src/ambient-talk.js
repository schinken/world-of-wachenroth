/**
 * @fileoverview What the people of Wachenroth say when nobody gives them a
 * quest: lines said alone, conversations between two, and greetings for the
 * hero. Grouped by who says them. `{name}` is the hero's name.
 */

// Lines said alone, now and then.
export const SAY = {
  villager: [
    'Hast scho\' g\'hört? Die Wildsäu san wieder do!',
    'Des Bier im Adler is a Gedicht.',
    'Heit is a schöns Wetter, gell?',
    'Etz geh i zum Bäck, Weggla hol\'n.',
    'Mei Knie, mei Knie...',
    'Am Sonntag is Kerwa!',
    'Wo is denn mei Geldbeutel?',
    'Ka Zeit, ka Zeit!',
    'Bassd scho.',
    'Im Grünen Baum gibt\'s heut Karpfen.',
    'A Ork im Dorf. Was es net alles gibt.',
  ],
  club: [
    'Schwallclub, olé!',
    'No a Seidla, dann geh i hoam.',
    'Prost!',
    'Ohne Bier ka Club.',
  ],
  peon: [
    'Arbeit, Arbeit.',
    'Zug zug.',
    'Ich nicht gern Peon.',
    'Holz ist schwer.',
    'Jawohl, Häuptling!',
    'Bin ja schon dabei...',
    'Mir tut der Rücken weh.',
  ],
  grunt: [
    'Lok\'tar!',
    'Für die Horde!',
    'Ruhig heute.',
    'Niemand kommt an mir vorbei.',
    'Keine Wildsau kommt ins Dorf. Nicht auf meiner Wache.',
  ],
  troll: [
    'Hey Mann.',
    'Bleib entspannt, Mann.',
    'Die Geister sagen: no a Seidla.',
    'Voodoo is kein Spielzeug, Mann.',
  ],
  kid: [
    'Fang mich doch!',
    'Ätsch!',
    'Ich bin a Wildsau, grrr!',
    'Mama, a Ork!',
    'Pippi Langstrumpf wohnt in der Villa Kunterbunt!',
  ],
  worker: [
    'Beton muss trocknen, ich ned.',
    'Noch zwei Paletten, dann is Brotzeit.',
    'Feierabend is um fünfe.',
    'Röckelein baut, Wachenroth wohnt.',
  ],
};

// Conversations: lines said in turn, the first by whoever starts.
export const CHATS = {
  villager: [
    ['Servus! Wie geht\'s?', 'Muss ja, gell. Und dir?', 'Bassd scho.'],
    ['Hast scho\' g\'hört? Die Wildsäu san wieder do!', 'Ja, im Garten von der Nachbarin ham\'s alles umg\'wühlt.', 'Der Ork soll\'s richten.'],
    ['Gehst heut Abend in Adler?', 'Freilich. Des Bier im Adler is a Gedicht.', 'Dann bis später!'],
    ['Der Bäck hat heut Krapfen.', 'Oh mei, da muss i hin!'],
    ['Gestern hat\'s g\'regnet wie aus Kübeln.', 'Und morgen soll\'s wieder regnen.', 'Des is halt Franken.'],
    ['Der Ork beim Rathaus, is der gefährlich?', 'Ach wo, der hilft doch\'m Flo.', 'Na dann.'],
    ['Karpfen gibt\'s nur in die Monat mit R!', 'Etz is doch November.', 'Dann nix wie in Grünen Baum!'],
    ['Weißt was Neues?', 'Nix.', 'Des is a guate Nachricht.'],
    ['Hast die Wölf im Steigerwald g\'hört?', 'Die ganze Nacht ham\'s g\'heult.', 'Der Förster kümmert sich drum.'],
    ['Der Metzger Braun hat heut Stadtwurst.', 'Die mit Zwiebeln und Essig?', 'Genau die.'],
    ['Der Gumbrecht reißt scho\' wieder die Straß auf.', 'Mit sei\'m Minibagger.', 'Der hat a Freud dran.'],
  ],
  club: [
    ['Prost!', 'Prost, Schwallclub!', 'Auf\'n Flo!'],
    ['Der Pasi hat wieder K1 g\'macht.', 'Oh mei. Des brennt bis in die Zehen.', 'Perkele, sagt er dann immer.'],
    ['Mara, no a Seidla bitte!', 'Kommt glei. Aber des is dei letzts.', 'Des hast gestern a scho\' g\'sagt.'],
    ['Michi, was machen deine Hennen?', 'Sieben Eier heut. Die Berta is a Wucht.', 'Dann gibt\'s morgen Rührei für\'n ganzen Club!'],
    ['Bernhard, mei Karren quietscht.', 'Bring\'n vorbei, mir Mechanic Monkeys richten des.', 'Was kost\'s?', 'A Kasten Bier.'],
    ['Josef, baust uns an neuen Stammtisch?', 'Aus Eiche, für die Ewigkeit.', 'Und mit Bierhalter!'],
    ['Der Ork is etz a im Schwallclub.', 'Na dann muss er a Runde schmeißen!'],
  ],
  peon: [
    ['Mehr Holz?', 'Immer mehr Holz.', 'Arbeit, Arbeit.'],
    ['Der Bäck will Holz.', 'Der Bäck will immer Holz.', 'Zug zug.'],
    ['Pause?', 'Keine Pause. Grunt schaut.', '...'],
  ],
  kid: [
    ['Du bist!', 'Gar net wahr!', 'Doch!'],
    ['Wer als Erstes beim Zaun is!', 'Ich!'],
    ['Spiel mer Ork und Wildsau?', 'Ich bin der Ork!'],
  ],
  worker: [
    ['Brotzeit?', 'Brotzeit!'],
    ['Wie viel Säck no?', 'Hundert.', 'Dann pack mer\'s.'],
  ],
  orc: [
    ['Lok\'tar.', 'Lok\'tar ogar.'],
    ['Viel Holz heute.', 'Gut. Holz ist gut.'],
  ],
};

// What each group says to the hero passing by.
export const HELLO = {
  villager: ['Servus, {name}!', 'Grüß Gott!', 'Ah, der Ork vom Flo!', 'Na, scho\' fleißig?', 'Pass auf die Wildsäu auf!'],
  club: ['Servus, {name}! Kommst nachher in Club?', 'A Seidla für\'n {name}!', 'Schwallclub, olé!'],
  peon: ['Was?', 'Ja, Häuptling?', 'Arbeit, Arbeit.'],
  grunt: ['Lok\'tar ogar, {name}!', 'Stärke und Ehre.', 'Für die Horde!'],
  troll: ['Hey Mann!', 'Bleib locker, {name}.'],
  kid: ['A Ork! A echter Ork!', 'Bist du stark?', 'Darf i dei Axt halten?'],
  worker: ['Servus!', 'Pass auf, da is frischer Beton!'],
};

// What the market folk call out, one list per stall.
export const CALLS = [
  ['Frische Brezn! Frische Weggla!', 'Krapfen, noch warm!'],
  ['Bratwürscht, drei im Weggla!', 'Stadtwurst mit Musik!'],
  ['Karpfen aus\'m Aischgrund!', 'Frischer Fisch, kaum tot!'],
  ['Zwetschgen und Äpfel, frisch vom Baum!', 'Kraut und Rüben, alles aus\'m Garten!'],
  ['Voodoo-Gewürz! Macht jede Bratwurscht scharf, Mann!', 'Schrumpfköpfe, ganz frisch!'],
];
