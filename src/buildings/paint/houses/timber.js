import {TAU, shade} from '../brushes.js';
import {crack, strokes} from './brushes.js';

// Timber colours: dark oak, red-brown, near black.
const OAK = '#4f3019';

/**
 * Wood seen from the side, its grain running along x, in a local frame
 * where the piece lies from (0, 0) to (len, t).
 * @param {!Object} s
 * @param {number} len
 * @param {number} t
 * @param {string} base
 * @param {number=} bevel How much the edges light up and darken.
 */
export function grain(s, len, t, base, bevel = 1) {
  const {g, r} = s;
  g.fillStyle = base;
  g.fillRect(0, 0, len, t);
  // broad light and dark streaks
  for (let i = 0; i < t / 4 + 2; i++) {
    const y = r() * t;
    g.strokeStyle = shade(base, r() < 0.5 ? 0.7 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 3;
    g.beginPath();
    const f = 0.01 + r() * 0.02;
    const ph = r() * TAU;
    const amp = 1 + r() * 3;
    g.moveTo(-5, y);
    for (let x = 0; x <= len + 10; x += 10) {
      g.lineTo(x, y + Math.sin(x * f + ph) * amp);
    }
    g.stroke();
  }
  // a knot or two with rings round it
  const knots = Math.floor(len / 260 + r() * 1.3);
  for (let k = 0; k < knots; k++) {
    const x = r() * len;
    const y = t * (0.25 + r() * 0.5);
    for (let ring = 3; ring >= 0; ring--) {
      g.strokeStyle = shade(base, 0.55 + ring * 0.08, 0.6);
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(x, y, 4 + ring * 5, 2 + ring * 2, 0, 0, TAU);
      g.stroke();
    }
    g.fillStyle = shade(base, 0.4);
    g.beginPath();
    g.ellipse(x, y, 3, 2, 0, 0, TAU);
    g.fill();
  }
  // painted light along the top edge and shadow along the bottom
  const edge = Math.max(2, t * 0.14);
  const lit = g.createLinearGradient(0, 0, 0, t);
  lit.addColorStop(0, shade(base, 1.6, 0.75 * bevel));
  lit.addColorStop(edge / t, shade(base, 1.25, 0.25 * bevel));
  lit.addColorStop(0.5, shade(base, 1, 0));
  lit.addColorStop(1 - edge / t, shade(base, 0.6, 0.25 * bevel));
  lit.addColorStop(1, shade(base, 0.3, 0.9 * bevel));
  g.fillStyle = lit;
  g.fillRect(0, 0, len, t);
  // splits and chips at the edges
  for (let i = 0; i < len / 60; i++) {
    const x = r() * len;
    g.strokeStyle = shade(base, 0.35, 0.8);
    g.lineWidth = 1.2;
    g.beginPath();
    const y = r() < 0.5 ? edge * 0.5 : t - edge * 0.5;
    g.moveTo(x, y);
    g.lineTo(x + 6 + r() * 20, y + (r() - 0.5) * 3);
    g.stroke();
  }
  g.strokeStyle = shade(base, 0.25, 0.9);
  g.lineWidth = 2;
  g.strokeRect(0, 0, len, t);
}

/**
 * A timber beam painted from one point to another, kept out of the tint.
 * @param {!Object} s
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} t Thickness in pixels.
 * @param {string=} base
 * @param {boolean=} pegs Wooden pegs at both ends.
 */
export function timber(s, x0, y0, x1, y1, t, base = OAK, pegs = true) {
  const {g} = s;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const a = Math.atan2(y1 - y0, x1 - x0);
  for (const c of [g, s.mk]) {
    c.save();
    c.translate(x0, y0);
    c.rotate(a);
  }
  // a dark cast shadow on the plaster below the beam
  g.fillStyle = 'rgba(30,18,8,0.35)';
  g.fillRect(-2, t / 2 - 2, len + 4, 7);
  g.translate(0, -t / 2);
  grain(s, len, t, base);
  if (pegs) {
    for (const x of [t * 0.6, len - t * 0.6]) {
      g.fillStyle = shade(base, 0.5);
      g.beginPath();
      g.arc(x, t / 2, t * 0.13, 0, TAU);
      g.fill();
      g.fillStyle = shade(base, 1.5, 0.7);
      g.beginPath();
      g.arc(x - 1, t / 2 - 1, t * 0.06, 0, TAU);
      g.fill();
    }
  }
  s.mk.fillStyle = '#000';
  s.mk.fillRect(-1, -t / 2 - 1, len + 2, t + 2);
  g.restore();
  s.mk.restore();
}

/**
 * A curved timber brace along a quadratic curve.
 * @param {!Object} s
 * @param {!Array<number>} p Start, control point and end: six numbers.
 * @param {number} t
 */
export function curved(s, p, t) {
  const {g, r} = s;
  const path = c => {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(p[2], p[3], p[4], p[5]);
  };
  g.lineCap = 'butt';
  g.strokeStyle = 'rgba(30,18,8,0.35)';
  g.lineWidth = t + 8;
  g.save();
  g.translate(0, 4);
  path(g);
  g.stroke();
  g.restore();
  g.strokeStyle = shade(OAK, 0.3);
  g.lineWidth = t + 3;
  path(g);
  g.stroke();
  g.strokeStyle = OAK;
  g.lineWidth = t;
  path(g);
  g.stroke();
  for (let i = 0; i < 7; i++) {
    const o = (r() - 0.5) * t * 0.8;
    g.strokeStyle = shade(OAK, r() < 0.5 ? 0.7 : 1.35, 0.4);
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    g.moveTo(p[0] + o, p[1]);
    g.quadraticCurveTo(p[2] + o, p[3] + o, p[4] + o, p[5]);
    g.stroke();
  }
  g.strokeStyle = shade(OAK, 1.6, 0.5);
  g.lineWidth = 2.5;
  g.save();
  g.translate(-t * 0.3, -t * 0.3);
  path(g);
  g.stroke();
  g.restore();
  s.mk.strokeStyle = '#000';
  s.mk.lineWidth = t + 3;
  s.mk.lineCap = 'butt';
  path(s.mk);
  s.mk.stroke();
}

/**
 * Iron rivets in a row.
 * @param {!Object} s
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 */
export function rivets(s, x0, y0, x1, y1, n, size) {
  const {g} = s;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = '#141214';
    g.beginPath();
    g.arc(x + 1, y + 1, size, 0, TAU);
    g.fill();
    g.fillStyle = '#5a5658';
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(230,220,210,0.8)';
    g.beginPath();
    g.arc(x - size * 0.35, y - size * 0.35, size * 0.35, 0, TAU);
    g.fill();
  }
}

