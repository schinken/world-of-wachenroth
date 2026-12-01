/**
 * @fileoverview Playing on a server (see docs/multiplayer.md): the WebSocket,
 * the hero's moves 10 times a second, the other players with their name
 * plates and speech bubbles, chat, and smooth movement for whatever the
 * server moves.
 */

import * as THREE from 'three';
import {animate, lod, makeOrc} from './actors.js';
import * as hud from './hud.js';
import {standAt as groundAt} from './props.js';

// Others are drawn this many milliseconds in the past, between two updates.
const DELAY = 100;
// Their models show this close, their name plates this close.
const SHOW = 200;
const PLATE = 60;

// The server is taken for gone after this many milliseconds of silence (it
// sends the players 10 times a second).
const SILENCE = 15000;

let socket = null;
let myId = 0;
// when the server was last heard
let heard = 0;
let sent = 0;
// the others on the server, by id
export const players = new Map();
// my own speech bubble rides on this
const mine = {x: 0, y: 0, z: 0, bubble: null, sayT: 0};

/** @return {number} My id on the server, 0 while offline. */
export const id = () => myId;

/** @return {boolean} Whether the server has let us in. */
export const online = () => myId > 0;

/** @return {number} Players on the server, me included. */
export const count = () => players.size + 1;

/**
 * Sends a message, if connected.
 * @param {!Object} msg
 */
export function send(msg) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

/**
 * Opens the connection and says hello. Messages the game needs go to
 * onGame (after the players are dealt with here); onDrop hears when the
 * connection is gone or never came.
 * @param {string} url
 * @param {!Object} hello
 * @param {function(!Object)} onGame
 * @param {function(boolean)} onDrop Gets whether we were online.
 */
export function connect(url, hello, onGame, onDrop) {
  close();
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    setTimeout(() => onDrop(false));
    return;
  }
  socket = ws;
  // no welcome within 5 s: give up
  const timer = setTimeout(() => ws.close(), 5000);
  ws.onopen = () => ws.send(JSON.stringify(hello));
  ws.onmessage = e => {
    heard = performance.now();
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    if (msg.t === 'welcome') {
      clearTimeout(timer);
    }
    receive(msg, onGame);
  };
  ws.onclose = () => {
    clearTimeout(timer);
    if (socket !== ws) {
      return;
    }
    const was = online();
    socket = null;
    forget();
    onDrop(was);
  };
}

/**
 * Tells whether a server answers at an address, without joining it.
 * @param {string} url
 * @param {function()} yes Called when it does.
 */
export function reach(url, yes) {
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    return;
  }
  ws.onopen = () => {
    ws.close();
    yes();
  };
}

/** Closes the connection without telling the game. */
export function close() {
  const ws = socket;
  socket = null;
  forget();
  if (ws) {
    ws.close();
  }
}

/** Forgets the other players. */
function forget() {
  myId = 0;
  for (const p of players.values()) {
    drop(p);
  }
  players.clear();
}

/**
 * Handles the players and chat, hands the rest to the game.
 * @param {!Object} msg
 * @param {function(!Object)} onGame
 */
function receive(msg, onGame) {
  switch (msg.t) {
    case 'welcome':
      myId = msg.id;
      // the server places us by our first move: send it at once
      sent = 0;
      for (const p of msg.players) {
        add(p);
      }
      onGame(msg);
      return;
    case 'join':
      add(msg.player);
      hud.log(`${msg.player.name} betritt Wachenroth.`, 'system');
      return;
    case 'leave':
      leave(msg.id);
      return;
    case 'players':
      for (const [pid, x, y, z, face, speed, dead] of msg.list) {
        const p = players.get(pid);
        if (p) {
          p.dead = dead;
          track(p, x, y, face, speed, z);
        }
      }
      return;
    case 'level':
      levelled(msg.id, msg.level);
      return;
    case 'chat':
      chat(msg);
      return;
    default:
      onGame(msg);
  }
}

/**
 * Somebody else on the server: an orc with a name plate.
 * @param {!Object} o Player object.
 */
