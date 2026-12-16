import {TAU, bevel, strokes} from '../brushes.js';
import {FONT, grain, letters, rivets} from './brushes.js';

/** Röckelein's sign: a blue square with a red R, white letters below. */
export function logoR(atlas) {
  const b = atlas.place('logoR', 256, 256);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#f2f2ee', 6);
  bevel(atlas, x + 28, y + 18, 200, 160, '#2a58a8', 6);
  // the R: white field, red letter
  atlas.g.fillStyle = '#ffffff';
  atlas.g.fillRect(x + 58, y + 34, 140, 128);
  letters(atlas, 'R', x + 128, y + 102, 150, '#d42a1c', '#7a1008', 999, 'Georgia');
  bevel(atlas, x + 14, y + 192, 228, 50, '#2a58a8', 4);
  letters(atlas, 'RÖCKELEIN', x + 128, y + 218, 34, '#ffffff', '#102a5a', 210);
  rivets(atlas, x + 12, y + 10, x + w - 12, y + 10, 6, 4);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A long board with lettering.
 * @param {!Object} atlas
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {string} text
 * @param {string} plate
 * @param {string} ink
 * @param {string} line
 * @param {boolean} wood A board of planks with iron corners, else a plate.
 */
export function board(atlas, name, w, h, text, plate, ink, line, wood) {
  const b = atlas.place(name, w, h);
  const [x, y] = b;
  if (wood) {
    for (let j = 0; j < h; j += h / 2) {
      grain(atlas, [x, y + j, w, h / 2], plate);
    }
    for (const [cx, cy] of [
      [x, y],
      [x + w - 40, y],
      [x, y + h - 40],
      [x + w - 40, y + h - 40],
    ]) {
      atlas.g.fillStyle = '#3a3638';
      atlas.g.fillRect(cx, cy, 40, 40);
      rivets(atlas, cx + 20, cy + 20, cx + 20, cy + 20, 1, 6);
    }
  } else {
    bevel(atlas, x, y, w, h, '#1a1c22', 6);
    bevel(atlas, x + 8, y + 8, w - 16, h - 16, plate, 5);
    rivets(atlas, x + 4, y + 4, x + w - 4, y + 4, Math.round(w / 64), 3);
    rivets(atlas, x + 4, y + h - 4, x + w - 4, y + h - 4, Math.round(w / 64), 3);
  }
  letters(atlas, text, x + w / 2, y + h / 2 + 4, h * 0.56, ink, line, w - 70);
  atlas.mask(b, false);
  atlas.done();
}

/** "Villa Kunterbunt" in bright letters of every colour on a white board. */
export function kigaSign(atlas) {
  const b = atlas.place('signKiga', 1024, 128);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#f6f0e0', 5);
  const text = 'VILLA KUNTERBUNT';
  const colors = ['#e83a8a', '#f0a020', '#3aa0e0', '#e8d020', '#8a3ad0', '#3ac04a', '#e8402a'];
  atlas.g.font = `800 92px ${FONT}, Georgia, serif`;
  const total = atlas.g.measureText(text).width;
  const k = Math.min(1, (w - 60) / total);
  let at = x + (w - total * k) / 2;
  [...text].forEach((ch, i) => {
    const cw = atlas.g.measureText(ch).width * k;
    if (ch !== ' ') {
      letters(atlas, ch, at + cw / 2, y + h / 2 + 4 + (i % 2 ? -5 : 5), 92 * k, colors[i % colors.length], '#3a2a1a');
    }
    at += cw;
    atlas.g.font = `800 92px ${FONT}, Georgia, serif`;
  });
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A banner: cloth to tint with an emblem kept in its colour.
 * @param {!Object} atlas
 * @param {string} name
 * @param {string} emblem 'R', 'cart' or 'sun'.
 */
export function banner(atlas, name, emblem) {
  const b = atlas.place(name, 128, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f0ece4';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 50, 50, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.35);
  atlas.mask(b, true);
  atlas.g.fillStyle = '#c8a040';
  atlas.g.fillRect(x, y, w, 14);
  atlas.g.fillRect(x, y + h - 14, w, 14);
  atlas.mask([x, y, w, 14], false);
  atlas.mask([x, y + h - 14, w, 14], false);
  const cx = x + w / 2;
  const cy = y + h * 0.42;
  atlas.g.fillStyle = '#1a1410';
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 44, 0, TAU);
  atlas.g.fill();
  switch (emblem) {
    case 'R':
      atlas.g.fillStyle = '#ffffff';
      atlas.g.beginPath();
      atlas.g.arc(cx, cy, 38, 0, TAU);
      atlas.g.fill();
      letters(atlas, 'R', cx, cy + 4, 62, '#d42a1c', '#5a0a04', 99, 'Georgia');
      break;
    case 'cart':
      atlas.g.fillStyle = '#f2d23e';
      atlas.g.beginPath();
      atlas.g.arc(cx, cy, 38, 0, TAU);
      atlas.g.fill();
      letters(atlas, '24', cx, cy + 3, 44, '#1f4fa8', '#f8f0c0');
      break;
    default:
      atlas.g.fillStyle = '#e8b030';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        atlas.g.beginPath();
        atlas.g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
        atlas.g.lineTo(cx + Math.cos(a + 0.2) * 36, cy + Math.sin(a + 0.2) * 36);
        atlas.g.lineTo(cx + Math.cos(a - 0.2) * 36, cy + Math.sin(a - 0.2) * 36);
        atlas.g.fill();
      }
      atlas.g.beginPath();
      atlas.g.arc(cx, cy, 20, 0, TAU);
      atlas.g.fill();
  }
  atlas.mask([cx - 46, cy - 46, 92, 92], false);
  // a ragged foot
  atlas.g.fillStyle = '#000';
  atlas.done();
}
