import {TAU, bevel, shadeHex as shade, speckles, tone} from '../brushes.js';
import {letters, rivets, streaks, strokes} from './brushes.js';
import {SLAB} from './style.js';

/** The board over the car wash: "WASCHSTRASSE", blue on white, bubbles. */
export function washSign(atlas) {
  const b = atlas.place('signWash', 512, 128);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#1a3a7a', 6);
  bevel(atlas, x + 8, y + 8, w - 16, h - 16, '#f4f6f8', 4);
  speckles(atlas, [x + 12, y + 12, w - 24, h - 24], 30, 4, 12, ['#bfe4f4', '#e0f4ff'], 0.8);
  letters(atlas, 'WASCHSTRASSE', x + w / 2, y + h / 2 + 4, 58, '#1a4aa8', '#ffffff', w - 50, SLAB, 700);
  rivets(atlas, x + 10, y + 10, x + w - 10, y + 10, 10, 3);
  atlas.mask(b, false);
  atlas.done();
}

/** The programmes board at the entrance of the car wash. */
export function washMenu(atlas) {
  const b = atlas.place('washMenu', 128, 256);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#1a3a7a', 5);
  letters(atlas, 'WASCHEN', x + w / 2, y + 24, 20, '#ffffff', null, w - 16, SLAB, 700);
  const rows = [
    ['BASIS', '6s', '#4aa0e0'],
    ['GLANZ', '9s', '#3ac0a0'],
    ['SHINETEC', '14s', '#e0b030'],
    ['UNTERBODEN', '+2s', '#a0a8b0'],
  ];
  rows.forEach(([name, price, c], i) => {
    const ry = y + 48 + i * 48;
    bevel(atlas, x + 8, ry, w - 16, 40, c, 3);
    letters(atlas, name, x + w / 2, ry + 13, 13, '#ffffff', '#1a2a3a', w - 24, SLAB, 700);
    letters(atlas, price, x + w / 2, ry + 29, 15, '#ffffff', '#1a2a3a', w - 24, SLAB, 700);
  });
  bevel(atlas, x + 30, y + h - 50, w - 60, 30, '#2a2a2a', 3);
  atlas.g.fillStyle = '#7af0ff';
  atlas.g.fillRect(x + 36, y + h - 44, w - 72, 18);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Brush bristles: stripes of blue, teal and red foam strips, wet, to wrap
 * round the turning brushes.
 */
export function brushTile(atlas) {
  const b = atlas.place('brush', 128, 128);
  const [x, y, , h] = b;
  const cols = ['#2a6ad8', '#3ac0d0', '#d83a4a', '#2a6ad8', '#f0f0f0', '#3ac0d0', '#d83a4a', '#2a6ad8'];
  for (let i = 0; i < 16; i++) {
    const c = cols[i % cols.length];
    const g2 = atlas.g.createLinearGradient(x + i * 8, 0, x + i * 8 + 8, 0);
    g2.addColorStop(0, shade(c, 0.6));
    g2.addColorStop(0.5, shade(c, 1.15));
    g2.addColorStop(1, shade(c, 0.6));
    atlas.g.fillStyle = g2;
    atlas.g.fillRect(x + i * 8, y, 8, h);
  }
  strokes(atlas, b, 60, 20, 1.5, Math.PI / 2, ['rgba(255,255,255,0.8)'], 0.5);
  speckles(atlas, b, 40, 1.5, 4, ['#ffffff'], 0.6);
  atlas.mask(b, false);
  atlas.done();
}

/** Wet tiles inside the car wash, blue-white with a drain line. */
export function washTiles(atlas) {
  const b = atlas.place('washTiles', 128, 128);
  const [x, y] = b;
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      bevel(atlas, x + i * 16, y + j * 16, 16, 16, tone('#dfe8ee', 0.88 + atlas.r() * 0.15), 2);
    }
  }
  streaks(atlas, b, 8, '#7a8a90', 0.3);
  atlas.mask(b, false);
  atlas.done();
}

/** A sectional door, raised up into its box, seen as ribbed steel. */
export function rollDoor(atlas) {
  const b = atlas.place('rollDoor', 128, 128);
  const [x, y, w] = b;
  for (let j = 0; j < 8; j++) {
    bevel(atlas, x, y + j * 16, w, 16, '#c8ccd0', 3);
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Hazard stripes, yellow and black, for kerbs and guide rails. */
export function hazard(atlas) {
  const b = atlas.place('hazard', 128, 32);
  const [x, y, , h] = b;
  atlas.g.fillStyle = '#f0c020';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#1a1a1a';
  for (let i = -2; i < 10; i++) {
    atlas.g.beginPath();
    atlas.g.moveTo(x + i * 16, y + h);
    atlas.g.lineTo(x + i * 16 + 8, y + h);
    atlas.g.lineTo(x + i * 16 + 8 + h, y);
    atlas.g.lineTo(x + i * 16 + h, y);
    atlas.g.fill();
  }
  atlas.mask(b, false);
  atlas.done();
}

/**
 * The wall of the car wash: white panels with a blue wave along the foot
 * and bubbles rising, 2.9 m by 2.5 m.
 */
export function washWall(atlas) {
  const b = atlas.place('washWall', 256, 224);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#eef2f4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 40, 6, 20, ['#f8fafc', '#dfe6ea'], 0.3);
  const wave = (y0, c, a) => {
    atlas.g.fillStyle = c;
    atlas.g.globalAlpha = a;
    atlas.g.beginPath();
    atlas.g.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 8) {
      atlas.g.lineTo(x + px, y0 + Math.sin((px / w) * TAU) * 10);
    }
    atlas.g.lineTo(x + w, y + h);
    atlas.g.fill();
    atlas.g.globalAlpha = 1;
  };
  wave(y + h - 70, '#3a8ad8', 0.9);
  wave(y + h - 48, '#1a5ab0', 1);
  for (let i = 0; i < 14; i++) {
    const r = 4 + atlas.r() * 10;
    const cx = x + atlas.r() * w;
    const cy = y + h - 80 - atlas.r() * 110;
    atlas.g.strokeStyle = 'rgba(60,140,220,0.7)';
    atlas.g.lineWidth = 2.5;
    atlas.g.beginPath();
    atlas.g.arc(cx, cy, r, 0, TAU);
    atlas.g.stroke();
    atlas.g.fillStyle = 'rgba(255,255,255,0.8)';
    atlas.g.beginPath();
    atlas.g.arc(cx - r * 0.35, cy - r * 0.35, r * 0.25, 0, TAU);
    atlas.g.fill();
  }
  atlas.g.fillStyle = 'rgba(70,66,60,0.6)';
  atlas.g.fillRect(x + w - 3, y, 3, h);
  atlas.mask(b, false);
  atlas.done();
}
