import {TAU, bevel, speckles, strokes} from '../brushes.js';
import {grain, rivets} from './brushes.js';

/** A lattice girder to tint: diagonal struts with gussets on dark. */
export function truss(atlas) {
  const b = atlas.place('truss', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1e2024';
  atlas.g.fillRect(...b);
  const bar = (x0, y0, x1, y1, t) => {
    atlas.g.strokeStyle = '#c8c8c8';
    atlas.g.lineWidth = t;
    atlas.g.lineCap = 'butt';
    atlas.g.beginPath();
    atlas.g.moveTo(x0, y0);
    atlas.g.lineTo(x1, y1);
    atlas.g.stroke();
    atlas.mk.strokeStyle = '#fff';
    atlas.mk.lineWidth = t;
    atlas.mk.beginPath();
    atlas.mk.moveTo(x0, y0);
    atlas.mk.lineTo(x1, y1);
    atlas.mk.stroke();
  };
  atlas.mask(b, false);
  bar(x, y + 10, x + w, y + 10, 20);
  bar(x, y + h - 10, x + w, y + h - 10, 20);
  for (let i = 0; i < 4; i++) {
    bar(x + i * 64, y + 10, x + i * 64 + 32, y + h - 10, 12);
    bar(x + i * 64 + 32, y + h - 10, x + i * 64 + 64, y + 10, 12);
  }
  speckles(atlas, b, 50, 2, 6, ['#ffffff', '#909090'], 0.25);
  for (let i = 0; i <= 8; i++) {
    rivets(atlas, x + i * 32, y + (i % 2 ? h - 10 : 10), x + i * 32, y + (i % 2 ? h - 10 : 10), 1, 4);
  }
  atlas.done();
}

/** Sand or gravel heaped up, light, for the tint to colour. */
export function heap(atlas) {
  const b = atlas.place('heap', 256, 256);
  atlas.g.fillStyle = '#d8d4cc';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 260, 6, 22, ['#e4e0d8', '#ccc8c0', '#f0ece4'], 0.35);
  speckles(atlas, b, 1400, 0.8, 2.4, ['#f8f4ec', '#b0aca4', '#9a968e', '#ffffff'], 0.6);
  strokes(atlas, b, 60, 40, 3, 0.1, ['#b8b4ac', '#f4f0e8'], 0.25);
  atlas.mask(b, true);
  atlas.done();
}

/** Coarse grey gravel and pebbles. */
export function gravel(atlas) {
  const b = atlas.place('gravel', 256, 256);
  atlas.g.fillStyle = '#8a8680';
  atlas.g.fillRect(...b);
  const {r} = atlas;
  for (let i = 0; i < 700; i++) {
    const px = b[0] + r() * 256;
    const py = b[1] + r() * 256;
    const rr = 2 + r() * 5;
    const c = ['#a8a49c', '#76726c', '#c4beb4', '#9a9088', '#b0a898'][(r() * 5) | 0];
    atlas.g.fillStyle = 'rgba(30,28,24,0.5)';
    atlas.g.beginPath();
    atlas.g.ellipse(px + 1, py + 1.5, rr, rr * 0.75, 0, 0, TAU);
    atlas.g.fill();
    atlas.g.fillStyle = c;
    atlas.g.beginPath();
    atlas.g.ellipse(px, py, rr, rr * 0.75, r(), 0, TAU);
    atlas.g.fill();
  }
  atlas.mask(b, true);
  atlas.done();
}

/** The smooth top of precast slabs to tint, with lifting loops. */
export function slab(atlas) {
  const b = atlas.place('slab', 256, 256);
  const [x, y] = b;
  atlas.g.fillStyle = '#d4d2cc';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 200, 4, 18, ['#c8c6c0', '#e0ded8'], 0.35);
  speckles(atlas, b, 300, 0.5, 1.5, ['#8a8680'], 0.5);
  atlas.mask(b, true);
  for (const [lx, ly] of [
    [60, 60],
    [196, 60],
    [60, 196],
    [196, 196],
  ]) {
    atlas.g.strokeStyle = '#4a3a2a';
    atlas.g.lineWidth = 4;
    atlas.g.beginPath();
    atlas.g.arc(x + lx, y + ly, 8, Math.PI, 0);
    atlas.g.stroke();
  }
  // the lattice girders of a filigree slab
  atlas.g.strokeStyle = 'rgba(90,70,50,0.8)';
  atlas.g.lineWidth = 3;
  for (const lx of [40, 128, 216]) {
    atlas.g.beginPath();
    for (let k = 0; k <= 16; k++) {
      atlas.g.lineTo(x + lx + (k % 2 ? 6 : -6), y + k * 16);
    }
    atlas.g.stroke();
  }
  atlas.done();
}

/** Stacked hollow concrete blocks to tint. */
export function blocks(atlas) {
  const b = atlas.place('blocks', 256, 256);
  const [x, y] = b;
  atlas.g.fillStyle = '#8a8884';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = -1; i < 5; i++) {
      const bx = x + i * 64 + (j % 2) * 32;
      bevel(atlas, bx + 2, y + j * 32 + 2, 60, 28, '#d0cec8', 3);
      atlas.g.fillStyle = 'rgba(60,58,54,0.55)';
      atlas.g.fillRect(bx + 12, y + j * 32 + 10, 14, 12);
      atlas.g.fillRect(bx + 36, y + j * 32 + 10, 14, 12);
    }
  }
  speckles(atlas, b, 300, 0.5, 1.8, ['#7a7670'], 0.5);
  atlas.mask(b, true);
  atlas.done();
}

/** The side of a wooden pallet. */
export function pallet(atlas) {
  const b = atlas.place('pallet', 256, 64);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#1a140e';
  atlas.g.fillRect(...b);
  grain(atlas, [x, y, w, 14], '#b8905a');
  grain(atlas, [x, y + 50, w, 14], '#a8804a');
  for (const bx of [0, 112, 224]) {
    grain(atlas, [x + bx, y + 14, 32, 36], '#9a7044');
  }
  atlas.mask(b, false);
  atlas.done();
}

/** The end of a concrete pipe ring, to tint. */
export function pipeEnd(atlas) {
  const b = atlas.place('pipeEnd', 128, 128);
  const [x, y] = b;
  atlas.g.fillStyle = '#d0cec8';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 2, 8, ['#c0beb8', '#e0ded8'], 0.4);
  atlas.g.fillStyle = '#3a3834';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 44, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = 'rgba(255,255,255,0.4)';
  atlas.g.lineWidth = 3;
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 46, Math.PI * 0.9, Math.PI * 1.6);
  atlas.g.stroke();
  atlas.mask(b, true);
  atlas.done();
}

/** A gear wheel on dark iron, for the top of a drum. */
export function cog(atlas) {
  const b = atlas.place('cog', 128, 128);
  const [x, y] = b;
  atlas.g.fillStyle = '#2a2a2e';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#b08a3a';
  atlas.g.beginPath();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    const rr = k % 2 ? 50 : 62;
    atlas.g.lineTo(x + 64 + Math.cos(a) * rr, y + 64 + Math.sin(a) * rr);
  }
  atlas.g.fill();
  atlas.g.fillStyle = '#7a5a24';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 26, 0, TAU);
  atlas.g.fill();
  rivets(atlas, x + 64, y + 64, x + 64, y + 64, 1, 10);
  atlas.mask(b, false);
  atlas.done();
}
