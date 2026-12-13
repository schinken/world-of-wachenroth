/**
 * @fileoverview The painted atlas of Murk: the Bekleidungshaus with its pale
 * precast panels, teal oriel windows full of Dirndl, Lederhosen and tabards,
 * the MURK lettering and the glass porches; the ELO Tankautomat and the
 * Waschstraße; the paving of the car park; and the shop floor inside, with
 * racks of clothes, folded stacks, curtains, mirrors and signs.
 *
 * One canvas of 2048 px. As in the other atlases the alpha channel is a mask:
 * 1 where the vertex colour tints the paint, 0.5 where it keeps its own
 * colour (see tintedMaterial() in house-mesh.js).
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';

const S = 2048;
const TAU = Math.PI * 2;
// Murk's teal, from its logo, and the darker teal of its window frames.
export const TEAL = '#0ba8ba';
export const FRAME = '#13777c';
// The green and red of ELO, who run the filling station.
export const ELO_GREEN = '#2f9a3c';
export const ELO_RED = '#d8282a';
const SLAB = 'Rockwell, "Roboto Slab", Georgia, serif';
// Cinzel, the font of the game's titles, if it loads in time.
const FONT = await Promise.race([
  document.fonts.load('800 64px Cinzel').then(f => (f.length ? 'Cinzel' : 'Georgia')),
  new Promise(done => setTimeout(() => done('Georgia'), 2500)),
]).catch(() => 'Georgia');

/** The canvas, its mask, a skyline packer and the tiles placed so far. */
const P = {g: null, mk: null, r: rng(91), sky: new Array(S / 32).fill(0), tiles: {}};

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

/**
 * A colour made lighter or darker, as a hex string.
 * @param {string} hex
 * @param {number} f
 * @return {string}
 */
function tone(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return (
    '#' +
    [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      .map(v =>
        Math.min(255, Math.round(v * f))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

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
    throw new Error(`murk atlas full at ${name}`);
  }
  P.sky.fill(top + h, best, best + cols);
  const x = best * 32;
  const k = 3;
  P.tiles[name] = [(x + k) / S, (top + k) / S, (x + w - k) / S, (top + h - k) / S];
  for (const g of [P.g, P.mk]) {
    g.save();
    g.beginPath();
    g.rect(x, top, w, h);
    g.clip();
  }
  return [x, top, w, h];
}

/** Ends the clip of the last place(). */
function done() {
  P.g.restore();
  P.mk.restore();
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
    const a = angle + (r() - 0.5) * 0.5;
    const l = len * (0.5 + r());
    g.strokeStyle = colors[(r() * colors.length) | 0];
    g.lineWidth = width * (0.6 + r() * 0.8);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A row of rivets with a shadow and a glint.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} n
 * @param {number} size
 * @param {string=} metal
 */
function rivets(x0, y0, x1, y1, n, size, metal = '#56585e') {
  const {g} = P;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    g.fillStyle = 'rgba(10,10,14,0.6)';
    g.beginPath();
    g.arc(x + 1, y + 1.5, size, 0, TAU);
    g.fill();
    g.fillStyle = metal;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,250,235,0.8)';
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
 * Rain or rust running down from points along the top of a box.
 * @param {!Array<number>} box
 * @param {number} n
 * @param {string} color
 * @param {number} alpha
 */
function streaks(box, n, color, alpha) {
  const {g, r} = P;
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * box[2];
    const y = box[1] + r() * box[3] * 0.3;
    const len = 20 + r() * box[3] * 0.7;
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, shade(color, 1, alpha));
    grad.addColorStop(1, shade(color, 1, 0));
    g.fillStyle = grad;
    g.fillRect(x, y, 2 + r() * 6, len);
  }
}

/**
 * Lettering with an outline and a soft drop shadow.
 * @param {string} text
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {string} fill
 * @param {?string} line
 * @param {number=} maxW
 * @param {string=} face
 * @param {number=} weight
 */
function letters(text, x, y, size, fill, line, maxW = 9999, face = FONT, weight = 800) {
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
  g.fillText(text, size * 0.04, size * 0.06);
  if (line) {
    g.lineWidth = size * 0.12;
    g.strokeStyle = line;
    g.strokeText(text, 0, 0);
  }
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * Wood grain along x over a box, lit from above.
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
  lit.addColorStop(0, shade(base, 1.5, 0.5));
  lit.addColorStop(0.2, shade(base, 1, 0));
  lit.addColorStop(0.8, shade(base, 1, 0));
  lit.addColorStop(1, shade(base, 0.4, 0.7));
  g.fillStyle = lit;
  g.fillRect(x, y, w, h);
}

/**
 * Dark glass with a sky reflection and a warm glow from inside.
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 * @param {number=} warmth
 */
function glass(x, y, w, h, warmth = 0.4) {
  const {g} = P;
  const sky = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  sky.addColorStop(0, '#6f9fb2');
  sky.addColorStop(0.45, '#2e4d5e');
  sky.addColorStop(1, '#16242e');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  const warm = g.createRadialGradient(x + w / 2, y + h * 0.8, 2, x + w / 2, y + h * 0.8, Math.max(w, h) * 0.7);
  warm.addColorStop(0, `rgba(255,196,120,${warmth})`);
  warm.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = warm;
  g.fillRect(x, y, w, h);
  // a slanted glint
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath();
  g.moveTo(x + w * 0.1, y + h);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.75, y);
  g.lineTo(x + w * 0.3, y + h);
  g.fill();
}

// ----------------------------------------------------------- flat colours

/** Flat colours to tint, dark, glowing white, brass and iron. */
function flats() {
  let b = place('white', 64, 64);
  P.g.fillStyle = '#f4f4f2';
  P.g.fillRect(...b);
  dabs(b, 30, 3, 8, ['#e6e6e4', '#ffffff'], 0.5);
  mask(b, true);
  done();
  b = place('dark', 64, 64);
  P.g.fillStyle = '#17130f';
  P.g.fillRect(...b);
  mask(b, false);
  done();
  b = place('brass', 64, 64);
  const grad = P.g.createLinearGradient(b[0], b[1], b[0], b[1] + 64);
  grad.addColorStop(0, '#f4d27a');
  grad.addColorStop(0.5, '#b8862c');
  grad.addColorStop(1, '#6a4612');
  P.g.fillStyle = grad;
  P.g.fillRect(...b);
  strokes(b, 20, 20, 2, 0, ['#ffe8a0', '#8a5a1a'], 0.4);
  mask(b, false);
  done();
  b = place('iron', 64, 64);
  P.g.fillStyle = '#4a4c52';
  P.g.fillRect(...b);
  dabs(b, 30, 2, 8, ['#5e6066', '#3a3a3e', '#6a5040'], 0.4);
  mask(b, true);
  done();
  b = place('chrome', 64, 64);
  const ch = P.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1]);
  ch.addColorStop(0, '#8a9096');
  ch.addColorStop(0.35, '#eef2f4');
  ch.addColorStop(0.6, '#a8b0b6');
  ch.addColorStop(1, '#5a6066');
  P.g.fillStyle = ch;
  P.g.fillRect(...b);
  mask(b, false);
  done();
  b = place('rubber', 64, 64);
  P.g.fillStyle = '#26282a';
  P.g.fillRect(...b);
  strokes(b, 10, 30, 2, 0, ['#3a3c40'], 0.5);
  mask(b, false);
  done();
}

/**
 * Wood: light and dark planks along x, one dark woodwork tile.
 */
function woods() {
  for (const [name, base] of [
    ['wood', '#8a5a34'],
    ['woodDark', '#4a2e1c'],
    ['woodLight', '#c09060'],
  ]) {
    const b = place(name, 128, 64);
    grain(b, base);
    mask(b, false);
    done();
  }
  const b = place('planks', 256, 256);
  const [x, y] = b;
  for (let j = 0; j < 8; j++) {
    grain([x, y + j * 32, 256, 32], tone('#b08a5e', 0.85 + P.r() * 0.25));
    P.g.fillStyle = 'rgba(30,18,8,0.55)';
    P.g.fillRect(x, y + j * 32, 256, 2);
    const cut = x + ((j * 97) % 256);
    P.g.fillRect(cut, y + j * 32, 2, 32);
  }
  mask(b, true);
  done();
}

/** Grey stone for plinths and kerbs, granite-like. */
function stones() {
  let b = place('plinth', 256, 64);
  let [x, y, w, h] = b;
  P.g.fillStyle = '#7a7a78';
  P.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    bevel(x + i * 64 + 1, y + 1, 62, h - 2, tone('#8a8884', 0.85 + P.r() * 0.25), 4);
  }
  dabs(b, 120, 1, 3, ['#5a5a58', '#a8a6a0', '#c8c4bc'], 0.6);
  mask(b, true);
  done();
  b = place('kerb', 128, 32);
  [x, y, w, h] = b;
  bevel(x, y, w, h, '#b8b6b0', 4);
  dabs(b, 80, 1, 2.5, ['#8a8884', '#dcdad4'], 0.6);
  P.g.fillStyle = 'rgba(40,40,40,0.5)';
  P.g.fillRect(x + 63, y, 2, h);
  mask(b, true);
  done();
}

// ---------------------------------------------------------------- walls

/**
 * One precast panel of the store, 5 m by 2.5 m: pale concrete to tint, a
 * chamfered joint along the foot and the right edge, pores, rain streaks.
 */
function panel() {
  const b = place('panel', 256, 128);
  const [x, y, w, h] = b;
  const fill = P.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#eeece6');
  fill.addColorStop(1, '#dedad2');
  P.g.fillStyle = fill;
  P.g.fillRect(...b);
  dabs(b, 70, 6, 22, ['#f6f4ee', '#d6d2c8', '#e4e0d8'], 0.3);
  strokes(b, 60, 16, 4, 0.2, ['#faf8f2', '#d0ccc2'], 0.25);
  dabs(b, 260, 0.6, 1.6, ['#a8a49a', '#c4c0b6'], 0.5);
  streaks([x, y, w, h], 9, '#a09a8e', 0.18);
  // joints: dark groove with a lit lip
  P.g.fillStyle = 'rgba(70,66,60,0.75)';
  P.g.fillRect(x, y + h - 4, w, 4);
  P.g.fillRect(x + w - 4, y, 4, h);
  P.g.fillStyle = 'rgba(255,255,250,0.7)';
  P.g.fillRect(x, y, w, 2);
  P.g.fillRect(x, y, 2, h);
  mask(b, true);
  done();
}

