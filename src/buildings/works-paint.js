/**
 * @fileoverview The painted atlas of Röckelein's works: the KR emblem and
 * the blue lettering, precast concrete and pale cladding, blue fascias,
 * roller gates with their numbers, corrugated fibre-cement and membrane
 * roofs with moss and rust, wired glass, the cream cladding of the mixing
 * tower, riveted blue iron and brass in the goblin way, and the offices'
 * plaster, ribbon windows, louvres and red tiles.
 *
 * One canvas of 2048 px. The alpha channel is a mask as in the house atlas:
 * 1 where the vertex colour tints the paint, 0.5 where the paint keeps its
 * own colour (see tintedMaterial() in house-mesh.js).
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';

const S = 2048;
const TAU = Math.PI * 2;
// Röckelein's blue and red (from the company's logo)
export const KR_BLUE = '#284d98';
export const KR_RED = '#c20d19';
const WORD = 'Impact, "Arial Narrow", "Arial Black", sans-serif';
const SCRIPT = '"Brush Script MT", "Snell Roundhand", "Segoe Script", cursive';

/** The canvas, its mask, a skyline packer and the tiles placed so far. */
const P = {g: null, mk: null, r: rng(91), sky: new Array(S / 32).fill(0), tiles: {}};

/**
 * A colour made lighter or darker, as a CSS string.
 * @param {string} hex
 * @param {number} f
 * @param {number=} a
 * @return {string}
 */
function shade(hex, f, a = 1) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * f)));
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * Finds room for a tile, a few pixels inside so mipmaps do not bleed.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {boolean} tint Whether the vertex colour tints it.
 * @return {!Array<number>} x, y, w, h in pixels.
 */
function place(name, w, h, tint) {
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
    throw new Error(`works atlas full at ${name}`);
  }
  P.sky.fill(top + h, best, best + cols);
  const x = best * 32;
  const k = 3;
  P.tiles[name] = [(x + k) / S, (top + k) / S, (x + w - k) / S, (top + h - k) / S];
  P.mk.fillStyle = tint ? '#fff' : '#000';
  P.mk.fillRect(x, top, w, h);
  P.g.save();
  P.g.beginPath();
  P.g.rect(x, top, w, h);
  P.g.clip();
  return [x, top, w, h];
}

/** Ends the clip of the last place(). */
const done = () => P.g.restore();

/**
 * Marks part of the mask as kept (not tinted).
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function keep(x, y, w, h) {
  P.mk.fillStyle = '#000';
  P.mk.fillRect(x, y, w, h);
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
 * Rust or rain running down from points near the top of a box.
 * @param {!Array<number>} box
 * @param {number} n
 * @param {string} color
 * @param {number} alpha
 * @param {number=} width
 */
function streaks(box, n, color, alpha, width = 5) {
  const {g, r} = P;
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3] * 0.3;
    const len = 16 + r() * box[3] * 0.7;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shade(color, 1, alpha));
    grad.addColorStop(1, shade(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 1.5 + r() * width, len);
  }
}

/**
 * Round rivets in a row, lit from the top left.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 * @param {string=} base
 */
function rivets(x0, y0, x1, y1, n, size, base = '#5a5c62') {
  const {g} = P;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.6)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = base;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(240,240,235,0.8)';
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
 * @param {number=} e
 */
function bevel(x, y, w, h, base, e = 4) {
  const {g} = P;
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = shade(base, 1.45, 0.75);
  g.fillRect(x, y, w, e);
  g.fillRect(x, y, e, h);
  g.fillStyle = shade(base, 0.45, 0.8);
  g.fillRect(x, y + h - e, w, e);
  g.fillRect(x + w - e, y, e, h);
}

/**
 * A vertical gradient over a box: grime at the foot, light at the head.
 * @param {!Array<number>} box
 * @param {string} top
 * @param {string} bottom
 * @param {number=} from Where the gradient starts, 0..1 down.
 */
