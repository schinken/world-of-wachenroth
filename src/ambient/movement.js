import {blocked} from '../world/collision.js';

/**
 * Turns somebody a little towards a heading.
 * @param {!Object} a
 * @param {number} want
 * @param {number} dt
 */
export function turn(a, want, dt) {
  const d = Math.atan2(Math.sin(want - a.face), Math.cos(want - a.face));
  a.face += d * Math.min(1, dt * 6);
}

/**
 * Walks along the path. Gives up on a waypoint that cannot be reached.
 * @param {!Object} a
 * @param {number} dt
 * @return {boolean} Whether the walk is over.
 */
export function step(a, dt) {
  const tx = a.path[a.wp * 2];
  const ty = a.path[a.wp * 2 + 1];
  const dx = tx - a.x;
  const dy = ty - a.y;
  const d = Math.hypot(dx, dy);
  const last = a.wp * 2 + 2 >= a.path.length;
  if (d < (last ? 0.35 : 1.2)) {
    if (last) {
      return true;
    }
    a.wp++;
    a.best = Infinity;
    a.stuck = 0;
    return false;
  }
  // slow down near the end, as people do
  const pace = a.pace * (last ? Math.min(1, 0.4 + d / 3) : 1);
  const s = Math.min(d, pace * dt);
  a.x += (dx / d) * s;
  a.y += (dy / d) * s;
  a.speed = pace;
  turn(a, Math.atan2(dx, dy), dt);
  if (d < a.best - 0.3) {
    a.best = d;
    a.stuck = 0;
  } else if ((a.stuck += dt) > 3) {
    if (last) {
      return true;
    }
    a.wp++;
    a.best = Infinity;
    a.stuck = 0;
  }
  return false;
}

/**
 * Keeps somebody near out of the others' way and out of the hero's.
 * @param {!Object} a
 * @param {!Array<!Object>} close Everybody near the hero.
 * @param {!Object} me
 */
export function avoid(a, close, me) {
  // seated, working, selling and guarding people stay put
  if (a.mode === 'stay' && (a.fixed || (a.act && a.act !== 'mug' && a.act !== 'basket'))) {
    return;
  }
  for (const o of close) {
    if (o !== a) {
      shove(a, o.x, o.y, o.mode === 'walk' ? 0.75 : 0.9, 0.5);
    }
  }
  // step aside for the hero
  shove(a, me.x, me.y, 1.25, 1);
}

/**
 * Moves somebody out of a circle, sideways if a wall is behind them.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {number} k How much of the overlap to undo.
 */
export function shove(a, x, y, r, k) {
  const dx = a.x - x;
  const dy = a.y - y;
  const d = Math.hypot(dx, dy);
  if (d >= r || d < 1e-4) {
    return;
  }
  const s = ((r - d) * k) / d;
  if (blocked(a.x + dx * s, a.y + dy * s, 0.3)) {
    if (!blocked(a.x - dy * s, a.y + dx * s, 0.3)) {
      a.x -= dy * s;
      a.y += dx * s;
    }
    return;
  }
  a.x += dx * s;
  a.y += dy * s;
}

/**
 * Faces somebody standing about the right way: towards whoever they talk
 * to, the hero when he comes close, or as their post says.
 * @param {!Object} a
 * @param {!Object} me
 * @param {number} dt
 */
export function look(a, me, dt) {
  if (a.mode !== 'stay' || a.play) {
    return;
  }
  const free = a.act === '' || a.act === 'mug' || a.act === 'basket';
  const other = a.talk && a.talk.other;
  if (other && free) {
    turn(a, Math.atan2(other.x - a.x, other.y - a.y), dt * 0.6);
  } else if ((a.dist < 4 || a.attend > 0) && free) {
    turn(a, Math.atan2(me.x - a.x, me.y - a.y), dt * 0.6);
  } else if (a.faceTo !== null) {
    turn(a, a.faceTo, dt * 0.5);
  }
}
