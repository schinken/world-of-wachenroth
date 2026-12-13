import {distance} from './combat.js';
import {wantsItem} from './gathering.js';
import {walkTowards} from './movement.js';

const TAU = Math.PI * 2;

// Run away from the hero. At the edge of the leash, run across the patch instead.
function flee(item, player, random) {
  const {x, y, hx, hy, runner} = item;
  const turn = random() - 0.5;
  let angle = Math.atan2(x - player.x, y - player.y) + turn;
  item.tx = x + Math.sin(angle) * 10;
  item.ty = y + Math.cos(angle) * 10;
  if (Math.hypot(item.tx - hx, item.ty - hy) > runner.leash) {
    angle = Math.atan2(hx - player.x, hy - player.y) + turn;
    item.tx = hx + Math.sin(angle) * runner.leash;
    item.ty = hy + Math.cos(angle) * runner.leash;
  }
  item.flee = 1.2;
}

// Hens rest after each sprint. The sow never tires, so she has to be cornered.
function move(item, player, dt, range, random) {
  const {runner} = item;
  item.speed = 0;
  if (item.flee > 0) {
    walkTowards(item, item.tx, item.ty, runner.speed, dt);
    item.flee -= dt;
    if (item.flee <= 0) {
      item.puff = runner.puff;
    }
  } else if (item.puff > 0) {
    item.puff -= dt;
  } else if (range < runner.shy && !player.dead) {
    flee(item, player, random);
  } else if ((item.wait -= dt) <= 0) {
    if (Math.hypot(item.tx - item.x, item.ty - item.y) < 0.3) {
      const angle = random() * TAU;
      item.tx = item.hx + Math.sin(angle) * 4;
      item.ty = item.hy + Math.cos(angle) * 4;
      item.wait = 2 + random() * 4;
    } else {
      walkTowards(item, item.tx, item.ty, 1.2, dt);
    }
  }
}

// Undo a blocked step. The sow can try either side of the obstacle within her leash.
function corner(item, x, y, blocked, random) {
  const {slip, leash} = item.runner;
  Object.assign(item, {x, y, tx: x, ty: y});
  const side = random() < 0.5 ? slip : -slip;
  for (const angle of slip ? [item.face + side, item.face - side] : []) {
    const dx = Math.sin(angle);
    const dy = Math.cos(angle);
    if (!blocked(x + dx * 1.5, y + dy * 1.5, 0.5) && Math.hypot(x + dx * 8 - item.hx, y + dy * 8 - item.hy) < leash) {
      item.tx = x + dx * 8;
      item.ty = y + dy * 8;
      break;
    }
  }
}

export function advanceRunner(item, player, dt, blocked, random = Math.random) {
  if (item.away || !wantsItem(player.log, item.what)) {
    Object.assign(item, {x: item.hx, y: item.hy, tx: item.hx, ty: item.hy, flee: 0, puff: 0});
    return 'inactive';
  }
  const {x, y} = item;
  // Both fleeing and escaping a grab use the distance at the start of the step.
  const range = distance(player, item);
  move(item, player, dt, range, random);
  if (blocked(item.x, item.y, 0.5)) {
    corner(item, x, y, blocked, random);
  }
  if (player.cast?.item === item && range > item.runner.shy) {
    player.cast = null;
    return 'escaped';
  }
  return 'active';
}