function grime(box, top, bottom, from = 0) {
  const [x, y, w, h] = box;
  const grad = P.g.createLinearGradient(0, y + h * from, 0, y + h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  P.g.fillStyle = grad;
  P.g.fillRect(x, y + h * from, w, h * (1 - from));
}

/**
 * Lettering with a dark outline and a soft drop shadow.
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {?string} line
 * @param {number=} maxW
 * @param {string=} face
 * @param {string=} weight
 */
function letters(text, x, y, size, fill, line, maxW = 9999, face = WORD, weight = '400') {
  const {g} = P;
  g.font = `${weight} ${size}px ${face}`;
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
  g.fillText(text, 3, 4);
  if (line) {
    g.lineWidth = size * 0.12;
    g.strokeStyle = line;
    g.strokeText(text, 0, 0);
  }
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

// ------------------------------------------------------------------ emblem

/**
 * Röckelein's KR: a blue K-block and a red R beside it, parted by a white
 * seam, drawn into a box of w by h (the emblem is about 1.48 by 1).
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function emblem(x, y, w, h) {
  const {g} = P;
  const X = u => x + (u / 600) * w;
  const Y = v => y + (v / 405) * h;
  g.fillStyle = KR_BLUE;
  g.beginPath();
  for (const [u, v] of [
    [0, 0],
    [318, 0],
    [172, 202],
    [328, 405],
    [0, 405],
  ]) {
    g.lineTo(X(u), Y(v));
  }
  g.fill();
  g.fillStyle = KR_RED;
  g.beginPath();
  g.moveTo(X(336), Y(0));
  g.lineTo(X(480), Y(0));
  g.bezierCurveTo(X(560), Y(0), X(600), Y(50), X(600), Y(112));
  g.bezierCurveTo(X(600), Y(170), X(565), Y(212), X(508), Y(232));
  g.lineTo(X(600), Y(405));
  g.lineTo(X(346), Y(405));
  g.lineTo(X(192), Y(202));
  g.closePath();
  g.fill();
  // painted light: a soft sheen over the top
  const sheen = g.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = sheen;
  g.fillRect(x, y, w, h);
}

/**
 * RÖCKELEIN in its heavy condensed blue letters.
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {number} maxW
 * @param {string=} fill
 */
function wordmark(x, y, size, maxW, fill = KR_BLUE) {
  letters('RÖCKELEIN', x, y, size, fill, null, maxW, WORD);
}

/** The emblem alone on a white enamel plate with a riveted rim. */
function plateKR() {
  const [x, y, w, h] = place('kr', 256, 192, false);
  bevel(x, y, w, h, '#f4f4f0', 6);
  emblem(x + 22, y + 20, w - 44, h - 40);
  rivets(x + 10, y + 10, x + w - 10, y + 10, 7, 3.5);
  rivets(x + 10, y + h - 10, x + w - 10, y + h - 10, 7, 3.5);
  done();
}

/** The emblem over the word, as on the tower and the trucks. */
function plateKRWord() {
  const [x, y, w, h] = place('krWord', 512, 448, false);
  bevel(x, y, w, h, '#f6f6f2', 8);
  emblem(x + 66, y + 34, w - 132, (w - 132) / 1.48);
  wordmark(x + w / 2, y + h - 74, 104, w - 70);
  P.g.strokeStyle = 'rgba(40,40,50,0.4)';
  P.g.lineWidth = 3;
  P.g.strokeRect(x + 12, y + 12, w - 24, h - 24);
  rivets(x + 16, y + 16, x + w - 16, y + 16, 12, 5);
  rivets(x + 16, y + h - 16, x + w - 16, y + h - 16, 12, 5);
  done();
}

/**
 * A long sign: the emblem, then lines of lettering.
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {string} big
 * @param {string} small
 */
function longSign(name, w, h, big, small) {
  const [x, y] = place(name, w, h, false);
  bevel(x, y, w, h, '#f6f6f2', 6);
  const eh = h - 28;
  emblem(x + 16, y + 14, eh * 1.48, eh);
  const tx = x + 16 + eh * 1.48 + (w - eh * 1.48 - 32) / 2 + 8;
  const tw = w - eh * 1.48 - 56;
  if (small) {
    wordmark(tx, y + h * 0.38, h * 0.56, tw);
    letters(small, tx, y + h * 0.8, h * 0.22, '#1a2a4a', null, tw, WORD);
  } else {
    wordmark(tx, y + h / 2 + 2, h * 0.8, tw);
  }
  P.g.fillStyle = KR_BLUE;
  P.g.fillRect(x, y + h - 6, w, 6);
  done();
}

/** "Kaspar Röckelein" in blue script, as over the door of the head office. */
function scriptSign() {
  const [x, y, w, h] = place('script', 1024, 176, false);
  P.g.fillStyle = '#ecece6';
  P.g.fillRect(x, y, w, h);
  dabs([x, y, w, h], 80, 6, 30, ['#f4f4ee', '#e0e0d8'], 0.4);
  // letters of light-edged blue, standing a little off the wall
  P.g.save();
  P.g.font = `italic 700 ${h * 0.7}px ${SCRIPT}`;
  P.g.textAlign = 'center';
  P.g.textBaseline = 'middle';
  const tw = P.g.measureText('Kaspar Röckelein').width;
  P.g.translate(x + w / 2, y + h * 0.55);
  P.g.scale(Math.min(1, (w - 40) / tw), 1);
  P.g.fillStyle = 'rgba(0,0,0,0.3)';
  P.g.fillText('Kaspar Röckelein', 5, 6);
  P.g.lineWidth = 7;
  P.g.strokeStyle = '#a8c4ec';
  P.g.strokeText('Kaspar Röckelein', 0, 0);
  const grad = P.g.createLinearGradient(0, -h * 0.3, 0, h * 0.3);
  grad.addColorStop(0, '#4a7ad0');
  grad.addColorStop(1, '#1c3a80');
  P.g.fillStyle = grad;
  P.g.fillText('Kaspar Röckelein', 0, 0);
  P.g.restore();
  done();
}

/** A tall banner for the flagpoles: blue hem, the emblem, the word running down. */
function banner() {
  const [x, y, w, h] = place('flag', 128, 384, false);
  P.g.fillStyle = '#f6f6f2';
  P.g.fillRect(x, y, w, h);
  P.g.fillStyle = KR_BLUE;
  P.g.fillRect(x, y, w, 16);
  P.g.fillRect(x, y + h - 24, w, 24);
  emblem(x + 14, y + 30, w - 28, (w - 28) / 1.48);
  P.g.save();
  P.g.translate(x + w / 2, y + 250);
  P.g.rotate(Math.PI / 2);
  wordmark(0, 0, 58, 200);
  P.g.restore();
  // folds
  for (let i = 0; i < 3; i++) {
    const grad = P.g.createLinearGradient(x + i * 43, 0, x + i * 43 + 43, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    grad.addColorStop(1, 'rgba(0,0,0,0.08)');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i * 43, y, 43, h);
  }
  done();
}

/** Bay numbers: ten white digits on blue enamel, side by side. */
function numbers() {
  const [x, y] = place('digits', 640, 64, false);
  for (let i = 0; i < 10; i++) {
    bevel(x + i * 64 + 2, y + 2, 60, 60, KR_BLUE, 3);
    letters(String(i), x + i * 64 + 32, y + 34, 50, '#ffffff', null, 50, WORD);
  }
  done();
}

/** Safety plates: a yellow warning triangle and a blue round order. */
function safety() {
  let [x, y, w, h] = place('warn', 128, 128, false);
  P.g.fillStyle = '#f4f2ea';
  P.g.fillRect(x, y, w, h);
  P.g.fillStyle = '#1a1a1a';
  P.g.beginPath();
  P.g.moveTo(x + 64, y + 10);
  P.g.lineTo(x + 120, y + 112);
  P.g.lineTo(x + 8, y + 112);
  P.g.fill();
  P.g.fillStyle = '#f2c414';
  P.g.beginPath();
  P.g.moveTo(x + 64, y + 26);
  P.g.lineTo(x + 106, y + 104);
  P.g.lineTo(x + 22, y + 104);
  P.g.fill();
  letters('!', x + 64, y + 76, 52, '#1a1a1a', null, 60, WORD);
  done();
  [x, y, w, h] = place('order', 128, 128, false);
  P.g.fillStyle = '#f4f2ea';
  P.g.fillRect(x, y, w, h);
  P.g.fillStyle = '#1e5ab4';
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 56, 0, TAU);
  P.g.fill();
  // a hard hat
  P.g.fillStyle = '#ffffff';
  P.g.beginPath();
  P.g.arc(x + 64, y + 74, 30, Math.PI, 0);
  P.g.fill();
  P.g.fillRect(x + 26, y + 72, 76, 8);
  done();
}

// ------------------------------------------------------------------ walls

/** Precast concrete to tint: pores, a panel joint, lifting anchors, splash. */
function concrete() {
  const b = place('conc', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#dedad2';
  P.g.fillRect(...b);
  dabs(b, 240, 4, 24, ['#e8e6e0', '#cfcbc2', '#d6d2c8', '#f2f0ea'], 0.4);
  dabs(b, 600, 0.6, 1.8, ['#8a8680', '#a09c94'], 0.55);
  streaks(b, 16, '#6a645a', 0.22);
  P.g.fillStyle = 'rgba(70,64,58,0.65)';
  P.g.fillRect(x, y, w, 3);
  P.g.fillRect(x, y, 3, h);
  P.g.fillStyle = 'rgba(255,255,255,0.4)';
  P.g.fillRect(x + 3, y + 3, w - 3, 2);
  grime(b, 'rgba(90,80,64,0)', 'rgba(90,80,64,0.35)', 0.7);
  done();
}

/** The plinth of a hall: a precast panel, its joint, splash and moss at the foot. */
function plinth() {
  const b = place('plinth', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e2ded4';
  P.g.fillRect(...b);
  dabs(b, 260, 5, 26, ['#ebe8e0', '#d2cec4', '#dad6cc', '#f4f2ec'], 0.38);
  dabs(b, 700, 0.6, 1.8, ['#8a8680', '#9e9a92'], 0.5);
  // the joint between panels and the drip edge on top
  bevel(x, y, w, 10, '#c8c4ba', 3);
  P.g.fillStyle = 'rgba(60,56,50,0.7)';
  P.g.fillRect(x + w - 4, y, 4, h);
  streaks([x, y + 10, w, h], 10, '#5a564e', 0.2, 4);
  // splash, dirt and a little moss along the foot
  grime(b, 'rgba(110,96,70,0)', 'rgba(96,82,58,0.55)', 0.72);
  dabs([x, y + h - 26, w, 26], 30, 3, 10, ['#5a6a34', '#6a7a3a', '#4a4030'], 0.35);
  done();
}

/** Pale trapezoid cladding to tint: ribs, a sheet lap, grime from the eaves. */
function cladding() {
  const b = place('clad', 256, 256, true);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = P.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#d2d2ce');
    grad.addColorStop(0.15, '#ffffff');
    grad.addColorStop(0.35, '#f0f0ec');
    grad.addColorStop(0.6, '#e2e2de');
    grad.addColorStop(0.72, '#a4a4a0');
    grad.addColorStop(1, '#dadad6');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i, y, 16, h);
  }
  dabs(b, 70, 4, 18, ['#c8c8c0', '#ffffff'], 0.16);
  streaks(b, 22, '#6a6a64', 0.22, 4);
  streaks(b, 5, '#9a5a2a', 0.3, 3);
  // rain off the fascia: long dark tracks from the very top
  for (let i = 0; i < 9; i++) {
    const sx = x + P.r() * w;
    const len = h * (0.3 + P.r() * 0.6);
    const grad = P.g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, 'rgba(70,66,58,0.35)');
    grad.addColorStop(1, 'rgba(70,66,58,0)');
    P.g.fillStyle = grad;
    P.g.fillRect(sx, y, 3 + P.r() * 6, len);
  }
  // fixings in two rows
  for (const yy of [y + 8, y + h * 0.5]) {
    for (let i = 0; i < w; i += 16) {
      P.g.fillStyle = 'rgba(40,40,40,0.55)';
      P.g.fillRect(x + i + 11, yy, 2, 2);
    }
  }
  grime(b, 'rgba(80,80,76,0.12)', 'rgba(80,80,76,0)', 0);
  done();
}

