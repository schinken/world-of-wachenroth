/**
 * @fileoverview The painted texture atlas of the machines: riveted paint,
 * iron, brass, planks, tyres, the mixer drum, a firebox grille, leather,
 * hay, soot, canvas, sacks, gravel and a few pictures (a spoked wheel, a
 * boiler door, a glowing lamp, the signs of Röckelein, the fire brigade and
 * the Lagerhaus), drawn on canvases in code in a hand-painted style.
 *
 * The atlas is a grid of 6 x 6 cells of 256 px. Each cell holds a 224 px
 * picture with a 16 px border of its own wrapped edges, so the material can
 * repeat a cell with fract() and still filter cleanly.
 */

import {rng} from '../world-math.js';

export const GRID = 6;
export const CELL = 256;
export const PAD = 16;
const S = CELL - 2 * PAD;
const TAU = Math.PI * 2;

// Tile numbers.
export const T = {
  PAINT: 0,
  IRON: 1,
  BRASS: 2,
  PLANKS: 3,
  WHEEL: 4,
  TREAD: 5,
  DRUM: 6,
  GRILLE: 7,
  LEATHER: 8,
  HAY: 9,
  SOOT: 10,
  SIGN_R: 11,
  SIGN_F: 12,
  LAMP: 13,
  CANVAS: 14,
  BOILER: 15,
  HOSE: 16,
  SACK: 17,
  GRAVEL: 18,
  CONCRETE: 19,
  SIGN_L: 20,
  COG: 21,
  CLEATS: 22,
  SIGN_G: 23,
  SIGN_B: 24,
  BOARD_R: 25,
  BOARD_F: 26,
};

// Metres one repeat of a tile covers, by tile number.
export const REP = [1, 0.9, 0.5, 1.2, 1, 0.6, 2.2, 1, 0.6, 1, 0.8, 1, 1, 1, 1.4, 1, 0.5, 0.8, 1.2, 1.2, 1, 1, 0.9, 1, 1, 1, 1];

// Tiles that hold one picture rather than a repeating pattern.
export const PICTURES = [T.WHEEL, T.SIGN_R, T.SIGN_F, T.LAMP, T.BOILER, T.SIGN_L, T.COG, T.SIGN_G, T.SIGN_B, T.BOARD_R, T.BOARD_F];

/**
 * A new canvas.
 * @param {number} w
 * @param {number=} h
 * @return {!HTMLCanvasElement}
 */
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Draws one layer nine times, shifted by the tile size, so it wraps at the
 * edges. The random numbers repeat for every copy.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {function(function(): number): void} draw
 */
function wrap(g, seed, draw) {
  for (const ox of [-S, 0, S]) {
    for (const oy of [-S, 0, S]) {
      g.save();
      g.translate(ox, oy);
      draw(rng(seed));
      g.restore();
    }
  }
}

/**
 * Soft round dabs of a few colours.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} n
 * @param {number} r0
 * @param {number} r1
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function dabs(g, r, n, r0, r1, colors, alpha) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.ellipse(r() * S, r() * S, r0 + r() * (r1 - r0), r0 + r() * (r1 - r0), 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * Short brush strokes at an angle.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} n
 * @param {number} len
 * @param {number} width
 * @param {number} angle
 * @param {number} spread
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function strokes(g, r, n, len, width, angle, spread, colors, alpha) {
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = angle + (r() - 0.5) * spread;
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
 * A round rivet head with a highlight.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} s Radius.
 * @param {string} mid
 */
function rivet(g, x, y, s, mid) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  g.arc(x + s * 0.3, y + s * 0.4, s * 1.15, 0, TAU);
  g.fill();
  g.fillStyle = mid;
  g.beginPath();
  g.arc(x, y, s, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.arc(x - s * 0.35, y - s * 0.35, s * 0.38, 0, TAU);
  g.fill();
}

/**
 * A vertical gradient over the whole tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<!Array>} stops Offset and colour.
 */
