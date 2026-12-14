// Standalone scenes build terrain and water without the game's sky or lighting setup.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startBrowserServer} from '../../tools/browser-server.js';

const server = await startBrowserServer();
let browser;
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const name of ['houses', 'village', 'yard']) {
    const page = await browser.newPage({viewport: {width: 640, height: 400}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(`${message.location().url} ${message.text()}`);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/${name}.html`, {timeout: 60000});
    await page.waitForFunction(() => typeof window.look === 'function', null, {timeout: 60000});
    assert.deepEqual(errors, [], `${name}: ${errors.join('\n')}`);
    const triangles = await page.evaluate(() => {
      window.look(1440, 1010);
      return window.renderer.info.render.triangles;
    });
    assert.deepEqual(errors, [], `${name}: ${errors.join('\n')}`);
    assert.ok(triangles > 0, `${name} should draw a scene`);
    await page.close();
    console.log(`preview ok (${name})`);
  }
} finally {
  await browser?.close();
  server.close();
}
