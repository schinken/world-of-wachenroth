// Houses and village support named buildings. The yard reports its own draw
// counts in addition to the complete view.
import path from 'node:path';
import {chromium} from 'playwright-core';
import {startBrowserServer} from './browser-server.js';

function drawView(view) {
  const [x, y, yaw, pitch, distance, hx, hy] = view;
  if (typeof x === 'string') return window.lookAt(...view);
  return window.look(x, y, yaw, pitch, distance, view.length > 5 ? [hx, hy] : undefined);
}

export async function takePreviews(page, views, {yard = false} = {}) {
  const server = await startBrowserServer();
  let browser;
  try {
    browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
    const tab = await browser.newPage({viewport: {width: 1280, height: 760}});
    tab.on('pageerror', e => console.log('PAGE ERROR:', e.stack));
    tab.on('console', m => {
      if (!yard || m.type() === 'error' || m.text().startsWith('works yard')) {
        console.log(m.type(), m.text().slice(0, yard ? 400 : 300));
      }
    });
    await tab.goto(`http://127.0.0.1:${server.address().port}/${page}`);
    await tab.waitForFunction(() => window.look, null, {timeout: yard ? 60000 : 40000});
    for (const arg of views) {
      const [view, out] = arg.split('=');
      const values = view.split(',').map(x => (!yard && isNaN(x) ? x : Number(x)));
      const drawn = await tab.evaluate(drawView, values);
      if (yard) console.log(out, JSON.stringify(drawn));
      else console.log('drawn', await tab.evaluate(() => JSON.stringify(window.renderer.info.render)));
      await tab.screenshot({path: path.resolve(out)});
      if (!yard) console.log('saved', out);
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
