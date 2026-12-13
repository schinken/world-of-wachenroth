// Run each in-page script in a fresh browser context so saves and game state
// cannot leak into the next test. Keep tools/shot.js for taking screenshots.
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {rng} from '../src/world-math.js';
import {startBrowserServer} from './browser-server.js';

const directory = new URL('../tests/browser/', import.meta.url);
const suffix = '-test.js';
const names = readdirSync(directory)
  .filter(file => file.endsWith(suffix))
  .map(file => file.slice(0, -suffix.length))
  .sort();
// The ambient simulation exports a check function instead of an in-page script.
names.push('ambient');
const selected = process.argv.length > 2 ? process.argv.slice(2) : names;
for (const name of selected) {
  if (!names.includes(name)) throw new Error(`Unknown browser test "${name}". Choose from ${names.join(', ')}`);
}

async function run(page, name) {
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  // Some older checks use console.error to print their measurements.
  page.on('console', message => {
    if (message.type() === 'error') console.log(message.text());
  });
  if (name === 'ambient') {
    // Seed world generation before the game modules load.
    await page.addInitScript({content: `Math.random = (${rng})(42);`});
  }
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(() => window.wow, null, {timeout: 60000});
  if (name === 'ambient') {
    const result = await page.evaluate(async () => {
      const {check} = await import('/tests/browser/ambient-check.js');
      return check();
    });
    assert.equal(result, 'ok');
  }
  if (name !== 'lod' && name !== 'save') {
    await page.fill('#name', 'Gromsch');
    await page.click('#play');
  }
  await page.waitForTimeout(1500);
  if (name === 'ambient') {
    await page.evaluate(async () => (await import('/tests/browser/ambient-check.js')).checkFrames());
  } else {
    const source = readFileSync(new URL(name + suffix, directory), 'utf8');
    const result = await page.evaluate(`(async () => { const world = await import('/src/world.js'); ${source} })()`);
    if (result !== undefined) console.log(result);
  }
  if (errors.length) throw errors[0];
}

const server = await startBrowserServer();
let browser;
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const failed = [];
  for (const name of selected) {
    console.log(`Running ${name}`);
    const page = await browser.newPage({viewport: {width: 1280, height: 760}});
    try {
      await run(page, name);
    } catch (error) {
      console.error(`Failed ${name}`, error);
      failed.push(name);
    } finally {
      await page.close();
    }
  }
  console.log(`Browser tests passed: ${selected.length - failed.length}/${selected.length}`);
  if (failed.length) process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
}
