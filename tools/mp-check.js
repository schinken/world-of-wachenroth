// Plays two heroes on tools/fake-server.js in headless Chrome and checks the
// online client: moves, chat, hits, kills, gathering, falling back offline.
//
//   node tools/mp-check.js
//   MP_SERVER=ws://localhost:7777/ws node tools/mp-check.js   (the real server
//   from server/docker-compose.yml; the dropout step stops its container)
import assert from 'node:assert/strict';
import {execSync, spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright-core';
import {DENS, ITEM_DENS} from '../src/data/spawns.js';

const root = path.resolve(import.meta.dirname, '..');
const WS = 7791;
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json'};
const web = http
  .createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(root, p), (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type': TYPES[path.extname(p)] || 'application/octet-stream'});
      res.end(data);
    });
  })
  .listen(0);
const REAL = process.env.MP_SERVER;
const url = `http://127.0.0.1:${web.address().port}/index.html?server=${REAL || `ws://localhost:${WS}/ws`}`;
const startFake = (env = {}) => spawn('node', ['tools/fake-server.js', String(WS)], {cwd: root, stdio: 'ignore', env: {...process.env, ...env}});
let fake = REAL ? null : startFake();
process.on('exit', () => fake && fake.kill());
/**
 * Walks a hero somewhere far away in steps of 8 m, as fast as the real
 * server lets a hero move (it refuses jumps of more than 15 m).
 * @param {!Object} page
 * @param {number} x
 * @param {number} y
 * @param {!Object=} more
 */
async function jump(page, x, y, more = {}) {
  await page.evaluate(more => void Object.assign(wow.me, more), more);
  for (;;) {
    const left = await page.evaluate(([x, y]) => {
      const d = Math.hypot(x - wow.me.x, y - wow.me.y);
      const k = Math.min(1, 8 / (d || 1));
      wow.me.x += (x - wow.me.x) * k;
      wow.me.y += (y - wow.me.y) * k;
      // boars on the way bite a walking hero: keep them alive for the test
      wow.me.hp = wow.me.maxHp;
      return d;
    }, [x, y]);
    await wait(250);
    if (left <= 8) {
      return;
    }
  }
}

/** Takes the server away, to test falling back offline. */
function stopServer() {
  if (fake) {
    fake.kill();
    return;
  }
  execSync('docker compose -f server/docker-compose.yml stop', {cwd: root, stdio: 'ignore'});
}
await new Promise(r => setTimeout(r, 500));

// both heroes keep running: headless Chrome would pause the page in the background
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * A page joined to the fake server as a hero of this name.
 * @param {string} name
 * @return {!Promise<!Object>}
 */
async function hero(name) {
  const page = await (await browser.newContext({viewport: {width: 1000, height: 640}})).newPage();
  page.on('pageerror', e => console.log(`${name} PAGE ERROR:`, e.message));
  page.on('crash', () => console.log(`${name} CRASHED`));
  if (process.env.MP_LOG) {
    // keep what the server sends and what the page sends, for debugging
    await page.addInitScript(() => {
      window.__in = [];
      window.__out = [];
      const Send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (d) {
        window.__out.push(String(d).slice(0, 160));
        return Send.call(this, d);
      };
      const on = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
      Object.defineProperty(WebSocket.prototype, 'onmessage', {
        set(f) {
          on.set.call(this, e => (window.__in.push(String(e.data).slice(0, 160)), f(e)));
        },
        get() {
          return on.get.call(this);
        },
      });
    });
  }
  page.on('console', m => m.type() === 'error' && console.log(`${name}:`, m.text().slice(0, 200)));
  await page.goto(url);
  await page.waitForFunction(() => window.wow, null, {timeout: 60000});
  await page.fill('#name', name);
  await page.waitForFunction(() => document.getElementById('play').textContent.startsWith('Beitreten'), null, {timeout: 10000});
  await page.click('#play');
  await page.waitForFunction(() => wow.net.online(), null, {timeout: 10000});
  return page;
}

