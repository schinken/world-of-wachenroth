import {TAU, dabs, shade} from '../brushes.js';
import {crack, strokes} from './brushes.js';
import {grain} from './timber.js';

/**
 * Leather: mottled, wrinkled, with scars, lighter in the middle.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {string} base
 * @param {boolean|string} stitch Whether to stitch round the edge, or 'half' for two sides.
 * @param {string=} pattern 'plain', 'stripes', 'spots' or 'fur'.
 */
export function hidePiece(s, box, base, stitch, pattern = 'plain') {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 250, 6, 22, [shade(base, 0.85), shade(base, 1.12), shade(base, 0.95)], 0.35);
  switch (pattern) {
    case 'stripes':
      for (let k = 0; k < 6; k++) {
        const sx = x + r() * w;
        g.strokeStyle = shade(base, 0.45, 0.6);
        g.lineWidth = 8 + r() * 10;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(sx, y - 10);
        g.bezierCurveTo(sx + 30, y + h * 0.3, sx - 30, y + h * 0.6, sx + 10, y + h + 10);
        g.stroke();
      }
      break;
    case 'spots':
      dabs(s, box, (w * h) / 1800, 6, 14, [shade(base, 0.45), shade(base, 0.55)], 0.6);
      break;
    case 'fur':
      strokes(s, box, (w * h) / 40, 10, 2, 1.3, [shade(base, 0.7), shade(base, 1.25), shade(base, 0.9)], 0.5);
      break;
  }
  // wrinkles
  strokes(s, box, (w * h) / 900, 30, 2, r() * 3, [shade(base, 0.65), shade(base, 1.3)], 0.35);
  for (let i = 0; i < 2; i++) {
    crack(s, x + r() * w, y + r() * h, 30, r() * TAU, shade(base, 0.55, 0.5));
  }
  // darker towards the edges, where it wraps the poles
  const fade = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.2, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
  fade.addColorStop(0, 'rgba(255,240,210,0.12)');
  fade.addColorStop(1, 'rgba(30,16,6,0.3)');
  g.fillStyle = fade;
  g.fillRect(x, y, w, h);
  s.maskPath(true, c => c.rect(x, y, w, h));
  if (!stitch) {
    return;
  }
  // thick cord in cross stitches all round
  const step = 22;
  const ins = 12;
  const sides = [
    [x + ins, y + ins, x + w - ins, y + ins],
    [x + w - ins, y + ins, x + w - ins, y + h - ins],
    [x + w - ins, y + h - ins, x + ins, y + h - ins],
    [x + ins, y + h - ins, x + ins, y + ins],
  ];
  // some hides are only stitched on two sides, so the seams do not form a grid
  for (const [ax, ay, bx, by] of stitch === 'half' ? [sides[0], sides[3]] : sides) {
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = step / 2; d < len; d += step) {
      const px = ax + ux * d;
      const py = ay + uy * d;
      for (const sgn of [-1, 1]) {
        const ex = -uy * 8 + ux * 6 * sgn;
        const ey = ux * 8 + uy * 6 * sgn;
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(px - ex + 1, py - ey + 2);
        g.lineTo(px + ex + 1, py + ey + 2);
        g.stroke();
        g.strokeStyle = '#2a1a10';
        g.lineWidth = 4.5;
        g.beginPath();
        g.moveTo(px - ex, py - ey);
        g.lineTo(px + ex, py + ey);
        g.stroke();
        g.strokeStyle = 'rgba(180,150,110,0.6)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(px - ex - 1, py - ey - 1);
        g.lineTo(px + ex - 1, py + ey - 1);
        g.stroke();
        s.mk.strokeStyle = '#000';
        s.mk.lineWidth = 5;
        s.mk.beginPath();
        s.mk.moveTo(px - ex, py - ey);
        s.mk.lineTo(px + ex, py + ey);
        s.mk.stroke();
      }
    }
  }
}

