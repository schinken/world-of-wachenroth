// Screenshots of the house preview (tools/village.html), printing every
// console message. Each argument is "x,y,yaw,pitch,dist[,hx,hy]=out.png".
//   node tools/hshot.js "1440,900,2.4,0.3,30=shots/a.png" ...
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
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const tab = await browser.newPage({viewport: {width: 1280, height: 760}});
tab.on('pageerror', e => console.log('PAGE ERROR:', e.stack));
tab.on('console', m => console.log(m.type(), m.text().slice(0, 300)));
await tab.goto(`http://127.0.0.1:${server.address().port}/tools/village.html`);
await tab.waitForFunction(() => window.look, null, {timeout: 40000});
for (const arg of process.argv.slice(2)) {
  const [view, out] = arg.split('=');
  const v = view.split(',').map(x => (isNaN(x) ? x : Number(x)));
  if (typeof v[0] === 'string') {
    // "tent,2,yaw,pitch,dist": the third tent
    await tab.evaluate(v => window.lookAt(...v), v);
  } else {
    await tab.evaluate(v => window.look(v[0], v[1], v[2], v[3], v[4], v.length > 5 ? [v[5], v[6]] : undefined), v);
  }
  console.log('drawn', await tab.evaluate(() => JSON.stringify(window.renderer.info.render)));
  await tab.screenshot({path: path.resolve(out)});
  console.log('saved', out);
}
await browser.close();
server.close();
