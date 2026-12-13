const hud = await import('/src/hud.js');

// Resizing clears the canvas. A stationary player still needs a fresh map.
const canvas = document.querySelector('#minimap canvas');
const context = canvas.getContext('2d');
const draw = () => hud.minimap(wow.me.x, wow.me.y, wow.me.face, []);
draw();
for (const size of [520, 170]) {
  hud.bigMap();
  draw();
  if (canvas.width !== size || canvas.height !== size || !context.getImageData(size / 2, size / 2, 1, 1).data[3]) {
    throw new Error('Switching map size should redraw the map without moving');
  }
}

// Rapid messages should replace the previous warning, while chat keeps its history.
hud.warn('First');
hud.warn('Second', true);
const warning = document.getElementById('warn');
if (warning.textContent !== 'Second' || !warning.classList.contains('error')) throw new Error('Missing error warning');
for (let i = 0; i <= 40; i++) hud.log(String(i));
const chat = document.getElementById('chat');
if (chat.childElementCount !== 40 || chat.firstChild.textContent !== '1' || chat.lastChild.textContent !== '40') {
  throw new Error('Chat should keep the last 40 lines in order');
}
