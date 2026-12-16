import {animate, dress, lod, makeOrc} from '../actors.js';
import * as hud from '../hud.js';
import {standAt as groundAt} from '../props/props.js';
import * as vehicles from '../vehicles/vehicles.js';
import {projectPoint} from '../rendering/projection.js';
import {bubble} from './chat.js';
import {follow, track} from './interpolation.js';

// Their models show this close, their name plates this close.
const SHOW = 200;
const PLATE = 60;

// the others on the server, by id
export const players = new Map();

/** Forgets the other players. */
export function clearPlayers() {
  for (const p of players.values()) {
    drop(p);
  }
  players.clear();
}

/**
 * Somebody else on the server: an orc with a name plate.
 * @param {!Object} o Player object.
 * @param {!THREE.Scene} scene
 * @param {number} myId
 */
export function add(o, scene, myId) {
  if (o.id === myId || players.has(o.id)) {
    return;
  }
  const model = makeOrc();
  if (Array.isArray(o.look) && o.look.length) {
    dress(model, o.look);
  }
  scene.add(model.root);
  // `player` and `poi`: a friendly target to click, never one to attack
  const p = {...o, player: true, poi: 'player', mount: 0, model, plate: hud.plate('', 'player'), bubble: null, sayT: 0, snaps: []};
  model.root.userData.owner = p;
  seat(p, o.mount || 0);
  plateName(p);
  // 0, 0 means not placed yet: wait for the first tick
  if (o.x || o.y) {
    track(p, o.x, o.y, o.face, o.speed, o.z);
  }
  players.set(o.id, p);
}

/**
 * Somebody left.
 * @param {number} pid
 */
export function leave(pid) {
  const p = players.get(pid);
  if (!p) {
    return;
  }
  hud.log(`${p.name} hat Wachenroth verlassen.`, 'system');
  drop(p);
  players.delete(pid);
}

/**
 * Takes a player's model, plate and bubble away.
 * @param {!Object} p
 */
function drop(p) {
  seat(p, 0);
  p.model.root.removeFromParent();
  p.plate.remove();
  if (p.bubble) {
    p.bubble.remove();
  }
}

/**
 * Puts a player on a machine or, with 0, back on their feet. A ridden
 * machine is out of everybody's way and parks again where its rider gets
 * off.
 * ponytail: a machine moved before you joined stands where it first stood
 * for you; the server would have to keep where each one is.
 * @param {!Object} p
 * @param {number} n The machine's number: its place in vehicles.VEHICLES + 1.
 */
function seat(p, n) {
  if (p.mount === n) {
    return;
  }
  const old = vehicles.VEHICLES[p.mount - 1];
  if (old) {
    vehicles.leaveSeat(old);
  }
  const v = vehicles.VEHICLES[n - 1];
  p.mount = vehicles.takeSeat(v, p) ? n : 0;
  p.model.act = p.mount ? 'sit' : '';
}

// Older servers send only the level. An explicit empty guild clears the title.
export function updateProgress({id, level, guild}) {
  const p = players.get(id);
  if (p) {
    p.level = level;
    if (typeof guild === 'string') p.guild = guild;
    plateName(p);
  }
}

/**
 * @param {!Object} p
 */
function plateName(p) {
  p.plate.querySelector('b').textContent = `${p.name} (${p.level})`;
  p.plate.querySelector('small').textContent = p.guild ? `<${p.guild}>` : '';
}

export function movePlayers(list) {
  for (const [pid, x, y, z, face, speed, dead, mount = 0] of list) {
    const p = players.get(pid);
    if (p) {
      p.dead = dead;
      seat(p, mount);
      track(p, x, y, face, speed, z);
    }
  }
}

export function updateLook(id, gear) {
  const p = players.get(id);
  if (p && Array.isArray(gear)) {
    dress(p.model, gear);
  }
}

export function drawPlayers(dt, me, camera) {
  for (const p of players.values()) {
    follow(p);
    const d = Math.hypot(p.x - me.x, p.y - me.y);
    const m = p.model;
    // the machine goes where its rider goes, seen or not
    const seatAt = p.mount ? vehicles.ride(vehicles.VEHICLES[p.mount - 1], p.x, p.y, Math.PI / 2 - p.face, p.speed) : null;
    m.root.visible = d < SHOW;
    const at = d < PLATE && !(p.bubble && p.sayT > 0) ? projectPoint(p.x, p.y, p.z + m.height, camera) : null;
    hud.place(p.plate, at);
    bubble(p, p.z + m.height + 0.3, dt, camera, d < PLATE);
    if (!m.root.visible) {
      continue;
    }
    lod(m, Math.hypot(p.x - camera.position.x, p.y - camera.position.z));
    m.fallen = p.dead ? 1 : 0;
    m.root.position.set(p.x, groundAt(p.x, p.y) + p.z, p.y);
    if (seatAt) {
      // sitting, they are 0.45 above their feet (actors.js act())
      m.root.position.copy(seatAt).y -= 0.45;
    }
    m.root.rotation.y = p.face;
    animate(m, dt, p.dead || seatAt ? 0 : p.speed);
  }
}
