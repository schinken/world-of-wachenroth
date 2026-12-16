// Run after npm run build. A local socket supplies the three welcome formats
// so the deployed bundle can be checked without any real accounts.
import assert from 'node:assert/strict';
import {on, once} from 'node:events';
import {chromium} from 'playwright-core';
import {WebSocketServer} from 'ws';
import {heroSave} from '../../src/game/persistence.js';
import {createPlayer} from '../../src/game/player.js';
import {startBrowserServer} from '../../tools/browser-server.js';
import {openSessionPage} from './session-page.js';

const local = {...heroSave(createPlayer()), name: 'Arni', level: 3, copper: 123};
const saved = {...local, level: 5, copper: 456};
const formats = [
  {name: 'legacy', fields: {}, expected: [3, 123]},
  {name: 'damaged browser save', local: {...local, level: null, log: {done: {}}}, level: 1, fields: {}, expected: [1, 123]},
  {name: 'new hero', fields: {hero: null}, expected: [1, 0]},
  {name: 'saved hero', fields: {hero: saved}, expected: [5, 456]},
];

const web = await startBrowserServer();
const server = new WebSocketServer({host: '127.0.0.1', port: 0});
await once(server, 'listening');
const url = `http://127.0.0.1:${web.address().port}/_site/index.html?server=ws://127.0.0.1:${server.address().port}`;
let fields;
let hello;
let connection;
server.on('connection', socket => {
  socket.send(JSON.stringify({t: 'info', players: 0}));
  socket.on('message', data => {
    const msg = JSON.parse(data);
    if (msg.t === 'hello') {
      connection = socket;
      hello = msg;
      socket.send(JSON.stringify({t: 'welcome', id: 1, players: [], mobs: [], items: [], ...fields}));
    }
  });
});

let browser;
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const test of formats) {
    fields = test.fields;
    const page = await browser.newPage({deviceScaleFactor: 0.5});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(hero => localStorage.setItem('world-of-wachenroth', JSON.stringify(hero)), test.local ?? local);
    await openSessionPage(page, url);
    const level = test.level ?? local.level;
    assert.ok((await page.textContent('#play')).includes(`(Stufe ${level})`));
    // Enter in the password field plays like the button
    await (test.name === 'legacy' ? page.press('#password', 'Enter') : page.click('#play'));
    await page.waitForFunction(() => wow.net.online() && !document.getElementById('hud').hidden);
    assert.notEqual(await page.evaluate(() => document.activeElement.id), 'say', 'Enter must not open the chat');
    assert.deepEqual([hello.name, hello.level, hello.guild, hello.save.copper], ['Arni', level, '', 123]);
    assert.deepEqual(await page.evaluate(() => [wow.me.level, wow.copper]), test.expected, test.name);

    if (test.fields.hero) {
      // Players on older servers get level-only updates. Keep the existing guild.
      const other = {id: 2, name: 'Berta', level: 2, guild: 'Schwallclub', x: 0, y: 0};
      connection.send(JSON.stringify({t: 'join', player: other}));
      await page.waitForFunction(() => wow.net.players.has(2));
      await page.keyboard.press('o');
      for (const [level, guild] of [
        [3, undefined],
        [3, ''],
        [4, 'Schwallclub'],
      ]) {
        connection.send(JSON.stringify({t: 'level', id: 2, level, guild}));
        const title = guild === '' ? '' : '<Schwallclub>';
        await page.waitForFunction(
          ([level, title]) => {
            const p = wow.net.players.get(2);
            return p.level === level && p.plate.querySelector('small').textContent === title;
          },
          [level, title],
        );
        assert.equal(await page.textContent('.plate.player b'), `Berta (${level})`);
        assert.equal(await page.textContent('#who .member:last-child'), `Berta · Stufe ${level}${title ? ' · ' + title : ''}`);
      }
      await page.keyboard.press('o');
      // The next welcome carries the old server save. Keep offline progress.
      connection.close();
      await page.waitForFunction(() => !wow.net.online());
      await page.evaluate(() => {
        wow.copper += 7;
        wow.me.level++;
        wow.log.done.push('schwallclub');
      });
      await page.waitForFunction(() => wow.net.online());
      assert.deepEqual([hello.save.copper, hello.level, hello.guild], [463, 6, 'Schwallclub']);
      assert.equal(await page.evaluate(() => wow.copper), 463);

      // Only a synchronous pagehide save can capture this intermediate value.
      const messages = on(connection, 'message', {signal: AbortSignal.timeout(5000)});
      await page.evaluate(() => {
        wow.copper++;
        window.dispatchEvent(new Event('pagehide'));
        wow.copper++;
      });
      for await (const [data] of messages) {
        const msg = JSON.parse(data);
        if (msg.t === 'save' && msg.hero.copper === 464) break;
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`production session ok (${test.name})`);
  }
} finally {
  await browser?.close();
  server.close();
  web.close();
}
