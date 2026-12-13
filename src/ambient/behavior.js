import {hold} from '../actors.js';
import {freeSpot, pip} from '../world.js';
import {TAU, dist, pick, rand} from './common.js';
import {step, turn} from './movement.js';
import {CAMP, FIELD, FISH, GATES, PILES, PLAYS, SEATS, SQUARE, STALLS, facing, givers, near, spotFor} from './places.js';
import {say} from './rendering.js';
import {clear, route} from './roads.js';

/**
 * Puts somebody where they start: at their post or somewhere along their
 * rounds.
 * @param {!Object} a
 */
export function place(a, agents) {
  const def = a.def;
  switch (def.job) {
    case 'stroll':
      startAt(a, spotFor(placeName(pick(def.places))), 3);
      return;
    case 'farm': {
      const p = FIELD.length ? pick(FIELD) : [SQUARE[0], SQUARE[1]];
      [a.x, a.y] = p;
      return;
    }
    case 'haul':
      startAt(a, spotFor(placeName(pick(def.to))), 3);
      return;
    case 'vendor': {
      const s = STALLS[def.stall];
      setPost(a, s ? {x: s.x, y: s.y, face: s.face, act: '', hold: null} : null);
      return;
    }
    case 'stand': {
      const s = spotFor(def.at);
      const others = agents.filter(o => o !== a && o.def.job === 'stand' && o.def.at === def.at).length;
      const k = (others % 2 ? -1 : 1) * (0.9 + Math.floor(others / 2) * 1.8);
      const [x, y] = freeSpot(s.x + s.ux * k, s.y + s.uy * k, 0.45);
      setPost(a, {x, y, face: s.face + Math.PI, act: def.act || '', hold: def.hold || null});
      return;
    }
    case 'seat':
      takeSeat(a, SEATS[def.seat]);
      return;
    case 'guard': {
      const g = GATES[def.gate % Math.max(1, GATES.length)];
      setPost(a, g ? {...g, act: 'guard', hold: null} : null);
      return;
    }
    case 'patrol': {
      const g = GATES[def.gates[0] % Math.max(1, GATES.length)];
      startAt(a, g ? {x: g.x, y: g.y, ux: 1, uy: 0} : spotFor('church'), 2);
      a.act = 'guard';
      return;
    }
    case 'kids': {
      const p = PLAYS[def.area];
      if (!p || !p.pts.length) {
        setPost(a, null);
        return;
      }
      [a.x, a.y] = pick(p.pts);
      a.play = p;
      p.it = p.it || a;
      return;
    }
    case 'fish': {
      const f = FISH[def.where];
      setPost(a, f ? {...f, act: 'fish', hold: 'rod'} : null);
      return;
    }
    case 'camp':
      placeCamp(a);
      return;
  }
}

/**
 * Puts somebody at a spot, a little to one side.
 * @param {!Object} a
 * @param {!Object} s x, y, ux, uy
 * @param {number} spread
 */
function startAt(a, s, spread) {
  [a.x, a.y] = near(s, spread);
}

/**
 * Gives somebody a fixed post; with none, they stand on the square.
 * @param {!Object} a
 * @param {?Object} post x, y, face, act, hold
 */
function setPost(a, post) {
  if (!post) {
    const [x, y] = freeSpot(SQUARE[0] + rand() * 10 - 5, SQUARE[1] + rand() * 10 - 5, 0.5);
    post = {x, y, face: rand() * TAU, act: '', hold: null};
  }
  a.post = post;
  a.fixed = ['vendor', 'seat', 'fish', 'guard', 'camp'].includes(a.def.job);
  a.x = post.x;
  a.y = post.y;
  a.face = post.face;
  arrive(a, {secs: 20 + rand() * 30, act: post.act, hold: post.hold ?? a.def.hold ?? null, face: post.face});
}

/**
 * Sits somebody on the first free seat of a row, or stands them nearby.
 * @param {!Object} a
 * @param {!Array<!Object>} row
 */
