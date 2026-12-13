// Run in the game page (node tools/shot.js --js "$(cat tests/browser/hen-test.js)" --out hen.png):
// takes Michi's quest and goes after one of his hens on open ground. Throws
// unless it darts off, slips out of a grab, stays on its leash and can be
// caught while it gets its breath back.
const {me, items, npcs, mobs, log} = wow;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Lets the game run for some seconds of its own time (a frame counts 0.05 s
 * at most, as in main.js).
 * @param {number} secs
 * @return {!Promise}
 */
const run = secs =>
  new Promise(done => {
    let last = 0;
    let t = 0;
    requestAnimationFrame(function tick(now) {
      t += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t < secs ? requestAnimationFrame(tick) : done();
    });
  });

// open ground with nobody about, away from the other hens
const open = p =>
  [0, 5, 10, 14].every(r => [...Array(12).keys()].every(k => !world.blocked(p.x + Math.sin(k) * r, p.y + Math.cos(k) * r, 1)));
const alone = p => [...npcs, ...mobs, ...items].every(o => far(o, p) > 50);
let home;
search: for (let x = 200; x < world.W - 200; x += 25) {
  for (let y = 200; y < world.H - 200; y += 25) {
    if (open({x, y}) && alone({x, y})) {
      home = {x, y};
      break search;
    }
  }
}
log.active.huehner = 0;
const hen = items.find(i => i.what === 'henne');
Object.assign(hen, {x: home.x, y: home.y, hx: home.x, hy: home.y, tx: home.x, ty: home.y});
const approach = () => ([me.x, me.y] = [hen.x + 3, hen.y]);
const grab = () => dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyF'}));

// it runs, and a grab at a running hen comes to nothing
approach();
grab();
if (!me.cast) {
  throw new Error('F next to a hen did not reach for it');
}
await run(1.3);
if (far(hen, me) < 8) {
  throw new Error(`the hen is only ${far(hen, me).toFixed(1)} m off after its dart`);
}
if (me.cast || log.active.huehner) {
  throw new Error('a hen was caught on the run');
}

// out of breath it stays put and is caught
approach();
const [x, y] = [hen.x, hen.y];
grab();
await run(1.6);
if (far(hen, {x, y}) > 0.01 && !hen.away) {
  throw new Error('the hen ran while out of breath');
}
if (log.active.huehner !== 1) {
  throw new Error('a hen out of breath was not caught');
}

// however often it is chased outwards, it stays on its leash
hen.away = 0;
await run(0.1);
for (let i = 0; i < 4; i++) {
  const d = far(hen, home) || 1;
  [me.x, me.y] = [hen.x - ((hen.x - home.x) / d) * 3 + (d === 1 ? 3 : 0), hen.y - ((hen.y - home.y) / d) * 3];
  hen.puff = 0;
  await run(1.3);
  if (far(hen, home) > 12.01) {
    throw new Error(`the hen is ${far(hen, home).toFixed(1)} m from its spot`);
  }
}
return 'hens ok';
