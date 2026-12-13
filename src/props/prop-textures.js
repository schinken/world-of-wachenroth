/**
 * @fileoverview The painted texture atlas of the props: wood, bark, iron,
 * hide, cloth, rope, straw, rock, bone and a few pictures (a crate side, a
 * totem face, a drum head, a shield, a banner), all drawn on canvases in
 * code in a warm, hand-painted style.
 *
 * The atlas is a grid of 8 x 8 cells of 256 px. Each cell holds a 224 px
 * picture with a 16 px border of its own wrapped edges, so the material can
 * repeat a cell with fract() and still filter cleanly.
 */

import {rng} from '../world-math.js';

export const GRID = 8;
export const CELL = 256;
export const PAD = 16;
const S = CELL - 2 * PAD;
const TAU = Math.PI * 2;

// Tile numbers. Most tiles repeat; the pictures map once onto a face.
export const T = {
  BOARD: 0,
  PLANKS: 1,
  BARK: 2,
  RINGS: 3,
  IRON: 4,
  HIDE: 5,
  HIDE_PAINT: 6,
  CLOTH: 7,
  AWNING: 8,
  ROPE: 9,
  STRAW: 10,
  ROCK: 11,
  STONE: 12,
  BONE: 13,
  BURLAP: 14,
  STAVES: 15,
  CRATE: 16,
  LEATHER: 17,
  RED_WOOD: 18,
  FUR: 19,
  TOTEM: 20,
  DRUM: 21,
  SHIELD: 22,
  SIGN: 23,
  MEAT: 24,
  MUSHROOM: 25,
  BANNER: 26,
  GREY_WOOD: 27,
  BRASS: 28,
  MASONRY: 29,
  ASH: 30,
  AWNING_BLUE: 31,
  HIDE_DARK: 32,
  SKULL: 33,
  SPIRE: 34,
  MOSS: 35,
  TOTEM_B: 36,
  POST: 37,
  PALE: 38,
  RED_HIDE: 39,
  TUSK: 40,
  CANVAS: 41,
  LINEN: 42,
  HAY_END: 43,
  APPLES: 44,
  FLOWERS: 45,
  PUMPKIN: 46,
  GRAIN: 47,
  SIGNS: 48,
  MARTERL: 49,
  MILESTONE: 50,
  ROOF_RED: 51,
  PLASTER: 52,
  OUTHOUSE: 53,
  PENNANT: 54,
  LOG_ENDS: 55,
  SANDSTONE: 56,
  WATER: 57,
  WHEEL: 58,
  DRYSTONE: 59,
  NAMES_A: 60,
  NAMES_B: 61,
  LEAVES: 62,
  KEG: 63,
};

// The shop names on NAMES_A and NAMES_B, four boards to a tile, top down.
export const NAMES = [
  'Metzgerei Braun',
  'Wachenröther Bäck',
  'Gasthaus Grüner Baum',
  'Schwarzer Adler',
  'Edeka Claudia',
  "Mara's Marktschänke",
  'Schwallclub',
  'Wachenroth',
];

// Metres one repeat of a tile covers, by tile number.
export const REP = [
  1.2, 1.6, 1.2, 1, 0.8, 2, 2.4, 1.6, 2.4, 0.4, 1, 2.5, 2.5, 0.8, 1, 1.2, 1, 1, 1.2, 1, 1, 1, 1, 1, 0.5, 1, 1, 1.2, 0.5, 2, 2, 2.4, 2, 1, 6,
  1.5, 1, 1, 1.2, 1.6, 1,
  // the village tiles from CANVAS on
  1.6, 1, 1, 0.6, 0.8, 1, 0.6, 1, 1, 1, 1.4, 2, 1, 1, 1, 1.6, 1.5, 1, 1.6, 1, 1, 0.8, 1,
];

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
 * @param {number=} sy Squash of the dabs along y.
 */
function dabs(g, r, n, r0, r1, colors, alpha, sy = 1) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.ellipse(r() * S, r() * S, r0 + r() * (r1 - r0), (r0 + r() * (r1 - r0)) * sy, 0, 0, TAU);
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
 * @param {number} spread Random spread of the angle.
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
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * Wavy wood grain lines running down a board, periodic over the tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} x0
 * @param {number} x1
 * @param {string} dark
 * @param {string} light
 * @param {number} n
 */
function grain(g, r, x0, x1, dark, light, n) {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const k = 1 + ((r() * 3) | 0);
    const amp = 1 + r() * 3;
    const ph = r() * TAU;
    g.strokeStyle = r() < 0.6 ? dark : light;
    g.globalAlpha = 0.18 + r() * 0.3;
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    for (let y = 0; y <= S; y += 4) {
      const px = x + Math.sin((y / S) * TAU * k + ph) * amp;
      if (y) {
        g.lineTo(px, y);
      } else {
        g.moveTo(px, y);
      }
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * A knot in a board: dark rings around a centre.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} s
 * @param {string} dark
 */
function knot(g, x, y, s, dark) {
  g.strokeStyle = dark;
  for (let k = 3; k > 0; k--) {
    g.globalAlpha = 0.25 + 0.15 * (3 - k);
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(x, y, s * k * 0.5, s * k * 1.3, 0, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 0.8;
  g.fillStyle = dark;
  g.beginPath();
  g.ellipse(x, y, s * 0.45, s * 0.9, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
}

/**
 * Boards side by side with painted bevels, grain, knots and joints.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {number} n Boards across the tile.
 * @param {!Array<string>} tones Base colours to pick from.
 * @param {string} dark
 * @param {string} light
 * @param {number} gap Width of the dark gap between boards.
 */
function boards(g, seed, n, tones, dark, light, gap) {
  const r0 = rng(seed);
  const w = S / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = tones[(r0() * tones.length) | 0];
    g.fillRect(i * w, 0, w, S);
  }
  wrap(g, seed + 1, r => {
    for (let i = 0; i < n; i++) {
      const x0 = i * w;
      grain(g, r, x0 + gap, x0 + w - gap, dark, light, 9 + w / 4);
      // light down the left of each board, shade down the right
      const grad = g.createLinearGradient(x0, 0, x0 + w, 0);
      grad.addColorStop(0, 'rgba(255,230,180,0.28)');
      grad.addColorStop(0.18, 'rgba(255,230,180,0)');
      grad.addColorStop(0.75, 'rgba(40,20,5,0)');
      grad.addColorStop(1, 'rgba(40,20,5,0.4)');
      g.fillStyle = grad;
      g.fillRect(x0, 0, w, S);
      if (r() < 0.55) {
        knot(g, x0 + w * (0.3 + r() * 0.4), r() * S, 2 + r() * 2.5, dark);
      }
      // a joint where two boards meet end to end
      const jy = r() * S;
      g.fillStyle = dark;
      g.globalAlpha = 0.85;
      g.fillRect(x0, jy, w, 2.5);
      g.fillStyle = light;
      g.globalAlpha = 0.4;
      g.fillRect(x0, jy + 2.5, w, 1.5);
      // nails by the joint
      g.globalAlpha = 1;
      for (const nx of [0.28, 0.72]) {
        g.fillStyle = '#2a2420';
        g.beginPath();
        g.arc(x0 + w * nx, jy + 7, 2.2, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(200,200,210,0.7)';
        g.beginPath();
        g.arc(x0 + w * nx - 0.6, jy + 6.4, 0.9, 0, TAU);
        g.fill();
      }
    }
  });
  for (let i = 0; i <= n; i++) {
    g.fillStyle = dark;
    g.fillRect(i * w - gap / 2, 0, gap, S);
    g.fillRect(i * w - gap / 2 + S, 0, gap, S);
  }
}

/**
 * One long board with strong grain and no gaps, for beams and posts.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {string} base
 * @param {string} dark
 * @param {string} light
 */
function board(g, seed, base, dark, light) {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  wrap(g, seed, r => {
    dabs(g, r, 40, 6, 16, [dark, light], 0.08, 4);
    grain(g, r, 0, S, dark, light, 70);
    for (let i = 0; i < 2; i++) {
      knot(g, r() * S, r() * S, 2.5 + r() * 2, dark);
    }
    strokes(g, r, 30, 10, 1.2, Math.PI / 2, 0.1, ['rgba(255,240,200,0.6)'], 0.25);
  });
}

/**
 * Rough bark in long cracked plates.
 * @param {!CanvasRenderingContext2D} g
 */
function bark(g) {
  g.fillStyle = '#4e3420';
  g.fillRect(0, 0, S, S);
  wrap(g, 41, r => {
    for (let i = 0; i < 46; i++) {
      const x = r() * S;
      const y = r() * S;
      const w = 9 + r() * 14;
      const h = 30 + r() * 60;
      const c = ['#8a6440', '#7a5636', '#9a7048', '#6e4c30'][(r() * 4) | 0];
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + w * 0.5, y - h * 0.1);
      g.lineTo(x + w, y + h * 0.15);
      g.lineTo(x + w * 0.9, y + h);
      g.lineTo(x + w * 0.4, y + h * 1.1);
      g.lineTo(x - w * 0.1, y + h * 0.8);
      g.closePath();
      g.fill();
      // a highlight down the left of the plate
      g.strokeStyle = 'rgba(220,180,130,0.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 1, y + 2);
      g.lineTo(x, y + h * 0.75);
      g.stroke();
    }
    strokes(g, r, 120, 14, 1.2, Math.PI / 2, 0.3, ['#3a2416', '#b08a60'], 0.35);
    dabs(g, r, 30, 2, 6, ['#5a6a2a', '#6a7a32'], 0.35);
  });
}

/**
 * The cut end of a log: rings, cracks and a rim of bark. Not tiled.
 * @param {!CanvasRenderingContext2D} g
 */
function rings(g) {
  const r = rng(43);
  const c = S / 2;
  g.fillStyle = '#3e2818';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#c89a62';
  g.beginPath();
  g.arc(c, c, S * 0.46, 0, TAU);
  g.fill();
  for (let k = 1; k < 12; k++) {
    g.strokeStyle = k % 2 ? 'rgba(120,76,40,0.55)' : 'rgba(150,100,56,0.35)';
    g.lineWidth = 2 + r() * 2;
    g.beginPath();
    g.ellipse(c + r() * 2, c + r() * 2, k * S * 0.038, k * S * 0.036, r(), 0, TAU);
    g.stroke();
  }
  g.strokeStyle = 'rgba(60,34,16,0.8)';
  g.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const a = r() * TAU;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * S * 0.05, c + Math.sin(a) * S * 0.05);
    g.lineTo(c + Math.cos(a + 0.1) * S * (0.2 + r() * 0.24), c + Math.sin(a + 0.1) * S * (0.2 + r() * 0.24));
    g.stroke();
  }
  g.fillStyle = 'rgba(255,230,180,0.25)';
  g.beginPath();
  g.arc(c - S * 0.1, c - S * 0.1, S * 0.25, 0, TAU);
  g.fill();
}

/**
 * Dark iron with brushed streaks, painted highlights, rivets and rust.
 * @param {!CanvasRenderingContext2D} g
 */
function iron(g) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#6a6e78');
  grad.addColorStop(0.25, '#9aa0aa');
  grad.addColorStop(0.45, '#4e525c');
  grad.addColorStop(1, '#2c2e34');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  wrap(g, 47, r => {
    strokes(g, r, 160, 30, 1.5, 0, 0.08, ['#2a2c30', '#8a909a', '#5a5e66'], 0.3);
    dabs(g, r, 14, 4, 12, ['#7a4a2a', '#8a5a32', '#6a3a20'], 0.35);
    strokes(g, r, 18, 26, 2.5, 0, 0.1, ['#dfe6f0'], 0.5);
  });
  // rivets along the top and bottom edge
  for (const y of [14, S - 14]) {
    for (let x = 14; x < S; x += 28) {
      g.fillStyle = '#1e1f24';
      g.beginPath();
      g.arc(x, y + 1.5, 6, 0, TAU);
      g.fill();
      g.fillStyle = '#7a808a';
      g.beginPath();
      g.arc(x, y, 5, 0, TAU);
      g.fill();
      g.fillStyle = '#e8eef8';
      g.beginPath();
      g.arc(x - 1.6, y - 1.6, 1.8, 0, TAU);
      g.fill();
    }
  }
}

