/**
 * @fileoverview Who makes noise where: the hero's feet and jumps, grazing
 * boars, critters, hens, villagers talking and working, steam machines, and
 * the beds of wind, water, fire, crowds, the car wash and the works. It only
 * reads the game (window.wow and the modules' exported positions) and tells
 * sfx.js what to play.
 */

import {MAP} from '../../map.js';
import {AMBIENT} from '../ambient.js';
import {SPOTS, standAt} from '../props/props.js';
import * as sfx from './sfx.js';
import {STEAM} from '../buildings/village-works.js';
import {VEHICLES} from '../vehicles/vehicles.js';
import {POI, PONDS, RIVERS, groundAt, inHouse, inWater, soil} from '../world.js';

// The village, where the wind is softer: this far round the church.
const VILLAGE = 380;
// Fires by kind of prop and how loud each crackles.
const FIRES = [
  ['campfire', 1],
  ['brazier', 0.7],
  ['torch', 0.25],
  ['tiki', 0.25],
];

// Seconds to the next call of each grazing beast, critter, hen or machine.
const next = new WeakMap();
// What a critter's flight or a villager's speech bubble had left last frame,
// to hear when it starts anew.
const was = new WeakMap();
// The hammer or axe blows each villager has struck so far.
const blows = new WeakMap();
let footfall = 0;
let air = false;
let casting = false;
let slow = 0;
let birdIn = 3;
let howlIn = 40;
// Points that sound: [x, y, loud] flat; filled on the first update.
let WATER = null;
let FIRE = null;

/**
 * Called every frame while the game runs.
 * @param {number} dt
 */
export function update(dt) {
  const wow = window.wow;
  if (!wow) {
    return;
  }
  const me = wow.me;
  sfx.listen(me.x, me.y, wow.view.yaw);
  hero(me);
  beasts(wow.mobs, me, dt);
  critters(wow.critters, me, dt);
  villagers();
  machines(me, dt);
  if ((slow -= dt) <= 0) {
    slow = 0.15;
    beds(me, wow.mobs, 0.15);
  }
}

/**
 * What the ground under a point is, for footsteps.
 * @param {number} x
 * @param {number} y
 * @return {string} 'wood', 'water', 'stone' or 'grass'.
 */
function under(x, y) {
  return sfx.surface({
    deck: standAt(x, y) > groundAt(x, y) + 0.05,
    house: inHouse(x, y),
    water: inWater(x, y) || inRiver(x, y),
    stone: soil(x, y) === 'stone',
  });
}

/**
 * Whether a point lies in a river or stream.
 * @param {number} x
 * @param {number} y
 * @return {boolean}
 */
