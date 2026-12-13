/**
 * @fileoverview Hand-painted textures for the houses, drawn on canvases in
 * code: timber frames over plaster, windows, doors, planks, logs, stone,
 * stitched hides, thatch, iron, bone and banners.
 *
 * Two atlases of 2048 px: WALLS for the wall bays and THINGS for roofs, wood
 * and trim. The alpha channel is a mask: 1 where the vertex colour tints the
 * paint (plaster, hide, cloth), 0.5 where the paint keeps its own colour
 * (timber, glass, iron). See tintedMaterial() in houses.js.
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';

const S = 2048;
const TAU = Math.PI * 2;

// Timber colours: dark oak, red-brown, near black.
const OAK = '#4f3019';
const GLASS = ['#1a2430', '#2c3c4c'];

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
function shade(hex, f, a = 1) {
  const [r, g, b] = rgbOf(hex).map(v => Math.min(255, Math.round(v * f)));
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * A canvas with a mask canvas beside it and a shelf packer for tiles.
 * @param {number} seed
 * @return {!Object}
 */
function surface(seed) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c.getContext('2d', {willReadFrequently: true});
  };
  const g = make();
  const mk = make();
  mk.fillStyle = '#000';
  mk.fillRect(0, 0, S, S);
  return {g, mk, r: rng(seed), sky: new Array(S / 64).fill(0), tiles: {}};
}

/**
 * Finds room for a tile and remembers its texture coordinates, a few pixels
 * inside so mipmaps do not bleed in from the neighbours.
 * @param {!Object} s
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @return {!Array<number>} x, y, w, h in pixels.
 */
function place(s, name, w, h) {
  // skyline packing in columns of 64 px: the lowest place the tile fits
  const cols = w / 64;
  let best = -1;
  let top = Infinity;
  for (let c = 0; c + cols <= s.sky.length; c++) {
    const y = Math.max(...s.sky.slice(c, c + cols));
    if (y < top) {
      top = y;
      best = c;
    }
  }
  if (top + h > S) {
    throw new Error(`atlas full at ${name}`);
  }
  s.sky.fill(top + h, best, best + cols);
  const rect = [best * 64, top, w, h];
  const k = 3;
  s.tiles[name] = [(rect[0] + k) / S, (rect[1] + k) / S, (rect[0] + w - k) / S, (rect[1] + h - k) / S];
  return rect;
}

/**
 * Limits drawing on both canvases to a rectangle until done() is called.
 * @param {!Object} s
 * @param {!Array<number>} rect
 */
function clip(s, rect) {
  for (const g of [s.g, s.mk]) {
    g.save();
    g.beginPath();
    g.rect(...rect);
    g.clip();
  }
}

/**
 * Ends a clip().
 * @param {!Object} s
 */
function done(s) {
  s.g.restore();
  s.mk.restore();
}

/**
 * Marks an area of the mask: tinted (true) or kept (false).
 * @param {!Object} s
 * @param {boolean} tint
 * @param {function(!CanvasRenderingContext2D)} path Draws the shape to fill.
 */