function add(o) {
  if (o.id === myId || players.has(o.id)) {
    return;
  }
  const model = makeOrc();
  window.wow.scene.add(model.root);
  const p = {...o, model, plate: hud.plate('', 'player', o.guild), bubble: null, sayT: 0, snaps: []};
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
function leave(pid) {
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
  p.model.root.removeFromParent();
  p.plate.remove();
  if (p.bubble) {
    p.bubble.remove();
  }
}

/**
 * Somebody levelled up.
 * @param {number} pid
 * @param {number} level
 */
function levelled(pid, level) {
  const p = players.get(pid);
  if (p) {
    p.level = level;
    plateName(p);
  }
}

/**
 * @param {!Object} p
 */
function plateName(p) {
  p.plate.querySelector('b').textContent = `${p.name} (${p.level})`;
}

/**
 * A chat line: in the log, and as a bubble over the speaker.
 * @param {!Object} msg id, name, text
 */
function chat(msg) {
  hud.log(`[${msg.name}]: ${msg.text}`, 'say');
  const who = msg.id === myId ? mine : players.get(msg.id);
  if (!who) {
    return;
  }
  if (!who.bubble) {
    who.bubble = document.createElement('div');
    // the look of the villagers' bubbles (ambient.js)
    who.bubble.className = 'amb-say';
    document.getElementById('plates').append(who.bubble);
  }
  who.bubble.textContent = msg.text;
  who.sayT = 4 + msg.text.length * 0.05;
}

/**
 * Remembers where the server says something is now.
 * @param {!Object} o
 * @param {number} x
 * @param {number} y
 * @param {number} face
 * @param {number} speed
 * @param {number=} z
 */
export function track(o, x, y, face, speed, z = 0) {
  const snaps = o.snaps || (o.snaps = []);
  snaps.push({t: performance.now(), x, y, z, face, speed});
  if (snaps.length > 30) {
    snaps.shift();
  }
}

/**
 * Moves something to where it was DELAY ms ago, between the two updates
 * around that moment, so it glides instead of jumping 10 times a second.
 * @param {!Object} o Gets x, y, z, face and speed.
 */
export function follow(o) {
  const snaps = o.snaps;
  if (!snaps || !snaps.length) {
    return;
  }
  const t = performance.now() - DELAY;
  const i = snaps.findIndex(s => s.t >= t);
  if (i <= 0) {
    Object.assign(o, pick(snaps[i < 0 ? snaps.length - 1 : 0]));
    return;
  }
  const a = snaps[i - 1];
  const b = snaps[i];
  const k = (t - a.t) / (b.t - a.t);
  const turn = Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face));
  o.x = a.x + (b.x - a.x) * k;
  o.y = a.y + (b.y - a.y) * k;
  o.z = a.z + (b.z - a.z) * k;
  o.face = a.face + turn * k;
  o.speed = b.speed;
  snaps.splice(0, i - 1);
}

/**
 * @param {!Object} s
 * @return {!Object}
 */
const pick = s => ({x: s.x, y: s.y, z: s.z, face: s.face, speed: s.speed});

const v = new THREE.Vector3();

/**
 * Where a point of the world shows on the screen, or null when behind.
 * @param {!Object} o x, y
 * @param {number} up Above the ground.
 * @param {!THREE.Camera} camera
 * @return {?Array<number>}
 */
function screenAt(o, up, camera) {
  v.set(o.x, groundAt(o.x, o.y) + up, o.y).project(camera);
  return v.z > 1 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}

/**
 * Puts a speech bubble over somebody while they talk.
 * @param {!Object} o
 * @param {number} up
 * @param {number} dt
 * @param {!THREE.Camera} camera
 * @param {boolean} near
 */
function bubble(o, up, dt, camera, near) {
  if (!o.bubble) {
    return;
  }
  o.sayT -= dt;
  const at = o.sayT > 0 && near ? screenAt(o, up, camera) : null;
  o.bubble.style.display = at ? '' : 'none';
  if (at) {
    o.bubble.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
  }
}

/**
 * Every frame: send the hero's move now and then, draw the others.
 * @param {number} dt
 * @param {!Object} me
 * @param {!THREE.Camera} camera
 */
export function update(dt, me, camera) {
  if (!online()) {
    return;
  }
  const now = performance.now();
  if (now - heard > SILENCE) {
    // a line gone dead does not always say so: hang up, so the game tries anew
    const ws = socket;
    ws.onclose();
    ws.close();
    return;
  }
  if (now - sent >= 100) {
    sent = now;
    const r = n => Math.round(n * 100) / 100;
    send({t: 'move', x: r(me.x), y: r(me.y), z: r(me.lift), face: r(me.face), speed: r(me.speed), dead: me.dead});
  }
  Object.assign(mine, {x: me.x, y: me.y, z: me.lift});
  bubble(mine, me.lift + 3, dt, camera, true);
  for (const p of players.values()) {
    follow(p);
    const d = Math.hypot(p.x - me.x, p.y - me.y);
    const m = p.model;
    m.root.visible = d < SHOW;
    const at = d < PLATE && !(p.bubble && p.sayT > 0) ? screenAt(p, p.z + m.height, camera) : null;
    hud.place(p.plate, at);
    bubble(p, p.z + m.height + 0.3, dt, camera, d < PLATE);
    if (!m.root.visible) {
      continue;
    }
    lod(m, Math.hypot(p.x - camera.position.x, p.y - camera.position.z));
    m.fallen = p.dead ? 1 : 0;
    m.root.position.set(p.x, groundAt(p.x, p.y) + p.z, p.y);
    m.root.rotation.y = p.face;
    animate(m, dt, p.dead ? 0 : p.speed);
  }
}

/**
 * Chat: Enter sends the line, Escape closes the box.
 * @param {!KeyboardEvent} e
 */
function typed(e) {
  if (e.key !== 'Enter' && e.key !== 'Escape') {
    return;
  }
  const text = e.target.value.trim().slice(0, 200);
  if (e.key === 'Enter' && text) {
    send({t: 'chat', text});
  }
  hud.typing(false);
}
document.getElementById('say').addEventListener('keydown', typed);
