import {dabs, shade, tone} from '../brushes.js';

// Sandstone of the Rathaus: frames, pilasters, plinth.
export const SAND = '#c9b07a';

const GLASS = ['#1a2430', '#33475a'];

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
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A filled shape with a dark painted outline and a light rim at the top
 * left, the way WoW paints carved stone and wood.
 * @param {!Object} s
 * @param {function(!CanvasRenderingContext2D)} path
 * @param {string} base
 * @param {number=} line
 */
export function carved(s, path, base, line = 4) {
  const {g} = s;
  g.save();
  g.beginPath();
  path(g);
  g.fillStyle = base;
  g.fill();
  g.clip();
  g.translate(-3, -3);
  g.lineWidth = line * 2;
  g.strokeStyle = shade(base, 1.25, 0.8);
  g.beginPath();
  path(g);
  g.stroke();
  g.translate(6, 6);
  g.strokeStyle = shade(base, 0.6, 0.7);
  g.beginPath();
  path(g);
  g.stroke();
  g.restore();
  g.lineWidth = line;
  g.strokeStyle = shade(base, 0.35, 0.9);
  g.beginPath();
  path(g);
  g.stroke();
  s.maskPath(false, path);
}

/**
 * Light plaster for the tint: mottled, brushed, a little darker at the foot.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function plaster(s, box) {
  const {g} = s;
  const [x, y, w, h] = box;
  const fill = g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#fbf8f0');
  fill.addColorStop(1, '#ece4d4');
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 260, 4, 16, ['#fffdf8', '#e8e0d0', '#f2ecdf', '#ddd4c2'], 0.4);
  strokes(s, box, (w * h) / 420, 16, 4, -0.4, ['#ffffff', '#d8cfbe'], 0.3);
  s.maskPath(true, c => c.rect(x, y, w, h));
}

/**
 * Sandstone blocks: a warm ochre ashlar with soft joints and weathering.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} bh Block height in pixels.
 */
export function ashlar(s, box, bh) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = shade(SAND, 0.7);
  g.fillRect(x, y, w, h);
  for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
    const bw = bh * 2.2;
    for (let xx = x - (row % 2) * bw * 0.5; xx < x + w; xx += bw) {
      const v = 0.92 + r() * 0.14;
      const grad = g.createLinearGradient(xx, yy, xx, yy + bh);
      grad.addColorStop(0, shade(SAND, v * 1.12));
      grad.addColorStop(1, shade(SAND, v * 0.88));
      g.fillStyle = grad;
      g.fillRect(xx + 3, yy + 3, bw - 6, bh - 6);
      dabs(s, [xx + 3, yy + 3, bw - 6, bh - 6], 10, 2, 8, [shade(SAND, 1.2), shade(SAND, 0.8), '#a89060'], 0.25);
      g.fillStyle = shade(SAND, 1.35, 0.6);
      g.fillRect(xx + 3, yy + 3, bw - 6, 3);
    }
  }
  dabs(s, [x, y + h * 0.7, w, h * 0.3], w / 8, 4, 14, ['#7a6a48', '#6a7040'], 0.15);
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * Dark glass with a warm glow low down and a sheen across.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
export function glass(s, x, y, w, h) {
  const {g} = s;
  const fill = g.createLinearGradient(x, y, x + w, y + h);
  fill.addColorStop(0, GLASS[1]);
  fill.addColorStop(1, GLASS[0]);
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  const warm = g.createRadialGradient(x + w * 0.5, y + h * 0.95, 2, x + w * 0.5, y + h * 0.95, h * 0.8);
  warm.addColorStop(0, 'rgba(210,130,50,0.45)');
  warm.addColorStop(1, 'rgba(210,130,50,0)');
  g.fillStyle = warm;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(210,230,245,0.25)';
  g.beginPath();
  g.moveTo(x + w * 0.1, y + h);
  g.lineTo(x + w * 0.6, y);
  g.lineTo(x + w * 0.85, y);
  g.lineTo(x + w * 0.35, y + h);
  g.fill();
  g.restore();
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * Wood seen from the side, grain along x, from (x, y) to (x + w, y + h).
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {string} base
 */
export function wood(s, box, base) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < h / 4 + 2; i++) {
    const yy = y + r() * h;
    g.strokeStyle = shade(base, r() < 0.5 ? 0.7 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, yy);
    for (let xx = x; xx <= x + w + 10; xx += 10) {
      g.lineTo(xx, yy + Math.sin(xx * 0.03 + i) * 1.5);
    }
    g.stroke();
  }
  const lit = g.createLinearGradient(0, y, 0, y + h);
  lit.addColorStop(0, shade(base, 1.6, 0.6));
  lit.addColorStop(0.2, shade(base, 1, 0));
  lit.addColorStop(0.8, shade(base, 1, 0));
  lit.addColorStop(1, shade(base, 0.35, 0.8));
  g.fillStyle = lit;
  g.fillRect(x, y, w, h);
  g.strokeStyle = shade(base, 0.25, 0.9);
  g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * A white baroque casement: two leaves and a transom, six panes, a lace
 * curtain behind the lower ones.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
