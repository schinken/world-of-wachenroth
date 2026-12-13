/**
 * @fileoverview The painted atlases of Röckelein's yards: precast concrete,
 * stacks of slabs and blocks, foil, rusty moulds, formwork, painted iron,
 * tyres, signs; and a second, see-through atlas of what lies on the ground
 * (tyre tracks, puddles, cement dust, oil, spilt gravel, painted lines).
 *
 * Like the village atlas, the alpha channel of the first is a mask: 1 where
 * the vertex colour tints the paint, 0.5 where it keeps its own colour (see
 * tintedMaterial() in house-mesh.js). The ground atlas has real alpha.
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';

const S = 2048;
const D = 1024;
const TAU = Math.PI * 2;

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
const P = {g: null, mk: null, r: rng(53), sky: [], tiles: {}, size: S};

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
  if (top + h > P.size) {
    throw new Error(`yard atlas full at ${name}`);
  }
  P.sky.fill(top + h, best, best + cols);
  const x = best * 32;
  const k = 3;
  P.tiles[name] = [(x + k) / P.size, (top + k) / P.size, (x + w - k) / P.size, (top + h - k) / P.size];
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
 * Round rivets or bolt heads in a row.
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
    g.fillStyle = '#5a5c62';
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(235,235,230,0.8)';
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
  g.fillStyle = shade(base, 1.4, 0.8);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shade(base, 0.45, 0.85);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * Rust or rain running down from points near the top.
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
 * A light top and a dark foot over a box, the painted light of the game.
 * @param {!Array<number>} box
 * @param {number=} top
 * @param {number=} foot
 */
function light(box, top = 0.25, foot = 0.35) {
  const [x, y, w, h] = box;
  const grad = P.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, `rgba(255,255,240,${top})`);
  grad.addColorStop(0.3, 'rgba(255,255,240,0)');
  grad.addColorStop(0.7, 'rgba(20,16,10,0)');
  grad.addColorStop(1, `rgba(20,16,10,${foot})`);
  P.g.fillStyle = grad;
  P.g.fillRect(x, y, w, h);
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
 */
