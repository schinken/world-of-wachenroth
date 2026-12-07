// Runs tools/bench.js in a headless Chrome without the 60 fps cap and prints
// frame times per view.
//   node tools/bench-run.js [--size 1920x1080] [--ratio 1.5] [--scale 2] [--js code] [views...]
// --js runs code in the page first (async; `bench` is tools/bench.js) and
// prints what it returns.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
let size = [1920, 1080];
let ratio = 0;
let scale = 1;
const views = [];
const code = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--size') size = args[++i].split('x').map(Number);
  else if (args[i] === '--ratio') ratio = Number(args[++i]);
  else if (args[i] === '--scale') scale = Number(args[++i]);
  else if (args[i] === '--js') code.push(args[++i]);
  else views.push(args[i]);
}
const server = http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    fs.readFile(path.join(root, p.endsWith('/') ? p + 'index.html' : p), (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type': p.endsWith('.html') || p.endsWith('/') ? 'text/html' : 'text/javascript'});
      res.end(data);
    });
  })
  .listen(0);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'],
});
const tab = await browser.newPage({viewport: {width: size[0], height: size[1]}, deviceScaleFactor: scale});
tab.on('pageerror', e => console.log('PAGE ERROR:', e.message));
await tab.addInitScript(() => localStorage.setItem('wow-fps', '0'));
await tab.goto(`http://127.0.0.1:${server.address().port}/index.html${process.env.Q || ''}`);
await tab.waitForFunction(() => window.wow, null, {timeout: 60000});
await tab.fill('#name', 'Gromsch');
await tab.click('#play');
if (ratio) {
  await tab.evaluate(r => {
    window.wow.renderer.setPixelRatio(r);
    window.wow.renderer.setSize(innerWidth, innerHeight);
  }, ratio);
}
for (const js of code) {
  console.log(JSON.stringify(await tab.evaluate(`(async () => { const bench = await import('/tools/bench.js'); ${js} })()`)));
}
for (const v of views.length || code.length ? views : ['street', 'meadow', 'above']) {
  console.log(JSON.stringify(await tab.evaluate(name => import('/tools/bench.js').then(b => b.bench(name)), v)));
}
await browser.close();
server.close();
