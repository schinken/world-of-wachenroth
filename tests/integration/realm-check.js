// Exercise the production browser client against the Rust binary, with a second
// player using the game's save format. Never connect to a configured realm.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {on, once} from 'node:events';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {WebSocket} from 'ws';
import {GUILD} from '../../src/data/npcs.js';
import {heroSave, playerFromSave} from '../../src/game/persistence.js';
import {createPlayer} from '../../src/game/player.js';
import {GUILD_QUEST} from '../../src/game/quest-log.js';
import {BUILD, VERSION} from '../../src/multiplayer/protocol.js';
import {startBrowserServer} from '../../tools/browser-server.js';

const listener = createServer().listen(0, '127.0.0.1');
await once(listener, 'listening');
const port = listener.address().port;
listener.close();
await once(listener, 'close');
const address = `ws://127.0.0.1:${port}/ws`;
const server = spawn('./target/debug/wow-server', [], {
  cwd: new URL('../../server/', import.meta.url),
  env: {...process.env, PORT: String(port), DB: ':memory:', SPAWNS: 'spawns.json', RUST_LOG: 'warn'},
  stdio: 'inherit',
});

async function welcome(socket, name, save) {
  await once(socket, 'open');
  socket.send(JSON.stringify({t: 'hello', name, level: save?.level ?? 1, guild: '', version: VERSION, save}));
  for await (const [data] of on(socket, 'message', {signal: AbortSignal.timeout(10000)})) {
    const msg = JSON.parse(data);
    if (msg.t === 'info') continue;
    assert.equal(msg.t, 'welcome', msg.text);
    assert.equal(msg.build, BUILD);
    return msg;
  }
}

let web, browser, peer;
try {
  await once(server, 'spawn');
  const deadline = AbortSignal.timeout(10000);
  while (true) {
    deadline.throwIfAborted();
    if (server.exitCode !== null) throw new Error('Rust server exited during startup');
    const health = await fetch(`http://127.0.0.1:${port}/health`, {signal: deadline}).catch(() => null);
    if (health?.ok) break;
    await delay(50);
  }
  web = await startBrowserServer();
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport: {width: 960, height: 600}, deviceScaleFactor: 0.5});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(120000);
  await page.goto(`http://127.0.0.1:${web.address().port}/_site/index.html?server=${address}`);
  await page.waitForFunction(() => document.getElementById('play').textContent.startsWith('Beitreten'));
  await page.fill('#name', 'Berta');
  await page.click('#play');
  await page.waitForFunction(() => wow.net.online());

  const hero = {...heroSave(createPlayer()), name: 'Arni', gear: {}, level: 3};
  hero.bag[1] = ['zahn', 2];
  peer = new WebSocket(address);
  const joined = await welcome(peer, hero.name, hero);
  assert.deepEqual(heroSave(playerFromSave(joined.hero, hero.name)), hero);
  assert.equal(joined.players[0].name, 'Berta');
  await page.waitForFunction(id => wow.net.players.get(id)?.level === 3, joined.id);

  hero.level++;
  hero.log.done.push(GUILD_QUEST);
  peer.send(JSON.stringify({t: 'save', hero}));
  await page.waitForFunction(
    ([id, guild]) => {
      const other = wow.net.players.get(id);
      return other.level === 4 && other.guild === guild && other.plate.querySelector('small').textContent === `<${guild}>`;
    },
    [joined.id, GUILD.name],
  );
  peer.close();
  await page.waitForFunction(() => wow.net.players.size === 0);
  peer = new WebSocket(address);
  const rejoined = await welcome(peer, hero.name);
  assert.deepEqual(heroSave(playerFromSave(rejoined.hero, hero.name)), hero);
  await page.waitForFunction(([id, guild]) => wow.net.players.get(id)?.guild === guild, [rejoined.id, GUILD.name]);
  assert.deepEqual(errors, []);
  console.log('Rust and production client agree on saved heroes, live progress and rejoining');
} finally {
  peer?.terminate();
  server.kill();
  web?.close();
  await browser?.close();
}
