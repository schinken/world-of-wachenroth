import {TAU, shadeHex as shade, speckles, streaks, strokes} from '../brushes.js';
import {bevel, grain, letters, light, rivets} from './brushes.js';

/** An IBC tank: milky plastic, the liquid inside, the galvanised cage. */
export function ibc(atlas) {
  const b = atlas.place('ibc', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e4e2d6';
  atlas.g.fillRect(...b);
  // amber form oil up to two thirds
  const grad = atlas.g.createLinearGradient(0, y + h * 0.35, 0, y + h);
  grad.addColorStop(0, '#c8a860');
  grad.addColorStop(1, '#8a6a30');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x, y + h * 0.35, w, h * 0.65);
  atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
  atlas.g.fillRect(x + 20, y + 10, 30, h - 20);
  // cage
  for (let i = 0; i <= w; i += w / 5) {
    atlas.g.fillStyle = '#5a5c60';
    atlas.g.fillRect(x + i - 4, y, 8, h);
    atlas.g.fillStyle = '#b8bcc0';
    atlas.g.fillRect(x + i - 4, y, 3, h);
  }
  for (let j = 0; j <= h; j += h / 4) {
    atlas.g.fillStyle = '#5a5c60';
    atlas.g.fillRect(x, y + j - 4, w, 8);
    atlas.g.fillStyle = '#b8bcc0';
    atlas.g.fillRect(x, y + j - 4, w, 3);
  }
  // a hand-written label
  atlas.g.fillStyle = '#f8f8f0';
  atlas.g.fillRect(x + w * 0.3, y + h * 0.15, w * 0.4, h * 0.14);
  letters(atlas, 'SCHALÖL', x + w * 0.5, y + h * 0.22, 16, '#c81c1c', 'rgba(0,0,0,0)', w * 0.36);
  atlas.mask(b, false);
  atlas.done();
}

/** A steel drum to tint: two rolling hoops, dents and drips. */
export function barrel(atlas) {
  const b = atlas.place('barrel', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e4e4e0';
  atlas.g.fillRect(...b);
  for (const k of [0.33, 0.66]) {
    atlas.g.fillStyle = 'rgba(0,0,0,0.35)';
    atlas.g.fillRect(x, y + h * k - 3, w, 7);
    atlas.g.fillStyle = 'rgba(255,255,255,0.5)';
    atlas.g.fillRect(x, y + h * k - 4, w, 2);
  }
  atlas.mask(b, true);
  streaks(atlas, b, 6, '#4a3020', 0.4);
  light(atlas, b, 0.15, 0.4);
  atlas.done();
}

/** The lid of a drum, with its bung. */
export function barrelTop(atlas) {
  const b = atlas.place('barrelTop', 64, 64);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#d8d8d4';
  atlas.g.fillRect(...b);
  atlas.g.strokeStyle = 'rgba(0,0,0,0.4)';
  atlas.g.lineWidth = 3;
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, w * 0.42, 0, TAU);
  atlas.g.stroke();
  atlas.g.fillStyle = '#4a4a4c';
  atlas.g.beginPath();
  atlas.g.arc(x + w * 0.7, y + w * 0.4, 5, 0, TAU);
  atlas.g.fill();
  atlas.mask(b, true);
  atlas.done();
}

/** A cable drum's flange: planks in a round, bolts, a stencil. */
export function cableEnd(atlas) {
  const b = atlas.place('cableEnd', 128, 128);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#8a6a44';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 6; i++) {
    grain(atlas, [x, y + (i * w) / 6, w, w / 6 - 2], shade('#a07c4c', 0.9 + atlas.r() * 0.2));
  }
  atlas.g.fillStyle = '#2a2620';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 10, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = '#3a3634';
  atlas.g.lineWidth = 5;
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 26, 0, TAU);
  atlas.g.stroke();
  rivets(atlas, x + w / 2 - 36, y + w / 2, x + w / 2 + 36, y + w / 2, 2, 3);
  atlas.mask(b, false);
  atlas.done();
}

/** Black cable wound on a drum. */
export function cable(atlas) {
  const b = atlas.place('cable', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#16161a';
  atlas.g.fillRect(...b);
  for (let k = 0; k < w; k += 9) {
    atlas.g.fillStyle = '#3a3a40';
    atlas.g.fillRect(x + k, y, 4, h);
  }
  atlas.mask(b, false);
  atlas.done();
}

/** Concrete rubble and scrap in a skip. */
export function rubble(atlas) {
  const b = atlas.place('rubble', 128, 128);
  atlas.g.fillStyle = '#6a665e';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 40; i++) {
    const bx = b[0] + atlas.r() * 128;
    const by = b[1] + atlas.r() * 128;
    bevel(atlas, bx, by, 8 + atlas.r() * 22, 6 + atlas.r() * 16, shade('#c8c4bc', 0.7 + atlas.r() * 0.4), 3);
  }
  strokes(atlas, b, 14, 30, 3, atlas.r() * 3, ['#7a3a1a', '#5a2a14'], 0.9);
  atlas.mask(b, false);
  atlas.done();
}

