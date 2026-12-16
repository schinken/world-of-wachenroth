import {shadeHex as shade, speckles} from '../brushes.js';
import {bevel, rivets, streaks} from './brushes.js';

/** Corrugated fibre cement to tint: ribs down the slope, laps, moss, lichen, rust from the hooks. */
export function roofFibre(atlas) {
  const b = atlas.place('roofFc', 512, 512, true);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = atlas.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#8e8e8a');
    grad.addColorStop(0.35, '#e6e6e0');
    grad.addColorStop(0.55, '#d0d0ca');
    grad.addColorStop(1, '#8a8a86');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i, y, 16, h);
  }
  // sheets: each a little lighter or darker, laps across
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      atlas.g.fillStyle = atlas.r() < 0.5 ? `rgba(255,255,255,${atlas.r() * 0.12})` : `rgba(40,40,36,${atlas.r() * 0.14})`;
      atlas.g.fillRect(x + col * 128, y + row * 128, 128, 128);
    }
    atlas.g.fillStyle = 'rgba(20,20,20,0.45)';
    atlas.g.fillRect(x, y + row * 128 + 122, w, 6);
    atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
    atlas.g.fillRect(x, y + row * 128 + 119, w, 3);
    rivets(atlas, x + 8, y + row * 128 + 112, x + w - 8, y + row * 128 + 112, 16, 2.4, '#6a6a66');
  }
  // lichen, moss in the laps, dark rain tracks
  speckles(atlas, b, 140, 2, 9, ['#c8c070', '#a8a860', '#e0d890'], 0.35);
  speckles(atlas, b, 60, 4, 18, ['#5a6a34', '#4a5a2c', '#6a6a3a'], 0.28);
  streaks(atlas, b, 30, '#4a4a44', 0.25, 6);
  streaks(atlas, b, 8, '#8a4a20', 0.35, 4);
  atlas.done();
}

/** A white membrane roof to tint: welded seams, ponding stains, patches. */
export function roofMembrane(atlas) {
  const b = atlas.place('roofMem', 256, 256, true);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f2f2ee';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 90, 8, 40, ['#e6e6e0', '#fafaf8', '#dcdcd4'], 0.35);
  for (let i = 0; i < w; i += 64) {
    atlas.g.fillStyle = 'rgba(120,120,110,0.35)';
    atlas.g.fillRect(x + i, y, 3, h);
    atlas.g.fillStyle = 'rgba(255,255,255,0.6)';
    atlas.g.fillRect(x + i + 3, y, 2, h);
  }
  speckles(atlas, b, 5, 14, 36, ['#b8b4a4', '#a8a490'], 0.22);
  // a patch, its edges sealed
  atlas.g.fillStyle = 'rgba(210,210,200,0.8)';
  atlas.g.fillRect(x + 150, y + 60, 50, 40);
  atlas.g.strokeStyle = 'rgba(100,100,90,0.5)';
  atlas.g.lineWidth = 2;
  atlas.g.strokeRect(x + 150, y + 60, 50, 40);
  atlas.done();
}

/** Wired glass in iron glazing bars, greenish, for lanterns and roof lights. */
export function glazing(atlas) {
  const b = atlas.place('glazing', 256, 256, false);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#c8dcd4');
  grad.addColorStop(0.5, '#7a9a94');
  grad.addColorStop(1, '#a4bcb4');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  // the wire mesh
  atlas.g.strokeStyle = 'rgba(40,60,60,0.25)';
  atlas.g.lineWidth = 1;
  for (let i = 0; i < w; i += 8) {
    atlas.g.beginPath();
    atlas.g.moveTo(x + i, y);
    atlas.g.lineTo(x + i, y + h);
    atlas.g.moveTo(x, y + i);
    atlas.g.lineTo(x + w, y + i);
    atlas.g.stroke();
  }
  speckles(atlas, b, 30, 6, 24, ['#e8f4f0', '#5a706c'], 0.25);
  speckles(atlas, b, 16, 4, 14, ['#6a6a50', '#8a8a60'], 0.3);
  for (let i = 0; i <= w; i += 64) {
    bevel(atlas, x + i - 5, y, 10, h, '#4a4c52', 2);
  }
  bevel(atlas, x, y, w, 8, '#4a4c52', 2);
  bevel(atlas, x, y + h - 8, w, 8, '#4a4c52', 2);
  atlas.done();
}

/** A roof light seen from above: a milky dome in a frame. */
export function roofLight(atlas) {
  const b = atlas.place('roofLight', 128, 128, false);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#8a8c90', 6);
  const grad = atlas.g.createRadialGradient(x + 48, y + 42, 4, x + 64, y + 64, 64);
  grad.addColorStop(0, '#dfe8e8');
  grad.addColorStop(0.35, '#7a9098');
  grad.addColorStop(1, '#3a4a54');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x + 12, y + 12, w - 24, h - 24);
  speckles(atlas, [x + 12, y + 12, w - 24, h - 24], 10, 4, 12, ['#9a9a80'], 0.25);
  atlas.done();
}

/** Gravel on a flat roof to tint. */
export function roofGravel(atlas) {
  const b = atlas.place('gravel', 256, 256, true);
  atlas.g.fillStyle = '#b8b0a2';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 1600, 1, 3.2, ['#8a8274', '#d8d0c0', '#a09684', '#6a6258', '#e8e0d0'], 0.8);
  speckles(atlas, b, 30, 8, 24, ['#6a7a3a', '#5a5040'], 0.15);
  atlas.done();
}

/** Red clay tiles to tint, in rows with dark gaps and a little moss. */
export function clayTiles(atlas) {
  const b = atlas.place('tiles', 256, 256, true);
  const [x, y] = b;
  atlas.g.fillStyle = '#c8b4a8';
  atlas.g.fillRect(...b);
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i < 8; i++) {
      const tx = x + i * 32 + (row % 2) * 16;
      const ty = y + row * 32;
      const f = 0.86 + atlas.r() * 0.22;
      const grad = atlas.g.createLinearGradient(tx, 0, tx + 32, 0);
      grad.addColorStop(0, shade('#e4d4c8', f * 0.8));
      grad.addColorStop(0.45, shade('#f4ece4', f));
      grad.addColorStop(1, shade('#c8b4a8', f * 0.75));
      atlas.g.fillStyle = grad;
      atlas.g.beginPath();
      atlas.g.moveTo(tx + 1, ty);
      atlas.g.lineTo(tx + 31, ty);
      atlas.g.lineTo(tx + 31, ty + 26);
      atlas.g.quadraticCurveTo(tx + 16, ty + 33, tx + 1, ty + 26);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(40,20,10,0.35)';
      atlas.g.fillRect(tx, ty + 26, 32, 3);
    }
  }
  speckles(atlas, b, 26, 3, 10, ['#5a6a34', '#7a7a4a'], 0.25);
  atlas.done();
}
