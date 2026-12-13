import {walkTowards} from './movement.js';

const TAU = Math.PI * 2;

// Only visible critters move. Reuse the distance from the visibility check.
export function advanceCritter(critter, player, dt, distanceToHero, random = Math.random) {
  const {den, x, y} = critter;
  critter.speed = 0;
  if (distanceToHero < den.shy && !player.dead) {
    const angle = Math.atan2(x - player.x, y - player.y) + (random() - 0.5) * 0.6;
    critter.tx = x + Math.sin(angle) * 12;
    critter.ty = y + Math.cos(angle) * 12;
    critter.flee = 1.5;
  }
  if (critter.flee > 0) {
    critter.flee -= dt;
    const speed = den.kind === 'crow' ? 7 : den.kind === 'frog' ? 2.5 : 6;
    walkTowards(critter, critter.tx, critter.ty, speed, dt);
    return;
  }

  critter.wait -= dt;
  if (critter.wait > 0) {
    return;
  }
  if (Math.hypot(critter.tx - x, critter.ty - y) < 0.3) {
    const angle = random() * TAU;
    const radius = random() * den.r;
    critter.tx = den.x + Math.sin(angle) * radius;
    critter.ty = den.y + Math.cos(angle) * radius;
    critter.wait = 2 + random() * 6;
  } else {
    walkTowards(critter, critter.tx, critter.ty, den.kind === 'frog' ? 0.8 : 1.2, dt);
  }
}
