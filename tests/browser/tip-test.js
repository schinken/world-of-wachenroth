// Run in the game page (node tools/shot.js --js "$(cat tests/browser/tip-test.js)" --out tip.png):
// moves the mouse over the stone on the action bar and over a thing in the
// bag. Throws unless each tells of itself in the box by the pointer, and the
// box goes away with a click.
const box = document.getElementById('tooltip');
const over = el => {
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2}));
  return box.hidden ? '' : [...box.children].map(p => `${p.className}|${p.textContent}`).join('\n');
};

const stone = over(document.getElementById('bar').children[11]);
for (const part of ['name common|Stammtischstein', '10 s Zauberzeit', '3 min Abklingzeit', 'lore|„']) {
  if (!stone.includes(part)) {
    throw new Error(`the stone's box lacks "${part}":\n${stone}`);
  }
}
dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
if (!box.hidden) {
  throw new Error('a click leaves the box open');
}

wow.bag[0] = ['kettenhemd', 1];
wow.bag[1] = ['wasser', 2];
dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyB', bubbles: true}));
const slots = document.querySelectorAll('#bag .slot');
const shirt = over(slots[0]);
for (const part of [
  'name rare|Kettenhemd',
  '|Brust',
  '|40 Rüstung',
  '|+2 Stärke',
  '|Benötigt Stufe 8',
  'lore|„Tausend Ringe',
  'sell|Verkaufspreis:7',
  'hint|Klick: benutzen',
]) {
  if (!shirt.includes(part)) {
    throw new Error(`the mail shirt's box lacks "${part}":\n${shirt}`);
  }
}
const water = over(slots[1]);
if (!water.includes('|Questgegenstand') || water.includes('Verkaufspreis')) {
  throw new Error(`a quest's thing is told wrongly:\n${water}`);
}
over(slots[0]);
return 'tips ok';