/**
 * Tanned hide: mottled, with darker patches sewn on with thick stitches.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {string} base
 * @param {!Array<string>} mottle
 * @param {string} seam
 */
function hide(g, seed, base, mottle, seam) {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  wrap(g, seed, r => {
    dabs(g, r, 160, 4, 18, mottle, 0.16);
    strokes(g, r, 60, 18, 1, 0, TAU, ['rgba(60,30,10,0.5)'], 0.2);
    // patches
    for (let i = 0; i < 3; i++) {
      const x = r() * S;
      const y = r() * S;
      const w = 30 + r() * 40;
      const h = 26 + r() * 36;
      const pts = [];
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU;
        pts.push([x + Math.cos(a) * w * (0.4 + r() * 0.15), y + Math.sin(a) * h * (0.4 + r() * 0.15)]);
      }
      g.fillStyle = mottle[(r() * mottle.length) | 0];
      g.globalAlpha = 0.5;
      g.beginPath();
      pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(40,20,8,0.5)';
      g.lineWidth = 2;
      g.stroke();
      stitches(g, pts, seam);
    }
    // a long seam across the tile
    const y = r() * S;
    const pts = [];
    for (let x = -10; x <= S + 10; x += 20) {
      pts.push([x, y + Math.sin(x / 30) * 4]);
    }
    stitches(g, pts, seam, true);
  });
}

/**
 * Cross stitches along a line of points.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<!Array<number>>} pts
 * @param {string} color
 * @param {boolean=} open
 */
function stitches(g, pts, color, open = false) {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.lineCap = 'round';
  const n = open ? pts.length - 1 : pts.length;
  for (let k = 0; k < n; k++) {
    const [ax, ay] = pts[k];
    const [bx, by] = pts[(k + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let t = 0; t < len; t += 7) {
      const x = ax + ((bx - ax) * t) / len;
      const y = ay + ((by - ay) * t) / len;
      g.beginPath();
      g.moveTo(x - nx * 4, y - ny * 4);
      g.lineTo(x + nx * 4 + ((bx - ax) / len) * 3, y + ny * 4 + ((by - ay) / len) * 3);
      g.stroke();
    }
  }
}

/**
 * Hide with a painted band of zigzags, dots and stripes.
 * @param {!CanvasRenderingContext2D} g
 */
function hidePaint(g) {
  hide(g, 53, '#e2cda2', ['#cdb284', '#efdcb4', '#d4bc90', '#b89a6a'], '#5a3a1a');
  const y = S * 0.55;
  g.fillStyle = 'rgba(30,18,10,0.85)';
  g.fillRect(0, y - 30, S, 6);
  g.fillRect(0, y + 30, S, 6);
  g.fillStyle = 'rgba(150,28,20,0.9)';
  g.fillRect(0, y - 22, S, 50);
  g.fillStyle = 'rgba(30,18,10,0.85)';
  g.beginPath();
  const n = 7;
  for (let k = 0; k <= n; k++) {
    const x = (k / n) * S;
    g.lineTo(x, y - 18);
    g.lineTo(x + S / n / 2, y + 22);
  }
  g.lineTo(S, y - 18);
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(30,18,10,0.85)';
  g.stroke();
  g.fillStyle = 'rgba(236,224,196,0.9)';
  for (let k = 0; k < n; k++) {
    g.beginPath();
    g.arc((k / n) * S + S / n / 2, y - 6, 4, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(30,18,10,0.85)';
  for (let k = 0; k < n * 2; k++) {
    g.beginPath();
    g.arc((k / n / 2) * S + 8, y - 44, 3, 0, TAU);
    g.fill();
  }
  // weather it
  wrap(g, 54, r => dabs(g, r, 60, 3, 10, ['#e2cda2', '#cdb284'], 0.25));
}

/**
 * Woven cloth with soft vertical folds.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} base
 * @param {string} dark
 * @param {string} light
 */
function cloth(g, base, dark, light) {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let k = 0; k < 4; k++) {
    const grad = g.createLinearGradient((k * S) / 4, 0, ((k + 1) * S) / 4, 0);
    grad.addColorStop(0, dark);
    grad.addColorStop(0.45, light);
    grad.addColorStop(1, dark);
    g.globalAlpha = 0.35;
    g.fillStyle = grad;
    g.fillRect((k * S) / 4, 0, S / 4, S);
  }
  g.globalAlpha = 0.12;
  g.fillStyle = '#000';
  for (let i = 0; i < S; i += 3) {
    g.fillRect(0, i, S, 1);
    g.fillRect(i, 0, 1, S);
  }
  g.globalAlpha = 1;
  wrap(g, 59, r => dabs(g, r, 40, 6, 20, [dark, light], 0.1));
}

/**
 * Wide stripes of awning cloth.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} a
 * @param {string} b
 */
function awning(g, a, b) {
  for (let k = 0; k < 4; k++) {
    g.fillStyle = k % 2 ? b : a;
    g.fillRect((k * S) / 4, 0, S / 4, S);
  }
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, 'rgba(255,255,255,0.15)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  wrap(g, 61, r => {
    strokes(g, r, 50, 40, 3, Math.PI / 2, 0.2, ['rgba(0,0,0,0.5)', 'rgba(255,255,255,0.5)'], 0.12);
    dabs(g, r, 30, 4, 14, ['#6a4a2a'], 0.12);
  });
  g.globalAlpha = 0.1;
  g.fillStyle = '#000';
  for (let i = 0; i < S; i += 3) {
    g.fillRect(0, i, S, 1);
  }
  g.globalAlpha = 1;
}