/** A ribbon of square windows in blue frames, the sill below. */
function ribbon() {
  const b = place('ribbon', 256, 128, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#eeeeea';
  P.g.fillRect(...b);
  const n = 4;
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const px = x + i * pw;
    bevel(px + 4, y + 14, pw - 8, h - 34, KR_BLUE, 4);
    const grad = P.g.createLinearGradient(px, y + 20, px + pw, y + h - 24);
    grad.addColorStop(0, '#9ab8cc');
    grad.addColorStop(0.45, '#40566c');
    grad.addColorStop(1, '#22303e');
    P.g.fillStyle = grad;
    P.g.fillRect(px + 11, y + 21, pw - 22, h - 48);
    // a glint and the mullion
    P.g.fillStyle = 'rgba(255,255,255,0.35)';
    P.g.beginPath();
    P.g.moveTo(px + 14, y + 24);
    P.g.lineTo(px + 30, y + 24);
    P.g.lineTo(px + 14, y + 50);
    P.g.fill();
    P.g.fillStyle = KR_BLUE;
    P.g.fillRect(px + pw / 2 - 2, y + 21, 4, h - 48);
  }
  bevel(x, y + h - 18, w, 10, '#c8c6c0', 3);
  streaks([x, y + h - 10, w, 10], 8, '#5a5650', 0.25, 3);
  done();
}

