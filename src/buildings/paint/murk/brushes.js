import {TAU, shadeHex as shade} from '../brushes.js';
import {FONT} from './style.js';

/**
 * Short brush strokes in about one direction.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {number} n
 * @param {number} len
 * @param {number} width
 * @param {number} angle
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
export function strokes(atlas, box, n, len, width, angle, colors, alpha) {
  const {g, r} = atlas;
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3];
    const a = angle + (r() - 0.5) * 0.5;
    const l = len * (0.5 + r());
    g.strokeStyle = colors[(r() * colors.length) | 0];
    g.lineWidth = width * (0.6 + r() * 0.8);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A row of rivets with a shadow and a glint.
 * @param {!Object} atlas
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 * @param {string=} metal
 */
export function rivets(atlas, x0, y0, x1, y1, n, size, metal = '#56585e') {
  const {g} = atlas;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.6)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = metal;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,250,235,0.8)';
    g.beginPath();
    g.arc(x - size * 0.35, y - size * 0.35, size * 0.38, 0, TAU);
    g.fill();
  }
}

/**
 * Rain or rust running down from points along the top of a box.
 * @param {!Object} atlas
 * @param {!Array<number>} box
 * @param {number} n
 * @param {string} color
 * @param {number} alpha
 */
export function streaks(atlas, box, n, color, alpha) {
  const {g, r} = atlas;
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3] * 0.3;
    const len = 20 + r() * box[3] * 0.7;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shade(color, 1, alpha));
    grad.addColorStop(1, shade(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 2 + r() * 6, len);
  }
}

/**
 * Lettering with an outline and a soft drop shadow.
 * @param {!Object} atlas
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {?string} line
 * @param {number=} maxW
 * @param {string=} face
 * @param {number=} weight
 */
export function letters(atlas, text, x, y, size, fill, line, maxW = 9999, face = FONT, weight = 800) {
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
  g.fillText(text, size * 0.04, size * 0.06);
  if (line) {
    g.lineWidth = size * 0.12;
    g.strokeStyle = line;
    g.strokeText(text, 0, 0);
  }
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * Wood grain along x over a box, lit from above.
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
    g.strokeStyle = shade(base, r() < 0.5 ? 0.7 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, yy);
    for (let xx = 0; xx <= w; xx += 16) {
      g.lineTo(x + xx, yy + Math.sin(xx * 0.03 + i) * 1.5);
    }
    g.stroke();
  }
  const lit = g.createLinearGradient(0, y, 0, y + h);
  lit.addColorStop(0, shade(base, 1.5, 0.5));
  lit.addColorStop(0.2, shade(base, 1, 0));
  lit.addColorStop(0.8, shade(base, 1, 0));
  lit.addColorStop(1, shade(base, 0.4, 0.7));
  g.fillStyle = lit;
  g.fillRect(x, y, w, h);
}

/**
 * Dark glass with a sky reflection and a warm glow from inside.
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number=} warmth
 */
export function glass(atlas, x, y, w, h, warmth = 0.4) {
  const {g} = atlas;
  const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  sky.addColorStop(0, '#6f9fb2');
  sky.addColorStop(0.45, '#2e4d5e');
  sky.addColorStop(1, '#16242e');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  const warm = g.createRadialGradient(x + w / 2, y + h * 0.8, 2, x + w / 2, y + h * 0.8, Math.max(w, h) * 0.7);
  warm.addColorStop(0, `rgba(255,196,120,${warmth})`);
  warm.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = warm;
  g.fillRect(x, y, w, h);
  // a slanted glint
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath();
  g.moveTo(x + w * 0.1, y + h);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.75, y);
  g.lineTo(x + w * 0.3, y + h);
  g.fill();
}
