import {TAU, dabs, shade} from '../brushes.js';
import {glass, plaster, wood} from './materials.js';

/**
 * A big modern window in a chunky dark timber frame, plaster round it.
 * @param {!Object} s
 * @param {string} name
 * @param {number} tall Share of the storey the window takes.
 */
export function modernWindow(s, name, tall) {
  const [x, y, w, h] = s.place(name, 256, 320);
  plaster(s, [x, y, w, h]);
  const {g} = s;
  const ww = 150;
  const wh = Math.round(h * tall);
  const wx = x + (w - ww) / 2;
  const wy = y + h - wh - (tall > 0.8 ? 6 : 64);
  g.fillStyle = '#18120c';
  g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
  glass(s, wx, wy, ww, wh);
  // anthracite frame and one mullion, thick like timber
  wood(s, [wx - 16, wy - 18, ww + 32, 20], '#3a3634');
  wood(s, [wx - 16, wy + wh, ww + 32, 16], '#4a4440');
  for (const fx of [wx - 14, wx + ww - 2, wx + ww / 2 - 8]) {
    g.save();
    g.translate(fx, wy);
    g.fillStyle = '#34302e';
    g.fillRect(0, 0, 16, wh);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, 4, wh);
    g.restore();
  }
  s.maskPath(false, c => c.rect(wx - 16, wy - 18, ww + 32, wh + 34));
  s.done();
}

/**
 * The front door of a new house: dark planks with iron studs and a narrow
 * glass strip beside it.
 * @param {!Object} s
 */
export function modernDoor(s) {
  const [x, y, w, h] = s.place('modDoor', 256, 320);
  plaster(s, [x, y, w, h]);
  const {g} = s;
  const dw = 104;
  const dh = 236;
  const dx = x + 50;
  const dy = y + h - dh;
  g.fillStyle = '#140e0a';
  g.fillRect(dx - 8, dy - 8, dw + 64, dh + 8);
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate(dx + (k * dw) / 4, dy + dh);
    g.rotate(-Math.PI / 2);
    wood(s, [0, 0, dh, dw / 4], k % 2 ? '#3e3a38' : '#46403c');
    g.restore();
  }
  for (const by of [dy + 40, dy + dh - 50]) {
    g.fillStyle = '#26221f';
    g.fillRect(dx, by, dw, 12);
    g.fillStyle = '#8a8480';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(dx + 14 + k * 25, by + 6, 3, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = '#d0c8b8';
  g.fillRect(dx + dw - 18, dy + dh * 0.45, 8, 50);
  glass(s, dx + dw + 14, dy + 6, 36, dh - 12);
  s.maskPath(false, c => c.rect(dx - 8, dy - 8, dw + 64, dh + 8));
  s.done();
}

/**
 * A garage gate: broad horizontal boards with iron bands, like a sectional
 * door made by orcs.
 * @param {!Object} s
 */
export function garageGate(s) {
  const [x, y, w, h] = s.place('garage', 320, 256);
  plaster(s, [x, y, w, h]);
  const gx = x + 18;
  const gw = w - 36;
  const gh = 214;
  const gy = y + h - gh;
  s.g.fillStyle = '#120c08';
  s.g.fillRect(gx - 8, gy - 8, gw + 16, gh + 8);
  for (let k = 0; k < 4; k++) {
    wood(s, [gx, gy + (k * gh) / 4, gw, gh / 4], k % 2 ? '#56504a' : '#5e5852');
  }
  for (const fx of [gx + 30, gx + gw - 40]) {
    s.g.fillStyle = '#2a2624';
    s.g.fillRect(fx, gy, 10, gh);
  }
  s.maskPath(false, c => c.rect(gx - 8, gy - 8, gw + 16, gh + 8));
  s.done();
}

/**
 * Paving for drives, paths and squares, kept, not tinted.
 * @param {!Object} s
 * @param {string} name
 * @param {string} base
 * @param {number} bw Stone width in pixels.
 * @param {number} bh Stone height.
 * @param {boolean} bond Stones in running bond.
 */
export function paving(s, name, base, bw, bh, bond) {
  const [x, y, w, h] = s.place(name, 256, 256);
  const {g, r} = s;
  g.fillStyle = shade(base, 0.55);
  g.fillRect(x, y, w, h);
  for (let row = 0; row * bh < h; row++) {
    const off = bond && row % 2 ? bw / 2 : 0;
    for (let col = -1; col * bw < w; col++) {
      const sx = x + col * bw + off;
      const sy = y + row * bh;
      const v = 0.88 + r() * 0.22;
      g.fillStyle = shade(base, v);
      g.fillRect(sx + 2, sy + 2, bw - 4, bh - 4);
      g.fillStyle = shade(base, v * 1.18, 0.7);
      g.fillRect(sx + 2, sy + 2, bw - 4, 2);
      dabs(s, [sx + 2, sy + 2, bw - 4, bh - 4], 3, 1, 4, [shade(base, 0.8), shade(base, 1.2)], 0.3);
    }
  }
  s.maskPath(false, c => c.rect(x, y, w, h));
  s.done();
}