function fill(g, stops) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  for (const [o, c] of stops) {
    grad.addColorStop(o, c);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
}

/**
 * Light painted plates with riveted seams, chipped to the iron and streaked
 * with soot. Tinted by the corner colours.
 * @param {!CanvasRenderingContext2D} g
 */
function paintPlates(g) {
  fill(g, [
    [0, '#f4ede0'],
    [0.5, '#dcd2c0'],
    [1, '#bcb09c'],
  ]);
  wrap(g, 11, r => {
    strokes(g, r, 120, 26, 3, 0, 0.15, ['#fffaf0', '#c8bca6', '#e8dfcc'], 0.35);
    // chips down to the dark iron
    dabs(g, r, 22, 1.5, 4.5, ['#3a3430', '#5a4a3c'], 0.7);
    strokes(g, r, 10, 30, 2, Math.PI / 2, 0.2, ['#6a5a48'], 0.25);
  });
  // the seams of two plates, with a lit and a shaded edge
  for (const y of [0, S / 2]) {
    g.fillStyle = 'rgba(60,45,30,0.55)';
    g.fillRect(0, y, S, 4);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(0, y + 4, S, 3);
    g.fillStyle = 'rgba(60,45,30,0.25)';
    g.fillRect(0, y + S / 2 - 8, S, 8);
    for (let x = 14; x < S; x += 28) {
      rivet(g, x, y + 14, 5, '#c4b8a2');
    }
  }
  g.fillStyle = 'rgba(60,45,30,0.5)';
  g.fillRect(0, 0, 4, S);
  g.fillStyle = 'rgba(255,255,255,0.4)';
  g.fillRect(4, 0, 3, S);
}

/**
 * Dark iron plates with rivets and rust.
 * @param {!CanvasRenderingContext2D} g
 */
function iron(g) {
  fill(g, [
    [0, '#70747e'],
    [0.2, '#9a9fa8'],
    [0.45, '#4e525c'],
    [1, '#2a2c32'],
  ]);
  wrap(g, 47, r => {
    strokes(g, r, 160, 30, 1.5, 0, 0.08, ['#2a2c30', '#8a909a', '#5a5e66'], 0.3);
    dabs(g, r, 16, 4, 13, ['#7a4a2a', '#8a5a32', '#6a3a20'], 0.4);
    strokes(g, r, 18, 26, 2.5, 0, 0.1, ['#dfe6f0'], 0.45);
  });
  for (const y of [14, S - 14]) {
    for (let x = 14; x < S; x += 28) {
      rivet(g, x, y, 5, '#7a808a');
    }
  }
}

/**
 * Polished brass in bands.
 * @param {!CanvasRenderingContext2D} g
 */
function brass(g) {
  fill(g, [
    [0, '#a07828'],
    [0.3, '#ffe9a0'],
    [0.5, '#fff6d0'],
    [0.72, '#d0a048'],
    [1, '#8a6420'],
  ]);
  wrap(g, 139, r => strokes(g, r, 90, 30, 2, 0, 0.1, ['#fff4c0', '#4a3010'], 0.25));
}

/**
 * Boards held by iron straps with bolts.
 * @param {!CanvasRenderingContext2D} g
 */
function planks(g) {
  const tones = ['#8a5a32', '#7a4c28', '#946238', '#6e4424'];
  const n = 4;
  const w = S / n;
  for (let i = 0; i < n; i++) {
    const grad = g.createLinearGradient(i * w, 0, (i + 1) * w, 0);
    grad.addColorStop(0, '#3a2412');
    grad.addColorStop(0.08, tones[i]);
    grad.addColorStop(0.85, tones[i]);
    grad.addColorStop(1, '#4a2e16');
    g.fillStyle = grad;
    g.fillRect(i * w, 0, w, S);
  }
  wrap(g, 21, r => {
    strokes(g, r, 140, 40, 1.4, Math.PI / 2, 0.06, ['#3a2412', '#b08050', '#5a3a1e'], 0.35);
    strokes(g, r, 20, 60, 2, Math.PI / 2, 0.04, ['#c89a64'], 0.3);
  });
  // an iron strap across the boards
  const y = S * 0.42;
  g.fillStyle = '#2c2a2a';
  g.fillRect(0, y - 2, S, 26);
  g.fillStyle = '#5a5a5e';
  g.fillRect(0, y, S, 20);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, y, S, 4);
  for (let i = 0; i < n; i++) {
    rivet(g, i * w + w / 2, y + 10, 4.5, '#8a8a90');
  }
}

