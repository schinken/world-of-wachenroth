// Run in the game page (node tools/shot.js --js "$(cat tests/browser/fuerst-test.js)" --out fuerst.png):
// stands by the Graue Fürst offline. Throws unless he is as tough as the
// server says, his howl shows a ring and hits who stays in it but not who
// runs out, and his frost bites who stands back.
const {me, mobs} = wow;
const ring = wow.scene.getObjectByName('howlRing');
const said = text => [...document.querySelectorAll('#chat div')].filter(d => d.textContent.includes(text)).length;
const run = (secs, each = () => {}) =>
  new Promise(done => {
    let last = 0;
    let t = 0;
    requestAnimationFrame(function tick(now) {
      t += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      // nobody dies in this test
      me.hp = me.maxHp = 1e9;
      each();
      t < secs ? requestAnimationFrame(tick) : done();
    });
  });

const f = mobs.find(m => m.kind === 'fuerst');
if (f.maxHp !== 11100 || f.hit[1] !== 127) {
  throw new Error(`the Fürst: ${f.maxHp} hp, bites up to ${f.hit[1]}`);
}
// his pack sleeps for this
for (const m of mobs.filter(m => m.kind === 'alpha')) {
  Object.assign(m, {dead: true, deadFor: -1e6});
}
[me.x, me.y] = [f.x + 3, f.y];
// in 6 s he howls: stay in the ring
await run(6.5);
if (!ring.visible) {
  throw new Error('no ring while he howls');
}
// drawn, and under him: a frozen matrix leaves it unseen at 0,0
const [ax, az] = [ring.matrixWorld.elements[12], ring.matrixWorld.elements[14]];
if (Math.hypot(ax - f.x, az - f.y) > 1) {
  throw new Error(`the ring is drawn at ${ax},${az}, not under him`);
}
await run(3);
if (said('Heulen des Grauen Fürsten') !== 1) {
  throw new Error('his howl did not hit the hero beside him');
}
// the next howl: out of the ring in time, and his frost finds the one standing back
await run(11.3);
if (!ring.visible) {
  throw new Error('no second howl');
}
[me.x, me.y] = [f.x + 20, f.y];
await run(2.8);
if (said('Heulen des Grauen Fürsten') !== 1) {
  throw new Error('his howl hit a hero 20 m away');
}
// he comes for the hero; one who keeps 20 m off is bitten by his frost
await run(9, () => ([me.x, me.y] = [f.x + 20, f.y]));
if (!said('Frostbiss des Grauen Fürsten')) {
  throw new Error('his frost never bit the hero standing back');
}
return 'fuerst ok';
