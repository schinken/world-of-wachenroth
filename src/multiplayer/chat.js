import * as hud from '../hud.js';
import {projectPoint} from '../rendering/projection.js';

// my own speech bubble rides on this
const mine = {x: 0, y: 0, z: 0, bubble: null, sayT: 0};

/**
 * A chat line: in the log, and as a bubble over the speaker.
 * @param {!Object} msg id, name, text
 * @param {number} myId
 * @param {!Map} players
 */
export function chat(msg, myId, players) {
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

export function drawOwnBubble(me, dt, camera) {
  Object.assign(mine, {x: me.x, y: me.y, z: me.lift});
  bubble(mine, me.lift + 3, dt, camera, true);
}

/**
 * Puts a speech bubble over somebody while they talk.
 * @param {!Object} o
 * @param {number} up
 * @param {number} dt
 * @param {!THREE.Camera} camera
 * @param {boolean} near
 */
export function bubble(o, up, dt, camera, near) {
  if (!o.bubble) {
    return;
  }
  o.sayT -= dt;
  const at = o.sayT > 0 && near ? projectPoint(o.x, o.y, up, camera) : null;
  o.bubble.style.display = at ? '' : 'none';
  if (at) {
    o.bubble.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
  }
}

export function bindChat(send) {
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
}