function takeSeat(a, row) {
  const s = row.find(t => !t.taken);
  if (!s) {
    setPost(a, null);
    return;
  }
  s.taken = a;
  a.seat = s;
  a.model.seat = a.def.model === 'peon' ? 0.42 : 0.48;
  setPost(a, {x: s.x, y: s.y, face: s.face, act: 'sit', hold: a.def.hold || null});
}

/**
 * Puts a camp dweller at their task.
 * @param {!Object} a
 */
function placeCamp(a) {
  switch (a.def.role) {
    case 'train':
      setPost(a, CAMP.train ? {...CAMP.train, act: 'chop', hold: null} : null);
      return;
    case 'chop':
      setPost(a, CAMP.chop ? {...CAMP.chop, act: 'chop', hold: 'axe'} : null);
      return;
    case 'sit':
      takeSeat(a, SEATS.camp);
      return;
    default: {
      if (!CAMP.fire) {
        setPost(a, null);
        return;
      }
      const f = facing(CAMP.fire, [CAMP.fire[0] - 1, CAMP.fire[1] + 0.5], 2.0);
      setPost(a, {...f, act: '', hold: 'mug'});
    }
  }
}

/**
 * A place name made real: 'market' is any stall, or the church without.
 * @param {string} name
 * @return {string}
 */
function placeName(name) {
  return name === 'market' ? 'church' : name;
}

/**
 * Where to stand at a place, picked anew each visit.
 * @param {string} name
 * @return {!Object} x, y, face
 */
function standAtPlace(name) {
  if (name === 'market' && STALLS.length) {
    const s = pick(STALLS);
    const [x, y] = freeSpot(s.cx + rand() * 2 - 1, s.cy + rand() * 2 - 1, 0.45);
    return {x, y, face: s.back};
  }
  const s = spotFor(placeName(name));
  const [x, y] = near(s, 3);
  return {x, y, face: s.face};
}

/**
 * Starts a walk: what to hold and do on the way, and once there.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {!Object} way act, hold on the way
 * @param {!Object} there secs, act, hold, face, seat
 */
function go(a, x, y, way, there) {
  // never stop on a quest giver's spot
  for (const [gx, gy] of givers) {
    const d = Math.hypot(x - gx, y - gy);
    if (d < 1.8) {
      [x, y] = freeSpot(gx + ((x - gx) / (d || 1)) * 1.8, gy + ((y - gy) / (d || 1)) * 1.8, 0.45);
    }
  }
  a.mode = 'walk';
  a.act = way.act || '';
  hold(a.model, way.hold || null);
  a.then = there;
  route(a, x, y);
}

/**
 * Stops somebody to stay a while.
 * @param {!Object} a
 * @param {!Object} there secs, act, hold, face, seat
 */
function arrive(a, there) {
  a.mode = 'stay';
  a.speed = 0;
  a.left = there.secs;
  a.act = there.act || '';
  a.faceTo = there.face ?? null;
  hold(a.model, there.hold || null);
  if (there.seat) {
    // sit down properly on the bench
    a.x = there.seat.x;
    a.y = there.seat.y;
  }
}

/**
 * Decides what somebody does next when the walk or the stay is over.
 * @param {!Object} a
 */
function plan(a) {
  switch (a.def.job) {
    case 'stroll':
      planStroll(a);
      return;
    case 'haul':
      planHaul(a);
      return;
    case 'patrol':
      planPatrol(a);
      return;
    case 'farm':
      planFarm(a);
      return;
    default:
      planPost(a);
  }
}

/**
 * Off to the next place, and every other trip home.
 * @param {!Object} a
 */
