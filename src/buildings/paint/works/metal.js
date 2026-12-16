import {TAU, speckles} from '../brushes.js';
import {bevel, rivets, streaks} from './brushes.js';

/** Riveted iron plates to tint: seams, bolts, wear on the edges. */
export function ironPlates(atlas) {
  const b = atlas.place('iron', 256, 256, true);
  const [x, y] = b;
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 2; k++) {
      bevel(atlas, x + i * 128, y + k * 128, 128, 128, '#c4c4c4', 6);
      rivets(atlas, x + i * 128 + 12, y + k * 128 + 12, x + i * 128 + 116, y + k * 128 + 12, 6, 4, '#8a8a8a');
      rivets(atlas, x + i * 128 + 12, y + k * 128 + 116, x + i * 128 + 116, y + k * 128 + 116, 6, 4, '#8a8a8a');
    }
  }
  speckles(atlas, b, 80, 3, 14, ['#e0e0e0', '#9a9a9a'], 0.25);
  streaks(atlas, b, 10, '#3a3a3a', 0.25, 4);
  atlas.done();
}

/** Dark iron with a row of bolts, for bands and edges. */
export function ironBand(atlas) {
  const b = atlas.place('ironBand', 256, 64, false);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#3c3c42', 5);
  rivets(atlas, x + 12, y + h / 2, x + w - 12, y + h / 2, 10, 5, '#6a6a72');
  atlas.done();
}

/** A box girder's side to tint: stiffeners every so often and rivet rows. */
export function girder(atlas) {
  const b = atlas.place('girder', 512, 128, true);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#f0f0f0');
  grad.addColorStop(0.15, '#d0d0d0');
  grad.addColorStop(1, '#9a9a9a');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  for (let i = 0; i < w; i += 64) {
    bevel(atlas, x + i + 28, y + 8, 8, h - 16, '#b4b4b4', 2);
  }
  rivets(atlas, x + 6, y + 8, x + w - 6, y + 8, 40, 2.6, '#8a8a8a');
  rivets(atlas, x + 6, y + h - 8, x + w - 6, y + h - 8, 40, 2.6, '#8a8a8a');
  streaks(atlas, b, 10, '#5a3a20', 0.25, 3);
  atlas.done();
}

/** Yellow and black warning stripes. */
export function hazard(atlas) {
  const b = atlas.place('hazard', 256, 64, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1a1a1a';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#f2c414';
  for (let i = -h; i < w + h; i += 48) {
    atlas.g.beginPath();
    atlas.g.moveTo(x + i, y + h);
    atlas.g.lineTo(x + i + 24, y + h);
    atlas.g.lineTo(x + i + 24 + h, y);
    atlas.g.lineTo(x + i + h, y);
    atlas.g.fill();
  }
  speckles(atlas, b, 30, 2, 8, ['#4a4030', '#8a7a50'], 0.3);
  atlas.done();
}

/** Polished brass with a dark edge. */
export function brass(atlas) {
  const b = atlas.place('brass', 128, 128, false);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#f8e08a');
  grad.addColorStop(0.35, '#c8962c');
  grad.addColorStop(0.6, '#e8c060');
  grad.addColorStop(1, '#7a5418');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 20, 3, 10, ['#5a8a6a', '#4a3a1a'], 0.25);
  atlas.done();
}

/** A gear wheel of brass on dark iron: teeth, spokes and a hub. */
export function cog(atlas) {
  const b = atlas.place('cog', 256, 256, false);
  const [x, y] = b;
  const cx = x + 128;
  const cy = y + 128;
  atlas.g.fillStyle = '#26262a';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#5a4214';
  atlas.g.beginPath();
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU;
    const rr = k % 4 < 2 ? 124 : 104;
    atlas.g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  atlas.g.fill();
  const grad = atlas.g.createLinearGradient(x, y, x + 256, y + 256);
  grad.addColorStop(0, '#f2d47a');
  grad.addColorStop(0.5, '#b8862a');
  grad.addColorStop(1, '#6a4a14');
  atlas.g.fillStyle = grad;
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 104, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#26262a';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5;
    atlas.g.beginPath();
    atlas.g.arc(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62, 24, 0, TAU);
    atlas.g.fill();
  }
  atlas.g.strokeStyle = '#5a3a10';
  atlas.g.lineWidth = 6;
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 92, 0, TAU);
  atlas.g.stroke();
  atlas.g.fillStyle = '#3a3a40';
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 26, 0, TAU);
  atlas.g.fill();
  rivets(atlas, cx, cy, cx, cy, 1, 12, '#8a8a90');
  atlas.done();
}

