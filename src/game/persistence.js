// The browser and the server use the same hero format. Keep transient
// fields (including the model, target and mount) out of both saves.
const SAVE = 'world-of-wachenroth';

export function heroSave(player) {
  const {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar} = player;
  return {name, level, xp, x, y, log, bag, copper, gear, spells, tips, bar};
}

// Access to localStorage itself can throw in a private window. The game
// can still run and send saves to the server.
export function readLocalHero() {
  try {
    return JSON.parse(localStorage.getItem(SAVE));
  } catch {
    return null;
  }
}

export function writeLocalHero(hero) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(hero));
  } catch {
    // No local save available.
  }
}

export function forgetLocalHero() {
  try {
    localStorage.removeItem(SAVE);
  } catch {
    // No local save available.
  }
}
