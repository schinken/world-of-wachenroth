// A stand-in for the Rust server, to test the client: welcome, players,
// chat, a few beasts that stand still, take hits, bite back and die, and
// the gathering spots. Not the real rules (see docs/multiplayer.md).
//
//   node tools/fake-server.js [port]   then open index.html?server=ws://localhost:<port>/ws
import fs from 'node:fs';
import path from 'node:path';
import {WebSocketServer} from 'ws';
import {beastStats, denLevels} from '../src/data/beasts.js';

const port = Number(process.argv[2]) || 7788;
const spawns = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../server/spawns.json'), 'utf8'));
// BUILD=99 in the environment plays a server newer than the game
const build = Number(process.env.BUILD) || 0;

let next = 1;
const hitters = new Map(); // mob id -> players who hit it this fight
const players = new Map(); // id -> {ws, ...player object}
// three beasts per den on its first spots
const mobs = spawns.dens.flatMap(d =>
  d.spots.slice(0, 3).map(([x, y]) => {
    const [low, high] = denLevels(d);
    const level = Math.floor((low + high) / 2);
    const {maxHp} = beastStats(d.kind, level);
    return {id: next++, kind: d.kind, level, maxHp, hp: maxHp, x, y, face: 0, state: 'idle', tag: 0};
  }),
);
const items = spawns.items.map(i => ({...i, away: false}));

const wss = new WebSocketServer({port, path: '/ws'});
console.log(`fake server on ws://localhost:${port}/ws, ${mobs.length} mobs, ${items.length} items`);

/**
 * @param {!Object} msg
 * @param {number=} except Player id not to send to.
 */
function all(msg, except = 0) {
  const text = JSON.stringify(msg);
  for (const p of players.values()) {
    if (p.id !== except) {
      p.ws.send(text);
    }
  }
}

const pub = ({ws, ...p}) => p;

wss.on('connection', ws => {
  ws.send(JSON.stringify({t: 'info', players: players.size, max: 50, build}));
  let me = null;
  ws.on('message', data => {
    const msg = JSON.parse(data);
    if (!me && msg.t !== 'hello') {
      return;
    }
    switch (msg.t) {
      case 'hello':
        me = {ws, id: next++, name: msg.name, guild: msg.guild, level: msg.level, x: 0, y: 0, z: 0, face: 0, speed: 0, dead: false};
        ws.send(
          JSON.stringify({t: 'welcome', id: me.id, players: [...players.values()].map(pub), mobs, items, motd: 'Fake server', build}),
        );
        all({t: 'join', player: pub(me)});
        players.set(me.id, me);
        return;
      case 'move':
        Object.assign(me, {x: msg.x, y: msg.y, z: msg.z, face: msg.face, speed: msg.speed, dead: msg.dead, mount: msg.mount || 0});
        return;
      case 'look':
        me.look = msg.gear;
        all({t: 'look', id: me.id, gear: msg.gear}, me.id);
        return;
      case 'level':
        me.level = msg.level;
        all({t: 'level', id: me.id, level: msg.level}, me.id);
        return;
      case 'chat':
        all({t: 'chat', id: me.id, name: me.name, text: String(msg.text).slice(0, 200)});
        return;
      case 'hit':
        hit(me, msg);
        return;
      case 'gather':
        gather(me, msg.item);
        return;
    }
  });
  ws.on('close', () => {
    if (me) {
      players.delete(me.id);
      all({t: 'leave', id: me.id});
    }
  });
});

/**
 * @param {!Object} p
 * @param {!Object} msg
 */
function hit(p, msg) {
  const m = mobs.find(b => b.id === msg.mob);
  if (!m || m.state === 'dead') {
    return;
  }
  if (!m.tag) {
    m.tag = p.id;
    hitters.set(m.id, new Set());
  }
  hitters.get(m.id).add(p.id);
  m.state = 'fight';
  m.hp = Math.max(0, m.hp - msg.dmg);
  all({t: 'mobhit', mob: m.id, by: p.id, dmg: msg.dmg, crit: msg.crit, hp: m.hp});
  if (m.hp > 0) {
    all({t: 'bite', mob: m.id, target: p.id, dmg: 3});
    return;
  }
  m.state = 'dead';
  const others = [...hitters.get(m.id)].filter(id => id !== m.tag && players.has(id));
  hitters.delete(m.id);
  all({t: 'kill', mob: m.id, by: m.tag, with: others});
  setTimeout(() => {
    Object.assign(m, {hp: m.maxHp, state: 'idle', tag: 0});
    all({t: 'spawn', mob: m});
  }, 5000);
}

/**
 * @param {!Object} p
 * @param {number} id
 */
function gather(p, id) {
  const it = items.find(i => i.id === id);
  if (!it || it.away) {
    return;
  }
  it.away = true;
  all({t: 'item', id, away: true});
  p.ws.send(JSON.stringify({t: 'gathered', item: id}));
  setTimeout(() => {
    it.away = false;
    all({t: 'item', id, away: false});
  }, 30000);
}

setInterval(() => {
  for (const p of players.values()) {
    const list = [...players.values()].filter(o => o !== p).map(o => [o.id, o.x, o.y, o.z, o.face, o.speed, o.dead, o.mount || 0]);
    p.ws.send(JSON.stringify({t: 'players', list}));
  }
  all({t: 'mobs', list: mobs.map(m => [m.id, m.x, m.y, m.face, 0, m.hp, m.state, m.tag])});
}, 100);
