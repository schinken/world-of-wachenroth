// Checks the ambient people in the running game: fast-forwards five minutes
// and reports what went wrong. Run it with tools/shot.js:
//   node tools/shot.js --js "return (await import('/tests/browser/ambient-check.js')).check()" --out shots/x.png
// It returns 'ok' or a list of problems.

import * as amb from '/src/ambient.js';
import {rand, setRandomSource} from '/src/ambient/common.js';
import {rng} from '/src/world-math.js';
import * as traffic from '/src/vehicles/vehicles.js';
import * as world from '/src/world.js';

// Keep the walk synchronous so real frames never interleave simulation steps.
export function check() {
  const previous = rand;
  try {
    setRandomSource(rng(317));
    return simulate();
  } finally {
    setRandomSource(previous);
  }
}

function simulate() {
  const {agents, hens} = amb.AMBIENT;
  const problems = [];
  const game = window.wow;
  const drivers = traffic.VEHICLES.filter(v => v.route);
  const odometers = drivers.map(v => v.dist);
  const start = new Map(agents.map(a => [a, [a.x, a.y, a.phase, a.trip]]));
  // how far each has gone
  const went = new Map(agents.map(a => [a, 0]));
  const inside = new Map();
  // the hero walks through the village so everybody near him gets pushed about
  const route = [
    [1480, 1000],
    [1440, 900],
    [1416, 770],
    [1270, 890],
    [1480, 1000],
  ];
  const steps = 300 * 20;
  for (let step = 0; step < steps; step++) {
    const k = (step / steps) * (route.length - 1);
    const [a, b] = [route[Math.floor(k)], route[Math.min(route.length - 1, Math.floor(k) + 1)]];
    game.me.x = a[0] + (b[0] - a[0]) * (k % 1);
    game.me.y = a[1] + (b[1] - a[1]) * (k % 1);
    const was = agents.map(o => [o.x, o.y]);
    traffic.update(1 / 20, game.me);
    amb.update(1 / 20, game);
    agents.forEach((o, i) => went.set(o, went.get(o) + Math.hypot(o.x - was[i][0], o.y - was[i][1])));
    if (step % 40) {
      continue;
    }
    for (const a of agents) {
      if (a.mode === 'walk' && a.dist < 150 && Math.hypot(...world.pushOut(a.x, a.y, 0.1).map((v, i) => v - [a.x, a.y][i])) > 1e-3) {
        inside.set(a, (inside.get(a) || 0) + 1);
        a.wasIn = `${Math.round(a.x)},${Math.round(a.y)}`;
      }
      for (const n of game.npcs) {
        // (out of sight they may walk through anything)
        if (a.dist < 150 && Math.hypot(n.x - a.x, n.y - a.y) < 0.9) {
          problems.push(`${a.def.title || a.def.name} stands on ${n.name}`);
        }
      }
    }
  }
  for (const [a, n] of inside) {
    // passing a tree trunk now and then is fine; staying in a house is not
    if (n > 5) {
      problems.push(`${a.def.name || a.def.title} spent ${n * 2} s inside something, last at ${a.wasIn}`);
    }
  }
  for (const a of agents) {
    const [, , phase, trip] = start.get(a);
    const moved = went.get(a) > 10 || a.phase !== phase || a.trip !== trip;
    const still = a.fixed || a.post;
    if (!moved && !still) {
      problems.push(`${a.def.name || a.def.title} (${a.def.job}) never got going`);
    }
  }
  if (!drivers.length) problems.push('no traffic');
  drivers.forEach((v, i) => {
    if (!Number.isFinite(v.x + v.y + v.dist) || v.dist - odometers[i] < 10)
      problems.push(`${v.name} (#${i}) stopped or has invalid coordinates`);
  });
  if (!hens.length) {
    problems.push('no hens');
  }
  return problems.length ? [...new Set(problems)] : 'ok';
}

// Real frames after starting play must work without the console interface.
export async function checkFrames() {
  const {agents} = amb.AMBIENT;
  const game = window.wow;
  const before = agents[0].chatIn;
  try {
    delete window.wow;
    for (let i = 0; i < 10 && agents[0].chatIn === before; i++) {
      await new Promise(requestAnimationFrame);
    }
    if (agents[0].chatIn === before) throw new Error('villagers stopped without the console interface');
  } finally {
    window.wow = game;
  }
}
