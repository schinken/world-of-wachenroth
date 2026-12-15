import {dabs, shade} from '../brushes.js';
import {casement, plaster, strokes} from './materials.js';

/**
 * Beaver-tail roof tiles: rows of round-ended tiles in warm orange red,
 * chunky, with moss here and there. Kept, not tinted.
 * @param {!Object} s
 */
export function beaverTails(s) {
  const [x, y, w, h] = s.place('roofRed', 512, 512);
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
  s.maskPath(false, c => c.rect(x, y, w, h));
  s.done();
}

/**
 * Chunky slates in rows, chipped at the edges, light enough to be tinted
 * blue grey or anthracite, as WoW's Elwynn roofs.
 * @param {!Object} s
 */
export function slates(s) {
  const [x, y, w, h] = s.place('roofSlate', 512, 512);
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
  s.maskPath(true, c => c.rect(x, y, w, h));
  s.done();
}

/**
 * A solar panel: dark blue cells in a silver frame, with a faint arcane
 * shimmer.
 * @param {!Object} s
 */
export function solar(s) {
  const [x, y, w, h] = s.place('solar', 192, 320);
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
  s.maskPath(false, c => c.rect(x, y, w, h));
  s.done();
}

/**
 * A dormer front: plaster round a small white casement.
 * @param {!Object} s
 */
export function dormer(s) {
  const [x, y, w, h] = s.place('dormer', 192, 256);
  plaster(s, [x, y, w, h]);
  const ww = 96;
  const wh = 140;
  const wx = x + (w - ww) / 2;
  const wy = y + 70;
  s.g.fillStyle = '#20160e';
  s.g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
  casement(s, wx, wy, ww, wh);
  s.done();
}