/**
 * Twisted rope: diagonal strands with light and shade.
 * @param {!CanvasRenderingContext2D} g
 */
function rope(g) {
  g.fillStyle = '#6a4e2a';
  g.fillRect(0, 0, S, S);
  const n = 7;
  const step = S / n;
  for (let k = -n; k < 2 * n; k++) {
    const grad = g.createLinearGradient(0, k * step, step * 0.5, k * step + step);
    grad.addColorStop(0, '#5a3e1e');
    grad.addColorStop(0.4, '#d8b478');
    grad.addColorStop(1, '#4a3418');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, k * step);
    g.lineTo(S, k * step + S * 0.7);
    g.lineTo(S, k * step + S * 0.7 + step * 0.85);
    g.lineTo(0, k * step + step * 0.85);
    g.closePath();
    g.fill();
  }
  wrap(g, 67, r => strokes(g, r, 200, 8, 0.8, 0.6, 0.3, ['#3a2410', '#f0d8a0'], 0.35));
}

/**
 * Straw: many thin golden stalks.
 * @param {!CanvasRenderingContext2D} g
 */
function straw(g) {
  g.fillStyle = '#9a7428';
  g.fillRect(0, 0, S, S);
  wrap(g, 71, r => {
    strokes(g, r, 500, 40, 2.2, Math.PI / 2, 0.5, ['#c89a3a', '#e0bc5a', '#a87e30', '#f0d880', '#7a5a20'], 0.75);
    strokes(g, r, 120, 30, 1, Math.PI / 2, 0.8, ['#fff0b0'], 0.5);
  });
}

/**
 * Layered rock: strata, cracks, lit tops and dark undersides.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {!Array<string>} bands
 * @param {string} crack
 * @param {string} light
 */
function rock(g, seed, bands, crack, light) {
  const r0 = rng(seed);
  let y = 0;
  while (y < S) {
    const h = 14 + r0() * 30;
    g.fillStyle = bands[(r0() * bands.length) | 0];
    g.fillRect(0, y, S, Math.min(h, S - y));
    y += h;
  }
  wrap(g, seed + 1, r => {
    dabs(g, r, 120, 4, 16, bands, 0.35, 0.5);
    // ledges: a light top edge and a dark shadow under each
    for (let i = 0; i < 9; i++) {
      const ly = r() * S;
      const lx = r() * S;
      const lw = 40 + r() * 100;
      g.strokeStyle = light;
      g.globalAlpha = 0.5;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(lx, ly);
      g.bezierCurveTo(lx + lw / 3, ly - 3, lx + (2 * lw) / 3, ly + 3, lx + lw, ly);
      g.stroke();
      g.strokeStyle = crack;
      g.globalAlpha = 0.6;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(lx, ly + 3);
      g.bezierCurveTo(lx + lw / 3, ly, lx + (2 * lw) / 3, ly + 6, lx + lw, ly + 3);
      g.stroke();
    }
    // cracks
    g.globalAlpha = 0.55;
    g.strokeStyle = crack;
    g.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      let x = r() * S;
      let cy = r() * S;
      g.beginPath();
      g.moveTo(x, cy);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 14;
        cy += 5 + r() * 9;
        g.lineTo(x, cy);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

/**
 * Old bone: ivory with fibres, stains and fine cracks.
 * @param {!CanvasRenderingContext2D} g
 */
function bone(g) {
  g.fillStyle = '#f0dcae';
  g.fillRect(0, 0, S, S);
  wrap(g, 73, r => {
    dabs(g, r, 80, 6, 22, ['#d8bc84', '#fbefd4', '#c8a870', '#e4c890'], 0.3, 2.5);
    strokes(g, r, 120, 26, 1, Math.PI / 2, 0.15, ['#a88e64', '#fffaf0'], 0.3);
    dabs(g, r, 10, 4, 12, ['#8a7048'], 0.25);
  });
}

/**
 * Coarse burlap: a woven grid with lumps and folds.
 * @param {!CanvasRenderingContext2D} g
 */
function burlap(g) {
  g.fillStyle = '#b89462';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 4) {
    g.fillStyle = 'rgba(80,56,28,0.25)';
    g.fillRect(0, i, S, 1.5);
    g.fillRect(i, 0, 1.5, S);
    g.fillStyle = 'rgba(255,240,200,0.12)';
    g.fillRect(0, i + 2, S, 1);
  }
  wrap(g, 79, r => {
    dabs(g, r, 50, 8, 26, ['#8a6a40', '#d0b080'], 0.15);
    strokes(g, r, 30, 50, 3, 0.4, 1, ['rgba(70,46,20,0.6)'], 0.2);
  });
}

/**
 * Barrel staves with wide grain and dark seams.
 * @param {!CanvasRenderingContext2D} g
 */
function staves(g) {
  boards(g, 83, 7, ['#8a5a30', '#9a6638', '#7e522c', '#a06e40'], '#3e2412', '#d8a868', 3);
}

/**
 * The side of a crate: a frame, boards inside and a diagonal brace.
 * @param {!CanvasRenderingContext2D} g
 */
function crate(g) {
  boards(g, 89, 4, ['#9a6a3a', '#8a5c32', '#a87644'], '#3e2412', '#e0b070', 3);
  const f = 30;
  g.save();
  g.beginPath();
  g.rect(0, 0, S, S);
  g.rect(f, f, S - 2 * f, S - 2 * f);
  g.clip('evenodd');
  board(g, 90, '#b07c48', '#5a3418', '#e8c088');
  g.restore();
  // brace from corner to corner
  g.save();
  g.translate(S / 2, S / 2);
  g.rotate(-Math.PI / 4);
  g.beginPath();
  g.rect(-S * 0.6, -f / 2, S * 1.2, f);
  g.clip();
  g.fillStyle = '#b07c48';
  g.fillRect(-S, -f, 2 * S, 2 * f);
  g.strokeStyle = 'rgba(90,52,24,0.5)';
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.moveTo(-S, k * 4);
    g.lineTo(S, k * 4 + 2);
    g.stroke();
  }
  g.restore();
  // shading lines around the frame
  g.strokeStyle = '#3e2412';
  g.lineWidth = 3;
  g.strokeRect(f, f, S - 2 * f, S - 2 * f);
  g.strokeRect(1.5, 1.5, S - 3, S - 3);
  g.strokeStyle = 'rgba(255,220,160,0.5)';
  g.lineWidth = 2;
  g.strokeRect(4, 4, S - 8, S - 8);
  // iron corners with nails
  for (const [x, y] of [
    [0, 0],
    [S - 24, 0],
    [0, S - 24],
    [S - 24, S - 24],
  ]) {
    g.fillStyle = '#3a3c42';
    g.fillRect(x, y, 24, 24);
    g.fillStyle = '#8a909a';
    g.fillRect(x + 2, y + 2, 20, 4);
    g.fillStyle = '#d8dee8';
    g.beginPath();
    g.arc(x + 12, y + 12, 3, 0, TAU);
    g.fill();
  }
}

/**
 * Dark worn leather with scratches.
 * @param {!CanvasRenderingContext2D} g
 */
function leather(g) {
  g.fillStyle = '#5a3620';
  g.fillRect(0, 0, S, S);
  wrap(g, 97, r => {
    dabs(g, r, 120, 4, 16, ['#4a2a18', '#6e4428', '#7a4e30'], 0.3);
    strokes(g, r, 60, 16, 1, 0, TAU, ['#9a6a44'], 0.35);
  });
}

/**
 * Wood painted red, worn through to the grain at the edges.
 * @param {!CanvasRenderingContext2D} g
 */
function redWood(g) {
  board(g, 101, '#7a4a28', '#3e2412', '#b07c48');
  g.globalAlpha = 0.85;
  g.fillStyle = '#b8321e';
  g.fillRect(0, 0, S, S);
  g.globalAlpha = 1;
  wrap(g, 103, r => {
    // chipped paint shows the wood
    dabs(g, r, 26, 3, 10, ['#8a5a32', '#6a4024'], 0.9, 2.5);
    strokes(g, r, 60, 24, 2, Math.PI / 2, 0.1, ['#c0402a', '#6a120c'], 0.35);
  });
}

/**
 * Shaggy brown fur.
 * @param {!CanvasRenderingContext2D} g
 */
function fur(g) {
  g.fillStyle = '#5a3a22';
  g.fillRect(0, 0, S, S);
  wrap(g, 107, r => {
    strokes(g, r, 700, 16, 2.2, Math.PI / 2, 0.9, ['#3a2414', '#7a5434', '#8e6a44', '#4a2e1a', '#a8865a'], 0.6);
  });
}

/**
 * A carved and painted totem face on wood. Not tiled: it sits in the
 * middle of the tile, so it shows once on the front of a pole.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 * @param {string} paint Main paint colour.
 * @param {string} second Second paint colour.
 */
function totem(g, seed, paint, second) {
  board(g, seed, '#8a5a32', '#3e2412', '#c89060');
  const c = S / 2;
  g.lineJoin = 'round';
  // brow ridge
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(c - 70, 54);
  g.quadraticCurveTo(c, 30, c + 70, 54);
  g.lineTo(c + 64, 78);
  g.quadraticCurveTo(c, 60, c - 64, 78);
  g.closePath();
  g.fill();
  g.strokeStyle = '#1e120a';
  g.lineWidth = 4;
  g.stroke();
  // eyes: deep holes with a light ring
  for (const s of [-1, 1]) {
    g.fillStyle = '#f0e4c8';
    g.beginPath();
    g.ellipse(c + s * 34, 96, 22, 14, s * 0.25, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = '#140a04';
    g.beginPath();
    g.ellipse(c + s * 34, 98, 10, 9, 0, 0, TAU);
    g.fill();
    // cheek stripes
    g.fillStyle = second;
    for (let k = 0; k < 3; k++) {
      g.fillRect(c + s * (46 + k * 9) - 3, 118, 6, 26);
    }
  }
  // nose
  g.fillStyle = '#6a4024';
  g.beginPath();
  g.moveTo(c, 92);
  g.lineTo(c + 16, 134);
  g.lineTo(c - 16, 134);
  g.closePath();
  g.fill();
  g.stroke();
  // mouth with teeth and two tusks
  g.fillStyle = '#1e0e06';
  g.beginPath();
  g.moveTo(c - 54, 150);
  g.quadraticCurveTo(c, 210, c + 54, 150);
  g.quadraticCurveTo(c, 172, c - 54, 150);
  g.fill();
  g.fillStyle = '#f0e4c8';
  for (let k = -3; k <= 3; k++) {
    g.beginPath();
    g.moveTo(c + k * 12 - 5, 160 + Math.abs(k) * -2);
    g.lineTo(c + k * 12 + 5, 160 + Math.abs(k) * -2);
    g.lineTo(c + k * 12, 172 - Math.abs(k) * 2);
    g.fill();
  }
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(c + s * 40, 166);
    g.quadraticCurveTo(c + s * 50, 140, c + s * 44, 120);
    g.lineTo(c + s * 34, 160);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // a red band at the bottom
  g.fillStyle = paint;
  g.fillRect(0, S - 24, S, 16);
  g.fillStyle = '#1e120a';
  g.fillRect(0, S - 26, S, 3);
  g.fillRect(0, S - 9, S, 3);
  wrap(g, seed + 5, r => dabs(g, r, 40, 2, 7, ['#8a5a32', '#5a3418'], 0.35));
}

/**
 * A drum head: hide with a painted ring and claw marks. Not tiled.
 * @param {!CanvasRenderingContext2D} g
 */
function drum(g) {
  hide(g, 109, '#d8b07a', ['#c09060', '#e8c490', '#b08050'], '#4a2a10');
  const c = S / 2;
  g.strokeStyle = '#8a1c14';
  g.lineWidth = 12;
  g.beginPath();
  g.arc(c, c, S * 0.36, 0, TAU);
  g.stroke();
  g.strokeStyle = '#1e120a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, S * 0.42, 0, TAU);
  g.stroke();
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    g.beginPath();
    g.moveTo(c + k * 22 - 14, c - 40);
    g.quadraticCurveTo(c + k * 22 + 6, c, c + k * 22 - 6, c + 44);
    g.stroke();
  }
  const grad = g.createRadialGradient(c, c, S * 0.1, c, c, S * 0.5);
  grad.addColorStop(0, 'rgba(255,240,210,0.2)');
  grad.addColorStop(1, 'rgba(60,30,10,0.5)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
}

/**
 * A round wooden shield with an iron rim and a painted boss. Not tiled.
 * @param {!CanvasRenderingContext2D} g
 */
function shield(g) {
  boards(g, 113, 4, ['#8a5a30', '#7a4e2a'], '#2e1a0c', '#c89060', 3);
  const c = S / 2;
  g.fillStyle = '#9a2218';
  g.beginPath();
  g.moveTo(c, 20);
  g.lineTo(c + 40, c);
  g.lineTo(c, S - 20);
  g.lineTo(c - 40, c);
  g.closePath();
  g.globalAlpha = 0.85;
  g.fill();
  g.globalAlpha = 1;
  g.strokeStyle = '#3a3c42';
  g.lineWidth = 22;
  g.beginPath();
  g.arc(c, c, S / 2 - 12, 0, TAU);
  g.stroke();
  g.strokeStyle = '#a8aeb8';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, S / 2 - 18, Math.PI * 1.1, Math.PI * 1.7);
  g.stroke();
  const grad = g.createRadialGradient(c - 8, c - 8, 2, c, c, 30);
  grad.addColorStop(0, '#e8eef8');
  grad.addColorStop(0.4, '#7a808a');
  grad.addColorStop(1, '#2a2c30');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, 28, 0, TAU);
  g.fill();
}

