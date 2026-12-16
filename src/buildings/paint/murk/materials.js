import {TAU, bevel, shadeHex as shade, speckles, tone} from '../brushes.js';
import {grain, letters, rivets, strokes} from './brushes.js';
import {logoDisc} from './signs.js';
import {SLAB, TEAL} from './style.js';

/** Flat colours to tint, dark, glowing white, brass and iron. */
export function flats(atlas) {
  let b = atlas.place('white', 64, 64);
  atlas.g.fillStyle = '#f4f4f2';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 3, 8, ['#e6e6e4', '#ffffff'], 0.5);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('dark', 64, 64);
  atlas.g.fillStyle = '#17130f';
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('brass', 64, 64);
  const grad = atlas.g.createLinearGradient(b[0], b[1], b[0], b[1] + 64);
  grad.addColorStop(0, '#f4d27a');
  grad.addColorStop(0.5, '#b8862c');
  grad.addColorStop(1, '#6a4612');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  strokes(atlas, b, 20, 20, 2, 0, ['#ffe8a0', '#8a5a1a'], 0.4);
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('iron', 64, 64);
  atlas.g.fillStyle = '#4a4c52';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 2, 8, ['#5e6066', '#3a3a3e', '#6a5040'], 0.4);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('chrome', 64, 64);
  const ch = atlas.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1]);
  ch.addColorStop(0, '#8a9096');
  ch.addColorStop(0.35, '#eef2f4');
  ch.addColorStop(0.6, '#a8b0b6');
  ch.addColorStop(1, '#5a6066');
  atlas.g.fillStyle = ch;
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('rubber', 64, 64);
  atlas.g.fillStyle = '#26282a';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 10, 30, 2, 0, ['#3a3c40'], 0.5);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Wood: light and dark planks along x, one dark woodwork tile.
 */
