import {TAU, bevel, shadeHex as shade, speckles} from '../brushes.js';
import {strokes} from './brushes.js';

/** Red parasol cloth with a white rim, kept in its colour. */
export function parasol(atlas) {
  const b = atlas.place('parasol', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#c8282a';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 40, 40, 3, Math.PI / 2, ['#a81e20', '#e04040'], 0.4);
  atlas.g.fillStyle = '#f2ece0';
  atlas.g.fillRect(x, y + h - 14, w, 10);
  atlas.mask(b, false);
  atlas.done();
}

/** Flat roof: grey membrane with seams and a scatter of gravel. */
export function roofFlat(atlas) {
  const b = atlas.place('roofFlat', 256, 256);
  const [x, y, , h] = b;
  atlas.g.fillStyle = '#d2d2cc';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 10, 30, ['#dcdcd6', '#bcbcb6', '#e4e2da'], 0.4);
  speckles(atlas, b, 500, 0.6, 1.8, ['#6a6a66', '#c8c6c0'], 0.6);
  atlas.g.fillStyle = 'rgba(60,60,58,0.35)';
  for (let i = 0; i < 4; i++) {
    atlas.g.fillRect(x + i * 64, y, 3, h);
  }
  atlas.mask(b, true);
  atlas.done();
}

/** A rooflight dome seen from above: milky plastic in a frame. */
export function dome(atlas) {
  const b = atlas.place('dome', 64, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d8dcdc';
  atlas.g.fillRect(...b);
  const g2 = atlas.g.createRadialGradient(x + 24, y + 24, 2, x + 32, y + 32, 34);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(1, '#a8b8c0');
  atlas.g.fillStyle = g2;
  atlas.g.fillRect(x + 6, y + 6, w - 12, h - 12);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Concrete pavers in a herringbone, 2.5 m square: grey for the bays,
 * grey for the walks. With a line of light stones on the left for the bays.
 * @param {!Object} atlas
 * @param {string} name
 * @param {string} base
 * @param {boolean} line
 */
export function pavers(atlas, name, base, line) {
  const b = atlas.place(name, 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = shade(base, 0.55);
  atlas.g.fillRect(...b);
  const s = 16;
  for (let j = -1; j < h / s + 1; j++) {
    for (let i = -1; i < w / s + 1; i++) {
      const px = x + i * s;
      const py = y + j * s;
      const across = (i + j) % 2 === 0;
      atlas.g.fillStyle = shade(base, 0.82 + atlas.r() * 0.3);
      atlas.g.beginPath();
      if (across) {
        atlas.g.roundRect(px + 1, py + 1, s * 2 - 2, s - 2, 3);
      } else {
        atlas.g.roundRect(px + 1, py + 1, s - 2, s * 2 - 2, 3);
      }
      atlas.g.fill();
    }
  }
  speckles(atlas, b, 50, 6, 20, ['#3a3430', '#8a8070'], 0.12);
  if (line) {
    for (let j = 0; j < h; j += 16) {
      bevel(atlas, x, y + j, 14, 15, '#dcd8cc', 2);
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Asphalt: dark grey grit, patches and a crack or two. */
export function asphalt(atlas) {
  const b = atlas.place('asphalt', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#5c5e60';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 40, 14, 40, ['#646668', '#525456', '#6a6a68'], 0.35);
  speckles(atlas, b, 900, 0.5, 1.5, ['#3a3a3c', '#8a8a88', '#76787a'], 0.6);
  atlas.g.strokeStyle = 'rgba(30,30,30,0.6)';
  atlas.g.lineWidth = 1.5;
  for (let k = 0; k < 3; k++) {
    let px = x + atlas.r() * w;
    let py = y + atlas.r() * h;
    atlas.g.beginPath();
    atlas.g.moveTo(px, py);
    for (let s = 0; s < 8; s++) {
      px += (atlas.r() - 0.5) * 30;
      py += (atlas.r() - 0.3) * 20;
      atlas.g.lineTo(px, py);
    }
    atlas.g.stroke();
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Painted grass for the strips between the bays. */
export function grassTile(atlas) {
  const b = atlas.place('grass', 256, 256);
  atlas.g.fillStyle = '#5a8a32';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 80, 8, 26, ['#6a9a3a', '#4a7a2a', '#7aa844'], 0.4);
  strokes(atlas, b, 900, 7, 1.6, -Math.PI / 2, ['#8abc4a', '#3a6a22', '#a0c858', '#5a8a2a'], 0.7);
  speckles(atlas, b, 30, 1.5, 3, ['#f0e060', '#ffffff'], 0.8);
  atlas.mask(b, true);
  atlas.done();
}

/** Mulch of a bed under bushes. */
export function mulch(atlas) {
  const b = atlas.place('mulch', 128, 128);
  atlas.g.fillStyle = '#5a3a26';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 300, 6, 2, 0, ['#7a5034', '#3a2416', '#8a6040'], 0.7);
  atlas.mask(b, false);
  atlas.done();
}

/** Leaves of a bush or small tree, to tint. */
export function leaves(atlas) {
  const b = atlas.place('leaves', 128, 128);
  atlas.g.fillStyle = '#7aae48';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 160; i++) {
    const px = b[0] + atlas.r() * 128;
    const py = b[1] + atlas.r() * 128;
    atlas.g.fillStyle = ['#8cc050', '#5a8a32', '#b0d868', '#4a7a2a'][(atlas.r() * 4) | 0];
    atlas.g.beginPath();
    atlas.g.ellipse(px, py, 7, 4, atlas.r() * 3, 0, TAU);
    atlas.g.fill();
  }
  speckles(atlas, b, 20, 6, 14, ['#c8e070'], 0.15);
  atlas.mask(b, true);
  atlas.done();
}

/** Bark for trunks and posts. */
export function bark(atlas) {
  const b = atlas.place('bark', 64, 128);
  atlas.g.fillStyle = '#5a4030';
  atlas.g.fillRect(...b);
  strokes(atlas, b, 80, 20, 3, Math.PI / 2, ['#3a2a1e', '#7a5a40'], 0.6);
  atlas.mask(b, false);
  atlas.done();
}
