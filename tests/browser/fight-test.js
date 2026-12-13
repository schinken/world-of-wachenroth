// Fights a boar the way a new player would: lightning from afar, then the
// hero runs up and swings by himself; a bite makes him hit back.
// Run: node tools/shot.js --js "$(cat tests/browser/fight-test.js)" --out shots/fight.png
const wait = ms => new Promise(r => setTimeout(r, ms));
const key = code => dispatchEvent(new KeyboardEvent('keydown', {code, bubbles: true}));
const me = wow.me;
const [lone, next] = wow.mobs.filter(m => m.kind === 'boar');
const dist = m => Math.hypot(m.x - me.x, m.y - me.y);
// Both fights need an isolated opponent. A second attacker can bite first
// and correctly become the hero's target during the retaliation check.
function clearing() {
  for (let x = 200; x < world.W - 200; x += 25) {
    for (let y = 200; y < world.H - 200; y += 25) {
      if (wow.mobs.some(m => Math.hypot(m.x - x, m.y - y) < 60)) continue;
      if (Array.from({length: 23}, (_, i) => x - i).every(px => !world.blocked(px, y, 1))) {
        return {x, y, hx: x, hy: y, tx: x, ty: y, wait: 10};
      }
    }
  }
  throw new Error('fight: no clear approach to an isolated boar');
}
const spot = clearing();
Object.assign(lone, spot);
Object.assign(me, {x: lone.x - 22, y: lone.y, hp: 9999, maxHp: 9999});
wow.view.yaw = Math.PI / 2;
await wait(300);

// 4: lightning, after a cast of 1.5 s
me.target = lone;
key('Digit4');
if (!me.cast || me.cast.label !== 'Blitzschlag') {
  throw new Error('fight: no cast of the lightning');
}
await wait(1900);
if (lone.hp >= lone.maxHp || !me.auto) {
  throw new Error(`fight: the lightning did not strike (${lone.hp}/${lone.maxHp}, auto ${me.auto})`);
}
const afterBolt = lone.hp;

// 1 from afar: he runs to another boar and swings
lone.hp = 1;
await wait(4000); // the first one comes and dies by the axe
if (!lone.dead) {
  throw new Error(`fight: the boar that came was not struck (${lone.hp}, ${dist(lone).toFixed(1)} m)`);
}
Object.assign(next, spot);
Object.assign(me, {x: next.x - 18, y: next.y});
me.target = next;
const far = dist(next);
key('Digit1');
await wait(3500);
if (dist(next) > 3.6 + next.size || next.hp >= next.maxHp) {
  throw new Error(`fight: did not run up and swing (${far.toFixed(1)} m -> ${dist(next).toFixed(1)} m, ${next.hp}/${next.maxHp})`);
}

// bitten with no target: he takes the biter and hits back
next.hp = next.maxHp = 9999;
me.target = null;
me.auto = false;
await wait(2600);
if (me.target !== next || !me.auto) {
  throw new Error('fight: did not hit back');
}
console.error(`fight: ok (lightning ${lone.maxHp - afterBolt}, ran ${(far - dist(next)).toFixed(1)} m, hit back)`);
