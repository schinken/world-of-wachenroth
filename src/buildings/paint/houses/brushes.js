/**
 * Short brush strokes in about one direction.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} n
 * @param {number} len
 * @param {number} width
 * @param {number} angle
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
export function strokes(s, box, n, len, width, angle, colors, alpha) {
  const {g, r} = s;
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3];
    const a = angle + (r() - 0.5) * 0.5;
    const l = len * (0.5 + r());
    g.strokeStyle = colors[(r() * colors.length) | 0];
    g.lineWidth = width * (0.5 + r());
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4,
      y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 4,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
    );
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A jagged crack.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} len
 * @param {number} angle
 * @param {string} color
 */
export function crack(s, x, y, len, angle, color) {
  const {g, r} = s;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 1.5 + r() * 1.5;
  g.beginPath();
  g.moveTo(x, y);
  for (let d = 0; d < len; d += 6 + r() * 8) {
    angle += (r() - 0.5) * 0.9;
    x += Math.cos(angle) * 8;
    y += Math.sin(angle) * 8;
    g.lineTo(x, y);
    if (r() < 0.15) {
      crack(s, x, y, len * 0.3, angle + (r() - 0.5) * 2, color);
      g.beginPath();
      g.moveTo(x, y);
    }
  }
  g.stroke();
}