/**
 * A spoked wheel seen side on: rim, spokes and hub, painted light to be
 * tinted, with dark gaps between the spokes.
 * @param {!CanvasRenderingContext2D} g
 */
function wheel(g) {
  const c = S / 2;
  g.fillStyle = '#2a201a';
  g.fillRect(0, 0, S, S);
  // the gaps: a dark inside with a hint of the far spokes
  const grad = g.createRadialGradient(c, c, 10, c, c, c);
  grad.addColorStop(0, '#3a3028');
  grad.addColorStop(1, '#14100c');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c * 0.8, 0, TAU);
  g.fill();
  // the spokes, lit on one side
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    g.save();
    g.translate(c, c);
    g.rotate(a);
    g.fillStyle = '#b8ac98';
    g.beginPath();
    g.moveTo(14, -9);
    g.lineTo(c * 0.82, -6);
    g.lineTo(c * 0.82, 6);
    g.lineTo(14, 9);
    g.fill();
    g.fillStyle = '#f2ead8';
    g.fillRect(14, -9, c * 0.82 - 14, 5);
    g.restore();
  }
  // the felloe: a painted ring
  g.lineWidth = c * 0.16;
  g.strokeStyle = '#d8ccb6';
  g.beginPath();
  g.arc(c, c, c * 0.83, 0, TAU);
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#fff8ea';
  g.beginPath();
  g.arc(c, c, c * 0.88, Math.PI, Math.PI * 1.7);
  g.stroke();
  // the iron tyre
  g.lineWidth = c * 0.12;
  g.strokeStyle = '#3c3a3a';
  g.beginPath();
  g.arc(c, c, c * 0.95, 0, TAU);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    rivet(g, c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95, 3, '#8a8a8e');
  }
  // hub
  g.fillStyle = '#e8dcc4';
  g.beginPath();
  g.arc(c, c, 22, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.arc(c + 3, c + 3, 13, 0, TAU);
  g.fill();
}

/**
 * The running face of an iron tyre: a band with grooves across.
 * @param {!CanvasRenderingContext2D} g
 */
function tread(g) {
  fill(g, [
    [0, '#3a3a3c'],
    [0.5, '#56565a'],
    [1, '#2a2a2c'],
  ]);
  for (let x = 0; x < S; x += S / 8) {
    g.fillStyle = '#18181a';
    g.fillRect(x, 0, 7, S);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(x + 7, 0, 3, S);
  }
  wrap(g, 5, r => dabs(g, r, 20, 3, 9, ['#6a4a30', '#2a2420'], 0.35));
}

/**
 * Chevron cleats of a tractor's driving wheel.
 * @param {!CanvasRenderingContext2D} g
 */
function cleats(g) {
  fill(g, [
    [0, '#2c2c2e'],
    [1, '#3e3e42'],
  ]);
  wrap(g, 6, r => dabs(g, r, 30, 3, 10, ['#5a4030', '#6a5a40'], 0.4));
  for (let x = -S / 4; x < S; x += S / 4) {
    g.lineWidth = 16;
    g.strokeStyle = '#141416';
    g.beginPath();
    g.moveTo(x + 6, 0);
    g.lineTo(x + S / 8 + 6, S / 2);
    g.lineTo(x + 6, S);
    g.stroke();
    g.lineWidth = 10;
    g.strokeStyle = '#6a6a70';
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + S / 8, S / 2);
    g.lineTo(x, S);
    g.stroke();
  }
}