/**
 * A weathered sign board with carved runes.
 * @param {!CanvasRenderingContext2D} g
 */
function sign(g) {
  board(g, 127, '#a87648', '#4a2a14', '#e0b480');
  const r = rng(128);
  g.strokeStyle = '#2a160a';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (let row = 0; row < 2; row++) {
    let x = 26;
    const y = 80 + row * 64;
    while (x < S - 40) {
      g.beginPath();
      g.moveTo(x, y - 18);
      g.lineTo(x + (r() - 0.5) * 10, y + 18);
      if (r() < 0.6) {
        g.moveTo(x, y - 6 + r() * 12);
        g.lineTo(x + 10 + r() * 8, y - 14 + r() * 28);
      }
      g.stroke();
      x += 18 + r() * 12;
    }
  }
}

/**
 * Roast meat: browned with charred stripes and glossy fat.
 * @param {!CanvasRenderingContext2D} g
 */
function meat(g) {
  g.fillStyle = '#7a3a1a';
  g.fillRect(0, 0, S, S);
  wrap(g, 131, r => {
    dabs(g, r, 80, 6, 20, ['#9a4a20', '#6a2a10', '#b06030', '#5a2010'], 0.4);
    strokes(g, r, 14, 60, 7, 0.3, 0.2, ['#2a1008'], 0.6);
    dabs(g, r, 30, 2, 5, ['#ffe0a0'], 0.6);
  });
}

/**
 * A red toadstool cap with white spots.
 * @param {!CanvasRenderingContext2D} g
 */
function mushroom(g) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#d8402a');
  grad.addColorStop(0.7, '#a8201a');
  grad.addColorStop(0.85, '#f0e0c0');
  grad.addColorStop(1, '#e0d0b0');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  wrap(g, 137, r => {
    for (let i = 0; i < 9; i++) {
      const x = r() * S;
      const y = r() * S * 0.6;
      const s = 6 + r() * 10;
      g.fillStyle = '#f8f0e0';
      g.beginPath();
      g.ellipse(x, y, s, s * 0.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(160,140,120,0.5)';
      g.beginPath();
      g.ellipse(x + 1, y + s * 0.4, s * 0.7, s * 0.3, 0, 0, Math.PI);
      g.fill();
    }
  });
}

/**
 * A war banner: red cloth, a dark border and three white claw slashes.
 * Not tiled.
 * @param {!CanvasRenderingContext2D} g
 */
function bannerCloth(g) {
  cloth(g, '#a01e18', '#5a0c08', '#d8402e');
  g.fillStyle = '#1e120a';
  g.fillRect(0, 0, S, 20);
  g.fillRect(0, 0, 14, S);
  g.fillRect(S - 14, 0, 14, S);
  g.fillStyle = '#c89a40';
  g.fillRect(0, 20, S, 5);
  g.fillRect(14, 0, 4, S);
  g.fillRect(S - 18, 0, 4, S);
  const c = S / 2;
  g.fillStyle = '#efe2c4';
  for (let k = -1; k <= 1; k++) {
    g.beginPath();
    g.moveTo(c + k * 30 + 12, 58);
    g.quadraticCurveTo(c + k * 30 + 22, 110, c + k * 30 - 4, 172);
    g.quadraticCurveTo(c + k * 30 + 4, 110, c + k * 30 - 6, 64);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = '#1e120a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, 112, 70, 0, TAU);
  g.stroke();
}

/**
 * Brass with warm highlights.
 * @param {!CanvasRenderingContext2D} g
 */
function brass(g) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#8a6420');
  grad.addColorStop(0.3, '#f0d070');
  grad.addColorStop(0.55, '#a87a28');
  grad.addColorStop(1, '#5a3e12');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  wrap(g, 139, r => strokes(g, r, 80, 30, 2, 0, 0.1, ['#fff4c0', '#4a3010'], 0.25));
}