function inRiver(x, y) {
  for (const r of RIVERS) {
    // the course has a point every 3 m or less
    const half = r.w / 2 + 1.5;
    for (let i = 0; i < r.pts.length; i += 2) {
      if (Math.abs(r.pts[i] - x) < half && Math.abs(r.pts[i + 1] - y) < half && Math.hypot(r.pts[i] - x, r.pts[i + 1] - y) < half) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Steps in time with the legs, the jump and the landing, the gathering hum.
 * @param {!Object} me
 */
function hero(me) {
  // a foot comes down each time the stride's phase passes a half turn
  const f = Math.floor(me.model.phase / Math.PI + 0.5);
  if (me.lift > 0 && !air) {
    sfx.play('jump');
  } else if (me.lift === 0 && air) {
    sfx.play('land');
    sfx.play(`step-${under(me.x, me.y)}`);
  } else if (f !== footfall && me.lift === 0 && me.speed > 0 && !me.dead) {
    sfx.play(`step-${under(me.x, me.y)}`);
  }
  footfall = f;
  air = me.lift > 0;
  if (!!me.cast !== casting) {
    casting = !!me.cast;
    sfx.bed('cast', casting ? 1 : 0);
  }
}

/**
 * Counts a timer down; true when it ran out, and sets it again.
 * @param {!Object} who
 * @param {number} dt
 * @param {number} min Seconds to the next time, at least.
 * @param {number} spread Plus up to this many.
 * @return {boolean}
 */
function due(who, dt, min, spread) {
  const left = (next.has(who) ? next.get(who) : Math.random() * (min + spread)) - dt;
  if (left > 0) {
    next.set(who, left);
    return false;
  }
  next.set(who, min + Math.random() * spread);
  return true;
}

/**
 * Whether a countdown was just set again (a flight, a speech bubble).
 * @param {!Object} who
 * @param {number} v Its value now.
 * @return {boolean}
 */
function rose(who, v) {
  const up = v > (was.get(who) ?? Infinity) + 0.1;
  was.set(who, v);
  return up;
}

/**
 * Grazing boars snort and grunt now and then.
 * @param {!Array<!Object>} mobs
 * @param {!Object} me
 * @param {number} dt
 */
function beasts(mobs, me, dt) {
  for (const m of mobs) {
    if (m.dead || m.state !== 'idle' || !['boar', 'keiler'].includes(m.kind) || Math.abs(m.x - me.x) + Math.abs(m.y - me.y) > 60) {
      continue;
    }
    if (due(m, dt, 5, 9)) {
      sfx.play(`${m.kind}-${Math.random() < 0.5 ? 'snort' : 'grunt'}`, m.x, m.y);
    }
  }
}

/**
 * Crows, sheep, frogs and deer call now and then; crows also when chased up,
 * hens when the hero scatters them.
 * @param {!Array<!Object>} list
 * @param {!Object} me
 * @param {number} dt
 */
function critters(list, me, dt) {
  for (const c of list || []) {
    if (Math.abs(c.x - me.x) + Math.abs(c.y - me.y) > 90) {
      continue;
    }
    const kind = c.den.kind;
    if ((kind === 'crow' && rose(c, c.flee)) || critterDue(kind, c, dt)) {
      sfx.play(kind, c.x, c.y);
    }
  }
  for (const h of AMBIENT.hens) {
    if (h.dist < 45 && (rose(h, h.flee) || due(h, dt, 6, 14))) {
      sfx.play('hen', h.x, h.y);
    }
  }
}

/**
 * Whether a critter calls now.
 * @param {string} kind
 * @param {!Object} c
 * @param {number} dt
 * @return {boolean}
 */
function critterDue(kind, c, dt) {
  switch (kind) {
    case 'crow':
      return due(c, dt, 10, 25);
    case 'sheep':
      return due(c, dt, 8, 20);
    case 'frog':
      return due(c, dt, 3, 8);
    case 'deer':
      return due(c, dt, 40, 60);
    default:
      return false;
  }
}

/**
 * Villagers mumble when a speech bubble comes up, and their hammers and axes
 * ring and thud on each blow.
 */
function villagers() {
  for (const a of AMBIENT.agents) {
    if (a.dist > 45) {
      continue;
    }
    if (rose(a, a.sayT)) {
      sfx.play('mumble', a.x, a.y);
    }
    const m = a.model;
    if ((m.shown !== 'hammer' && m.shown !== 'chop') || m.actK < 0.5) {
      continue;
    }
    // the hammer is down each time sin(8 t) is at its lowest; the axe hits
    // the block 0.75 s into every 1.7 s swing (see actors.js act())
    const n = m.shown === 'hammer' ? Math.floor((m.actT * 8 - 1.5 * Math.PI) / (2 * Math.PI)) : Math.floor((m.actT - 0.75) / 1.7);
    if (blows.has(a) && n !== blows.get(a)) {
      sfx.play(m.shown === 'hammer' ? 'clink' : 'chop', a.x, a.y);
    }
    blows.set(a, n);
  }
}

/**
 * Steam machines chuff, faster when they drive.
 * @param {!Object} me
 * @param {number} dt
 */
function machines(me, dt) {
  for (const v of VEHICLES) {
    if (v.lod === 2 || !v.m.stacks.length || (!v.route && !v.warm) || Math.abs(v.x - me.x) + Math.abs(v.y - me.y) > 120) {
      continue;
    }
    if (due(v, dt, v.speed > 0.2 ? 0.35 : 2.5, 0.5)) {
      sfx.play('chuff', v.x, v.y);
    }
  }
}

/**
 * The nearest of some sounding points, and how loud it is.
 * @param {!Array<number>} pts Flat x, y, loud.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>} [x, y, loud, distance]
 */
function nearest(pts, x, y) {
  let best = [0, 0, 0, Infinity];
  for (let i = 0; i < pts.length; i += 3) {
    const d = Math.hypot(pts[i] - x, pts[i + 1] - y);
    if (d < best[3]) {
      best = [pts[i], pts[i + 1], pts[i + 2], d];
    }
  }
  return best;
}

/** Gathers the points where water and fire sound, once the world is built. */
function survey() {
  WATER = [];
  for (const r of RIVERS) {
    for (let i = 0; i < r.pts.length; i += 2) {
      WATER.push(r.pts[i], r.pts[i + 1], r.w > 4 ? 1 : 0.6);
    }
  }
  // ponds lap more quietly, along their shores
  for (const p of PONDS) {
    for (let i = 0; i < p.p.length; i += 2) {
      const [ax, ay] = [p.p[i], p.p[i + 1]];
      const [bx, by] = [p.p[(i + 2) % p.p.length], p.p[(i + 3) % p.p.length]];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 5);
      for (let k = 0; k < n; k++) {
        WATER.push(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, 0.35);
      }
    }
  }
  FIRE = [];
  for (const [kind, loud] of FIRES) {
    for (const [x, y] of SPOTS[kind] || []) {
      FIRE.push(x, y, loud);
    }
  }
}

/**
 * Moves the beds a few times a second, and the sounds that need a search:
 * birds in the trees, wolves howling far off.
 * @param {!Object} me
 * @param {!Array<!Object>} mobs
 * @param {number} dt
 */
function beds(me, mobs, dt) {
  if (!WATER) {
    survey();
  }
  const inside = inHouse(me.x, me.y);
  const town = Math.hypot(me.x - POI.church[0], me.y - POI.church[1]) < VILLAGE;
  sfx.bed('wind', inside ? 0.15 : town ? 0.45 : 0.9);
  for (const [name, pts] of [
    ['water', WATER],
    ['fire', FIRE],
  ]) {
    const [x, y, loud] = nearest(pts, me.x, me.y);
    sfx.bed(name, inside ? loud * 0.4 : loud, x, y);
  }
  const [sx, , sy] = STEAM.length ? nearestSteam(me) : [0, 0, 0];
  sfx.bed('steam', STEAM.length ? 1 : 0, sx, sy);
  sfx.bed('wash', 1, ...POI.carwash);
  crowd();
  if ((birdIn -= dt) <= 0) {
    birdIn = 2 + Math.random() * 6;
    const tree = treeNear(me.x, me.y, 30);
    if (tree && !inside) {
      sfx.play('bird', ...tree);
    }
  }
  if ((howlIn -= dt) <= 0) {
    howlIn = 40 + Math.random() * 60;
    const w = mobs.find(m => m.kind === 'wolf' && !m.dead && m.state === 'idle');
    if (w && Math.hypot(w.x - me.x, w.y - me.y) > 50) {
      sfx.play('wolf-howl', w.x, w.y);
    }
  }
}

/**
 * The steam point of the works nearest the hero, as [x, height, y].
 * @param {!Object} me
 * @return {!Array<number>}
 */
function nearestSteam(me) {
  let best = STEAM[0];
  for (const s of STEAM) {
    if (Math.hypot(s[0] - me.x, s[2] - me.y) < Math.hypot(best[0] - me.x, best[2] - me.y)) {
      best = s;
    }
  }
  return best;
}

/** A murmur where villagers stand together, louder the more there are. */
function crowd() {
  let n = 0;
  let x = 0;
  let y = 0;
  for (const a of AMBIENT.agents) {
    if (a.dist < 30) {
      n++;
      x += a.x;
      y += a.y;
    }
  }
  sfx.bed('murmur', n < 3 ? 0 : Math.min(1, (n - 2) / 8), n ? x / n : 0, n ? y / n : 0);
}

/**
 * A tree somewhere near a point, or null.
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {?Array<number>}
 */
function treeNear(x, y, r) {
  const t = MAP.trees;
  // start somewhere random, so not always the same tree sings
  const n = t.length / 3;
  const from = Math.floor(Math.random() * n);
  for (let k = 0; k < n; k++) {
    const i = ((from + k) % n) * 3;
    if (Math.abs(t[i] - x) < r && Math.abs(t[i + 1] - y) < r) {
      return [t[i], t[i + 1]];
    }
  }
  return null;
}