const a = await hero('Arni');
// the title says how many play, before anybody joins
const title = await (await browser.newContext()).newPage();
await title.goto(url);
await title.waitForFunction(() => document.getElementById('online').textContent === '1 Spieler online', null, {timeout: 60000});
await title.close();
console.log('ok: the title tells how many play');
const b = await hero('Berta');
// both stand by the first boar
const boar = await a.evaluate(() => {
  const m = wow.mobs[0];
  return {id: m.id, x: m.x, y: m.y};
});
// Even a level-one boar still gives experience to a level-five hero.
await jump(a, boar.x + 2, boar.y, {level: 5});
await jump(b, boar.x - 2, boar.y);
await wait(800);

// they see each other where they are
const seen = await b.evaluate(() => [...wow.net.players.values()].map(p => [p.name, Math.round(p.x)]));
assert.deepEqual(seen, [['Arni', Math.round(boar.x + 2)]], 'Berta sees Arni');
assert.ok(await a.evaluate(() => [...wow.net.players.values()].some(p => p.name === 'Berta')), 'Arni sees Berta');
assert.ok(await a.evaluate(() => wow.mobs.every(m => m.id && m.level > 0 && m.maxHp > 0)), 'online beasts have ids, levels and health');
console.log('ok: both see each other');

// Berta is a blue dot on Arni's minimap, 40 m west of his arrow
await jump(b, boar.x - 38, boar.y);
await wait(800);
const dot = await a.evaluate(() => {
  const c = document.querySelector('#minimap canvas');
  const px = c.getContext('2d').getImageData(c.width / 2 - (40 * c.width) / 260 - 6, c.height / 2 - 6, 12, 12).data;
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    n += Math.abs(px[i] - 0x6a) + Math.abs(px[i + 1] - 0xb8) + Math.abs(px[i + 2] - 0xff) < 40;
  }
  return n;
});
assert.ok(dot >= 4, `Berta shows on Arni's minimap (${dot} blue pixels)`);
await jump(b, boar.x - 2, boar.y);
await wait(800);
console.log('ok: the other player is on the minimap');

// Arni puts on the epic sword from his bag: Berta sees it on him, glowing
await a.evaluate(() => {
  wow.bag[0] = ['schwert', 1];
  document.getElementById('tip').hidden = true;
});
await a.keyboard.press('b');
await a.click('#bag .slot >> nth=0');
await a.keyboard.press('b');
await wait(600);
const worn = await b.evaluate(() => {
  const arni = [...wow.net.players.values()][0];
  return arni.model.gear.map(g => [g.geometry.uuid !== undefined, g.material.emissiveIntensity > 0.3]);
});
assert.deepEqual(worn, [[true, true]], 'Berta sees the glowing sword in Arni\'s fist');
assert.equal(await a.evaluate(() => wow.gear.weapon), 'schwert');
console.log('ok: the others see the gear');

// Arni rides a parked machine: Berta sees it go with him, and stay where he gets off
const car = await a.evaluate(async () => {
  const {VEHICLES} = await import('/src/vehicles.js');
  const v = VEHICLES.filter(v => v.m.seat && !v.route).sort((p, q) => Math.hypot(p.x - wow.me.x, p.y - wow.me.y) - Math.hypot(q.x - wow.me.x, q.y - wow.me.y))[0];
  return {i: VEHICLES.indexOf(v), x: v.x, y: v.y};
});
const cameFrom = await a.evaluate(() => [wow.me.x, wow.me.y]);
await jump(a, car.x + 2, car.y);
await a.keyboard.press('KeyF');
assert.ok(await a.evaluate(() => !!wow.me.mount), 'Arni is on the machine');
await a.evaluate(() => void (wow.me.x += 6));
await wait(700);
const rides = await b.evaluate(async i => {
  const {VEHICLES} = await import('/src/vehicles.js');
  const p = [...wow.net.players.values()][0];
  return {mount: p.mount, off: Math.hypot(VEHICLES[i].x - p.x, VEHICLES[i].y - p.y), sits: p.model.act};
}, car.i);
assert.deepEqual([rides.mount, rides.sits], [car.i + 1, 'sit'], 'Berta sees Arni ride');
assert.ok(rides.off < 0.5, `the machine is under him for Berta (${rides.off.toFixed(2)} m off)`);
await a.keyboard.press('KeyF');
await wait(500);
const gotOff = await b.evaluate(async ([i, x]) => {
  const {VEHICLES} = await import('/src/vehicles.js');
  const p = [...wow.net.players.values()][0];
  return [p.mount, p.model.act, Math.abs(VEHICLES[i].x - x) > 4, !!VEHICLES[i].rider];
}, [car.i, car.x]);
assert.deepEqual(gotOff, [0, '', true, false], 'he got off, the machine stays where he left it');
await jump(a, ...cameFrom);
console.log('ok: a ridden machine shows to the others');