/** A roller gate in its frame: grey slats, hazard posts, a plate for its number. */
function gate() {
  const b = place('gate', 256, 256, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#4a4c50';
  P.g.fillRect(...b);
  for (let k = 0; k < h - 30; k += 10) {
    const grad = P.g.createLinearGradient(0, y + 26 + k, 0, y + 36 + k);
    grad.addColorStop(0, '#d2d4d6');
    grad.addColorStop(0.5, '#aeb2b6');
    grad.addColorStop(1, '#7a7e84');
    P.g.fillStyle = grad;
    P.g.fillRect(x + 18, y + 26 + k, w - 36, 9);
  }
  // the box the gate rolls into, the guide posts striped in warning yellow
  bevel(x, y, w, 26, '#8a8e94', 4);
  for (const px of [x, x + w - 18]) {
    for (let k = 0; k < h; k += 24) {
      P.g.fillStyle = (k / 24) % 2 ? '#1a1a1a' : '#f2c414';
      P.g.fillRect(px, y + 26 + k, 18, 12);
      P.g.fillStyle = (k / 24) % 2 ? '#f2c414' : '#1a1a1a';
      P.g.fillRect(px, y + 38 + k, 18, 12);
    }
  }
  streaks([x + 18, y + 26, w - 36, h - 26], 14, '#6a4a30', 0.3, 4);
  grime([x, y, w, h], 'rgba(80,66,48,0)', 'rgba(80,66,48,0.5)', 0.8);
  // a small window strip
  P.g.fillStyle = '#2c3a48';
  for (let i = 0; i < 4; i++) {
    P.g.fillRect(x + 34 + i * 50, y + 110, 34, 10);
  }
  done();
}

/** A louvred vent in a frame, dark slats lit on top, a little rust. */
function louvre() {
  const b = place('louvre', 256, 128, false);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#7a7e86', 6);
  for (let k = 10; k < h - 10; k += 12) {
    const grad = P.g.createLinearGradient(0, y + k, 0, y + k + 12);
    grad.addColorStop(0, '#d0d4d8');
    grad.addColorStop(0.4, '#8a8e94');
    grad.addColorStop(1, '#2a2c30');
    P.g.fillStyle = grad;
    P.g.fillRect(x + 10, y + k, w - 20, 12);
  }
  streaks([x, y + h - 20, w, 20], 8, '#8a4a20', 0.4, 3);
  done();
}

/** A steel door painted blue, a small window and a kick plate. */
function door() {
  const b = place('door', 128, 256, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d8d6d0';
  P.g.fillRect(...b);
  bevel(x + 14, y + 20, w - 28, h - 20, KR_BLUE, 5);
  P.g.fillStyle = '#2a3a4c';
  P.g.fillRect(x + 36, y + 46, w - 72, 50);
  P.g.fillStyle = 'rgba(255,255,255,0.3)';
  P.g.fillRect(x + 40, y + 50, 14, 20);
  bevel(x + 22, y + h - 40, w - 44, 30, '#9a9ca0', 3);
  P.g.fillStyle = '#c8a040';
  P.g.fillRect(x + w - 34, y + 140, 12, 6);
  done();
}

/** A precast column to tint: bevelled edges, a lifting anchor, stains. */
function pillar() {
  const b = place('pillar', 128, 256, true);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#e0dcd2', 8);
  dabs(b, 120, 3, 12, ['#ebe8e0', '#cfcbc2'], 0.4);
  dabs(b, 250, 0.6, 1.6, ['#8a8680'], 0.5);
  streaks(b, 6, '#6a645a', 0.25, 4);
  grime(b, 'rgba(96,82,58,0)', 'rgba(96,82,58,0.5)', 0.8);
  done();
}

/** The blue fascia: riveted plates, a light drip edge at the top. */
function fascia() {
  const b = place('fascia', 512, 64, false);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#4a74c4');
  grad.addColorStop(0.2, KR_BLUE);
  grad.addColorStop(1, '#1a3470');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  P.g.fillStyle = '#e8eef8';
  P.g.fillRect(x, y, w, 5);
  for (let i = 0; i < w; i += 128) {
    P.g.fillStyle = 'rgba(10,20,40,0.6)';
    P.g.fillRect(x + i, y + 5, 3, h);
    rivets(x + i + 12, y + 16, x + i + 12, y + h - 12, 3, 3, '#3a5aa0');
  }
  rivets(x + 30, y + h - 10, x + w - 20, y + h - 10, 16, 2.6, '#3a5aa0');
  streaks([x, y + 10, w, h], 6, '#0a1020', 0.3, 3);
  done();
}

// ------------------------------------------------------------------ roofs

/** Corrugated fibre cement to tint: ribs down the slope, laps, moss, lichen, rust from the hooks. */
function roofFibre() {
  const b = place('roofFc', 512, 512, true);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = P.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#8e8e8a');
    grad.addColorStop(0.35, '#e6e6e0');
    grad.addColorStop(0.55, '#d0d0ca');
    grad.addColorStop(1, '#8a8a86');
    P.g.fillStyle = grad;
    P.g.fillRect(x + i, y, 16, h);
  }
  // sheets: each a little lighter or darker, laps across
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      P.g.fillStyle = P.r() < 0.5 ? `rgba(255,255,255,${P.r() * 0.12})` : `rgba(40,40,36,${P.r() * 0.14})`;
      P.g.fillRect(x + col * 128, y + row * 128, 128, 128);
    }
    P.g.fillStyle = 'rgba(20,20,20,0.45)';
    P.g.fillRect(x, y + row * 128 + 122, w, 6);
    P.g.fillStyle = 'rgba(255,255,255,0.3)';
    P.g.fillRect(x, y + row * 128 + 119, w, 3);
    rivets(x + 8, y + row * 128 + 112, x + w - 8, y + row * 128 + 112, 16, 2.4, '#6a6a66');
  }
  // lichen, moss in the laps, dark rain tracks
  dabs(b, 140, 2, 9, ['#c8c070', '#a8a860', '#e0d890'], 0.35);
  dabs(b, 60, 4, 18, ['#5a6a34', '#4a5a2c', '#6a6a3a'], 0.28);
  streaks(b, 30, '#4a4a44', 0.25, 6);
  streaks(b, 8, '#8a4a20', 0.35, 4);
  done();
}