/** The lowest panel: the same, with splashes of dirt and moss at its foot. */
function panelFoot() {
  const b = place('panelFoot', 256, 128);
  const [x, y, w, h] = b;
  const fill = P.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#eeece6');
  fill.addColorStop(0.6, '#dcd8ce');
  fill.addColorStop(1, '#b8b2a4');
  P.g.fillStyle = fill;
  P.g.fillRect(...b);
  dabs(b, 70, 6, 22, ['#f6f4ee', '#d6d2c8', '#e4e0d8'], 0.3);
  dabs(b, 260, 0.6, 1.6, ['#a8a49a', '#c4c0b6'], 0.5);
  dabs([x, y + h - 34, w, 34], 50, 3, 12, ['#7a7a5a', '#8a8a62', '#6a6a4a', '#9a8a6a'], 0.35);
  strokes([x, y + h - 40, w, 36], 60, 8, 2, -Math.PI / 2, ['#6a7a4a', '#8a8060'], 0.35);
  P.g.fillStyle = 'rgba(70,66,60,0.75)';
  P.g.fillRect(x, y + h - 4, w, 4);
  P.g.fillRect(x + w - 4, y, 4, h);
  P.g.fillStyle = 'rgba(255,255,250,0.7)';
  P.g.fillRect(x, y, w, 2);
  P.g.fillRect(x, y, 2, h);
  mask(b, true);
  done();
}

/**
 * The top of the wall: a teal-painted board cornice with brass rivets
 * between white trims, 0.7 m high.
 */
function cornice() {
  const b = place('cornice', 512, 64);
  const [x, y, w, h] = b;
  grain([x, y + 8, w, h - 16], FRAME);
  P.g.fillStyle = '#f2f0ea';
  P.g.fillRect(x, y, w, 8);
  P.g.fillRect(x, y + h - 8, w, 8);
  P.g.fillStyle = 'rgba(0,0,0,0.3)';
  P.g.fillRect(x, y + h - 10, w, 2);
  for (let i = 0; i < 4; i++) {
    P.g.fillStyle = 'rgba(0,0,0,0.35)';
    P.g.fillRect(x + i * 128 + 126, y + 8, 3, h - 16);
  }
  rivets(x + 10, y + h / 2, x + w - 10, y + h / 2, 16, 3.2, '#b8862c');
  mask(b, false);
  done();
}

/** Teal standing-seam metal for the hoods of the oriels and the porches. */
function capTeal() {
  const b = place('cap', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8eeee';
  P.g.fillRect(...b);
  for (let i = 0; i < 8; i++) {
    const px = x + i * 16;
    const grad = P.g.createLinearGradient(px, 0, px + 16, 0);
    grad.addColorStop(0, '#f8ffff');
    grad.addColorStop(0.15, '#dfe9ea');
    grad.addColorStop(0.85, '#c6d2d4');
    grad.addColorStop(1, '#8a9a9c');
    P.g.fillStyle = grad;
    P.g.fillRect(px, y, 16, h);
  }
  streaks(b, 6, '#6a7a7a', 0.2);
  mask(b, true);
  done();
}

/**
 * A face of an oriel: teal frames, a display window below with a figure in
 * the shop's goods, white transoms and two tiers of panes above. 1.35 m by
 * 7 m.
 * @param {string} name
 * @param {string} kind 'dirndl', 'leder', 'tabard' or 'gown'.
 */
function orielFace(name, kind) {
  const b = place(name, 160, 832);
  const [x, y, w, h] = b;
  const px = h / 7;
  P.g.fillStyle = FRAME;
  P.g.fillRect(...b);
  bevel(x, y, w, h, FRAME, 6);
  const pane = (y0, y1, warmth) => {
    glass(x + 14, y + y0, w - 28, y1 - y0, warmth);
  };
  // the display: 0.3 m to 2.7 m above the foot
  const dTop = h - 2.7 * px;
  const dBot = h - 0.3 * px;
  P.g.fillStyle = '#2a1e18';
  P.g.fillRect(x + 14, y + dTop, w - 28, dBot - dTop);
  const spot = P.g.createRadialGradient(x + w / 2, y + dTop + 20, 4, x + w / 2, y + dTop + 120, 180);
  spot.addColorStop(0, 'rgba(255,220,160,0.85)');
  spot.addColorStop(1, 'rgba(120,70,40,0.15)');
  P.g.fillStyle = spot;
  P.g.fillRect(x + 14, y + dTop, w - 28, dBot - dTop);
  // the floor of the display
  P.g.fillStyle = '#5a3a22';
  P.g.fillRect(x + 14, y + dBot - 22, w - 28, 22);
  figure(kind, x + w / 2, y + dBot - 18, (dBot - dTop) * 0.9);
  P.g.fillStyle = 'rgba(255,255,255,0.14)';
  P.g.beginPath();
  P.g.moveTo(x + 20, y + dBot);
  P.g.lineTo(x + 70, y + dTop);
  P.g.lineTo(x + 96, y + dTop);
  P.g.lineTo(x + 46, y + dBot);
  P.g.fill();
  // white transoms and the panes above
  const band = z => bevel(x + 4, y + h - z * px - 12, w - 8, 24, '#f4f2ec', 4);
  pane(h - 5.0 * px, h - 2.95 * px, 0.35);
  pane(h - 6.75 * px, h - 5.25 * px, 0.25);
  band(2.82);
  band(5.12);
  band(6.86);
  // a mullion down the upper panes
  bevel(x + w / 2 - 5, y + h - 6.75 * px, 10, 1.8 * px, FRAME, 3);
  // a cloth hanging in the middle pane
  const hy = y + h - 5.0 * px + 8;
  P.g.fillStyle = ['#c83a3a', '#2a6a3a', '#2a4a9a', '#e8e0d0'][['dirndl', 'leder', 'tabard', 'gown'].indexOf(kind)];
  P.g.beginPath();
  P.g.moveTo(x + 32, hy);
  P.g.lineTo(x + w - 32, hy);
  P.g.lineTo(x + w - 36, hy + 150);
  P.g.lineTo(x + w / 2, hy + 132);
  P.g.lineTo(x + 36, hy + 150);
  P.g.fill();
  P.g.fillStyle = 'rgba(255,230,160,0.6)';
  P.g.beginPath();
  P.g.arc(x + w / 2, hy + 60, 14, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#c8a040';
  P.g.fillRect(x + 28, hy - 4, w - 56, 6);
  mask(b, false);
  done();
}

/**
 * A figure in the shop window: a wooden mannequin in a Dirndl, Lederhosen,
 * a tabard over mail, or a white gown, standing on its foot at x, y.
 * @param {string} kind
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} h
 */
function figure(kind, x, y, h) {
  const {g} = P;
  const u = h / 10;
  const skin = '#d8b48a';
  // stand and head
  g.fillStyle = '#3a2a1a';
  g.fillRect(x - u * 1.6, y - u * 0.3, u * 3.2, u * 0.3);
  g.fillRect(x - u * 0.12, y - u * 2, u * 0.24, u * 2);
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(x, y - u * 9.1, u * 0.62, u * 0.75, 0, 0, TAU);
  g.fill();
  g.fillRect(x - u * 0.2, y - u * 8.5, u * 0.4, u * 0.6);
  const body = (top, bot, wTop, wBot, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - wTop, y - u * top);
    g.lineTo(x + wTop, y - u * top);
    g.lineTo(x + wBot, y - u * bot);
    g.lineTo(x - wBot, y - u * bot);
    g.fill();
  };
  const arms = color => {
    g.strokeStyle = color;
    g.lineWidth = u * 0.55;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - u * 1.0, y - u * 7.6);
    g.lineTo(x - u * 1.4, y - u * 5.2);
    g.moveTo(x + u * 1.0, y - u * 7.6);
    g.lineTo(x + u * 1.3, y - u * 5.0);
    g.stroke();
  };
  switch (kind) {
    case 'dirndl':
      arms('#f4f0e8');
      body(8, 6.4, u * 1.1, u * 0.9, '#f4f0e8');
      body(7.4, 5.6, u * 0.95, u * 0.85, '#2a6a3a');
      body(5.6, 2.2, u * 0.85, u * 2.0, '#c8302a');
      body(5.5, 2.6, u * 0.45, u * 0.95, '#3a6ab0');
      // lacing and flowers
      g.strokeStyle = '#f0d070';
      g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(x - u * 0.4, y - u * (7.2 - k * 0.4));
        g.lineTo(x + u * 0.4, y - u * (7.0 - k * 0.4));
        g.stroke();
      }
      dabs([x - u * 1.8, y - u * 4.6, u * 3.6, u * 2.2], 14, 1.5, 3, ['#f8f0d0', '#f0c030'], 0.9);
      break;
    case 'leder':
      arms('#c83a3a');
      body(8, 5.2, u * 1.1, u * 0.95, '#d84a3a');
      // checks on the shirt
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(x - u, y - u * (7.6 - k * 0.45));
        g.lineTo(x + u, y - u * (7.6 - k * 0.45));
        g.stroke();
      }
      body(5.4, 3.6, u * 0.95, u * 1.1, '#6a4222');
      // braces, the breast bar with an edelweiss
      g.fillStyle = '#5a3a1c';
      g.fillRect(x - u * 0.7, y - u * 8, u * 0.28, u * 2.8);
      g.fillRect(x + u * 0.42, y - u * 8, u * 0.28, u * 2.8);
      g.fillRect(x - u * 0.7, y - u * 7.0, u * 1.4, u * 0.4);
      g.fillStyle = '#f4f0e0';
      g.beginPath();
      g.arc(x, y - u * 6.8, u * 0.22, 0, TAU);
      g.fill();
      // socks, legs, shoes
      g.fillStyle = '#e8dcc4';
      g.fillRect(x - u * 0.9, y - u * 3.6, u * 0.6, u * 2.6);
      g.fillRect(x + u * 0.3, y - u * 3.6, u * 0.6, u * 2.6);
      g.fillStyle = '#2a1a10';
      g.fillRect(x - u * 1.0, y - u * 1.1, u * 0.8, u * 0.6);
      g.fillRect(x + u * 0.2, y - u * 1.1, u * 0.8, u * 0.6);
      // a green hat with a tuft
      g.fillStyle = '#2a5a2a';
      g.fillRect(x - u * 0.9, y - u * 9.7, u * 1.8, u * 0.3);
      g.fillRect(x - u * 0.55, y - u * 10.3, u * 1.1, u * 0.65);
      g.strokeStyle = '#d8d0b0';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + u * 0.5, y - u * 10.1);
      g.lineTo(x + u * 0.9, y - u * 10.9);
      g.stroke();
      break;
    case 'tabard':
      arms('#8a8e96');
      body(8, 2.8, u * 1.15, u * 1.15, '#8a8e96');
      // mail rings
      g.fillStyle = 'rgba(30,30,40,0.35)';
      for (let j = 0; j < 14; j++) {
        for (let i = 0; i < 6; i++) {
          g.fillRect(x - u + i * u * 0.36 + (j % 2) * 3, y - u * 8 + j * u * 0.38, 3, 3);
        }
      }
      body(7.8, 3.0, u * 0.75, u * 0.75, '#2a4a9a');
      g.fillStyle = '#f0c040';
      g.beginPath();
      g.moveTo(x, y - u * 7.0);
      g.lineTo(x + u * 0.5, y - u * 6.0);
      g.lineTo(x, y - u * 4.8);
      g.lineTo(x - u * 0.5, y - u * 6.0);
      g.fill();
      // pauldrons
      g.fillStyle = '#b8bcc4';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(x + s * u * 1.15, y - u * 7.7, u * 0.7, u * 0.45, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#3a3a40';
      g.fillRect(x - u * 0.9, y - u * 2.8, u * 0.7, u * 2.2);
      g.fillRect(x + u * 0.2, y - u * 2.8, u * 0.7, u * 2.2);
      break;
    default:
      // a white gown with a veil
      arms('#f4f0ec');
      body(8, 5.2, u * 0.95, u * 0.8, '#f8f6f2');
      body(5.2, 0.5, u * 0.8, u * 2.4, '#f0ece6');
      g.strokeStyle = 'rgba(200,190,180,0.8)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(x - u * 0.6 + k * u * 0.3, y - u * 5.2);
        g.lineTo(x - u * 2.2 + k * u * 1.1, y - u * 0.6);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.moveTo(x - u * 0.6, y - u * 9.6);
      g.lineTo(x + u * 0.6, y - u * 9.6);
      g.lineTo(x + u * 1.3, y - u * 5.8);
      g.lineTo(x - u * 1.3, y - u * 5.8);
      g.fill();
      dabs([x - u * 0.9, y - u * 6.0, u * 1.8, u * 0.8], 8, 1.5, 3, ['#f0a0b0', '#e8e0f0'], 0.9);
  }
}

