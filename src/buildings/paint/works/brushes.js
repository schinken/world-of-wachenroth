import {TAU, shadeHex as shade} from '../brushes.js';
import {WORD} from './style.js';

/**
 * Marks part of the mask as kept (not tinted).
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
export function keep(atlas, x, y, w, h) {
  atlas.mk.fillStyle = '#000';
  atlas.mk.fillRect(x, y, w, h);
}

/**
 * Rust or rain running down from points near the top of a box.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {number} n
 * @param {string} color
 * @param {number} alpha
 * @param {number=} width
 */
export function streaks(atlas, box, n, color, alpha, width = 5) {
  const {g, r} = atlas;
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3] * 0.3;
    const len = 16 + r() * box[3] * 0.7;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shade(color, 1, alpha));
    grad.addColorStop(1, shade(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 1.5 + r() * width, len);
  }
}

/**
 * Round rivets in a row, lit from the top left.
 * @param {!Object} atlas
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 * @param {string=} base
 */
export function rivets(atlas, x0, y0, x1, y1, n, size, base = '#5a5c62') {
  const {g} = atlas;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.6)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = base;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(240,240,235,0.8)';
    g.beginPath();
    g.arc(x - size * 0.35, y - size * 0.35, size * 0.38, 0, TAU);
    g.fill();
  }
}

/**
 * A rectangle with a lit top left edge and a dark bottom right one.
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {string} base
 * @param {number=} e
 */
export function bevel(atlas, x, y, w, h, base, e = 4) {
  const {g} = atlas;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = shade(base, 1.45, 0.75);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shade(base, 0.45, 0.8);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * A vertical gradient over a box: grime at the foot, light at the head.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {string} top
 * @param {string} bottom
 * @param {number=} from Where the gradient starts, 0..1 down.
 */
export function grime(atlas, box, top, bottom, from = 0) {
  const [x, y, w, h] = box;
  const grad = atlas.g.createLinearGradient(0, y + h * from, 0, y + h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x, y + h * from, w, h * (1 - from));
}

/**
 * Lettering with a dark outline and a soft drop shadow.
 * @param {!Object} atlas
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {?string} line
 * @param {number=} maxW
 * @param {string=} face
 * @param {string=} weight
 */
export function letters(atlas, text, x, y, size, fill, line, maxW = 9999, face = WORD, weight = '400') {
  const {g} = atlas;
  g.font = `${weight} ${size}px ${face}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = g.measureText(text).width;
  g.save();
  g.translate(x, y);
  if (w > maxW) {
    g.scale(maxW / w, 1);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillText(text, 3, 4);
  if (line) {
    g.lineWidth = size * 0.12;
    g.strokeStyle = line;
    g.strokeText(text, 0, 0);
  }
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}