// O lists who is online
await a.keyboard.press('KeyO');
const who = await a.evaluate(() => [...document.querySelectorAll('#who h2, #who .member')].map(e => e.textContent));
assert.equal(who[0], 'Online (2)');
assert.ok(who[1].startsWith('Arni') && who[2].startsWith('Berta'), who.join(' | '));
await a.keyboard.press('Escape');
console.log('ok: the list of who is online');

// chat
await a.keyboard.press('Enter');
await a.keyboard.type('Servus Berta');
await a.keyboard.press('Enter');
await wait(300);
assert.ok((await b.textContent('#chat')).includes('[Arni]: Servus Berta'), 'chat arrives');
assert.equal(await a.evaluate(() => wow.me.x), boar.x + 2, 'typing does not move the hero');
console.log('ok: chat');

// Berta hits first and tags it, Arni kills it
// the boar grazed on while the heroes walked: Berta steps up to it
await b.evaluate(id => {
  const m = wow.mobs.find(m => m.id === id);
  Object.assign(wow.me, {x: m.x - 1.5, y: m.y, target: m});
}, boar.id);
await wait(300);
const hp = await b.evaluate(() => wow.me.hp);
await b.keyboard.press('Digit1');
await b.waitForSelector('.float.hit, .float.crit', {timeout: 3000});
// the real boar runs over first and bites 0.6 s later
await b.waitForFunction(h => wow.me.hp < h, hp, {timeout: 4000}).catch(() => {});
if (process.env.MP_LOG) {
  console.log(await b.evaluate(() => ({out: __out.filter(m => !m.includes('"move"')).slice(-5), in: __in.filter(m => !/"t":"(players|mobs)"/.test(m)).slice(-8), boar: __in.filter(m => m.includes('"mobs"')).slice(-2)})));
}
assert.ok((await b.evaluate(() => wow.me.hp)) < hp, 'the boar bites back');
console.log('ok: a hit shows the number, the bite hurts');
await b.evaluate(() => void (wow.me.auto = false));
await a.evaluate(id => void (wow.me.target = wow.mobs.find(m => m.id === id)), boar.id);
await wait(300);
assert.ok(await a.evaluate(id => (m => m.tag && m.tag !== wow.net.id())(wow.mobs.find(m => m.id === id)), boar.id), 'tagged by another');
const xp = [await a.evaluate(() => wow.me.xp), await b.evaluate(() => wow.me.xp)];
// the real boar ran over to Berta: Arni steps up to it, within axe reach
await a.evaluate(id => {
  const m = wow.mobs.find(m => m.id === id);
  Object.assign(wow.me, {x: m.x + 1.5, y: m.y});
}, boar.id);
await wait(300);
await a.keyboard.press('Digit1');
await a.waitForFunction(id => wow.mobs.find(m => m.id === id).dead, boar.id, {timeout: 20000}).catch(async e => {
  if (process.env.MP_LOG) {
    console.log(await a.evaluate(id => {
      const m = wow.mobs.find(m => m.id === id);
      return {me: [wow.me.x, wow.me.y, wow.me.auto, wow.me.target && wow.me.target.id, wow.me.dead, wow.me.hp], mob: [m.x, m.y, m.hp, m.state, m.tag], out: __out.filter(t => !t.includes('"move"')).slice(-4), in: __in.filter(t => /mobhit|kill|bite|error/.test(t)).slice(-5)};
    }, boar.id));
  }
  throw e;
});
await wait(300);
assert.ok((await a.evaluate(() => wow.me.xp)) > xp[0], 'the second fighter also gets experience');
assert.ok((await b.evaluate(() => wow.me.xp)) > xp[1], 'the tagger gets the experience');
assert.ok(await b.evaluate(id => wow.mobs.find(m => m.id === id).dead, boar.id), 'Berta sees it dead');
console.log('ok: both fighters get experience');