/**
 * The glass of the porches: teal mullions over panes, 2.9 m square, or the
 * same with two sliding doors in the middle.
 * @param {string} name
 * @param {boolean} doors
 */
function porchGlass(name, doors) {
  const b = place(name, 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = FRAME;
  P.g.fillRect(...b);
  if (doors) {
    glass(x + 10, y + 10, w - 20, 60, 0.3);
    for (const dx of [10, w / 2 + 3]) {
      glass(x + dx, y + 78, w / 2 - 13, h - 84, 0.6);
      bevel(x + dx + (dx > 20 ? 6 : w / 2 - 30), y + 150, 8, 40, '#c8ccd0', 2);
    }
    // the logo on the doors and the opening hours
    logoDisc(x + w / 4, y + 120, 18);
    logoDisc(x + (3 * w) / 4, y + 120, 18);
    P.g.fillStyle = 'rgba(255,255,255,0.85)';
    P.g.fillRect(x + w / 2 + 30, y + 200, 50, 30);
    P.g.fillStyle = '#333';
    for (let k = 0; k < 5; k++) {
      P.g.fillRect(x + w / 2 + 34, y + 204 + k * 5, 40, 2);
    }
    bevel(x + w / 2 - 3, y + 72, 6, h - 72, FRAME, 2);
  } else {
    const cols = 3;
    for (let i = 0; i < cols; i++) {
      const cw = (w - 10) / cols;
      glass(x + 8 + i * cw, y + 10, cw - 8, 76, 0.3);
      glass(x + 8 + i * cw, y + 94, cw - 8, h - 104, 0.55);
    }
    // plants on the sill inside
    dabs([x + 10, y + h - 46, w - 20, 34], 22, 5, 11, ['#3a7a2a', '#5a9a3a', '#2a5a20'], 0.9);
  }
  bevel(x, y, w, 10, '#f2f2ee', 3);
  bevel(x, y + 84, w, 10, '#f2f2ee', 3);
  mask(b, false);
  done();
}

/** Glass roof panes of the porches, light with the sky, teal ribs. */
function glassRoof() {
  const b = place('glassRoof', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = FRAME;
  P.g.fillRect(...b);
  for (let i = 0; i < 2; i++) {
    const g2 = P.g.createLinearGradient(x, y, x + w, y + h);
    g2.addColorStop(0, '#cfe6ee');
    g2.addColorStop(0.5, '#7fa8b8');
    g2.addColorStop(1, '#3c6070');
    P.g.fillStyle = g2;
    P.g.fillRect(x + 6 + i * 62, y + 4, 54, h - 8);
  }
  P.g.fillStyle = 'rgba(255,255,255,0.3)';
  P.g.fillRect(x + 14, y + 10, 8, h - 20);
  P.g.fillRect(x + 76, y + 10, 8, h - 20);
  mask(b, false);
  done();
}

/**
 * The round Murk logo: a teal disc with a white script M.
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 */
function logoDisc(cx, cy, r) {
  const {g} = P;
  g.fillStyle = TEAL;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = r * 0.16;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // a flowing M: up, down, up, down with a curl
  g.beginPath();
  g.moveTo(cx - r * 0.62, cy + r * 0.5);
  g.bezierCurveTo(cx - r * 0.55, cy - r * 0.1, cx - r * 0.45, cy - r * 0.55, cx - r * 0.3, cy - r * 0.5);
  g.bezierCurveTo(cx - r * 0.15, cy - r * 0.4, cx - r * 0.2, cy + r * 0.2, cx - r * 0.1, cy + r * 0.45);
  g.bezierCurveTo(cx, cy - r * 0.2, cx + r * 0.1, cy - r * 0.55, cx + r * 0.25, cy - r * 0.5);
  g.bezierCurveTo(cx + r * 0.4, cy - r * 0.4, cx + r * 0.3, cy + r * 0.3, cx + r * 0.4, cy + r * 0.45);
  g.bezierCurveTo(cx + r * 0.48, cy + r * 0.55, cx + r * 0.62, cy + r * 0.4, cx + r * 0.68, cy + r * 0.25);
  g.stroke();
  g.lineWidth = r * 0.07;
  g.beginPath();
  g.moveTo(cx - r * 0.62, cy + r * 0.5);
  g.bezierCurveTo(cx - r * 0.9, cy + r * 0.2, cx - r * 0.75, cy - r * 0.7, cx - r * 0.3, cy - r * 0.5);
  g.stroke();
}

/** The logo alone, for discs and banners: kept in its colours. */
function logoTile() {
  const b = place('logo', 256, 256);
  const [x, y, w] = b;
  P.g.fillStyle = '#f4f2ec';
  P.g.fillRect(...b);
  P.g.fillStyle = shade(FRAME, 0.7);
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 124, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#f4f2ec';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + w / 2, 114, 0, TAU);
  P.g.fill();
  logoDisc(x + w / 2, y + w / 2, 106);
  mask(b, false);
  done();
}

/**
 * Two people of the shop's family sign: a grown-up and a child, as the cut
 * figures beside the real letters.
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} h
 * @param {string} color
 * @param {boolean} flip
 */
function family(x, y, h, color, flip) {
  const {g} = P;
  g.save();
  g.translate(x, y);
  if (flip) {
    g.scale(-1, 1);
  }
  g.fillStyle = color;
  const person = (px, ph, skirt) => {
    const u = ph / 8;
    g.beginPath();
    g.arc(px, -ph + u, u * 0.9, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(px - u * 1.1, -ph + u * 2.2);
    g.lineTo(px + u * 1.1, -ph + u * 2.2);
    g.lineTo(px + (skirt ? u * 1.8 : u * 0.9), -u * 3);
    g.lineTo(px - (skirt ? u * 1.8 : u * 0.9), -u * 3);
    g.fill();
    g.fillRect(px - u * 0.8, -u * 3, u * 0.6, u * 3);
    g.fillRect(px + u * 0.2, -u * 3, u * 0.6, u * 3);
  };
  person(0, h, true);
  person(h * 0.32, h * 0.62, false);
  g.restore();
}

/**
 * The lettering on the front: MURK in big teal slab letters with the cut
 * figures of a family at both ends and the line below, on the pale panels
 * of the wall, 10 m by 2.5 m.
 */
function murkSign() {
  const b = place('signMurk', 1024, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e6e0';
  P.g.fillRect(...b);
  dabs(b, 120, 8, 26, ['#f2f0ea', '#dcd8d0'], 0.3);
  dabs(b, 400, 0.6, 1.6, ['#a8a49a'], 0.4);
  P.g.fillStyle = 'rgba(70,66,60,0.6)';
  P.g.fillRect(x + w / 2 - 2, y, 4, h);
  mask(b, true);
  // the letters stand out from the wall: a shadow, a dark side, a face
  P.g.font = `bold 176px ${SLAB}`;
  P.g.textAlign = 'center';
  P.g.textBaseline = 'alphabetic';
  const tx = x + w / 2;
  const ty = y + 172;
  const tw = P.g.measureText('MURK').width;
  P.g.save();
  P.g.translate(tx, ty);
  P.g.scale(Math.min(1, 640 / tw), 1);
  P.g.fillStyle = 'rgba(40,40,40,0.3)';
  P.g.fillText('MURK', 10, 12);
  P.g.fillStyle = TEAL;
  for (let k = 7; k > 0; k--) {
    P.g.fillText('MURK', k, k);
  }
  // brushed steel letters as on the real wall, their sides in teal
  const face = P.g.createLinearGradient(0, -150, 0, 0);
  face.addColorStop(0, '#f4f6f8');
  face.addColorStop(0.5, '#b8c2c6');
  face.addColorStop(1, '#8a969c');
  P.g.fillStyle = face;
  P.g.fillText('MURK', 0, 0);
  P.g.restore();
  mask([x + 170, y + 10, w - 340, 180], false);
  family(x + 120, y + 182, 150, '#2c3438', false);
  family(x + w - 120, y + 182, 150, '#2c3438', true);
  mask([x + 40, y + 20, 140, 170], false);
  mask([x + w - 180, y + 20, 140, 170], false);
  letters('BEKLEIDUNGSHAUS FÜR DIE GANZE FAMILIE', tx, y + 222, 30, '#4a5458', null, 700, SLAB, 700);
  mask([x + 150, y + 200, w - 300, 44], false);
  done();
}

/**
 * The poster in its frame of tubes: "Wir lieben Trachten!" with a couple
 * in Dirndl and Lederhosen, the Murk logo on top. 3 m by 6 m.
 */
function poster() {
  const b = place('poster', 256, 512);
  const [x, y, w, h] = b;
  const sky = P.g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#f6f4ee');
  sky.addColorStop(0.55, '#e6efe4');
  sky.addColorStop(1, '#8ab070');
  P.g.fillStyle = sky;
  P.g.fillRect(...b);
  // meadow and hills behind
  P.g.fillStyle = '#9ac080';
  P.g.beginPath();
  P.g.moveTo(x, y + h * 0.7);
  P.g.quadraticCurveTo(x + w * 0.4, y + h * 0.58, x + w, y + h * 0.66);
  P.g.lineTo(x + w, y + h);
  P.g.lineTo(x, y + h);
  P.g.fill();
  logoDisc(x + 40, y + 40, 24);
  letters('MURK', x + 120, y + 42, 40, TEAL, null, 140, SLAB, 700);
  letters('WIR LIEBEN', x + w / 2, y + 100, 30, '#3a3a3a', null, 220, SLAB, 700);
  letters('TRACHTEN!', x + w / 2, y + 136, 36, '#3a3a3a', null, 230, SLAB, 700);
  // the couple: a woman in a Dirndl, a man in Lederhosen
  const g = P.g;
  const skin = '#e0b088';
  const fy = y + h - 30;
  // her
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x + 86, fy - 270, 20, 0, TAU);
  g.fill();
  g.fillStyle = '#8a5a2a';
  g.beginPath();
  g.arc(x + 86, fy - 276, 21, Math.PI, TAU);
  g.fill();
  g.fillRect(x + 66, fy - 276, 10, 40);
  g.fillStyle = '#f8f4ec';
  g.fillRect(x + 66, fy - 248, 40, 40);
  g.fillStyle = '#2a5a3a';
  g.fillRect(x + 70, fy - 226, 32, 34);
  g.fillStyle = '#b83a3a';
  g.beginPath();
  g.moveTo(x + 66, fy - 192);
  g.lineTo(x + 106, fy - 192);
  g.lineTo(x + 124, fy - 80);
  g.lineTo(x + 48, fy - 80);
  g.fill();
  g.fillStyle = '#e8e0cc';
  g.beginPath();
  g.moveTo(x + 76, fy - 192);
  g.lineTo(x + 98, fy - 192);
  g.lineTo(x + 104, fy - 90);
  g.lineTo(x + 70, fy - 90);
  g.fill();
  g.fillStyle = skin;
  g.fillRect(x + 72, fy - 80, 9, 66);
  g.fillRect(x + 92, fy - 80, 9, 66);
  g.fillStyle = '#3a2a1a';
  g.fillRect(x + 70, fy - 16, 14, 10);
  g.fillRect(x + 90, fy - 16, 14, 10);
  // him
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x + 168, fy - 290, 21, 0, TAU);
  g.fill();
  g.fillStyle = '#4a3020';
  g.beginPath();
  g.arc(x + 168, fy - 296, 22, Math.PI, TAU);
  g.fill();
  g.fillStyle = '#f2eee6';
  g.fillRect(x + 146, fy - 266, 46, 80);
  g.fillStyle = '#2a4a2a';
  g.fillRect(x + 146, fy - 262, 14, 76);
  g.fillRect(x + 178, fy - 262, 14, 76);
  g.fillStyle = '#6a4222';
  g.fillRect(x + 146, fy - 186, 46, 52);
  g.fillRect(x + 160, fy - 220, 6, 40);
  g.fillRect(x + 172, fy - 220, 6, 40);
  g.fillStyle = skin;
  g.fillRect(x + 150, fy - 134, 12, 40);
  g.fillRect(x + 176, fy - 134, 12, 40);
  g.fillStyle = '#e8dcc4';
  g.fillRect(x + 149, fy - 96, 14, 80);
  g.fillRect(x + 175, fy - 96, 14, 80);
  g.fillStyle = '#3a2a1a';
  g.fillRect(x + 146, fy - 16, 20, 10);
  g.fillRect(x + 172, fy - 16, 20, 10);
  // arm in arm
  g.strokeStyle = '#f2eee6';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 148, fy - 254);
  g.lineTo(x + 108, fy - 220);
  g.stroke();
  mask(b, false);
  done();
}

/**
 * A banner of teal cloth with the logo, white trims and a ragged foot,
 * hung from the cornice.
 */
function bannerTile() {
  const b = place('banner', 128, 384);
  const [x, y, w, h] = b;
  P.g.fillStyle = TEAL;
  P.g.fillRect(...b);
  strokes(b, 70, 60, 3, Math.PI / 2, [shade(TEAL, 0.8), shade(TEAL, 1.2)], 0.4);
  const fold = P.g.createLinearGradient(x, 0, x + w, 0);
  fold.addColorStop(0, 'rgba(0,0,0,0.3)');
  fold.addColorStop(0.3, 'rgba(255,255,255,0.08)');
  fold.addColorStop(0.7, 'rgba(0,0,0,0.05)');
  fold.addColorStop(1, 'rgba(0,0,0,0.3)');
  P.g.fillStyle = fold;
  P.g.fillRect(...b);
  P.g.fillStyle = '#f2efe6';
  P.g.fillRect(x + 8, y, 8, h);
  P.g.fillRect(x + w - 16, y, 8, h);
  P.g.fillStyle = '#c8a040';
  P.g.fillRect(x, y, w, 18);
  rivets(x + 10, y + 9, x + w - 10, y + 9, 5, 3, '#8a6a20');
  P.g.fillStyle = '#f4f2ec';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + 130, 50, 0, TAU);
  P.g.fill();
  logoDisc(x + w / 2, y + 130, 44);
  letters('MURK', x + w / 2, y + 220, 32, '#f8f6f0', shade(FRAME, 0.6), 110, SLAB, 700);
  P.g.fillStyle = '#c8a040';
  P.g.beginPath();
  P.g.moveTo(x + w / 2, y + 260);
  P.g.lineTo(x + w / 2 + 12, y + 280);
  P.g.lineTo(x + w / 2, y + 300);
  P.g.lineTo(x + w / 2 - 12, y + 280);
  P.g.fill();
  mask(b, false);
  done();
}

