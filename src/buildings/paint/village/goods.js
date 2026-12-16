import {TAU, bevel, shadeHex as shade, speckles, strokes} from '../brushes.js';
import {grain, rivets} from './brushes.js';

/**
 * A row of goods standing on a shelf line: jars with lids, boxes, bottles
 * or fruit heaped in baskets.
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} base The shelf line.
 * @param {number} w
 * @param {string} kind
 */
export function goodsRow(atlas, x, base, w, kind) {
  const {g, r} = atlas;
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
        bevel(atlas, px, base - bh, bw, bh, c, 2);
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

/** Beams and logs, planks to tint. */
export function woods(atlas) {
  for (const [name, base] of [
    ['wood', '#8a5a32'],
    ['woodDark', '#4f3019'],
    ['woodLight', '#c09060'],
  ]) {
    const b = atlas.place(name, 256, 64);
    grain(atlas, b, base);
    atlas.mask(b, false);
    atlas.done();
  }
  const b = atlas.place('planks', 256, 256);
  for (let i = 0; i < 256; i += 42) {
    grain(atlas, [b[0] + i, b[1], 42, 256], '#d8c0a0');
  }
  atlas.g.fillStyle = 'rgba(0,0,0,0.5)';
  for (let i = 0; i < 256; i += 42) {
    atlas.g.fillRect(b[0] + i, b[1], 3, 256);
  }
  // the grain runs across; turn the strokes to run along the boards
  atlas.mask(b, true);
  atlas.done();
}

/** A wooden crate side, and crates full of fruit and greens seen from above. */
export function goods(atlas) {
  let b = atlas.place('crate', 128, 128);
  let [x, y] = b;
  for (let j = 0; j < 128; j += 32) {
    grain(atlas, [x, y + j, 128, 32], '#b08050');
  }
  atlas.g.strokeStyle = '#4a2e18';
  atlas.g.lineWidth = 10;
  atlas.g.strokeRect(x + 5, y + 5, 118, 118);
  atlas.g.beginPath();
  atlas.g.moveTo(x + 10, y + 118);
  atlas.g.lineTo(x + 118, y + 10);
  atlas.g.stroke();
  rivets(atlas, x + 8, y + 8, x + 120, y + 8, 2, 4);
  rivets(atlas, x + 8, y + 120, x + 120, y + 120, 2, 4);
  atlas.mask(b, false);
  atlas.done();
  for (const [name, colors, size] of [
    ['apples', ['#d8302a', '#e85a2a', '#b82018', '#f0c030'], 13],
    ['greens', ['#5aa83a', '#3a8a2a', '#8ac850', '#e8e0a0'], 15],
    ['carrots', ['#f08a2a', '#e86a1a', '#4a9a3a'], 9],
  ]) {
    b = atlas.place(name, 128, 128);
    [x, y] = b;
    atlas.g.fillStyle = '#3a2414';
    atlas.g.fillRect(...b);
    for (let i = 0; i < 70; i++) {
      const px = x + 10 + atlas.r() * 108;
      const py = y + 10 + atlas.r() * 108;
      atlas.g.fillStyle = 'rgba(0,0,0,0.4)';
      atlas.g.beginPath();
      atlas.g.arc(px + 2, py + 3, size, 0, TAU);
      atlas.g.fill();
      atlas.g.fillStyle = colors[(atlas.r() * colors.length) | 0];
      atlas.g.beginPath();
      atlas.g.arc(px, py, size, 0, TAU);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(255,255,255,0.4)';
      atlas.g.beginPath();
      atlas.g.arc(px - size * 0.35, py - size * 0.35, size * 0.3, 0, TAU);
      atlas.g.fill();
    }
    atlas.g.strokeStyle = '#8a5a30';
    atlas.g.lineWidth = 12;
    atlas.g.strokeRect(x + 6, y + 6, 116, 116);
    atlas.mask(b, false);
    atlas.done();
  }
  b = atlas.place('sack', 128, 128);
  atlas.g.fillStyle = '#d8c8a8';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 128; i += 4) {
    atlas.g.fillStyle = 'rgba(80,60,30,0.18)';
    atlas.g.fillRect(b[0] + i, b[1], 2, 128);
    atlas.g.fillRect(b[0], b[1] + i, 128, 2);
  }
  speckles(atlas, b, 30, 6, 18, ['#b8a888', '#f0e4c8'], 0.3);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('barrel', 128, 128);
  [x, y] = b;
  for (let i = 0; i < 128; i += 21) {
    grain(atlas, [x + i, y, 21, 128], '#9a6a3a');
  }
  for (const by of [16, 100]) {
    atlas.g.fillStyle = '#2e2a2c';
    atlas.g.fillRect(x, y + by, 128, 12);
    rivets(atlas, x + 8, y + by + 6, x + 120, y + by + 6, 4, 3);
  }
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('barrelTop', 64, 64);
  grain(atlas, b, '#8a5a30');
  atlas.g.strokeStyle = '#2e2a2c';
  atlas.g.lineWidth = 6;
  atlas.g.beginPath();
  atlas.g.arc(b[0] + 32, b[1] + 32, 27, 0, TAU);
  atlas.g.stroke();
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('cloth', 128, 128);
  atlas.g.fillStyle = '#f0ece4';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 60, 40, 2, Math.PI / 2, ['#d8d0c4', '#ffffff'], 0.4);
  const grad = atlas.g.createLinearGradient(0, b[1], 0, b[1] + 128);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  atlas.done();
  // stripes for awnings: tint shows on the light stripes
  b = atlas.place('stripes', 128, 128);
  [x, y] = b;
  for (let i = 0; i < 128; i += 32) {
    atlas.g.fillStyle = '#f2ead8';
    atlas.g.fillRect(x + i, y, 16, 128);
    atlas.g.fillStyle = '#f4f4f4';
    atlas.g.fillRect(x + i + 16, y, 16, 128);
    atlas.mk.fillStyle = '#fff';
    atlas.mk.fillRect(x + i + 16, y, 16, 128);
  }
  strokes(atlas, b, 40, 30, 2, Math.PI / 2, ['#c8c0b0'], 0.3);
  atlas.done();
}