/** A white membrane roof to tint: welded seams, ponding stains, patches. */
function roofMembrane() {
  const b = place('roofMem', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f2f2ee';
  P.g.fillRect(...b);
  dabs(b, 90, 8, 40, ['#e6e6e0', '#fafaf8', '#dcdcd4'], 0.35);
  for (let i = 0; i < w; i += 64) {
    P.g.fillStyle = 'rgba(120,120,110,0.35)';
    P.g.fillRect(x + i, y, 3, h);
    P.g.fillStyle = 'rgba(255,255,255,0.6)';
    P.g.fillRect(x + i + 3, y, 2, h);
  }
  dabs(b, 5, 14, 36, ['#b8b4a4', '#a8a490'], 0.22);
  // a patch, its edges sealed
  P.g.fillStyle = 'rgba(210,210,200,0.8)';
  P.g.fillRect(x + 150, y + 60, 50, 40);
  P.g.strokeStyle = 'rgba(100,100,90,0.5)';
  P.g.lineWidth = 2;
  P.g.strokeRect(x + 150, y + 60, 50, 40);
  done();
}

/** Wired glass in iron glazing bars, greenish, for lanterns and roof lights. */
function glazing() {
  const b = place('glazing', 256, 256, false);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#c8dcd4');
  grad.addColorStop(0.5, '#7a9a94');
  grad.addColorStop(1, '#a4bcb4');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  // the wire mesh
  P.g.strokeStyle = 'rgba(40,60,60,0.25)';
  P.g.lineWidth = 1;
  for (let i = 0; i < w; i += 8) {
    P.g.beginPath();
    P.g.moveTo(x + i, y);
    P.g.lineTo(x + i, y + h);
    P.g.moveTo(x, y + i);
    P.g.lineTo(x + w, y + i);
    P.g.stroke();
  }
  dabs(b, 30, 6, 24, ['#e8f4f0', '#5a706c'], 0.25);
  dabs(b, 16, 4, 14, ['#6a6a50', '#8a8a60'], 0.3);
  for (let i = 0; i <= w; i += 64) {
    bevel(x + i - 5, y, 10, h, '#4a4c52', 2);
  }
  bevel(x, y, w, 8, '#4a4c52', 2);
  bevel(x, y + h - 8, w, 8, '#4a4c52', 2);
  done();
}

/** A roof light seen from above: a milky dome in a frame. */
function roofLight() {
  const b = place('roofLight', 128, 128, false);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#8a8c90', 6);
  const grad = P.g.createRadialGradient(x + 48, y + 42, 4, x + 64, y + 64, 64);
  grad.addColorStop(0, '#dfe8e8');
  grad.addColorStop(0.35, '#7a9098');
  grad.addColorStop(1, '#3a4a54');
  P.g.fillStyle = grad;
  P.g.fillRect(x + 12, y + 12, w - 24, h - 24);
  dabs([x + 12, y + 12, w - 24, h - 24], 10, 4, 12, ['#9a9a80'], 0.25);
  done();
}

/** Gravel on a flat roof to tint. */
function roofGravel() {
  const b = place('gravel', 256, 256, true);
  P.g.fillStyle = '#b8b0a2';
  P.g.fillRect(...b);
  dabs(b, 1600, 1, 3.2, ['#8a8274', '#d8d0c0', '#a09684', '#6a6258', '#e8e0d0'], 0.8);
  dabs(b, 30, 8, 24, ['#6a7a3a', '#5a5040'], 0.15);
  done();
}

/** Red clay tiles to tint, in rows with dark gaps and a little moss. */
function clayTiles() {
  const b = place('tiles', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#c8b4a8';
  P.g.fillRect(...b);
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i < 8; i++) {
      const tx = x + i * 32 + (row % 2) * 16;
      const ty = y + row * 32;
      const f = 0.86 + P.r() * 0.22;
      const grad = P.g.createLinearGradient(tx, 0, tx + 32, 0);
      grad.addColorStop(0, shade('#e4d4c8', f * 0.8));
      grad.addColorStop(0.45, shade('#f4ece4', f));
      grad.addColorStop(1, shade('#c8b4a8', f * 0.75));
      P.g.fillStyle = grad;
      P.g.beginPath();
      P.g.moveTo(tx + 1, ty);
      P.g.lineTo(tx + 31, ty);
      P.g.lineTo(tx + 31, ty + 26);
      P.g.quadraticCurveTo(tx + 16, ty + 33, tx + 1, ty + 26);
      P.g.fill();
      P.g.fillStyle = 'rgba(40,20,10,0.35)';
      P.g.fillRect(tx, ty + 26, 32, 3);
    }
  }
  dabs(b, 26, 3, 10, ['#5a6a34', '#7a7a4a'], 0.25);
  done();
}

// ------------------------------------------------------------------ tower

