import {shadeHex as shade, speckles, strokes} from '../brushes.js';

/** Wooden shingles to tint, in overlapping rows. */
export function shingles(atlas) {
  const b = atlas.place('shingle', 256, 256);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#2a1e16';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 9; i++) {
      const sx = x + i * 32 + (j % 2) * 16 + (atlas.r() - 0.5) * 4;
      const sy = y + j * 32;
      const base = shade('#d8d0c8', 0.8 + atlas.r() * 0.3);
      atlas.g.fillStyle = base;
      atlas.g.beginPath();
      atlas.g.roundRect(sx + 1, sy, 30, 36, [0, 0, 6, 6]);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(0,0,0,0.25)';
      atlas.g.fillRect(sx + 1, sy, 30, 6);
      atlas.g.fillStyle = 'rgba(255,255,255,0.25)';
      atlas.g.fillRect(sx + 3, sy + 28, 26, 3);
    }
  }
  strokes(atlas, b, 200, 10, 1, Math.PI / 2, ['#6a5a50', '#ffffff'], 0.25);
  atlas.mask([x, y, w, 256], true);
  atlas.done();
}

/** Stone slates in scales to tint, like the slate roofs of the village. */
export function slates(atlas) {
  const b = atlas.place('slate', 256, 256);
  const [x, y] = b;
  atlas.g.fillStyle = '#1e1c22';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 9; j++) {
    for (let i = -1; i < 9; i++) {
      const sx = x + i * 32 + (j % 2) * 16;
      const sy = y + j * 30 - 8;
      atlas.g.fillStyle = shade('#d0d0d8', 0.75 + atlas.r() * 0.35);
      atlas.g.beginPath();
      atlas.g.moveTo(sx, sy);
      atlas.g.lineTo(sx + 31, sy);
      atlas.g.lineTo(sx + 31, sy + 26);
      atlas.g.quadraticCurveTo(sx + 16, sy + 42, sx, sy + 26);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
      atlas.g.fillRect(sx + 4, sy + 4, 4, 18);
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Stitched hide to tint, as on the roofs of the Horde. */
export function hide(atlas) {
  const b = atlas.place('hide', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8dccc';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 220, 6, 24, ['#d8c8b4', '#f4ece0', '#e0d0bc'], 0.4);
  strokes(atlas, b, 60, 30, 2, 0.5, ['#b8a690', '#ffffff'], 0.3);
  const fade = atlas.g.createRadialGradient(x + 128, y + 128, 40, x + 128, y + 128, 190);
  fade.addColorStop(0, 'rgba(255,240,210,0.1)');
  fade.addColorStop(1, 'rgba(30,16,6,0.35)');
  atlas.g.fillStyle = fade;
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  // cross stitches down the left and along the top
  for (const [ax, ay, bx, by] of [
    [x + 10, y + 10, x + 10, y + h - 10],
    [x + 10, y + 10, x + w - 10, y + 10],
  ]) {
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = 10; d < len; d += 22) {
      const px = ax + ux * d;
      const py = ay + uy * d;
      for (const sg of [-1, 1]) {
        const ex = -uy * 8 + ux * 6 * sg;
        const ey = ux * 8 + uy * 6 * sg;
        atlas.g.strokeStyle = '#2a1a10';
        atlas.g.lineWidth = 4.5;
        atlas.g.beginPath();
        atlas.g.moveTo(px - ex, py - ey);
        atlas.g.lineTo(px + ex, py + ey);
        atlas.g.stroke();
        atlas.mk.strokeStyle = '#000';
        atlas.mk.lineWidth = 5;
        atlas.mk.beginPath();
        atlas.mk.moveTo(px - ex, py - ey);
        atlas.mk.lineTo(px + ex, py + ey);
        atlas.mk.stroke();
      }
    }
  }
  atlas.done();
}