/**
 * The mixer drum: broad slanted bands of Röckelein blue and cream, with
 * riveted seams and grey concrete splashes.
 * @param {!CanvasRenderingContext2D} g
 */
function drum(g) {
  g.fillStyle = '#2a4a9a';
  g.fillRect(0, 0, S, S);
  g.save();
  // diagonal cream bands, one per repeat so they wrap
  for (const o of [-S, 0, S]) {
    g.fillStyle = '#efe6d0';
    g.beginPath();
    g.moveTo(o, 0);
    g.lineTo(o + S * 0.42, 0);
    g.lineTo(o + S * 0.42 + S, S);
    g.lineTo(o + S, S);
    g.fill();
    g.strokeStyle = 'rgba(20,20,40,0.6)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(o, 0);
    g.lineTo(o + S, S);
    g.stroke();
  }
  g.restore();
  fill2(g);
  wrap(g, 61, r => {
    strokes(g, r, 70, 30, 3, 0.8, 0.2, ['#ffffff', '#8aa0d0'], 0.2);
    dabs(g, r, 18, 3, 11, ['#9a968e', '#b4b0a6', '#7a766e'], 0.6);
  });
  for (const y of [8, S / 2 + 8]) {
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, y - 6, S, 3);
    for (let x = 10; x < S; x += 24) {
      rivet(g, x, y, 3.5, '#b0b4c0');
    }
  }
}

/**
 * A soft light-to-dark shading from top to bottom, over what is there.
 * @param {!CanvasRenderingContext2D} g
 */
function fill2(g) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
}

/**
 * A firebox grille: iron bars with the fire glowing between them.
 * @param {!CanvasRenderingContext2D} g
 */
function grille(g) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#ffe070');
  grad.addColorStop(0.6, '#ff7a10');
  grad.addColorStop(1, '#a01800');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += S / 6) {
    g.fillStyle = '#1a1614';
    g.fillRect(x, 0, S / 6 - 14, S);
    g.fillStyle = '#4a4440';
    g.fillRect(x + 3, 0, 5, S);
  }
}

/**
 * Buttoned, quilted leather.
 * @param {!CanvasRenderingContext2D} g
 */
function leather(g) {
  fill(g, [
    [0, '#8a4a28'],
    [1, '#5a2c16'],
  ]);
  const n = 4;
  const w = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = i * w + (j % 2 ? w / 2 : 0);
      const y = j * w;
      const grad = g.createRadialGradient(x + w / 2 - 6, y + w / 2 - 6, 2, x + w / 2, y + w / 2, w * 0.7);
      grad.addColorStop(0, 'rgba(255,200,150,0.35)');
      grad.addColorStop(1, 'rgba(0,0,0,0.3)');
      g.fillStyle = grad;
      g.fillRect(x, y, w, w);
      g.fillStyle = '#2a140a';
      g.beginPath();
      g.arc(x, y, 3.5, 0, TAU);
      g.fill();
    }
  }
}

/**
 * Loose hay.
 * @param {!CanvasRenderingContext2D} g
 */
function hay(g) {
  fill(g, [
    [0, '#e8c860'],
    [1, '#b08a30'],
  ]);
  wrap(g, 31, r => {
    strokes(g, r, 400, 26, 2, 0.3, 1.2, ['#fff0a0', '#c89a38', '#8a6a20', '#f0d070'], 0.6);
  });
}

/**
 * Blackened iron with heat colours, for smoke stacks.
 * @param {!CanvasRenderingContext2D} g
 */