/** Grey interlocking pavers to tint, for car parks and the yard. */
export function paving(atlas) {
  const b = atlas.place('paving', 256, 256);
  const [x, y] = b;
  atlas.g.fillStyle = '#6a6660';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 9; i++) {
      const px = x + i * 32 + (j % 2) * 16;
      const py = y + j * 32;
      atlas.g.fillStyle = shade('#c8c4bc', 0.85 + atlas.r() * 0.2);
      atlas.g.beginPath();
      atlas.g.roundRect(px + 2, py + 2, 28, 28, 4);
      atlas.g.fill();
    }
  }
  speckles(atlas, b, 60, 4, 16, ['#5a5040', '#8a8070'], 0.15);
  atlas.mask(b, true);
  atlas.done();
}

/** The face of a shop shelf: cans, jars, bottles and boxes in rows. */
export function shelf(atlas) {
  const b = atlas.place('shelf', 256, 256);
  const [x, y, w] = b;
  grain(atlas, [x, y, w, 256], '#6a4a2a');
  ['bottles', 'jars', 'boxes', 'fruit'].forEach((kind, row) => {
    const sy = y + 6 + row * 62;
    atlas.g.fillStyle = '#2a1a10';
    atlas.g.fillRect(x + 6, sy, w - 12, 48);
    goodsRow(atlas, x + 10, sy + 48, w - 20, kind);
    bevel(atlas, x + 4, sy + 48, w - 8, 12, '#8a6a42', 3);
  });
  atlas.mask(b, false);
  atlas.done();
}

/** Bricks for chimneys. */
export function bricks(atlas) {
  const b = atlas.place('brick', 128, 128);
  const [x, y] = b;
  atlas.g.fillStyle = '#4a3a34';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 4; i++) {
      bevel(atlas, x + i * 40 + (j % 2) * 20 + 2, y + j * 16 + 2, 36, 12, shade('#b85a3a', 0.8 + atlas.r() * 0.3), 2);
    }
  }
  atlas.mask(b, false);
  atlas.done();
}
