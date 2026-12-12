// Beasts, critters and fleeing quest animals all stop at their destination.
export function walkTowards(actor, x, y, speed, dt) {
  const dx = x - actor.x;
  const dy = y - actor.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) {
    return;
  }
  const s = Math.min(d, speed * dt);
  actor.x += (dx / d) * s;
  actor.y += (dy / d) * s;
  actor.face = Math.atan2(dx, dy);
  actor.speed = speed;
}