export function casement(s, x, y, w, h) {
  const {g} = s;
  glass(s, x, y, w, h);
  // lace curtains, white with a scalloped hem
  g.fillStyle = 'rgba(240,236,228,0.8)';
  for (const [cx, cw] of [
    [x + 4, w / 2 - 6],
    [x + w / 2 + 2, w / 2 - 6],
  ]) {
    g.beginPath();
    g.moveTo(cx, y + h * 0.42);
    g.lineTo(cx + cw, y + h * 0.42);
    g.lineTo(cx + cw, y + h * 0.7);
    for (let k = 4; k >= 0; k--) {
      g.quadraticCurveTo(cx + (cw * (k + 0.5)) / 5, y + h * 0.78, cx + (cw * k) / 5, y + h * 0.7);
    }
    g.fill();
  }
  const bar = Math.max(6, w * 0.07);
  g.fillStyle = '#f4f2ec';
  g.strokeStyle = '#6a6458';
  g.lineWidth = 2;
  for (const [bx, by, bw, bh] of [
    [x, y, w, bar],
    [x, y + h - bar, w, bar],
    [x, y, bar, h],
    [x + w - bar, y, bar, h],
    [x + w / 2 - bar / 2, y + h * 0.3, bar, h * 0.7],
    [x, y + h * 0.3, w, bar],
    [x, y + h * 0.65, w, bar * 0.7],
  ]) {
    g.fillRect(bx, by, bw, bh);
    g.strokeRect(bx, by, bw, bh);
  }
  s.maskPath(false, c => c.rect(x, y, w, h));
}

/**
 * The apron under a baroque window: a sandstone panel with curled ends and
 * a hanging point, as on the Rathaus.
 * @param {!Object} s
 * @param {number} cx
 * @param {number} y Top.
 * @param {number} w
 * @param {number} h
 */
export function apron(s, cx, y, w, h) {
  carved(
    s,
    c => {
      c.moveTo(cx - w / 2, y);
      c.lineTo(cx + w / 2, y);
      c.quadraticCurveTo(cx + w / 2 + 6, y + h * 0.55, cx + w / 2 - 14, y + h * 0.55);
      c.quadraticCurveTo(cx + w * 0.2, y + h * 0.5, cx + 10, y + h);
      c.lineTo(cx - 10, y + h);
      c.quadraticCurveTo(cx - w * 0.2, y + h * 0.5, cx - w / 2 + 14, y + h * 0.55);
      c.quadraticCurveTo(cx - w / 2 - 6, y + h * 0.55, cx - w / 2, y);
      c.closePath();
    },
    SAND,
    3,
  );
  // a carved shell in the middle
  const {g} = s;
  g.strokeStyle = shade(SAND, 0.55, 0.8);
  g.lineWidth = 3;
  for (let k = -2; k <= 2; k++) {
    g.beginPath();
    g.moveTo(cx, y + h * 0.75);
    g.lineTo(cx + k * w * 0.08, y + h * 0.2);
    g.stroke();
  }
}

/**
 * A sandstone window frame with ears at the top corners, its keystone and
 * a sill.
 * @param {!Object} s
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number} f Frame width.
 */
export function earFrame(s, x, y, w, h, f) {
  carved(
    s,
    c => {
      c.moveTo(x - f - f * 0.5, y - f);
      c.lineTo(x + w + f * 1.5, y - f);
      c.lineTo(x + w + f * 1.5, y + f * 0.6);
      c.lineTo(x + w + f, y + f * 0.6);
      c.lineTo(x + w + f, y + h);
      c.lineTo(x - f, y + h);
      c.lineTo(x - f, y + f * 0.6);
      c.lineTo(x - f * 1.5, y + f * 0.6);
      c.closePath();
      c.moveTo(x, y);
      c.lineTo(x, y + h);
      c.lineTo(x + w, y + h);
      c.lineTo(x + w, y);
      c.closePath();
    },
    SAND,
    3,
  );
  // keystone
  carved(
    s,
    c => {
      c.moveTo(x + w / 2 - f * 0.6, y - f - 4);
      c.lineTo(x + w / 2 + f * 0.6, y - f - 4);
      c.lineTo(x + w / 2 + f * 0.4, y + f * 0.4);
      c.lineTo(x + w / 2 - f * 0.4, y + f * 0.4);
      c.closePath();
    },
    tone(SAND, 1.05),
    3,
  );
  // sill
  carved(s, c => c.rect(x - f * 1.4, y + h, w + f * 2.8, f * 0.8), SAND, 3);
}
