/**
 * @fileoverview Hand-painted textures for the three personal landmarks:
 * the baroque Rathaus (plaster, sandstone frames with aprons, beaver-tail
 * tiles, the arched gable with Wachenroth's arms), the new houses of the
 * estate (slate roofs, big windows, solar panels) and the paving round them.
 *
 * One atlas of 2048 px. As in house-textures.js the alpha channel is a mask:
 * 1 where the vertex colour tints the paint (plaster, slate), 0.5 where the
 * paint keeps its own colour.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {rng} from '../world-math.js';

const S = 2048;
const TAU = Math.PI * 2;
// Sandstone of the Rathaus: frames, pilasters, plinth.
const SAND = '#c9b07a';
const GLASS = ['#1a2430', '#33475a'];

/**
 * A hex colour as numbers.
 * @param {string} hex
 * @return {!Array<number>}
 */
function rgbOf(hex) {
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
 * A colour made lighter or darker, as a hex string.
 * @param {string} hex
 * @param {number} f
 * @return {string}
 */
function tone(hex, f) {
  return (
    '#' +
    rgbOf(hex)
      .map(v =>
        Math.min(255, Math.round(v * f))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

/**
 * A canvas with a mask canvas beside it and a packer for tiles.
 * @return {!Object}
 */
function surface() {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return c.getContext('2d', {willReadFrequently: true});
  };
  const g = make();
  const mk = make();
  mk.fillStyle = '#000';
  mk.fillRect(0, 0, S, S);
  return {g, mk, r: rng(23), sky: new Array(S / 64).fill(0), tiles: {}};
}

/**
 * Finds room for a tile (skyline packing in columns of 64 px) and remembers
 * its texture coordinates a few pixels inside, so mipmaps do not bleed.
 * @param {!Object} s
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @return {!Array<number>} x, y, w, h in pixels.
 */
function place(s, name, w, h) {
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
    throw new Error(`homes atlas full at ${name}`);
  }
  s.sky.fill(top + h, best, best + cols);
  const k = 3;
  s.tiles[name] = [(best * 64 + k) / S, (top + k) / S, (best * 64 + w - k) / S, (top + h - k) / S];
  const rect = [best * 64, top, w, h];
  for (const g of [s.g, s.mk]) {
    g.save();
    g.beginPath();
    g.rect(...rect);
    g.clip();
  }
  return rect;
}

/**
 * Ends the clip of the last place().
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
 * @param {function(!CanvasRenderingContext2D)} path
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
function carved(s, path, base, line = 4) {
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
  mask(s, false, path);
}

/**
 * Light plaster for the tint: mottled, brushed, a little darker at the foot.
 * @param {!Object} s
 * @param {!Array<number>} box
 */
function plaster(s, box) {
  const {g} = s;
  const [x, y, w, h] = box;
  const fill = g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#fbf8f0');
  fill.addColorStop(1, '#ece4d4');
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  dabs(s, box, (w * h) / 260, 4, 16, ['#fffdf8', '#e8e0d0', '#f2ecdf', '#ddd4c2'], 0.4);
  strokes(s, box, (w * h) / 420, 16, 4, -0.4, ['#ffffff', '#d8cfbe'], 0.3);
  mask(s, true, c => c.rect(x, y, w, h));
}

/**
 * Sandstone blocks: a warm ochre ashlar with soft joints and weathering.
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {number} bh Block height in pixels.
 */
function ashlar(s, box, bh) {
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
  mask(s, false, c => c.rect(x, y, w, h));
}

/**
 * Dark glass with a warm glow low down and a sheen across.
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
  mask(s, false, c => c.rect(x, y, w, h));
}

/**
 * Wood seen from the side, grain along x, from (x, y) to (x + w, y + h).
 * @param {!Object} s
 * @param {!Array<number>} box
 * @param {string} base
 */
function wood(s, box, base) {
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
  mask(s, false, c => c.rect(x, y, w, h));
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
function casement(s, x, y, w, h) {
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
  mask(s, false, c => c.rect(x, y, w, h));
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
function apron(s, cx, y, w, h) {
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
function earFrame(s, x, y, w, h, f) {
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

// ------------------------------------------------------------------ tiles

/**
 * One window axis of the Rathaus: plaster round a sandstone framed
 * casement with an apron below.
 * @param {!Object} s
 * @param {string} name
 * @param {boolean} grille Iron bars, as on the ground floor.
 */
function rathausWindow(s, name, grille) {
  const [x, y, w, h] = place(s, name, 320, 384);
  plaster(s, [x, y, w, h]);
  // a tall window, 0.95 by 1.8 m in a bay of 2.6 by 3.2 m
  const ww = 118;
  const wh = 214;
  const wx = x + (w - ww) / 2;
  const wy = y + 70;
  s.g.fillStyle = '#20160e';
  s.g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
  casement(s, wx, wy, ww, wh);
  if (grille) {
    s.g.strokeStyle = '#2a2624';
    s.g.lineWidth = 4;
    for (let k = 1; k < 6; k++) {
      s.g.beginPath();
      s.g.moveTo(wx + (ww * k) / 6, wy);
      s.g.lineTo(wx + (ww * k) / 6, wy + wh);
      s.g.stroke();
    }
  }
  // the shadow of the reveal
  s.g.fillStyle = 'rgba(0,0,0,0.3)';
  s.g.fillRect(wx, wy, ww, 10);
  s.g.fillRect(wx, wy, 8, wh);
  earFrame(s, wx, wy, ww, wh, 18);
  apron(s, wx + ww / 2, wy + wh + 15, ww + 30, 60);
  done(s);
}

/**
 * A long cloth with Wachenroth's arms, for the hall of the Rathaus.
 * @param {!Object} s
 */
function armsBanner(s) {
  const [x, y, w, h] = place(s, 'armsBanner', 256, 448);
  const {g, r} = s;
  g.fillStyle = '#9a1c14';
  g.fillRect(x, y, w, h);
  strokes(s, [x, y, w, h], 300, 50, 3, Math.PI / 2, ['#b02a1e', '#7a1410', '#a82418'], 0.4);
  for (let k = 0; k < 4; k++) {
    const fx = x + ((k + 0.5) / 4) * w + (r() - 0.5) * 16;
    const fold = g.createLinearGradient(fx - 24, 0, fx + 24, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(40,10,6,0.35)');
    fold.addColorStop(1, 'rgba(255,220,200,0.1)');
    g.fillStyle = fold;
    g.fillRect(fx - 24, y, 48, h);
  }
  g.strokeStyle = '#d8a838';
  g.lineWidth = 10;
  g.strokeRect(x + 16, y + 16, w - 32, h - 32);
  arms(s, x + w / 2, y + h * 0.42, 96);
  mask(s, false, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * A parchment map of Wachenroth, its streets and brook drawn from the map.
 * @param {!Object} s
 * @param {!Object} map MAP.
 */
function villageMap(s, map) {
  const [x, y, w, h] = place(s, 'villageMap', 384, 256);
  const {g} = s;
  const fill = g.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.7);
  fill.addColorStop(0, '#f0dcb0');
  fill.addColorStop(1, '#b88c58');
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  dabs(s, [x, y, w, h], 120, 2, 10, ['#c8a070', '#e8d0a0', '#a07848'], 0.25);
  // the village centre, from the Rathaus to Flo's house
  const [mx0, my0, mx1, my1] = [1250, 300, 2000, 1160];
  const k = Math.min(w / (mx1 - mx0), h / (my1 - my0)) * 0.95;
  const px = (mx, my) => [x + w / 2 + (mx - (mx0 + mx1) / 2) * k, y + h / 2 + (my - (my0 + my1) / 2) * k];
  g.save();
  g.beginPath();
  g.rect(x + 8, y + 8, w - 16, h - 16);
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  for (const road of map.roads) {
    const water = ['river', 'stream', 'drain', 'ditch'].includes(road.t);
    if (road.t === 'track' || road.t === 'path') {
      continue;
    }
    g.strokeStyle = water ? 'rgba(40,90,140,0.8)' : 'rgba(70,40,20,0.85)';
    g.lineWidth = water ? 2.5 : Math.max(1.2, road.w * k * 0.9);
    g.beginPath();
    for (let i = 0; i < road.p.length; i += 2) {
      g[i ? 'lineTo' : 'moveTo'](...px(road.p[i], road.p[i + 1]));
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(90,50,30,0.55)';
  for (const b of map.buildings) {
    g.beginPath();
    for (let i = 0; i < b.p.length; i += 2) {
      g[i ? 'lineTo' : 'moveTo'](...px(b.p[i], b.p[i + 1]));
    }
    g.fill();
  }
  // red marks: the Rathaus and Flo's house
  for (const [mx, my] of [map.pois.townhall, map.pois.hq]) {
    const [cx, cy] = px(mx, my);
    g.strokeStyle = '#b01810';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 8, cy - 8);
    g.lineTo(cx + 8, cy + 8);
    g.moveTo(cx + 8, cy - 8);
    g.lineTo(cx - 8, cy + 8);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#5a3a1e';
  g.lineWidth = 6;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  mask(s, false, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * The portal of the Rathaus: a sandstone frame with a scrolled crown and a
 * brown door with lozenge panels, two steps of shadow at the foot.
 * @param {!Object} s
 */
function rathausDoor(s) {
  const [x, y, w, h] = place(s, 'thDoor', 320, 384);
  const {g} = s;
  plaster(s, [x, y, w, h]);
  // the door is 1.6 m wide and 2.35 m high in a bay of 2.6 by 3.2 m
  const dw = 196;
  const dh = 282;
  const dx = x + (w - dw) / 2;
  const dy = y + h - dh;
  // frame with a crown of scrolls
  carved(
    s,
    c => {
      c.moveTo(dx - 26, y + h);
      c.lineTo(dx - 26, dy - 14);
      c.quadraticCurveTo(dx - 30, dy - 60, dx + dw / 2, dy - 92);
      c.quadraticCurveTo(dx + dw + 30, dy - 60, dx + dw + 26, dy - 14);
      c.lineTo(dx + dw + 26, y + h);
      c.closePath();
    },
    SAND,
    4,
  );
  // a cartouche in the crown
  carved(s, c => c.ellipse(dx + dw / 2, dy - 46, 30, 22, 0, 0, TAU), tone(SAND, 1.12), 3);
  // the door itself
  g.fillStyle = '#20140c';
  g.fillRect(dx - 6, dy - 6, dw + 12, dh + 6);
  wood(s, [dx, dy, dw, dh], '#6a4026');
  g.strokeStyle = '#3a2214';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(dx + dw / 2, dy);
  g.lineTo(dx + dw / 2, dy + dh);
  g.stroke();
  // lozenge panels on both leaves
  for (const lx of [dx, dx + dw / 2]) {
    for (let k = 0; k < 4; k++) {
      const cy = dy + 36 + k * 66;
      g.fillStyle = '#7a4a2c';
      g.strokeStyle = '#2e1a0e';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(lx + dw / 4, cy - 28);
      g.lineTo(lx + dw / 4 + 30, cy);
      g.lineTo(lx + dw / 4, cy + 28);
      g.lineTo(lx + dw / 4 - 30, cy);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
  // iron handle
  g.fillStyle = '#c8a050';
  g.fillRect(dx + dw / 2 - 16, dy + dh * 0.5, 10, 26);
  mask(s, false, c => c.rect(dx - 6, dy - 6, dw + 12, dh + 6));
  done(s);
}

/**
 * Wachenroth's arms, simplified: the watchman blowing his horn over a wall,
 * the shield with the lion and the crayfish in the water.
 * @param {!Object} s
 * @param {number} cx
 * @param {number} cy
 * @param {number} r Radius of the medallion.
 */
function arms(s, cx, cy, r) {
  const {g} = s;
  const k = r / 100;
  const P = (x, y) => [cx + x * k, cy + y * k];
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, r, r * 1.05, 0, 0, TAU);
  g.fillStyle = '#e8dcc0';
  g.fill();
  g.lineWidth = 8 * k;
  g.strokeStyle = shade(SAND, 0.5);
  g.stroke();
  g.clip();
  // shield shape: blue sky
  g.beginPath();
  g.moveTo(...P(-78, -80));
  g.quadraticCurveTo(...P(0, -100), ...P(78, -80));
  g.lineTo(...P(78, 30));
  g.quadraticCurveTo(...P(70, 90), ...P(0, 98));
  g.quadraticCurveTo(...P(-70, 90), ...P(-78, 30));
  g.closePath();
  g.fillStyle = '#2a4aa0';
  g.fill();
  g.save();
  g.clip();
  // the wall with battlements
  g.fillStyle = '#f0eee8';
  g.fillRect(...P(-90, 0), 180 * k, 40 * k);
  for (let i = -4; i <= 4; i += 2) {
    g.fillRect(...P(i * 18 - 7, -14), 14 * k, 16 * k);
  }
  g.strokeStyle = '#8a8a8a';
  g.lineWidth = 2 * k;
  for (let yy = 10; yy < 40; yy += 10) {
    g.beginPath();
    g.moveTo(...P(-90, yy));
    g.lineTo(...P(90, yy));
    g.stroke();
  }
  // green bank and water with two red crayfish
  g.fillStyle = '#2a8a3a';
  g.fillRect(...P(-90, 40), 180 * k, 14 * k);
  g.fillStyle = '#f4f4f8';
  g.fillRect(...P(-90, 54), 180 * k, 50 * k);
  for (const sgn of [-1, 1]) {
    g.fillStyle = '#c82020';
    g.beginPath();
    g.ellipse(...P(sgn * 32, 70), 26 * k, 9 * k, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(...P(sgn * 62, 66), 9 * k, 6 * k, 0, 0, TAU);
    g.ellipse(...P(sgn * 62, 76), 9 * k, 6 * k, 0, 0, TAU);
    g.fill();
  }
  // the watchman in red, blowing a golden horn
  g.fillStyle = '#c82020';
  g.beginPath();
  g.moveTo(...P(-12, -2));
  g.lineTo(...P(-18, -50));
  g.quadraticCurveTo(...P(0, -62), ...P(18, -50));
  g.lineTo(...P(14, -2));
  g.closePath();
  g.fill();
  g.fillStyle = '#f0d8b8';
  g.beginPath();
  g.ellipse(...P(0, -66), 10 * k, 11 * k, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c82020';
  g.beginPath();
  g.moveTo(...P(-12, -72));
  g.quadraticCurveTo(...P(4, -90), ...P(20, -76));
  g.lineTo(...P(8, -72));
  g.closePath();
  g.fill();
  g.strokeStyle = '#e0b030';
  g.lineWidth = 7 * k;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(...P(-6, -64));
  g.quadraticCurveTo(...P(-40, -78), ...P(-62, -60));
  g.stroke();
  g.fillStyle = '#e0b030';
  g.beginPath();
  g.ellipse(...P(-64, -58), 8 * k, 11 * k, 0.5, 0, TAU);
  g.fill();
  // the little shield: gold with a black lion and a white bend
  g.beginPath();
  g.moveTo(...P(-20, -26));
  g.lineTo(...P(20, -26));
  g.lineTo(...P(20, 6));
  g.quadraticCurveTo(...P(0, 26), ...P(-20, 6));
  g.closePath();
  g.fillStyle = '#f0c020';
  g.fill();
  g.strokeStyle = '#1a1a1a';
  g.lineWidth = 2 * k;
  g.stroke();
  g.fillStyle = '#141414';
  g.beginPath();
  g.ellipse(...P(-6, -6), 9 * k, 12 * k, 0.4, 0, TAU);
  g.ellipse(...P(8, -14), 6 * k, 6 * k, 0, 0, TAU);
  g.fill();
  g.restore();
  g.lineWidth = 4 * k;
  g.strokeStyle = '#1a1a1a';
  g.beginPath();
  g.moveTo(...P(-78, -80));
  g.quadraticCurveTo(...P(0, -100), ...P(78, -80));
  g.lineTo(...P(78, 30));
  g.quadraticCurveTo(...P(70, 90), ...P(0, 98));
  g.quadraticCurveTo(...P(-70, 90), ...P(-78, 30));
  g.closePath();
  g.stroke();
  g.restore();
  mask(s, false, c => c.ellipse(cx, cy, r, r * 1.05, 0, 0, TAU));
}

/**
 * The arched gable over the middle axis: plaster in a sandstone rim, the
 * arms in a medallion. Its outline is t = 0.5 + 2s(1 - s) in tile
 * coordinates (see archTop() in landmark-homes.js).
 * @param {!Object} s
 */
function rathausGable(s) {
  const [x, y, w, h] = place(s, 'thArch', 320, 256);
  plaster(s, [x, y, w, h]);
  const rim = 24;
  const shape = (c, inset) => {
    c.beginPath();
    for (let k = 0; k <= 24; k++) {
      const f = k / 24;
      const px = x + inset + f * (w - 2 * inset);
      const py = y + h * (0.5 - 2 * f * (1 - f)) + inset;
      k ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.lineTo(x + w - inset, y + h);
    c.lineTo(x + inset, y + h);
    c.closePath();
  };
  carved(s, c => shape(c, 0), SAND, 4);
  s.g.save();
  shape(s.g, rim);
  s.g.clip();
  plaster(s, [x, y, w, h]);
  s.g.restore();
  mask(s, true, c => shape(c, rim));
  arms(s, x + w / 2, y + h * 0.6, 56);
  // garlands either side of the medallion
  for (const sgn of [-1, 1]) {
    carved(
      s,
      c => {
        c.moveTo(x + w / 2 + sgn * 58, y + h * 0.5);
        c.quadraticCurveTo(x + w / 2 + sgn * 92, y + h * 0.86, x + w / 2 + sgn * 112, y + h * 0.56);
        c.quadraticCurveTo(x + w / 2 + sgn * 92, y + h * 0.72, x + w / 2 + sgn * 58, y + h * 0.5);
        c.closePath();
      },
      SAND,
      2,
    );
  }
  done(s);
}

/**
 * Beaver-tail roof tiles: rows of round-ended tiles in warm orange red,
 * chunky, with moss here and there. Kept, not tinted.
 * @param {!Object} s
 */
function beaverTails(s) {
  const [x, y, w, h] = place(s, 'roofRed', 512, 512);
  const {g, r} = s;
  g.fillStyle = '#4a1a10';
  g.fillRect(x, y, w, h);
  const tw = 64;
  const th = 64;
  for (let row = Math.ceil(h / th); row >= -1; row--) {
    const top = y + row * th;
    const shift = row % 2 ? tw / 2 : 0;
    for (let col = -1; col <= w / tw; col++) {
      const cx = x + col * tw + shift + tw / 2;
      const v = 0.85 + r() * 0.25;
      const base = r() < 0.12 ? '#b04a2a' : r() < 0.2 ? '#d8703c' : '#c85a30';
      const path = c => {
        c.beginPath();
        c.moveTo(cx - tw / 2 + 2, top - th * 0.5);
        c.lineTo(cx - tw / 2 + 2, top + th * 0.62);
        c.quadraticCurveTo(cx - tw / 2 + 2, top + th * 1.08, cx, top + th * 1.08);
        c.quadraticCurveTo(cx + tw / 2 - 2, top + th * 1.08, cx + tw / 2 - 2, top + th * 0.62);
        c.lineTo(cx + tw / 2 - 2, top - th * 0.5);
        c.closePath();
      };
      const fill = g.createLinearGradient(0, top, 0, top + th);
      fill.addColorStop(0, shade(base, v * 0.65));
      fill.addColorStop(0.6, shade(base, v));
      fill.addColorStop(1, shade(base, v * 1.18));
      g.fillStyle = fill;
      path(g);
      g.fill();
      g.save();
      g.clip();
      dabs(s, [cx - tw / 2, top, tw, th], 10, 2, 7, [shade(base, 1.25), shade(base, 0.75)], 0.3);
      if (r() < 0.1) {
        dabs(s, [cx - tw / 2, top + th * 0.5, tw, th * 0.5], 6, 3, 8, ['#5a6a2a', '#7a8a3a'], 0.5);
      }
      g.restore();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40,10,6,0.8)';
      path(g);
      g.stroke();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255,200,160,0.5)';
      g.beginPath();
      g.moveTo(cx - tw / 2 + 8, top + th * 0.7);
      g.quadraticCurveTo(cx - tw / 2 + 8, top + th, cx, top + th);
      g.stroke();
    }
  }
  mask(s, false, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * Chunky slates in rows, chipped at the edges, light enough to be tinted
 * blue grey or anthracite, as WoW's Elwynn roofs.
 * @param {!Object} s
 */
function slates(s) {
  const [x, y, w, h] = place(s, 'roofSlate', 512, 512);
  const {g, r} = s;
  g.fillStyle = '#3a3c40';
  g.fillRect(x, y, w, h);
  const th = 64;
  for (let row = Math.ceil(h / th); row >= 0; row--) {
    const top = y + row * th;
    let cx = x - r() * 40;
    while (cx < x + w) {
      const tw = 56 + r() * 30;
      const v = 0.82 + r() * 0.28;
      const drop = r() * 6;
      const path = c => {
        c.beginPath();
        c.moveTo(cx + 2, top - 4);
        c.lineTo(cx + tw - 2, top - 4);
        c.lineTo(cx + tw - 3, top + th - 4 + drop);
        c.lineTo(cx + tw * 0.5, top + th + drop);
        c.lineTo(cx + 3, top + th - 3);
        c.closePath();
      };
      const fill = g.createLinearGradient(0, top, 0, top + th);
      fill.addColorStop(0, shade('#a8adb8', v * 0.7));
      fill.addColorStop(0.7, shade('#c8ccd4', v));
      fill.addColorStop(1, shade('#e0e4ea', v));
      g.fillStyle = fill;
      path(g);
      g.fill();
      g.save();
      g.clip();
      strokes(s, [cx, top, tw, th], 6, 20, 2, 0.1, ['#f0f2f6', '#8a8e98'], 0.35);
      g.restore();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(20,22,28,0.85)';
      path(g);
      g.stroke();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.moveTo(cx + 5, top + th - 6 + drop * 0.5);
      g.lineTo(cx + tw - 6, top + th - 6 + drop);
      g.stroke();
      cx += tw;
    }
  }
  mask(s, true, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * A solar panel: dark blue cells in a silver frame, with a faint arcane
 * shimmer.
 * @param {!Object} s
 */
function solar(s) {
  const [x, y, w, h] = place(s, 'solar', 192, 320);
  const {g} = s;
  g.fillStyle = '#c0c4c8';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#101828';
  g.fillRect(x + 8, y + 8, w - 16, h - 16);
  const nx = 6;
  const ny = 10;
  const cw = (w - 16) / nx;
  const ch = (h - 16) / ny;
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < ny; k++) {
      const grad = g.createLinearGradient(0, y + 8 + k * ch, 0, y + 8 + (k + 1) * ch);
      grad.addColorStop(0, '#2a3e6a');
      grad.addColorStop(1, '#16223e');
      g.fillStyle = grad;
      g.fillRect(x + 9 + i * cw, y + 9 + k * ch, cw - 2, ch - 2);
    }
  }
  g.fillStyle = 'rgba(140,200,255,0.18)';
  g.beginPath();
  g.moveTo(x + 8, y + h * 0.7);
  g.lineTo(x + w - 8, y + h * 0.25);
  g.lineTo(x + w - 8, y + h * 0.42);
  g.lineTo(x + 8, y + h * 0.87);
  g.fill();
  mask(s, false, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * A dormer front: plaster round a small white casement.
 * @param {!Object} s
 */
function dormer(s) {
  const [x, y, w, h] = place(s, 'dormer', 192, 256);
  plaster(s, [x, y, w, h]);
  const ww = 96;
  const wh = 140;
  const wx = x + (w - ww) / 2;
  const wy = y + 70;
  s.g.fillStyle = '#20160e';
  s.g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
  casement(s, wx, wy, ww, wh);
  done(s);
}

/**
 * A big modern window in a chunky dark timber frame, plaster round it.
 * @param {!Object} s
 * @param {string} name
 * @param {number} tall Share of the storey the window takes.
 */
function modernWindow(s, name, tall) {
  const [x, y, w, h] = place(s, name, 256, 320);
  plaster(s, [x, y, w, h]);
  const {g} = s;
  const ww = 150;
  const wh = Math.round(h * tall);
  const wx = x + (w - ww) / 2;
  const wy = y + h - wh - (tall > 0.8 ? 6 : 64);
  g.fillStyle = '#18120c';
  g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
  glass(s, wx, wy, ww, wh);
  // anthracite frame and one mullion, thick like timber
  wood(s, [wx - 16, wy - 18, ww + 32, 20], '#3a3634');
  wood(s, [wx - 16, wy + wh, ww + 32, 16], '#4a4440');
  for (const fx of [wx - 14, wx + ww - 2, wx + ww / 2 - 8]) {
    g.save();
    g.translate(fx, wy);
    g.fillStyle = '#34302e';
    g.fillRect(0, 0, 16, wh);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, 4, wh);
    g.restore();
  }
  mask(s, false, c => c.rect(wx - 16, wy - 18, ww + 32, wh + 34));
  done(s);
}

/**
 * The front door of a new house: dark planks with iron studs and a narrow
 * glass strip beside it.
 * @param {!Object} s
 */
function modernDoor(s) {
  const [x, y, w, h] = place(s, 'modDoor', 256, 320);
  plaster(s, [x, y, w, h]);
  const {g} = s;
  const dw = 104;
  const dh = 236;
  const dx = x + 50;
  const dy = y + h - dh;
  g.fillStyle = '#140e0a';
  g.fillRect(dx - 8, dy - 8, dw + 64, dh + 8);
  for (let k = 0; k < 4; k++) {
    g.save();
    g.translate(dx + (k * dw) / 4, dy + dh);
    g.rotate(-Math.PI / 2);
    wood(s, [0, 0, dh, dw / 4], k % 2 ? '#3e3a38' : '#46403c');
    g.restore();
  }
  for (const by of [dy + 40, dy + dh - 50]) {
    g.fillStyle = '#26221f';
    g.fillRect(dx, by, dw, 12);
    g.fillStyle = '#8a8480';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.arc(dx + 14 + k * 25, by + 6, 3, 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = '#d0c8b8';
  g.fillRect(dx + dw - 18, dy + dh * 0.45, 8, 50);
  glass(s, dx + dw + 14, dy + 6, 36, dh - 12);
  mask(s, false, c => c.rect(dx - 8, dy - 8, dw + 64, dh + 8));
  done(s);
}

/**
 * A garage gate: broad horizontal boards with iron bands, like a sectional
 * door made by orcs.
 * @param {!Object} s
 */
function garageGate(s) {
  const [x, y, w, h] = place(s, 'garage', 320, 256);
  plaster(s, [x, y, w, h]);
  const gx = x + 18;
  const gw = w - 36;
  const gh = 214;
  const gy = y + h - gh;
  s.g.fillStyle = '#120c08';
  s.g.fillRect(gx - 8, gy - 8, gw + 16, gh + 8);
  for (let k = 0; k < 4; k++) {
    wood(s, [gx, gy + (k * gh) / 4, gw, gh / 4], k % 2 ? '#56504a' : '#5e5852');
  }
  for (const fx of [gx + 30, gx + gw - 40]) {
    s.g.fillStyle = '#2a2624';
    s.g.fillRect(fx, gy, 10, gh);
  }
  mask(s, false, c => c.rect(gx - 8, gy - 8, gw + 16, gh + 8));
  done(s);
}

/**
 * Paving for drives, paths and squares, kept, not tinted.
 * @param {!Object} s
 * @param {string} name
 * @param {string} base
 * @param {number} bw Stone width in pixels.
 * @param {number} bh Stone height.
 * @param {boolean} bond Stones in running bond.
 */
function paving(s, name, base, bw, bh, bond) {
  const [x, y, w, h] = place(s, name, 256, 256);
  const {g, r} = s;
  g.fillStyle = shade(base, 0.55);
  g.fillRect(x, y, w, h);
  for (let row = 0; row * bh < h; row++) {
    const off = bond && row % 2 ? bw / 2 : 0;
    for (let col = -1; col * bw < w; col++) {
      const sx = x + col * bw + off;
      const sy = y + row * bh;
      const v = 0.88 + r() * 0.22;
      g.fillStyle = shade(base, v);
      g.fillRect(sx + 2, sy + 2, bw - 4, bh - 4);
      g.fillStyle = shade(base, v * 1.18, 0.7);
      g.fillRect(sx + 2, sy + 2, bw - 4, 2);
      dabs(s, [sx + 2, sy + 2, bw - 4, bh - 4], 3, 1, 4, [shade(base, 0.8), shade(base, 1.2)], 0.3);
    }
  }
  mask(s, false, c => c.rect(x, y, w, h));
  done(s);
}

/**
 * A board with letters in gold, for "Rathaus" by the door and Flo's sign.
 * @param {!Object} s
 * @param {string} name
 * @param {string} text
 * @param {boolean} board Painted on planks, or straight on plaster.
 */
function lettering(s, name, text, board) {
  const [x, y, w, h] = place(s, name, 512, 128);
  const {g} = s;
  if (board) {
    for (let k = 0; k < 3; k++) {
      wood(s, [x, y + (k * h) / 3, w, h / 3], k % 2 ? '#7a5030' : '#845a36');
    }
    g.strokeStyle = '#2a1a10';
    g.lineWidth = 12;
    g.strokeRect(x + 6, y + 6, w - 12, h - 12);
  } else {
    plaster(s, [x, y, w, h]);
  }
  let size = board ? 58 : 64;
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  size = Math.floor((size * (w - 50)) / Math.max(w - 50, g.measureText(text).width));
  g.font = `bold ${size}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 8;
  g.strokeStyle = board ? '#1a0e08' : 'rgba(0,0,0,0)';
  g.strokeText(text, x + w / 2, y + h / 2 + 4);
  g.fillStyle = board ? '#f0c050' : '#3a2a22';
  g.fillText(text, x + w / 2, y + h / 2 + 4);
  if (!board) {
    mask(s, false, c => {
      c.font = g.font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#000';
      c.fillText(text, x + w / 2, y + h / 2 + 4);
    });
  }
  done(s);
}

/**
 * The notice board in the passage: a wooden frame behind glass, notes
 * pinned in it, like a quest board.
 * @param {!Object} s
 */
function notices(s) {
  const [x, y, w, h] = place(s, 'notice', 256, 192);
  const {g, r} = s;
  wood(s, [x, y, w, h], '#5a3a22');
  g.fillStyle = '#c8b088';
  g.fillRect(x + 16, y + 16, w - 32, h - 32);
  for (let k = 0; k < 7; k++) {
    const nx = x + 24 + r() * (w - 90);
    const ny = y + 22 + r() * (h - 90);
    g.save();
    g.translate(nx + 30, ny + 34);
    g.rotate((r() - 0.5) * 0.3);
    g.fillStyle = ['#f4ecd8', '#f0e0a8', '#e8e8f0', '#f4d8c8'][k % 4];
    g.fillRect(-30, -34, 60, 68);
    g.fillStyle = 'rgba(60,40,30,0.6)';
    for (let l = 0; l < 5; l++) {
      g.fillRect(-22, -22 + l * 10, 30 + r() * 14, 3);
    }
    g.fillStyle = '#b02018';
    g.beginPath();
    g.arc(0, -30, 4, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = 'rgba(200,230,255,0.15)';
  g.fillRect(x + 16, y + 16, w - 32, h - 32);
  done(s);
}

/**
 * Paints the atlas and turns it into a texture with the mask in alpha.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintHomes() {
  const s = surface();
  armsBanner(s);
  villageMap(s, MAP);
  beaverTails(s);
  slates(s);
  rathausWindow(s, 'thWin', false);
  rathausWindow(s, 'thWinBars', true);
  rathausDoor(s);
  rathausGable(s);
  modernWindow(s, 'modWin', 0.55);
  modernWindow(s, 'modTall', 0.88);
  modernDoor(s);
  garageGate(s);
  let rect = place(s, 'plaster', 256, 256);
  plaster(s, rect);
  done(s);
  rect = place(s, 'sand', 256, 256);
  ashlar(s, rect, 42);
  done(s);
  dormer(s);
  solar(s);
  paving(s, 'pavers', '#9a9894', 32, 64, true);
  paving(s, 'cobble', '#b8a88c', 64, 64, false);
  paving(s, 'slabs', '#c4c0b8', 128, 64, true);
  lettering(s, 'thName', 'Rathaus', false);
  lettering(s, 'hqSign', 'Flos Hauptquartier', true);
  notices(s);
  rect = place(s, 'beam', 128, 64);
  wood(s, rect, '#4a2e1c');
  done(s);
  const img = s.g.getImageData(0, 0, S, S).data;
  const m = s.mk.getImageData(0, 0, S, S).data;
  for (let i = 3; i < img.length; i += 4) {
    img[i] = 128 + (m[i - 3] >> 1);
  }
  const map = new THREE.DataTexture(img, S, S);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return {map, tile: s.tiles, canvas: s.g.canvas};
}