/**
 * Rough stone blocks in mortar.
 * @param {!CanvasRenderingContext2D} g
 */
function masonry(g) {
  g.fillStyle = '#4a3a30';
  g.fillRect(0, 0, S, S);
  wrap(g, 149, r => {
    const rows = 4;
    const h = S / rows;
    for (let j = 0; j < rows; j++) {
      let x = j % 2 ? -h * 0.6 : 0;
      while (x < S) {
        const w = h * (0.9 + r() * 0.8);
        const c = ['#9a8a78', '#8a7a6a', '#a89482', '#7e6e60', '#9a7e68'][(r() * 5) | 0];
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(x + 3, j * h + 3, w - 6, h - 6, 9);
        g.fill();
        g.fillStyle = 'rgba(255,240,220,0.3)';
        g.fillRect(x + 6, j * h + 5, w - 14, 4);
        g.fillStyle = 'rgba(30,20,10,0.3)';
        g.fillRect(x + 6, j * h + h - 10, w - 12, 5);
        x += w;
      }
    }
    dabs(g, r, 60, 3, 9, ['#5a6a3a', '#6a5a4a', '#b0a090'], 0.25);
  });
}

/**
 * Ash and embers: grey with dark char and orange glints.
 * @param {!CanvasRenderingContext2D} g
 */
function ash(g) {
  g.fillStyle = '#4a4440';
  g.fillRect(0, 0, S, S);
  wrap(g, 151, r => {
    dabs(g, r, 160, 3, 14, ['#2a2624', '#6a625c', '#8a827a', '#1a1614'], 0.4);
    dabs(g, r, 30, 1, 3, ['#ff8a30', '#ffc060'], 0.8);
  });
}

/**
 * A skull's face: big dark sockets on bone. Not tiled.
 * @param {!CanvasRenderingContext2D} g
 */
function skull(g) {
  bone(g);
  const c = S / 2;
  g.fillStyle = '#2a1e12';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(c + s * 44, 96, 30, 26, s * 0.3, 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.moveTo(c - 10, 140);
  g.lineTo(c + 10, 140);
  g.lineTo(c, 168);
  g.closePath();
  g.fill();
  g.strokeStyle = '#6a5434';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(c - 20, 20);
  g.lineTo(c - 6, 50);
  g.lineTo(c - 16, 70);
  g.stroke();
}

/**
 * Painted rock for the tall spires: banded like a mesa.
 * @param {!CanvasRenderingContext2D} g
 */
function spire(g) {
  rock(g, 157, ['#b0643a', '#c47a48', '#9a5232', '#d08a58', '#a85a36', '#c8805a'], '#4a2414', '#f0b888');
}

/**
 * Mossy ground cover for the foot of things.
 * @param {!CanvasRenderingContext2D} g
 */
function moss(g) {
  g.fillStyle = '#4a6a24';
  g.fillRect(0, 0, S, S);
  wrap(g, 163, r => {
    dabs(g, r, 200, 3, 12, ['#3a5a1c', '#5a8030', '#6a8a34', '#2e4a18'], 0.45);
    strokes(g, r, 80, 8, 1.5, -Math.PI / 2, 0.8, ['#8aae4a'], 0.5);
  });
}

/**
 * A post of pale wood painted with two bands and a big X between them.
 * Not tiled: the X shows once on the front of a pole.
 * @param {!CanvasRenderingContext2D} g
 */
function post(g) {
  board(g, 31, '#b49a78', '#5a4630', '#eedcb8');
  const c = S / 2;
  for (const y of [18, S - 44]) {
    g.fillStyle = '#a8301e';
    g.fillRect(0, y, S, 26);
    g.fillStyle = '#2a8a8a';
    g.fillRect(0, y + 9, S, 8);
    g.fillStyle = 'rgba(30,16,8,0.8)';
    g.fillRect(0, y - 3, S, 3);
    g.fillRect(0, y + 26, S, 3);
  }
  g.lineCap = 'round';
  for (const [w, col] of [
    [22, 'rgba(240,226,196,0.9)'],
    [13, '#2a160a'],
  ]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(c - 42, 66);
    g.lineTo(c + 42, S - 70);
    g.moveTo(c + 42, 66);
    g.lineTo(c - 42, S - 70);
    g.stroke();
  }
  wrap(g, 32, r => dabs(g, r, 50, 2, 8, ['#b49a78', '#8a7050'], 0.35));
}

/**
 * Red-orange hide for roofs, in sewn panels with dark seams.
 * @param {!CanvasRenderingContext2D} g
 */
function redHide(g) {
  hide(g, 33, '#b8482a', ['#a03a20', '#c85a34', '#8a3018', '#d0683c'], '#2a1208');
  g.fillStyle = 'rgba(40,16,8,0.6)';
  for (let x = 0; x < S; x += S / 3) {
    g.fillRect(x, 0, 4, S);
  }
}

/**
 * Ivory for great tusks: creamy, banded, darker towards one end.
 * @param {!CanvasRenderingContext2D} g
 */
function tusk(g) {
  g.fillStyle = '#f2e4c4';
  g.fillRect(0, 0, S, S);
  wrap(g, 35, r => {
    dabs(g, r, 60, 8, 24, ['#e6d2a8', '#fff6e2', '#dcc496'], 0.25, 3);
    strokes(g, r, 140, 60, 1.5, Math.PI / 2, 0.06, ['#c8b080', '#ffffff', '#b89c6c'], 0.3);
  });
}

// ------------------------------------------------------------- village

/**
 * Off-white canvas for wagon covers and tarps: seams, folds and stains.
 * @param {!CanvasRenderingContext2D} g
 */
function canvasCloth(g) {
  cloth(g, '#e2d6b8', '#a8987a', '#fff8e6');
  g.fillStyle = 'rgba(90,70,40,0.5)';
  for (const y of [S / 3, (2 * S) / 3]) {
    g.fillRect(0, y, S, 2);
    g.fillStyle = 'rgba(255,250,235,0.5)';
    g.fillRect(0, y + 2, S, 1);
    g.fillStyle = 'rgba(90,70,40,0.5)';
  }
  wrap(g, 201, r => dabs(g, r, 14, 8, 26, ['#8a7048', '#6a5a40'], 0.12));
}

/**
 * Plain white linen to tint: laundry, shirts, ribbons.
 * @param {!CanvasRenderingContext2D} g
 */
function linen(g) {
  cloth(g, '#f4f0e6', '#c8c0b0', '#ffffff');
}

/**
 * The end of a round bale: hay rolled up in a spiral.
 * @param {!CanvasRenderingContext2D} g
 */
function hayEnd(g) {
  g.fillStyle = '#b08a38';
  g.fillRect(0, 0, S, S);
  const c = S / 2;
  const r = rng(203);
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const t = r() * 7 * TAU;
    const rad = (t / (7 * TAU)) * (S / 2 - 4) + (r() - 0.5) * 6;
    const a = t + (r() - 0.5) * 0.4;
    const len = 0.15 + r() * 0.2;
    g.strokeStyle = ['#d8b45a', '#c09840', '#f0d888', '#8a6a28', '#e8c870'][(r() * 5) | 0];
    g.globalAlpha = 0.7;
    g.lineWidth = 1.5 + r() * 2;
    g.beginPath();
    g.arc(c, c, Math.max(1, rad), a, a + len);
    g.stroke();
  }
  // dark gaps between the turns
  g.globalAlpha = 0.35;
  g.strokeStyle = '#4a3410';
  g.lineWidth = 2;
  g.beginPath();
  for (let t = 0; t < 7 * TAU; t += 0.1) {
    const rad = (t / (7 * TAU)) * (S / 2 - 4);
    g.lineTo(c + Math.cos(t) * rad, c + Math.sin(t) * rad);
  }
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * Apples packed tight, red and some green, with a gloss each.
 * @param {!CanvasRenderingContext2D} g
 */
function apples(g) {
  g.fillStyle = '#3a1a0a';
  g.fillRect(0, 0, S, S);
  wrap(g, 207, r => {
    for (let i = 0; i < 70; i++) {
      const x = r() * S;
      const y = r() * S;
      const s = 14 + r() * 6;
      const red = r() < 0.8;
      const grad = g.createRadialGradient(x - s * 0.3, y - s * 0.3, 1, x, y, s);
      grad.addColorStop(0, red ? '#f06040' : '#c8e060');
      grad.addColorStop(0.6, red ? '#b8201a' : '#7aa828');
      grad.addColorStop(1, red ? '#5a0a08' : '#3a5a10');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, s, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,230,0.55)';
      g.beginPath();
      g.ellipse(x - s * 0.35, y - s * 0.4, s * 0.25, s * 0.15, -0.6, 0, TAU);
      g.fill();
    }
  });
}

