// Run after npm run build. Exercise the same controls through both entry points.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startBrowserServer} from '../../tools/browser-server.js';

async function checkControls(page) {
  const {keyboard, mouse} = page;
  const visible = id => page.locator('#' + id).isVisible();
  await page.waitForFunction(() => window.wow, null, {timeout: 60000});
  // At short viewport heights the key hints used to intercept Play.
  const viewport = page.viewportSize();
  await page.setViewportSize({width: 640, height: 400});
  await page.fill('#name', 'Gromsch');
  await page.click('#play');
  await page.setViewportSize(viewport);

  // A saved binding and the menu button must still open the same bag.
  await keyboard.press('b');
  assert.equal(await visible('bag'), false);
  await keyboard.press('i');
  assert.ok(await visible('bag'));
  await page.click('#micro [data-action=bag]');
  assert.equal(await visible('bag'), false);
  await keyboard.press('Escape');
  assert.ok(await visible('settings'));
  await keyboard.press('Escape');
  assert.equal(await visible('settings'), false);

  // Clicking the menu while rebinding must not assign the menu's key.
  await page.click('#gear');
  await page.locator('#settings .key').filter({hasText: 'Vorwärts laufen'}).locator('button').click();
  await page.click('#micro [data-action=quests]');
  assert.ok(await visible('questlog'));
  await keyboard.press('l');
  assert.equal(await visible('questlog'), false);
  await page.click('#gear');
  assert.equal(await page.locator('#settings .waiting').count(), 0, 'reopening settings cancels the pending binding');
  await keyboard.press('Escape');
  assert.equal(await visible('settings'), false);

  // Step into talking range and aim at Rainer's torso to exercise picking.
  const [x, y] = await page.evaluate(async () => {
    const flo = wow.npcs.find(n => n.id === 'flo');
    wow.me.x = flo.x + 4;
    wow.me.y = flo.y + 3;
    await new Promise(requestAnimationFrame);
    const point = flo.model.root.position.clone();
    point.y += 1.4;
    point.project(wow.camera);
    return [((1 + point.x) * innerWidth) / 2, ((1 - point.y) * innerHeight) / 2];
  });
  await mouse.click(x, y, {button: 'right'});
  assert.equal(await page.evaluate(() => wow.me.target?.id), 'flo');
  await page.waitForSelector('#target.friendly');
  assert.equal(await page.textContent('#unit .name'), 'Gromsch');
  assert.equal(await page.textContent('#target .name'), 'Rainer');
  assert.equal(await page.textContent('#target .lvl'), '');
  assert.ok(await page.evaluate(() => wow.me.target.plate.classList.contains('selected')));
  assert.ok(await page.locator('#bar > :first-child.off').count(), 'attack is disabled for a villager');
  // Escape closes the dialog first, then windows, then the target.
  assert.ok(await visible('dialog'));
  await keyboard.press('i');
  await keyboard.press('Escape');
  assert.equal(await visible('dialog'), false);
  assert.ok(await visible('bag'));
  await keyboard.press('Escape');
  assert.equal(await visible('bag'), false);
  assert.equal(await page.evaluate(() => wow.me.target?.id), 'flo');

  const yaw = await page.evaluate(() => wow.view.yaw);
  await mouse.move(400, 300);
  await mouse.down();
  await mouse.move(440, 300);
  await mouse.up();
  assert.ok(Math.abs((await page.evaluate(() => wow.view.yaw)) - yaw + 0.24) < 1e-6);
  assert.equal(await page.evaluate(() => wow.me.target?.id), 'flo', 'dragging must not click');
  await keyboard.press('Escape');
  assert.equal(await page.evaluate(() => wow.me.target), null);
  await page.waitForSelector('#target', {state: 'hidden'});
  await mouse.wheel(0, 100);
  await page.waitForFunction(() => wow.view.dist > 11);

  await keyboard.down('w');
  await page.waitForFunction(() => wow.me.speed > 0);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => wow.me.speed === 0);
  await keyboard.up('w');

  // Move attack to the rebound sixth slot before targeting the first beast.
  await page.evaluate(() => {
    const {me, mobs, bar} = wow;
    [bar[0], bar[5]] = [bar[5], bar[0]];
    const boar = mobs.find(m => m.kind === 'boar' && !m.dead);
    me.x = boar.x - 12;
    me.y = boar.y;
  });
  await keyboard.press('Tab');
  await page.waitForSelector('#target.hostile');
  assert.equal(await page.textContent('#target .name'), await page.evaluate(() => wow.me.target.name));
  assert.equal(await page.locator('#bar > :nth-child(6).off').count(), 0, 'attack follows the moved shortcut');
  const hint = await page.locator('#chat').textContent();
  assert.match(hint, /Rechtsklick auf den Gegner oder K,/);
  assert.match(hint, /4: Blitzschlag.*2: Wuchtschlag.*3: Verband/);
}

// The Pages runner draws WebGL in software. Exercise startup in the deployed
// bundle and allow extra time for the first frame and shader compilation.
async function smokeTest(page) {
  await page.waitForFunction(() => window.wow && !document.getElementById('menu').hidden, null, {timeout: 120000});
  await page.evaluate(() => {
    document.getElementById('name').value = 'Gromsch';
    document.getElementById('play').click();
  });
  await page.waitForFunction(
    () => !document.getElementById('hud').hidden && document.querySelector('#unit .name').textContent === 'Gromsch',
    null,
    {timeout: 120000},
  );
  assert.ok(await page.evaluate(() => wow.renderer.info.render.calls > 0 && wow.mobs.length > 0), 'populated world renders');
}

const smoke = process.argv.includes('--smoke');
const server = await startBrowserServer();
let browser;
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  for (const path of smoke ? ['/_site/index.html'] : ['/index.html', '/_site/index.html']) {
    const page = await browser.newPage({viewport: {width: 1280, height: 760}, deviceScaleFactor: smoke ? 0.5 : 1});
    if (smoke) page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('world-of-wachenroth-keys', JSON.stringify({bag: 'KeyI', slot6: 'KeyK'})));
    await page.goto(`http://127.0.0.1:${server.address().port}${path}`);
    if (smoke) await smokeTest(page);
    else await checkControls(page);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${smoke ? 'startup' : 'controls'} ok (${path})`);
  }
} finally {
  await browser?.close();
  server.close();
}
