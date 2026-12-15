import {TAU, dabs, shade} from '../brushes.js';

/**
 * Rough stones set in mortar, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} size Typical stone height in pixels.
 * @param {boolean=} tint
 */
export function stones(s, box, size, tint = true) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#5e5658';
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 400, 2, 6, ['#433c3e', '#7a7070'], 0.6);
  for (let row = y - size * 0.3; row < y + h; row += size * (0.75 + r() * 0.3)) {
    const rh = size * (0.8 + r() * 0.4);
    for (let col = x - r() * size; col < x + w;) {
      const cw = size * (1 + r() * 1.2);
      const sx = col + 3 + r() * 3;
      const sy = row + 3 + r() * 3;
      const sw = cw - 6;
      const sh = rh - 6;
      const v = 0.85 + r() * 0.3;
      // a rounded, lumpy stone
      g.beginPath();
      const pts = 9;
      for (let k = 0; k < pts; k++) {
        const a = (k / pts) * TAU;
        const rx = (sw / 2) * (0.85 + r() * 0.2);
        const ry = (sh / 2) * (0.85 + r() * 0.2);
        const px = sx + sw / 2 + Math.cos(a) * rx;
        const py = sy + sh / 2 + Math.sin(a) * ry;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
      const fill = g.createLinearGradient(sx, sy, sx + sw * 0.4, sy + sh);
      fill.addColorStop(0, shade('#f0ecf0', v * 1.05));
      fill.addColorStop(0.5, shade('#c8c0c4', v));
      fill.addColorStop(1, shade('#8a8088', v));
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = 'rgba(40,32,34,0.75)';
      g.lineWidth = 3;
      g.stroke();
      g.save();
      g.clip();
      dabs(s, [sx, sy, sw, sh], (sw * sh) / 200, 1, 4, ['#9a9098', '#f4f0f0', '#a89ca0'], 0.3);
      if (r() < 0.3) {
        dabs(s, [sx, sy + sh * 0.6, sw, sh * 0.4], 6, 2, 7, ['#5a7a3a', '#6a8a40'], 0.45);
      }
      g.restore();
      col += cw;
    }
  }
  s.maskPath(tint, c => c.rect(x, y, w, h));
}

/**
 * A painted band of red ochre with dark zigzags, worn at the edges, as the
 * steppe folk paint their clay walls. Tiles seamlessly across bays.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
export function tribalBand(s, x, y, w, h) {
  const {g} = s;
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = '#9a3a24';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#2a1410';
  g.fillRect(x, y, w, 6);
  g.fillRect(x, y + h - 6, w, 6);
  const step = w / 4;
  g.beginPath();
  for (let k = 0; k < 4; k++) {
    const x0 = x + k * step;
    g.moveTo(x0, y + h - 10);
    g.lineTo(x0 + step / 2, y + 10);
    g.lineTo(x0 + step, y + h - 10);
    g.lineTo(x0 + step - 12, y + h - 10);
    g.lineTo(x0 + step / 2, y + 26);
    g.lineTo(x0 + 12, y + h - 10);
    g.closePath();
  }
  g.fill();
  g.fillStyle = '#e8d8b0';
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.arc(x + k * step + step / 2, y + h - 14, 4, 0, TAU);
    g.fill();
  }
  g.restore();
  // weathered: plaster colour dabbed back over it
  dabs(s, [x, y, w, h], 14, 2, 6, ['#e6dac2', '#d8c8a8'], 0.7);
  s.maskPath(false, c => c.rect(x, y, w, h));
}