/**
 * Leaves with blossoms of many colours, for flower boxes and pots.
 * @param {!CanvasRenderingContext2D} g
 */
function flowers(g) {
  leaves(g);
  wrap(g, 211, r => {
    for (let i = 0; i < 46; i++) {
      const x = r() * S;
      const y = r() * S;
      const col = ['#e8283a', '#f05a8a', '#ffffff', '#f0c020', '#c040c0', '#e83020'][(r() * 6) | 0];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + r();
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 5, 3.5, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#f8e060';
      g.beginPath();
      g.arc(x, y, 2.5, 0, TAU);
      g.fill();
    }
  });
}

/**
 * Dense green leaves.
 * @param {!CanvasRenderingContext2D} g
 */
function leaves(g) {
  g.fillStyle = '#2a4a18';
  g.fillRect(0, 0, S, S);
  wrap(g, 213, r => {
    for (let i = 0; i < 260; i++) {
      const x = r() * S;
      const y = r() * S;
      const a = r() * TAU;
      g.fillStyle = ['#3a6a20', '#4a8a28', '#2e5a1a', '#5a9a30', '#6aa83a'][(r() * 5) | 0];
      g.beginPath();
      g.ellipse(x, y, 9 + r() * 5, 4 + r() * 2, a, 0, TAU);
      g.fill();
    }
  });
}

/**
 * The skin of a pumpkin: orange ribs running top to bottom.
 * @param {!CanvasRenderingContext2D} g
 */
function pumpkin(g) {
  const n = 4;
  const w = S / n;
  for (let k = 0; k < n; k++) {
    const grad = g.createLinearGradient(k * w, 0, (k + 1) * w, 0);
    grad.addColorStop(0, '#9a3a08');
    grad.addColorStop(0.5, '#f08a20');
    grad.addColorStop(1, '#a04008');
    g.fillStyle = grad;
    g.fillRect(k * w, 0, w, S);
  }
  wrap(g, 217, r => strokes(g, r, 60, 50, 2, Math.PI / 2, 0.1, ['#ffc060', '#7a2a04'], 0.25));
}

/**
 * A heap of golden grain.
 * @param {!CanvasRenderingContext2D} g
 */
function grainHeap(g) {
  g.fillStyle = '#b08a3a';
  g.fillRect(0, 0, S, S);
  wrap(g, 219, r => {
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = ['#e0b858', '#c89a40', '#f0d080', '#8a6428'][(r() * 4) | 0];
      g.beginPath();
      g.ellipse(r() * S, r() * S, 3, 1.8, r() * TAU, 0, TAU);
      g.fill();
    }
  });
}

/**
 * Four painted signs in a two by two grid: a mug of beer, a pretzel, a ham
 * and a basket of goods.
 * @param {!CanvasRenderingContext2D} g
 */
