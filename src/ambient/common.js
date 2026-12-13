export const TAU = Math.PI * 2;

// Beyond this many metres from the hero nobody is drawn; within NEAR they
// bump into houses and each other.
export const SHOW = 150;
export const NEAR = 60;

export const rand = Math.random;
export const pick = list => list[Math.floor(rand() * list.length)];
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
