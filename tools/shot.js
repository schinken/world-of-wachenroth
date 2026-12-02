// Takes screenshots of the game in a headless Chrome. It serves this folder
// itself, so each copy of the repo can use it at the same time.
//
//   node tools/shot.js [--page index.html?x] [--title] [--size 1280x760]
//     --js "<code>" --out a.png  [--js "<code>" --out b.png ...]
//
// Each --js runs in the page (async, `wow` is the game, `world` the world
// module) after the game has started; what it returns is printed. The
// screenshot is taken 1.5 s later.
// Page errors are printed.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml'};
const args = process.argv.slice(2);
let page = 'index.html';
let title = false;
let size = [1280, 760];
const shots = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--page') page = args[++i];
  else if (args[i] === '--title') title = true;
  else if (args[i] === '--size') size = args[++i].split('x').map(Number);
  else if (args[i] === '--js') shots.push({js: args[++i]});
  else if (args[i] === '--out') {
    if (!shots.length || shots.at(-1).out) shots.push({js: ''});
    shots.at(-1).out = args[++i];
  }
}

const server = http
  .createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
      res.end(data);
    });
  })
  .listen(0);
const port = server.address().port;

const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: size[0], height: size[1]}});
tab.on('pageerror', e => console.log('PAGE ERROR:', e.message));
tab.on('console', m => m.type() === 'error' && console.log('CONSOLE ERROR:', m.text().slice(0, 300)));
await tab.goto(`http://127.0.0.1:${port}/${page}`);
await tab.evaluate(() => localStorage.clear());
// the game is ready when `wow` is there; other pages have no loading screen
await tab.waitForFunction(() => window.wow || (document.readyState === 'complete' && !document.getElementById('loading')), null, {timeout: 60000});
if (!title && (await tab.$('#play'))) {
  await tab.fill('#name', 'Gromsch');
  await tab.click('#play');
}
await tab.waitForTimeout(1500);
for (const s of shots) {
  if (s.js) {
    const v = await tab.evaluate(`(async () => { const world = await import('/src/world.js'); ${s.js} })()`);
    if (v !== undefined) {
      console.log(JSON.stringify(v));
    }
  }
  await tab.waitForTimeout(1500);
  await tab.screenshot({path: path.resolve(s.out)});
  console.log('saved', s.out);
}
await browser.close();
server.close();