function planStroll(a) {
  const def = a.def;
  if (a.seat) {
    a.seat.taken = null;
    a.seat = null;
  }
  a.trip++;
  const home = def.home && a.trip % 2 === 0;
  let name = home ? def.home : pick(def.places);
  if (name === a.last && !home) {
    name = pick(def.places);
  }
  a.last = name;
  const there = {
    secs: (home ? 25 : 8) + rand() * (home ? 35 : 18),
    act: home ? def.homeAct : '',
    hold: home ? def.homeHold || def.hold : def.hold,
  };
  // at the club, sit at the beer table if there is room
  const s = name === 'club' && SEATS.club.find(t => !t.taken);
  if (s) {
    s.taken = a;
    a.seat = s;
    a.model.seat = 0.48;
    // walk up behind the bench, then sit down on it
    go(
      a,
      s.x - Math.sin(s.face) * 0.9,
      s.y - Math.cos(s.face) * 0.9,
      {hold: def.hold},
      {...there, act: 'sit', hold: 'mug', face: s.face, seat: s, secs: 30 + rand() * 40},
    );
    return;
  }
  const p = standAtPlace(name);
  go(a, p.x, p.y, {hold: def.hold}, {...there, face: p.face});
}

/**
 * Work at the pile, carry the load over, and back again.
 * @param {!Object} a
 */
function planHaul(a) {
  const def = a.def;
  a.phase = 1 - a.phase;
  if (a.phase === 1) {
    const to = pick(def.to);
    let from;
    if (def.from === 'woodpile' && PILES.length) {
      // a woodpile near where the wood goes, not always the same
      const dest = to === 'market' ? {x: SQUARE[0], y: SQUARE[1]} : spotFor(to);
      const piles = PILES.slice().sort((p, q) => Math.hypot(p[0] - dest.x, p[1] - dest.y) - Math.hypot(q[0] - dest.x, q[1] - dest.y));
      const pile = pick(piles.slice(0, 3));
      from = facing(pile, [pile[0] + rand() * 2 - 1, pile[1] + rand() * 2 - 1], 1.7);
    } else {
      from = standAtPlace(def.from === 'woodpile' ? 'church' : def.from);
    }
    a.dest = to;
    go(
      a,
      from.x,
      from.y,
      {hold: def.tool || null},
      {secs: def.work ? 6 + rand() * 6 : 2, act: def.work, hold: def.tool || null, face: from.face},
    );
    return;
  }
  const p = standAtPlace(a.dest);
  go(a, p.x, p.y, {act: 'carry', hold: def.load}, {secs: 2.5, act: '', hold: null, face: p.face});
}

/**
 * A guard walks from gate to square to gate and looks about at each.
 * @param {!Object} a
 */
function planPatrol(a) {
  a.phase = (a.phase + 1) % 4;
  const g = GATES[a.def.gates[a.phase >> 1] % Math.max(1, GATES.length)];
  const p = a.phase % 2 || !g ? standAtPlace('market') : g;
  go(a, p.x, p.y, {act: 'guard'}, {secs: 6 + rand() * 8, act: 'guard', face: p.face});
}

/**
 * The farmer moves on along the field and works a while.
 * @param {!Object} a
 */
function planFarm(a) {
  if (!FIELD.length) {
    planPost(a);
    return;
  }
  const [x, y] = pick(FIELD);
  const work = a.def.hold === 'pitchfork';
  a.pace = 0.9;
  go(a, x, y, {hold: a.def.hold}, {secs: 8 + rand() * 10, act: work ? 'dig' : '', hold: a.def.hold, face: rand() * TAU});
}

/**
 * Back to the post if pushed off it, and stay on.
 * @param {!Object} a
 */
function planPost(a) {
  const p = a.post;
  if (!p) {
    arrive(a, {secs: 30, act: '', hold: a.def.hold});
    return;
  }
  const there = {secs: 20 + rand() * 30, act: p.act, hold: p.hold ?? a.def.hold ?? null, face: p.face, seat: a.seat};
  if (Math.hypot(a.x - p.x, a.y - p.y) > 0.6 && !a.seat) {
    go(a, p.x, p.y, {act: p.act === 'guard' ? 'guard' : '', hold: there.hold}, there);
    return;
  }
  arrive(a, there);
}

/**
 * A kid plays tag: whoever is it chases the nearest, the others run off
 * when it comes close, else they potter about.
 * @param {!Object} a
 * @param {number} dt
 */
