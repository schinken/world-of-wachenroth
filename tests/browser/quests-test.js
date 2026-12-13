// Run in the game page (node tools/shot.js --js "$(cat tests/browser/quests-test.js)" --out quests.png):
// plays the tricky bits of the newer quests. Throws unless a fire wants
// water and a hero carries two buckets at most, the sow gets away in the open
// and is caught in a corner, the maypole stands on the square only once it
// is brought home, the Wolpertinger is an elite, and the stone brings the
// hero to the inn after ten seconds of standing still, once in a while.
const {me, items, npcs, mobs, log, bag} = wow;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const key = (code, type = 'keydown') => dispatchEvent(new KeyboardEvent(type, {code, bubbles: true}));
const count = id => bag.reduce((n, s) => n + (s && s[0] === id ? s[1] : 0), 0);
const next = o => ([me.x, me.y] = [o.x + 2, o.y]);
const who = id => npcs.find(n => n.id === id);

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

/**
 * Hands a quest in with whoever it ends with.
 * @param {string} npc
 */
const handIn = async npc => {
  next(who(npc));
  await run(0.2);
  key('KeyF');
  [...document.querySelectorAll('#dialog button')].find(b => b.textContent.includes('Quest abschließen')).click();
};

// the stolen maypole lies with the lads to be found by, but stays without its quest
const pole = items.find(i => i.what === 'maibaum');
await run(0.2);
if (!pole.model.visible) {
  throw new Error('the maypole is not to be seen before its quest');
}
next(pole);
key('KeyF');
if (me.cast) {
  throw new Error('the maypole is loaded up without its quest');
}

// N.O.S. at the Grönert's: on the shelf only for Bernhard's quest, and he pays
const shelf = () => [...document.querySelectorAll('#vendor button')].some(b => b.textContent.includes('N.O.S.'));
const shop = async () => {
  next(who('groenert'));
  await run(0.2);
  key('KeyF');
  [...document.querySelectorAll('#dialog button')].find(b => b.textContent.includes('Handeln')).click();
};
await shop();
if (shelf()) {
  throw new Error('N.O.S. is for sale without the quest');
}
key('Escape');
log.done.push('spritze', 'buggyteile');
log.active.nos = 0;
wow.copper = 1000;
await shop();
[...document.querySelectorAll('#vendor button')].find(b => b.textContent.includes('N.O.S.')).click();
if (log.active.nos !== 1 || wow.copper !== 840 || shelf()) {
  throw new Error(`after buying N.O.S.: ${log.active.nos} counted, ${wow.copper} copper, still on the shelf: ${shelf()}`);
}
key('Escape');
await handIn('bernhard');
if (wow.copper !== 1340 || count('nos')) {
  throw new Error(`Bernhard paid: ${wow.copper - 840} copper, the bottle still in the bag: ${count('nos')}`);
}
const rewarded = JSON.parse(localStorage.getItem('world-of-wachenroth'));
if (!rewarded.log.done.includes('nos') || rewarded.copper !== wow.copper || rewarded.bag.some(s => s?.[0] === 'nos')) {
  throw new Error('The hand-in save must include the payment and the returned bottle');
}

// fire and water
log.active.johannifeuer = 0;
const fire = items.find(i => i.what === 'brand');
const [brook, brook2] = items.filter(i => i.what === 'wasser');
next(fire);
key('KeyF');
if (me.cast) {
  throw new Error('a fire is put out without water');
}
next(brook);
key('KeyF');
await run(1.8);
if (count('wasser') !== 2) {
  throw new Error(`one go at the brook gave ${count('wasser')} buckets, not 2`);
}
next(brook2);
key('KeyF');
if (me.cast) {
  throw new Error('a third bucket is filled');
}
next(fire);
key('KeyF');
await run(1.8);
if (log.active.johannifeuer !== 1 || count('wasser') !== 1 || items.filter(i => i.what === 'brand' && i.away).length !== 1) {
  throw new Error(`after one fire: ${log.active.johannifeuer} out, ${count('wasser')} buckets`);
}
log.active.johannifeuer = 8;
await handIn('kommandant');
if (!log.done.includes('johannifeuer') || count('wasser')) {
  throw new Error('the buckets stay with the hero after the fires');
}