/** The round sign of the bakery café on the annex: "BACK" on red. */
function backSign() {
  const b = place('signBack', 256, 256);
  const [x, y, w] = b;
  P.g.fillStyle = '#e8e6e0';
  P.g.fillRect(...b);
  const cx = x + w / 2;
  const cy = y + w / 2;
  P.g.fillStyle = '#3a1a10';
  P.g.beginPath();
  P.g.arc(cx, cy, 124, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#9a2a20';
  P.g.beginPath();
  P.g.arc(cx, cy, 116, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = '#f4e6c8';
  P.g.lineWidth = 4;
  P.g.beginPath();
  P.g.arc(cx, cy, 104, 0, TAU);
  P.g.stroke();
  letters('BACK', cx, cy + 8, 74, '#f8f0e0', '#4a0a04', 200, SLAB, 700);
  letters('BÄCKEREI · CAFÉ', cx, cy - 58, 20, '#f4e6c8', null, 170, SLAB, 700);
  // a pretzel
  P.g.strokeStyle = '#d89048';
  P.g.lineWidth = 9;
  P.g.beginPath();
  P.g.arc(cx - 16, cy + 62, 16, 0.3, TAU - 0.3);
  P.g.arc(cx + 16, cy + 62, 16, Math.PI + 0.3, Math.PI - 0.3 + TAU);
  P.g.stroke();
  mask(b, false);
  done();
}

/** Red parasol cloth with a white rim, kept in its colour. */
function parasol() {
  const b = place('parasol', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#c8282a';
  P.g.fillRect(...b);
  strokes(b, 40, 40, 3, Math.PI / 2, ['#a81e20', '#e04040'], 0.4);
  P.g.fillStyle = '#f2ece0';
  P.g.fillRect(x, y + h - 14, w, 10);
  mask(b, false);
  done();
}

/** Flat roof: grey membrane with seams and a scatter of gravel. */
function roofFlat() {
  const b = place('roofFlat', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d2d2cc';
  P.g.fillRect(...b);
  dabs(b, 60, 10, 30, ['#dcdcd6', '#bcbcb6', '#e4e2da'], 0.4);
  dabs(b, 500, 0.6, 1.8, ['#6a6a66', '#c8c6c0'], 0.6);
  P.g.fillStyle = 'rgba(60,60,58,0.35)';
  for (let i = 0; i < 4; i++) {
    P.g.fillRect(x + i * 64, y, 3, h);
  }
  mask(b, true);
  done();
}

/** A rooflight dome seen from above: milky plastic in a frame. */
function dome() {
  const b = place('dome', 64, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#d8dcdc';
  P.g.fillRect(...b);
  const g2 = P.g.createRadialGradient(x + 24, y + 24, 2, x + 32, y + 32, 34);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(1, '#a8b8c0');
  P.g.fillStyle = g2;
  P.g.fillRect(x + 6, y + 6, w - 12, h - 12);
  mask(b, false);
  done();
}

// ------------------------------------------------------------- car park

/**
 * Concrete pavers in a herringbone, 2.5 m square: grey for the bays,
 * grey for the walks. With a line of light stones on the left for the bays.
 * @param {string} name
 * @param {string} base
 * @param {boolean} line
 */
function pavers(name, base, line) {
  const b = place(name, 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = shade(base, 0.55);
  P.g.fillRect(...b);
  const s = 16;
  for (let j = -1; j < h / s + 1; j++) {
    for (let i = -1; i < w / s + 1; i++) {
      const px = x + i * s;
      const py = y + j * s;
      const across = (i + j) % 2 === 0;
      P.g.fillStyle = shade(base, 0.82 + P.r() * 0.3);
      P.g.beginPath();
      if (across) {
        P.g.roundRect(px + 1, py + 1, s * 2 - 2, s - 2, 3);
      } else {
        P.g.roundRect(px + 1, py + 1, s - 2, s * 2 - 2, 3);
      }
      P.g.fill();
    }
  }
  dabs(b, 50, 6, 20, ['#3a3430', '#8a8070'], 0.12);
  if (line) {
    for (let j = 0; j < h; j += 16) {
      bevel(x, y + j, 14, 15, '#dcd8cc', 2);
    }
  }
  mask(b, true);
  done();
}

/** Asphalt: dark grey grit, patches and a crack or two. */
function asphalt() {
  const b = place('asphalt', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#5c5e60';
  P.g.fillRect(...b);
  dabs(b, 40, 14, 40, ['#646668', '#525456', '#6a6a68'], 0.35);
  dabs(b, 900, 0.5, 1.5, ['#3a3a3c', '#8a8a88', '#76787a'], 0.6);
  P.g.strokeStyle = 'rgba(30,30,30,0.6)';
  P.g.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    let px = x + P.r() * w;
    let py = y + P.r() * h;
    P.g.beginPath();
    P.g.moveTo(px, py);
    for (let s = 0; s < 8; s++) {
      px += (P.r() - 0.5) * 30;
      py += (P.r() - 0.3) * 20;
      P.g.lineTo(px, py);
    }
    P.g.stroke();
  }
  mask(b, true);
  done();
}

/** Painted grass for the strips between the bays. */
function grassTile() {
  const b = place('grass', 256, 256);
  P.g.fillStyle = '#5a8a32';
  P.g.fillRect(...b);
  dabs(b, 80, 8, 26, ['#6a9a3a', '#4a7a2a', '#7aa844'], 0.4);
  strokes(b, 900, 7, 1.6, -Math.PI / 2, ['#8abc4a', '#3a6a22', '#a0c858', '#5a8a2a'], 0.7);
  dabs(b, 30, 1.5, 3, ['#f0e060', '#ffffff'], 0.8);
  mask(b, true);
  done();
}

/** Mulch of a bed under bushes. */
function mulch() {
  const b = place('mulch', 128, 128);
  P.g.fillStyle = '#5a3a26';
  P.g.fillRect(...b);
  strokes(b, 300, 6, 2, 0, ['#7a5034', '#3a2416', '#8a6040'], 0.7);
  mask(b, false);
  done();
}

/** Leaves of a bush or small tree, to tint. */
function leaves() {
  const b = place('leaves', 128, 128);
  P.g.fillStyle = '#7aae48';
  P.g.fillRect(...b);
  for (let i = 0; i < 160; i++) {
    const px = b[0] + P.r() * 128;
    const py = b[1] + P.r() * 128;
    P.g.fillStyle = ['#8cc050', '#5a8a32', '#b0d868', '#4a7a2a'][(P.r() * 4) | 0];
    P.g.beginPath();
    P.g.ellipse(px, py, 7, 4, P.r() * 3, 0, TAU);
    P.g.fill();
  }
  dabs(b, 20, 6, 14, ['#c8e070'], 0.15);
  mask(b, true);
  done();
}

/** Bark for trunks and posts. */
function bark() {
  const b = place('bark', 64, 128);
  P.g.fillStyle = '#5a4030';
  P.g.fillRect(...b);
  strokes(b, 80, 20, 3, Math.PI / 2, ['#3a2a1e', '#7a5a40'], 0.6);
  mask(b, false);
  done();
}

// ------------------------------------------------------- filling station

/**
 * The fascia of the canopy: ELO green with the red stripe and brass bolts,
 * 3 m by 0.9 m.
 */
function eloFascia() {
  const b = place('eloFascia', 256, 64);
  const [x, y, w, h] = b;
  const g2 = P.g.createLinearGradient(0, y, 0, y + h);
  g2.addColorStop(0, '#5ac060');
  g2.addColorStop(0.6, ELO_GREEN);
  g2.addColorStop(1, '#1e6a28');
  P.g.fillStyle = g2;
  P.g.fillRect(...b);
  strokes(b, 30, 30, 2, 0, ['#4ab050', '#1e7a2a'], 0.3);
  P.g.fillStyle = ELO_RED;
  P.g.fillRect(x, y + h - 20, w, 10);
  P.g.fillStyle = '#f4f2ec';
  P.g.fillRect(x, y + h - 10, w, 10);
  rivets(x + 8, y + 7, x + w - 8, y + 7, 8, 2.6, '#c8a040');
  mask(b, false);
  done();
}

/** The ELO plate: the olive and gold lozenge with the white name. */
function eloLogo() {
  const b = place('eloLogo', 256, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f4f2ec';
  P.g.fillRect(...b);
  P.g.fillStyle = '#8a8a1a';
  P.g.beginPath();
  P.g.roundRect(x + 30, y + 14, w - 60, h - 28, 26);
  P.g.fill();
  const g2 = P.g.createLinearGradient(0, y + 20, 0, y + h - 20);
  g2.addColorStop(0, '#d8c040');
  g2.addColorStop(1, '#9a8a18');
  P.g.fillStyle = g2;
  P.g.beginPath();
  P.g.roundRect(x + 36, y + 20, w - 72, h - 40, 22);
  P.g.fill();
  letters('ELO', x + w / 2, y + h / 2 + 4, 66, '#ffffff', '#4a4a08', 170, SLAB, 700);
  P.g.fillStyle = ELO_RED;
  P.g.fillRect(x + w - 40, y + h / 2 - 4, 40, 8);
  P.g.fillRect(x, y + h / 2 - 4, 40, 8);
  mask(b, false);
  done();
}

/** The underside of the canopy: dark panels with round lights. */
function canopyUnder() {
  const b = place('canopyUnder', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a3634';
  P.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    P.g.fillStyle = 'rgba(0,0,0,0.4)';
    P.g.fillRect(x, y + i * 32, w, 2);
  }
  mask(b, false);
  done();
}

/**
 * A fuel pump as a goblin would build it: a brass-riveted steel cabinet,
 * the ELO panel, a glowing dial and price window, two nozzles in holsters.
 * 1.1 m by 2.2 m.
 */
function pumpFront() {
  const b = place('pump', 128, 256);
  const [x, y, w, h] = b;
  const steel = P.g.createLinearGradient(x, 0, x + w, 0);
  steel.addColorStop(0, '#8a9096');
  steel.addColorStop(0.3, '#d8dde0');
  steel.addColorStop(0.7, '#b8bec2');
  steel.addColorStop(1, '#6a7076');
  P.g.fillStyle = steel;
  P.g.fillRect(...b);
  rivets(x + 6, y + 6, x + 6, y + h - 6, 14, 2.4, '#b8862c');
  rivets(x + w - 6, y + 6, x + w - 6, y + h - 6, 14, 2.4, '#b8862c');
  // the display with glowing amber digits
  bevel(x + 16, y + 20, w - 32, 56, '#1a1a1a', 3);
  P.g.fillStyle = '#ffb02a';
  P.g.font = `bold 18px monospace`;
  P.g.textAlign = 'right';
  P.g.textBaseline = 'middle';
  P.g.fillText('42,17 €', x + w - 22, y + 36);
  P.g.fillText('1,739', x + w - 22, y + 60);
  // a brass dial
  P.g.fillStyle = '#c8a040';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + 108, 20, 0, TAU);
  P.g.fill();
  P.g.fillStyle = '#f8f0d0';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + 108, 15, 0, TAU);
  P.g.fill();
  P.g.strokeStyle = '#c8282a';
  P.g.lineWidth = 3;
  P.g.beginPath();
  P.g.moveTo(x + w / 2, y + 108);
  P.g.lineTo(x + w / 2 + 10, y + 100);
  P.g.stroke();
  // the green panel with the name
  P.g.fillStyle = ELO_GREEN;
  P.g.fillRect(x + 10, y + 140, w - 20, 90);
  P.g.fillStyle = '#ffffff';
  P.g.fillRect(x + 22, y + 162, w - 44, 46);
  letters('ELO', x + w / 2, y + 186, 30, ELO_GREEN, null, 80, SLAB, 700);
  P.g.fillStyle = ELO_RED;
  P.g.fillRect(x + 10, y + 222, w - 20, 8);
  mask(b, false);
  done();
}

/**
 * The Tankautomat: the card machine, white with an amber top, a glowing
 * screen, a keypad and a card slot. 0.9 m by 1.8 m.
 */
function tankautomat() {
  const b = place('tankAuto', 128, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#ecebe6';
  P.g.fillRect(...b);
  bevel(x, y, w, 40, '#f0a020', 4);
  letters('TANKAUTOMAT', x + w / 2, y + 22, 14, '#2a2a2a', null, 110, SLAB, 700);
  // screen
  bevel(x + 14, y + 54, w - 28, 62, '#2a2a2e', 4);
  const scr = P.g.createLinearGradient(0, y + 60, 0, y + 110);
  scr.addColorStop(0, '#7af0ff');
  scr.addColorStop(1, '#2aa0c0');
  P.g.fillStyle = scr;
  P.g.fillRect(x + 20, y + 60, w - 40, 50);
  P.g.fillStyle = '#0a3a4a';
  P.g.font = 'bold 11px monospace';
  P.g.textAlign = 'center';
  P.g.fillText('KARTE EINFÜHREN', x + w / 2, y + 76);
  P.g.fillText('SÄULE WÄHLEN', x + w / 2, y + 94);
  // keypad
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 3; i++) {
      bevel(x + 30 + i * 24, y + 128 + j * 20, 20, 16, j === 3 && i === 2 ? '#3ab040' : '#c8ccd0', 2);
    }
  }
  // the card slot with a green light
  bevel(x + 30, y + 214, w - 60, 14, '#2a2a2a', 3);
  P.g.fillStyle = '#4af060';
  P.g.fillRect(x + w - 42, y + 232, 10, 5);
  P.g.fillStyle = ELO_GREEN;
  P.g.fillRect(x, y + h - 16, w, 16);
  mask(b, false);
  done();
}

/**
 * The price pylon: ELO on top, then the fuels and their prices in gold,
 * silver and copper, as the realm pays. 1.6 m by 4.8 m.
 */
function priceBoard() {
  const b = place('prices', 128, 384);
  const [x, y, w, h] = b;
  P.g.fillStyle = ELO_GREEN;
  P.g.fillRect(...b);
  bevel(x, y, w, h, ELO_GREEN, 5);
  P.g.fillStyle = '#ffffff';
  P.g.fillRect(x + 10, y + 12, w - 20, 70);
  letters('ELO', x + w / 2, y + 48, 46, ELO_GREEN, null, 100, SLAB, 700);
  P.g.fillStyle = ELO_RED;
  P.g.fillRect(x, y + 88, w, 10);
  const rows = [
    ['SUPER E10', '1g 69s'],
    ['SUPER', '1g 75s'],
    ['DIESEL', '1g 62s'],
    ['ADBLUE', '89s'],
  ];
  rows.forEach(([name, price], i) => {
    const ry = y + 112 + i * 62;
    bevel(x + 8, ry, w - 16, 54, '#1a1c1a', 3);
    letters(name, x + w / 2, ry + 14, 14, '#f4f2ec', null, w - 24, SLAB, 700);
    letters(price, x + w / 2, ry + 38, 24, '#ffc030', null, w - 24, 'monospace', 700);
  });
  letters('24 h · KARTE', x + w / 2, y + h - 22, 16, '#ffffff', null, w - 16, SLAB, 700);
  mask(b, false);
  done();
}

/** Placards on the island and the fence: "Tanken Sie bequem auf Rechnung". */
function placard() {
  const b = place('placard', 128, 160);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f6f4ee';
  P.g.fillRect(...b);
  P.g.fillStyle = ELO_RED;
  P.g.fillRect(x, y, w, 56);
  letters('TANKEN SIE', x + w / 2, y + 18, 15, '#ffffff', null, w - 10, SLAB, 700);
  letters('BEQUEM AUF', x + w / 2, y + 36, 15, '#ffffff', null, w - 10, SLAB, 700);
  letters('RECHNUNG', x + w / 2, y + 74, 18, ELO_RED, null, w - 10, SLAB, 700);
  P.g.fillStyle = ELO_GREEN;
  P.g.beginPath();
  P.g.arc(x + w / 2, y + 116, 22, 0, TAU);
  P.g.fill();
  letters('2ct', x + w / 2, y + 117, 16, '#ffffff', null, 40, SLAB, 700);
  P.g.fillStyle = ELO_GREEN;
  P.g.fillRect(x, y + h - 12, w, 12);
  mask(b, false);
  done();
}

// ------------------------------------------------------------- car wash

/** The board over the car wash: "WASCHSTRASSE", blue on white, bubbles. */
function washSign() {
  const b = place('signWash', 512, 128);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#1a3a7a', 6);
  bevel(x + 8, y + 8, w - 16, h - 16, '#f4f6f8', 4);
  dabs([x + 12, y + 12, w - 24, h - 24], 30, 4, 12, ['#bfe4f4', '#e0f4ff'], 0.8);
  letters('WASCHSTRASSE', x + w / 2, y + h / 2 + 4, 58, '#1a4aa8', '#ffffff', w - 50, SLAB, 700);
  rivets(x + 10, y + 10, x + w - 10, y + 10, 10, 3);
  mask(b, false);
  done();
}

/** The programmes board at the entrance of the car wash. */
function washMenu() {
  const b = place('washMenu', 128, 256);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#1a3a7a', 5);
  letters('WASCHEN', x + w / 2, y + 24, 20, '#ffffff', null, w - 16, SLAB, 700);
  const rows = [
    ['BASIS', '6s', '#4aa0e0'],
    ['GLANZ', '9s', '#3ac0a0'],
    ['SHINETEC', '14s', '#e0b030'],
    ['UNTERBODEN', '+2s', '#a0a8b0'],
  ];
  rows.forEach(([name, price, c], i) => {
    const ry = y + 48 + i * 48;
    bevel(x + 8, ry, w - 16, 40, c, 3);
    letters(name, x + w / 2, ry + 13, 13, '#ffffff', '#1a2a3a', w - 24, SLAB, 700);
    letters(price, x + w / 2, ry + 29, 15, '#ffffff', '#1a2a3a', w - 24, SLAB, 700);
  });
  bevel(x + 30, y + h - 50, w - 60, 30, '#2a2a2a', 3);
  P.g.fillStyle = '#7af0ff';
  P.g.fillRect(x + 36, y + h - 44, w - 72, 18);
  mask(b, false);
  done();
}

/**
 * Brush bristles: stripes of blue, teal and red foam strips, wet, to wrap
 * round the turning brushes.
 */
function brushTile() {
  const b = place('brush', 128, 128);
  const [x, y, w, h] = b;
  const cols = ['#2a6ad8', '#3ac0d0', '#d83a4a', '#2a6ad8', '#f0f0f0', '#3ac0d0', '#d83a4a', '#2a6ad8'];
  for (let i = 0; i < 16; i++) {
    const c = cols[i % cols.length];
    const g2 = P.g.createLinearGradient(x + i * 8, 0, x + i * 8 + 8, 0);
    g2.addColorStop(0, shade(c, 0.6));
    g2.addColorStop(0.5, shade(c, 1.15));
    g2.addColorStop(1, shade(c, 0.6));
    P.g.fillStyle = g2;
    P.g.fillRect(x + i * 8, y, 8, h);
  }
  strokes(b, 60, 20, 1.5, Math.PI / 2, ['rgba(255,255,255,0.8)'], 0.5);
  dabs(b, 40, 1.5, 4, ['#ffffff'], 0.6);
  mask(b, false);
  done();
}

/** Wet tiles inside the car wash, blue-white with a drain line. */
function washTiles() {
  const b = place('washTiles', 128, 128);
  const [x, y] = b;
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      bevel(x + i * 16, y + j * 16, 16, 16, tone('#dfe8ee', 0.88 + P.r() * 0.15), 2);
    }
  }
  streaks(b, 8, '#7a8a90', 0.3);
  mask(b, false);
  done();
}

/** A sectional door, raised up into its box, seen as ribbed steel. */
function rollDoor() {
  const b = place('rollDoor', 128, 128);
  const [x, y, w, h] = b;
  for (let j = 0; j < 8; j++) {
    bevel(x, y + j * 16, w, 16, '#c8ccd0', 3);
  }
  mask(b, true);
  done();
}

/** Hazard stripes, yellow and black, for kerbs and guide rails. */
function hazard() {
  const b = place('hazard', 128, 32);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0c020';
  P.g.fillRect(...b);
  P.g.fillStyle = '#1a1a1a';
  for (let i = -2; i < 10; i++) {
    P.g.beginPath();
    P.g.moveTo(x + i * 16, y + h);
    P.g.lineTo(x + i * 16 + 8, y + h);
    P.g.lineTo(x + i * 16 + 8 + h, y);
    P.g.lineTo(x + i * 16 + h, y);
    P.g.fill();
  }
  mask(b, false);
  done();
}

// --------------------------------------------------------------- inside

/**
 * Clothes on a rail, seen from the side: shirts, dresses and coats in many
 * colours, close together, soft folds, hems of different lengths, the
 * hangers on top. 2 m by 1.1 m.
 * @param {string} name
 * @param {!Array<string>} colors
 * @param {boolean} long Long dresses and coats rather than shirts.
 */
function rackClothes(name, colors, long) {
  const b = place(name, 256, 128);
  const [x, y, w, h] = b;
  const back = P.g.createLinearGradient(0, y, 0, y + h);
  back.addColorStop(0, '#5a4a3e');
  back.addColorStop(1, '#2a221c');
  P.g.fillStyle = back;
  P.g.fillRect(...b);
  P.g.fillStyle = '#d0d4d8';
  P.g.fillRect(x, y + 4, w, 4);
  let px = x - 6;
  while (px < x + w) {
    const cw = 16 + P.r() * 12;
    const c = colors[(P.r() * colors.length) | 0];
    const len = (long ? 0.8 : 0.55) * h + P.r() * 0.18 * h;
    const top = y + 9;
    const g2 = P.g.createLinearGradient(px, 0, px + cw, 0);
    g2.addColorStop(0, shade(c, 0.55));
    g2.addColorStop(0.35, shade(c, 1.15));
    g2.addColorStop(0.7, shade(c, 0.95));
    g2.addColorStop(1, shade(c, 0.6));
    P.g.fillStyle = g2;
    P.g.beginPath();
    P.g.moveTo(px + 3, top + 6);
    P.g.quadraticCurveTo(px + cw / 2, top - 3, px + cw - 3, top + 6);
    P.g.lineTo(px + cw + 2, top + len);
    P.g.quadraticCurveTo(px + cw / 2, top + len + 4, px - 2, top + len);
    P.g.closePath();
    P.g.fill();
    // a pattern now and then: stripes, checks or flowers
    const k = P.r();
    if (k < 0.15) {
      P.g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let yy = top + 10; yy < top + len; yy += 7) {
        P.g.fillRect(px + 2, yy, cw - 3, 2);
      }
    } else if (k < 0.25) {
      dabs([px + 2, top + 8, cw - 4, len - 10], 6, 1.5, 3, ['#f8f0d0', '#f0c030', '#ffffff'], 0.8);
    }
    // folds
    P.g.strokeStyle = shade(c, 0.6, 0.6);
    P.g.lineWidth = 1.5;
    P.g.beginPath();
    P.g.moveTo(px + cw * 0.6, top + 12);
    P.g.lineTo(px + cw * 0.55, top + len - 4);
    P.g.stroke();
    // the hanger hook
    P.g.strokeStyle = '#d8c090';
    P.g.lineWidth = 2;
    P.g.beginPath();
    P.g.arc(px + cw / 2, y + 6, 3.5, Math.PI, 2 * Math.PI);
    P.g.stroke();
    px += cw * 0.62;
  }
  mask(b, false);
  done();
}

/** The top of a rack seen from above: the rail and the shoulders on it. */
function rackTop() {
  const b = place('rackTop', 256, 32);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#3a2c22';
  P.g.fillRect(...b);
  const cols = ['#c83a3a', '#2a4a8a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#2a2c34', '#e890a8'];
  for (let px = x; px < x + w; px += 7) {
    const c = cols[(P.r() * cols.length) | 0];
    P.g.fillStyle = shade(c, 0.85 + P.r() * 0.3);
    P.g.beginPath();
    P.g.ellipse(px + 4, y + h / 2, 4, h / 2 - 1, 0, 0, Math.PI * 2);
    P.g.fill();
  }
  P.g.fillStyle = '#e0e4e8';
  P.g.fillRect(x, y + h / 2 - 1.5, w, 3);
  mask(b, false);
  done();
}

/**
 * Folded clothes in stacks on a table or shelf: jeans, knits and shirts.
 * 1.6 m by 0.4 m.
 */
function folded() {
  const b = place('folded', 256, 64);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#e8e2d6';
  P.g.fillRect(...b);
  const cols = ['#2a4a8a', '#3a5a9a', '#1a2a5a', '#c83a3a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#5a5a5a'];
  for (let px = x + 2; px < x + w - 20; px += 32) {
    const c = cols[(P.r() * cols.length) | 0];
    for (let k = 0; k < 6; k++) {
      const py = y + h - 4 - (k + 1) * 9;
      bevel(px + (P.r() - 0.5) * 3, py, 28, 9, tone(c, 0.85 + P.r() * 0.3), 2);
    }
  }
  mask(b, false);
  done();
}

/**
 * Wall shelving behind the racks: boxes of shoes, folded shirts, hats and
 * boots on wooden boards. 2.6 m by 2.6 m.
 */
function wallShelf() {
  const b = place('wallShelf', 256, 256);
  const [x, y, w, h] = b;
  grain(b, '#6a4a2c');
  const cols = ['#2a4a8a', '#c83a3a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#5a5a5a', '#2a6a7a', '#8a5a3a'];
  for (let row = 0; row < 4; row++) {
    const sy = y + 12 + row * 60;
    P.g.fillStyle = '#2a1c12';
    P.g.fillRect(x + 8, sy, w - 16, 46);
    for (let px = x + 12; px < x + w - 34;) {
      const c = cols[(P.r() * cols.length) | 0];
      if (row === 0) {
        // hats
        P.g.fillStyle = shade(c, 0.9);
        P.g.fillRect(px, sy + 36, 34, 6);
        P.g.fillRect(px + 7, sy + 18, 20, 20);
        P.g.fillStyle = '#c8a040';
        P.g.fillRect(px + 7, sy + 30, 20, 3);
        px += 40;
        continue;
      }
      if (row === 3) {
        // boots and shoe boxes
        if (P.r() < 0.5) {
          P.g.fillStyle = shade('#5a3a22', 0.8 + P.r() * 0.4);
          P.g.fillRect(px + 4, sy + 10, 12, 34);
          P.g.fillRect(px + 4, sy + 36, 22, 8);
          px += 30;
        } else {
          bevel(px, sy + 22, 30, 22, tone(c, 0.9), 2);
          px += 34;
        }
        continue;
      }
      for (let k = 0; k < 5; k++) {
        const cy = sy + 44 - (k + 1) * 8;
        P.g.fillStyle = tone(c, 0.8 + P.r() * 0.35);
        P.g.beginPath();
        P.g.roundRect(px, cy, 40, 8, 3);
        P.g.fill();
        P.g.fillStyle = 'rgba(255,255,255,0.25)';
        P.g.fillRect(px + 2, cy + 1, 36, 2);
        P.g.fillStyle = 'rgba(0,0,0,0.3)';
        P.g.fillRect(px + 19, cy + 2, 2, 5);
      }
      px += 44;
    }
    bevel(x + 4, sy + 44, w - 8, 10, '#8a6a42', 3);
  }
  mask(b, false);
  done();
}

/**
 * Shelves of shoes and boots in pairs: brown, black, red, white, with a
 * price card under each pair. 2.4 m by 1.7 m.
 */
function shoeShelf() {
  const b = place('shoeShelf', 256, 192);
  const [x, y, w] = b;
  grain(b, '#6a4a2c');
  const cols = ['#5a3a22', '#2a2422', '#8a5a32', '#b8282a', '#f0ece4', '#3a5a8a', '#c89850'];
  for (let row = 0; row < 4; row++) {
    const sy = y + 8 + row * 46;
    P.g.fillStyle = '#2a1c12';
    P.g.fillRect(x + 6, sy, w - 12, 36);
    for (let px = x + 10; px < x + w - 40; px += 40) {
      const c = cols[(P.r() * cols.length) | 0];
      const boot = P.r() < 0.4;
      for (const dx of [0, 15]) {
        P.g.fillStyle = tone(c, 0.9 + P.r() * 0.2);
        if (boot) {
          P.g.fillRect(px + dx, sy + 6, 9, 28);
          P.g.fillRect(px + dx, sy + 26, 15, 8);
        } else {
          P.g.beginPath();
          P.g.roundRect(px + dx, sy + 22, 14, 12, [6, 6, 2, 2]);
          P.g.fill();
        }
        P.g.fillStyle = 'rgba(255,255,255,0.3)';
        P.g.fillRect(px + dx + 2, sy + (boot ? 8 : 24), 3, 4);
      }
      P.g.fillStyle = '#f4ecd8';
      P.g.fillRect(px + 8, sy + 36, 14, 5);
    }
    bevel(x + 4, sy + 36, w - 8, 8, '#8a6a42', 2);
  }
  mask(b, false);
  done();
}

/** Inside walls: warm plaster above a dark wooden wainscot, 2.6 m tall. */
function innerWall() {
  const b = place('innerWall', 256, 256);
  const [x, y, w, h] = b;
  const fill = P.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#f2e8d6');
  fill.addColorStop(1, '#e0d0b4');
  P.g.fillStyle = fill;
  P.g.fillRect(...b);
  dabs(b, 60, 6, 18, ['#f8f0e2', '#dccab0'], 0.3);
  mask(b, true);
  grain([x, y + h - 80, w, 80], '#5a3a22');
  for (let i = 0; i < 4; i++) {
    bevel(x + 6 + i * 64, y + h - 72, 52, 60, '#6a4628', 3);
  }
  bevel(x, y + h - 86, w, 10, '#3a2414', 3);
  mask([x, y + h - 86, w, 86], false);
  done();
}

/** Stone tiles of the shop floor, warm and polished. */
function floorTile() {
  const b = place('floor', 256, 256);
  const [x, y] = b;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      bevel(x + i * 64, y + j * 64, 64, 64, tone((i + j) % 2 ? '#d8c8a8' : '#c8b08a', 0.92 + P.r() * 0.12), 3);
    }
  }
  dabs(b, 40, 8, 24, ['#ffffff'], 0.08);
  mask(b, false);
  done();
}

