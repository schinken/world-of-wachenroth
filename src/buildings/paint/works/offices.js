import {shadeHex as shade, speckles} from '../brushes.js';
import {bevel, keep, streaks} from './brushes.js';
import {KR_BLUE} from './style.js';

/**
 * One storey of the head office: a cream spandrel, then a ribbon window in
 * blue frames under a dark louvre box.
 */
export function officeBay(atlas) {
  const b = atlas.place('hqBay', 256, 256, true);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#f0ead8';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 120, 4, 18, ['#f6f2e4', '#e4dcc8'], 0.35);
  keep(atlas, x, y + 40, w, 150);
  atlas.g.fillStyle = '#4a4e58';
  atlas.g.fillRect(x, y + 40, w, 18);
  bevel(atlas, x, y + 58, w, 132, KR_BLUE, 5);
  for (let i = 0; i < 2; i++) {
    const px = x + i * 128;
    const grad = atlas.g.createLinearGradient(px, y + 64, px + 128, y + 184);
    grad.addColorStop(0, '#b4ccdc');
    grad.addColorStop(0.5, '#4a627a');
    grad.addColorStop(1, '#283848');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px + 10, y + 66, 108, 116);
    atlas.g.fillStyle = KR_BLUE;
    atlas.g.fillRect(px + 62, y + 66, 5, 116);
    atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
    atlas.g.beginPath();
    atlas.g.moveTo(px + 14, y + 70);
    atlas.g.lineTo(px + 44, y + 70);
    atlas.g.lineTo(px + 14, y + 110);
    atlas.g.fill();
  }
  bevel(atlas, x, y + 190, w, 10, '#c8c4b8', 3);
  streaks(atlas, [x, y + 200, w, 56], 8, '#8a8270', 0.2, 3);
  atlas.done();
}

/** A storey of the front office: white plaster, a window under grey louvres. */
export function frontBay(atlas) {
  const b = atlas.place('frontBay', 256, 256, true);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#f6f4ee';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 100, 4, 18, ['#ffffff', '#e8e6de'], 0.35);
  keep(atlas, x + 20, y + 40, w - 40, 170);
  // louvres half down
  bevel(atlas, x + 20, y + 40, w - 40, 18, '#9a9ca2', 3);
  for (let k = 58; k < 130; k += 8) {
    const grad = atlas.g.createLinearGradient(0, y + k, 0, y + k + 8);
    grad.addColorStop(0, '#c8cacc');
    grad.addColorStop(1, '#7a7c82');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + 22, y + k, w - 44, 8);
  }
  bevel(atlas, x + 20, y + 130, w - 40, 80, '#6a4a32', 5);
  const grad = atlas.g.createLinearGradient(x, y + 130, x + w, y + 210);
  grad.addColorStop(0, '#a8c0d0');
  grad.addColorStop(1, '#2a3a4a');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x + 30, y + 138, w - 60, 64);
  atlas.g.fillStyle = '#6a4a32';
  atlas.g.fillRect(x + w / 2 - 3, y + 138, 6, 64);
  bevel(atlas, x + 14, y + 210, w - 28, 8, '#d8d6d0', 2);
  atlas.done();
}

/** Plaster to tint. */
export function plaster(atlas) {
  const b = atlas.place('plaster', 128, 128, true);
  atlas.g.fillStyle = '#f2f0ea';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 120, 3, 14, ['#ffffff', '#e2e0d8', '#ecebe4'], 0.4);
  speckles(atlas, b, 160, 0.6, 1.4, ['#b8b6ae'], 0.4);
  atlas.done();
}

/** The glass entrance: two doors, a fanlight, brushed steel. */
export function entrance(atlas) {
  const b = atlas.place('entrance', 256, 256, false);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#a8acb2', 6);
  for (let i = 0; i < 2; i++) {
    const px = x + 12 + i * 116;
    const grad = atlas.g.createLinearGradient(px, y, px + 116, y + h);
    grad.addColorStop(0, '#c8dce8');
    grad.addColorStop(0.4, '#4a6a84');
    grad.addColorStop(1, '#1e2c3a');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px, y + 60, 108, h - 72);
    atlas.g.fillRect(px, y + 12, 108, 40);
    atlas.g.fillStyle = '#d8dce0';
    atlas.g.fillRect(px + (i ? 6 : 96), y + 130, 6, 50);
  }
  atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
  atlas.g.fillRect(x + 20, y + 66, 18, 100);
  atlas.done();
}

/** Grey concrete blocks, as Röckelein casts them, for low walls; to tint. */
export function blocksWall(atlas) {
  const b = atlas.place('stoneWall', 256, 128, true);
  const [x, y] = b;
  atlas.g.fillStyle = '#6a6862';
  atlas.g.fillRect(...b);
  for (let row = 0; row < 4; row++) {
    for (let i = -1; i < 4; i++) {
      const bx = x + i * 80 + (row % 2) * 40;
      bevel(atlas, bx + 2, y + row * 32 + 2, 76, 28, shade('#c4c0b6', 0.9 + atlas.r() * 0.2), 3);
      speckles(atlas, [bx + 4, y + row * 32 + 4, 72, 24], 30, 0.6, 1.6, ['#8a8680', '#d8d4ca'], 0.6);
    }
  }
  atlas.done();
}

/** Röckelein paving stones to tint: a herringbone of grey and anthracite. */
export function paving(atlas) {
  const b = atlas.place('paving', 256, 256, true);
  const [x, y] = b;
  atlas.g.fillStyle = '#a8a49c';
  atlas.g.fillRect(...b);
  for (let row = 0; row < 16; row++) {
    for (let i = 0; i < 8; i++) {
      const f = 0.82 + atlas.r() * 0.3;
      const tone = (row + i) % 7 === 0 ? '#b4b0a8' : '#dedad2';
      if ((row + i) % 2) {
        bevel(atlas, x + i * 32 + 1, y + row * 16 + 1, 30, 14, shade(tone, f), 2);
      } else {
        bevel(atlas, x + i * 32 + 1, y + row * 16 + 1, 14, 14, shade(tone, f), 2);
        bevel(atlas, x + i * 32 + 17, y + row * 16 + 1, 14, 14, shade(tone, f * 0.95), 2);
      }
    }
  }
  atlas.done();
}

/** Bell bronze: dark green-brown with a lit flank. */
export function bronze(atlas) {
  const b = atlas.place('bronze', 128, 128, false);
  const [x, , w] = b;
  const grad = atlas.g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#4a3a20');
  grad.addColorStop(0.35, '#d8b060');
  grad.addColorStop(0.55, '#a07a34');
  grad.addColorStop(1, '#3a2c18');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 2, 8, ['#4a7a5a', '#5a8a6a'], 0.35);
  atlas.done();
}