// the sow: off in the open, caught in a corner
log.active.sau = 0;
const sow = items.find(i => i.what === 'sau');
[me.x, me.y] = [sow.x + 3, sow.y];
key('KeyF');
await run(1.3);
if (me.cast || log.active.sau || far(sow, me) < 6) {
  throw new Error('the sow is caught in the open');
}
// a bot sprints straight at her until she stands
let caught = false;
for (let t = 0, still = 0; t < 300 && !caught; t += 0.05) {
  const d = far(sow, me);
  if (d > 3) {
    [me.x, me.y] = world.pushOut(me.x + ((sow.x - me.x) / d) * 0.6, me.y + ((sow.y - me.y) / d) * 0.6, 0.6, 0);
  }
  const [x, y] = [sow.x, sow.y];
  wow.moveRunners(0.05);
  still = far(sow, {x, y}) < 0.01 && far(sow, me) < 4 ? still + 0.05 : 0;
  if (far(sow, {x: sow.hx, y: sow.hy}) > 36) {
    throw new Error('the sow is off her leash');
  }
  if (still > 0.5) {
    key('KeyF');
    await run(1.7);
    caught = log.active.sau === 1;
    still = 0;
  }
}
if (!caught) {
  throw new Error('nobody corners the sow in five minutes');
}

// the maypole
const foot = wow.scene.getObjectByName('poleFoot');
if (!foot.visible) {
  throw new Error('the maypole stands before it is brought home');
}
log.done.push('boars', 'baam', 'burschen');
log.active.maibaum = 1;
await handIn('flo');
if (foot.visible || !log.done.includes('maibaum')) {
  throw new Error('the maypole is brought home, and the square is bare');
}

// the Wolpertinger
const beast = mobs.find(m => m.kind === 'wolpertinger');
if (!beast.elite || beast.level !== 10 || beast.maxHp !== 1560) {
  throw new Error(`the Wolpertinger: elite ${beast.elite}, level ${beast.level}, ${beast.maxHp} hp`);
}

// the stone: a step breaks it off, ten seconds bring the hero home
const inn = who('wirtin');
[me.x, me.y] = [beast.x + 30, beast.y];
key('Equal');
if (!me.cast?.home) {
  throw new Error('the stone on the last slot does nothing');
}
key('KeyW');
await run(0.3);
key('KeyW', 'keyup');
if (me.cast || far(me, inn) < 100) {
  throw new Error('a step does not break the stone off');
}
key('Equal');
await run(9);
if (far(me, inn) < 100) {
  throw new Error('home before the ten seconds are over');
}
await run(1.5);
if (far(me, inn) > 25 || !(me.cds.heim > 170)) {
  throw new Error(`after the stone: ${far(me, inn).toFixed(0)} m from the inn, ${me.cds.heim} s to wait`);
}
key('Equal');
if (me.cast) {
  throw new Error('the stone works again right away');
}

// Kunni can receive a roll of bags and the donation in one conversation.
log.done.push('welcome', 'schwallclub', 'k1', 'kellerfest', 'fasching', 'tannenbaum');
for (const giver of ['brigitte', 'pasi']) {
  next(who(giver));
  await run(0.2);
  key('KeyF');
  [...document.querySelectorAll('#dialog button')].find(b => b.textContent === 'Annehmen').click();
}
if (count('gelbesack') !== 5 || count('spenden') !== 1) {
  throw new Error('delivery items missing on acceptance');
}
next(who('kunni'));
await run(0.2);
key('KeyF');
const tracker = document.querySelector('#tracker').textContent;
if (
  count('gelbesack') !== 4 ||
  count('spenden') ||
  !tracker.includes('Gelbe Säcke verteilt: 1/5') ||
  !tracker.includes(`Zurück zu ${who('kunni').name}`)
) {
  throw new Error(`expected both deliveries at Kunni, tracker shows ${tracker}`);
}
return 'quests ok';
