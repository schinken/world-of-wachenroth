// node tools/shot.js --js "$(cat tests/browser/inventory-test.js)" --out shots/inventory.png
// Use the same items through the keyboard, bag and action bar.
const {me, bag, bar} = wow;
const key = code => dispatchEvent(new KeyboardEvent('keydown', {code, bubbles: true}));
const slot = i => document.querySelectorAll('#bag .slot')[i];
const action = i => document.getElementById('bar').children[i];
const bookEntry = name => [...document.querySelectorAll('#spellbook button')].find(el => el.textContent.includes(name));
const saved = () => JSON.parse(localStorage.getItem('world-of-wachenroth'));
function drag(from, to) {
  const dataTransfer = new DataTransfer();
  from.dispatchEvent(new DragEvent('dragstart', {dataTransfer, bubbles: true}));
  to.dispatchEvent(new DragEvent('drop', {dataTransfer, bubbles: true}));
  from.dispatchEvent(new DragEvent('dragend', {dataTransfer, bubbles: true}));
}

bag[0] = ['heiltrank', 2];
bag[1] = ['manatrank', 1];
bag[2] = ['rolle_heil', 2];
bag[3] = ['schwert', 1];
me.hp = 10;
me.mana = 1;
key('KeyB');
key('Digit9');
slot(1).click();
if (me.hp !== 52 || me.mana !== 1 || me.potionCd !== 60 || bag[0][1] !== 1 || !bag[1]) {
  throw new Error('Keyboard and bag must share the potion cooldown');
}
me.potionCd = 0;
action(9).click();
if (me.mana !== 1 + me.maxMana * 0.4 || saved().bag[1]) {
  throw new Error('The action bar should consume and save one mana potion');
}

slot(2).click();
if (bag[2][1] !== 2 || me.spells.includes('heal')) {
  throw new Error('A low level hero should keep the scroll');
}
wow.gainXp(450);
key('KeyP');
slot(2).click();
slot(2).click();
const learned = saved();
if (bag[2][1] !== 1 || learned.spells.join() !== 'bolt,heal' || learned.bar[4]?.join() !== 'spell,heal') {
  throw new Error('Learning should use one scroll and save one spell on the bar');
}
if (!bookEntry('Heilende Woge').draggable || !bookEntry('Heilende Woge').textContent.includes('[5]')) {
  throw new Error('Learning from the bag should unlock the spell in the open book');
}

drag(slot(2), slot(5));
drag(slot(5), action(6));
drag(action(6), action(4));
if (!bookEntry('Heilende Woge').textContent.includes('[7]')) {
  throw new Error('Moving a shortcut should update the open book');
}
if (bag[2] || bag[5]?.[0] !== 'rolle_heil' || bar[4]?.join() !== 'item,rolle_heil' || bar[6]?.join() !== 'spell,heal') {
  throw new Error('Moving bag items and swapping shortcuts should keep both actions');
}
slot(3).click();
if (me.gear.weapon !== 'schwert' || bag[3]?.[0] !== 'axt' || me.maxHp !== 205) {
  throw new Error('Equipping should swap gear and update health limits');
}
key('KeyC');
const gearSlot = label => [...document.querySelectorAll('#character button')].find(el => el.textContent.includes(label));
drag(gearSlot('Waffe'), slot(3));
if (saved().gear.weapon !== 'axt' || bag[3]?.[0] !== 'schwert' || me.maxHp !== 155) {
  throw new Error('Dropping worn gear on a matching item should swap and save it');
}
drag(slot(3), gearSlot('Kopf'));
if (me.gear.weapon !== 'axt' || bag[3]?.[0] !== 'schwert') {
  throw new Error('Dropping an item on the wrong gear slot should leave it in the bag');
}
drag(slot(3), gearSlot('Waffe'));
if (saved().gear.weapon !== 'schwert' || bag[3]?.[0] !== 'axt') {
  throw new Error('Dropping a bag item on the matching gear slot should equip it');
}
gearSlot('Waffe').click();
if (saved().gear.weapon || bag[1]?.[0] !== 'schwert') {
  throw new Error('Clicking worn gear should put it in the first empty bag slot');
}
slot(3).click();
drag(slot(1), slot(3));

// A shop changes the meaning of a bag click, but shortcuts still use items.
const waltraud = wow.npcs.find(n => n.id === 'waltraud');
[me.x, me.y] = [waltraud.x + 2, waltraud.y];
await new Promise(resolve => setTimeout(resolve, 200));
key('KeyF');
[...document.querySelectorAll('#dialog button')].find(el => el.textContent === 'Handeln').click();
const shop = document.getElementById('vendor');
if (shop.hidden) {
  throw new Error('The shop must be open for the inventory checks');
}
const copper = me.copper;
drag(slot(3), action(7));
key('Digit8');
me.potionCd = 0;
me.hp = 10;
key('Digit9');
if (me.copper !== copper || saved().gear.weapon !== 'schwert' || bag[3]?.[0] !== 'axt' || me.hp <= 10 || bag[0]) {
  throw new Error(
    `Shop shortcuts should equip and drink without selling (copper change ${me.copper - copper}, weapon ${me.gear.weapon}, HP ${me.hp})`,
  );
}
if (!shop.textContent.includes('Rostige Axt') || /Schwert|Heiltrank/.test(shop.textContent)) {
  throw new Error('The shop should list only the remaining items');
}
drag(slot(3), slot(5));
[...shop.querySelectorAll('button')].find(el => el.textContent.includes('Rostige Axt')).click();
if (bag[5] || bag[3]?.[0] !== 'rolle_heil' || me.copper !== copper + 5) {
  throw new Error('Selling after a swap should sell the displayed item');
}

key('KeyP');
if (!bookEntry('Heilende Woge').textContent.includes('[7]') || bookEntry('Flammenschock').draggable) {
  throw new Error('The book should show the moved shortcut and keep unknown spells unavailable');
}
drag(bookEntry('Heilende Woge'), action(5));
if (saved().bar[5]?.join() !== 'spell,heal') {
  throw new Error('Dragging a known spell from the book should save its shortcut');
}
bookEntry('Heilende Woge').click();
if (me.cast?.spell !== 'heal') {
  throw new Error('Clicking a known spell should begin casting it');
}
return 'inventory ok';