/** Formwork panel face: brown film-faced ply in a yellow frame to tint. */
export function formFace(atlas) {
  const b = atlas.place('formFace', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f0e8d8';
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  const f = 16;
  const face = [x + f, y + f, w - 2 * f, h - 2 * f];
  atlas.g.fillStyle = '#7a4a2a';
  atlas.g.fillRect(...face);
  speckles(atlas, face, 60, 4, 26, ['#8a5a34', '#6a3e22', '#9a6a40'], 0.4);
  // concrete left on it
  speckles(atlas, face, 40, 2, 9, ['#c8c4bc', '#a8a49c'], 0.5);
  strokes(atlas, face, 10, 40, 3, 0.1, ['#d8d4cc'], 0.35);
  atlas.mask(face, false);
  atlas.g.fillStyle = 'rgba(0,0,0,0.35)';
  atlas.g.fillRect(x + f, y + f, w - 2 * f, 4);
  atlas.done();
}

/** Formwork panel back: the frame and its cross ribs to tint, holes. */
export function formBack(atlas) {
  const b = atlas.place('formBack', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#3a2a1e';
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  for (const [bx, by, bw, bh] of [
    [x, y, w, 18],
    [x, y + h - 18, w, 18],
    [x, y, 18, h],
    [x + w - 18, y, 18, h],
    [x, y + h / 3 - 7, w, 14],
    [x, y + (2 * h) / 3 - 7, w, 14],
    [x + w / 2 - 7, y, 14, h],
  ]) {
    bevel(atlas, bx, by, bw, bh, '#ecd890', 3);
    atlas.mask([bx, by, bw, bh], true);
  }
  for (let i = 0; i < 6; i++) {
    atlas.g.fillStyle = '#1a140e';
    atlas.g.beginPath();
    atlas.g.arc(x + 9, y + 30 + i * 40, 3, 0, TAU);
    atlas.g.fill();
  }
  atlas.done();
}

/** Rubber tyre tread, for loaders and the forklift. */
export function tyre(atlas) {
  const b = atlas.place('tyre', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1e1e20';
  atlas.g.fillRect(...b);
  for (let k = 0; k < h; k += 16) {
    atlas.g.fillStyle = '#3a3a3e';
    atlas.g.beginPath();
    atlas.g.moveTo(x, y + k);
    atlas.g.lineTo(x + w / 2, y + k + 8);
    atlas.g.lineTo(x + w, y + k);
    atlas.g.lineTo(x + w, y + k + 6);
    atlas.g.lineTo(x + w / 2, y + k + 14);
    atlas.g.lineTo(x, y + k + 6);
    atlas.g.fill();
  }
  speckles(atlas, b, 20, 3, 10, ['#6a5a44'], 0.4);
  atlas.mask(b, false);
  atlas.done();
}

/** A wheel seen from the side: tyre, rim to tint, bolts. */
export function hub(atlas) {
  const b = atlas.place('hub', 128, 128);
  const [x, y, w] = b;
  const c = [x + w / 2, y + w / 2];
  atlas.g.fillStyle = '#1e1e20';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#e8e8e4';
  atlas.g.beginPath();
  atlas.g.arc(c[0], c[1], w * 0.3, 0, TAU);
  atlas.g.fill();
  atlas.mask(b, false);
  atlas.mask([c[0] - w * 0.3, c[1] - w * 0.3, w * 0.6, w * 0.6], true);
  atlas.g.fillStyle = 'rgba(0,0,0,0.35)';
  atlas.g.beginPath();
  atlas.g.arc(c[0], c[1], w * 0.14, 0, TAU);
  atlas.g.fill();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    rivets(atlas, c[0] + Math.cos(a) * w * 0.2, c[1] + Math.sin(a) * w * 0.2, 0, 0, 1, 3);
  }
  atlas.done();
}

/** A radiator grille with a riveted frame. */
export function grille(atlas) {
  const b = atlas.place('grille', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#2a2a2c';
  atlas.g.fillRect(...b);
  for (let k = 8; k < h - 8; k += 8) {
    atlas.g.fillStyle = '#6a6a6e';
    atlas.g.fillRect(x + 10, y + k, w - 20, 3);
  }
  atlas.g.strokeStyle = '#8a8a8e';
  atlas.g.lineWidth = 8;
  atlas.g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  rivets(atlas, x + 8, y + 8, x + w - 8, y + 8, 5, 2.5);
  atlas.mask(b, false);
  atlas.done();
}

/** Sand and gravel to tint, for heaps, skip loads and the mixer's mouth. */
export function heapTile(atlas) {
  const b = atlas.place('heap', 256, 256);
  atlas.g.fillStyle = '#d4d0c8';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 10, 30, ['#c4c0b8', '#e0ddd6'], 0.3);
  speckles(atlas, b, 2200, 0.6, 1.8, ['#a8a49c', '#f0efe8', '#8a867e', '#c0bcb4'], 0.6);
  // runnels where grains slid down the slope
  strokes(atlas, b, 50, 26, 2, Math.PI / 2, ['#eeede6', '#a8a49c'], 0.3);
  atlas.mask(b, true);
  atlas.done();
}

/** The compacted sand of the yard, pebbles and ruts, to tint. */
export function sandGround(atlas) {
  const b = atlas.place('sandGround', 256, 256);
  atlas.g.fillStyle = '#d8d0bc';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 260, 6, 30, ['#e2dccc', '#cbc2ac', '#d0c8b4', '#bfb69e'], 0.35);
  speckles(atlas, b, 900, 0.8, 2.6, ['#8a8270', '#a89e88', '#f0ece0', '#6a6252'], 0.6);
  strokes(atlas, b, 30, 60, 2, 0.3, ['#b0a68e'], 0.3);
  atlas.mask(b, true);
  atlas.done();
}

/** The concrete of a yard to tint: slabs with joints, stains and cracks. */
export function yardConcrete(atlas) {
  const b = atlas.place('yardConc', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d6d4ce';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 220, 6, 30, ['#e0ded8', '#cac7c0', '#d2d0ca'], 0.35);
  speckles(atlas, b, 700, 0.6, 1.6, ['#969288', '#aeaaa2'], 0.5);
  speckles(atlas, b, 5, 10, 30, ['#6a665e'], 0.12);
  atlas.g.fillStyle = 'rgba(80,76,70,0.6)';
  atlas.g.fillRect(x, y, w, 3);
  atlas.g.fillRect(x, y, 3, h);
  atlas.g.fillRect(x + w / 2, y, 2, h);
  atlas.g.strokeStyle = 'rgba(90,86,80,0.5)';
  atlas.g.lineWidth = 1.2;
  atlas.g.beginPath();
  let cx = x + atlas.r() * w;
  let cy = y + atlas.r() * h;
  atlas.g.moveTo(cx, cy);
  for (let k = 0; k < 7; k++) {
    cx += 10 + atlas.r() * 14;
    cy += (atlas.r() - 0.5) * 30;
    atlas.g.lineTo(cx, cy);
  }
  atlas.g.stroke();
  atlas.mask(b, true);
  atlas.done();
}

/** Plastic to tint: helmets, cones, bins; a glossy highlight. */
export function plastic(atlas) {
  const b = atlas.place('plastic', 64, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e8e8';
  atlas.g.fillRect(...b);
  const grad = atlas.g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.6)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(x, y, w, h);
  atlas.mask(b, true);
  atlas.done();
}

/** A turning mixer drum to tint: bands and a spiral of rivets. */
export function mixerDrum(atlas) {
  const b = atlas.place('drum', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e4dc';
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  for (let i = 0; i < 4; i++) {
    atlas.g.fillStyle = 'rgba(0,0,0,0.3)';
    atlas.g.beginPath();
    atlas.g.moveTo(x + i * 64, y);
    atlas.g.lineTo(x + i * 64 + 24, y);
    atlas.g.lineTo(x + i * 64 + 56, y + h);
    atlas.g.lineTo(x + i * 64 + 32, y + h);
    atlas.g.fill();
  }
  for (const k of [0.1, 0.9]) {
    atlas.g.fillStyle = '#3a3a3e';
    atlas.g.fillRect(x, y + h * k - 5, w, 10);
    atlas.mask([x, y + h * k - 5, w, 10], false);
    rivets(atlas, x + 6, y + h * k, x + w - 6, y + h * k, 12, 2.5);
  }
  speckles(atlas, b, 30, 2, 8, ['#a8a49c'], 0.6);
  atlas.done();
}
