// Run in the game page (tools/shot.js --js "$(cat tests/browser/mount-test.js)"):
// gets into the nearest parked machine with F, drives it across open
// ground, gets off and walks away. Throws when the machine is not 15 m/s
// fast, does not come along, or does not stay behind and block the way.
const {VEHICLES, canRide, takeSeat} = await import('/src/vehicles/vehicles.js');
const {me, view} = wow;
const key = (type, code) => dispatchEvent(new KeyboardEvent(type, {code}));
const away = v => Math.hypot(v.x - me.x, v.y - me.y);

/**
 * Lets the game run for some seconds of its own time (a frame counts 0.05 s
 * at most, as in main.js).
 * @param {number} secs
 * @return {!Promise<number>} The hero's speed over them, in m/s.
 */
const speedOver = secs =>
  new Promise(done => {
    let last = 0;
    let t = 0;
    let from = null;
    requestAnimationFrame(function tick(now) {
      from = from || [me.x, me.y];
      t += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (t < secs) {
        requestAnimationFrame(tick);
        return;
      }
      done(Math.hypot(me.x - from[0], me.y - from[1]) / t);
    });
  });

const v = VEHICLES.filter(o => o.m.seat && !o.route).sort((a, b) => away(a) - away(b))[0];
[me.x, me.y] = [v.x + 1, v.y];
me.auto = true;
me.cast = {spell: 'bolt', t: 0, total: 1.5};
key('keydown', 'KeyF');
if (me.mount !== v || v.rider !== me || me.auto || me.cast || me.model.act !== 'sit') {
  throw new Error(`F next to a parked ${v.name} did not mount it`);
}
if (canRide(v) || takeSeat(v, {}) || v.rider !== me) {
  throw new Error('an occupied seat accepted another rider');
}

// a straight 50 m with nothing in the way, the way the camera looks
const [fx, fy] = [Math.sin(view.yaw), Math.cos(view.yaw)];
const clear = (x, y) => [...Array(50).keys()].every(k => !world.blocked(x + fx * k, y + fy * k, 3));
search: for (let x = 200; x < world.W - 200; x += 25) {
  for (let y = 200; y < world.H - 200; y += 25) {
    if (clear(x, y)) {
      [me.x, me.y] = [x, y];
      break search;
    }
  }
}
key('keydown', 'KeyW');
const riding = await speedOver(2);
key('keyup', 'KeyW');
if (Math.abs(riding - 15) > 1) {
  throw new Error(`rides at ${riding.toFixed(1)} m/s, not 15`);
}
if (away(v) > 0.01) {
  throw new Error(`the ${v.name} is ${away(v).toFixed(1)} m behind its rider`);
}
if (world.blocked(v.x + 0.3, v.y + 0.2, 0.6)) {
  throw new Error('the ridden machine blocks the way');
}

key('keydown', 'KeyF');
if (me.mount || !canRide(v) || me.model.act === 'sit') {
  throw new Error('F did not get the hero off');
}
const [px, py, pa] = [v.x, v.y, v.a];
key('keydown', 'KeyW');
const walking = await speedOver(1);
key('keyup', 'KeyW');
if (v.x !== px || v.y !== py || v.a !== pa || away(v) < 5) {
  throw new Error(`the ${v.name} did not stay behind: ${away(v).toFixed(1)} m from the hero`);
}
if (!world.blocked(v.x + 0.3, v.y + 0.2, 0.6)) {
  throw new Error('the machine left behind does not block the way');
}
console.error(`mount: ok (${v.name}: ${riding.toFixed(2)} m/s riding, ${walking.toFixed(2)} m/s on foot)`);