function playTag(a, dt, agents) {
  const p = a.play;
  a.speed = 0;
  if (a.left > 0) {
    a.left -= dt;
    return;
  }
  a.act = '';
  if (p.it === a) {
    let prey = null;
    for (const o of agents) {
      if (o.play === p && o !== a && (!prey || dist(o, a) < dist(prey, a))) {
        prey = o;
      }
    }
    if (!prey) {
      return;
    }
    if (dist(prey, a) < 0.75) {
      p.it = prey;
      prey.left = 2.2;
      prey.act = '';
      a.left = 0.6;
      a.goal = null;
      if (a.dist < 30) {
        say(a, pick(['Hab di!', 'Du bist!', 'Ätsch!']));
        say(prey, pick(['Menno!', 'Gar net wahr!', 'Na wart!']));
      }
      return;
    }
    run(a, prey.x, prey.y, 3.0, dt);
    return;
  }
  const it = p.it;
  if (it && it.left <= 0 && dist(it, a) < 6) {
    // run to whichever of a few spots lies furthest from it
    if (!a.goal || a.fleeing !== it || Math.hypot(a.goal[0] - a.x, a.goal[1] - a.y) < 1) {
      let best = null;
      for (let i = 0; i < 6; i++) {
        const q = reachable(a, p.pts);
        if (!best || Math.hypot(q[0] - it.x, q[1] - it.y) > Math.hypot(best[0] - it.x, best[1] - it.y)) {
          best = q;
        }
      }
      a.goal = best;
      a.fleeing = it;
    }
    run(a, a.goal[0], a.goal[1], 2.7, dt);
    return;
  }
  a.fleeing = null;
  if (!a.goal || Math.hypot(a.goal[0] - a.x, a.goal[1] - a.y) < 0.5) {
    a.goal = reachable(a, p.pts);
    a.left = rand() * 3;
    if (rand() < 0.3) {
      a.act = 'cheer';
      a.left = 1.5;
    }
    return;
  }
  run(a, a.goal[0], a.goal[1], 1.4, dt);
}

/**
 * A point a kid can run to straight, or any if none of a few tried is.
 * @param {!Object} a
 * @param {!Array<!Array<number>>} pts
 * @return {!Array<number>}
 */
function reachable(a, pts) {
  for (let i = 0; i < 5; i++) {
    const q = pick(pts);
    if (clear(a.x, a.y, q[0], q[1])) {
      return q;
    }
  }
  return pick(pts);
}

/**
 * Runs straight at a point, staying in the play area.
 * @param {!Object} a
 * @param {number} x
 * @param {number} y
 * @param {number} pace
 * @param {number} dt
 */
function run(a, x, y, pace, dt) {
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) {
    return;
  }
  const s = Math.min(d, pace * dt);
  const nx = a.x + (dx / d) * s;
  const ny = a.y + (dy / d) * s;
  // (a kid pushed outside may run back in)
  if (pip(nx, ny, a.play.area) || !pip(a.x, a.y, a.play.area)) {
    a.x = nx;
    a.y = ny;
  } else {
    a.goal = reachable(a, a.play.pts);
  }
  a.speed = pace;
  turn(a, Math.atan2(dx, dy), dt);
  // run into a wall for a while: go somewhere else
  if ((a.stuck += dt) > 3) {
    if (Math.hypot(a.x - a.sx, a.y - a.sy) < 1) {
      a.goal = reachable(a, a.play.pts);
    }
    [a.sx, a.sy, a.stuck] = [a.x, a.y, 0];
  }
}

/**
 * Walking, staying, and what comes next.
 * @param {!Object} a
 * @param {number} dt
 */
export function think(a, dt, agents) {
  if (a.play) {
    playTag(a, dt, agents);
    return;
  }
  a.speed = 0;
  if (a.mode === 'walk') {
    if (step(a, dt)) {
      arrive(a, a.then || {secs: 5});
    }
    return;
  }
  if (a.talk) {
    return;
  }
  a.left -= dt;
  if (a.left <= 0) {
    plan(a);
  }
}