function signs(g) {
  const h = S / 2;
  for (let k = 0; k < 4; k++) {
    const x = (k % 2) * h;
    const y = Math.floor(k / 2) * h;
    g.save();
    g.beginPath();
    g.rect(x, y, h, h);
    g.clip();
    g.translate(x, y);
    board(g, 221 + k, '#3a5a2a', '#1a2a10', '#6a8a4a');
    g.strokeStyle = '#d8b050';
    g.lineWidth = 4;
    g.strokeRect(5, 5, h - 10, h - 10);
    g.translate(h / 2, h / 2);
    g.lineWidth = 3;
    g.strokeStyle = '#2a1608';
    if (k === 0) {
      // a mug with foam
      g.fillStyle = '#c88a30';
      g.fillRect(-22, -14, 34, 40);
      g.strokeRect(-22, -14, 34, 40);
      g.beginPath();
      g.arc(16, 6, 10, -Math.PI / 2, Math.PI / 2);
      g.stroke();
      g.fillStyle = '#fff8e8';
      g.beginPath();
      g.ellipse(-5, -16, 22, 9, 0, 0, TAU);
      g.fill();
    } else if (k === 1) {
      // a pretzel
      g.strokeStyle = '#3a1a08';
      g.lineWidth = 13;
      g.lineCap = 'round';
      const pretzel = () => {
        g.beginPath();
        g.moveTo(-24, 22);
        g.bezierCurveTo(-40, -10, -26, -32, -4, -22);
        g.bezierCurveTo(10, -14, 12, 8, 0, 10);
        g.bezierCurveTo(-12, 8, -10, -14, 4, -22);
        g.bezierCurveTo(26, -32, 40, -10, 24, 22);
        g.stroke();
      };
      pretzel();
      g.strokeStyle = '#b8662a';
      g.lineWidth = 9;
      pretzel();
      g.fillStyle = '#fff';
      for (let i = 0; i < 8; i++) {
        g.fillRect(-28 + i * 8, -18 + ((i * 7) % 11), 2, 2);
      }
    } else if (k === 2) {
      // a ham
      g.fillStyle = '#b8483a';
      g.beginPath();
      g.ellipse(-4, 4, 22, 18, -0.5, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#f0d8c0';
      g.fillRect(12, -22, 8, 22);
      g.beginPath();
      g.arc(16, -24, 7, 0, TAU);
      g.fill();
    } else {
      // a basket with bread and apples
      g.fillStyle = '#c8943a';
      g.beginPath();
      g.moveTo(-28, -2);
      g.lineTo(28, -2);
      g.lineTo(20, 26);
      g.lineTo(-20, 26);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(0, -2, 22, Math.PI, 0);
      g.stroke();
      g.fillStyle = '#c02a1a';
      for (const ax of [-12, 2, 14]) {
        g.beginPath();
        g.arc(ax, -6, 8, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  }
}

/**
 * Four name boards, one above the other: gold letters on dark green.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<string>} names
 */
function nameBoards(g, names) {
  const h = S / 4;
  names.forEach((name, k) => {
    g.save();
    g.beginPath();
    g.rect(0, k * h, S, h);
    g.clip();
    g.translate(0, k * h);
    board(g, 231 + k, '#2e4a26', '#14240c', '#5a7a44');
    g.strokeStyle = '#c8a040';
    g.lineWidth = 3;
    g.strokeRect(4, 4, S - 8, h - 8);
    let size = 30;
    g.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
    while (g.measureText(name).width > S - 22 && size > 12) {
      size--;
      g.font = `bold ${size}px Georgia, 'Times New Roman', serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#1a0e04';
    g.fillText(name, S / 2 + 1.5, h / 2 + 2.5);
    g.fillStyle = '#f0cc60';
    g.fillText(name, S / 2, h / 2 + 1);
    g.restore();
  });
}

/**
 * A painted picture in a round-arched niche: the Virgin in blue with a
 * golden halo, as on the wayside shrines of Franconia.
 * @param {!CanvasRenderingContext2D} g
 */
function marterl(g) {
  g.fillStyle = '#d8c8a0';
  g.fillRect(0, 0, S, S);
  const c = S / 2;
  // the niche
  g.fillStyle = '#2a3a6a';
  g.beginPath();
  g.moveTo(40, S - 20);
  g.lineTo(40, 90);
  g.arc(c, 90, c - 40, Math.PI, 0);
  g.lineTo(S - 40, S - 20);
  g.closePath();
  g.fill();
  g.strokeStyle = '#8a6a3a';
  g.lineWidth = 6;
  g.stroke();
  // halo, head, veil and gown
  g.fillStyle = '#f0c840';
  g.beginPath();
  g.arc(c, 74, 24, 0, TAU);
  g.fill();
  g.fillStyle = '#f0d0b0';
  g.beginPath();
  g.arc(c, 78, 13, 0, TAU);
  g.fill();
  g.fillStyle = '#3a68c0';
  g.beginPath();
  g.moveTo(c, 60);
  g.bezierCurveTo(c - 30, 70, c - 40, 160, c - 44, S - 26);
  g.lineTo(c + 44, S - 26);
  g.bezierCurveTo(c + 40, 160, c + 30, 70, c, 60);
  g.fill();
  g.fillStyle = '#c83a3a';
  g.beginPath();
  g.moveTo(c - 14, 96);
  g.lineTo(c + 14, 96);
  g.lineTo(c + 22, S - 26);
  g.lineTo(c - 22, S - 26);
  g.closePath();
  g.fill();
  g.fillStyle = '#f0d0b0';
  g.beginPath();
  g.arc(c, 78, 12, 0, TAU);
  g.fill();
  // stars round the arch
  g.fillStyle = '#f0d060';
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + (k / 6) * Math.PI;
    g.beginPath();
    g.arc(c + Math.cos(a) * 62, 90 + Math.sin(a) * 62, 3, 0, TAU);
    g.fill();
  }
  sandstoneDabs(g, 241);
}

/**
 * Weathering dabs over a sandstone picture.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} seed
 */
function sandstoneDabs(g, seed) {
  wrap(g, seed, r => dabs(g, r, 60, 3, 12, ['#8a6a4a', '#5a4a3a', '#f0e0c0'], 0.12));
}

/**
 * A milestone's face: the way and the hours carved in sandstone.
 * @param {!CanvasRenderingContext2D} g
 */
function milestone(g) {
  sandstone(g);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 30px Georgia, serif';
  for (const [text, y, size] of [
    ['WACHEN-', 60, 30],
    ['ROTH', 96, 30],
    ['← 1 St.', 150, 34],
  ]) {
    g.font = `bold ${size}px Georgia, serif`;
    g.fillStyle = 'rgba(255,240,210,0.6)';
    g.fillText(text, S / 2 + 1.5, y + 1.5);
    g.fillStyle = '#4a2e1a';
    g.fillText(text, S / 2, y);
  }
}

/**
 * Franconian sandstone, yellow to red, in dressed blocks.
 * @param {!CanvasRenderingContext2D} g
 */
function sandstone(g) {
  g.fillStyle = '#c8a070';
  g.fillRect(0, 0, S, S);
  wrap(g, 243, r => {
    dabs(g, r, 160, 5, 22, ['#d8b080', '#b88a5a', '#e0c090', '#c0784a', '#a87850'], 0.25, 0.6);
    strokes(g, r, 80, 30, 1.2, 0.1, 0.4, ['#7a5030'], 0.2);
  });
  g.fillStyle = 'rgba(80,50,30,0.5)';
  g.fillRect(0, S / 2 - 1, S, 3);
  g.fillRect(S / 3, 0, 3, S / 2);
  g.fillRect((2 * S) / 3, S / 2, 3, S / 2);
}

/**
 * Rows of red clay tiles with round ends, each row shading the next.
 * @param {!CanvasRenderingContext2D} g
 */
function roofRed(g) {
  g.fillStyle = '#5a1a0e';
  g.fillRect(0, 0, S, S);
  const rows = 7;
  const h = S / rows;
  const n = 7;
  const w = S / n;
  const r = rng(247);
  for (let j = 0; j < rows; j++) {
    for (let k = -1; k <= n; k++) {
      const x = k * w + (j % 2 ? w / 2 : 0);
      const y = j * h;
      const grad = g.createLinearGradient(0, y, 0, y + h * 1.3);
      const tone = ['#b8442a', '#a83a24', '#c8563a', '#9a3420'][(r() * 4) | 0];
      grad.addColorStop(0, '#6a2012');
      grad.addColorStop(0.3, tone);
      grad.addColorStop(1, tone);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x + 2, y);
      g.lineTo(x + w - 2, y);
      g.lineTo(x + w - 2, y + h * 0.9);
      g.arc(x + w / 2, y + h * 0.9, w / 2 - 2, 0, Math.PI);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,200,160,0.25)';
      g.fillRect(x + 4, y + h * 0.4, 3, h * 0.6);
    }
  }
}

/**
 * Whitewashed plaster with greying patches.
 * @param {!CanvasRenderingContext2D} g
 */
function plaster(g) {
  g.fillStyle = '#ece4d4';
  g.fillRect(0, 0, S, S);
  wrap(g, 251, r => {
    dabs(g, r, 90, 8, 30, ['#d8ccb8', '#fffaf0', '#c8bca8'], 0.25);
    dabs(g, r, 12, 4, 10, ['#8a7a68'], 0.15);
  });
}

/**
 * The plank door of an outhouse with a heart cut out.
 * @param {!CanvasRenderingContext2D} g
 */
function outhouseDoor(g) {
  boards(g, 253, 4, ['#8a6a48', '#7a5c3e', '#94704c'], '#2e1e10', '#d8b488', 3);
  const c = S / 2;
  // two cross battens
  for (const y of [100, S - 40]) {
    g.fillStyle = '#6a4a2e';
    g.fillRect(0, y, S, 22);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(0, y + 20, S, 3);
  }
  g.fillStyle = '#140a04';
  g.beginPath();
  g.moveTo(c, 76);
  g.bezierCurveTo(c - 6, 60, c - 30, 58, c - 28, 44);
  g.bezierCurveTo(c - 26, 30, c - 6, 30, c, 44);
  g.bezierCurveTo(c + 6, 30, c + 26, 30, c + 28, 44);
  g.bezierCurveTo(c + 30, 58, c + 6, 60, c, 76);
  g.fill();
}

/**
 * A pennant in the colours of Franconia: the red and white rake.
 * @param {!CanvasRenderingContext2D} g
 */
function pennant(g) {
  g.fillStyle = '#c8241c';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#f4efe4';
  g.beginPath();
  g.moveTo(0, S * 0.55);
  const n = 4;
  for (let k = 0; k <= n; k++) {
    const x = (k / n) * S;
    g.lineTo(x, S * 0.35);
    if (k < n) {
      g.lineTo(x + S / n / 2, S * 0.6);
    }
  }
  g.lineTo(S, S);
  g.lineTo(0, S);
  g.closePath();
  g.fill();
  g.fillStyle = '#d8b050';
  g.fillRect(0, 0, S, 10);
  cloth(g, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.5)', 'rgba(255,255,255,0.4)');
}

/**
 * The cut ends of split logs stacked tight.
 * @param {!CanvasRenderingContext2D} g
 */
function logEnds(g) {
  g.fillStyle = '#2a1a0c';
  g.fillRect(0, 0, S, S);
  wrap(g, 257, r => {
    for (let i = 0; i < 34; i++) {
      const x = r() * S;
      const y = r() * S;
      const s = 16 + r() * 10;
      // a split log is a wedge of a round
      const a0 = r() * TAU;
      const a1 = a0 + (r() < 0.5 ? TAU : Math.PI * (0.6 + r() * 0.6));
      g.fillStyle = '#5a3a1e';
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, s, a0, a1);
      g.closePath();
      g.fill();
      g.fillStyle = ['#d8a868', '#c89858', '#e0b878', '#b88848'][(r() * 4) | 0];
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, s - 3, a0 + 0.05, a1 - 0.05);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(120,70,30,0.5)';
      g.lineWidth = 1;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.arc(x, y, (s - 3) * (k / 4), a0 + 0.1, a1 - 0.1);
        g.stroke();
      }
    }
  });
}

/**
 * Dark still water with ripples and a pale sky glint.
 * @param {!CanvasRenderingContext2D} g
 */
function water(g) {
  g.fillStyle = '#2a4a5a';
  g.fillRect(0, 0, S, S);
  wrap(g, 261, r => {
    dabs(g, r, 40, 10, 40, ['#3a6070', '#1e3846', '#4a7a88'], 0.3, 0.4);
    strokes(g, r, 40, 30, 2, 0, 0.2, ['#a8d0d8'], 0.3);
  });
}

/**
 * A solid cart wheel: planks across a disc, an iron tyre, a hub with bolts.
 * @param {!CanvasRenderingContext2D} g
 */
function wheel(g) {
  const c = S / 2;
  g.save();
  g.beginPath();
  g.arc(c, c, c, 0, TAU);
  g.clip();
  boards(g, 263, 3, ['#8a5a32', '#7a4e2a', '#946238'], '#2e1a0a', '#d8a868', 4);
  g.restore();
  g.lineWidth = 16;
  g.strokeStyle = '#3a3c42';
  g.beginPath();
  g.arc(c, c, c - 8, 0, TAU);
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = '#8a909a';
  g.beginPath();
  g.arc(c, c, c - 14, 0, TAU);
  g.stroke();
  // two iron straps across the planks
  g.fillStyle = '#3a3c42';
  g.fillRect(28, c - 50, S - 56, 10);
  g.fillRect(28, c + 40, S - 56, 10);
  g.fillStyle = '#4a4c52';
  g.beginPath();
  g.arc(c, c, 26, 0, TAU);
  g.fill();
  g.fillStyle = '#9aa0a8';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    g.beginPath();
    g.arc(c + Math.cos(a) * 17, c + Math.sin(a) * 17, 3, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#1a1a1e';
  g.beginPath();
  g.arc(c, c, 8, 0, TAU);
  g.fill();
}

/**
 * The side of a barrel once round: eight staves and two iron hoops.
 * @param {!CanvasRenderingContext2D} g
 */
function keg(g) {
  boards(g, 271, 8, ['#8a5a30', '#9a6638', '#7e522c', '#a06e40'], '#3e2412', '#d8a868', 3);
  for (const y of [0.12, 0.88]) {
    g.fillStyle = '#34363c';
    g.fillRect(0, S * y - 10, S, 20);
    g.fillStyle = 'rgba(200,205,215,0.6)';
    g.fillRect(0, S * y - 9, S, 3);
    g.fillStyle = '#c8ccd4';
    for (let x = 14; x < S; x += S / 8) {
      g.beginPath();
      g.arc(x, S * y, 2.5, 0, TAU);
      g.fill();
    }
  }
}

/**
 * A dry stone wall: rough field stones fitted without mortar.
 * @param {!CanvasRenderingContext2D} g
 */
function drystone(g) {
  g.fillStyle = '#2e2a24';
  g.fillRect(0, 0, S, S);
  // drawn on its side: boxes turn a pattern to run along their longer side
  g.translate(S / 2, S / 2);
  g.rotate(Math.PI / 2);
  g.translate(-S / 2, -S / 2);
  wrap(g, 267, r => {
    const rows = 6;
    const h = S / rows;
    for (let j = 0; j < rows; j++) {
      let x = r() * -h;
      while (x < S) {
        const w = h * (0.8 + r() * 1.2);
        const yy = j * h + (r() - 0.5) * 4;
        g.fillStyle = ['#8a8478', '#9a9080', '#7a7468', '#a89c88', '#948a74'][(r() * 5) | 0];
        g.beginPath();
        g.ellipse(x + w / 2, yy + h / 2, w / 2 - 1.5, h / 2 - 1.5, (r() - 0.5) * 0.3, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,245,225,0.25)';
        g.beginPath();
        g.ellipse(x + w / 2, yy + h * 0.32, w * 0.35, h * 0.12, 0, 0, TAU);
        g.fill();
        x += w;
      }
    }
    dabs(g, r, 30, 3, 9, ['#5a6a3a', '#7a8a4a'], 0.3);
  });
}

/**
 * Paints one tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} t Tile number.
 */
function paint(g, t) {
  switch (t) {
    case T.BOARD:
      return board(g, 3, '#a87446', '#5a3418', '#e8b880');
    case T.PLANKS:
      return boards(g, 5, 4, ['#aa7848', '#9a6a3e', '#b88654', '#8e6036'], '#3a2210', '#e8bc88', 3);
    case T.BARK:
      return bark(g);
    case T.RINGS:
      return rings(g);
    case T.IRON:
      return iron(g);
    case T.HIDE:
      return hide(g, 7, '#c89a62', ['#a8723e', '#d8ae74', '#b88450', '#8a5a2c'], '#3a2210');
    case T.HIDE_PAINT:
      return hidePaint(g);
    case T.CLOTH:
      return cloth(g, '#a01e18', '#5a0c08', '#d8402e');
    case T.AWNING:
      return awning(g, '#b0241a', '#e8d8b0');
    case T.ROPE:
      return rope(g);
    case T.STRAW:
      return straw(g);
    case T.ROCK:
      return rock(g, 9, ['#a4603a', '#b8744a', '#8e5434', '#c08454', '#9a5a38'], '#4a2414', '#e8b080');
    case T.STONE:
      return rock(g, 11, ['#8a8478', '#9a9488', '#7a756c', '#a8a094'], '#3a3630', '#e0dcd0');
    case T.BONE:
      return bone(g);
    case T.BURLAP:
      return burlap(g);
    case T.STAVES:
      return staves(g);
    case T.CRATE:
      return crate(g);
    case T.LEATHER:
      return leather(g);
    case T.RED_WOOD:
      return redWood(g);
    case T.FUR:
      return fur(g);
    case T.TOTEM:
      return totem(g, 13, '#a8241a', '#2a8a8a');
    case T.TOTEM_B:
      return totem(g, 17, '#2a6a9a', '#e8d8b0');
    case T.DRUM:
      return drum(g);
    case T.SHIELD:
      return shield(g);
    case T.SIGN:
      return sign(g);
    case T.MEAT:
      return meat(g);
    case T.MUSHROOM:
      return mushroom(g);
    case T.BANNER:
      return bannerCloth(g);
    case T.GREY_WOOD:
      return boards(g, 19, 3, ['#7a6a58', '#6a5a4a', '#857460'], '#2e261e', '#c0b098', 3);
    case T.BRASS:
      return brass(g);
    case T.MASONRY:
      return masonry(g);
    case T.ASH:
      return ash(g);
    case T.AWNING_BLUE:
      return awning(g, '#2a5a8a', '#e8d8b0');
    case T.HIDE_DARK:
      return hide(g, 23, '#7a5032', ['#5a3820', '#8a6040', '#6a4228'], '#e0c8a0');
    case T.SKULL:
      return skull(g);
    case T.SPIRE:
      return spire(g);
    case T.POST:
      return post(g);
    case T.PALE:
      return board(g, 29, '#b8a080', '#5e4a36', '#f0e0c0');
    case T.RED_HIDE:
      return redHide(g);
    case T.TUSK:
      return tusk(g);
    case T.MOSS:
      return moss(g);
    case T.CANVAS:
      return canvasCloth(g);
    case T.LINEN:
      return linen(g);
    case T.HAY_END:
      return hayEnd(g);
    case T.APPLES:
      return apples(g);
    case T.FLOWERS:
      return flowers(g);
    case T.PUMPKIN:
      return pumpkin(g);
    case T.GRAIN:
      return grainHeap(g);
    case T.SIGNS:
      return signs(g);
    case T.MARTERL:
      return marterl(g);
    case T.MILESTONE:
      return milestone(g);
    case T.ROOF_RED:
      return roofRed(g);
    case T.PLASTER:
      return plaster(g);
    case T.OUTHOUSE:
      return outhouseDoor(g);
    case T.PENNANT:
      return pennant(g);
    case T.LOG_ENDS:
      return logEnds(g);
    case T.SANDSTONE:
      return sandstone(g);
    case T.WATER:
      return water(g);
    case T.WHEEL:
      return wheel(g);
    case T.DRYSTONE:
      return drystone(g);
    case T.NAMES_A:
      return nameBoards(g, NAMES.slice(0, 4));
    case T.NAMES_B:
      return nameBoards(g, NAMES.slice(4, 8));
    case T.LEAVES:
      return leaves(g);
    case T.KEG:
      return keg(g);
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

/**
 * A soft flame for the fire sprites: white-hot core, orange body, red tips.
 * @return {!HTMLCanvasElement}
 */
export function flameSprite() {
  const c = canvas(128, 256);
  const g = c.getContext('2d');
  // one tongue of fire: a teardrop from its foot up to its tip
  const tongue = (x, w, top, color, blur) => {
    g.filter = `blur(${blur}px)`;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, top);
    g.bezierCurveTo(x + w * 0.3, top + 70, x + w, 160, x + w * 0.75, 205);
    g.quadraticCurveTo(x, 252, x - w * 0.75, 205);
    g.bezierCurveTo(x - w, 160, x - w * 0.3, top + 70, x, top);
    g.fill();
  };
  for (const [x, w, top] of [
    [40, 26, 70],
    [88, 24, 60],
    [64, 46, 10],
  ]) {
    tongue(x, w, top, 'rgba(210,50,10,0.75)', 7);
  }
  for (const [x, w, top] of [
    [44, 18, 100],
    [84, 16, 95],
    [64, 36, 45],
  ]) {
    tongue(x, w, top, 'rgba(255,130,20,0.95)', 5);
  }
  tongue(64, 26, 100, 'rgba(255,205,70,1)', 4);
  tongue(64, 14, 150, 'rgba(255,250,215,1)', 3);
  g.filter = 'none';
  return c;
}

/**
 * A soft puff of smoke.
 * @return {!HTMLCanvasElement}
 */
export function smokeSprite() {
  const c = canvas(128);
  const g = c.getContext('2d');
  const r = rng(91);
  for (let i = 0; i < 9; i++) {
    const x = 40 + r() * 48;
    const y = 40 + r() * 48;
    const grad = g.createRadialGradient(x, y, 0, x, y, 30 + r() * 10);
    grad.addColorStop(0, 'rgba(200,196,190,0.5)');
    grad.addColorStop(1, 'rgba(200,196,190,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  return c;
}