/** The mixing tower's cream cladding: wide panels, dark grooves, rain marks. */
function towerClad() {
  const b = place('tclad', 256, 512, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#ece6d6';
  P.g.fillRect(...b);
  for (let i = 0; i < w; i += 16) {
    P.g.fillStyle = i % 32 ? 'rgba(255,255,255,0.25)' : 'rgba(120,110,90,0.18)';
    P.g.fillRect(x + i, y, 8, h);
  }
  // the dark pilaster grooves, as on the photographs of the plant
  for (const gx of [x + 20, x + 148]) {
    P.g.fillStyle = '#5a5e6a';
    P.g.fillRect(gx, y, 22, h);
    P.g.fillStyle = 'rgba(255,255,255,0.25)';
    P.g.fillRect(gx, y, 3, h);
    P.g.fillStyle = 'rgba(0,0,0,0.4)';
    P.g.fillRect(gx + 19, y, 3, h);
  }
  for (const gy of [y + h / 2 - 2, y + h - 4]) {
    P.g.fillStyle = 'rgba(80,70,56,0.5)';
    P.g.fillRect(x, gy, w, 4);
  }
  streaks(b, 26, '#7a705a', 0.22, 5);
  dabs(b, 60, 4, 16, ['#f6f2e6', '#d6ceb8'], 0.25);
  done();
}

// ------------------------------------------------------------------ iron

/** Riveted iron plates to tint: seams, bolts, wear on the edges. */
function ironPlates() {
  const b = place('iron', 256, 256, true);
  const [x, y, w, h] = b;
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 2; k++) {
      bevel(x + i * 128, y + k * 128, 128, 128, '#c4c4c4', 6);
      rivets(x + i * 128 + 12, y + k * 128 + 12, x + i * 128 + 116, y + k * 128 + 12, 6, 4, '#8a8a8a');
      rivets(x + i * 128 + 12, y + k * 128 + 116, x + i * 128 + 116, y + k * 128 + 116, 6, 4, '#8a8a8a');
    }
  }
  dabs(b, 80, 3, 14, ['#e0e0e0', '#9a9a9a'], 0.25);
  streaks(b, 10, '#3a3a3a', 0.25, 4);
  done();
}

/** Dark iron with a row of bolts, for bands and edges. */
function ironBand() {
  const b = place('ironBand', 256, 64, false);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#3c3c42', 5);
  rivets(x + 12, y + h / 2, x + w - 12, y + h / 2, 10, 5, '#6a6a72');
  done();
}

/** A box girder's side to tint: stiffeners every so often and rivet rows. */
function girder() {
  const b = place('girder', 512, 128, true);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#f0f0f0');
  grad.addColorStop(0.15, '#d0d0d0');
  grad.addColorStop(1, '#9a9a9a');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  for (let i = 0; i < w; i += 64) {
    bevel(x + i + 28, y + 8, 8, h - 16, '#b4b4b4', 2);
  }
  rivets(x + 6, y + 8, x + w - 6, y + 8, 40, 2.6, '#8a8a8a');
  rivets(x + 6, y + h - 8, x + w - 6, y + h - 8, 40, 2.6, '#8a8a8a');
  streaks(b, 10, '#5a3a20', 0.25, 3);
  done();
}

