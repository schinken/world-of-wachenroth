// Route multiplayer messages and send the hero's position ten times a second.
import * as hud from './hud.js';
import * as vehicles from './vehicles/vehicles.js';
import {bindChat, chat, drawOwnBubble} from './multiplayer/chat.js';
import {add, clearPlayers, drawPlayers, leave, movePlayers, players, updateLook, updateProgress} from './multiplayer/players.js';
import * as transport from './multiplayer/transport.js';

export {players};
export {follow, track} from './multiplayer/interpolation.js';
export {reach, send} from './multiplayer/transport.js';

bindChat(transport.send);

let myId = 0;
let sent = 0;

/** @return {number} My id on the server, 0 while offline. */
export const id = () => myId;

/** @return {boolean} Whether the server has let us in. */
export const online = () => myId > 0;

/** @return {number} Players on the server, me included. */
export const count = () => players.size + 1;

/**
 * Opens the connection and says hello. Messages the game needs go to
 * onGame (after the players are dealt with here); onDrop hears when the
 * connection is gone or never came.
 * @param {string} url
 * @param {!Object} hello
 * @param {!Object} options Scene and callbacks for this connection.
 */
export function connect(url, hello, {scene, onGame, onDrop, onPlayers}) {
  forget();
  transport.connect(url, hello, {
    onMessage: msg => receive(msg, onGame, scene, onPlayers),
    onDrop() {
      const was = online();
      forget();
      onDrop(was);
    },
  });
}

export function close() {
  transport.close();
  forget();
}

function forget() {
  myId = 0;
  clearPlayers();
}

/**
 * Handles the players and chat, hands the rest to the game.
 * @param {!Object} msg
 * @param {function(!Object)} onGame
 * @param {!THREE.Scene} scene
 * @param {function()} onPlayers
 */
function receive(msg, onGame, scene, onPlayers) {
  switch (msg.t) {
    case 'welcome':
      myId = msg.id;
      // the server places us by our first move: send it at once
      sent = 0;
      for (const p of msg.players) {
        add(p, scene, myId);
      }
      onGame(msg);
      return;
    case 'join':
      add(msg.player, scene, myId);
      onPlayers();
      hud.log(`${msg.player.name} betritt Wachenroth.`, 'system');
      return;
    case 'leave':
      leave(msg.id);
      onPlayers();
      return;
    case 'players':
      movePlayers(msg.list);
      return;
    case 'level':
      updateProgress(msg);
      onPlayers();
      return;
    case 'look':
      updateLook(msg.id, msg.gear);
      return;
    case 'chat':
      chat(msg, myId, players);
      return;
    default:
      onGame(msg);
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
  if (!transport.checkConnection(now)) {
    return;
  }
  if (now - sent >= 100) {
    sent = now;
    const r = n => Math.round(n * 100) / 100;
    transport.send({
      t: 'move',
      x: r(me.x),
      y: r(me.y),
      z: r(me.lift),
      face: r(me.face),
      speed: r(me.speed),
      dead: me.dead,
      mount: vehicles.VEHICLES.indexOf(me.mount) + 1,
    });
  }
  drawOwnBubble(me, dt, camera);
  drawPlayers(dt, me, camera);
}
