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
