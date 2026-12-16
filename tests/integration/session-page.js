// A software-rendered frame on the CI runner can outlast the socket handshake.
// Keep the game loop and real timers running. Pages tests WebGL separately.
export async function openSessionPage(page, url) {
  page.setDefaultTimeout(120000);
  if (process.env.CI) {
    await page.addInitScript(() => {
      function skipDrawing() {
        if (window.wow) wow.renderer.render = () => {};
        else requestAnimationFrame(skipDrawing);
      }
      requestAnimationFrame(skipDrawing);
    });
  }
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('play').textContent.startsWith('Beitreten'));
}
