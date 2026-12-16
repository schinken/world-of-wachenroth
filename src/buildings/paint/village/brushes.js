import {TAU, shadeHex as shade} from '../brushes.js';

// Cinzel, the font of the game's titles, if it loads in time.
export const FONT = await Promise.race([
  document.fonts.load('800 64px Cinzel').then(f => (f.length ? 'Cinzel' : 'Georgia')),
  new Promise(done => setTimeout(() => done('Georgia'), 2500)),
]).catch(() => 'Georgia');

/**
 * Round rivets in a row.
 * @param {!Object} atlas
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 */
export function rivets(atlas, x0, y0, x1, y1, n, size) {
  const {g} = atlas;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.7)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = '#56585e';
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(235,235,230,0.85)';
    g.beginPath();
    g.arc(x - size * 0.35, y - size * 0.35, size * 0.38, 0, TAU);
    g.fill();
  }
}

/**
 * Lettering with a dark outline and a soft drop shadow.
 * @param {!Object} atlas
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {string} line
 * @param {number=} maxW
 * @param {string=} face
 */
export function letters(atlas, text, x, y, size, fill, line, maxW = 9999, face = FONT) {
  const {g} = atlas;
  g.font = `800 ${size}px ${face}, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = g.measureText(text).width;
  g.save();
  g.translate(x, y);
  if (w > maxW) {
    g.scale(maxW / w, 1);
  }
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillText(text, 3, 4);
  g.lineWidth = size * 0.14;
  g.strokeStyle = line;
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * Wood grain along x over a box, with a bevel.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {string} base
 */
export function grain(atlas, box, base) {
  const {g, r} = atlas;
  const [x, y, w, h] = box;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < h / 3; i++) {
    const yy = y + r() * h;
    g.strokeStyle = shade(base, r() < 0.5 ? 0.7 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, yy);
    for (let xx = 0; xx <= w; xx += 16) {
      g.lineTo(x + xx, yy + Math.sin(xx * 0.03 + i) * 1.5);
    }
    g.stroke();
  }
  const lit = g.createLinearGradient(0, y, 0, y + h);
  lit.addColorStop(0, shade(base, 1.5, 0.6));
  lit.addColorStop(0.2, shade(base, 1, 0));
  lit.addColorStop(0.8, shade(base, 1, 0));
  lit.addColorStop(1, shade(base, 0.35, 0.8));
  g.fillStyle = lit;
  g.fillRect(x, y, w, h);
}