/**
 * Golden straw thatch in rows, ends showing at the bottom of each row.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function thatch(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#8a7040';
  g.fillRect(x, y, w, h);
  for (let row = y - 20; row < y + h; row += 64) {
    strokes(s, [x - 10, row, w + 20, 70], (w * 70) / 25, 50, 3, Math.PI / 2, ['#e8d08a', '#d0b060', '#b89448', '#f0e0a0', '#a88040'], 0.7);
    const shadow = g.createLinearGradient(0, row + 40, 0, row + 72);
    shadow.addColorStop(0, 'rgba(60,40,10,0)');
    shadow.addColorStop(1, 'rgba(60,40,10,0.6)');
    g.fillStyle = shadow;
    g.fillRect(x, row + 40, w, 32);
    // a lashing rope across the row
    g.strokeStyle = 'rgba(70,46,20,0.8)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, row + 14);
    for (let k = x; k <= x + w; k += 32) {
      g.lineTo(k, row + 14 + (r() - 0.5) * 3);
    }
    g.stroke();
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
}

/**
 * Wooden shingles, overlapping rows of split boards.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function shingles(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#4a3828';
  g.fillRect(x, y, w, h);
  for (let row = y - 30; row < y + h; row += 56) {
    let col = x - r() * 40;
    while (col < x + w) {
      const sw = 36 + r() * 28;
      g.save();
      g.translate(col, row + 80);
      g.rotate(-Math.PI / 2);
      grain(s, 80, sw - 3, shade('#e0ccb0', 0.8 + r() * 0.3), 1.4);
      g.restore();
      col += sw;
    }
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
}

/**
 * Overlapping rounded scales of hardened hide, in staggered rows that
 * repeat seamlessly, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function scales(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#5a4040';
  g.fillRect(x, y, w, h);
  const sw = 128;
  const sh = 128;
  // rows from the eave up, so each row's rounded foot lies over the row below
  for (let row = Math.ceil(h / sh); row >= -1; row--) {
    const top = y + row * sh;
    const shift = row % 2 ? sw / 2 : 0;
    for (let col = -1; col <= w / sw; col++) {
      const cx = x + col * sw + shift + sw / 2;
      const v = 0.88 + r() * 0.2;
      const path = c => {
        c.beginPath();
        c.moveTo(cx - sw / 2 - 2, top - sh * 0.4);
        c.lineTo(cx - sw / 2 - 2, top + sh * 0.55);
        c.bezierCurveTo(cx - sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 1.15, cx + sw / 2 + 2, top + sh * 0.55);
        c.lineTo(cx + sw / 2 + 2, top - sh * 0.4);
        c.closePath();
      };
      const fill = g.createLinearGradient(0, top, 0, top + sh);
      fill.addColorStop(0, shade('#9a8888', v));
      fill.addColorStop(0.55, shade('#e0d0c8', v));
      fill.addColorStop(1, shade('#f4e8e0', v));
      g.fillStyle = fill;
      path(g);
      g.fill();
      g.save();
      g.clip();
      dabs(s, [cx - sw / 2, top, sw, sh], 30, 3, 12, ['#b8a0a0', '#fff4f0', '#a08888'], 0.3);
      strokes(s, [cx - sw / 2, top, sw, sh], 14, 30, 3, Math.PI / 2, ['#8a7070', '#fff0ea'], 0.25);
      if (r() < 0.25) {
        crack(s, cx - 10 + r() * 20, top + sh * 0.6, 20, Math.PI / 2 + (r() - 0.5), 'rgba(60,30,30,0.6)');
      }
      g.restore();
      // the gap to the next scale, dark crevice under the rim, bright rim
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40,16,16,0.6)';
      g.beginPath();
      g.moveTo(cx + sw / 2, top);
      g.lineTo(cx + sw / 2, top + sh * 0.6);
      g.stroke();
      g.lineWidth = 8;
      g.strokeStyle = 'rgba(40,16,16,0.85)';
      g.beginPath();
      g.moveTo(cx - sw / 2, top + sh * 0.55);
      g.bezierCurveTo(cx - sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 0.55);
      g.stroke();
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(255,248,240,0.7)';
      g.beginPath();
      g.moveTo(cx - sw / 2 + 9, top + sh * 0.58);
      g.bezierCurveTo(cx - sw / 2 + 9, top + sh * 1.04, cx + sw / 2 - 9, top + sh * 1.04, cx + sw / 2 - 9, top + sh * 0.58);
      g.stroke();
    }
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
}
