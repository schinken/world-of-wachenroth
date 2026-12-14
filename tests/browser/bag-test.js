// Run in the game page (node tools/shot.js --js "$(cat tests/browser/bag-test.js)" --out bag.png):
// drags things out of the bag and buys a bag from Waltraud. Throws unless a
// thing is thrown away only after a yes, a quest's thing never, and the
// bought bag gives four more slots for five silver. Also checks selling,
// quest purchases and brewing through the trader window.
const {me, bag, npcs} = wow;
const wait = ms => new Promise(r => setTimeout(r, ms));
const key = code => dispatchEvent(new KeyboardEvent('keydown', {code, bubbles: true}));
const button = (id, text) => [...document.getElementById(id).querySelectorAll('button')].find(b => b.textContent.includes(text));
const slots = () => [...document.querySelectorAll('#bag .slot')];
// picks a bag slot up and lets go of it over the world
const dragOut = i => {
  for (const type of ['dragstart', 'dragend']) {
    slots()[i].dispatchEvent(new DragEvent(type, {dataTransfer: new DataTransfer(), bubbles: true}));
  }
};

bag[0] = ['zahn', 3];
bag[1] = ['diebesgut', 1];
key('KeyB');
if (slots().length !== 16) {
  throw new Error(`the bag shows ${slots().length} slots, not 16`);
}
dragOut(1);
if (!document.getElementById('dialog').hidden || !bag[1]) {
  throw new Error("a quest's thing can be thrown away");
}
dragOut(0);
button('dialog', 'Behalten').click();
if (!bag[0]) {
  throw new Error('kept, and gone all the same');
}
dragOut(0);
button('dialog', 'Wegwerfen').click();
if (bag[0] || !document.getElementById('dialog').hidden) {
  throw new Error('thrown away, and still there');
}

// Waltraud sews a bag on
const waltraud = npcs.find(n => n.id === 'waltraud');
[me.x, me.y] = [waltraud.x + 2, waltraud.y];
wow.copper = 600;
await wait(200);
key('KeyF');
button('dialog', 'Handeln').click();
button('vendor', 'Leinenbeutel').click();
if (bag.length !== 20 || wow.copper !== 100 || slots().length !== 20) {
  throw new Error(`after buying a bag: ${bag.length} slots, ${slots().length} shown, ${wow.copper} copper`);
}
button('vendor', 'Leinenbeutel').click();
if (bag.length !== 20 || wow.copper !== 100) {
  throw new Error('a bag bought without the money for it');
}

// Clicking a bag slot sells the stack. Quest items always stay.
bag[0] = ['zahn', 3];
bag[2] = ['hauer', 2];
bag[3] = ['kraut', 2];
slots()[1].click();
slots()[0].click();
if (bag[0] || !bag[1] || wow.copper !== 148) {
  throw new Error('selling a stack or protecting a quest item failed');
}
// a scroll to read below; selling junk redraws the bag with it
me.level = 5;
bag[4] = ['rolle_heil', 1];
button('vendor', 'Allen Plunder verkaufen').click();
if (bag[2] || !bag[1] || !bag[3] || wow.copper !== 166) {
  throw new Error('selling junk changed the wrong items or balance');
}
// A scroll the hero can learn is read, not sold, even with the shop open.
slots()[4].click();
if (bag[4] || !wow.spells.includes('heal') || wow.copper !== 166) {
  throw new Error('a learnable scroll was sold instead of read');
}

async function visit(id, action) {
  const npc = npcs.find(n => n.id === id);
  me.target = null;
  [me.x, me.y] = [npc.x + 1, npc.y];
  await wait(200);
  key('KeyF');
  button('dialog', action).click();
}

wow.log.active.nos = 0;
await visit('groenert', 'Handeln');
button('vendor', 'Flasche N.O.S.').click();
if (wow.copper !== 6 || wow.log.active.nos !== 1 || button('vendor', 'Flasche N.O.S.')) {
  throw new Error('a quest purchase should give credit and leave the shop');
}
await visit('wirtin', 'Tränke brauen');
button('vendor', 'Heiltrank').click();
const saved = JSON.parse(localStorage.getItem('world-of-wachenroth'));
if (saved.copper !== 1 || saved.bag[3] || !saved.bag.some(s => s?.[0] === 'heiltrank')) {
  throw new Error('brewing should consume two herbs, charge five copper and save the potion');
}

// Leaving a villager should close the shop without dismissing an unrelated prompt.
const potion = bag.findIndex(s => s?.[0] === 'heiltrank');
dragOut(potion);
me.x += 15;
await wait(250);
if (!document.getElementById('vendor').hidden || document.getElementById('dialog').hidden) {
  throw new Error('Walking away from the inn should leave the discard confirmation open');
}
button('dialog', 'Behalten').click();
if (!bag[potion]) {
  throw new Error('Keeping the newly brewed potion should leave it in the bag');
}
return 'bag and trade ok';