/** Red velvet curtain of a changing booth. */
function curtain() {
  const b = place('curtain', 128, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < 8; i++) {
    const g2 = P.g.createLinearGradient(x + i * 16, 0, x + i * 16 + 16, 0);
    g2.addColorStop(0, '#5a0e14');
    g2.addColorStop(0.5, '#b8283a');
    g2.addColorStop(1, '#5a0e14');
    P.g.fillStyle = g2;
    P.g.fillRect(x + i * 16, y, 16, h);
  }
  P.g.fillStyle = '#d8b040';
  P.g.fillRect(x, y + h - 10, w, 6);
  for (let i = 0; i < 8; i++) {
    P.g.beginPath();
    P.g.arc(x + i * 16 + 8, y + 6, 4, 0, TAU);
    P.g.fill();
  }
  mask(b, false);
  done();
}

/** A tall mirror in a carved gilt frame. */
function mirror() {
  const b = place('mirror', 128, 256);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#b8862c', 8);
  rivets(x + 6, y + 6, x + w - 6, y + 6, 6, 2.6, '#f4d27a');
  const g2 = P.g.createLinearGradient(x, y, x + w, y + h);
  g2.addColorStop(0, '#e8f0f4');
  g2.addColorStop(0.4, '#9ab0bc');
  g2.addColorStop(0.7, '#c8d8e0');
  g2.addColorStop(1, '#6a808c');
  P.g.fillStyle = g2;
  P.g.beginPath();
  P.g.roundRect(x + 14, y + 14, w - 28, h - 28, [40, 40, 4, 4]);
  P.g.fill();
  P.g.fillStyle = 'rgba(255,255,255,0.4)';
  P.g.beginPath();
  P.g.moveTo(x + 24, y + h - 40);
  P.g.lineTo(x + 60, y + 40);
  P.g.lineTo(x + 76, y + 40);
  P.g.lineTo(x + 40, y + h - 40);
  P.g.fill();
  mask(b, false);
  done();
}