/** A pressure gauge: brass rim, white face, a red needle. */
export function gauge(atlas) {
  const b = atlas.place('gauge', 128, 128, false);
  const [x, y] = b;
  atlas.g.fillStyle = '#2a2a2e';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#c8962c';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 60, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#f4f0e0';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 48, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = '#2a2a2a';
  atlas.g.lineWidth = 2;
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
    atlas.g.beginPath();
    atlas.g.moveTo(x + 64 + Math.cos(a) * 40, y + 64 + Math.sin(a) * 40);
    atlas.g.lineTo(x + 64 + Math.cos(a) * 46, y + 64 + Math.sin(a) * 46);
    atlas.g.stroke();
  }
  atlas.g.strokeStyle = '#c81a10';
  atlas.g.lineWidth = 4;
  atlas.g.beginPath();
  atlas.g.moveTo(x + 64, y + 64);
  atlas.g.lineTo(x + 94, y + 40);
  atlas.g.stroke();
  atlas.done();
}

/** A grating of a catwalk, dark bars on light. */
export function grating(atlas) {
  const b = atlas.place('grate', 128, 128, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1c1c20';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#7a7c82';
  for (let i = 0; i < w; i += 12) {
    atlas.g.fillRect(x + i, y, 4, h);
  }
  for (let i = 0; i < h; i += 32) {
    atlas.g.fillRect(x, y + i, w, 3);
  }
  atlas.done();
}

/** The belt with sand and gravel on it. */
export function belt(atlas) {
  const b = atlas.place('belt', 128, 256, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#26262a';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#b8a078';
  atlas.g.fillRect(x + 20, y, w - 40, h);
  speckles(atlas, [x + 20, y, w - 40, h], 400, 1, 4, ['#8a7a5a', '#d8c8a0', '#6a6050', '#c8b080'], 0.8);
  atlas.done();
}

/** Rubber and dark oily iron. */
export function dark(atlas) {
  const b = atlas.place('dark', 64, 64, false);
  atlas.g.fillStyle = '#1e1e22';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 20, 2, 8, ['#2e2e34', '#121214'], 0.5);
  atlas.done();
}

/** A flat colour to tint, and glowing glass. */
export function flats(atlas) {
  let b = atlas.place('white', 64, 64, true);
  atlas.g.fillStyle = '#f4f4f4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 20, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  atlas.done();
  b = atlas.place('glow', 64, 64, true);
  atlas.g.fillStyle = '#ffffff';
  atlas.g.fillRect(...b);
  atlas.done();
  b = atlas.place('glass', 64, 64, false);
  const grad = atlas.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1] + 64);
  grad.addColorStop(0, '#8aaac0');
  grad.addColorStop(1, '#1c2a38');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  atlas.done();
  b = atlas.place('woodDark', 64, 64, false);
  bevel(atlas, b[0], b[1], 64, 64, '#3a3a40', 4);
  atlas.done();
}

/** Sand or gravel heaped in a bunker, to tint. */
export function heap(atlas) {
  const b = atlas.place('heap', 256, 256, true);
  atlas.g.fillStyle = '#d8d0c0';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 900, 1, 4, ['#a8a090', '#ece4d4', '#8a8274', '#fff8ec'], 0.6);
  speckles(atlas, b, 40, 10, 30, ['#b8b0a0', '#f0e8d8'], 0.25);
  atlas.done();
}

/** Concrete of a yard to tint: joints, cracks, oil. */
export function yardConcrete(atlas) {
  const b = atlas.place('yardConc', 256, 256, true);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d8d6d0';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 220, 6, 30, ['#e2e0da', '#cecbc4', '#d4d2cc'], 0.35);
  speckles(atlas, b, 600, 0.6, 1.6, ['#9a968e', '#b0aca4'], 0.5);
  speckles(atlas, b, 4, 10, 26, ['#5a5650'], 0.14);
  atlas.g.fillStyle = 'rgba(90,86,80,0.55)';
  atlas.g.fillRect(x, y, w, 2);
  atlas.g.fillRect(x, y, 2, h);
  atlas.done();
}
