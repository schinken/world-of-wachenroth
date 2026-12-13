// Run directly for the development page, or use npm run perf for a fresh bundle.
import {chromium} from 'playwright-core';
import {startBrowserServer} from './browser-server.js';

const path = process.argv.includes('--production') ? '/_site/index.html' : '/index.html';
const server = await startBrowserServer();
let browser;
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport: {width: 1280, height: 760}});
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  await page.goto(`http://127.0.0.1:${server.address().port}${path}`);
  const firstFrame = await page.waitForFunction(() => window.wow?.renderer.info.render.calls > 0 && performance.now(), null, {
    timeout: 120000,
  });
  await page.fill('#name', 'Gromsch');
  await page.click('#play');
  await page.waitForSelector('#unit .name');
  const times = await page.evaluate(async () => {
    const {render} = window.wow.renderer.info;
    const intervals = [];
    const start = performance.now();
    let last;
    let frame = render.frame;
    // The game can skip browser callbacks to respect its frame rate cap.
    while (intervals.length < 60) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      if (now - (last ?? start) > 10000) throw new Error('No game frame in 10 seconds');
      if (frame === render.frame) continue;
      frame = render.frame;
      if (last !== undefined) intervals.push(now - last);
      last = now;
    }
    return intervals.sort((a, b) => a - b);
  });
  if (errors.length) throw errors[0];
  const mid = times.length / 2;
  console.log(
    JSON.stringify({
      path,
      firstFrameMs: Math.round(await firstFrame.jsonValue()),
      samples: times.length,
      medianMs: Number(((times[mid - 1] + times[mid]) / 2).toFixed(2)),
      p95Ms: Number(times[Math.ceil(times.length * 0.95) - 1].toFixed(2)),
    }),
  );
} finally {
  await browser?.close();
  server.close();
}