/** The front of the counter: carved wood with the logo. */
function counterFront() {
  const b = place('counter', 256, 128);
  const [x, y, w, h] = b;
  grain(b, '#6a4226');
  for (let i = 0; i < 4; i++) {
    bevel(x + 8 + i * 62, y + 14, 54, h - 28, '#7a5030', 4);
  }
  P.g.fillStyle = '#f4f2ec';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + h / 2, 34, 0, TAU);
  P.g.fill();
  logoDisc(x + w / 2, y + h / 2, 30);
  bevel(x, y, w, 10, '#c8a040', 3);
  mask(b, false);
  done();
}

/**
 * Hanging boards over the departments.
 * @param {string} name
 * @param {string} text
 */
function deptSign(name, text) {
  const b = place(name, 256, 64);
  const [x, y, w, h] = b;
  bevel(x, y, w, h, '#3a2414', 4);
  bevel(x + 6, y + 6, w - 12, h - 12, TEAL, 3);
  letters(text, x + w / 2, y + h / 2 + 2, 30, '#ffffff', shade(FRAME, 0.5), w - 30, SLAB, 700);
  mask(b, false);
  done();
}

/**
 * Cloth to tint for tabards, robes and dresses on the mannequins, with an
 * embroidered hem in gold.
 */
function cloth() {
  const b = place('cloth', 128, 128);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#f0ece4';
  P.g.fillRect(...b);
  strokes(b, 40, 40, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.4);
  mask(b, true);
  P.g.fillStyle = '#c8a040';
  P.g.fillRect(x, y + h - 14, w, 8);
  mask([x, y + h - 14, w, 8], false);
  done();
}

