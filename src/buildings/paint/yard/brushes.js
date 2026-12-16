import {TAU, shadeHex as shade} from '../brushes.js';

/**
 * Round rivets or bolt heads in a row.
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
    g.fillStyle = '#5a5c62';
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(235,235,230,0.8)';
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
 * @param {number=} e Edge width.
 */
export function bevel(atlas, x, y, w, h, base, e = 4) {
  const {g} = atlas;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = shade(base, 1.4, 0.8);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shade(base, 0.45, 0.85);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * A light top and a dark foot over a box, the painted light of the game.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {number=} top
 * @param {number=} foot
 */
export function light(atlas, box, top = 0.25, foot = 0.35) {
  const [x, y, w, h] = box;
  const grad = atlas.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, `rgba(255,255,240,${top})`);
  grad.addColorStop(0.3, 'rgba(255,255,240,0)');
  grad.addColorStop(0.7, 'rgba(20,16,10,0)');
  grad.addColorStop(1, `rgba(20,16,10,${foot})`);
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x, y, w, h);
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
 */
export function letters(atlas, text, x, y, size, fill, line, maxW = 9999) {
  const {g} = atlas;
  g.font = `800 ${size}px Georgia, serif`;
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
  g.fillText(text, 2, 3);
  g.lineWidth = size * 0.12;
  g.strokeStyle = line;
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * Wood grain along x over a box.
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
    g.strokeStyle = shade(base, r() < 0.5 ? 0.72 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, yy);
    for (let xx = 0; xx <= w; xx += 16) {
      g.lineTo(x + xx, yy + Math.sin(xx * 0.03 + i) * 1.5);
    }
    g.stroke();
  }
}