export function woods(atlas) {
  for (const [name, base] of [
    ['wood', '#8a5a34'],
    ['woodDark', '#4a2e1c'],
    ['woodLight', '#c09060'],
  ]) {
    const b = atlas.place(name, 128, 64);
    grain(atlas, b, base);
    atlas.mask(b, false);
    atlas.done();
  }
  const b = atlas.place('planks', 256, 256);
  const [x, y] = b;
  for (let j = 0; j < 8; j++) {
    grain(atlas, [x, y + j * 32, 256, 32], tone('#b08a5e', 0.85 + atlas.r() * 0.25));
    atlas.g.fillStyle = 'rgba(30,18,8,0.55)';
    atlas.g.fillRect(x, y + j * 32, 256, 2);
    const cut = x + ((j * 97) % 256);
    atlas.g.fillRect(cut, y + j * 32, 2, 32);
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Grey stone for plinths and kerbs, granite-like. */
export function stones(atlas) {
  let b = atlas.place('plinth', 256, 64);
  let [x, y, w, h] = b;
  atlas.g.fillStyle = '#7a7a78';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    bevel(atlas, x + i * 64 + 1, y + 1, 62, h - 2, tone('#8a8884', 0.85 + atlas.r() * 0.25), 4);
  }
  speckles(atlas, b, 120, 1, 3, ['#5a5a58', '#a8a6a0', '#c8c4bc'], 0.6);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('kerb', 128, 32);
  [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#b8b6b0', 4);
  speckles(atlas, b, 80, 1, 2.5, ['#8a8884', '#dcdad4'], 0.6);
  atlas.g.fillStyle = 'rgba(40,40,40,0.5)';
  atlas.g.fillRect(x + 63, y, 2, h);
  atlas.mask(b, true);
  atlas.done();
}

/**
 * Cloth to tint for tabards, robes and dresses on the mannequins, with an
 * embroidered hem in gold.
 */
export function cloth(atlas) {
  const b = atlas.place('cloth', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f0ece4';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 40, 40, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.4);
  atlas.mask(b, true);
  atlas.g.fillStyle = '#c8a040';
  atlas.g.fillRect(x, y + h - 14, w, 8);
  atlas.mask([x, y + h - 14, w, 8], false);
  atlas.done();
}

/** Lederhosen leather with stitching, kept brown. */
export function leather(atlas) {
  const b = atlas.place('leather', 128, 128);
  atlas.g.fillStyle = '#6a4222';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 6, 16, ['#7a5230', '#5a3418'], 0.4);
  atlas.g.strokeStyle = '#e8d8b0';
  atlas.g.setLineDash([4, 4]);
  atlas.g.lineWidth = 2;
  atlas.g.strokeRect(b[0] + 10, b[1] + 10, 108, 108);
  atlas.g.setLineDash([]);
  atlas.g.fillStyle = '#f2ece0';
  atlas.g.beginPath();
  atlas.g.arc(b[0] + 64, b[1] + 50, 10, 0, TAU);
  atlas.g.fill();
  atlas.mask(b, false);
  atlas.done();
}

/** Mail for armour stands: rings on dark steel, to tint. */
export function mail(atlas) {
  const b = atlas.place('mail', 128, 128);
  const [x, y] = b;
  atlas.g.fillStyle = '#3a3c42';
  atlas.g.fillRect(...b);
  atlas.g.strokeStyle = '#b8bcc4';
  atlas.g.lineWidth = 2;
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      atlas.g.beginPath();
      atlas.g.arc(x + i * 8 + (j % 2) * 4, y + j * 8, 3.4, 0, TAU);
      atlas.g.stroke();
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/**
 * A rug: deep red with a gold border and a teal lozenge, 2.5 m square,
 * kept in its colours.
 */
export function rugTile(atlas) {
  const b = atlas.place('rug', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#7a1a1a';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 200, 10, 2, 0, ['#8a2020', '#6a1414'], 0.5);
  atlas.g.strokeStyle = '#d8a840';
  atlas.g.lineWidth = 10;
  atlas.g.strokeRect(x + 14, y + 14, w - 28, h - 28);
  atlas.g.lineWidth = 3;
  atlas.g.strokeRect(x + 30, y + 30, w - 60, h - 60);
  atlas.g.fillStyle = shade(TEAL, 0.8);
  atlas.g.beginPath();
  atlas.g.moveTo(x + w / 2, y + 60);
  atlas.g.lineTo(x + w - 60, y + h / 2);
  atlas.g.lineTo(x + w / 2, y + h - 60);
  atlas.g.lineTo(x + 60, y + h / 2);
  atlas.g.fill();
  atlas.g.fillStyle = '#d8a840';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + h / 2, 18, 0, TAU);
  atlas.g.fill();
  for (let i = 0; i < 12; i++) {
    atlas.g.fillRect(x + 8 + i * 21, y + 4, 4, 8);
    atlas.g.fillRect(x + 8 + i * 21, y + h - 12, 4, 8);
  }
  atlas.mask(b, false);
  atlas.done();
}

/** A wooden crate with iron corners, for the toy chest. */
export function crate(atlas) {
  const b = atlas.place('crate', 128, 128);
  const [x, y, w, h] = b;
  for (let j = 0; j < 4; j++) {
    grain(atlas, [x, y + j * 32, w, 32], tone('#a07040', 0.9 + atlas.r() * 0.2));
    atlas.g.fillStyle = 'rgba(30,18,8,0.5)';
    atlas.g.fillRect(x, y + j * 32, w, 2);
  }
  for (const [cx, cy] of [
    [x, y],
    [x + w - 22, y],
    [x, y + h - 22],
    [x + w - 22, y + h - 22],
  ]) {
    bevel(atlas, cx, cy, 22, 22, '#4a4a50', 3);
    rivets(atlas, cx + 11, cy + 11, cx + 11, cy + 11, 1, 3);
  }
  atlas.mask(b, false);
  atlas.done();
}

/**
 * The hanging sign of the house: a board in an iron frame with a teal
 * tunic and the name, both faces.
 */
export function hangSign(atlas) {
  const b = atlas.place('hangSign', 256, 192);
  const [x, y, w, h] = b;
  grain(atlas, [x, y, w, h], '#7a4a26');
  bevel(atlas, x, y, w, h, '#2a2420', 8);
  grain(atlas, [x + 10, y + 10, w - 20, h - 20], '#8a5a30');
  rivets(atlas, x + 6, y + 6, x + w - 6, y + 6, 6, 3.5, '#c8a040');
  rivets(atlas, x + 6, y + h - 6, x + w - 6, y + h - 6, 6, 3.5, '#c8a040');
  // a tunic in teal with gold trim
  const cx = x + w / 2;
  const cy = y + 84;
  atlas.g.fillStyle = TEAL;
  atlas.g.beginPath();
  atlas.g.moveTo(cx - 30, cy - 44);
  atlas.g.lineTo(cx - 12, cy - 50);
  atlas.g.quadraticCurveTo(cx, cy - 40, cx + 12, cy - 50);
  atlas.g.lineTo(cx + 30, cy - 44);
  atlas.g.lineTo(cx + 52, cy - 16);
  atlas.g.lineTo(cx + 38, cy - 6);
  atlas.g.lineTo(cx + 28, cy - 18);
  atlas.g.lineTo(cx + 28, cy + 44);
  atlas.g.lineTo(cx - 28, cy + 44);
  atlas.g.lineTo(cx - 28, cy - 18);
  atlas.g.lineTo(cx - 38, cy - 6);
  atlas.g.lineTo(cx - 52, cy - 16);
  atlas.g.closePath();
  atlas.g.fill();
  atlas.g.strokeStyle = '#e8c050';
  atlas.g.lineWidth = 4;
  atlas.g.stroke();
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.beginPath();
  atlas.g.arc(cx, cy + 6, 14, 0, TAU);
  atlas.g.fill();
  logoDisc(atlas, cx, cy + 6, 12);
  letters(atlas, 'MURK', cx, y + h - 30, 34, '#f4e6c0', '#2a1408', w - 40, SLAB, 700);
  atlas.mask(b, false);
  atlas.done();
}

/** A warm glowing panel for lamps and lit windows. */
export function glow(atlas) {
  const b = atlas.place('glow', 64, 64);
  const g2 = atlas.g.createRadialGradient(b[0] + 32, b[1] + 32, 2, b[0] + 32, b[1] + 32, 40);
  g2.addColorStop(0, '#fff8e0');
  g2.addColorStop(1, '#ffc060');
  atlas.g.fillStyle = g2;
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  atlas.done();
}
