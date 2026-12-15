import {TAU} from '../brushes.js';
import {plaster, wood} from './materials.js';

/**
 * A board with letters in gold, for "Rathaus" by the door and Flo's sign.
 * @param {!Object} s
 * @param {string} name
 * @param {string} text
 * @param {boolean} board Painted on planks, or straight on plaster.
 */
export function lettering(s, name, text, board) {
  const [x, y, w, h] = s.place(name, 512, 128);
  const {g} = s;
  if (board) {
    for (let k = 0; k < 3; k++) {
      wood(s, [x, y + (k * h) / 3, w, h / 3], k % 2 ? '#7a5030' : '#845a36');
    }
    g.strokeStyle = '#2a1a10';
    g.lineWidth = 12;
    g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  } else {
    plaster(s, [x, y, w, h]);
  }
  let size = board ? 58 : 64;
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  size = Math.floor((size * (w - 50)) / Math.max(w - 50, g.measureText(text).width));
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 8;
  g.strokeStyle = board ? '#1a0e08' : 'rgba(0,0,0,0)';
  g.strokeText(text, x + w / 2, y + h / 2 + 4);
  g.fillStyle = board ? '#f0c050' : '#3a2a22';
  g.fillText(text, x + w / 2, y + h / 2 + 4);
  if (!board) {
    s.maskPath(false, c => {
      c.font = g.font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#000';
      c.fillText(text, x + w / 2, y + h / 2 + 4);
    });
  }
  s.done();
}

/**
 * The notice board in the passage: a wooden frame behind glass, notes
 * pinned in it, like a quest board.
 * @param {!Object} s
 */
export function notices(s) {
  const [x, y, w, h] = s.place('notice', 256, 192);
  const {g, r} = s;
  wood(s, [x, y, w, h], '#5a3a22');
  g.fillStyle = '#c8b088';
  g.fillRect(x + 16, y + 16, w - 32, h - 32);
  for (let k = 0; k < 7; k++) {
    const nx = x + 24 + r() * (w - 90);
    const ny = y + 22 + r() * (h - 90);
    g.save();
    g.translate(nx + 30, ny + 34);
    g.rotate((r() - 0.5) * 0.3);
    g.fillStyle = ['#f4ecd8', '#f0e0a8', '#e8e8f0', '#f4d8c8'][k % 4];
    g.fillRect(-30, -34, 60, 68);
    g.fillStyle = 'rgba(60,40,30,0.6)';
    for (let l = 0; l < 5; l++) {
      g.fillRect(-22, -22 + l * 10, 30 + r() * 14, 3);
    }
    g.fillStyle = '#b02018';
    g.beginPath();
    g.arc(0, -30, 4, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = 'rgba(200,230,255,0.15)';
  g.fillRect(x + 16, y + 16, w - 32, h - 32);
  s.done();
}
