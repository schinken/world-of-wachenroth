import {TAU, bevel, shadeHex as shade, speckles, strokes} from '../brushes.js';
import {grain, letters, rivets} from './brushes.js';
import {goodsRow} from './goods.js';

/**
 * Light plaster to tint, mottled, darker towards the foot.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 */
function plasterIn(atlas, box) {
  const [, y, w, h] = box;
  const fill = atlas.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#f4ecdc');
  fill.addColorStop(0.7, '#e8dcc6');
  fill.addColorStop(1, '#cbb99c');
  atlas.g.fillStyle = fill;
  atlas.g.fillRect(...box);
  speckles(atlas, box, (w * h) / 300, 4, 16, ['#faf4e6', '#e0d2b8', '#efe4cc'], 0.35);
  strokes(atlas, box, (w * h) / 600, 14, 3, -0.3, ['#fbf6ea', '#d4c4a4'], 0.3);
  atlas.mask(box, true);
}

/** Plain plaster. */
export function plasterTile(atlas) {
  const b = atlas.place('plaster', 256, 256);
  plasterIn(atlas, b);
  atlas.done();
}

/**
 * A white-framed window, four panes, in plaster.
 * @param {!Object} atlas
 * @param {string} name
 * @param {boolean} kids Paper drawings and flowers stuck to the panes.
 */
export function whiteWindow(atlas, name, kids) {
  const b = atlas.place(name, 256, 256);
  const [x, y] = b;
  plasterIn(atlas, b);
  // a window 1.4 m wide from 0.9 m to 2.4 m in a bay 2.4 m by 3.2 m
  const wx = x + 50;
  const wy = y + 64;
  const ww = 156;
  const wh = 118;
  atlas.g.fillStyle = 'rgba(40,30,20,0.35)';
  atlas.g.fillRect(wx - 4, wy - 2, ww + 12, wh + 14);
  bevel(atlas, wx - 8, wy - 8, ww + 16, wh + 16, '#f4f4f0', 4);
  for (const [px, py, pw, ph] of [
    [wx, wy, ww / 2 - 4, wh],
    [wx + ww / 2 + 4, wy, ww / 2 - 4, wh],
  ]) {
    const grad = atlas.g.createLinearGradient(px, py, px + pw, py + ph);
    grad.addColorStop(0, '#6a8aa0');
    grad.addColorStop(1, '#1e2c3a');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px, py, pw, ph);
    // net curtains
    atlas.g.fillStyle = 'rgba(240,240,250,0.45)';
    atlas.g.fillRect(px, py + ph * 0.45, pw, ph * 0.55);
    atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
    atlas.g.beginPath();
    atlas.g.moveTo(px + 8, py + ph - 10);
    atlas.g.lineTo(px + pw * 0.5, py + 8);
    atlas.g.lineTo(px + pw * 0.7, py + 8);
    atlas.g.lineTo(px + 24, py + ph - 10);
    atlas.g.fill();
  }
  if (kids) {
    const colors = ['#e83a8a', '#f0c020', '#3aa0e0', '#3ac04a', '#e8602a'];
    for (let i = 0; i < 5; i++) {
      const px = wx + 10 + atlas.r() * (ww - 50);
      const py = wy + 10 + atlas.r() * (wh * 0.4);
      atlas.g.fillStyle = '#fffaf0';
      atlas.g.fillRect(px, py, 34, 28);
      speckles(atlas, [px + 4, py + 4, 26, 20], 6, 2, 6, colors, 0.9);
    }
    // a paper flower
    for (let k = 0; k < 6; k++) {
      atlas.g.fillStyle = colors[k % 5];
      atlas.g.beginPath();
      atlas.g.arc(wx + ww - 30 + Math.cos(k) * 12, wy + wh - 40 + Math.sin(k) * 12, 9, 0, TAU);
      atlas.g.fill();
    }
  }
  // sill
  bevel(atlas, wx - 14, wy + wh + 6, ww + 28, 12, '#d8d8d0', 3);
  atlas.mask([wx - 14, wy - 8, ww + 28, wh + 28], false);
  atlas.done();
}