function soot(g) {
  fill(g, [
    [0, '#2a2624'],
    [0.3, '#4a4440'],
    [0.6, '#24201e'],
    [1, '#141210'],
  ]);
  wrap(g, 71, r => {
    dabs(g, r, 20, 6, 16, ['#5a4a6a', '#3a3040', '#6a4a30'], 0.25);
    strokes(g, r, 60, 30, 2, Math.PI / 2, 0.2, ['#0a0808', '#6a6460'], 0.3);
  });
  for (const y of [10, S - 10]) {
    g.fillStyle = '#5a5654';
    g.fillRect(0, y - 4, S, 8);
    for (let x = 10; x < S; x += 22) {
      rivet(g, x, y, 3, '#6a6664');
    }
  }
}

/**
 * An enamel plate with a riveted rim and painted letters. A wide plate is
 * painted squeezed, to be stretched back over a board that much wider than
 * high.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} ground
 * @param {string} ink
 * @param {!Array<string>} lines
 * @param {number=} aspect Width over height of the board it goes on.
 */
function plate(g, ground, ink, lines, aspect = 1) {
  const W = S * aspect;
  g.save();
  g.scale(1 / aspect, 1);
  g.fillStyle = '#3a2c1c';
  g.fillRect(0, 0, W, S);
  g.fillStyle = ground;
  g.fillRect(8, 8, W - 16, S - 16);
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, 'rgba(255,255,255,0.25)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = grad;
  g.fillRect(8, 8, W - 16, S - 16);
  g.strokeStyle = '#e8c060';
  g.lineWidth = 5;
  g.strokeRect(16, 16, W - 32, S - 32);
  for (const [x, y] of [
    [22, 22],
    [W - 22, 22],
    [22, S - 22],
    [W - 22, S - 22],
  ]) {
    rivet(g, x, y, 5, '#d8b050');
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const sizes = lines.length === 1 ? [aspect > 1 ? 120 : 64] : [34, 70];
  lines.forEach((t, i) => {
    let size = sizes[i];
    g.font = `bold ${size}px Cinzel, Georgia, serif`;
    while (g.measureText(t).width > W - 50 && size > 10) {
      size -= 2;
      g.font = `bold ${size}px Cinzel, Georgia, serif`;
    }
    const y = lines.length === 1 ? S * 0.54 : i === 0 ? S * 0.32 : S * 0.62;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillText(t, W / 2 + 3, y + 4);
    g.fillStyle = ink;
    g.fillText(t, W / 2, y);
  });
  g.restore();
}

/**
 * A glowing lamp glass in a brass ring.
 * @param {!CanvasRenderingContext2D} g
 */
function lamp(g) {
  const c = S / 2;
  g.fillStyle = '#8a6420';
  g.fillRect(0, 0, S, S);
  const grad = g.createRadialGradient(c - 20, c - 20, 4, c, c, c * 0.8);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.3, '#fff2b0');
  grad.addColorStop(1, '#e09020');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c * 0.8, 0, TAU);
  g.fill();
  g.lineWidth = c * 0.16;
  g.strokeStyle = '#f0d070';
  g.beginPath();
  g.arc(c, c, c * 0.88, 0, TAU);
  g.stroke();
}

/**
 * Plain canvas cloth, stitched.
 * @param {!CanvasRenderingContext2D} g
 */
function canvasCloth(g) {
  fill(g, [
    [0, '#f0e8d4'],
    [1, '#c8bca0'],
  ]);
  wrap(g, 81, r => {
    strokes(g, r, 200, 20, 1, 0, 0.05, ['#a89a80', '#ffffff'], 0.25);
    strokes(g, r, 200, 20, 1, Math.PI / 2, 0.05, ['#a89a80', '#ffffff'], 0.2);
    dabs(g, r, 10, 8, 20, ['#8a7a60'], 0.15);
  });
  g.setLineDash([8, 6]);
  g.strokeStyle = '#6a5a40';
  g.lineWidth = 2;
  for (const x of [6, S / 2]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, S);
    g.stroke();
  }
  g.setLineDash([]);
}

/**
 * The round front of a boiler: a riveted door with a handle and a gauge.
 * @param {!CanvasRenderingContext2D} g
 */
