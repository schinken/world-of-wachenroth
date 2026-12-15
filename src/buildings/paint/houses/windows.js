import {TAU, dabs, shade} from '../brushes.js';
import {crack, strokes} from './brushes.js';
import {grain, timber} from './timber.js';

const GLASS = ['#1a2430', '#2c3c4c'];

/**
 * Light plaster for the vertex colour to tint: mottled, cracked, darker
 * towards the foot where the rain splashes it.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number=} grime
 */
export function plaster(s, box, grime = 1) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  const fill = g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#f2ead8');
  fill.addColorStop(0.6, '#e6dac2');
  fill.addColorStop(1, '#cdbb9c');
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 300, 4, 18, ['#f8f2e4', '#e0d2b8', '#d8c8a8', '#efe4cc'], 0.35);
  strokes(s, box, (w * h) / 500, 14, 4, -0.3, ['#fbf6ea', '#d4c4a4'], 0.3);
  dabs(s, [x, y + h * 0.75, w, h * 0.25], (w / 10) * grime, 4, 14, ['#a89070', '#8a7458'], 0.18);
  for (let i = 0; i < (w * h) / 40000; i++) {
    crack(s, x + r() * w, y + r() * h, 20 + r() * 50, r() * TAU, 'rgba(110,88,60,0.55)');
  }
  // now and then a patch where the plaster fell off and bricks show
  if (grime > 1 && r() < 0.15) {
    const px = x + 30 + r() * (w - 90);
    const py = y + 40 + r() * (h - 110);
    const pw = 34 + r() * 30;
    const ph = 26 + r() * 20;
    g.save();
    g.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      const f = 0.75 + r() * 0.35;
      const qx = px + Math.cos(a) * pw * f;
      const qy = py + Math.sin(a) * ph * f;
      k ? g.lineTo(qx, qy) : g.moveTo(qx, qy);
    }
    g.closePath();
    g.fillStyle = '#6a4a3a';
    g.fill();
    g.strokeStyle = 'rgba(60,40,24,0.7)';
    g.lineWidth = 3;
    g.stroke();
    g.clip();
    for (let by = py - ph; by < py + ph; by += 14) {
      for (let bx = px - pw - ((by / 14) % 2) * 14; bx < px + pw; bx += 28) {
        g.fillStyle = shade('#a07060', 0.8 + r() * 0.3);
        g.fillRect(bx + 2, by + 2, 24, 10);
      }
    }
    g.restore();
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
}

/**
 * Dark glass panes with a sheen.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function glass(s, x, y, w, h) {
  const {g} = s;
  const fill = g.createLinearGradient(x, y, x + w, y + h);
  fill.addColorStop(0, GLASS[1]);
  fill.addColorStop(1, GLASS[0]);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  // warm light from inside, low in the pane
  const warm = g.createRadialGradient(x + w * 0.5, y + h * 0.9, 2, x + w * 0.5, y + h * 0.9, h * 0.8);
  warm.addColorStop(0, 'rgba(200,120,40,0.45)');
  warm.addColorStop(1, 'rgba(200,120,40,0)');
  g.fillStyle = warm;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(200,225,240,0.28)';
  g.beginPath();
  g.moveTo(x + w * 0.15, y + h);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.8, y);
  g.lineTo(x + w * 0.4, y + h);
  g.fill();
  g.restore();
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * A shutter of planks with a Z brace, in the local frame of its box.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {string} color
 */
function shutter(s, x, y, w, h, color) {
  const {g} = s;
  const n = Math.max(2, Math.round(w / 22));
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(x + (i * w) / n, y + h);
    g.rotate(-Math.PI / 2);
    grain(s, h, w / n, shade(color, 0.9 + s.r() * 0.2), 0.8);
    g.restore();
  }
  // the brace
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  timber(s, x, y + h * 0.15, x + w, y + h * 0.15, 12, shade(color, 0.85), false);
  timber(s, x, y + h * 0.85, x + w, y + h * 0.85, 12, shade(color, 0.85), false);
  timber(s, x + 3, y + h * 0.8, x + w - 3, y + h * 0.2, 10, shade(color, 0.8), false);
  g.restore();
  g.fillStyle = 'rgba(20,10,4,0.5)';
  g.fillRect(x + w, y + 4, 4, h);
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * A window: frame, panes behind bars, sill and two shutters.
 * @param {!Object} s
 * @param {number} cx Middle.
 * @param {number} y Top.
 * @param {number} w
 * @param {number} h
 * @param {?string} shutters Their colour, or null for none, or 'shut'.
 * @param {string=} closed Colour of closed shutters.
 */
export function windowAt(s, cx, y, w, h, shutters, closed) {
  const {g} = s;
  const x = cx - w / 2;
  // deep shadowed recess
  g.fillStyle = '#20140c';
  g.fillRect(x - 6, y - 6, w + 12, h + 12);
  s.maskPath(false, c => c.rect(x - 8, y - 8, w + 16, h + 16));
  if (closed) {
    shutter(s, x, y, w / 2, h, closed);
    shutter(s, x + w / 2, y, w / 2, h, closed);
  } else {
    glass(s, x, y, w, h);
    // lead bars: two across, one down
    for (const f of [1 / 3, 2 / 3]) {
      timber(s, x, y + h * f, x + w, y + h * f, 7, '#5a3a20', false);
    }
    timber(s, cx, y, cx, y + h, 8, '#5a3a20', false);
    // the recess shadow over the glass
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x, y, w, 8);
    g.fillRect(x, y, 6, h);
  }
  // frame
  const f = 14;
  timber(s, x - f / 2, y - f / 2, x + w + f / 2, y - f / 2, f, '#6a4424', false);
  timber(s, x - f / 2, y - f, x - f / 2, y + h + f / 2, f, '#6a4424', false);
  timber(s, x + w + f / 2, y - f, x + w + f / 2, y + h + f / 2, f, '#6a4424', false);
  // sill sticking out, lit on top
  timber(s, x - 18, y + h + 10, x + w + 18, y + h + 10, 18, '#6a4424', false);
  g.fillStyle = 'rgba(20,10,4,0.45)';
  g.fillRect(x - 16, y + h + 19, w + 32, 8);
  if (shutters && !closed) {
    const sw = w * 0.5;
    shutter(s, x - f - sw, y - 4, sw, h + 8, shutters);
    shutter(s, x + w + f, y - 4, sw, h + 8, shutters);
    // iron hinges
    g.fillStyle = '#2a2624';
    for (const hy of [y + h * 0.15, y + h * 0.8]) {
      g.fillRect(x - f - 8, hy, 10, 5);
      g.fillRect(x + w + f - 2, hy, 10, 5);
    }
  }
}
