// Holding the right mouse button turns the usual left/right turns into
// sideways steps. Arrow keys always turn, even when steering with the mouse.
export function movementInput(keys, buttons, code) {
  const held = action => keys.has(code(action));
  const orbit = (buttons & 1) !== 0;
  const steer = (buttons & 2) !== 0;
  const left = held('turnLeft');
  const right = held('turnRight');
  return {
    orbit,
    steer,
    turn: (steer ? 0 : left - right) + keys.has('ArrowLeft') - keys.has('ArrowRight'),
    side: (held('right') || (steer && right)) - (held('left') || (steer && left)),
    forward: held('forward') || keys.has('ArrowUp') || (orbit && steer),
    back: held('back') || keys.has('ArrowDown'),
    sprint: held('sprint'),
    jump: held('jump'),
  };
}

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