function boilerDoor(g) {
  const c = S / 2;
  g.fillStyle = '#26221e';
  g.fillRect(0, 0, S, S);
  const grad = g.createRadialGradient(c - 30, c - 30, 10, c, c, c);
  grad.addColorStop(0, '#6a6660');
  grad.addColorStop(1, '#24201c');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c * 0.98, 0, TAU);
  g.fill();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    rivet(g, c + Math.cos(a) * c * 0.88, c + Math.sin(a) * c * 0.88, 4, '#8a8680');
  }
  // the door
  g.fillStyle = '#3a3632';
  g.beginPath();
  g.arc(c, c + 6, c * 0.55, 0, TAU);
  g.fill();
  g.strokeStyle = '#e8c060';
  g.lineWidth = 5;
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    rivet(g, c + Math.cos(a) * c * 0.48, c + 6 + Math.sin(a) * c * 0.48, 3.5, '#c8a050');
  }
  // handle
  g.fillStyle = '#e8c060';
  g.fillRect(c - 30, c + 2, 60, 9);
  // gauge
  g.fillStyle = '#f8f0d8';
  g.beginPath();
  g.arc(c, c - c * 0.6, 14, 0, TAU);
  g.fill();
  g.strokeStyle = '#c00';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(c, c - c * 0.6);
  g.lineTo(c + 9, c - c * 0.6 - 7);
  g.stroke();
}

/**
 * A rolled canvas hose.
 * @param {!CanvasRenderingContext2D} g
 */
function hose(g) {
  const n = 6;
  const w = S / n;
  for (let i = 0; i < n; i++) {
    const grad = g.createLinearGradient(i * w, 0, (i + 1) * w, 0);
    grad.addColorStop(0, '#5a4028');
    grad.addColorStop(0.4, '#e8d0a0');
    grad.addColorStop(1, '#7a5a38');
    g.fillStyle = grad;
    g.fillRect(i * w, 0, w, S);
  }
}

/**
 * Burlap sacks in a stack, seen from the side.
 * @param {!CanvasRenderingContext2D} g
 */
function sacks(g) {
  fill(g, [
    [0, '#d0b888'],
    [1, '#9a8458'],
  ]);
  wrap(g, 91, r => {
    strokes(g, r, 300, 10, 1, 0, 0.1, ['#6a5430', '#f0dcb0'], 0.3);
    strokes(g, r, 300, 10, 1, Math.PI / 2, 0.1, ['#6a5430', '#f0dcb0'], 0.25);
  });
  for (let y = 0; y < S; y += S / 2) {
    for (let x = (y ? S / 4 : 0) - S / 2; x < S; x += S / 2) {
      const grad = g.createRadialGradient(x + S / 4, y + S / 6, 10, x + S / 4, y + S / 4, S / 3);
      grad.addColorStop(0, 'rgba(255,240,200,0.3)');
      grad.addColorStop(1, 'rgba(40,25,10,0.55)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x + S / 4, y + S / 4, S / 4 - 3, S / 4 - 6, 0, 0, TAU);
      g.fill();
    }
  }
}

/**
 * Gravel and sand.
 * @param {!CanvasRenderingContext2D} g
 */
function gravel(g) {
  fill(g, [
    [0, '#b0a088'],
    [1, '#8a7a64'],
  ]);
  wrap(g, 101, r => {
    dabs(g, r, 300, 2, 6, ['#d8ccb4', '#6a5e50', '#a89878', '#c8b898', '#5a5048'], 0.8);
  });
}

/**
 * Wet grey concrete with splashes.
 * @param {!CanvasRenderingContext2D} g
 */
function concrete(g) {
  fill(g, [
    [0, '#a8a49c'],
    [1, '#7a766e'],
  ]);
  wrap(g, 111, r => {
    dabs(g, r, 60, 4, 14, ['#c8c4bc', '#6a665e', '#8a8680'], 0.5);
    dabs(g, r, 100, 1, 2.5, ['#4a4640', '#e0dcd4'], 0.6);
  });
}

/**
 * A brass cog, for hub caps and the drum's ring gear.
 * @param {!CanvasRenderingContext2D} g
 */
function cog(g) {
  const c = S / 2;
  g.fillStyle = '#4a3010';
  g.fillRect(0, 0, S, S);
  const grad = g.createRadialGradient(c - 30, c - 30, 10, c, c, c);
  grad.addColorStop(0, '#fff0b0');
  grad.addColorStop(0.5, '#d0a040');
  grad.addColorStop(1, '#6a4410');
  g.fillStyle = grad;
  g.beginPath();
  const teeth = 12;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? c * 0.8 : c * 0.98;
    g.lineTo(c + Math.cos(a - 0.1) * rr, c + Math.sin(a - 0.1) * rr);
    g.lineTo(c + Math.cos(a + 0.1) * rr, c + Math.sin(a + 0.1) * rr);
  }
  g.fill();
  g.fillStyle = 'rgba(60,40,10,0.7)';
  g.beginPath();
  g.arc(c, c, c * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, c * 0.3, 0, TAU);
  g.fill();
  rivet(g, c, c, 10, '#e8c060');
}

