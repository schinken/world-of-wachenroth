// Run in the game page with tools/shot.js. Use a fixed drop so an unlucky
// loot roll cannot skip the full-bag and quest-credit checks.
const {me, bag, mobs} = wow;
const beast = mobs.find(m => m.kind === 'boar');
const panel = document.getElementById('loot');
const interact = () => dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyF'}));
Object.assign(beast, {
  dead: true,
  state: 'dead',
  deadFor: 11, // Past the normal ten-second visibility window.
  x: me.x,
  y: me.y,
  loot: {name: beast.name, copper: 25, items: ['diebesgut', 'zahn']},
});
me.log.active.diebe = 0;
me.copper = 10;
for (let i = 0; i < bag.length; i++) {
  bag[i] = ['zahn', 1];
}

dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyB'}));
interact();
panel.querySelector('.all').click();
const backpack = document.getElementById('bag');
if (backpack.hidden || backpack.querySelector('.slot small')?.textContent !== '2') {
  throw new Error('Taking loot should update the stack in the open bag');
}
if (me.copper !== 35 || bag[0][1] !== 2 || me.log.active.diebe || beast.loot.items.join() !== 'diebesgut') {
  throw new Error('Taking all should keep the blocked quest item and collect coins and stackable loot');
}
if (panel.hidden || panel.querySelectorAll('button.loot').length !== 1) {
  throw new Error('Only the remaining item should be offered');
}
beast.x += 8;
await new Promise(r => setTimeout(r, 250));
if (!panel.hidden || backpack.hidden) {
  throw new Error('Moving out of range should close only the loot window');
}
if (!beast.model.root.visible) {
  throw new Error('The boar should remain visible while it still has loot');
}

beast.x = me.x;
bag[1] = null;
interact();
panel.querySelector('button.loot').click();
const saved = JSON.parse(localStorage.getItem('world-of-wachenroth'));
if (!panel.hidden || beast.loot || saved.copper !== 35 || saved.log.active.diebe !== 1 || saved.bag[1]?.[0] !== 'diebesgut') {
  throw new Error('Taking the last item should close the window and save quest credit once');
}
await new Promise(r => setTimeout(r, 250));
if (beast.model.root.visible) {
  throw new Error('After ten seconds an empty corpse should be hidden');
}
return 'loot ok';
