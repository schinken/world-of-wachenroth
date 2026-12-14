import {ground, onGround, PX} from '../world.js';
import {$} from './elements.js';

// The colour of a pin on the minimap that is not a quest sign.
const PIN = {boss: '#ff5a3c', player: '#6ab8ff', busy: '#b0b0b0', kraut: '#9aff4a', pilz: '#d0884a'};

const mini = $('minimap').querySelector('canvas');
const mg = mini.getContext('2d');
let drawn = '';
// How many metres the map shows across.
let span = 260;

/**
 * Switches between the round map in the corner and a big one that shows
 * more of the land.
 */
export function bigMap() {
  const big = $('minimap').classList.toggle('big');
  mini.width = mini.height = big ? 520 : 170;
  span = big ? 1200 : 260;
  drawn = '';
}

/**
 * The round map in the corner: the painted ground around you, north up,
 * with quest givers, the things a quest wants, bosses, the other players
 * and your arrow.
 * @param {number} x
 * @param {number} y
 * @param {number} face Your heading, in the scene's turn.
 * @param {!Array<{x: number, y: number, mark: string}>} pins `mark` is a
 *     quest giver's mark ('' for none), 'item', 'boss' or 'player'.
 */
export function minimap(x, y, face, pins) {
  const key = `${x.toFixed(1)} ${y.toFixed(1)} ${face.toFixed(2)} ${pins.map(p => `${p.mark}${p.x.toFixed(0)},${p.y.toFixed(0)}`).join()}`;
  if (key === drawn) {
    return;
  }
  drawn = key;
  const size = mini.width;
  const [gx, gy] = onGround(x, y);
  const s = span * PX;
  // past the edge of the land there is nothing to draw
  mg.fillStyle = '#241a12';
  mg.fillRect(0, 0, size, size);
  mg.drawImage(ground, gx - s / 2, gy - s / 2, s, s, 0, 0, size, size);
  const k = size / span;
  mg.font = 'bold 18px Georgia, serif';
  mg.textAlign = 'center';
  mg.textBaseline = 'middle';
  for (const p of pins) {
    let px = size / 2 + (p.x - x) * k;
    let py = size / 2 + (p.y - y) * k;
    const d = Math.hypot(px - size / 2, py - size / 2);
    const max = size / 2 - 10;
    if (d > max) {
      px = size / 2 + ((px - size / 2) * max) / d;
      py = size / 2 + ((py - size / 2) * max) / d;
    }
    mg.lineWidth = 3;
    mg.strokeStyle = '#000';
    mg.fillStyle = PIN[p.mark] || (p.mark ? '#ffd200' : '#7fdc4a');
    const sign = p.mark === 'boss' ? '☠' : p.mark === 'take' ? '!' : ['', 'item', 'player', 'kraut', 'pilz'].includes(p.mark) ? '•' : '?';
    mg.strokeText(sign, px, py);
    mg.fillText(sign, px, py);
  }
  mg.save();
  mg.translate(size / 2, size / 2);
  mg.rotate(-face + Math.PI);
  mg.beginPath();
  mg.moveTo(0, -9);
  mg.lineTo(6, 7);
  mg.lineTo(0, 3);
  mg.lineTo(-6, 7);
  mg.closePath();
  mg.fillStyle = '#ffe27a';
  mg.strokeStyle = '#000';
  mg.lineWidth = 1.5;
  mg.fill();
  mg.stroke();
  mg.restore();
}