/**
 * Paints one tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} t
 */
function paint(g, t) {
  switch (t) {
    case T.PAINT:
      return paintPlates(g);
    case T.IRON:
      return iron(g);
    case T.BRASS:
      return brass(g);
    case T.PLANKS:
      return planks(g);
    case T.WHEEL:
      return wheel(g);
    case T.TREAD:
      return tread(g);
    case T.DRUM:
      return drum(g);
    case T.GRILLE:
      return grille(g);
    case T.LEATHER:
      return leather(g);
    case T.HAY:
      return hay(g);
    case T.SOOT:
      return soot(g);
    case T.SIGN_R:
      return plate(g, '#24449a', '#f4ecd8', ['Röckelein', 'Baustoffwerk']);
    case T.SIGN_F:
      return plate(g, '#b01a14', '#f8d870', ['Feuerwehr', 'Wachenroth']);
    case T.LAMP:
      return lamp(g);
    case T.CANVAS:
      return canvasCloth(g);
    case T.BOILER:
      return boilerDoor(g);
    case T.HOSE:
      return hose(g);
    case T.SACK:
      return sacks(g);
    case T.GRAVEL:
      return gravel(g);
    case T.CONCRETE:
      return concrete(g);
    case T.SIGN_L:
      return plate(g, '#2a6a30', '#f4ecd8', ['Lagerhaus', 'Grönert']);
    case T.COG:
      return cog(g);
    case T.CLEATS:
      return cleats(g);
    case T.SIGN_G:
      return plate(g, '#d0a020', '#2a1a0a', ['Bau', 'Gumbrecht']);
    case T.SIGN_B:
      return plate(g, '#6a1a40', '#f4ecd8', ['Getränke', 'Braun']);
    case T.BOARD_R:
      return plate(g, '#24449a', '#f4ecd8', ['RÖCKELEIN'], 4);
    case T.BOARD_F:
      return plate(g, '#b01a14', '#f8d870', ['FEUERWEHR'], 4);
  }
}

/**
 * Paints the whole atlas.
 * @return {!HTMLCanvasElement}
 */
export function atlas() {
  const out = canvas(GRID * CELL);
  const o = out.getContext('2d');
  const tile = canvas(S);
  const g = tile.getContext('2d');
  for (let t = 0; t < REP.length; t++) {
    g.save();
    g.clearRect(0, 0, S, S);
    paint(g, t);
    g.restore();
    const x = (t % GRID) * CELL;
    const y = Math.floor(t / GRID) * CELL;
    o.save();
    o.beginPath();
    o.rect(x, y, CELL, CELL);
    o.clip();
    for (const dx of [-S, 0, S]) {
      for (const dy of [-S, 0, S]) {
        o.drawImage(tile, x + PAD + dx, y + PAD + dy);
      }
    }
    o.restore();
  }
  return out;
}