/**
 * An iron strap with rivets, a little rusty.
 * @param {!Object} s
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} t
 */
export function strap(s, x0, y0, x1, y1, t) {
  const {g, r} = s;
  const len = Math.hypot(x1 - x0, y1 - y0);
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(0, -t / 2 + 3, len, t);
  const fill = g.createLinearGradient(0, -t / 2, 0, t / 2);
  fill.addColorStop(0, '#6a6466');
  fill.addColorStop(0.4, '#3e3a3c');
  fill.addColorStop(1, '#1e1c1e');
  g.fillStyle = fill;
  g.fillRect(0, -t / 2, len, t);
  g.globalAlpha = 0.5;
  for (let i = 0; i < len / 12; i++) {
    g.fillStyle = r() < 0.5 ? '#7a3a1a' : '#5a2a14';
    g.beginPath();
    g.arc(r() * len, (r() - 0.5) * t, 1 + r() * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  g.restore();
  rivets(
    s,
    x0 + ((x1 - x0) * 8) / len,
    y0 + ((y1 - y0) * 8) / len,
    x1 - ((x1 - x0) * 8) / len,
    y1 - ((y1 - y0) * 8) / len,
    Math.max(2, Math.round(len / 40)),
    t * 0.22,
  );
  s.maskPath(false, c => {
    c.save();
    c.translate(x0, y0);
    c.rotate(Math.atan2(y1 - y0, x1 - x0));
    c.rect(0, -t / 2, len, t);
    c.restore();
  });
}

/**
 * Vertical boards, as on barns and doors.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} bw Board width.
 * @param {string} base
 */
export function boards(s, box, bw, base) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  const n = Math.max(1, Math.round(w / bw));
  for (let i = 0; i < n; i++) {
    g.save();
    g.translate(x + (i * w) / n, y + h);
    g.rotate(-Math.PI / 2);
    grain(s, h, w / n, shade(base, 0.85 + r() * 0.3), 0.9);
    g.restore();
  }
}

/**
 * Boards and battens, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function plankWall(s, box) {
  const [x, y, w, h] = box;
  boards(s, box, 40, '#c8b8a0');
  s.maskPath(true, c => c.rect(x, y, w, h));
  for (let bx = x; bx <= x + w; bx += w / 3) {
    s.g.fillStyle = 'rgba(0,0,0,0.3)';
    s.g.fillRect(bx + 2, y, 6, h);
  }
  timber(s, x, y + 50, x + w, y + 50, 24, '#5a3a20');
  timber(s, x, y + h - 60, x + w, y + h - 60, 24, '#5a3a20');
}

/**
 * Logs laid one on another, clay and moss in the gaps.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
export function logWall(s, box) {
  const [x, y, w, h] = box;
  for (let ly = y - 10; ly < y + h; ly += 46) {
    s.g.save();
    s.g.translate(x, ly);
    grain(s, w, 46, shade('#b0a088', 0.9 + s.r() * 0.2), 1.6);
    s.g.restore();
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
  for (let ly = y - 10; ly < y + h; ly += 46) {
    strokes(s, [x, ly - 4, w, 8], 14, 14, 4, 0, ['#6a5a40', '#4a5a2a'], 0.6);
  }
}

/**
 * Paints a tile of wood for beams and posts, grain running along v.
 * @param {!Object} s
 * @param {string} name
 * @param {string} base
 * @param {string=} kind 'beam', 'log' with bark, or 'plank' boards.
 */
export function woodTile(s, name, base, kind = 'beam') {
  const [x, y, w, h] = s.place(name, 128, 512);
  const {g, r} = s;
  g.save();
  g.translate(x, y + h);
  g.rotate(-Math.PI / 2);
  grain(s, h, w, base, kind === 'log' ? 0.4 : 0.3);
  g.restore();
  if (kind === 'log' || kind === 'rope') {
    // bark in strips with pale wood where it peeled
    strokes(s, [x, y, w, h], 260, 40, 6, Math.PI / 2, [shade(base, 0.6), shade(base, 0.8), shade(base, 0.5)], 0.6);
    // pale wood where strips of bark peeled off
    strokes(s, [x, y, w, h], 10, 50, 5, Math.PI / 2, [shade('#b89060', 1)], 0.5);
  }
  if (kind === 'beam') {
    // adze marks
    strokes(s, [x, y, w, h], 40, 14, 3, 0.4, [shade(base, 0.7)], 0.3);
  }
  for (let i = 0; i < 4; i++) {
    crack(s, x + r() * w, y + r() * h, 40, Math.PI / 2, shade(base, 0.4, 0.7));
  }
  for (const by of kind === 'rope' ? [y + 70, y + 400] : []) {
    // rope wound round the log
    g.fillStyle = 'rgba(20,10,4,0.5)';
    g.fillRect(x, by - 4, w, 52);
    for (let k = -2; k < 12; k++) {
      g.lineCap = 'round';
      g.strokeStyle = '#3a2a16';
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(x + k * 12, by + 40);
      g.lineTo(x + k * 12 + 18, by);
      g.stroke();
      g.strokeStyle = '#c8a868';
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = 'rgba(255,240,200,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + k * 12 + 3, by + 34);
      g.lineTo(x + k * 12 + 16, by + 5);
      g.stroke();
    }
  }
  for (const by of kind === 'banded' ? [y + 60, y + 440] : []) {
    strap(s, x, by, x + w, by, 34);
  }
  s.done();
}
