import {TAU, shadeHex as shade, speckles, strokes} from '../brushes.js';
import {bevel, letters, light} from './brushes.js';

/** The wall of the weigh hut: boards to tint, a lit window, a ledge. */
export function hutWindow(atlas) {
  const b = atlas.place('hutWin', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f0ece4';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 50, 60, 2, Math.PI / 2, ['#d8d4cc', '#ffffff'], 0.4);
  for (let i = 0; i < w; i += 32) {
    atlas.g.fillStyle = 'rgba(0,0,0,0.18)';
    atlas.g.fillRect(x + i, y, 3, h);
  }
  light(atlas, b, 0.15, 0.4);
  atlas.mask(b, true);
  const win = [x + w * 0.2, y + h * 0.25, w * 0.6, h * 0.4];
  bevel(atlas, win[0] - 8, win[1] - 8, win[2] + 16, win[3] + 16, '#3a3c42', 4);
  const grad = atlas.g.createLinearGradient(win[0], win[1], win[0], win[1] + win[3]);
  grad.addColorStop(0, '#ffe8a8');
  grad.addColorStop(1, '#d89a48');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...win);
  atlas.g.fillStyle = '#3a3c42';
  atlas.g.fillRect(win[0] + win[2] / 2 - 3, win[1], 6, win[3]);
  // the weigher's head and a coffee mug
  atlas.g.fillStyle = 'rgba(60,40,30,0.75)';
  atlas.g.beginPath();
  atlas.g.arc(win[0] + win[2] * 0.3, win[1] + win[3] * 0.62, 14, 0, TAU);
  atlas.g.fill();
  atlas.g.fillRect(win[0] + win[2] * 0.3 - 22, win[1] + win[3] * 0.75, 44, 30);
  atlas.g.fillStyle = '#c8281c';
  atlas.g.fillRect(win[0] + win[2] * 0.72, win[1] + win[3] * 0.78, 12, 14);
  bevel(atlas, win[0] - 12, win[1] + win[3] + 6, win[2] + 24, 10, '#8a8a8e', 3);
  atlas.mask([win[0] - 12, win[1] - 8, win[2] + 24, win[3] + 26], false);
  atlas.done();
}

/** The door of a hut or a site container, to tint, with a small window. */
export function hutDoor(atlas) {
  const b = atlas.place('hutDoor', 128, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e8e4';
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  bevel(atlas, x + 14, y + 20, w - 28, h - 20, '#d8d8d4', 5);
  atlas.g.fillStyle = '#2a3440';
  atlas.g.fillRect(x + 34, y + 46, w - 68, 50);
  atlas.mask([x + 30, y + 42, w - 60, 58], false);
  atlas.g.fillStyle = '#3a3a3e';
  atlas.g.fillRect(x + w - 34, y + h * 0.55, 14, 6);
  atlas.mask([x + w - 36, y + h * 0.55 - 2, 18, 10], false);
  atlas.done();
}

/**
 * A plain sign board with a frame and lettering.
 * @param {!Object} atlas
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {!Array<string>} lines
 * @param {string} bg
 * @param {string} fg
 * @param {string} edge
 */
export function board(atlas, name, w, h, lines, bg, fg, edge) {
  const b = atlas.place(name, w, h);
  const [x, y] = b;
  bevel(atlas, x, y, w, h, edge, 6);
  atlas.g.fillStyle = bg;
  atlas.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  const size = Math.min(56, ((h - 20) / lines.length) * 0.72);
  lines.forEach((t, i) => letters(atlas, t, x + w / 2, y + 10 + ((i + 0.5) * (h - 20)) / lines.length, size, fg, shade(bg, 0.4), w - 30));
  speckles(atlas, b, 16, 2, 8, ['#8a6a4a', '#5a4a3a'], 0.25);
  atlas.mask(b, false);
  atlas.done();
}

/** The safety board at the gate: four blue round signs over a white plate. */
export function safetyBoard(atlas) {
  const b = atlas.place('signSafety', 256, 256);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#9a9a9e', 6);
  atlas.g.fillStyle = '#f4f4f0';
  atlas.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  const icons = ['helmet', 'ear', 'boot', 'vest'];
  icons.forEach((icon, i) => {
    const cx = x + w * (0.27 + (i % 2) * 0.46);
    const cy = y + h * (0.24 + Math.floor(i / 2) * 0.4);
    atlas.g.fillStyle = '#1f5fb0';
    atlas.g.beginPath();
    atlas.g.arc(cx, cy, 40, 0, TAU);
    atlas.g.fill();
    atlas.g.fillStyle = '#ffffff';
    pictogram(atlas, icon, cx, cy);
  });
  letters(atlas, 'HELMPFLICHT', x + w / 2, y + h * 0.9, 22, '#1f5fb0', '#f4f4f0', w - 30);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A white pictogram in a round sign.
 * @param {!Object} atlas
 * @param {string} icon
 * @param {number} cx
 * @param {number} cy
 */
function pictogram(atlas, icon, cx, cy) {
  const g = atlas.g;
  g.beginPath();
  switch (icon) {
    case 'helmet':
      g.arc(cx, cy + 6, 22, Math.PI, 0);
      g.fill();
      g.fillRect(cx - 28, cy + 4, 56, 7);
      break;
    case 'ear':
      g.arc(cx - 16, cy, 10, 0, TAU);
      g.arc(cx + 16, cy, 10, 0, TAU);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(cx, cy, 17, Math.PI, 0);
      g.stroke();
      break;
    case 'boot':
      g.moveTo(cx - 14, cy - 22);
      g.lineTo(cx + 2, cy - 22);
      g.lineTo(cx + 2, cy + 4);
      g.lineTo(cx + 22, cy + 10);
      g.lineTo(cx + 22, cy + 20);
      g.lineTo(cx - 14, cy + 20);
      g.fill();
      break;
    default:
      g.moveTo(cx - 20, cy - 22);
      g.lineTo(cx - 8, cy - 22);
      g.lineTo(cx, cy - 10);
      g.lineTo(cx + 8, cy - 22);
      g.lineTo(cx + 20, cy - 22);
      g.lineTo(cx + 22, cy + 22);
      g.lineTo(cx - 22, cy + 22);
      g.fill();
  }
}

/** A yellow warning triangle: beware of hanging loads. */
export function warnSign(atlas) {
  const b = atlas.place('signWarn', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f4f4f0';
  atlas.g.fillRect(...b);
  const tri = (inset, col) => {
    atlas.g.fillStyle = col;
    atlas.g.beginPath();
    atlas.g.moveTo(x + w / 2, y + 8 + inset);
    atlas.g.lineTo(x + w - 8 - inset, y + h - 12 - inset * 0.6);
    atlas.g.lineTo(x + 8 + inset, y + h - 12 - inset * 0.6);
    atlas.g.fill();
  };
  tri(0, '#1a1a1a');
  tri(9, '#f2c618');
  atlas.g.fillStyle = '#1a1a1a';
  atlas.g.fillRect(x + w / 2 - 14, y + 52, 28, 22);
  atlas.g.fillRect(x + w / 2 - 2, y + 34, 4, 20);
  atlas.mask(b, false);
  atlas.done();
}

/** A round speed sign: 10 in a red ring. */
export function speedSign(atlas) {
  const b = atlas.place('signSpeed', 128, 128);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#9a9a9e';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#c8281c';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 60, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#f8f8f4';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 46, 0, TAU);
  atlas.g.fill();
  letters(atlas, '10', x + w / 2, y + w / 2 + 3, 50, '#1a1a1a', '#f8f8f4');
  atlas.mask(b, false);
  atlas.done();
}