/** A glass door, white frame, in plaster. */
export function glassDoor(atlas) {
  const b = atlas.place('doorGlass', 256, 256);
  const [x, y] = b;
  plasterIn(atlas, b);
  bevel(atlas, x + 40, y + 72, 176, 184, '#f0f0ec', 5);
  for (const px of [x + 52, x + 132]) {
    const grad = atlas.g.createLinearGradient(px, y + 84, px + 72, y + 256);
    grad.addColorStop(0, '#7a9ab0');
    grad.addColorStop(1, '#22303e');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px, y + 84, 72, 172);
    atlas.g.fillStyle = '#c0c0b8';
    atlas.g.fillRect(px + (px > x + 100 ? 6 : 58), y + 160, 8, 36);
  }
  atlas.mask([x + 40, y + 72, 176, 184], false);
  atlas.done();
}

/**
 * A timber frame: dark oak posts, braces and a window or not, over plaster
 * to tint, like the houses of the village.
 * @param {!Object} atlas
 * @param {string} name
 * @param {boolean} win
 */
export function timberBay(atlas, name, win) {
  const b = atlas.place(name, 256, 256);
  const [x, y, w, h] = b;
  plasterIn(atlas, b);
  const oak = '#4f3019';
  const beam = (x0, y0, x1, y1, t) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    atlas.g.save();
    atlas.g.translate(x0, y0);
    atlas.g.rotate(Math.atan2(y1 - y0, x1 - x0));
    atlas.g.fillStyle = 'rgba(30,18,8,0.35)';
    atlas.g.fillRect(-2, t / 2 - 2, len + 4, 7);
    grain(atlas, [0, -t / 2, len, t], oak);
    atlas.g.restore();
    atlas.mk.save();
    atlas.mk.translate(x0, y0);
    atlas.mk.rotate(Math.atan2(y1 - y0, x1 - x0));
    atlas.mk.fillStyle = '#000';
    atlas.mk.fillRect(-1, -t / 2 - 1, len + 2, t + 2);
    atlas.mk.restore();
  };
  if (win) {
    const wx = x + 64;
    const wy = y + 70;
    bevel(atlas, wx - 10, wy - 10, 148, 128, '#5a3a20', 6);
    const grad = atlas.g.createLinearGradient(wx, wy, wx + 128, wy + 108);
    grad.addColorStop(0, '#3a4c5c');
    grad.addColorStop(1, '#141c26');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(wx, wy, 128, 108);
    const warm = atlas.g.createRadialGradient(wx + 64, wy + 100, 4, wx + 64, wy + 100, 90);
    warm.addColorStop(0, 'rgba(220,140,50,0.5)');
    warm.addColorStop(1, 'rgba(220,140,50,0)');
    atlas.g.fillStyle = warm;
    atlas.g.fillRect(wx, wy, 128, 108);
    atlas.g.fillStyle = '#4f3019';
    atlas.g.fillRect(wx + 60, wy, 8, 108);
    atlas.g.fillRect(wx, wy + 50, 128, 8);
    atlas.mask([wx - 10, wy - 10, 148, 128], false);
    beam(x + 20, y + h - 60, x + 54, y + h - 20, 16);
    beam(x + w - 20, y + h - 60, x + w - 54, y + h - 20, 16);
  } else {
    beam(x + 20, y + h - 20, x + w - 20, y + 20, 22);
    beam(x + 20, y + 20, x + w - 20, y + h - 20, 22);
  }
  beam(x, y + 12, x + w, y + 12, 24);
  beam(x, y + h - 12, x + w, y + h - 12, 24);
  beam(x + 12, y, x + 12, y + h, 24);
  beam(x + w - 12, y, x + w - 12, y + h, 24);
  atlas.done();
}

