// Screenshots of Röckelein's yards (tools/yard.html), printing errors, the
// yard's log line and what each view drew. Each argument is
// "x,y,yaw,pitch,dist[,hx,hy]=out.png"; --page picks another page.
//   node tools/yshot.js "1440,1160,2.4,0.3,30=shots/a.png" ...
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript'};
const server = http
  .createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream'});
      res.end(data);
    });
  })
  .listen(0);
let page = 'tools/yard.html';
const views = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--page') page = process.argv[++i];
  else views.push(process.argv[i]);
}
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: 1280, height: 760}});
tab.on('pageerror', e => console.log('PAGE ERROR:', e.stack));
tab.on('console', m => (m.type() === 'error' || m.text().startsWith('works yard')) && console.log(m.type(), m.text().slice(0, 400)));
await tab.goto(`http://127.0.0.1:${server.address().port}/${page}`);
await tab.waitForFunction(() => window.look, null, {timeout: 60000});
for (const arg of views) {
  const [view, out] = arg.split('=');
  const v = view.split(',').map(Number);
  const drawn = await tab.evaluate(v => window.look(v[0], v[1], v[2], v[3], v[4], v.length > 5 ? [v[5], v[6]] : undefined), v);
  console.log(out, JSON.stringify(drawn));
  await tab.screenshot({path: path.resolve(out)});
}
await browser.close();
server.close();
