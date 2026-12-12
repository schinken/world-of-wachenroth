import {clamp} from '../world-math.js';
import {distance, reach} from './combat.js';

const PLAYER_RADIUS = 0.6;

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

function turnPlayer(player, input, view, dt) {
  if (input.steer) {
    player.heading = view.yaw;
    player.face = player.heading;
  }
  if (input.turn) {
    const angle = Math.PI * input.turn * dt;
    player.heading += angle;
    player.face = player.heading;
    if (!input.orbit) {
      view.yaw += angle;
    }
  }
}

function travelSpeed(player, backwards, sprinting) {
  if (player.walk && !player.mount) {
    return 2.5;
  }
  if (backwards) {
    return 4.5;
  }
  if (player.mount) {
    return 15;
  }
  return sprinting ? 12 : 8;
}

function moveOnGround(player, input, view, world, dt) {
  const ahead = (input.forward || player.autorun) - input.back;
  const fx = Math.sin(player.heading);
  const fy = Math.cos(player.heading);
  let dx = fx * ahead - fy * input.side;
  let dy = fy * ahead + fx * input.side;
  let length = Math.hypot(dx, dy);

  const target = player.target;
  const far = target && distance(player, target);
  if (length > 0) {
    player.chase = false;
  } else if (player.chase && player.auto && target && !target.dead && far > reach(target) - 0.8) {
    dx = target.x - player.x;
    dy = target.y - player.y;
    length = far;
    player.heading = Math.atan2(dx, dy);
  }
  if (!length) {
    if (target && player.auto && !target.dead) {
      player.face = Math.atan2(target.x - player.x, target.y - player.y);
    }
    return;
  }

  player.cast = null;
  const backwards = ahead < 0 && !input.side;
  const speed = travelSpeed(player, backwards, ahead > 0 && input.sprint);
  dx /= length;
  dy /= length;
  player.face = backwards ? player.heading : Math.atan2(dx, dy);
  if (!input.orbit) {
    // Follow the shortest arc back behind the moving hero.
    const delta = player.heading - view.yaw;
    view.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 3);
  }

  // A mounted vehicle uses a single collision circle based on its width.
  const radius = player.mount ? player.mount.m.wid / 2 : PLAYER_RADIUS;
  const [x, y] = world.pushOut(player.x + dx * speed * dt, player.y + dy * speed * dt, radius, player.lift);
  player.x = clamp(x, 15, world.W - 15);
  player.y = clamp(y, 15, world.H - 15);
  player.speed = speed;
  if (player.chase) {
    // Give up after a second of making little progress against a wall or fence.
    const progress = far - distance(player, target);
    player.stuck = progress < speed * dt * 0.2 ? player.stuck + dt : 0;
    if (player.stuck > 1) {
      player.chase = false;
      return 'blocked';
    }
  }
}

function advanceJump(player, jump, dt) {
  if (jump && player.lift === 0 && !player.mount) {
    player.climb = 7;
  }
  player.lift = Math.max(0, player.lift + player.climb * dt);
  player.climb = player.lift > 0 ? player.climb - 20 * dt : 0;
}

// Resolve ground collisions with the current lift before advancing the jump.
export function movePlayer(player, input, view, world, dt) {
  player.speed = 0;
  if (player.dead) {
    return;
  }
  turnPlayer(player, input, view, dt);
  const result = moveOnGround(player, input, view, world, dt);
  advanceJump(player, input.jump, dt);
  return result;
}

export function mountPlayer(player, vehicle, vehicles) {
  if (player.dead || player.mount || !vehicles.takeSeat(vehicle, player)) {
    return false;
  }
  player.mount = vehicle;
  player.auto = false;
  player.cast = null;
  player.x = vehicle.x;
  player.y = vehicle.y;
  player.face = Math.PI / 2 - vehicle.a;
  return true;
}

// Park first so collision handling also clears the machine being left.
export function dismountPlayer(player, vehicles, world) {
  const vehicle = player.mount;
  if (!vehicle) {
    return false;
  }
  player.mount = null;
  vehicles.leaveSeat(vehicle);
  const offset = vehicle.m.wid / 2 + 0.8;
  const x = vehicle.x + Math.sin(vehicle.a) * offset;
  const y = vehicle.y - Math.cos(vehicle.a) * offset;
  [player.x, player.y] = world.pushOut(x, y, PLAYER_RADIUS);
  return true;
}