/** Yellow and black warning stripes. */
function hazard() {
  const b = place('hazard', 256, 64, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1a1a1a';
  P.g.fillRect(...b);
  P.g.fillStyle = '#f2c414';
  for (let i = -h; i < w + h; i += 48) {
    P.g.beginPath();
    P.g.moveTo(x + i, y + h);
    P.g.lineTo(x + i + 24, y + h);
    P.g.lineTo(x + i + 24 + h, y);
    P.g.lineTo(x + i + h, y);
    P.g.fill();
  }
  dabs(b, 30, 2, 8, ['#4a4030', '#8a7a50'], 0.3);
  done();
}

/** Polished brass with a dark edge. */
function brass() {
  const b = place('brass', 128, 128, false);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#f8e08a');
  grad.addColorStop(0.35, '#c8962c');
  grad.addColorStop(0.6, '#e8c060');
  grad.addColorStop(1, '#7a5418');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  dabs(b, 20, 3, 10, ['#5a8a6a', '#4a3a1a'], 0.25);
  done();
}

/** A gear wheel of brass on dark iron: teeth, spokes and a hub. */
function cog() {
  const b = place('cog', 256, 256, false);
  const [x, y] = b;
  const cx = x + 128;
  const cy = y + 128;
  P.g.fillStyle = '#26262a';
  P.g.fillRect(...b);
  P.g.fillStyle = '#5a4214';
  P.g.beginPath();
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU;
    const rr = k % 4 < 2 ? 124 : 104;
    P.g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  P.g.fill();
  const grad = P.g.createLinearGradient(x, y, x + 256, y + 256);
  grad.addColorStop(0, '#f2d47a');
  grad.addColorStop(0.5, '#b8862a');
  grad.addColorStop(1, '#6a4a14');
  P.g.fillStyle = grad;
  P.g.beginPath();
  P.g.arc(cx, cy, 104, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#26262a';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5;
    P.g.beginPath();
    P.g.arc(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62, 24, 0, TAU);
    P.g.fill();
  }
  P.g.strokeStyle = '#5a3a10';
  P.g.lineWidth = 6;
  P.g.beginPath();
  P.g.arc(cx, cy, 92, 0, TAU);
  P.g.stroke();
  P.g.fillStyle = '#3a3a40';
  P.g.beginPath();
  P.g.arc(cx, cy, 26, 0, TAU);
  P.g.fill();
  rivets(cx, cy, cx, cy, 1, 12, '#8a8a90');
  done();
}

/** A pressure gauge: brass rim, white face, a red needle. */
function gauge() {
  const b = place('gauge', 128, 128, false);
  const [x, y] = b;
  P.g.fillStyle = '#2a2a2e';
  P.g.fillRect(...b);
  P.g.fillStyle = '#c8962c';
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 60, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#f4f0e0';
  P.g.beginPath();
  P.g.arc(x + 64, y + 64, 48, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = '#2a2a2a';
  P.g.lineWidth = 2;
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
    P.g.beginPath();
    P.g.moveTo(x + 64 + Math.cos(a) * 40, y + 64 + Math.sin(a) * 40);
    P.g.lineTo(x + 64 + Math.cos(a) * 46, y + 64 + Math.sin(a) * 46);
    P.g.stroke();
  }
  P.g.strokeStyle = '#c81a10';
  P.g.lineWidth = 4;
  P.g.beginPath();
  P.g.moveTo(x + 64, y + 64);
  P.g.lineTo(x + 94, y + 40);
  P.g.stroke();
  done();
}

/** A grating of a catwalk, dark bars on light. */
function grating() {
  const b = place('grate', 128, 128, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#1c1c20';
  P.g.fillRect(...b);
  P.g.fillStyle = '#7a7c82';
  for (let i = 0; i < w; i += 12) {
    P.g.fillRect(x + i, y, 4, h);
  }
  for (let i = 0; i < h; i += 32) {
    P.g.fillRect(x, y + i, w, 3);
  }
  done();
}

/** The belt with sand and gravel on it. */
function belt() {
  const b = place('belt', 128, 256, false);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#26262a';
  P.g.fillRect(...b);
  P.g.fillStyle = '#b8a078';
  P.g.fillRect(x + 20, y, w - 40, h);
  dabs([x + 20, y, w - 40, h], 400, 1, 4, ['#8a7a5a', '#d8c8a0', '#6a6050', '#c8b080'], 0.8);
  done();
}

/** Rubber and dark oily iron. */
function dark() {
  const b = place('dark', 64, 64, false);
  P.g.fillStyle = '#1e1e22';
  P.g.fillRect(...b);
  dabs(b, 20, 2, 8, ['#2e2e34', '#121214'], 0.5);
  done();
}

/** A flat colour to tint, and glowing glass. */
function flats() {
  let b = place('white', 64, 64, true);
  P.g.fillStyle = '#f4f4f4';
  P.g.fillRect(...b);
  dabs(b, 20, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  done();
  b = place('glow', 64, 64, true);
  P.g.fillStyle = '#ffffff';
  P.g.fillRect(...b);
  done();
  b = place('glass', 64, 64, false);
  const grad = P.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1] + 64);
  grad.addColorStop(0, '#8aaac0');
  grad.addColorStop(1, '#1c2a38');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  done();
  b = place('woodDark', 64, 64, false);
  bevel(b[0], b[1], 64, 64, '#3a3a40', 4);
  done();
}

/** Sand or gravel heaped in a bunker, to tint. */
function heap() {
  const b = place('heap', 256, 256, true);
  P.g.fillStyle = '#d8d0c0';
  P.g.fillRect(...b);
  dabs(b, 900, 1, 4, ['#a8a090', '#ece4d4', '#8a8274', '#fff8ec'], 0.6);
  dabs(b, 40, 10, 30, ['#b8b0a0', '#f0e8d8'], 0.25);
  done();
}

/** Concrete of a yard to tint: joints, cracks, oil. */
function yardConcrete() {
  const b = place('yardConc', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d8d6d0';
  P.g.fillRect(...b);
  dabs(b, 220, 6, 30, ['#e2e0da', '#cecbc4', '#d4d2cc'], 0.35);
  dabs(b, 600, 0.6, 1.6, ['#9a968e', '#b0aca4'], 0.5);
  dabs(b, 4, 10, 26, ['#5a5650'], 0.14);
  P.g.fillStyle = 'rgba(90,86,80,0.55)';
  P.g.fillRect(x, y, w, 2);
  P.g.fillRect(x, y, 2, h);
  done();
}

// ------------------------------------------------------------------ offices

/**
 * One storey of the head office: a cream spandrel, then a ribbon window in
 * blue frames under a dark louvre box.
 */
function officeBay() {
  const b = place('hqBay', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0ead8';
  P.g.fillRect(...b);
  dabs(b, 120, 4, 18, ['#f6f2e4', '#e4dcc8'], 0.35);
  keep(x, y + 40, w, 150);
  P.g.fillStyle = '#4a4e58';
  P.g.fillRect(x, y + 40, w, 18);
  bevel(x, y + 58, w, 132, KR_BLUE, 5);
  for (let i = 0; i < 2; i++) {
    const px = x + i * 128;
    const grad = P.g.createLinearGradient(px, y + 64, px + 128, y + 184);
    grad.addColorStop(0, '#b4ccdc');
    grad.addColorStop(0.5, '#4a627a');
    grad.addColorStop(1, '#283848');
    P.g.fillStyle = grad;
    P.g.fillRect(px + 10, y + 66, 108, 116);
    P.g.fillStyle = KR_BLUE;
    P.g.fillRect(px + 62, y + 66, 5, 116);
    P.g.fillStyle = 'rgba(255,255,255,0.3)';
    P.g.beginPath();
    P.g.moveTo(px + 14, y + 70);
    P.g.lineTo(px + 44, y + 70);
    P.g.lineTo(px + 14, y + 110);
    P.g.fill();
  }
  bevel(x, y + 190, w, 10, '#c8c4b8', 3);
  streaks([x, y + 200, w, 56], 8, '#8a8270', 0.2, 3);
  done();
}

/** A storey of the front office: white plaster, a window under grey louvres. */
function frontBay() {
  const b = place('frontBay', 256, 256, true);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f6f4ee';
  P.g.fillRect(...b);
  dabs(b, 100, 4, 18, ['#ffffff', '#e8e6de'], 0.35);
  keep(x + 20, y + 40, w - 40, 170);
  // louvres half down
  bevel(x + 20, y + 40, w - 40, 18, '#9a9ca2', 3);
  for (let k = 58; k < 130; k += 8) {
    const grad = P.g.createLinearGradient(0, y + k, 0, y + k + 8);
    grad.addColorStop(0, '#c8cacc');
    grad.addColorStop(1, '#7a7c82');
    P.g.fillStyle = grad;
    P.g.fillRect(x + 22, y + k, w - 44, 8);
  }
  bevel(x + 20, y + 130, w - 40, 80, '#6a4a32', 5);
  const grad = P.g.createLinearGradient(x, y + 130, x + w, y + 210);
  grad.addColorStop(0, '#a8c0d0');
  grad.addColorStop(1, '#2a3a4a');
  P.g.fillStyle = grad;
  P.g.fillRect(x + 30, y + 138, w - 60, 64);
  P.g.fillStyle = '#6a4a32';
  P.g.fillRect(x + w / 2 - 3, y + 138, 6, 64);
  bevel(x + 14, y + 210, w - 28, 8, '#d8d6d0', 2);
  done();
}

/** Plaster to tint. */
function plaster() {
  const b = place('plaster', 128, 128, true);
  P.g.fillStyle = '#f2f0ea';
  P.g.fillRect(...b);
  dabs(b, 120, 3, 14, ['#ffffff', '#e2e0d8', '#ecebe4'], 0.4);
  dabs(b, 160, 0.6, 1.4, ['#b8b6ae'], 0.4);
  done();
}

/** The glass entrance: two doors, a fanlight, brushed steel. */
function entrance() {
  const b = place('entrance', 256, 256, false);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#a8acb2', 6);
  for (let i = 0; i < 2; i++) {
    const px = x + 12 + i * 116;
    const grad = P.g.createLinearGradient(px, y, px + 116, y + h);
    grad.addColorStop(0, '#c8dce8');
    grad.addColorStop(0.4, '#4a6a84');
    grad.addColorStop(1, '#1e2c3a');
    P.g.fillStyle = grad;
    P.g.fillRect(px, y + 60, 108, h - 72);
    P.g.fillRect(px, y + 12, 108, 40);
    P.g.fillStyle = '#d8dce0';
    P.g.fillRect(px + (i ? 6 : 96), y + 130, 6, 50);
  }
  P.g.fillStyle = 'rgba(255,255,255,0.35)';
  P.g.fillRect(x + 20, y + 66, 18, 100);
  done();
}

/** Grey concrete blocks, as Röckelein casts them, for low walls; to tint. */
function blocksWall() {
  const b = place('stoneWall', 256, 128, true);
  const [x, y] = b;
  P.g.fillStyle = '#6a6862';
  P.g.fillRect(...b);
  for (let row = 0; row < 4; row++) {
    for (let i = -1; i < 4; i++) {
      const bx = x + i * 80 + (row % 2) * 40;
      bevel(bx + 2, y + row * 32 + 2, 76, 28, shade('#c4c0b6', 0.9 + P.r() * 0.2), 3);
      dabs([bx + 4, y + row * 32 + 4, 72, 24], 30, 0.6, 1.6, ['#8a8680', '#d8d4ca'], 0.6);
    }
  }
  done();
}

/** Röckelein paving stones to tint: a herringbone of grey and anthracite. */
function paving() {
  const b = place('paving', 256, 256, true);
  const [x, y] = b;
  P.g.fillStyle = '#a8a49c';
  P.g.fillRect(...b);
  for (let row = 0; row < 16; row++) {
    for (let i = 0; i < 8; i++) {
      const f = 0.82 + P.r() * 0.3;
      const tone = (row + i) % 7 === 0 ? '#b4b0a8' : '#dedad2';
      if ((row + i) % 2) {
        bevel(x + i * 32 + 1, y + row * 16 + 1, 30, 14, shade(tone, f), 2);
      } else {
        bevel(x + i * 32 + 1, y + row * 16 + 1, 14, 14, shade(tone, f), 2);
        bevel(x + i * 32 + 17, y + row * 16 + 1, 14, 14, shade(tone, f * 0.95), 2);
      }
    }
  }
  done();
}

/** Bell bronze: dark green-brown with a lit flank. */
function bronze() {
  const b = place('bronze', 128, 128, false);
  const [x, y, w, h] = b;
  const grad = P.g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4a3a20');
  grad.addColorStop(0.35, '#d8b060');
  grad.addColorStop(0.55, '#a07a34');
  grad.addColorStop(1, '#3a2c18');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  dabs(b, 30, 2, 8, ['#4a7a5a', '#5a8a6a'], 0.35);
  done();
}

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintWorks() {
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
  longSign('signWorks', 1024, 160, '', 'BAUSTOFFWERK');
  scriptSign();
  longSign('signDepot', 768, 128, '', 'WERKSHOF');
  numbers();
  fascia();
  roofFibre();
  plateKRWord();
  towerClad();
  girder();
  for (const f of [
    concrete,
    plinth,
    cladding,
    ribbon,
    gate,
    pillar,
    roofMembrane,
    glazing,
    roofGravel,
    clayTiles,
    ironPlates,
    cog,
    officeBay,
    frontBay,
    entrance,
    paving,
    heap,
    yardConcrete,
  ]) {
    f();
  }
  plateKR();
  banner();
  for (const f of [
    door,
    louvre,
    blocksWall,
    belt,
    ironBand,
    hazard,
    roofLight,
    brass,
    gauge,
    grating,
    plaster,
    bronze,
    safety,
    dark,
    flats,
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
  return {map: tex, tile: P.tiles, canvas: P.g.canvas};
}