/** Lederhosen leather with stitching, kept brown. */
function leather() {
  const b = place('leather', 128, 128);
  P.g.fillStyle = '#6a4222';
  P.g.fillRect(...b);
  dabs(b, 30, 6, 16, ['#7a5230', '#5a3418'], 0.4);
  P.g.strokeStyle = '#e8d8b0';
  P.g.setLineDash([4, 4]);
  P.g.lineWidth = 2;
  P.g.strokeRect(b[0] + 10, b[1] + 10, 108, 108);
  P.g.setLineDash([]);
  P.g.fillStyle = '#f2ece0';
  P.g.beginPath();
  P.g.arc(b[0] + 64, b[1] + 50, 10, 0, TAU);
  P.g.fill();
  mask(b, false);
  done();
}

/** Mail for armour stands: rings on dark steel, to tint. */
function mail() {
  const b = place('mail', 128, 128);
  const [x, y] = b;
  P.g.fillStyle = '#3a3c42';
  P.g.fillRect(...b);
  P.g.strokeStyle = '#b8bcc4';
  P.g.lineWidth = 2;
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      P.g.beginPath();
      P.g.arc(x + i * 8 + (j % 2) * 4, y + j * 8, 3.4, 0, TAU);
      P.g.stroke();
    }
  }
  mask(b, true);
  done();
}