function letters(text, x, y, size, fill, line, maxW = 9999) {
  const {g} = P;
  g.font = `800 ${size}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const w = g.measureText(text).width;
  g.save();
  g.translate(x, y);
  if (w > maxW) {
    g.scale(maxW / w, 1);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillText(text, 2, 3);
  g.lineWidth = size * 0.12;
  g.strokeStyle = line;
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * Wood grain along x over a box.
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
    g.strokeStyle = shade(base, r() < 0.5 ? 0.72 : 1.3, 0.35);
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, yy);
    for (let xx = 0; xx <= w; xx += 16) {
      g.lineTo(x + xx, yy + Math.sin(xx * 0.03 + i) * 1.5);
    }
    g.stroke();
  }
}

// ------------------------------------------------------------- concrete

/** Flat colours: white to tint (and to glow), dark, glass. */
function flats() {
  let b = place('white', 64, 64);
  P.g.fillStyle = '#f4f4f4';
  P.g.fillRect(...b);
  dabs(b, 30, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  mask(b, true);
  done();
  b = place('dark', 64, 64);
  P.g.fillStyle = '#1a1612';
  P.g.fillRect(...b);
  mask(b, false);
  done();
  b = place('glass', 128, 128);
  const grad = P.g.createLinearGradient(b[0], b[1], b[0] + 128, b[1] + 128);
  grad.addColorStop(0, '#9ab8c4');
  grad.addColorStop(0.45, '#3a5468');
  grad.addColorStop(1, '#1a2634');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  strokes(b, 6, 60, 6, -0.8, ['#dff0f4'], 0.35);
  mask(b, false);
  done();
}

/** Precast concrete to tint: smooth, pores, shutter seams, grime below. */
function concrete() {
  const b = place('conc', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#dad8d2';
  P.g.fillRect(...b);
  dabs(b, 260, 4, 24, ['#e6e4de', '#cbc8c0', '#d4d0c8', '#efede8'], 0.4);
  dabs(b, 700, 0.6, 1.8, ['#86827a', '#9c988e'], 0.55);
  streaks(b, 14, '#7a746a', 0.2);
  P.g.fillStyle = 'rgba(80,74,66,0.45)';
  P.g.fillRect(x, y, w, 3);
  P.g.fillRect(x, y, 3, h);
  light(b, 0.2, 0.3);
  mask(b, true);
  done();
}

/**
 * The side of a stack of slabs on timber spacers: four slabs a tile, each
 * with its dark gap and two spacers showing. The tile stands for 2 m by 1 m.
 */
function stackSide() {
  const b = place('stack', 256, 256);
  const [x, y, w, h] = b;
  const n = 4;
  const L = h / n;
  for (let i = 0; i < n; i++) {
    const y0 = y + i * L;
    // the gap with its timbers
    P.g.fillStyle = '#2a2420';
    P.g.fillRect(x, y0, w, L * 0.3);
    for (const sx of [0.12, 0.62]) {
      bevel(x + w * sx, y0 + 2, 34, L * 0.3 - 2, '#8a6038', 3);
    }
    // the slab
    const s = [x, y0 + L * 0.3, w, L * 0.7];
    P.g.fillStyle = '#d6d4ce';
    P.g.fillRect(...s);
    dabs(s, 60, 3, 12, ['#e6e4de', '#c4c0b8'], 0.4);
    dabs(s, 200, 0.6, 1.6, ['#86827a'], 0.5);
    P.g.fillStyle = 'rgba(255,255,250,0.55)';
    P.g.fillRect(x, y0 + L * 0.3, w, 3);
    P.g.fillStyle = 'rgba(40,36,30,0.4)';
    P.g.fillRect(x, y0 + L - 3, w, 3);
  }
  mask(b, true);
  // the timbers keep their colour
  for (let i = 0; i < n; i++) {
    for (const sx of [0.12, 0.62]) {
      mask([x + w * sx, y + i * L, 34, L * 0.3], false);
    }
  }
  done();
}

/**
 * The top of a lattice girder slab: rough concrete with three girders of
 * zigzag bars running along, their shadows beside them.
 */
function latticeTop() {
  const b = place('lattice', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#cfccc4';
  P.g.fillRect(...b);
  dabs(b, 300, 2, 10, ['#bdb9b0', '#dcd9d2', '#c6c2b8'], 0.5);
  dabs(b, 600, 0.6, 1.4, ['#7a766e'], 0.5);
  // cross bars of the bottom mesh peeping out
  P.g.strokeStyle = 'rgba(120,70,40,0.45)';
  P.g.lineWidth = 2;
  for (let i = 8; i < h; i += 22) {
    P.g.beginPath();
    P.g.moveTo(x, y + i);
    P.g.lineTo(x + w, y + i);
    P.g.stroke();
  }
  for (const gx of [0.18, 0.5, 0.82]) {
    const cx = x + w * gx;
    // shadow
    P.g.fillStyle = 'rgba(40,34,28,0.35)';
    P.g.fillRect(cx + 6, y, 16, h);
    P.g.lineCap = 'round';
    for (const [col, lw, off] of [
      ['#3a2418', 6, 1],
      ['#a0552c', 4, 0],
      ['#d08a50', 1.5, -1],
    ]) {
      P.g.strokeStyle = col;
      P.g.lineWidth = lw;
      P.g.beginPath();
      for (let k = 0; k <= h; k += 16) {
        P.g.lineTo(cx + ((k / 16) % 2 ? 9 : -9) + off, y + k);
      }
      P.g.stroke();
      P.g.beginPath();
      P.g.moveTo(cx + off, y);
      P.g.lineTo(cx + off, y + h);
      P.g.stroke();
    }
  }
  mask(b, false);
  done();
}

/** Concrete pipe or shaft ring outside to tint: the mould seam, a stamp. */
function pipeSide() {
  const b = place('pipeSide', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d4d0c8';
  P.g.fillRect(...b);
  dabs(b, 200, 3, 14, ['#e0ddd6', '#c4c0b6'], 0.4);
  dabs(b, 500, 0.6, 1.6, ['#86827a'], 0.5);
  P.g.fillStyle = 'rgba(60,56,50,0.5)';
  P.g.fillRect(x + w * 0.5, y, 2, h);
  // the socket ring at one end
  P.g.fillStyle = 'rgba(60,56,50,0.35)';
  P.g.fillRect(x, y + h - 14, w, 3);
  P.g.fillStyle = 'rgba(255,255,255,0.4)';
  P.g.fillRect(x, y + h - 11, w, 2);
  letters('DN 1000', x + w * 0.26, y + h * 0.45, 13, 'rgba(60,60,70,0.7)', 'rgba(0,0,0,0)');
  mask(b, true);
  done();
}

/** The end of a pipe: a ring of concrete round a dark hole. */
function pipeEnd() {
  const b = place('pipeEnd', 128, 128);
  const [x, y, w] = b;
  const c = [x + w / 2, y + w / 2];
  P.g.fillStyle = '#cfcbc2';
  P.g.fillRect(...b);
  dabs(b, 60, 2, 8, ['#e0ddd6', '#b8b4aa'], 0.5);
  const grad = P.g.createRadialGradient(c[0], c[1], 4, c[0], c[1], w * 0.4);
  grad.addColorStop(0, '#0e0c0a');
  grad.addColorStop(0.8, '#2a2622');
  grad.addColorStop(1, '#5a554e');
  P.g.fillStyle = grad;
  P.g.beginPath();
  P.g.arc(c[0], c[1], w * 0.38, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = 'rgba(255,255,250,0.5)';
  P.g.lineWidth = 3;
  P.g.beginPath();
  P.g.arc(c[0], c[1], w * 0.39, Math.PI * 0.9, Math.PI * 1.7);
  P.g.stroke();
  mask(b, false);
  done();
}

/** Hollow blocks stacked on a pallet, seen from the side: to tint. */
function blocksSide() {
  const b = place('blocks', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#4a4640';
  P.g.fillRect(...b);
  const rows = 6;
  const cols = 4;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const bx = x + (i * w) / cols + 2;
      const by = y + (j * h) / rows + 2;
      bevel(bx, by, w / cols - 4, h / rows - 4, shade('#d6d2ca', 0.9 + P.r() * 0.15), 3);
      dabs([bx, by, w / cols - 4, h / rows - 4], 30, 0.6, 1.6, ['#7a766e'], 0.6);
    }
  }
  mask(b, true);
  done();
}

/** The top of a block pallet: blocks with their hollows. */
function blocksTop() {
  const b = place('blocksTop', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#4a4640';
  P.g.fillRect(...b);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 2; i++) {
      const bx = x + (i * w) / 2 + 2;
      const by = y + (j * h) / 4 + 2;
      bevel(bx, by, w / 2 - 4, h / 4 - 4, '#d4d0c8', 2);
      for (let k = 0; k < 3; k++) {
        P.g.fillStyle = '#2e2a26';
        P.g.fillRect(bx + 6 + k * 18, by + 7, 12, h / 4 - 18);
      }
    }
  }
  mask(b, true);
  done();
}

/** Paving stones on a pallet from the side: thin layers to tint. */
function paversSide() {
  const b = place('pavers', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a3632';
  P.g.fillRect(...b);
  const rows = 10;
  for (let j = 0; j < rows; j++) {
    let bx = x - (j % 2) * 20;
    while (bx < x + w) {
      const bw = 36 + P.r() * 26;
      bevel(bx + 1, y + (j * h) / rows + 1, bw - 2, h / rows - 3, shade('#d2ccc4', 0.85 + P.r() * 0.25), 2);
      bx += bw;
    }
  }
  mask(b, true);
  done();
}

/** The top of a paver pallet: the laying pattern. */
function paversTop() {
  const b = place('paversTop', 128, 128);
  const [x, y] = b;
  P.g.fillStyle = '#3a3632';
  P.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 4; i++) {
      const vertical = (i + j) % 2;
      bevel(x + i * 32 + 1, y + j * 16 + 1, vertical ? 14 : 30, 14, shade('#d2ccc4', 0.85 + P.r() * 0.25), 2);
      if (vertical) {
        bevel(x + i * 32 + 17, y + j * 16 + 1, 14, 14, shade('#d2ccc4', 0.85 + P.r() * 0.25), 2);
      }
    }
  }
  mask(b, true);
  done();
}

/** Kerbstones lying in rows: their rounded noses, to tint. */
function kerbSide() {
  const b = place('kerb', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#2e2a26';
  P.g.fillRect(...b);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 6; i++) {
      const bx = x + i * (w / 6) + 2;
      const by = y + j * (h / 4) + 3;
      const bw = w / 6 - 4;
      const bh = h / 4 - 5;
      P.g.fillStyle = shade('#d6d2ca', 0.85 + P.r() * 0.2);
      P.g.beginPath();
      P.g.moveTo(bx, by + bh);
      P.g.lineTo(bx, by + 6);
      P.g.quadraticCurveTo(bx, by, bx + 8, by);
      P.g.lineTo(bx + bw, by);
      P.g.lineTo(bx + bw, by + bh);
      P.g.fill();
      P.g.fillStyle = 'rgba(255,255,250,0.5)';
      P.g.fillRect(bx + 4, by + 1, bw - 4, 3);
    }
  }
  mask(b, true);
  done();
}

/**
 * The gap between stacked lattice girder slabs: dark, the zigzag of the
 * girders across it. The tile stands for 2 m along.
 */
function latticeGap() {
  const b = place('latticeGap', 256, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1e1a16';
  P.g.fillRect(...b);
  P.g.lineCap = 'round';
  for (const [col, lw] of [
    ['#3a2418', 6],
    ['#a8602e', 3.5],
    ['#d89058', 1.2],
  ]) {
    P.g.strokeStyle = col;
    P.g.lineWidth = lw;
    P.g.beginPath();
    for (let k = 0; k <= w; k += 16) {
      P.g.lineTo(x + k, (k / 16) % 2 ? y + 8 : y + h - 8);
    }
    P.g.stroke();
    P.g.beginPath();
    P.g.moveTo(x, y + 8);
    P.g.lineTo(x + w, y + 8);
    P.g.stroke();
  }
  mask(b, false);
  done();
}

/** The edge of a double wall: two skins of concrete, the girders between. */
function doubleWall() {
  const b = place('dwall', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1e1a16';
  P.g.fillRect(...b);
  for (const sx of [0, w * 0.72]) {
    bevel(x + sx, y, w * 0.28, h, '#d4d0c8', 3);
  }
  P.g.strokeStyle = '#a8602e';
  P.g.lineWidth = 3;
  P.g.beginPath();
  for (let k = 0; k <= h; k += 14) {
    P.g.lineTo((k / 14) % 2 ? x + w * 0.3 : x + w * 0.7, y + k);
  }
  P.g.stroke();
  mask(b, false);
  done();
}

/** The weight display by the weighbridge: red digits on black. */
function display() {
  const b = place('display', 256, 64);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#2a2a2e', 5);
  P.g.fillStyle = '#100808';
  P.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  P.g.font = 'bold 40px monospace';
  P.g.textAlign = 'center';
  P.g.textBaseline = 'middle';
  P.g.fillStyle = '#ff3a20';
  P.g.fillText('24.380 kg', x + w / 2, y + h / 2 + 2);
  mask(b, false);
  done();
}

/** Paper sacks of cement stacked on a pallet: grey bags, a red band. */
function sacks() {
  const b = place('sacks', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#4a443c';
  P.g.fillRect(...b);
  for (let j = 0; j < 5; j++) {
    const n = j % 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const bw = w / n - 6;
      const bx = x + 3 + i * (w / n);
      const by = y + j * (h / 5) + 2;
      const bh = h / 5 - 4;
      P.g.fillStyle = shade('#c4bcae', 0.92 + P.r() * 0.12);
      P.g.beginPath();
      P.g.moveTo(bx + 6, by);
      P.g.lineTo(bx + bw - 6, by);
      P.g.quadraticCurveTo(bx + bw, by + bh / 2, bx + bw - 6, by + bh);
      P.g.lineTo(bx + 6, by + bh);
      P.g.quadraticCurveTo(bx, by + bh / 2, bx + 6, by);
      P.g.fill();
      P.g.fillStyle = '#b82a1c';
      P.g.fillRect(bx + bw * 0.3, by + 3, bw * 0.4, bh - 6);
      P.g.fillStyle = 'rgba(255,255,255,0.35)';
      P.g.fillRect(bx + 6, by + 1, bw - 12, 2);
    }
  }
  light(b, 0.2, 0.3);
  mask(b, false);
  done();
}

// ------------------------------------------------------------- packing

/** White shrink foil round a pallet, wrinkled, with Röckelein's blue band. */
function foil() {
  const b = place('foil', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#eeeeec';
  P.g.fillRect(...b);
  // the blocks showing through
  P.g.fillStyle = 'rgba(150,150,145,0.25)';
  for (let j = 0; j < 5; j++) {
    P.g.fillRect(x, y + (j * h) / 5, w, 3);
  }
  strokes(b, 70, 40, 3, Math.PI / 2, ['#ffffff', '#c8c8c6', '#dcdcda'], 0.5);
  strokes(b, 30, 50, 2, 0.2, ['#ffffff', '#bcbcba'], 0.35);
  P.g.fillStyle = '#2a5ab0';
  P.g.fillRect(x, y + h * 0.42, w, h * 0.13);
  letters('RÖCKELEIN', x + w / 2, y + h * 0.485, 24, '#ffffff', '#0a1a3a', w - 20);
  light(b, 0.3, 0.2);
  mask(b, false);
  done();
}

/** Foil over the top of a pallet: folds to the corners. */
function foilTop() {
  const b = place('foilTop', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f2f2f0';
  P.g.fillRect(...b);
  P.g.strokeStyle = 'rgba(170,170,165,0.6)';
  P.g.lineWidth = 2;
  for (const [cx, cy] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ]) {
    for (let k = 0; k < 3; k++) {
      P.g.beginPath();
      P.g.moveTo(cx, cy);
      P.g.lineTo(x + w / 2 + (P.r() - 0.5) * 50, y + h / 2 + (P.r() - 0.5) * 50);
      P.g.stroke();
    }
  }
  mask(b, false);
  done();
}

/** A pallet from the side: boards over three blocks. */
function palletSide() {
  const b = place('pallet', 128, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#16120e';
  P.g.fillRect(...b);
  grain([x, y, w, h * 0.3], '#b08a5a');
  grain([x, y + h * 0.75, w, h * 0.25], '#9a7448');
  for (const k of [0, 0.42, 0.82]) {
    bevel(x + w * k, y + h * 0.3, w * 0.18, h * 0.45, '#a07a4c', 3);
  }
  mask(b, false);
  done();
}

/** Boards, for pallet tops, formwork boards and benches. */
function planks() {
  const b = place('planks', 256, 256);
  const [x, y, w, h] = b;
  const n = 8;
  for (let j = 0; j < n; j++) {
    grain([x, y + (j * h) / n, w, h / n], shade('#b48c5c', 0.85 + P.r() * 0.25));
    P.g.fillStyle = 'rgba(20,14,8,0.6)';
    P.g.fillRect(x, y + ((j + 1) * h) / n - 3, w, 3);
    P.g.fillStyle = 'rgba(30,30,34,0.8)';
    for (const nx of [0.08, 0.92]) {
      P.g.beginPath();
      P.g.arc(x + w * nx, y + ((j + 0.5) * h) / n, 2.5, 0, TAU);
      P.g.fill();
    }
  }
  mask(b, false);
  done();
}

/** Squared timber, dark and weathered, also for the backs of signs. */
function timber() {
  const b = place('woodDark', 128, 128);
  grain(b, '#6a4a2e');
  light(b, 0.15, 0.3);
  mask(b, false);
  done();
}

// ------------------------------------------------------------- iron

/**
 * A rusty steel mould plate: dark steel gone orange in blotches, a grid of
 * welded stiffeners, bolts along the top, old oil.
 */
function rust() {
  const b = place('rust', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#5e4a3e';
  P.g.fillRect(...b);
  dabs(b, 90, 8, 34, ['#8a4e2a', '#9a5a30', '#6a5448', '#a8643a'], 0.45);
  dabs(b, 500, 0.6, 2.2, ['#c87a44', '#3a2a22', '#7a6a60'], 0.5);
  // stiffeners: two across, three up, lit on top and left
  for (const k of [0.36, 0.72]) {
    const yy = y + h * k;
    P.g.fillStyle = 'rgba(24,16,12,0.55)';
    P.g.fillRect(x, yy + 4, w, 8);
    bevel(x, yy - 5, w, 10, '#7a5238', 3);
  }
  for (const k of [0.2, 0.5, 0.8]) {
    const xx = x + w * k;
    P.g.fillStyle = 'rgba(24,16,12,0.5)';
    P.g.fillRect(xx + 5, y, 7, h);
    bevel(xx - 5, y, 10, h, '#80583c', 3);
  }
  bevel(x, y, w, 14, '#6a4a36', 4);
  rivets(x + 10, y + 7, x + w - 10, y + 7, 9, 3);
  streaks(b, 24, '#a85a2a', 0.35);
  dabs([x, y + h * 0.5, w, h * 0.5], 5, 12, 30, ['#2a2420'], 0.2);
  light(b, 0.15, 0.35);
  mask(b, false);
  done();
}

/** Painted steel to tint, scratched to bare iron and rust at the edges. */
function steel() {
  const b = place('steel', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e8e4';
  P.g.fillRect(...b);
  dabs(b, 120, 4, 20, ['#f4f4f0', '#d4d4d0'], 0.35);
  P.g.fillStyle = 'rgba(0,0,0,0.25)';
  P.g.fillRect(x, y, w, 4);
  P.g.fillRect(x, y + h - 4, w, 4);
  mask(b, true);
  // scratches and rust keep their colour
  const keep = (bx, by, bw, bh) => {
    P.g.fillRect(bx, by, bw, bh);
    mask([bx - 1, by - 1, bw + 2, bh + 2], false);
  };
  for (let i = 0; i < 26; i++) {
    P.g.fillStyle = P.r() < 0.5 ? '#6a3a20' : '#4a4a4c';
    const edge = P.r() < 0.6;
    keep(x + P.r() * w, edge ? y + h - 10 - P.r() * 18 : y + P.r() * h, 3 + P.r() * 14, 2 + P.r() * 4);
  }
  done();
}

/** Corrugated sheet to tint, for containers, skips and lean-to roofs. */
function corrugated() {
  const b = place('corr', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = P.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#a8a8a8');
    grad.addColorStop(0.35, '#f4f4f4');
    grad.addColorStop(0.6, '#d4d4d4');
    grad.addColorStop(1, '#8a8a8a');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i, y, 16, h);
  }
  dabs(b, 80, 3, 14, ['#c8c8c8', '#ffffff'], 0.18);
  light(b, 0.15, 0.3);
  mask(b, true);
  streaks(b, 16, '#7a3a18', 0.5);
  done();
}

/** Dark wrought iron for chains, hooks, frames and rails. */
function iron() {
  const b = place('iron', 128, 128);
  P.g.fillStyle = '#3c3a3a';
  P.g.fillRect(...b);
  dabs(b, 60, 2, 10, ['#4c4a4a', '#2a2828', '#5a3a2a'], 0.5);
  strokes(b, 20, 30, 2, 0, ['#7a7878'], 0.4);
  mask(b, false);
  done();
}

/** Ribbed reinforcing bar, rusty. */
function rebar() {
  const b = place('rebar', 64, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#7a3e1e';
  P.g.fillRect(...b);
  for (let k = 0; k < h; k += 8) {
    P.g.fillStyle = '#4a2410';
    P.g.fillRect(x, y + k, w, 3);
    P.g.fillStyle = '#b06a3a';
    P.g.fillRect(x, y + k + 3, w, 2);
  }
  mask(b, false);
  done();
}

/** A mat of welded mesh lying on others: rusty bars in a grid. */
function meshMat() {
  const b = place('mat', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a2a20';
  P.g.fillRect(...b);
  for (let layer = 0; layer < 3; layer++) {
    const o = layer * 7;
    P.g.globalAlpha = 0.5 + layer * 0.25;
    for (let k = 0; k < w; k += 21) {
      P.g.fillStyle = '#5a2c14';
      P.g.fillRect(x + k + o + 2, y, 4, h);
      P.g.fillStyle = '#a05a2e';
      P.g.fillRect(x + k + o, y, 3, h);
    }
    for (let k = 0; k < h; k += 21) {
      P.g.fillStyle = '#5a2c14';
      P.g.fillRect(x, y + k + o + 2, w, 4);
      P.g.fillStyle = '#b8703e';
      P.g.fillRect(x, y + k + o, w, 3);
    }
  }
  P.g.globalAlpha = 1;
  mask(b, false);
  done();
}

/** Checker plate of the weighbridge, worn bright where wheels run. */
function checker() {
  const b = place('checker', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#6a6c70';
  P.g.fillRect(...b);
  for (let j = 0; j < h; j += 16) {
    for (let i = 0; i < w; i += 16) {
      const a = ((i + j) / 16) % 2 ? 0.6 : -0.6;
      P.g.save();
      P.g.translate(x + i + 8, y + j + 8);
      P.g.rotate(a);
      P.g.fillStyle = 'rgba(30,30,34,0.6)';
      P.g.fillRect(-6, -1, 12, 4);
      P.g.fillStyle = 'rgba(220,220,225,0.6)';
      P.g.fillRect(-6, -2, 12, 2);
      P.g.restore();
    }
  }
  for (const wx of [0.22, 0.78]) {
    const grad = P.g.createLinearGradient(x + w * wx - 30, 0, x + w * wx + 30, 0);
    grad.addColorStop(0, 'rgba(200,200,205,0)');
    grad.addColorStop(0.5, 'rgba(200,200,205,0.35)');
    grad.addColorStop(1, 'rgba(200,200,205,0)');
    P.g.fillStyle = grad;
    P.g.fillRect(x + w * wx - 30, y, 60, h);
  }
  dabs(b, 30, 4, 16, ['#8a7a5a', '#5a4a3a'], 0.3);
  P.g.fillStyle = '#e8c020';
  P.g.fillRect(x, y, 10, h);
  P.g.fillRect(x + w - 10, y, 10, h);
  mask(b, false);
  done();
}

/** Black and yellow hazard stripes. */
function hazard() {
  const b = place('hazard', 128, 32);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8b818';
  P.g.fillRect(...b);
  P.g.fillStyle = '#1a1a1a';
  for (let i = -h; i < w; i += 24) {
    P.g.beginPath();
    P.g.moveTo(x + i, y + h);
    P.g.lineTo(x + i + 12, y + h);
    P.g.lineTo(x + i + 12 + h, y);
    P.g.lineTo(x + i + h, y);
    P.g.fill();
  }
  light(b, 0.2, 0.3);
  mask(b, false);
  done();
}

/** Red and white stripes of a barrier boom or a post. */
function redWhite() {
  const b = place('redWhite', 128, 32);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f2f0ea';
  P.g.fillRect(...b);
  P.g.fillStyle = '#c8281c';
  for (let i = 0; i < w; i += 32) {
    P.g.fillRect(x + i, y, 16, h);
  }
  light(b, 0.3, 0.3);
  mask(b, false);
  done();
}

// ------------------------------------------------------------- goods

/** An IBC tank: milky plastic, the liquid inside, the galvanised cage. */
function ibc() {
  const b = place('ibc', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e4e2d6';
  P.g.fillRect(...b);
  // amber form oil up to two thirds
  const grad = P.g.createLinearGradient(0, y + h * 0.35, 0, y + h);
  grad.addColorStop(0, '#c8a860');
  grad.addColorStop(1, '#8a6a30');
  P.g.fillStyle = grad;
  P.g.fillRect(x, y + h * 0.35, w, h * 0.65);
  P.g.fillStyle = 'rgba(255,255,255,0.35)';
  P.g.fillRect(x + 20, y + 10, 30, h - 20);
  // cage
  for (let i = 0; i <= w; i += w / 5) {
    P.g.fillStyle = '#5a5c60';
    P.g.fillRect(x + i - 4, y, 8, h);
    P.g.fillStyle = '#b8bcc0';
    P.g.fillRect(x + i - 4, y, 3, h);
  }
  for (let j = 0; j <= h; j += h / 4) {
    P.g.fillStyle = '#5a5c60';
    P.g.fillRect(x, y + j - 4, w, 8);
    P.g.fillStyle = '#b8bcc0';
    P.g.fillRect(x, y + j - 4, w, 3);
  }
  // a hand-written label
  P.g.fillStyle = '#f8f8f0';
  P.g.fillRect(x + w * 0.3, y + h * 0.15, w * 0.4, h * 0.14);
  letters('SCHALÖL', x + w * 0.5, y + h * 0.22, 16, '#c81c1c', 'rgba(0,0,0,0)', w * 0.36);
  mask(b, false);
  done();
}

/** A steel drum to tint: two rolling hoops, dents and drips. */
function barrel() {
  const b = place('barrel', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e4e4e0';
  P.g.fillRect(...b);
  for (const k of [0.33, 0.66]) {
    P.g.fillStyle = 'rgba(0,0,0,0.35)';
    P.g.fillRect(x, y + h * k - 3, w, 7);
    P.g.fillStyle = 'rgba(255,255,255,0.5)';
    P.g.fillRect(x, y + h * k - 4, w, 2);
  }
  mask(b, true);
  streaks(b, 6, '#4a3020', 0.4);
  light(b, 0.15, 0.4);
  done();
}

/** The lid of a drum, with its bung. */
function barrelTop() {
  const b = place('barrelTop', 64, 64);
  const [x, y, w] = b;
  P.g.fillStyle = '#d8d8d4';
  P.g.fillRect(...b);
  P.g.strokeStyle = 'rgba(0,0,0,0.4)';
  P.g.lineWidth = 3;
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, w * 0.42, 0, TAU);
  P.g.stroke();
  P.g.fillStyle = '#4a4a4c';
  P.g.beginPath();
  P.g.arc(x + w * 0.7, y + w * 0.4, 5, 0, TAU);
  P.g.fill();
  mask(b, true);
  done();
}

/** A cable drum's flange: planks in a round, bolts, a stencil. */
function cableEnd() {
  const b = place('cableEnd', 128, 128);
  const [x, y, w] = b;
  P.g.fillStyle = '#8a6a44';
  P.g.fillRect(...b);
  for (let i = 0; i < 6; i++) {
    grain([x, y + (i * w) / 6, w, w / 6 - 2], shade('#a07c4c', 0.9 + P.r() * 0.2));
  }
  P.g.fillStyle = '#2a2620';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 10, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = '#3a3634';
  P.g.lineWidth = 5;
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 26, 0, TAU);
  P.g.stroke();
  rivets(x + w / 2 - 36, y + w / 2, x + w / 2 + 36, y + w / 2, 2, 3);
  mask(b, false);
  done();
}

/** Black cable wound on a drum. */
function cable() {
  const b = place('cable', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#16161a';
  P.g.fillRect(...b);
  for (let k = 0; k < w; k += 9) {
    P.g.fillStyle = '#3a3a40';
    P.g.fillRect(x + k, y, 4, h);
  }
  mask(b, false);
  done();
}

/** Concrete rubble and scrap in a skip. */
function rubble() {
  const b = place('rubble', 128, 128);
  P.g.fillStyle = '#6a665e';
  P.g.fillRect(...b);
  for (let i = 0; i < 40; i++) {
    const bx = b[0] + P.r() * 128;
    const by = b[1] + P.r() * 128;
    bevel(bx, by, 8 + P.r() * 22, 6 + P.r() * 16, shade('#c8c4bc', 0.7 + P.r() * 0.4), 3);
  }
  strokes(b, 14, 30, 3, P.r() * 3, ['#7a3a1a', '#5a2a14'], 0.9);
  mask(b, false);
  done();
}

/** Formwork panel face: brown film-faced ply in a yellow frame to tint. */
function formFace() {
  const b = place('formFace', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0e8d8';
  P.g.fillRect(...b);
  mask(b, true);
  const f = 16;
  const face = [x + f, y + f, w - 2 * f, h - 2 * f];
  P.g.fillStyle = '#7a4a2a';
  P.g.fillRect(...face);
  dabs(face, 60, 4, 26, ['#8a5a34', '#6a3e22', '#9a6a40'], 0.4);
  // concrete left on it
  dabs(face, 40, 2, 9, ['#c8c4bc', '#a8a49c'], 0.5);
  strokes(face, 10, 40, 3, 0.1, ['#d8d4cc'], 0.35);
  mask(face, false);
  P.g.fillStyle = 'rgba(0,0,0,0.35)';
  P.g.fillRect(x + f, y + f, w - 2 * f, 4);
  done();
}

/** Formwork panel back: the frame and its cross ribs to tint, holes. */
function formBack() {
  const b = place('formBack', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a2a1e';
  P.g.fillRect(...b);
  mask(b, false);
  for (const [bx, by, bw, bh] of [
    [x, y, w, 18],
    [x, y + h - 18, w, 18],
    [x, y, 18, h],
    [x + w - 18, y, 18, h],
    [x, y + h / 3 - 7, w, 14],
    [x, y + (2 * h) / 3 - 7, w, 14],
    [x + w / 2 - 7, y, 14, h],
  ]) {
    bevel(bx, by, bw, bh, '#ecd890', 3);
    mask([bx, by, bw, bh], true);
  }
  for (let i = 0; i < 6; i++) {
    P.g.fillStyle = '#1a140e';
    P.g.beginPath();
    P.g.arc(x + 9, y + 30 + i * 40, 3, 0, TAU);
    P.g.fill();
  }
  done();
}

/** Rubber tyre tread, for loaders and the forklift. */
function tyre() {
  const b = place('tyre', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1e1e20';
  P.g.fillRect(...b);
  for (let k = 0; k < h; k += 16) {
    P.g.fillStyle = '#3a3a3e';
    P.g.beginPath();
    P.g.moveTo(x, y + k);
    P.g.lineTo(x + w / 2, y + k + 8);
    P.g.lineTo(x + w, y + k);
    P.g.lineTo(x + w, y + k + 6);
    P.g.lineTo(x + w / 2, y + k + 14);
    P.g.lineTo(x, y + k + 6);
    P.g.fill();
  }
  dabs(b, 20, 3, 10, ['#6a5a44'], 0.4);
  mask(b, false);
  done();
}

/** A wheel seen from the side: tyre, rim to tint, bolts. */
function hub() {
  const b = place('hub', 128, 128);
  const [x, y, w] = b;
  const c = [x + w / 2, y + w / 2];
  P.g.fillStyle = '#1e1e20';
  P.g.fillRect(...b);
  P.g.fillStyle = '#e8e8e4';
  P.g.beginPath();
  P.g.arc(c[0], c[1], w * 0.3, 0, TAU);
  P.g.fill();
  mask(b, false);
  mask([c[0] - w * 0.3, c[1] - w * 0.3, w * 0.6, w * 0.6], true);
  P.g.fillStyle = 'rgba(0,0,0,0.35)';
  P.g.beginPath();
  P.g.arc(c[0], c[1], w * 0.14, 0, TAU);
  P.g.fill();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    rivets(c[0] + Math.cos(a) * w * 0.2, c[1] + Math.sin(a) * w * 0.2, 0, 0, 1, 3);
  }
  done();
}

/** A radiator grille with a riveted frame. */
function grille() {
  const b = place('grille', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#2a2a2c';
  P.g.fillRect(...b);
  for (let k = 8; k < h - 8; k += 8) {
    P.g.fillStyle = '#6a6a6e';
    P.g.fillRect(x + 10, y + k, w - 20, 3);
  }
  P.g.strokeStyle = '#8a8a8e';
  P.g.lineWidth = 8;
  P.g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  rivets(x + 8, y + 8, x + w - 8, y + 8, 5, 2.5);
  mask(b, false);
  done();
}

/** Sand and gravel to tint, for heaps, skip loads and the mixer's mouth. */
function heapTile() {
  const b = place('heap', 256, 256);
  P.g.fillStyle = '#d4d0c8';
  P.g.fillRect(...b);
  dabs(b, 60, 10, 30, ['#c4c0b8', '#e0ddd6'], 0.3);
  dabs(b, 2200, 0.6, 1.8, ['#a8a49c', '#f0efe8', '#8a867e', '#c0bcb4'], 0.6);
  // runnels where grains slid down the slope
  strokes(b, 50, 26, 2, Math.PI / 2, ['#eeede6', '#a8a49c'], 0.3);
  mask(b, true);
  done();
}

/** The compacted sand of the yard, pebbles and ruts, to tint. */
function sandGround() {
  const b = place('sandGround', 256, 256);
  P.g.fillStyle = '#d8d0bc';
  P.g.fillRect(...b);
  dabs(b, 260, 6, 30, ['#e2dccc', '#cbc2ac', '#d0c8b4', '#bfb69e'], 0.35);
  dabs(b, 900, 0.8, 2.6, ['#8a8270', '#a89e88', '#f0ece0', '#6a6252'], 0.6);
  strokes(b, 30, 60, 2, 0.3, ['#b0a68e'], 0.3);
  mask(b, true);
  done();
}

/** The concrete of a yard to tint: slabs with joints, stains and cracks. */
function yardConcrete() {
  const b = place('yardConc', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d6d4ce';
  P.g.fillRect(...b);
  dabs(b, 220, 6, 30, ['#e0ded8', '#cac7c0', '#d2d0ca'], 0.35);
  dabs(b, 700, 0.6, 1.6, ['#969288', '#aeaaa2'], 0.5);
  dabs(b, 5, 10, 30, ['#6a665e'], 0.12);
  P.g.fillStyle = 'rgba(80,76,70,0.6)';
  P.g.fillRect(x, y, w, 3);
  P.g.fillRect(x, y, 3, h);
  P.g.fillRect(x + w / 2, y, 2, h);
  P.g.strokeStyle = 'rgba(90,86,80,0.5)';
  P.g.lineWidth = 1.2;
  P.g.beginPath();
  let cx = x + P.r() * w;
  let cy = y + P.r() * h;
  P.g.moveTo(cx, cy);
  for (let k = 0; k < 7; k++) {
    cx += 10 + P.r() * 14;
    cy += (P.r() - 0.5) * 30;
    P.g.lineTo(cx, cy);
  }
  P.g.stroke();
  mask(b, true);
  done();
}

/** Plastic to tint: helmets, cones, bins; a glossy highlight. */
function plastic() {
  const b = place('plastic', 64, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e8e8';
  P.g.fillRect(...b);
  const grad = P.g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  P.g.fillStyle = grad;
  P.g.fillRect(x, y, w, h);
  mask(b, true);
  done();
}

/** A turning mixer drum to tint: bands and a spiral of rivets. */
function mixerDrum() {
  const b = place('drum', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e4dc';
  P.g.fillRect(...b);
  mask(b, true);
  for (let i = 0; i < 4; i++) {
    P.g.fillStyle = 'rgba(0,0,0,0.3)';
    P.g.beginPath();
    P.g.moveTo(x + i * 64, y);
    P.g.lineTo(x + i * 64 + 24, y);
    P.g.lineTo(x + i * 64 + 56, y + h);
    P.g.lineTo(x + i * 64 + 32, y + h);
    P.g.fill();
  }
  for (const k of [0.1, 0.9]) {
    P.g.fillStyle = '#3a3a3e';
    P.g.fillRect(x, y + h * k - 5, w, 10);
    mask([x, y + h * k - 5, w, 10], false);
    rivets(x + 6, y + h * k, x + w - 6, y + h * k, 12, 2.5);
  }
  dabs(b, 30, 2, 8, ['#a8a49c'], 0.6);
  done();
}

// ------------------------------------------------------------- huts

/** The wall of the weigh hut: boards to tint, a lit window, a ledge. */
function hutWindow() {
  const b = place('hutWin', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0ece4';
  P.g.fillRect(...b);
  strokes(b, 50, 60, 2, Math.PI / 2, ['#d8d4cc', '#ffffff'], 0.4);
  for (let i = 0; i < w; i += 32) {
    P.g.fillStyle = 'rgba(0,0,0,0.18)';
    P.g.fillRect(x + i, y, 3, h);
  }
  light(b, 0.15, 0.4);
  mask(b, true);
  const win = [x + w * 0.2, y + h * 0.25, w * 0.6, h * 0.4];
  bevel(win[0] - 8, win[1] - 8, win[2] + 16, win[3] + 16, '#3a3c42', 4);
  const grad = P.g.createLinearGradient(win[0], win[1], win[0], win[1] + win[3]);
  grad.addColorStop(0, '#ffe8a8');
  grad.addColorStop(1, '#d89a48');
  P.g.fillStyle = grad;
  P.g.fillRect(...win);
  P.g.fillStyle = '#3a3c42';
  P.g.fillRect(win[0] + win[2] / 2 - 3, win[1], 6, win[3]);
  // the weigher's head and a coffee mug
  P.g.fillStyle = 'rgba(60,40,30,0.75)';
  P.g.beginPath();
  P.g.arc(win[0] + win[2] * 0.3, win[1] + win[3] * 0.62, 14, 0, TAU);
  P.g.fill();
  P.g.fillRect(win[0] + win[2] * 0.3 - 22, win[1] + win[3] * 0.75, 44, 30);
  P.g.fillStyle = '#c8281c';
  P.g.fillRect(win[0] + win[2] * 0.72, win[1] + win[3] * 0.78, 12, 14);
  bevel(win[0] - 12, win[1] + win[3] + 6, win[2] + 24, 10, '#8a8a8e', 3);
  mask([win[0] - 12, win[1] - 8, win[2] + 24, win[3] + 26], false);
  done();
}

/** The door of a hut or a site container, to tint, with a small window. */
function hutDoor() {
  const b = place('hutDoor', 128, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e8e4';
  P.g.fillRect(...b);
  mask(b, true);
  bevel(x + 14, y + 20, w - 28, h - 20, '#d8d8d4', 5);
  P.g.fillStyle = '#2a3440';
  P.g.fillRect(x + 34, y + 46, w - 68, 50);
  mask([x + 30, y + 42, w - 60, 58], false);
  P.g.fillStyle = '#3a3a3e';
  P.g.fillRect(x + w - 34, y + h * 0.55, 14, 6);
  mask([x + w - 36, y + h * 0.55 - 2, 18, 10], false);
  done();
}

// ------------------------------------------------------------- signs

/**
 * A plain sign board with a frame and lettering.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {!Array<string>} lines
 * @param {string} bg
 * @param {string} fg
 * @param {string} edge
 */
function board(name, w, h, lines, bg, fg, edge) {
  const b = place(name, w, h);
  const [x, y] = b;
  bevel(x, y, w, h, edge, 6);
  P.g.fillStyle = bg;
  P.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  const size = Math.min(56, ((h - 20) / lines.length) * 0.72);
  lines.forEach((t, i) => letters(t, x + w / 2, y + 10 + ((i + 0.5) * (h - 20)) / lines.length, size, fg, shade(bg, 0.4), w - 30));
  dabs(b, 16, 2, 8, ['#8a6a4a', '#5a4a3a'], 0.25);
  mask(b, false);
  done();
}

/** The safety board at the gate: four blue round signs over a white plate. */
function safetyBoard() {
  const b = place('signSafety', 256, 256);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#9a9a9e', 6);
  P.g.fillStyle = '#f4f4f0';
  P.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  const icons = ['helmet', 'ear', 'boot', 'vest'];
  icons.forEach((icon, i) => {
    const cx = x + w * (0.27 + (i % 2) * 0.46);
    const cy = y + h * (0.24 + Math.floor(i / 2) * 0.4);
    P.g.fillStyle = '#1f5fb0';
    P.g.beginPath();
    P.g.arc(cx, cy, 40, 0, TAU);
    P.g.fill();
    P.g.fillStyle = '#ffffff';
    pictogram(icon, cx, cy);
  });
  letters('HELMPFLICHT', x + w / 2, y + h * 0.9, 22, '#1f5fb0', '#f4f4f0', w - 30);
  mask(b, false);
  done();
}

/**
 * A white pictogram in a round sign.
 * @param {string} icon
 * @param {number} cx
 * @param {number} cy
 */
function pictogram(icon, cx, cy) {
  const g = P.g;
  g.beginPath();
  switch (icon) {
    case 'helmet':
      g.arc(cx, cy + 6, 22, Math.PI, 0);
      g.fill();
      g.fillRect(cx - 28, cy + 4, 56, 7);
      break;
    case 'ear':
      g.arc(cx - 16, cy, 10, 0, TAU);
      g.arc(cx + 16, cy, 10, 0, TAU);
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(cx, cy, 17, Math.PI, 0);
      g.stroke();
      break;
    case 'boot':
      g.moveTo(cx - 14, cy - 22);
      g.lineTo(cx + 2, cy - 22);
      g.lineTo(cx + 2, cy + 4);
      g.lineTo(cx + 22, cy + 10);
      g.lineTo(cx + 22, cy + 20);
      g.lineTo(cx - 14, cy + 20);
      g.fill();
      break;
    default:
      g.moveTo(cx - 20, cy - 22);
      g.lineTo(cx - 8, cy - 22);
      g.lineTo(cx, cy - 10);
      g.lineTo(cx + 8, cy - 22);
      g.lineTo(cx + 20, cy - 22);
      g.lineTo(cx + 22, cy + 22);
      g.lineTo(cx - 22, cy + 22);
      g.fill();
  }
}

/** A yellow warning triangle: beware of hanging loads. */
function warnSign() {
  const b = place('signWarn', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f4f4f0';
  P.g.fillRect(...b);
  const tri = (inset, col) => {
    P.g.fillStyle = col;
    P.g.beginPath();
    P.g.moveTo(x + w / 2, y + 8 + inset);
    P.g.lineTo(x + w - 8 - inset, y + h - 12 - inset * 0.6);
    P.g.lineTo(x + 8 + inset, y + h - 12 - inset * 0.6);
    P.g.fill();
  };
  tri(0, '#1a1a1a');
  tri(9, '#f2c618');
  P.g.fillStyle = '#1a1a1a';
  P.g.fillRect(x + w / 2 - 14, y + 52, 28, 22);
  P.g.fillRect(x + w / 2 - 2, y + 34, 4, 20);
  mask(b, false);
  done();
}

/** A round speed sign: 10 in a red ring. */
function speedSign() {
  const b = place('signSpeed', 128, 128);
  const [x, y, w] = b;
  P.g.fillStyle = '#9a9a9e';
  P.g.fillRect(...b);
  P.g.fillStyle = '#c8281c';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 60, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#f8f8f4';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 46, 0, TAU);
  P.g.fill();
  letters('10', x + w / 2, y + w / 2 + 3, 50, '#1a1a1a', '#f8f8f4');
  mask(b, false);
  done();
}

// ------------------------------------------------------------- ground

/**
 * Paints the see-through ground atlas: tracks, puddles, dust, oil, spills,
 * painted lines and cracks.
 * @return {{map: !THREE.CanvasTexture, tile: !Object<string, !Array<number>>}}
 */
function paintGround() {
  const c = document.createElement('canvas');
  c.width = c.height = D;
  P.g = c.getContext('2d');
  P.size = D;
  P.sky = new Array(D / 32).fill(0);
  P.tiles = {};
  const g = P.g;
  // tyre tracks along the tile: two bands of tread
  let b = place('tracks', 256, 512);
  for (const tx of [0.17, 0.83]) {
    const cx = b[0] + b[2] * tx;
    const grad = g.createLinearGradient(cx - 34, 0, cx + 34, 0);
    grad.addColorStop(0, 'rgba(84,70,50,0)');
    grad.addColorStop(0.2, 'rgba(84,70,50,0.55)');
    grad.addColorStop(0.8, 'rgba(84,70,50,0.55)');
    grad.addColorStop(1, 'rgba(84,70,50,0)');
    g.fillStyle = grad;
    g.fillRect(cx - 34, b[1], 68, b[3]);
    for (let k = 0; k < b[3]; k += 16) {
      g.fillStyle = 'rgba(46,36,24,0.65)';
      g.beginPath();
      g.moveTo(cx - 26, b[1] + k);
      g.lineTo(cx, b[1] + k + 7);
      g.lineTo(cx + 26, b[1] + k);
      g.lineTo(cx + 26, b[1] + k + 6);
      g.lineTo(cx, b[1] + k + 13);
      g.lineTo(cx - 26, b[1] + k + 6);
      g.fill();
    }
    // the ridges pushed up beside the rut
    for (const e of [-36, 34]) {
      g.fillStyle = 'rgba(240,232,214,0.35)';
      g.fillRect(cx + e, b[1], 3, b[3]);
    }
  }
  done();
  // two puddles: grey sky in them, a dark wet rim
  for (const name of ['puddle', 'puddle2']) {
    b = place(name, 256, 256);
    const [x, y, w, h] = b;
    const blobs = Array.from({length: 7}, () => [x + w * (0.3 + P.r() * 0.4), y + h * (0.3 + P.r() * 0.4), w * (0.12 + P.r() * 0.14)]);
    for (const [bx, by, br] of blobs) {
      const rim = g.createRadialGradient(bx, by, br * 0.6, bx, by, br * 1.45);
      rim.addColorStop(0, 'rgba(60,52,40,0.55)');
      rim.addColorStop(1, 'rgba(60,52,40,0)');
      g.fillStyle = rim;
      g.beginPath();
      g.arc(bx, by, br * 1.45, 0, TAU);
      g.fill();
    }
    for (const [bx, by, br] of blobs) {
      const water = g.createLinearGradient(x, y, x + w, y + h);
      water.addColorStop(0, 'rgba(190,206,214,0.95)');
      water.addColorStop(0.5, 'rgba(120,138,150,0.95)');
      water.addColorStop(1, 'rgba(160,176,186,0.95)');
      g.fillStyle = water;
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    strokes(b, 8, 30, 3, -0.5, ['rgba(255,255,255,0.8)'], 0.5);
    done();
  }
  // cement dust, pale and soft
  b = place('dust', 256, 256);
  for (let i = 0; i < 24; i++) {
    const bx = b[0] + b[2] * (0.25 + P.r() * 0.5);
    const by = b[1] + b[3] * (0.25 + P.r() * 0.5);
    const br = 20 + P.r() * 60;
    const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
    grad.addColorStop(0, 'rgba(236,234,228,0.35)');
    grad.addColorStop(1, 'rgba(236,234,228,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  done();
  // oil: dark, with a rainbow sheen
  b = place('oil', 128, 128);
  for (let i = 0; i < 8; i++) {
    const bx = b[0] + 64 + (P.r() - 0.5) * 50;
    const by = b[1] + 64 + (P.r() - 0.5) * 50;
    const br = 10 + P.r() * 22;
    const grad = g.createRadialGradient(bx, by, 1, bx, by, br);
    grad.addColorStop(0, 'rgba(30,26,22,0.42)');
    grad.addColorStop(0.7, 'rgba(60,40,70,0.35)');
    grad.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  done();
  // spilt gravel and a slurry of concrete
  b = place('spill', 256, 256);
  for (let i = 0; i < 700; i++) {
    const a = P.r() * TAU;
    const d = Math.pow(P.r(), 0.7) * 120;
    const bx = b[0] + 128 + Math.cos(a) * d;
    const by = b[1] + 128 + Math.sin(a) * d * 0.7;
    g.fillStyle = ['rgba(120,114,104,0.9)', 'rgba(200,196,186,0.9)', 'rgba(90,84,74,0.9)', 'rgba(170,150,120,0.9)'][i % 4];
    g.beginPath();
    g.ellipse(bx, by, 1.5 + P.r() * 3, 1 + P.r() * 2.5, P.r() * 3, 0, TAU);
    g.fill();
  }
  done();
  b = place('slurry', 256, 256);
  for (let i = 0; i < 14; i++) {
    const bx = b[0] + b[2] * (0.25 + P.r() * 0.5);
    const by = b[1] + b[3] * (0.25 + P.r() * 0.5);
    const br = 14 + P.r() * 40;
    g.fillStyle = 'rgba(168,166,160,0.85)';
    g.beginPath();
    g.ellipse(bx, by, br, br * (0.5 + P.r() * 0.5), P.r() * 3, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(110,108,100,0.6)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(b[0] + 128 + (P.r() - 0.5) * 80, b[1] + 128 + (P.r() - 0.5) * 80, 10 + P.r() * 20, 0, 4);
    g.stroke();
  }
  done();
  // a worn yellow line, along the tile
  b = place('lineY', 64, 256);
  g.fillStyle = 'rgba(232,192,32,0.9)';
  g.fillRect(b[0] + 16, b[1], 32, b[3]);
  g.globalCompositeOperation = 'destination-out';
  dabs(b, 60, 2, 9, ['#000'], 0.6);
  g.globalCompositeOperation = 'source-over';
  done();
  // cracks in concrete with weeds
  b = place('cracks', 256, 256);
  g.strokeStyle = 'rgba(50,44,36,0.7)';
  g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    let px = b[0] + 20 + P.r() * 60;
    let py = b[1] + 20 + P.r() * 200;
    g.beginPath();
    g.moveTo(px, py);
    for (let k = 0; k < 10; k++) {
      px += 12 + P.r() * 10;
      py += (P.r() - 0.5) * 30;
      g.lineTo(px, py);
    }
    g.stroke();
    dabs([px - 10, py - 10, 20, 20], 6, 2, 5, ['rgba(90,120,50,0.9)'], 0.8);
  }
  done();
  // wet sand washed out of a heap
  b = place('sand', 256, 256);
  for (let i = 0; i < 30; i++) {
    const bx = b[0] + b[2] * (0.2 + P.r() * 0.6);
    const by = b[1] + b[3] * (0.2 + P.r() * 0.6);
    const br = 18 + P.r() * 50;
    const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
    grad.addColorStop(0, 'rgba(196,170,120,0.5)');
    grad.addColorStop(1, 'rgba(196,170,120,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  done();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // rows from the top, like the DataTexture of the other atlas
  tex.flipY = false;
  return {map: tex, tile: P.tiles};
}

/**
 * A soft white puff for steam and dust.
 * @return {!THREE.CanvasTexture}
 */
export function puff() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Paints both atlases.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, ground: {map: !THREE.CanvasTexture, tile: !Object<string, !Array<number>>}}}
 */
export function paintYard() {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c.getContext('2d', {willReadFrequently: true});
  };
  P.g = make();
  P.mk = make();
  P.mk.fillStyle = '#000';
  P.mk.fillRect(0, 0, S, S);
  P.size = S;
  P.sky = new Array(S / 32).fill(0);
  P.tiles = {};
  board('signGate', 512, 128, ['RÖCKELEIN', 'WERKSEINFAHRT'], '#2a58a8', '#ffffff', '#1a2a4a');
  board('signWaage', 256, 128, ['FAHRZEUG-', 'WAAGE'], '#f4f4f0', '#1a1a1a', '#2a58a8');
  board('signParents', 256, 128, ['BETRETEN VERBOTEN!', 'Eltern haften für', 'ihre Kinder'], '#f2c618', '#1a1a1a', '#1a1a1a');
  board('signSmoke', 256, 128, ['RAUCHER-', 'ECKE'], '#f4f4f0', '#2a6a2a', '#5a3a22');
  board('signStock', 256, 128, ['LAGER', 'FERTIGTEILE'], '#2a58a8', '#ffffff', '#1a2a4a');
  for (const f of [
    concrete,
    stackSide,
    latticeTop,
    pipeSide,
    blocksSide,
    paversSide,
    foil,
    rust,
    steel,
    corrugated,
    formFace,
    formBack,
    ibc,
    planks,
    checker,
    hutWindow,
    safetyBoard,
    heapTile,
    sandGround,
    yardConcrete,
    mixerDrum,
    meshMat,
  ]) {
    f();
  }
  for (const f of [
    pipeEnd,
    blocksTop,
    paversTop,
    kerbSide,
    foilTop,
    palletSide,
    timber,
    iron,
    rebar,
    hazard,
    redWhite,
    barrel,
    barrelTop,
    cableEnd,
    cable,
    rubble,
    tyre,
    hub,
    grille,
    plastic,
    hutDoor,
    warnSign,
    speedSign,
    flats,
    latticeGap,
    doubleWall,
    display,
    sacks,
  ]) {
    f();
  }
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
  const tile = P.tiles;
  const ground = paintGround();
  return {map: tex, tile, ground};
}
