import * as THREE from 'three';
import {strike} from '../actors.js';
import {dist, pick, rand} from './common.js';
import {say} from './rendering.js';
import {CALLS, CHATS, HELLO, SAY} from './talk.js';

/**
 * Who talks how with whom: the pool of conversations for two, or none.
 * @param {!Object} a
 * @param {!Object} b
 * @return {?Array<!Array<string>>}
 */
function chatPool(a, b) {
  const ga = a.def.group;
  const gb = b.def.group;
  const human = g => g === 'villager' || g === 'club' || g === 'worker';
  const orc = g => g === 'peon' || g === 'grunt' || g === 'troll';
  if (ga === 'club' && gb === 'club') {
    return CHATS.club;
  }
  if (ga === 'worker' && gb === 'worker') {
    return CHATS.worker;
  }
  if (ga === 'peon' && gb === 'peon') {
    return CHATS.peon;
  }
  if (human(ga) && human(gb)) {
    return CHATS.villager;
  }
  if (orc(ga) && orc(gb)) {
    return CHATS.orc;
  }
  return null;
}

/**
 * Pairs up people standing about near the hero for a chat.
 * @param {!Array<!Object>} close
 */
export function startChats(close, dt) {
  helloGap -= dt;
  for (const a of close) {
    if (a.mode === 'walk' && a.chatIn <= 0 && a.dist < 30) {
      greetPassing(a, close);
      continue;
    }
    if (a.talk || a.mode !== 'stay' || a.chatIn > 0 || a.play || a.dist > 40) {
      continue;
    }
    for (const b of close) {
      if (b === a || b.talk || b.mode !== 'stay' || b.play || dist(a, b) > 4.5) {
        continue;
      }
      const pool = chatPool(a, b);
      if (!pool) {
        continue;
      }
      const lines = pick(pool);
      a.talk = {other: b, lines, i: 0, t: 0.3};
      b.talk = {other: a};
      a.left = Math.max(a.left, lines.length * 3.4 + 1);
      b.left = Math.max(b.left, lines.length * 3.4 + 1);
      break;
    }
    a.chatIn = 25 + rand() * 30;
  }
}

/**
 * Two villagers passing each other say hello without stopping.
 * @param {!Object} a Walking.
 * @param {!Array<!Object>} close
 */
function greetPassing(a, close) {
  for (const b of close) {
    if (b === a || b.mode !== 'walk' || b.chatIn > 0 || dist(a, b) > 2.5) {
      continue;
    }
    const pool = chatPool(a, b);
    if (pool !== CHATS.villager && pool !== CHATS.club) {
      continue;
    }
    say(a, pick(PASSING));
    a.chatIn = b.chatIn = 40 + rand() * 30;
    b.passReply = 1.2;
    b.replyTo = true;
    return;
  }
}

// What villagers say passing each other.
const PASSING = ['Servus!', 'Grüß Gott!', 'Griaß di!', 'Ade!', 'Na?', "Servus, wie geht's?"];

/**
 * Says the next line of a conversation when it is time.
 * @param {!Object} a The one who started it.
 * @param {number} dt
 */
export function chatOn(a, dt) {
  const t = a.talk;
  const b = t.other;
  if ((t.t -= dt) > 0) {
    return;
  }
  if (t.i >= t.lines.length) {
    a.talk = null;
    b.talk = null;
    a.chatIn = b.chatIn = 30 + rand() * 30;
    return;
  }
  const who = t.i % 2 ? b : a;
  say(who, t.lines[t.i]);
  if (!who.act) {
    strike(who.model);
  }
  t.i++;
  t.t = 3.4;
}

let helloGap = 0;

/**
 * Lines said alone, calls at the market, and hellos for the hero.
 * @param {!Object} a
 * @param {number} dt
 * @param {!Object} me
 */
export function chatter(a, dt, me) {
  a.sayIn -= dt;
  a.helloIn -= dt;
  a.waveT -= dt;
  a.attend = (a.attend || 0) - dt;
  if (a.replyTo && (a.passReply -= dt) <= 0) {
    a.replyTo = false;
    say(a, pick(PASSING));
  }
  if (a.talk) {
    return;
  }
  const def = a.def;
  if (a.dist < 5 && a.helloIn <= 0 && helloGap <= 0 && !me.dead) {
    say(a, pick(HELLO[def.group] || HELLO.villager).replace('{name}', me.name));
    a.helloIn = 60 + rand() * 60;
    a.sayIn = Math.max(a.sayIn, 8);
    helloGap = 2.5;
    if (a.act === '' || a.act === 'basket') {
      a.waveT = 1.8;
    }
    return;
  }
  if (a.sayIn > 0 || a.play) {
    return;
  }
  if (def.job === 'vendor' && a.dist < 30) {
    say(a, pick(CALLS[def.stall % CALLS.length]));
    strike(a.model);
    a.sayIn = 10 + rand() * 12;
    return;
  }
  if (a.dist < 18) {
    say(a, pick(def.says && rand() < 0.7 ? def.says : SAY[def.group] || SAY.villager));
  }
  a.sayIn = 40 + rand() * 40;
}

const ray = new THREE.Raycaster();
let pressed = null;

/**
 * Listens for clicks on people: clicked, they turn, wave and say something.
 * The game's own click handler sees nothing there and carries on.
 * @param {!HTMLCanvasElement} canvas
 * @param {!THREE.Camera} camera
 * @param {!Object} me
 */
export function listen(canvas, camera, me, agents) {
  canvas.addEventListener('pointerdown', e => (pressed = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', e => {
    if (!pressed || Math.abs(e.clientX - pressed[0]) + Math.abs(e.clientY - pressed[1]) > 6) {
      return;
    }
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const close = agents.filter(a => a.dist < 40 && a.model.root.visible);
    const hit = ray.intersectObjects(
      close.map(a => a.model.root),
      true,
    )[0];
    const a = hit && close.find(o => hit.object === o.model.mesh || hit.object === o.model.held);
    if (!a || a.talk) {
      return;
    }
    const def = a.def;
    const lines = def.says && rand() < 0.6 ? def.says : HELLO[def.group] || HELLO.villager;
    say(a, pick(lines).replace('{name}', me.name));
    a.attend = 5;
    a.sayIn = Math.max(a.sayIn, 10);
    if (a.mode === 'stay' && (a.act === '' || a.act === 'mug' || a.act === 'basket')) {
      a.waveT = 1.6;
    }
  });
}
