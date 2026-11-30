// Plays two heroes on tools/fake-server.js in headless Chrome and checks the
// online client: moves, chat, hits, kills, gathering, falling back offline.
//
//   node tools/mp-check.js
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright-core';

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
const url = `http://127.0.0.1:${web.address().port}/index.html?server=ws://localhost:${WS}/ws`;
const fake = spawn('node', ['tools/fake-server.js', String(WS)], {cwd: root, stdio: 'ignore'});
process.on('exit', () => fake.kill());
await new Promise(r => setTimeout(r, 500));

const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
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
  page.on('console', m => m.type() === 'error' && console.log(`${name}:`, m.text().slice(0, 200)));
  await page.goto(url);
  await page.waitForFunction(() => window.wow, null, {timeout: 60000});
  await page.fill('#name', name);
  await page.click('#join');
  await page.waitForFunction(() => wow.net.online(), null, {timeout: 10000});
  return page;
}

const a = await hero('Arni');
const b = await hero('Berta');
// both stand by the first boar
const boar = await a.evaluate(() => {
  const m = wow.mobs[0];
  Object.assign(wow.me, {x: m.x + 2, y: m.y, level: 6});
  return {id: m.id, x: m.x, y: m.y};
});
await b.evaluate(o => void Object.assign(wow.me, {x: o.x - 2, y: o.y}), boar);
await wait(800);

// they see each other where they are
const seen = await b.evaluate(() => [...wow.net.players.values()].map(p => [p.name, Math.round(p.x)]));
assert.deepEqual(seen, [['Arni', Math.round(boar.x + 2)]], 'Berta sees Arni');
assert.ok(await a.evaluate(() => [...wow.net.players.values()].some(p => p.name === 'Berta')), 'Arni sees Berta');
assert.ok(await a.evaluate(() => wow.mobs.every(m => m.id)) , 'online beasts are the server\'s');
console.log('ok: both see each other');

// chat
await a.keyboard.press('Enter');
await a.keyboard.type('Servus Berta');
await a.keyboard.press('Enter');
await wait(300);
assert.ok((await b.textContent('#chat')).includes('[Arni]: Servus Berta'), 'chat arrives');
assert.equal(await a.evaluate(() => wow.me.x), boar.x + 2, 'typing does not move the hero');
console.log('ok: chat');

// Berta hits first and tags it, Arni kills it
await b.evaluate(id => void (wow.me.target = wow.mobs.find(m => m.id === id)), boar.id);
const hp = await b.evaluate(() => wow.me.hp);
await b.keyboard.press('Digit1');
await b.waitForSelector('.float.hit, .float.crit', {timeout: 3000});
await wait(300);
assert.ok((await b.evaluate(() => wow.me.hp)) < hp, 'the boar bites back');
console.log('ok: a hit shows the number, the bite hurts');
await b.evaluate(() => void (wow.me.auto = false));
await a.evaluate(id => void (wow.me.target = wow.mobs.find(m => m.id === id)), boar.id);
await wait(300);
assert.ok(await a.evaluate(id => (m => m.tag && m.tag !== wow.net.id())(wow.mobs.find(m => m.id === id)), boar.id), 'tagged by another');
const xp = [await a.evaluate(() => wow.me.xp), await b.evaluate(() => wow.me.xp)];
await a.keyboard.press('Digit1');
await a.waitForFunction(id => wow.mobs.find(m => m.id === id).dead, boar.id, {timeout: 20000});
await wait(300);
assert.equal(await a.evaluate(() => wow.me.xp), xp[0], 'no experience for a beast tagged by another');
assert.ok((await b.evaluate(() => wow.me.xp)) > xp[1], 'the tagger gets the experience');
assert.ok(await b.evaluate(id => wow.mobs.find(m => m.id === id).dead, boar.id), 'Berta sees it dead');
console.log('ok: a kill gives experience to the tagger only');

// gathering
const sheaf = await a.evaluate(() => {
  wow.Q.accept(wow.log, 'sheaves');
  const it = wow.items.find(i => i.what === 'sheaf');
  Object.assign(wow.me, {x: it.x + 1, y: it.y});
  return it.id;
});
await wait(200);
await a.keyboard.press('KeyF');
await a.waitForFunction(() => wow.log.active.sheaves === 1, null, {timeout: 5000});
await wait(300);
assert.ok(await b.evaluate(id => wow.items.find(i => i.id === id).away > 0, sheaf), 'the sheaf is gone for Berta too');
console.log('ok: gathering');

// the server goes away: offline beasts again
fake.kill();
await a.waitForFunction(() => !wow.net.online(), null, {timeout: 5000});
await wait(300);
const off = await a.evaluate(() => [wow.mobs.length, wow.mobs.some(m => m.id), wow.items.length, wow.net.players.size]);
assert.deepEqual(off, [27, false, 27, 0], 'own beasts and items are back');
assert.ok((await a.textContent('#chat')).includes('Verbindung zum Server verloren'));
console.log('ok: falls back to offline');

// offline from the start: own beasts fight as before
const c = await (await browser.newContext()).newPage();
await c.goto(url);
await c.waitForFunction(() => window.wow, null, {timeout: 60000});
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