function mask(s, tint, path) {
  s.mk.fillStyle = tint ? '#fff' : '#000';
  s.mk.beginPath();
  path(s.mk);
  s.mk.fill();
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
function dabs(s, box, n, r0, r1, colors, alpha) {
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
function strokes(s, box, n, len, width, angle, colors, alpha) {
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
function crack(s, x, y, len, angle, color) {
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

// --------------------------------------------------------------- materials

/**
 * Wood seen from the side, its grain running along x, in a local frame
 * where the piece lies from (0, 0) to (len, t).
 * @param {!Object} s
 * @param {number} len
 * @param {number} t
 * @param {string} base
 * @param {number=} bevel How much the edges light up and darken.
 */
function grain(s, len, t, base, bevel = 1) {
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
function timber(s, x0, y0, x1, y1, t, base = OAK, pegs = true) {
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
function curved(s, p, t) {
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
 * Light plaster for the vertex colour to tint: mottled, cracked, darker
 * towards the foot where the rain splashes it.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number=} grime
 */
function plaster(s, box, grime = 1) {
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
  mask(s, true, c => c.rect(x, y, w, h));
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
  mask(s, false, c => c.rect(x, y, w, h));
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
  mask(s, false, c => c.rect(x, y, w, h));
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
function windowAt(s, cx, y, w, h, shutters, closed) {
  const {g} = s;
  const x = cx - w / 2;
  // deep shadowed recess
  g.fillStyle = '#20140c';
  g.fillRect(x - 6, y - 6, w + 12, h + 12);
  mask(s, false, c => c.rect(x - 8, y - 8, w + 16, h + 16));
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
function rivets(s, x0, y0, x1, y1, n, size) {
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
function strap(s, x0, y0, x1, y1, t) {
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
  mask(s, false, c => {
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
function boards(s, box, bw, base) {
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
 * Rough stones set in mortar, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} size Typical stone height in pixels.
 * @param {boolean=} tint
 */
function stones(s, box, size, tint = true) {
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
  mask(s, tint, c => c.rect(x, y, w, h));
}

/**
 * Boards and battens, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
function plankWall(s, box) {
  const [x, y, w, h] = box;
  boards(s, box, 40, '#c8b8a0');
  mask(s, true, c => c.rect(x, y, w, h));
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
function logWall(s, box) {
  const [x, y, w, h] = box;
  for (let ly = y - 10; ly < y + h; ly += 46) {
    s.g.save();
    s.g.translate(x, ly);
    grain(s, w, 46, shade('#b0a088', 0.9 + s.r() * 0.2), 1.6);
    s.g.restore();
  }
  mask(s, true, c => c.rect(x, y, w, h));
  for (let ly = y - 10; ly < y + h; ly += 46) {
    strokes(s, [x, ly - 4, w, 8], 14, 14, 4, 0, ['#6a5a40', '#4a5a2a'], 0.6);
  }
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
function tribalBand(s, x, y, w, h) {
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
  mask(s, false, c => c.rect(x, y, w, h));
}

// --------------------------------------------------------------- wall bays

const BAY_W = 256;
const BAY_H = 512;
const BEAM = 42;

/**
 * Paints one bay of wall, one storey high: the timber frame of its kind
 * over plaster, or boards, logs or stone.
 * @param {!Object} s
 * @param {string} kind
 */
function bay(s, kind) {
  const [x, y, w, h] = place(s, kind, BAY_W, BAY_H);
  const {r} = s;
  clip(s, [x, y, w, h]);
  const xr = x + w;
  const yb = y + h;
  const sill = yb - BEAM / 2;
  // window sill height and lintel
  const wy0 = y + 150;
  const wy1 = y + 330;
  const frame = () => {
    timber(s, x, y, x, yb, BEAM);
    timber(s, xr, y, xr, yb, BEAM);
    timber(s, x, y + 6, xr, y + 6, BEAM);
  };
  switch (kind) {
    case 'plain':
      plaster(s, [x, y, w, h]);
      timber(s, x, y + h * 0.48, xr, y + h * 0.48, BEAM * 0.85);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'brace':
      plaster(s, [x, y, w, h]);
      timber(s, x, y + h * 0.48, xr, y + h * 0.48, BEAM * 0.85);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'cross':
      plaster(s, [x, y, w, h]);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      timber(s, xr - 8, sill, x + 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'mann':
      // a post with knee braces and foot braces: the Franconian "Mann"
      plaster(s, [x, y, w, h]);
      timber(s, x + w / 2, y, x + w / 2, yb, BEAM);
      for (const side of [-1, 1]) {
        timber(s, x + w / 2, y + 130, x + w / 2 + side * 120, y + 10, BEAM * 0.9);
        timber(s, x + w / 2, sill - 130, x + w / 2 + side * 120, sill - 4, BEAM * 0.9);
      }
      timber(s, x, y + h * 0.5, xr, y + h * 0.5, BEAM * 0.85);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'curved':
      plaster(s, [x, y, w, h]);
      curved(s, [x + 10, sill - 6, x + w * 0.15, y + h * 0.45, xr - 10, y + 16], BEAM * 0.9);
      curved(s, [xr - 10, sill - 6, xr - w * 0.15, y + h * 0.45, x + 10, y + 16], BEAM * 0.9);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'winRed':
    case 'winWood':
    case 'winShut':
    case 'winCross': {
      plaster(s, [x, y, w, h]);
      timber(s, x, wy0 - 30, xr, wy0 - 30, BEAM * 0.8);
      timber(s, x, wy1 + 34, xr, wy1 + 34, BEAM * 0.8);
      if (kind === 'winCross') {
        timber(s, x + 10, sill - 10, xr - 10, wy1 + 46, BEAM * 0.7);
        timber(s, xr - 10, sill - 10, x + 10, wy1 + 46, BEAM * 0.7);
      } else {
        timber(s, x + w / 2, wy1 + 34, x + w / 2, sill, BEAM * 0.7);
      }
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      const shut = kind === 'winRed' ? '#8a2a1c' : kind === 'winCross' ? '#3a4a3a' : '#7a5230';
      windowAt(s, x + w / 2, wy0, 104, wy1 - wy0, shut, kind === 'winShut' ? '#6a4a2a' : undefined);
      break;
    }
    case 'door':
    case 'doorHide':
    case 'doorStone':
    case 'doorLogs':
    case 'doorPlanks':
    case 'doorAdobe': {
      switch (kind) {
        case 'doorStone':
          stones(s, [x, y, w, h], 64);
          break;
        case 'doorLogs':
          logWall(s, [x, y, w, h]);
          break;
        case 'doorPlanks':
          plankWall(s, [x, y, w, h]);
          break;
        default:
          plaster(s, [x, y, w, h], kind === 'doorAdobe' ? 1.5 : 1);
      }
      const dw = 150;
      const dx = x + (w - dw) / 2;
      const dy = y + 120;
      if (kind === 'door' || kind === 'doorHide') {
        frame();
      }
      if (kind !== 'doorHide' && kind !== 'doorAdobe') {
        boards(s, [dx, dy, dw, yb - dy], 30, '#7a4e2a');
        strap(s, dx, dy + 70, dx + dw, dy + 70, 20);
        strap(s, dx, yb - 80, dx + dw, yb - 80, 20);
        // a big iron ring
        s.g.strokeStyle = '#1a1818';
        s.g.lineWidth = 7;
        s.g.beginPath();
        s.g.arc(dx + dw - 34, dy + 200, 16, 0, TAU);
        s.g.stroke();
        s.g.strokeStyle = '#6a6466';
        s.g.lineWidth = 3;
        s.g.beginPath();
        s.g.arc(dx + dw - 35, dy + 199, 16, Math.PI, TAU * 0.9);
        s.g.stroke();
        mask(s, false, c => c.rect(dx, dy, dw, yb - dy));
      } else {
        // a dark doorway behind a hanging hide
        s.g.fillStyle = '#140c06';
        s.g.fillRect(dx, dy, dw, yb - dy);
        mask(s, false, c => c.rect(dx, dy, dw, yb - dy));
        hidePiece(s, [dx + 8, dy + 4, dw - 40, yb - dy - 30], '#a07048', false);
        mask(s, true, c => c.rect(dx + 8, dy + 4, dw - 40, yb - dy - 30));
      }
      timber(s, dx - 10, dy - 6, dx - 10, yb, 26);
      timber(s, dx + dw + 10, dy - 6, dx + dw + 10, yb, 26);
      timber(s, dx - 30, dy - 10, dx + dw + 30, dy - 10, BEAM * 1.1);
      // a little threshold of stone shows below
      s.g.fillStyle = 'rgba(0,0,0,0.4)';
      s.g.fillRect(dx, dy + 8, dw, 10);
      break;
    }
    case 'barn':
      // one leaf of a big barn door, all of the bay
      boards(s, [x, y, w, h], 42, '#7a5432');
      timber(s, x + 10, y + 40, xr - 10, y + 40, 30, '#6a4428');
      timber(s, x + 10, yb - 40, xr - 10, yb - 40, 30, '#6a4428');
      timber(s, x + 20, yb - 50, xr - 20, y + 50, 26, '#6a4428');
      strap(s, x, y + 90, x + w * 0.7, y + 90, 16);
      strap(s, x, yb - 90, x + w * 0.7, yb - 90, 16);
      timber(s, x, y, x, yb, BEAM * 1.3);
      timber(s, x, y + 6, xr, y + 6, BEAM * 1.3);
      s.g.fillStyle = 'rgba(0,0,0,0.5)';
      s.g.fillRect(xr - 4, y, 4, h);
      break;
    case 'attic':
      plaster(s, [x, y, w, h], 0.4);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'atticWin':
      plaster(s, [x, y, w, h], 0.4);
      timber(s, x, y + 140, xr, y + 140, BEAM * 0.8);
      timber(s, x, y + 330, xr, y + 330, BEAM * 0.8);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      windowAt(s, x + w / 2, y + 180, 80, 110, null, r() < 2 ? '#5a3a20' : undefined);
      break;
    case 'adobe':
    case 'adobeWin':
      plaster(s, [x, y, w, h], 1.5);
      for (let i = 0; i < 3; i++) {
        crack(s, x + r() * w, y + r() * h, 60, r() * TAU, 'rgba(90,60,30,0.6)');
      }
      tribalBand(s, x, y + h - 150, w, 46);
      if (kind === 'adobeWin') {
        // a deep square hole with a log lintel and a rolled-up hide
        s.g.fillStyle = '#1a100a';
        s.g.fillRect(x + 70, wy0, w - 140, wy1 - wy0 - 40);
        mask(s, false, c => c.rect(x + 70, wy0, w - 140, wy1 - wy0 - 40));
        s.g.fillStyle = 'rgba(0,0,0,0.3)';
        s.g.fillRect(x + 70, wy0, w - 140, 20);
        timber(s, x + 40, wy0 - 14, xr - 40, wy0 - 14, 30, '#5a3a20');
        timber(s, x + 50, wy1 - 32, xr - 50, wy1 - 32, 18, '#6a4424');
        hidePiece(s, [x + 64, wy0 + 2, w - 128, 30], '#b08050', false);
        mask(s, true, c => c.rect(x + 64, wy0 + 2, w - 128, 30));
      }
      break;
    case 'planks':
    case 'planksWin':
      plankWall(s, [x, y, w, h]);
      if (kind === 'planksWin') {
        windowAt(s, x + w / 2, wy0 + 20, 90, 110, null, '#6a4a2a');
      }
      break;
    case 'logs':
    case 'logsWin':
      logWall(s, [x, y, w, h]);
      if (kind === 'logsWin') {
        windowAt(s, x + w / 2, wy0 + 20, 90, 120, '#6a4a2a');
      }
      break;
    case 'stone':
    case 'stoneWin':
    case 'stoneSlit':
      stones(s, [x, y, w, h], 64);
      if (kind === 'stoneWin') {
        windowAt(s, x + w / 2, wy0 + 10, 96, 130, '#7a3020');
      }
      if (kind === 'stoneSlit') {
        // an arched slit
        s.g.fillStyle = '#140c08';
        s.g.beginPath();
        s.g.moveTo(x + w / 2 - 26, wy1);
        s.g.lineTo(x + w / 2 - 26, wy0 + 40);
        s.g.arc(x + w / 2, wy0 + 40, 26, Math.PI, TAU);
        s.g.lineTo(x + w / 2 + 26, wy1);
        s.g.fill();
        mask(s, false, c => c.rect(x + w / 2 - 28, wy0 + 10, 56, wy1 - wy0));
        timber(s, x + w / 2 - 50, wy1 + 6, x + w / 2 + 50, wy1 + 6, 18, '#6a4424');
      }
      break;
  }
  done(s);
}

// ------------------------------------------------------------------- hides

/**
 * Leather: mottled, wrinkled, with scars, lighter in the middle.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {string} base
 * @param {boolean|string} stitch Whether to stitch round the edge, or 'half' for two sides.
 * @param {string=} pattern 'plain', 'stripes', 'spots' or 'fur'.
 */
function hidePiece(s, box, base, stitch, pattern = 'plain') {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 250, 6, 22, [shade(base, 0.85), shade(base, 1.12), shade(base, 0.95)], 0.35);
  switch (pattern) {
    case 'stripes':
      for (let k = 0; k < 6; k++) {
        const sx = x + r() * w;
        g.strokeStyle = shade(base, 0.45, 0.6);
        g.lineWidth = 8 + r() * 10;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(sx, y - 10);
        g.bezierCurveTo(sx + 30, y + h * 0.3, sx - 30, y + h * 0.6, sx + 10, y + h + 10);
        g.stroke();
      }
      break;
    case 'spots':
      dabs(s, box, (w * h) / 1800, 6, 14, [shade(base, 0.45), shade(base, 0.55)], 0.6);
      break;
    case 'fur':
      strokes(s, box, (w * h) / 40, 10, 2, 1.3, [shade(base, 0.7), shade(base, 1.25), shade(base, 0.9)], 0.5);
      break;
  }
  // wrinkles
  strokes(s, box, (w * h) / 900, 30, 2, r() * 3, [shade(base, 0.65), shade(base, 1.3)], 0.35);
  for (let i = 0; i < 2; i++) {
    crack(s, x + r() * w, y + r() * h, 30, r() * TAU, shade(base, 0.55, 0.5));
  }
  // darker towards the edges, where it wraps the poles
  const fade = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.2, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
  fade.addColorStop(0, 'rgba(255,240,210,0.12)');
  fade.addColorStop(1, 'rgba(30,16,6,0.3)');
  g.fillStyle = fade;
  g.fillRect(x, y, w, h);
  mask(s, true, c => c.rect(x, y, w, h));
  if (!stitch) {
    return;
  }
  // thick cord in cross stitches all round
  const step = 22;
  const ins = 12;
  const sides = [
    [x + ins, y + ins, x + w - ins, y + ins],
    [x + w - ins, y + ins, x + w - ins, y + h - ins],
    [x + w - ins, y + h - ins, x + ins, y + h - ins],
    [x + ins, y + h - ins, x + ins, y + ins],
  ];
  // some hides are only stitched on two sides, so the seams do not form a grid
  for (const [ax, ay, bx, by] of stitch === 'half' ? [sides[0], sides[3]] : sides) {
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = step / 2; d < len; d += step) {
      const px = ax + ux * d;
      const py = ay + uy * d;
      for (const sgn of [-1, 1]) {
        const ex = -uy * 8 + ux * 6 * sgn;
        const ey = ux * 8 + uy * 6 * sgn;
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(px - ex + 1, py - ey + 2);
        g.lineTo(px + ex + 1, py + ey + 2);
        g.stroke();
        g.strokeStyle = '#2a1a10';
        g.lineWidth = 4.5;
        g.beginPath();
        g.moveTo(px - ex, py - ey);
        g.lineTo(px + ex, py + ey);
        g.stroke();
        g.strokeStyle = 'rgba(180,150,110,0.6)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(px - ex - 1, py - ey - 1);
        g.lineTo(px + ex - 1, py + ey - 1);
        g.stroke();
        s.mk.strokeStyle = '#000';
        s.mk.lineWidth = 5;
        s.mk.beginPath();
        s.mk.moveTo(px - ex, py - ey);
        s.mk.lineTo(px + ex, py + ey);
        s.mk.stroke();
      }
    }
  }
}

/**
 * Golden straw thatch in rows, ends showing at the bottom of each row.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
function thatch(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#8a7040';
  g.fillRect(x, y, w, h);
  for (let row = y - 20; row < y + h; row += 64) {
    strokes(s, [x - 10, row, w + 20, 70], (w * 70) / 25, 50, 3, Math.PI / 2, ['#e8d08a', '#d0b060', '#b89448', '#f0e0a0', '#a88040'], 0.7);
    const shadow = g.createLinearGradient(0, row + 40, 0, row + 72);
    shadow.addColorStop(0, 'rgba(60,40,10,0)');
    shadow.addColorStop(1, 'rgba(60,40,10,0.6)');
    g.fillStyle = shadow;
    g.fillRect(x, row + 40, w, 32);
    // a lashing rope across the row
    g.strokeStyle = 'rgba(70,46,20,0.8)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x, row + 14);
    for (let k = x; k <= x + w; k += 32) {
      g.lineTo(k, row + 14 + (r() - 0.5) * 3);
    }
    g.stroke();
  }
  mask(s, true, c => c.rect(x, y, w, h));
}

/**
 * Wooden shingles, overlapping rows of split boards.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
function shingles(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#4a3828';
  g.fillRect(x, y, w, h);
  for (let row = y - 30; row < y + h; row += 56) {
    let col = x - r() * 40;
    while (col < x + w) {
      const sw = 36 + r() * 28;
      g.save();
      g.translate(col, row + 80);
      g.rotate(-Math.PI / 2);
      grain(s, 80, sw - 3, shade('#e0ccb0', 0.8 + r() * 0.3), 1.4);
      g.restore();
      col += sw;
    }
  }
  mask(s, true, c => c.rect(x, y, w, h));
}

/**
 * Overlapping rounded scales of hardened hide, in staggered rows that
 * repeat seamlessly, light enough to be tinted.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
function scales(s, box) {
  const {g, r} = s;
  const [x, y, w, h] = box;
  g.fillStyle = '#5a4040';
  g.fillRect(x, y, w, h);
  const sw = 128;
  const sh = 128;
  // rows from the eave up, so each row's rounded foot lies over the row below
  for (let row = Math.ceil(h / sh); row >= -1; row--) {
    const top = y + row * sh;
    const shift = row % 2 ? sw / 2 : 0;
    for (let col = -1; col <= w / sw; col++) {
      const cx = x + col * sw + shift + sw / 2;
      const v = 0.88 + r() * 0.2;
      const path = c => {
        c.beginPath();
        c.moveTo(cx - sw / 2 - 2, top - sh * 0.4);
        c.lineTo(cx - sw / 2 - 2, top + sh * 0.55);
        c.bezierCurveTo(cx - sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 1.15, cx + sw / 2 + 2, top + sh * 0.55);
        c.lineTo(cx + sw / 2 + 2, top - sh * 0.4);
        c.closePath();
      };
      const fill = g.createLinearGradient(0, top, 0, top + sh);
      fill.addColorStop(0, shade('#9a8888', v));
      fill.addColorStop(0.55, shade('#e0d0c8', v));
      fill.addColorStop(1, shade('#f4e8e0', v));
      g.fillStyle = fill;
      path(g);
      g.fill();
      g.save();
      g.clip();
      dabs(s, [cx - sw / 2, top, sw, sh], 30, 3, 12, ['#b8a0a0', '#fff4f0', '#a08888'], 0.3);
      strokes(s, [cx - sw / 2, top, sw, sh], 14, 30, 3, Math.PI / 2, ['#8a7070', '#fff0ea'], 0.25);
      if (r() < 0.25) {
        crack(s, cx - 10 + r() * 20, top + sh * 0.6, 20, Math.PI / 2 + (r() - 0.5), 'rgba(60,30,30,0.6)');
      }
      g.restore();
      // the gap to the next scale, dark crevice under the rim, bright rim
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40,16,16,0.6)';
      g.beginPath();
      g.moveTo(cx + sw / 2, top);
      g.lineTo(cx + sw / 2, top + sh * 0.6);
      g.stroke();
      g.lineWidth = 8;
      g.strokeStyle = 'rgba(40,16,16,0.85)';
      g.beginPath();
      g.moveTo(cx - sw / 2, top + sh * 0.55);
      g.bezierCurveTo(cx - sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 1.15, cx + sw / 2, top + sh * 0.55);
      g.stroke();
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(255,248,240,0.7)';
      g.beginPath();
      g.moveTo(cx - sw / 2 + 9, top + sh * 0.58);
      g.bezierCurveTo(cx - sw / 2 + 9, top + sh * 1.04, cx + sw / 2 - 9, top + sh * 1.04, cx + sw / 2 - 9, top + sh * 0.58);
      g.stroke();
    }
  }
  mask(s, true, c => c.rect(x, y, w, h));
}

/**
 * A cloth banner with a painted sign, the cloth tinted, the sign kept.
 * @param {!Object} s
 * @param {string} name
 * @param {string} sign 'skull', 'axes' or 'claws'.
 */
function banner(s, name, sign) {
  const [x, y, w, h] = place(s, name, 256, 512);
  const {g, r} = s;
  clip(s, [x, y, w, h]);
  g.fillStyle = '#e8d8c8';
  g.fillRect(x, y, w, h);
  strokes(s, [x, y, w, h], 400, 60, 3, Math.PI / 2, ['#f4ecdc', '#c8b8a4', '#d8c8b4'], 0.4);
  // folds
  for (let k = 0; k < 4; k++) {
    const fx = x + ((k + 0.5) / 4) * w + (r() - 0.5) * 20;
    const fold = g.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(60,30,20,0.35)');
    fold.addColorStop(1, 'rgba(255,255,255,0.12)');
    g.fillStyle = fold;
    g.fillRect(fx - 26, y, 52, h);
  }
  mask(s, true, c => c.rect(x, y, w, h));
  // a dark border band
  g.strokeStyle = '#1c1210';
  g.lineWidth = 14;
  g.strokeRect(x + 18, y + 18, w - 36, h - 36);
  s.mk.strokeStyle = '#000';
  s.mk.lineWidth = 14;
  s.mk.strokeRect(x + 18, y + 18, w - 36, h - 36);
  const cx = x + w / 2;
  const cy = y + h * 0.42;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ink = (path, fill) => {
    g.fillStyle = fill;
    g.strokeStyle = '#140c0a';
    g.lineWidth = 6;
    g.beginPath();
    path(g);
    g.fill();
    g.stroke();
    s.mk.fillStyle = '#000';
    s.mk.beginPath();
    path(s.mk);
    s.mk.fill();
  };
  switch (sign) {
    case 'skull':
      // a boar skull with two tusks
      ink(c => {
        c.moveTo(cx - 60, cy - 50);
        c.quadraticCurveTo(cx, cy - 110, cx + 60, cy - 50);
        c.lineTo(cx + 40, cy + 40);
        c.quadraticCurveTo(cx, cy + 80, cx - 40, cy + 40);
        c.closePath();
      }, '#e8dcc0');
      ink(c => {
        c.ellipse(cx - 26, cy - 20, 15, 11, 0.3, 0, TAU);
        c.moveTo(cx + 41, cy - 20);
        c.ellipse(cx + 26, cy - 20, 15, 11, -0.3, 0, TAU);
      }, '#140c0a');
      for (const sgn of [-1, 1]) {
        ink(c => {
          c.moveTo(cx + sgn * 30, cy + 40);
          c.quadraticCurveTo(cx + sgn * 90, cy + 40, cx + sgn * 80, cy - 30);
          c.quadraticCurveTo(cx + sgn * 70, cy + 20, cx + sgn * 26, cy + 26);
          c.closePath();
        }, '#f4ecd8');
      }
      break;
    case 'axes':
      for (const sgn of [-1, 1]) {
        ink(c => {
          c.moveTo(cx - sgn * 80, cy + 110);
          c.lineTo(cx - sgn * 70, cy + 120);
          c.lineTo(cx + sgn * 70, cy - 90);
          c.lineTo(cx + sgn * 60, cy - 100);
          c.closePath();
        }, '#6a4424');
        ink(c => {
          c.moveTo(cx + sgn * 50, cy - 90);
          c.quadraticCurveTo(cx + sgn * 120, cy - 110, cx + sgn * 110, cy - 30);
          c.quadraticCurveTo(cx + sgn * 90, cy - 50, cx + sgn * 75, cy - 50);
          c.closePath();
        }, '#c8c4c0');
      }
      break;
    case 'claws':
      for (let k = -1; k <= 1; k++) {
        ink(c => {
          c.moveTo(cx + k * 44 - 20, cy - 100);
          c.quadraticCurveTo(cx + k * 44 + 30, cy - 10, cx + k * 44 - 4, cy + 110);
          c.quadraticCurveTo(cx + k * 44 + 6, cy - 10, cx + k * 44 - 20, cy - 100);
          c.closePath();
        }, '#1a1210');
      }
      break;
  }
  done(s);
}

/**
 * A round shield of planks with an iron rim and boss, painted on the front.
 * @param {!Object} s
 * @param {string} name
 * @param {number} style
 */
function shield(s, name, style) {
  const [x, y, w, h] = place(s, name, 256, 256);
  const {g} = s;
  clip(s, [x, y, w, h]);
  boards(s, [x, y, w, h], 52, '#8a6038');
  const cx = x + w / 2;
  const cy = y + h / 2;
  // painted halves or a ring, tinted
  g.save();
  g.beginPath();
  if (style === 0) {
    g.rect(x, y, w / 2, h);
  } else {
    g.arc(cx, cy, 90, 0, TAU);
    g.arc(cx, cy, 50, 0, TAU, true);
  }
  g.clip();
  g.fillStyle = 'rgba(230,220,210,0.8)';
  g.fillRect(x, y, w, h);
  g.restore();
  mask(s, true, c => {
    if (style === 0) {
      c.rect(x, y, w / 2, h);
    } else {
      c.arc(cx, cy, 90, 0, TAU);
      c.arc(cx, cy, 50, 0, TAU, true);
    }
  });
  g.lineWidth = 16;
  g.strokeStyle = '#2a2628';
  g.beginPath();
  g.arc(cx, cy, 118, 0, TAU);
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = '#6a6668';
  g.beginPath();
  g.arc(cx - 2, cy - 2, 120, Math.PI * 0.9, Math.PI * 1.6);
  g.stroke();
  s.mk.lineWidth = 18;
  s.mk.strokeStyle = '#000';
  s.mk.beginPath();
  s.mk.arc(cx, cy, 118, 0, TAU);
  s.mk.stroke();
  const boss = g.createRadialGradient(cx - 8, cy - 8, 2, cx, cy, 30);
  boss.addColorStop(0, '#a8a4a0');
  boss.addColorStop(0.5, '#4a4648');
  boss.addColorStop(1, '#1a1818');
  g.fillStyle = boss;
  g.beginPath();
  g.arc(cx, cy, 30, 0, TAU);
  g.fill();
  mask(s, false, c => c.arc(cx, cy, 31, 0, TAU));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    rivets(s, cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, 1, 5);
  }
  done(s);
}

/**
 * A window lit from inside: warm light, brightest low in the middle, and
 * lead bars or the dark edge of a hole.
 * @param {!Object} s
 * @param {string} name
 * @param {boolean} bars
 */
function litPane(s, name, bars) {
  const [x, y, w, h] = place(s, name, 128, 192);
  const {g} = s;
  clip(s, [x, y, w, h]);
  const glow = g.createRadialGradient(x + w / 2, y + h * 0.75, 4, x + w / 2, y + h * 0.6, h * 0.75);
  glow.addColorStop(0, '#ffe8a0');
  glow.addColorStop(0.45, '#f0a040');
  glow.addColorStop(1, '#8a3a10');
  g.fillStyle = glow;
  g.fillRect(x, y, w, h);
  // a shadow of something inside
  g.fillStyle = 'rgba(80,30,8,0.45)';
  g.beginPath();
  g.ellipse(x + w * 0.3, y + h * 0.85, w * 0.22, h * 0.3, 0, 0, TAU);
  g.fill();
  if (bars) {
    g.fillStyle = '#3a2410';
    g.fillRect(x + w / 2 - 4, y, 8, h);
    g.fillRect(x, y + h / 3 - 3, w, 7);
    g.fillRect(x, y + (2 * h) / 3 - 3, w, 7);
  }
  g.strokeStyle = 'rgba(40,20,8,0.9)';
  g.lineWidth = 14;
  g.strokeRect(x, y, w, h);
  done(s);
}

/**
 * A shop sign: a board in a dark frame with a painted picture.
 * @param {!Object} s
 * @param {string} name
 * @param {string} icon 'mug', 'meat' or 'bread'.
 */
function sign(s, name, icon) {
  const [x, y, w, h] = place(s, name, 256, 192);
  const {g} = s;
  clip(s, [x, y, w, h]);
  boards(s, [x, y, w, h], 64, '#9a6a3c');
  g.strokeStyle = '#2a1a10';
  g.lineWidth = 16;
  g.strokeRect(x + 8, y + 8, w - 16, h - 16);
  rivets(s, x + 14, y + 14, x + w - 14, y + 14, 5, 5);
  rivets(s, x + 14, y + h - 14, x + w - 14, y + h - 14, 5, 5);
  const cx = x + w / 2;
  const cy = y + h / 2;
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#1a100a';
  switch (icon) {
    case 'mug':
      g.fillStyle = '#c8a060';
      g.fillRect(cx - 40, cy - 40, 70, 90);
      g.strokeRect(cx - 40, cy - 40, 70, 90);
      g.beginPath();
      g.arc(cx + 34, cy + 5, 22, -Math.PI / 2, Math.PI / 2);
      g.stroke();
      g.fillStyle = '#f8f4e8';
      g.beginPath();
      g.ellipse(cx - 5, cy - 44, 46, 16, 0, 0, TAU);
      g.fill();
      g.stroke();
      break;
    case 'meat':
      g.fillStyle = '#b84a34';
      g.beginPath();
      g.ellipse(cx - 10, cy, 60, 40, -0.4, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#f0e4cc';
      g.beginPath();
      g.ellipse(cx - 10, cy, 30, 18, -0.4, 0, TAU);
      g.fill();
      g.fillRect(cx + 40, cy - 34, 50, 14);
      g.strokeRect(cx + 40, cy - 34, 50, 14);
      break;
    case 'bread':
      g.fillStyle = '#d0904a';
      g.beginPath();
      g.ellipse(cx, cy + 6, 74, 40, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.strokeStyle = '#7a4a20';
      for (const k of [-36, 0, 36]) {
        g.beginPath();
        g.moveTo(cx + k - 14, cy - 14);
        g.lineTo(cx + k + 14, cy + 22);
        g.stroke();
      }
      break;
  }
  done(s);
}

/**
 * Paints a tile of wood for beams and posts, grain running along v.
 * @param {!Object} s
 * @param {string} name
 * @param {string} base
 * @param {string=} kind 'beam', 'log' with bark, or 'plank' boards.
 */
function woodTile(s, name, base, kind = 'beam') {
  const [x, y, w, h] = place(s, name, 128, 512);
  const {g, r} = s;
  clip(s, [x, y, w, h]);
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
  done(s);
}

/**
 * Paints the THINGS atlas: hides, thatch, shingles, wood, iron, stone,
 * bone, banners, shields, floors and furs.
 * @return {!Object}
 */
function paintThings() {
  const s = surface(5);
  const hides = [
    ['hide0', '#e0c8a8', 'plain'],
    ['hide1', '#d8bc98', 'spots'],
    ['hide2', '#e4cca8', 'stripes'],
    ['hide3', '#d0b490', 'plain'],
    ['hide4', '#dcc4a0', 'fur'],
    ['hide5', '#e8d4b4', 'plain'],
    ['hide6', '#d4b892', 'spots'],
    ['hide7', '#e0c4a0', 'plain'],
  ];
  for (const [name, base, pattern] of hides) {
    const rect = place(s, name, 256, 256);
    clip(s, rect);
    hidePiece(s, rect, base, name < 'hide4' ? true : 'half', pattern);
    done(s);
  }
  let rect = place(s, 'thatch', 512, 512);
  clip(s, rect);
  thatch(s, rect);
  done(s);
  rect = place(s, 'shingles', 512, 512);
  clip(s, rect);
  shingles(s, rect);
  done(s);
  rect = place(s, 'scales', 512, 512);
  clip(s, rect);
  scales(s, rect);
  done(s);
  rect = place(s, 'rock', 512, 512);
  clip(s, rect);
  stones(s, rect, 64);
  done(s);
  rect = place(s, 'floor', 512, 512);
  clip(s, rect);
  boards(s, rect, 64, '#8a6038');
  rivets(s, rect[0], rect[1] + 20, rect[0] + 512, rect[1] + 20, 16, 3);
  done(s);
  woodTile(s, 'wood', '#5a361c');
  woodTile(s, 'woodDark', '#3e2412');
  woodTile(s, 'woodLight', '#8a6440');
  woodTile(s, 'log', '#6a4a30', 'log');
  woodTile(s, 'bleached', '#a89a86');
  woodTile(s, 'logDark', '#4a3420', 'log');
  woodTile(s, 'logRope', '#6a4a30', 'rope');
  woodTile(s, 'postIron', '#3e2412', 'banded');
  // iron plate with rivets
  rect = place(s, 'iron', 256, 256);
  clip(s, rect);
  {
    const [x, y, w, h] = rect;
    const fill = s.g.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, '#5a5658');
    fill.addColorStop(1, '#2a2628');
    s.g.fillStyle = fill;
    s.g.fillRect(x, y, w, h);
    dabs(s, rect, 120, 2, 10, ['#6a3a1c', '#4a2a18', '#7a7470'], 0.35);
    strokes(s, rect, 60, 30, 2, 0, ['#8a8684', '#1a1818'], 0.3);
    rivets(s, x + 16, y + 16, x + w - 16, y + 16, 7, 6);
    rivets(s, x + 16, y + h - 16, x + w - 16, y + h - 16, 7, 6);
  }
  done(s);
  // bone
  rect = place(s, 'bone', 128, 256);
  clip(s, rect);
  {
    const [x, y, w, h] = rect;
    const fill = s.g.createLinearGradient(x, 0, x + w, 0);
    fill.addColorStop(0, '#a89878');
    fill.addColorStop(0.4, '#f4ecd8');
    fill.addColorStop(1, '#c8b898');
    s.g.fillStyle = fill;
    s.g.fillRect(x, y, w, h);
    strokes(s, rect, 60, 40, 2, Math.PI / 2, ['#d8c8a8', '#fffaf0'], 0.4);
    for (let i = 0; i < 4; i++) {
      crack(s, x + s.r() * w, y + s.r() * h, 30, Math.PI / 2, 'rgba(120,100,70,0.6)');
    }
  }
  done(s);
  // fur rug, tinted
  rect = place(s, 'fur', 256, 256);
  clip(s, rect);
  hidePiece(s, rect, '#d8c0a0', false, 'fur');
  done(s);
  // a woven rug with a zigzag border, the field tinted
  rect = place(s, 'rug', 512, 256);
  clip(s, rect);
  {
    const [x, y, w, h] = rect;
    s.g.fillStyle = '#e0d0b8';
    s.g.fillRect(x, y, w, h);
    strokes(s, rect, 600, 10, 3, 0, ['#f0e4d0', '#c8b8a0'], 0.4);
    mask(s, true, c => c.rect(x, y, w, h));
    s.g.fillStyle = '#2a1a12';
    s.g.fillRect(x, y, w, 34);
    s.g.fillRect(x, y + h - 34, w, 34);
    s.g.fillStyle = '#e8c070';
    for (let k = 0; k < w; k += 32) {
      for (const yy of [y + 34, y + h - 34]) {
        s.g.beginPath();
        s.g.moveTo(x + k, yy);
        s.g.lineTo(x + k + 16, yy + (yy > y + h / 2 ? -22 : 22));
        s.g.lineTo(x + k + 32, yy);
        s.g.fill();
      }
    }
    s.g.fillStyle = '#2a1a12';
    for (let k = 0; k < 5; k++) {
      const cx = x + 64 + k * 96;
      s.g.beginPath();
      s.g.moveTo(cx, y + 80);
      s.g.lineTo(cx + 30, y + h / 2);
      s.g.lineTo(cx, y + h - 80);
      s.g.lineTo(cx - 30, y + h / 2);
      s.g.fill();
    }
    mask(s, false, c => {
      c.rect(x, y, w, 56);
      c.rect(x, y + h - 56, w, 56);
    });
  }
  done(s);
  // a crate: boards in a frame with iron corners
  rect = place(s, 'crate', 256, 256);
  clip(s, rect);
  {
    const [x, y, w, h] = rect;
    s.g.save();
    s.g.translate(x, y);
    for (let k = 0; k < 4; k++) {
      s.g.save();
      s.g.translate(0, k * 64);
      grain(s, 256, 64, shade('#a07848', 0.9 + s.r() * 0.2), 1);
      s.g.restore();
    }
    s.g.restore();
    timber(s, x + 16, y + h - 16, x + w - 16, y + 16, 30, '#7a5430', false);
    for (const [ax, ay, bx, by] of [
      [x, y + 14, x + w, y + 14],
      [x, y + h - 14, x + w, y + h - 14],
      [x + 14, y, x + 14, y + h],
      [x + w - 14, y, x + w - 14, y + h],
    ]) {
      timber(s, ax, ay, bx, by, 28, '#6a4628', false);
    }
    for (const [cx, cy] of [
      [x, y],
      [x + w - 34, y],
      [x, y + h - 34],
      [x + w - 34, y + h - 34],
    ]) {
      s.g.fillStyle = '#3a3638';
      s.g.fillRect(cx, cy, 34, 34);
      rivets(s, cx + 17, cy + 17, cx + 17, cy + 17, 1, 5);
    }
  }
  done(s);
  // barrel staves with iron hoops
  rect = place(s, 'barrel', 256, 256);
  clip(s, rect);
  {
    const [x, y, w, h] = rect;
    boards(s, rect, 32, '#8a5a32');
    for (const hy of [y + 30, y + h - 40]) {
      strap(s, x, hy, x + w, hy, 22);
    }
  }
  done(s);
  rect = place(s, 'barrelTop', 128, 128);
  clip(s, rect);
  boards(s, rect, 26, '#9a6a3c');
  s.g.strokeStyle = '#2a2628';
  s.g.lineWidth = 10;
  s.g.beginPath();
  s.g.arc(rect[0] + 64, rect[1] + 64, 58, 0, TAU);
  s.g.stroke();
  done(s);
  banner(s, 'bannerSkull', 'skull');
  banner(s, 'bannerAxes', 'axes');
  banner(s, 'bannerClaws', 'claws');
  shield(s, 'shield0', 0);
  shield(s, 'shield1', 1);
  rect = place(s, 'flowers', 128, 64);
  clip(s, rect);
  s.g.fillStyle = '#3a5a20';
  s.g.fillRect(...rect);
  dabs(s, rect, 40, 3, 7, ['#2a4a18', '#5a8a30', '#4a7028'], 0.9);
  dabs(s, rect, 26, 3, 5, ['#e02818', '#f04030', '#ffd040', '#f0f0e0', '#c02060'], 1);
  done(s);
  litPane(s, 'litPane', true);
  litPane(s, 'litHole', false);
  sign(s, 'signMug', 'mug');
  sign(s, 'signMeat', 'meat');
  sign(s, 'signBread', 'bread');
  // plain dark for insides of chimneys, doorways and such
  rect = place(s, 'dark', 64, 64);
  s.g.fillStyle = '#120c08';
  s.g.fillRect(...rect);
  // plain white for flat painted bits
  rect = place(s, 'white', 64, 64);
  s.g.fillStyle = '#f0e8dc';
  s.g.fillRect(...rect);
  s.mk.fillStyle = '#fff';
  s.mk.fillRect(...rect);
  return s;
}

/**
 * Paints the WALLS atlas: one tile per kind of bay, plus the plinth.
 * @return {!Object}
 */
function paintWalls() {
  const s = surface(3);
  for (const kind of [
    'plain',
    'brace',
    'cross',
    'mann',
    'curved',
    'winRed',
    'winWood',
    'winShut',
    'winCross',
    'door',
    'doorHide',
    'barn',
    'attic',
    'atticWin',
    'adobe',
    'adobeWin',
    'planks',
    'planksWin',
    'logs',
    'logsWin',
    'stone',
    'stoneWin',
    'stoneSlit',
    'doorStone',
    'doorLogs',
    'doorPlanks',
    'doorAdobe',
  ]) {
    bay(s, kind);
  }
  const rect = place(s, 'plinth', 1024, 256);
  clip(s, rect);
  stones(s, rect, 92);
  done(s);
  return s;
}

/**
 * Turns painted surfaces into one texture, stacked top to bottom, the masks
 * going into alpha: 255 where tinted, 128 where not.
 * @param {!Array<!Object>} surfaces
 * @return {!THREE.DataTexture}
 */
function textureOf(surfaces) {
  const d = new Uint8Array(S * S * 4 * surfaces.length);
  surfaces.forEach((s, k) => {
    const img = s.g.getImageData(0, 0, S, S).data;
    const m = s.mk.getImageData(0, 0, S, S).data;
    for (let i = 3; i < img.length; i += 4) {
      img[i] = 128 + (m[i - 3] >> 1);
    }
    d.set(img, k * img.length);
  });
  const tex = new THREE.DataTexture(d, S, S * surfaces.length);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paints both atlases into one texture, walls above things, so all houses
 * share one material.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvases: !Array<!HTMLCanvasElement>}}
 */
export function paintAtlases() {
  const w = paintWalls();
  const t = paintThings();
  const tile = {};
  [w, t].forEach((s, k) => {
    for (const [name, [x0, y0, x1, y1]] of Object.entries(s.tiles)) {
      if (name in tile) {
        throw new Error(`tile ${name} is in both atlases`);
      }
      tile[name] = [x0, (k + y0) / 2, x1, (k + y1) / 2];
    }
  });
  return {map: textureOf([w, t]), tile, canvases: [w.g.canvas, t.g.canvas]};
}