/**
 * A rug: deep red with a gold border and a teal lozenge, 2.5 m square,
 * kept in its colours.
 */
function rugTile() {
  const b = place('rug', 256, 256);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#7a1a1a';
  P.g.fillRect(...b);
  strokes(b, 200, 10, 2, 0, ['#8a2020', '#6a1414'], 0.5);
  P.g.strokeStyle = '#d8a840';
  P.g.lineWidth = 10;
  P.g.strokeRect(x + 14, y + 14, w - 28, h - 28);
  P.g.lineWidth = 3;
  P.g.strokeRect(x + 30, y + 30, w - 60, h - 60);
  P.g.fillStyle = shade(TEAL, 0.8);
  P.g.beginPath();
  P.g.moveTo(x + w / 2, y + 60);
  P.g.lineTo(x + w - 60, y + h / 2);
  P.g.lineTo(x + w / 2, y + h - 60);
  P.g.lineTo(x + 60, y + h / 2);
  P.g.fill();
  P.g.fillStyle = '#d8a840';
  P.g.beginPath();
  P.g.arc(x + w / 2, y + h / 2, 18, 0, TAU);
  P.g.fill();
  for (let i = 0; i < 12; i++) {
    P.g.fillRect(x + 8 + i * 21, y + 4, 4, 8);
    P.g.fillRect(x + 8 + i * 21, y + h - 12, 4, 8);
  }
  mask(b, false);
  done();
}

/** A wooden crate with iron corners, for the toy chest. */
function crate() {
  const b = place('crate', 128, 128);
  const [x, y, w, h] = b;
  for (let j = 0; j < 4; j++) {
    grain([x, y + j * 32, w, 32], tone('#a07040', 0.9 + P.r() * 0.2));
    P.g.fillStyle = 'rgba(30,18,8,0.5)';
    P.g.fillRect(x, y + j * 32, w, 2);
  }
  for (const [cx, cy] of [
    [x, y],
    [x + w - 22, y],
    [x, y + h - 22],
    [x + w - 22, y + h - 22],
  ]) {
    bevel(cx, cy, 22, 22, '#4a4a50', 3);
    rivets(cx + 11, cy + 11, cx + 11, cy + 11, 1, 3);
  }
  mask(b, false);
  done();
}

/**
 * The wall of the car wash: white panels with a blue wave along the foot
 * and bubbles rising, 2.9 m by 2.5 m.
 */
function washWall() {
  const b = place('washWall', 256, 224);
  const [x, y, w, h] = b;
  P.g.fillStyle = '#eef2f4';
  P.g.fillRect(...b);
  dabs(b, 40, 6, 20, ['#f8fafc', '#dfe6ea'], 0.3);
  const wave = (y0, c, a) => {
    P.g.fillStyle = c;
    P.g.globalAlpha = a;
    P.g.beginPath();
    P.g.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 8) {
      P.g.lineTo(x + px, y0 + Math.sin((px / w) * TAU) * 10);
    }
    P.g.lineTo(x + w, y + h);
    P.g.fill();
    P.g.globalAlpha = 1;
  };
  wave(y + h - 70, '#3a8ad8', 0.9);
  wave(y + h - 48, '#1a5ab0', 1);
  for (let i = 0; i < 14; i++) {
    const r = 4 + P.r() * 10;
    const cx = x + P.r() * w;
    const cy = y + h - 80 - P.r() * 110;
    P.g.strokeStyle = 'rgba(60,140,220,0.7)';
    P.g.lineWidth = 2.5;
    P.g.beginPath();
    P.g.arc(cx, cy, r, 0, TAU);
    P.g.stroke();
    P.g.fillStyle = 'rgba(255,255,255,0.8)';
    P.g.beginPath();
    P.g.arc(cx - r * 0.35, cy - r * 0.35, r * 0.25, 0, TAU);
    P.g.fill();
  }
  P.g.fillStyle = 'rgba(70,66,60,0.6)';
  P.g.fillRect(x + w - 3, y, 3, h);
  mask(b, false);
  done();
}

/**
 * The hanging sign of the house: a board in an iron frame with a teal
 * tunic and the name, both faces.
 */
function hangSign() {
  const b = place('hangSign', 256, 192);
  const [x, y, w, h] = b;
  grain([x, y, w, h], '#7a4a26');
  bevel(x, y, w, h, '#2a2420', 8);
  grain([x + 10, y + 10, w - 20, h - 20], '#8a5a30');
  rivets(x + 6, y + 6, x + w - 6, y + 6, 6, 3.5, '#c8a040');
  rivets(x + 6, y + h - 6, x + w - 6, y + h - 6, 6, 3.5, '#c8a040');
  // a tunic in teal with gold trim
  const cx = x + w / 2;
  const cy = y + 84;
  P.g.fillStyle = TEAL;
  P.g.beginPath();
  P.g.moveTo(cx - 30, cy - 44);
  P.g.lineTo(cx - 12, cy - 50);
  P.g.quadraticCurveTo(cx, cy - 40, cx + 12, cy - 50);
  P.g.lineTo(cx + 30, cy - 44);
  P.g.lineTo(cx + 52, cy - 16);
  P.g.lineTo(cx + 38, cy - 6);
  P.g.lineTo(cx + 28, cy - 18);
  P.g.lineTo(cx + 28, cy + 44);
  P.g.lineTo(cx - 28, cy + 44);
  P.g.lineTo(cx - 28, cy - 18);
  P.g.lineTo(cx - 38, cy - 6);
  P.g.lineTo(cx - 52, cy - 16);
  P.g.closePath();
  P.g.fill();
  P.g.strokeStyle = '#e8c050';
  P.g.lineWidth = 4;
  P.g.stroke();
  P.g.fillStyle = '#f4f2ec';
  P.g.beginPath();
  P.g.arc(cx, cy + 6, 14, 0, TAU);
  P.g.fill();
  logoDisc(cx, cy + 6, 12);
  letters('MURK', cx, y + h - 30, 34, '#f4e6c0', '#2a1408', w - 40, SLAB, 700);
  mask(b, false);
  done();
}

/** A warm glowing panel for lamps and lit windows. */
function glow() {
  const b = place('glow', 64, 64);
  const g2 = P.g.createRadialGradient(b[0] + 32, b[1] + 32, 2, b[0] + 32, b[1] + 32, 40);
  g2.addColorStop(0, '#fff8e0');
  g2.addColorStop(1, '#ffc060');
  P.g.fillStyle = g2;
  P.g.fillRect(...b);
  mask(b, true);
  done();
}

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintMurk() {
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
  P.r = rng(91);
  // the tall and wide ones first
  murkSign();
  for (const [name, kind] of [
    ['orielDirndl', 'dirndl'],
    ['orielLeder', 'leder'],
    ['orielTabard', 'tabard'],
    ['orielGown', 'gown'],
  ]) {
    orielFace(name, kind);
  }
  poster();
  cornice();
  washSign();
  bannerTile();
  priceBoard();
  for (const f of [
    logoTile,
    backSign,
    roofFlat,
    asphalt,
    grassTile,
    wallShelf,
    innerWall,
    floorTile,
    pumpFront,
    tankautomat,
    washMenu,
    curtain,
    mirror,
  ]) {
    f();
  }
  pavers('paveRed', '#a39e96', false);
  // the bays are grey pavers, as in the photo
  pavers('paveBay', '#a39e96', true);
  pavers('paveGrey', '#b8b4ac', false);
  porchGlass('porch', false);
  porchGlass('porchDoor', true);
  panel();
  panelFoot();
  eloFascia();
  eloLogo();
  counterFront();
  rackClothes('rackMixed', ['#c83a3a', '#2a4a8a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#2a2a2a'], false);
  rackClothes('rackDress', ['#b8283a', '#f0e8e0', '#3a5aa8', '#e890a8', '#2a6a5a', '#1a1a1a'], true);
  rackClothes('rackTracht', ['#2a5a3a', '#b83a3a', '#6a4222', '#f2ece0', '#3a5a9a'], true);
  rackClothes('rackMen', ['#2a2c34', '#3a4a6a', '#5a5a5a', '#e8e4dc', '#6a5a4a', '#1a2a4a'], true);
  folded();
  for (const [name, text] of [
    ['deptDamen', 'DAMEN'],
    ['deptHerren', 'HERREN'],
    ['deptKinder', 'KINDER'],
    ['deptTracht', 'TRACHTEN'],
    ['deptBraut', 'BRAUTMODE'],
    ['deptKasse', 'KASSE'],
    ['deptUmkleide', 'UMKLEIDE'],
    ['deptCafe', 'CAFÉ BACK'],
    ['deptSchuhe', 'SCHUHE'],
    ['deptSchneider', 'SCHNEIDEREI'],
  ]) {
    deptSign(name, text);
  }
  for (const f of [
    shoeShelf,
    washWall,
    hangSign,
    rackTop,
    rugTile,
    crate,
    placard,
    capTeal,
    glassRoof,
    canopyUnder,
    brushTile,
    washTiles,
    rollDoor,
    parasol,
    mulch,
    leaves,
    cloth,
    leather,
    mail,
    hazard,
    dome,
    bark,
    glow,
    stones,
    woods,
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