/** A shop window full of goods in a dark wooden frame. */
export function shopWindow(atlas) {
  // as tall as a bay of the shop floor, 2.6 m by 3.6 m
  const b = atlas.place('shopWin', 256, 352);
  const [x, y, w, h] = b;
  grain(atlas, [x, y, w, h], '#5a3a20');
  const gx = x + 14;
  const gy = y + 40;
  const gw = w - 28;
  const gh = h - 96;
  atlas.g.fillStyle = '#241a14';
  atlas.g.fillRect(gx, gy, gw, gh);
  // shelves of goods behind the glass, warm light
  const warm = atlas.g.createRadialGradient(gx + gw / 2, gy + gh / 2, 10, gx + gw / 2, gy + gh / 2, gw * 0.6);
  warm.addColorStop(0, 'rgba(255,190,110,0.55)');
  warm.addColorStop(1, 'rgba(120,70,30,0.2)');
  atlas.g.fillStyle = warm;
  atlas.g.fillRect(gx, gy, gw, gh);
  for (const [row, kind] of [
    [0, 'jars'],
    [1, 'bottles'],
    [2, 'boxes'],
    [3, 'fruit'],
  ]) {
    const sy = gy + 52 + row * 54;
    atlas.g.fillStyle = '#6a4a2a';
    atlas.g.fillRect(gx, sy, gw, 7);
    goodsRow(atlas, gx + 4, sy, gw - 8, kind);
  }
  // reflections and mullion
  atlas.g.fillStyle = 'rgba(255,255,255,0.18)';
  atlas.g.beginPath();
  atlas.g.moveTo(gx + 20, gy + gh);
  atlas.g.lineTo(gx + 120, gy);
  atlas.g.lineTo(gx + 150, gy);
  atlas.g.lineTo(gx + 50, gy + gh);
  atlas.g.fill();
  bevel(atlas, x + 8, y + h - 56, w - 16, 26, '#6a4a2a', 4);
  rivets(atlas, x + 10, y + 10, x + w - 10, y + 10, 10, 4);
  atlas.mask(b, false);
  atlas.done();
}

/** A shop door: two glass leaves in dark wood, an iron handle. */
export function shopDoor(atlas) {
  const b = atlas.place('shopDoor', 256, 352);
  const [x, y, w, h] = b;
  grain(atlas, [x, y, w, h], '#5a3a20');
  for (const px of [x + 22, x + 132]) {
    atlas.g.fillStyle = '#1e1812';
    atlas.g.fillRect(px, y + 96, 102, h - 96);
    const warm = atlas.g.createLinearGradient(0, y + 96, 0, y + h);
    warm.addColorStop(0, 'rgba(255,200,120,0.25)');
    warm.addColorStop(1, 'rgba(255,170,80,0.55)');
    atlas.g.fillStyle = warm;
    atlas.g.fillRect(px, y + 96, 102, h - 96);
    atlas.g.fillStyle = 'rgba(255,255,255,0.15)';
    atlas.g.fillRect(px + 10, y + 104, 18, h - 114);
    atlas.g.fillStyle = '#c0a060';
    atlas.g.fillRect(px + (px > x + 100 ? 8 : 86), y + 210, 8, 50);
  }
  // opening hours plate: open day and night
  atlas.g.fillStyle = '#1f4fa8';
  atlas.g.beginPath();
  atlas.g.arc(x + 74, y + 160, 30, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#f2d23e';
  atlas.g.beginPath();
  atlas.g.arc(x + 74, y + 160, 25, 0, TAU);
  atlas.g.fill();
  letters(atlas, '24', x + 74, y + 162, 30, '#1f4fa8', '#f8f0c0');
  atlas.mask(b, false);
  atlas.done();
}

/** High windows of a sports hall: a band of panes under the eaves. */
export function hallWindow(atlas) {
  const b = atlas.place('hallWin', 256, 128);
  const [x, y, w, h] = b;
  grain(atlas, [x, y, w, h], '#4f3019');
  for (let i = 0; i < 3; i++) {
    const px = x + 12 + i * 82;
    const grad = atlas.g.createLinearGradient(px, y + 14, px + 70, y + h - 14);
    grad.addColorStop(0, '#a8c0cc');
    grad.addColorStop(1, '#2a3a48');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px, y + 14, 70, h - 28);
    atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
    atlas.g.fillRect(px + 8, y + 18, 10, h - 36);
  }
  rivets(atlas, x + 8, y + 7, x + w - 8, y + 7, 8, 3);
  atlas.mask(b, false);
  atlas.done();
}

/** Rough stone plinth: big rounded stones in dark mortar, to tint. */
export function stones(atlas) {
  const b = atlas.place('stone', 256, 128);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#3a3634';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 3; j++) {
    for (let px = x - 20 + (j % 2) * 30; px < x + w; px += 58 + atlas.r() * 14) {
      const py = y + 4 + j * 42;
      atlas.g.fillStyle = shade('#c8c0b8', 0.85 + atlas.r() * 0.25);
      atlas.g.beginPath();
      atlas.g.roundRect(px + 3, py + 3, 52, 36, 14);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(255,255,255,0.25)';
      atlas.g.beginPath();
      atlas.g.roundRect(px + 8, py + 6, 30, 10, 5);
      atlas.g.fill();
    }
  }
  atlas.mask(b, true);
  atlas.done();
}
