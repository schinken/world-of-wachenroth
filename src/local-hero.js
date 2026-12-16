const SAVE = 'world-of-wachenroth';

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
