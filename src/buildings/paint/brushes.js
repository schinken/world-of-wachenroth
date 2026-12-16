export const TAU = Math.PI * 2;

/**
 * A hex colour as numbers.
 * @param {string} hex
 * @return {!Array<number>}
 */
function rgbOf(hex) {
  if (hex.startsWith('rgb')) {
    return hex
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number);
  }
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * A colour made lighter or darker, as a CSS string.
 * @param {string} hex
 * @param {number} f
 * @param {number=} a Opacity.
 * @return {string}
 */
export function shade(hex, f, a = 1) {
  const [r, g, b] = rgbOf(hex).map(v => Math.min(255, Math.round(v * f)));
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * Soft round dabs of paint.
 * @param {!Object} s
 * @param {!Array<number>} box x, y, w, h
 * @param {number} n
 * @param {number} r0
 * @param {number} r1
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
export function dabs(s, box, n, r0, r1, colors, alpha) {
  const {g, r} = s;
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.ellipse(box[0] + r() * box[2], box[1] + r() * box[3], r0 + r() * (r1 - r0), (r0 + r() * (r1 - r0)) * 0.7, r() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * A colour made lighter or darker, as a hex string.
 * @param {string} hex
 * @param {number} f
 * @return {string}
 */
export function tone(hex, f) {
  return (
    '#' +
    rgbOf(hex)
      .map(v =>
        Math.min(255, Math.round(v * f))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

// Landmark bevels use hex colours for highlights and shadows. Keep the
// original black edges on bricks and paving painted with an rgba fill.
export function shadeHex(hex, f, a = 1) {
  return shade(hex.startsWith('rgb') ? '#000000' : hex, f, a);
}

/**
 * Soft round dabs of paint.
 * @param {!Array<number>} box
 * @param {number} n
 * @param {number} r0
 * @param {number} r1
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
export function speckles(atlas, box, n, r0, r1, colors, alpha) {
  const {g, r} = atlas;
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    const rr = r0 + r() * (r1 - r0);
    g.ellipse(box[0] + r() * box[2], box[1] + r() * box[3], rr, rr * (0.5 + r() * 0.4), r() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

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
    const a = angle + (r() - 0.5) * 0.4;
    const l = len * (0.5 + r());
    g.strokeStyle = colors[(r() * colors.length) | 0];
    g.lineWidth = width * (0.5 + r());
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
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
  g.fillStyle = shadeHex(base, 1.45, 0.8);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shadeHex(base, 0.45, 0.85);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * Rust or rain running down from points along a line.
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
    const y = box[1] + r() * box[3] * 0.4;
    const len = 20 + r() * box[3] * 0.6;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shadeHex(color, 1, alpha));
    grad.addColorStop(1, shadeHex(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 2 + r() * 5, len);
  }
}
