// Gathering spots can have different names from the things in the bag.
import {ITEMS} from '../loot.js';

// Cast time in seconds and distance in metres.
function spot(name, action = 'Sammeln', options = {}) {
  return {name, action, duration: 1.5, range: 4, ...options};
}

// Runners flee within 'shy' metres and stay within their leash (see the
// server's HEN_RANGE and SOW_RANGE). Gait caps leg speed. Hens rest for
// 'puff' seconds. The sow never tires but can be cornered at a wall (slip).
export const GATHERABLES = {
  sheaf: spot('Weizengarbe'),
  carp: spot('Karpfenschwarm', 'Angeln', {duration: 2.5, range: 7}),
  keg: spot('Bierfässla'),
  sword: spot('Schwert der tausend Wahrheiten', 'Herausziehen', {duration: 3}),
  scheit: spot('Buchenscheite'),
  henne: spot('Ausgebüxtes Huhn', 'Einfangen', {
    runner: {shy: 5, leash: 12, puff: 3, speed: 9, gait: 2},
  }),
  fass: spot('Kerwafass', 'Ausgraben', {duration: 3}),
  kraut: spot(ITEMS.kraut.name, 'Pflücken'),
  unkraut: spot('Unkraut', 'Jäten'),
  waid: spot('Färberwaid'),
  zwerg: spot('Gartenzwerg', 'Aufheben'),
  laub: spot('Laubhaufen', 'Zusammenrechen'),
  pilz: spot(ITEMS.pilz.name, 'Pflücken'),
  maibaum: spot('Wachenrother Maibaum', 'Aufladen', {duration: 3}),
  sau: spot('Rosi, die Sau', 'Einfangen', {
    runner: {shy: 6, leash: 35, puff: 0, speed: 10.5, gait: 10.5, slip: 1.2},
  }),
  brand: spot('Brandnest', 'Löschen'),
  wasser: spot('Bach: Eimer füllen', 'Eimer füllen'),
  buggyteil: spot('Buggyteil', 'Aufheben'),
  festzeug: spot('Festzeug', 'Aufladen'),
  lichterkette: spot('Lichterkette', 'Aufrollen'),
  lautsprecher: spot('Lautsprecher vom Toxicity', 'Aufladen'),
  christbaum: spot('Christbaum mit Kuvert', 'Aufladen'),
};

// Older clients show an unfamiliar server item as a sheaf.
export function gatherable(what) {
  return Object.hasOwn(GATHERABLES, what) ? GATHERABLES[what] : GATHERABLES.sheaf;
}
