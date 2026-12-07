// Run in the game page (node tools/shot.js --js "$(cat tools/bag-test.js)" --out bag.png):
// drags things out of the bag and buys a bag from Waltraud. Throws unless a
// thing is thrown away only after a yes, a quest's thing never, and the
// bought bag gives four more slots for five silver.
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
  throw new Error('a quest\'s thing can be thrown away');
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
return 'bag ok';
