// Loads the game in headless Chrome and reports load time and frame times.
//   node tools/perf.js
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const server = http
  .createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(root, p), (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type': p.endsWith('.html') ? 'text/html' : 'text/javascript'});
      res.end(data);
    });
  })
  .listen(0);
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: 1280, height: 760}});
tab.on('pageerror', e => console.log('PAGE ERROR:', e.message));
const t0 = Date.now();
await tab.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await tab.waitForSelector('#play');
await tab.waitForFunction(() => window.wow, null, {timeout: 60000});
console.log('loaded in', Date.now() - t0, 'ms');
await tab.fill('#name', 'Gromsch');
await tab.click('#play');
const ms = await tab.evaluate(async () => {
  const times = [];
  let last = performance.now();
  for (let i = 0; i < 60; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    times.push(now - last);
    last = now;
  }
  times.sort((a, b) => a - b);
  return times[30];
});
console.log('median frame', ms.toFixed(1), 'ms (software rendering)');
await browser.close();
server.close();
