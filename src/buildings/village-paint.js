/**
 * @fileoverview The painted atlas of the village landmarks: Röckelein's
 * iron, concrete and heaps, the market's goods and signs, the
 * kindergarten's shingles and windows, the hall's hides and timbers.
 *
 * One canvas of 2048 px. Like the house atlas, the alpha channel is a mask:
 * 1 where the vertex colour tints the paint, 0.5 where it keeps its own
 * colour (see tintedMaterial() in house-mesh.js).
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';

const S = 2048;
const TAU = Math.PI * 2;
// Cinzel, the font of the game's titles, if it loads in time.
const FONT = await Promise.race([
  document.fonts.load('800 64px Cinzel').then(f => (f.length ? 'Cinzel' : 'Georgia')),
  new Promise(done => setTimeout(() => done('Georgia'), 2500)),
]).catch(() => 'Georgia');

/**
 * A colour made lighter or darker, as a CSS string.
 * @param {string} hex
 * @param {number} f
 * @param {number=} a Opacity.
 * @return {string}
 */
function shade(hex, f, a = 1) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * f)));
  return `rgba(${r},${g},${b},${a})`;
}

/** The canvas, its mask, a skyline packer and the tiles placed so far. */
const P = {g: null, mk: null, r: rng(77), sky: new Array(S / 32).fill(0), tiles: {}};

/**
 * Finds room for a tile and remembers its texture coordinates, a few pixels
 * inside so mipmaps do not bleed in from the neighbours.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @return {!Array<number>} x, y, w, h in pixels.
 */
function place(name, w, h) {
  const cols = Math.ceil(w / 32);
  let best = -1;
  let top = Infinity;
  for (let c = 0; c + cols <= P.sky.length; c++) {
    const y = Math.max(...P.sky.slice(c, c + cols));
    if (y < top) {
      top = y;
      best = c;
    }
  }
  if (top + h > S) {
    throw new Error(`village atlas full at ${name}`);
  }
  P.sky.fill(top + h, best, best + cols);
  const x = best * 32;
  const k = 3;
  P.tiles[name] = [(x + k) / S, (top + k) / S, (x + w - k) / S, (top + h - k) / S];
  P.g.save();
  P.g.beginPath();
  P.g.rect(x, top, w, h);
  P.g.clip();
  return [x, top, w, h];
}

/** Ends the clip of the last place(). */
function done() {
  P.g.restore();
}

/**
 * Marks a rectangle of the mask as tinted (true) or kept (false).
 * @param {!Array<number>} box
 * @param {boolean} tint
 */
function mask(box, tint) {
  P.mk.fillStyle = tint ? '#fff' : '#000';
  P.mk.fillRect(...box);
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
function dabs(box, n, r0, r1, colors, alpha) {
  const {g, r} = P;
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
 * @param {!Array<number>} box
 * @param {number} n
 * @param {number} len
 * @param {number} width
 * @param {number} angle
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function strokes(box, n, len, width, angle, colors, alpha) {
  const {g, r} = P;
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
 * Round rivets in a row.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 */
function rivets(x0, y0, x1, y1, n, size) {
  const {g} = P;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.7)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = '#56585e';
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(235,235,230,0.85)';
    g.beginPath();
    g.arc(x - size * 0.35, y - size * 0.35, size * 0.38, 0, TAU);
    g.fill();
  }
}

/**
 * A rectangle with a lit top left edge and a dark bottom right one.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {string} base
 * @param {number=} e Edge width.
 */
function bevel(x, y, w, h, base, e = 4) {
  const {g} = P;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = shade(base, 1.45, 0.8);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shade(base, 0.45, 0.85);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * Rust or rain running down from points along a line.
 * @param {!Array<number>} box
 * @param {number} n
 * @param {string} color
 * @param {number} alpha
 */
function streaks(box, n, color, alpha) {
  const {g, r} = P;
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3] * 0.4;
    const len = 20 + r() * box[3] * 0.6;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shade(color, 1, alpha));
    grad.addColorStop(1, shade(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 2 + r() * 5, len);
  }
}

/**
 * Lettering with a dark outline and a soft drop shadow.
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {string} line
 * @param {number=} maxW
 * @param {string=} face
 */
