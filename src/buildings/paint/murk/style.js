// Murk's teal, from its logo, and the darker teal of its window frames.
export const TEAL = '#0ba8ba';

export const FRAME = '#13777c';

// The green and red of ELO, who run the filling station.
export const ELO_GREEN = '#2f9a3c';

export const ELO_RED = '#d8282a';

export const SLAB = 'Rockwell, "Roboto Slab", Georgia, serif';

// Cinzel, the font of the game's titles, if it loads in time.
export const FONT = await Promise.race([
  document.fonts.load('800 64px Cinzel').then(f => (f.length ? 'Cinzel' : 'Georgia')),
  new Promise(done => setTimeout(() => done('Georgia'), 2500)),
]).catch(() => 'Georgia');