// gathering
const sheaf = await a.evaluate(() => {
  wow.Q.accept(wow.log, 'sheaves');
  const it = wow.items.find(i => i.what === 'sheaf');
  return {id: it.id, x: it.x, y: it.y};
});
await jump(a, sheaf.x + 1, sheaf.y);
await a.evaluate(s => void Object.assign(wow.me, {x: s.x + 1, y: s.y}), sheaf);
await wait(400);
await a.keyboard.press('KeyF');
await a.waitForFunction(() => wow.log.active.sheaves === 1, null, {timeout: 5000});
await wait(300);
assert.ok(await b.evaluate(id => wow.items.find(i => i.id === id).away > 0, sheaf.id), 'the sheaf is gone for Berta too');
console.log('ok: gathering');

// the server goes away: offline beasts again
stopServer();
await a.waitForFunction(() => !wow.net.online(), null, {timeout: 5000});
await wait(300);
const off = await a.evaluate(() => ({
  mobs: wow.mobs.map(m => m.kind),
  items: wow.items.map(i => i.what),
  serverIds: [...wow.mobs, ...wow.items].some(o => o.id),
  players: wow.net.players.size,
}));
assert.equal(off.serverIds, false, 'no server beasts or items left');
assert.equal(off.players, 0);
assert.deepEqual(off.mobs, DENS.flatMap(d => Array(d.n).fill(d.kind)), 'own beasts are back');
assert.deepEqual(off.items, ITEM_DENS.flatMap(d => Array(d.n).fill(d.what)), 'own items are back');
assert.ok((await a.textContent('#chat')).includes('Verbindung zum Server verloren'));
console.log('ok: falls back to offline');

if (fake) {
  // the server comes back: the game finds it again by itself
  fake = startFake();
  await a.waitForFunction(() => wow.net.online() && wow.mobs.every(m => m.id), null, {timeout: 20000});
  console.log('ok: back on the server by itself');

  // a server newer than the game: one reload after a warning, no second one
  fake.kill();
  await a.waitForFunction(() => !wow.net.online(), null, {timeout: 5000});
  fake = startFake({BUILD: '99'});
  const hero = await a.evaluate(() => [wow.me.name, wow.me.level, wow.me.xp, Object.keys(wow.log.active).join(), wow.log.done.join()]);
  assert.ok(hero[1] > 1 && hero[3], `a hero with something to lose (${hero})`);
  await a.waitForFunction(() => document.querySelector('#chat').textContent.includes('lädt in 10 Sekunden neu'), null, {timeout: 20000});
  await a.waitForFunction(() => !window.wow, null, {timeout: 15000});
  await a.waitForFunction(() => window.wow, null, {timeout: 60000});
  await a.fill('#name', 'Arni');
  await a.waitForFunction(() => document.querySelector('#play').textContent.startsWith('Beitreten'), null, {timeout: 5000});
  await a.click('#play');
  await a.waitForFunction(() => document.querySelector('#chat').textContent.includes('Der Server ist neuer als dein Spiel'), null, {timeout: 10000});
  await wait(11000);
  assert.ok(await a.evaluate(() => wow.net.online()), 'no second reload: still in the game');
  assert.deepEqual(await a.evaluate(() => [wow.me.name, wow.me.level, wow.me.xp, Object.keys(wow.log.active).join(), wow.log.done.join()]), hero, 'the hero is the same after the reload');
  console.log('ok: a newer server reloads the game once');
  fake.kill();
}

// offline from the start: own beasts fight as before
const c = await (await browser.newContext()).newPage();
await c.goto(url);
await c.waitForFunction(() => window.wow, null, {timeout: 60000});
await c.fill('#name', 'Carl');
await c.click('#play');
const left = await c.evaluate(async () => {
  const m = wow.mobs[0];
  Object.assign(wow.me, {x: m.x + 2, y: m.y});
  wow.me.target = m;
  dispatchEvent(new KeyboardEvent('keydown', {code: 'Digit1'}));
  await new Promise(r => setTimeout(r, 600));
  return [wow.net.online(), m.hp < m.maxHp, m.id];
});
assert.deepEqual(left, [false, true, undefined], 'offline fight');
console.log('ok: offline still works');

await browser.close();
web.close();
console.log('multiplayer client ok');