function letters(text, x, y, size, fill, line, maxW = 9999, face = FONT) {
  const {g} = P;
  g.font = `800 ${size}px ${face}, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = g.measureText(text).width;
  g.save();
  g.translate(x, y);
  if (w > maxW) {
    g.scale(maxW / w, 1);
  }
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillText(text, 3, 4);
  g.lineWidth = size * 0.14;
  g.strokeStyle = line;
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

// ------------------------------------------------------------- materials

/**
 * Wood grain along x over a box, with a bevel.
 * @param {!Array<number>} box
 * @param {string} base
 */
function grain(box, base) {
  const {g, r} = P;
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
  lit.addColorStop(0, shade(base, 1.5, 0.6));
  lit.addColorStop(0.2, shade(base, 1, 0));
  lit.addColorStop(0.8, shade(base, 1, 0));
  lit.addColorStop(1, shade(base, 0.35, 0.8));
  g.fillStyle = lit;
  g.fillRect(x, y, w, h);
}

/** Flat colours to tint, and dark. */
function flats() {
  let b = place('white', 64, 64);
  P.g.fillStyle = '#f4f4f4';
  P.g.fillRect(...b);
  dabs(b, 30, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  mask(b, true);
  done();
  b = place('dark', 64, 64);
  P.g.fillStyle = '#16120e';
  P.g.fillRect(...b);
  mask(b, false);
  done();
  b = place('glass', 64, 64);
  const grad = P.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1] + 64);
  grad.addColorStop(0, '#5a7a8c');
  grad.addColorStop(1, '#1c2a38');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  mask(b, false);
  done();
}

/** Precast concrete: a light grey to tint, pores, seams and rain streaks. */
function concrete() {
  const b = place('conc', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#dcdad4';
  P.g.fillRect(...b);
  dabs(b, 260, 4, 22, ['#e8e6e0', '#cfccc4', '#d6d2ca', '#f0eee8'], 0.4);
  dabs(b, 500, 0.6, 1.8, ['#8a8680', '#a09c94'], 0.6);
  streaks(b, 18, '#7a746a', 0.25);
  // panel joints and lifting anchors
  P.g.fillStyle = 'rgba(70,64,58,0.7)';
  P.g.fillRect(x, y, w, 3);
  P.g.fillRect(x, y, 3, h);
  P.g.fillStyle = 'rgba(255,255,255,0.4)';
  P.g.fillRect(x + 3, y + 3, w - 3, 2);
  const grime = P.g.createLinearGradient(0, y + h * 0.7, 0, y + h);
  grime.addColorStop(0, 'rgba(90,80,64,0)');
  grime.addColorStop(1, 'rgba(90,80,64,0.35)');
  P.g.fillStyle = grime;
  P.g.fillRect(...b);
  mask(b, true);
  done();
}

/** The concrete of a yard to tint: smooth, joints on two edges, cracks, oil. */
function yardConcrete() {
  const b = place('yardConc', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d8d6d0';
  P.g.fillRect(...b);
  dabs(b, 220, 6, 30, ['#e2e0da', '#cecbc4', '#d4d2cc'], 0.35);
  dabs(b, 600, 0.6, 1.6, ['#9a968e', '#b0aca4'], 0.5);
  dabs(b, 3, 10, 26, ['#5a5650'], 0.12);
  P.g.fillStyle = 'rgba(90,86,80,0.55)';
  P.g.fillRect(x, y, w, 2);
  P.g.fillRect(x, y, 2, h);
  for (let i = 0; i < 2; i++) {
    const cx = x + P.r() * w;
    const cy = y + P.r() * h;
    P.g.strokeStyle = 'rgba(100,96,90,0.5)';
    P.g.lineWidth = 1.2;
    P.g.beginPath();
    P.g.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      P.g.lineTo(cx + (P.r() - 0.5) * 60 + k * 8, cy + (P.r() - 0.5) * 60);
    }
    P.g.stroke();
  }
  mask(b, true);
  done();
}

/** Corrugated iron sheets to tint, riveted at top and bottom, rust running. */
function corrugated() {
  const b = place('corr', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = P.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#b8b8b8');
    grad.addColorStop(0.35, '#f4f4f4');
    grad.addColorStop(0.6, '#d8d8d8');
    grad.addColorStop(1, '#8c8c8c');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i, y, 16, h);
  }
  dabs(b, 120, 3, 14, ['#c8c8c8', '#ffffff'], 0.18);
  mask(b, true);
  streaks(b, 14, '#8a4a20', 0.45);
  for (const yy of [y + 12, y + h - 12]) {
    P.g.fillStyle = 'rgba(40,40,44,0.5)';
    P.g.fillRect(x, yy - 6, w, 12);
    rivets(x + 8, yy, x + w - 8, yy, 9, 4);
  }
  done();
}

/** A corrugated roof of fibre cement to tint, its ribs running down. */
function roofSheet() {
  const b = place('roofSheet', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 21) {
    const grad = P.g.createLinearGradient(x + i, 0, x + i + 21, 0);
    grad.addColorStop(0, '#9c9c98');
    grad.addColorStop(0.4, '#e6e6e0');
    grad.addColorStop(1, '#a4a49e');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i, y, 21, h);
  }
  dabs(b, 90, 4, 20, ['#7a7a6a', '#8a8c70', '#c8c8c0'], 0.2);
  dabs([x, y + h * 0.75, w, h * 0.25], 40, 4, 12, ['#5a6a3a', '#6a7a40'], 0.25);
  // overlap of the sheets
  P.g.fillStyle = 'rgba(30,30,30,0.35)';
  P.g.fillRect(x, y + h - 6, w, 6);
  mask(b, true);
  done();
}

/** A glazed skylight strip with iron glazing bars. */
function skylight() {
  const b = place('skylight', 128, 256);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#d8e8e8');
  grad.addColorStop(0.5, '#90aab0');
  grad.addColorStop(1, '#b8ccc8');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  dabs(b, 30, 6, 20, ['#f0f8f8', '#6a8088'], 0.25);
  P.g.fillStyle = '#3a3c42';
  for (let i = 0; i <= w; i += 32) {
    P.g.fillRect(x + i - 3, y, 6, h);
  }
  P.g.fillRect(x, y, w, 6);
  P.g.fillRect(x, y + h - 6, w, 6);
  mask(b, false);
  done();
}

/** A ribbon of small iron-framed windows. */
function bandWindows() {
  const b = place('bandWin', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#2c2e34';
  P.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      const px = x + 10 + i * 61;
      const py = y + 12 + j * 54;
      const grad = P.g.createLinearGradient(px, py, px + 52, py + 48);
      grad.addColorStop(0, '#9ab4c0');
      grad.addColorStop(1, '#2a3c4c');
      P.g.fillStyle = grad;
      P.g.fillRect(px, py, 52, 46);
      P.g.fillStyle = 'rgba(255,255,255,0.35)';
      P.g.beginPath();
      P.g.moveTo(px + 6, py + 40);
      P.g.lineTo(px + 22, py + 4);
      P.g.lineTo(px + 30, py + 4);
      P.g.lineTo(px + 14, py + 40);
      P.g.fill();
    }
  }
  rivets(x + 6, y + 6, x + w - 6, y + 6, 8, 3);
  rivets(x + 6, y + h - 6, x + w - 6, y + h - 6, 8, 3);
  mask(b, false);
  done();
}

/** A sectional iron gate to tint, framed in dark riveted iron. */
function gate() {
  const b = place('gate', 256, 256);
  const [x, y, w, h] = b;
  for (let j = 0; j < 8; j++) {
    bevel(x + 14, y + 14 + j * 29, w - 28, 29, '#d0d0d0', 3);
  }
  dabs(b, 80, 3, 14, ['#b0b0b0', '#e0e0e0'], 0.2);
  mask(b, true);
  streaks(b, 6, '#6a3a1a', 0.3);
  P.g.fillStyle = '#2a2a30';
  P.g.fillRect(x, y, w, 14);
  P.g.fillRect(x, y, 14, h);
  P.g.fillRect(x + w - 14, y, 14, h);
  mask([x, y, w, 14], false);
  mask([x, y, 14, h], false);
  mask([x + w - 14, y, 14, h], false);
  rivets(x + 7, y + 10, x + 7, y + h - 10, 8, 3.5);
  rivets(x + w - 7, y + 10, x + w - 7, y + h - 10, 8, 3.5);
  // a window row in the gate
  for (let i = 0; i < 4; i++) {
    P.g.fillStyle = '#26323c';
    P.g.fillRect(x + 26 + i * 54, y + 75, 42, 20);
    P.g.fillStyle = 'rgba(160,190,200,0.5)';
    P.g.fillRect(x + 28 + i * 54, y + 77, 18, 8);
  }
  mask([x + 24, y + 73, w - 48, 24], false);
  done();
}

/** Riveted iron plates to tint: silos, hoppers, machine housings. */
function ironPlates() {
  const b = place('iron', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d8d8d8';
  P.g.fillRect(...b);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const px = x + i * 128 + (j % 2) * 64;
      bevel(px, y + j * 128, 128, 128, '#d4d4d4', 5);
      bevel(px - 256, y + j * 128, 128, 128, '#d4d4d4', 5);
    }
  }
  dabs(b, 160, 3, 18, ['#c0c0c0', '#ececec', '#b4b4b4'], 0.25);
  strokes(b, 40, 18, 1.5, 0.2, ['#f8f8f8', '#909090'], 0.35);
  mask(b, true);
  streaks(b, 10, '#7a3a14', 0.4);
  for (let j = 0; j <= 2; j++) {
    rivets(x + 6, y + j * 128 - (j === 2 ? 8 : j === 0 ? -8 : 0), x + w - 6, y + j * 128 - (j === 2 ? 8 : j === 0 ? -8 : 0), 12, 3.5);
  }
  done();
}

/** A broad dark iron band with big rivets. */
function ironBand() {
  const b = place('ironBand', 256, 64);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#76727a');
  grad.addColorStop(0.3, '#4a464e');
  grad.addColorStop(1, '#1c1a20');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  dabs(b, 30, 2, 6, ['#7a3a1a', '#5a2a14'], 0.5);
  rivets(x + 10, y + h / 2, x + w - 10, y + h / 2, 7, 6);
  mask(b, false);
  done();
}

/** Yellow and black warning stripes. */
function hazard() {
  const b = place('hazard', 256, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8b818';
  P.g.fillRect(...b);
  P.g.fillStyle = '#1a1816';
  for (let i = -64; i < w + 64; i += 48) {
    P.g.beginPath();
    P.g.moveTo(x + i, y + h);
    P.g.lineTo(x + i + 24, y + h);
    P.g.lineTo(x + i + 24 + h, y);
    P.g.lineTo(x + i + h, y);
    P.g.fill();
  }
  dabs(b, 40, 2, 8, ['#5a4a3a', '#8a7a5a'], 0.35);
  mask(b, false);
  done();
}

/** A rubber conveyor belt with cleats, gravel on it. */
function belt() {
  const b = place('belt', 256, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#2a2826';
  P.g.fillRect(...b);
  for (let i = 0; i < w; i += 22) {
    P.g.fillStyle = '#4a4642';
    P.g.fillRect(x + i, y + 6, 5, h - 12);
  }
  dabs([x, y + 14, w, h - 28], 90, 1.5, 5, ['#c8b48a', '#9a9284', '#d8c8a0'], 0.8);
  mask(b, false);
  done();
}

/** A lattice girder to tint: diagonal struts with gussets on dark. */
function truss() {
  const b = place('truss', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1e2024';
  P.g.fillRect(...b);
  const bar = (x0, y0, x1, y1, t) => {
    P.g.strokeStyle = '#c8c8c8';
    P.g.lineWidth = t;
    P.g.lineCap = 'butt';
    P.g.beginPath();
    P.g.moveTo(x0, y0);
    P.g.lineTo(x1, y1);
    P.g.stroke();
    P.mk.strokeStyle = '#fff';
    P.mk.lineWidth = t;
    P.mk.beginPath();
    P.mk.moveTo(x0, y0);
    P.mk.lineTo(x1, y1);
    P.mk.stroke();
  };
  mask(b, false);
  bar(x, y + 10, x + w, y + 10, 20);
  bar(x, y + h - 10, x + w, y + h - 10, 20);
  for (let i = 0; i < 4; i++) {
    bar(x + i * 64, y + 10, x + i * 64 + 32, y + h - 10, 12);
    bar(x + i * 64 + 32, y + h - 10, x + i * 64 + 64, y + 10, 12);
  }
  dabs(b, 50, 2, 6, ['#ffffff', '#909090'], 0.25);
  for (let i = 0; i <= 8; i++) {
    rivets(x + i * 32, y + (i % 2 ? h - 10 : 10), x + i * 32, y + (i % 2 ? h - 10 : 10), 1, 4);
  }
  done();
}

/** Sand or gravel heaped up, light, for the tint to colour. */
function heap() {
  const b = place('heap', 256, 256);
  P.g.fillStyle = '#d8d4cc';
  P.g.fillRect(...b);
  dabs(b, 260, 6, 22, ['#e4e0d8', '#ccc8c0', '#f0ece4'], 0.35);
  dabs(b, 1400, 0.8, 2.4, ['#f8f4ec', '#b0aca4', '#9a968e', '#ffffff'], 0.6);
  strokes(b, 60, 40, 3, 0.1, ['#b8b4ac', '#f4f0e8'], 0.25);
  mask(b, true);
  done();
}

/** Coarse grey gravel and pebbles. */
function gravel() {
  const b = place('gravel', 256, 256);
  P.g.fillStyle = '#8a8680';
  P.g.fillRect(...b);
  const {r} = P;
  for (let i = 0; i < 700; i++) {
    const px = b[0] + r() * 256;
    const py = b[1] + r() * 256;
    const rr = 2 + r() * 5;
    const c = ['#a8a49c', '#76726c', '#c4beb4', '#9a9088', '#b0a898'][(r() * 5) | 0];
    P.g.fillStyle = 'rgba(30,28,24,0.5)';
    P.g.beginPath();
    P.g.ellipse(px + 1, py + 1.5, rr, rr * 0.75, 0, 0, TAU);
    P.g.fill();
    P.g.fillStyle = c;
    P.g.beginPath();
    P.g.ellipse(px, py, rr, rr * 0.75, r(), 0, TAU);
    P.g.fill();
  }
  mask(b, true);
  done();
}

/** The smooth top of precast slabs to tint, with lifting loops. */
function slab() {
  const b = place('slab', 256, 256);
  const [x, y] = b;
  P.g.fillStyle = '#d4d2cc';
  P.g.fillRect(...b);
  dabs(b, 200, 4, 18, ['#c8c6c0', '#e0ded8'], 0.35);
  dabs(b, 300, 0.5, 1.5, ['#8a8680'], 0.5);
  mask(b, true);
  for (const [lx, ly] of [
    [60, 60],
    [196, 60],
    [60, 196],
    [196, 196],
  ]) {
    P.g.strokeStyle = '#4a3a2a';
    P.g.lineWidth = 4;
    P.g.beginPath();
    P.g.arc(x + lx, y + ly, 8, Math.PI, 0);
    P.g.stroke();
  }
  // the lattice girders of a filigree slab
  P.g.strokeStyle = 'rgba(90,70,50,0.8)';
  P.g.lineWidth = 3;
  for (const lx of [40, 128, 216]) {
    P.g.beginPath();
    for (let k = 0; k <= 16; k++) {
      P.g.lineTo(x + lx + (k % 2 ? 6 : -6), y + k * 16);
    }
    P.g.stroke();
  }
  done();
}

/** Stacked hollow concrete blocks to tint. */
function blocks() {
  const b = place('blocks', 256, 256);
  const [x, y] = b;
  P.g.fillStyle = '#8a8884';
  P.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 5; i++) {
      const bx = x + i * 64 + (j % 2) * 32;
      bevel(bx + 2, y + j * 32 + 2, 60, 28, '#d0cec8', 3);
      P.g.fillStyle = 'rgba(60,58,54,0.55)';
      P.g.fillRect(bx + 12, y + j * 32 + 10, 14, 12);
      P.g.fillRect(bx + 36, y + j * 32 + 10, 14, 12);
    }
  }
  dabs(b, 300, 0.5, 1.8, ['#7a7670'], 0.5);
  mask(b, true);
  done();
}

/** The side of a wooden pallet. */
function pallet() {
  const b = place('pallet', 256, 64);
  const [x, y, w] = b;
  P.g.fillStyle = '#1a140e';
  P.g.fillRect(...b);
  grain([x, y, w, 14], '#b8905a');
  grain([x, y + 50, w, 14], '#a8804a');
  for (const bx of [0, 112, 224]) {
    grain([x + bx, y + 14, 32, 36], '#9a7044');
  }
  mask(b, false);
  done();
}

/** The end of a concrete pipe ring, to tint. */
function pipeEnd() {
  const b = place('pipeEnd', 128, 128);
  const [x, y] = b;
  P.g.fillStyle = '#d0cec8';
  P.g.fillRect(...b);
  dabs(b, 60, 2, 8, ['#c0beb8', '#e0ded8'], 0.4);
  P.g.fillStyle = '#3a3834';
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 44, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = 'rgba(255,255,255,0.4)';
  P.g.lineWidth = 3;
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 46, Math.PI * 0.9, Math.PI * 1.6);
  P.g.stroke();
  mask(b, true);
  done();
}

/** A gear wheel on dark iron, for the top of a drum. */
function cog() {
  const b = place('cog', 128, 128);
  const [x, y] = b;
  P.g.fillStyle = '#2a2a2e';
  P.g.fillRect(...b);
  P.g.fillStyle = '#b08a3a';
  P.g.beginPath();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const rr = k % 2 ? 50 : 62;
    P.g.lineTo(x + 64 + Math.cos(a) * rr, y + 64 + Math.sin(a) * rr);
  }
  P.g.fill();
  P.g.fillStyle = '#7a5a24';
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 26, 0, TAU);
  P.g.fill();
  rivets(x + 64, y + 64, x + 64, y + 64, 1, 10);
  mask(b, false);
  done();
}

// ----------------------------------------------------------------- signs

/** Röckelein's sign: a blue square with a red R, white letters below. */
function logoR() {
  const b = place('logoR', 256, 256);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#f2f2ee', 6);
  bevel(x + 28, y + 18, 200, 160, '#2a58a8', 6);
  // the R: white field, red letter
  P.g.fillStyle = '#ffffff';
  P.g.fillRect(x + 58, y + 34, 140, 128);
  letters('R', x + 128, y + 102, 150, '#d42a1c', '#7a1008', 999, 'Georgia');
  bevel(x + 14, y + 192, 228, 50, '#2a58a8', 4);
  letters('RÖCKELEIN', x + 128, y + 218, 34, '#ffffff', '#102a5a', 210);
  rivets(x + 12, y + 10, x + w - 12, y + 10, 6, 4);
  mask(b, false);
  done();
}

/**
 * A long board with lettering.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {string} text
 * @param {string} plate
 * @param {string} ink
 * @param {string} line
 * @param {boolean} wood A board of planks with iron corners, else a plate.
 */
function board(name, w, h, text, plate, ink, line, wood) {
  const b = place(name, w, h);
  const [x, y] = b;
  if (wood) {
    for (let j = 0; j < h; j += h / 2) {
      grain([x, y + j, w, h / 2], plate);
    }
    for (const [cx, cy] of [
      [x, y],
      [x + w - 40, y],
      [x, y + h - 40],
      [x + w - 40, y + h - 40],
    ]) {
      P.g.fillStyle = '#3a3638';
      P.g.fillRect(cx, cy, 40, 40);
      rivets(cx + 20, cy + 20, cx + 20, cy + 20, 1, 6);
    }
  } else {
    bevel(x, y, w, h, '#1a1c22', 6);
    bevel(x + 8, y + 8, w - 16, h - 16, plate, 5);
    rivets(x + 4, y + 4, x + w - 4, y + 4, Math.round(w / 64), 3);
    rivets(x + 4, y + h - 4, x + w - 4, y + h - 4, Math.round(w / 64), 3);
  }
  letters(text, x + w / 2, y + h / 2 + 4, h * 0.56, ink, line, w - 70);
  mask(b, false);
  done();
}

/** "Villa Kunterbunt" in bright letters of every colour on a white board. */
function kigaSign() {
  const b = place('signKiga', 1024, 128);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#f6f0e0', 5);
  const text = 'VILLA KUNTERBUNT';
  const colors = ['#e83a8a', '#f0a020', '#3aa0e0', '#e8d020', '#8a3ad0', '#3ac04a', '#e8402a'];
  P.g.font = `800 92px ${FONT}, Georgia, serif`;
  const total = P.g.measureText(text).width;
  const k = Math.min(1, (w - 60) / total);
  let at = x + (w - total * k) / 2;
  [...text].forEach((ch, i) => {
    const cw = P.g.measureText(ch).width * k;
    if (ch !== ' ') {
      letters(ch, at + cw / 2, y + h / 2 + 4 + (i % 2 ? -5 : 5), 92 * k, colors[i % colors.length], '#3a2a1a');
    }
    at += cw;
    P.g.font = `800 92px ${FONT}, Georgia, serif`;
  });
  mask(b, false);
  done();
}

// ----------------------------------------------------------------- walls

/**
 * Light plaster to tint, mottled, darker towards the foot.
 * @param {!Array<number>} box
 */
function plasterIn(box) {
  const [x, y, w, h] = box;
  const fill = P.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#f4ecdc');
  fill.addColorStop(0.7, '#e8dcc6');
  fill.addColorStop(1, '#cbb99c');
  P.g.fillStyle = fill;
  P.g.fillRect(...box);
  dabs(box, (w * h) / 300, 4, 16, ['#faf4e6', '#e0d2b8', '#efe4cc'], 0.35);
  strokes(box, (w * h) / 600, 14, 3, -0.3, ['#fbf6ea', '#d4c4a4'], 0.3);
  mask(box, true);
}

/** Plain plaster. */
function plasterTile() {
  const b = place('plaster', 256, 256);
  plasterIn(b);
  done();
}

/**
 * A white-framed window, four panes, in plaster.
 * @param {string} name
 * @param {boolean} kids Paper drawings and flowers stuck to the panes.
 */
function whiteWindow(name, kids) {
  const b = place(name, 256, 256);
  const [x, y] = b;
  plasterIn(b);
  // a window 1.4 m wide from 0.9 m to 2.4 m in a bay 2.4 m by 3.2 m
  const wx = x + 50;
  const wy = y + 64;
  const ww = 156;
  const wh = 118;
  P.g.fillStyle = 'rgba(40,30,20,0.35)';
  P.g.fillRect(wx - 4, wy - 2, ww + 12, wh + 14);
  bevel(wx - 8, wy - 8, ww + 16, wh + 16, '#f4f4f0', 4);
  for (const [px, py, pw, ph] of [
    [wx, wy, ww / 2 - 4, wh],
    [wx + ww / 2 + 4, wy, ww / 2 - 4, wh],
  ]) {
    const grad = P.g.createLinearGradient(px, py, px + pw, py + ph);
    grad.addColorStop(0, '#6a8aa0');
    grad.addColorStop(1, '#1e2c3a');
    P.g.fillStyle = grad;
    P.g.fillRect(px, py, pw, ph);
    // net curtains
    P.g.fillStyle = 'rgba(240,240,250,0.45)';
    P.g.fillRect(px, py + ph * 0.45, pw, ph * 0.55);
    P.g.fillStyle = 'rgba(255,255,255,0.3)';
    P.g.beginPath();
    P.g.moveTo(px + 8, py + ph - 10);
    P.g.lineTo(px + pw * 0.5, py + 8);
    P.g.lineTo(px + pw * 0.7, py + 8);
    P.g.lineTo(px + 24, py + ph - 10);
    P.g.fill();
  }
  if (kids) {
    const colors = ['#e83a8a', '#f0c020', '#3aa0e0', '#3ac04a', '#e8602a'];
    for (let i = 0; i < 5; i++) {
      const px = wx + 10 + P.r() * (ww - 50);
      const py = wy + 10 + P.r() * (wh * 0.4);
      P.g.fillStyle = '#fffaf0';
      P.g.fillRect(px, py, 34, 28);
      dabs([px + 4, py + 4, 26, 20], 6, 2, 6, colors, 0.9);
    }
    // a paper flower
    for (let k = 0; k < 6; k++) {
      P.g.fillStyle = colors[k % 5];
      P.g.beginPath();
      P.g.arc(wx + ww - 30 + Math.cos(k) * 12, wy + wh - 40 + Math.sin(k) * 12, 9, 0, TAU);
      P.g.fill();
    }
  }
  // sill
  bevel(wx - 14, wy + wh + 6, ww + 28, 12, '#d8d8d0', 3);
  mask([wx - 14, wy - 8, ww + 28, wh + 28], false);
  done();
}

/** A glass door, white frame, in plaster. */
function glassDoor() {
  const b = place('doorGlass', 256, 256);
  const [x, y] = b;
  plasterIn(b);
  bevel(x + 40, y + 72, 176, 184, '#f0f0ec', 5);
  for (const px of [x + 52, x + 132]) {
    const grad = P.g.createLinearGradient(px, y + 84, px + 72, y + 256);
    grad.addColorStop(0, '#7a9ab0');
    grad.addColorStop(1, '#22303e');
    P.g.fillStyle = grad;
    P.g.fillRect(px, y + 84, 72, 172);
    P.g.fillStyle = '#c0c0b8';
    P.g.fillRect(px + (px > x + 100 ? 6 : 58), y + 160, 8, 36);
  }
  mask([x + 40, y + 72, 176, 184], false);
  done();
}

/**
 * A timber frame: dark oak posts, braces and a window or not, over plaster
 * to tint, like the houses of the village.
 * @param {string} name
 * @param {boolean} win
 */
function timberBay(name, win) {
  const b = place(name, 256, 256);
  const [x, y, w, h] = b;
  plasterIn(b);
  const oak = '#4f3019';
  const beam = (x0, y0, x1, y1, t) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    P.g.save();
    P.g.translate(x0, y0);
    P.g.rotate(Math.atan2(y1 - y0, x1 - x0));
    P.g.fillStyle = 'rgba(30,18,8,0.35)';
    P.g.fillRect(-2, t / 2 - 2, len + 4, 7);
    grain([0, -t / 2, len, t], oak);
    P.g.restore();
    P.mk.save();
    P.mk.translate(x0, y0);
    P.mk.rotate(Math.atan2(y1 - y0, x1 - x0));
    P.mk.fillStyle = '#000';
    P.mk.fillRect(-1, -t / 2 - 1, len + 2, t + 2);
    P.mk.restore();
  };
  if (win) {
    const wx = x + 64;
    const wy = y + 70;
    bevel(wx - 10, wy - 10, 148, 128, '#5a3a20', 6);
    const grad = P.g.createLinearGradient(wx, wy, wx + 128, wy + 108);
    grad.addColorStop(0, '#3a4c5c');
    grad.addColorStop(1, '#141c26');
    P.g.fillStyle = grad;
    P.g.fillRect(wx, wy, 128, 108);
    const warm = P.g.createRadialGradient(wx + 64, wy + 100, 4, wx + 64, wy + 100, 90);
    warm.addColorStop(0, 'rgba(220,140,50,0.5)');
    warm.addColorStop(1, 'rgba(220,140,50,0)');
    P.g.fillStyle = warm;
    P.g.fillRect(wx, wy, 128, 108);
    P.g.fillStyle = '#4f3019';
    P.g.fillRect(wx + 60, wy, 8, 108);
    P.g.fillRect(wx, wy + 50, 128, 8);
    mask([wx - 10, wy - 10, 148, 128], false);
    beam(x + 20, y + h - 60, x + 54, y + h - 20, 16);
    beam(x + w - 20, y + h - 60, x + w - 54, y + h - 20, 16);
  } else {
    beam(x + 20, y + h - 20, x + w - 20, y + 20, 22);
    beam(x + 20, y + 20, x + w - 20, y + h - 20, 22);
  }
  beam(x, y + 12, x + w, y + 12, 24);
  beam(x, y + h - 12, x + w, y + h - 12, 24);
  beam(x + 12, y, x + 12, y + h, 24);
  beam(x + w - 12, y, x + w - 12, y + h, 24);
  done();
}

/**
 * A row of goods standing on a shelf line: jars with lids, boxes, bottles
 * or fruit heaped in baskets.
 * @param {number} x
 * @param {number} base The shelf line.
 * @param {number} w
 * @param {string} kind
 */
function goodsRow(x, base, w, kind) {
  const {g, r} = P;
  const colors = ['#d83a2a', '#f0c030', '#3a7ad0', '#4ab04a', '#f08a2a', '#e8e0d0', '#8a3a2a', '#2a8a8a'];
  const lit = (px, py, pw, ph) => {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(px + pw * 0.15, py + 2, Math.max(2, pw * 0.15), ph - 4);
  };
  for (let px = x; px < x + w - 18;) {
    const c = colors[(r() * colors.length) | 0];
    switch (kind) {
      case 'jars': {
        const jw = 16 + r() * 6;
        const jh = 22 + r() * 8;
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(px, base - jh, jw, jh, 5);
        g.fill();
        g.fillStyle = '#f4ecd8';
        g.fillRect(px + 2, base - jh * 0.65, jw - 4, jh * 0.35);
        g.fillStyle = '#c8a040';
        g.fillRect(px + 1, base - jh - 4, jw - 2, 5);
        lit(px, base - jh, jw, jh);
        px += jw + 3;
        break;
      }
      case 'bottles': {
        const bw = 11 + r() * 4;
        const bh = 30 + r() * 12;
        g.fillStyle = c === '#e8e0d0' ? '#3a6a3a' : c;
        g.fillRect(px, base - bh * 0.7, bw, bh * 0.7);
        g.beginPath();
        g.moveTo(px, base - bh * 0.7);
        g.lineTo(px + bw * 0.35, base - bh * 0.85);
        g.lineTo(px + bw * 0.35, base - bh);
        g.lineTo(px + bw * 0.65, base - bh);
        g.lineTo(px + bw * 0.65, base - bh * 0.85);
        g.lineTo(px + bw, base - bh * 0.7);
        g.fill();
        g.fillStyle = '#f4ecd8';
        g.fillRect(px + 1, base - bh * 0.5, bw - 2, bh * 0.2);
        lit(px, base - bh * 0.7, bw, bh * 0.7);
        px += bw + 2;
        break;
      }
      case 'boxes': {
        const bw = 20 + r() * 14;
        const bh = 26 + r() * 14;
        bevel(px, base - bh, bw, bh, c, 2);
        g.fillStyle = 'rgba(255,250,230,0.8)';
        g.beginPath();
        g.arc(px + bw / 2, base - bh * 0.55, bw * 0.22, 0, TAU);
        g.fill();
        px += bw + 2;
        break;
      }
      default: {
        // a basket heaped with fruit
        const bw = 38 + r() * 10;
        const fc = [
          ['#d8302a', '#e85a2a', '#f0c030'],
          ['#5aa83a', '#8ac850'],
          ['#f08a2a', '#e86a1a'],
          ['#e8d040', '#f0e060'],
        ][(r() * 4) | 0];
        for (let k = 0; k < 9; k++) {
          const fx = px + 6 + ((k % 4) * (bw - 12)) / 3 + (k > 3 ? 4 : 0);
          const fy = base - 14 - (k > 3 ? 8 : 0) - (k > 7 ? 7 : 0);
          g.fillStyle = fc[k % fc.length];
          g.beginPath();
          g.arc(fx, fy, 6.5, 0, TAU);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.45)';
          g.beginPath();
          g.arc(fx - 2, fy - 2, 2, 0, TAU);
          g.fill();
        }
        g.fillStyle = '#9a6a3a';
        g.beginPath();
        g.moveTo(px, base - 14);
        g.lineTo(px + bw, base - 14);
        g.lineTo(px + bw - 5, base);
        g.lineTo(px + 5, base);
        g.fill();
        g.strokeStyle = '#5a3a1a';
        g.lineWidth = 2;
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.moveTo(px + (bw * k) / 4, base - 14);
          g.lineTo(px + (bw * k) / 4, base);
          g.stroke();
        }
        px += bw + 4;
      }
    }
  }
}

/** A shop window full of goods in a dark wooden frame. */
function shopWindow() {
  // as tall as a bay of the shop floor, 2.6 m by 3.6 m
  const b = place('shopWin', 256, 352);
  const [x, y, w, h] = b;
  grain([x, y, w, h], '#5a3a20');
  const gx = x + 14;
  const gy = y + 40;
  const gw = w - 28;
  const gh = h - 96;
  P.g.fillStyle = '#241a14';
  P.g.fillRect(gx, gy, gw, gh);
  // shelves of goods behind the glass, warm light
  const warm = P.g.createRadialGradient(gx + gw / 2, gy + gh / 2, 10, gx + gw / 2, gy + gh / 2, gw * 0.6);
  warm.addColorStop(0, 'rgba(255,190,110,0.55)');
  warm.addColorStop(1, 'rgba(120,70,30,0.2)');
  P.g.fillStyle = warm;
  P.g.fillRect(gx, gy, gw, gh);
  for (const [row, kind] of [
    [0, 'jars'],
    [1, 'bottles'],
    [2, 'boxes'],
    [3, 'fruit'],
  ]) {
    const sy = gy + 52 + row * 54;
    P.g.fillStyle = '#6a4a2a';
    P.g.fillRect(gx, sy, gw, 7);
    goodsRow(gx + 4, sy, gw - 8, kind);
  }
  // reflections and mullion
  P.g.fillStyle = 'rgba(255,255,255,0.18)';
  P.g.beginPath();
  P.g.moveTo(gx + 20, gy + gh);
  P.g.lineTo(gx + 120, gy);
  P.g.lineTo(gx + 150, gy);
  P.g.lineTo(gx + 50, gy + gh);
  P.g.fill();
  bevel(x + 8, y + h - 56, w - 16, 26, '#6a4a2a', 4);
  rivets(x + 10, y + 10, x + w - 10, y + 10, 10, 4);
  mask(b, false);
  done();
}

/** A shop door: two glass leaves in dark wood, an iron handle. */
function shopDoor() {
  const b = place('shopDoor', 256, 352);
  const [x, y, w, h] = b;
  grain([x, y, w, h], '#5a3a20');
  for (const px of [x + 22, x + 132]) {
    P.g.fillStyle = '#1e1812';
    P.g.fillRect(px, y + 96, 102, h - 96);
    const warm = P.g.createLinearGradient(0, y + 96, 0, y + h);
    warm.addColorStop(0, 'rgba(255,200,120,0.25)');
    warm.addColorStop(1, 'rgba(255,170,80,0.55)');
    P.g.fillStyle = warm;
    P.g.fillRect(px, y + 96, 102, h - 96);
    P.g.fillStyle = 'rgba(255,255,255,0.15)';
    P.g.fillRect(px + 10, y + 104, 18, h - 114);
    P.g.fillStyle = '#c0a060';
    P.g.fillRect(px + (px > x + 100 ? 8 : 86), y + 210, 8, 50);
  }
  // opening hours plate: open day and night
  P.g.fillStyle = '#1f4fa8';
  P.g.beginPath();
  P.g.arc(x + 74, y + 160, 30, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#f2d23e';
  P.g.beginPath();
  P.g.arc(x + 74, y + 160, 25, 0, TAU);
  P.g.fill();
  letters('24', x + 74, y + 162, 30, '#1f4fa8', '#f8f0c0');
  mask(b, false);
  done();
}

/** High windows of a sports hall: a band of panes under the eaves. */
function hallWindow() {
  const b = place('hallWin', 256, 128);
  const [x, y, w, h] = b;
  grain([x, y, w, h], '#4f3019');
  for (let i = 0; i < 3; i++) {
    const px = x + 12 + i * 82;
    const grad = P.g.createLinearGradient(px, y + 14, px + 70, y + h - 14);
    grad.addColorStop(0, '#a8c0cc');
    grad.addColorStop(1, '#2a3a48');
    P.g.fillStyle = grad;
    P.g.fillRect(px, y + 14, 70, h - 28);
    P.g.fillStyle = 'rgba(255,255,255,0.3)';
    P.g.fillRect(px + 8, y + 18, 10, h - 36);
  }
  rivets(x + 8, y + 7, x + w - 8, y + 7, 8, 3);
  mask(b, false);
  done();
}

/** Rough stone plinth: big rounded stones in dark mortar, to tint. */
function stones() {
  const b = place('stone', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a3634';
  P.g.fillRect(...b);
  for (let j = 0; j < 3; j++) {
    for (let px = x - 20 + (j % 2) * 30; px < x + w; px += 58 + P.r() * 14) {
      const py = y + 4 + j * 42;
      P.g.fillStyle = shade('#c8c0b8', 0.85 + P.r() * 0.25);
      P.g.beginPath();
      P.g.roundRect(px + 3, py + 3, 52, 36, 14);
      P.g.fill();
      P.g.fillStyle = 'rgba(255,255,255,0.25)';
      P.g.beginPath();
      P.g.roundRect(px + 8, py + 6, 30, 10, 5);
      P.g.fill();
    }
  }
  mask(b, true);
  done();
}

// ----------------------------------------------------------------- roofs

/** Wooden shingles to tint, in overlapping rows. */
function shingles() {
  const b = place('shingle', 256, 256);
  const [x, y, w] = b;
  P.g.fillStyle = '#2a1e16';
  P.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 9; i++) {
      const sx = x + i * 32 + (j % 2) * 16 + (P.r() - 0.5) * 4;
      const sy = y + j * 32;
      const base = shade('#d8d0c8', 0.8 + P.r() * 0.3);
      P.g.fillStyle = base;
      P.g.beginPath();
      P.g.roundRect(sx + 1, sy, 30, 36, [0, 0, 6, 6]);
      P.g.fill();
      P.g.fillStyle = 'rgba(0,0,0,0.25)';
      P.g.fillRect(sx + 1, sy, 30, 6);
      P.g.fillStyle = 'rgba(255,255,255,0.25)';
      P.g.fillRect(sx + 3, sy + 28, 26, 3);
    }
  }
  strokes(b, 200, 10, 1, Math.PI / 2, ['#6a5a50', '#ffffff'], 0.25);
  mask([x, y, w, 256], true);
  done();
}

/** Stone slates in scales to tint, like the slate roofs of the village. */
function slates() {
  const b = place('slate', 256, 256);
  const [x, y] = b;
  P.g.fillStyle = '#1e1c22';
  P.g.fillRect(...b);
  for (let j = 0; j < 9; j++) {
    for (let i = -1; i < 9; i++) {
      const sx = x + i * 32 + (j % 2) * 16;
      const sy = y + j * 30 - 8;
      P.g.fillStyle = shade('#d0d0d8', 0.75 + P.r() * 0.35);
      P.g.beginPath();
      P.g.moveTo(sx, sy);
      P.g.lineTo(sx + 31, sy);
      P.g.lineTo(sx + 31, sy + 26);
      P.g.quadraticCurveTo(sx + 16, sy + 42, sx, sy + 26);
      P.g.fill();
      P.g.fillStyle = 'rgba(255,255,255,0.3)';
      P.g.fillRect(sx + 4, sy + 4, 4, 18);
    }
  }
  mask(b, true);
  done();
}

/** Stitched hide to tint, as on the roofs of the Horde. */
function hide() {
  const b = place('hide', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8dccc';
  P.g.fillRect(...b);
  dabs(b, 220, 6, 24, ['#d8c8b4', '#f4ece0', '#e0d0bc'], 0.4);
  strokes(b, 60, 30, 2, 0.5, ['#b8a690', '#ffffff'], 0.3);
  const fade = P.g.createRadialGradient(x + 128, y + 128, 40, x + 128, y + 128, 190);
  fade.addColorStop(0, 'rgba(255,240,210,0.1)');
  fade.addColorStop(1, 'rgba(30,16,6,0.35)');
  P.g.fillStyle = fade;
  P.g.fillRect(...b);
  mask(b, true);
  // cross stitches down the left and along the top
  for (const [ax, ay, bx, by] of [
    [x + 10, y + 10, x + 10, y + h - 10],
    [x + 10, y + 10, x + w - 10, y + 10],
  ]) {
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = 10; d < len; d += 22) {
      const px = ax + ux * d;
      const py = ay + uy * d;
      for (const sg of [-1, 1]) {
        const ex = -uy * 8 + ux * 6 * sg;
        const ey = ux * 8 + uy * 6 * sg;
        P.g.strokeStyle = '#2a1a10';
        P.g.lineWidth = 4.5;
        P.g.beginPath();
        P.g.moveTo(px - ex, py - ey);
        P.g.lineTo(px + ex, py + ey);
        P.g.stroke();
        P.mk.strokeStyle = '#000';
        P.mk.lineWidth = 5;
        P.mk.beginPath();
        P.mk.moveTo(px - ex, py - ey);
        P.mk.lineTo(px + ex, py + ey);
        P.mk.stroke();
      }
    }
  }
  done();
}

// ----------------------------------------------------------------- wood and goods

/** Beams and logs, planks to tint. */
function woods() {
  for (const [name, base] of [
    ['wood', '#8a5a32'],
    ['woodDark', '#4f3019'],
    ['woodLight', '#c09060'],
  ]) {
    const b = place(name, 256, 64);
    grain(b, base);
    mask(b, false);
    done();
  }
  const b = place('planks', 256, 256);
  for (let i = 0; i < 256; i += 42) {
    grain([b[0] + i, b[1], 42, 256], '#d8c0a0');
  }
  P.g.fillStyle = 'rgba(0,0,0,0.5)';
  for (let i = 0; i < 256; i += 42) {
    P.g.fillRect(b[0] + i, b[1], 3, 256);
  }
  // the grain runs across; turn the strokes to run along the boards
  mask(b, true);
  done();
}

/** A wooden crate side, and crates full of fruit and greens seen from above. */
function goods() {
  let b = place('crate', 128, 128);
  let [x, y] = b;
  for (let j = 0; j < 128; j += 32) {
    grain([x, y + j, 128, 32], '#b08050');
  }
  P.g.strokeStyle = '#4a2e18';
  P.g.lineWidth = 10;
  P.g.strokeRect(x + 5, y + 5, 118, 118);
  P.g.beginPath();
  P.g.moveTo(x + 10, y + 118);
  P.g.lineTo(x + 118, y + 10);
  P.g.stroke();
  rivets(x + 8, y + 8, x + 120, y + 8, 2, 4);
  rivets(x + 8, y + 120, x + 120, y + 120, 2, 4);
  mask(b, false);
  done();
  for (const [name, colors, size] of [
    ['apples', ['#d8302a', '#e85a2a', '#b82018', '#f0c030'], 13],
    ['greens', ['#5aa83a', '#3a8a2a', '#8ac850', '#e8e0a0'], 15],
    ['carrots', ['#f08a2a', '#e86a1a', '#4a9a3a'], 9],
  ]) {
    b = place(name, 128, 128);
    [x, y] = b;
    P.g.fillStyle = '#3a2414';
    P.g.fillRect(...b);
    for (let i = 0; i < 70; i++) {
      const px = x + 10 + P.r() * 108;
      const py = y + 10 + P.r() * 108;
      P.g.fillStyle = 'rgba(0,0,0,0.4)';
      P.g.beginPath();
      P.g.arc(px + 2, py + 3, size, 0, TAU);
      P.g.fill();
      P.g.fillStyle = colors[(P.r() * colors.length) | 0];
      P.g.beginPath();
      P.g.arc(px, py, size, 0, TAU);
      P.g.fill();
      P.g.fillStyle = 'rgba(255,255,255,0.4)';
      P.g.beginPath();
      P.g.arc(px - size * 0.35, py - size * 0.35, size * 0.3, 0, TAU);
      P.g.fill();
    }
    P.g.strokeStyle = '#8a5a30';
    P.g.lineWidth = 12;
    P.g.strokeRect(x + 6, y + 6, 116, 116);
    mask(b, false);
    done();
  }
  b = place('sack', 128, 128);
  P.g.fillStyle = '#d8c8a8';
  P.g.fillRect(...b);
  for (let i = 0; i < 128; i += 4) {
    P.g.fillStyle = 'rgba(80,60,30,0.18)';
    P.g.fillRect(b[0] + i, b[1], 2, 128);
    P.g.fillRect(b[0], b[1] + i, 128, 2);
  }
  dabs(b, 30, 6, 18, ['#b8a888', '#f0e4c8'], 0.3);
  mask(b, true);
  done();
  b = place('barrel', 128, 128);
  [x, y] = b;
  for (let i = 0; i < 128; i += 21) {
    grain([x + i, y, 21, 128], '#9a6a3a');
  }
  for (const by of [16, 100]) {
    P.g.fillStyle = '#2e2a2c';
    P.g.fillRect(x, y + by, 128, 12);
    rivets(x + 8, y + by + 6, x + 120, y + by + 6, 4, 3);
  }
  mask(b, false);
  done();
  b = place('barrelTop', 64, 64);
  grain(b, '#8a5a30');
  P.g.strokeStyle = '#2e2a2c';
  P.g.lineWidth = 6;
  P.g.beginPath();
  P.g.arc(b[0] + 32, b[1] + 32, 27, 0, TAU);
  P.g.stroke();
  mask(b, false);
  done();
  b = place('cloth', 128, 128);
  P.g.fillStyle = '#f0ece4';
  P.g.fillRect(...b);
  strokes(b, 60, 40, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.4);
  const grad = P.g.createLinearGradient(0, b[1], 0, b[1] + 128);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  mask(b, true);
  done();
  // stripes for awnings: tint shows on the light stripes
  b = place('stripes', 128, 128);
  [x, y] = b;
  for (let i = 0; i < 128; i += 32) {
    P.g.fillStyle = '#f2ead8';
    P.g.fillRect(x + i, y, 16, 128);
    P.g.fillStyle = '#f4f4f4';
    P.g.fillRect(x + i + 16, y, 16, 128);
    P.mk.fillStyle = '#fff';
    P.mk.fillRect(x + i + 16, y, 16, 128);
  }
  strokes(b, 40, 30, 2, Math.PI / 2, ['#c8c0b0'], 0.3);
  done();
}

/** Grey interlocking pavers to tint, for car parks and the yard. */
function paving() {
  const b = place('paving', 256, 256);
  const [x, y] = b;
  P.g.fillStyle = '#6a6660';
  P.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 9; i++) {
      const px = x + i * 32 + (j % 2) * 16;
      const py = y + j * 32;
      P.g.fillStyle = shade('#c8c4bc', 0.85 + P.r() * 0.2);
      P.g.beginPath();
      P.g.roundRect(px + 2, py + 2, 28, 28, 4);
      P.g.fill();
    }
  }
  dabs(b, 60, 4, 16, ['#5a5040', '#8a8070'], 0.15);
  mask(b, true);
  done();
}

/** The face of a shop shelf: cans, jars, bottles and boxes in rows. */
function shelf() {
  const b = place('shelf', 256, 256);
  const [x, y, w] = b;
  grain([x, y, w, 256], '#6a4a2a');
  ['bottles', 'jars', 'boxes', 'fruit'].forEach((kind, row) => {
    const sy = y + 6 + row * 62;
    P.g.fillStyle = '#2a1a10';
    P.g.fillRect(x + 6, sy, w - 12, 48);
    goodsRow(x + 10, sy + 48, w - 20, kind);
    bevel(x + 4, sy + 48, w - 8, 12, '#8a6a42', 3);
  });
  mask(b, false);
  done();
}

/** Bricks for chimneys. */
function bricks() {
  const b = place('brick', 128, 128);
  const [x, y] = b;
  P.g.fillStyle = '#4a3a34';
  P.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 4; i++) {
      bevel(x + i * 40 + (j % 2) * 20 + 2, y + j * 16 + 2, 36, 12, shade('#b85a3a', 0.8 + P.r() * 0.3), 2);
    }
  }
  mask(b, false);
  done();
}

/**
 * A banner: cloth to tint with an emblem kept in its colour.
 * @param {string} name
 * @param {string} emblem 'R', 'cart' or 'sun'.
 */
function banner(name, emblem) {
  const b = place(name, 128, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0ece4';
  P.g.fillRect(...b);
  strokes(b, 50, 50, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.35);
  mask(b, true);
  P.g.fillStyle = '#c8a040';
  P.g.fillRect(x, y, w, 14);
  P.g.fillRect(x, y + h - 14, w, 14);
  mask([x, y, w, 14], false);
  mask([x, y + h - 14, w, 14], false);
  const cx = x + w / 2;
  const cy = y + h * 0.42;
  P.g.fillStyle = '#1a1410';
  P.g.beginPath();
  P.g.arc(cx, cy, 44, 0, TAU);
  P.g.fill();
  switch (emblem) {
    case 'R':
      P.g.fillStyle = '#ffffff';
      P.g.beginPath();
      P.g.arc(cx, cy, 38, 0, TAU);
      P.g.fill();
      letters('R', cx, cy + 4, 62, '#d42a1c', '#5a0a04', 99, 'Georgia');
      break;
    case 'cart':
      P.g.fillStyle = '#f2d23e';
      P.g.beginPath();
      P.g.arc(cx, cy, 38, 0, TAU);
      P.g.fill();
      letters('24', cx, cy + 3, 44, '#1f4fa8', '#f8f0c0');
      break;
    default:
      P.g.fillStyle = '#e8b030';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        P.g.beginPath();
        P.g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
        P.g.lineTo(cx + Math.cos(a + 0.2) * 36, cy + Math.sin(a + 0.2) * 36);
        P.g.lineTo(cx + Math.cos(a - 0.2) * 36, cy + Math.sin(a - 0.2) * 36);
        P.g.fill();
      }
      P.g.beginPath();
      P.g.arc(cx, cy, 20, 0, TAU);
      P.g.fill();
  }
  mask([cx - 46, cy - 46, 92, 92], false);
  // a ragged foot
  P.g.fillStyle = '#000';
  done();
}

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintVillage() {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c.getContext('2d', {willReadFrequently: true});
  };
  P.g = make();
  P.mk = make();
  P.mk.fillStyle = '#000';
  P.mk.fillRect(0, 0, S, S);
  P.sky.fill(0);
  P.tiles = {};
  // big ones first
  board('signShop', 1024, 128, 'EDEKA CLAUDIA', '#f2d23e', '#1f4fa8', '#f8f0c0', false);
  board('signWorks', 1024, 128, 'RÖCKELEIN BAUSTOFFWERK', '#2a58a8', '#ffffff', '#0a1a3a', false);
  board('signHall', 1024, 128, 'EBRACHTALHALLE', '#8a5a32', '#f4d27a', '#2a1408', true);
  kigaSign();
  board('signDepot', 512, 128, 'RÖCKELEIN WERKSHOF', '#2a58a8', '#ffffff', '#0a1a3a', false);
  board('signMM', 512, 128, 'MeinMarkt24', '#1f4fa8', '#f2d23e', '#0a1a3a', false);
  shopWindow();
  logoR();
  for (const f of [
    concrete,
    yardConcrete,
    corrugated,
    roofSheet,
    gate,
    ironPlates,
    heap,
    gravel,
    slab,
    blocks,
    plasterTile,
    glassDoor,
    shopDoor,
    shingles,
    slates,
    hide,
    paving,
    shelf,
  ]) {
    f();
  }
  whiteWindow('winWhite', false);
  whiteWindow('winKids', true);
  timberBay('fach', false);
  timberBay('fachWin', true);
  for (const f of [
    skylight,
    bandWindows,
    hallWindow,
    stones,
    truss,
    woods,
    goods,
    pipeEnd,
    cog,
    bricks,
    ironBand,
    hazard,
    belt,
    pallet,
    flats,
  ]) {
    f();
  }
  banner('bannerR', 'R');
  banner('bannerShop', 'cart');
  banner('bannerHall', 'sun');
  const img = P.g.getImageData(0, 0, S, S).data;
  const m = P.mk.getImageData(0, 0, S, S).data;
  for (let i = 3; i < img.length; i += 4) {
    img[i] = 128 + (m[i - 3] >> 1);
  }
  const tex = new THREE.DataTexture(new Uint8Array(img.buffer), S, S);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return {map: tex, tile: P.tiles, canvas: P.g.canvas};
}
