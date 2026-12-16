import {TAU, shadeHex as shade, speckles, streaks, strokes} from '../brushes.js';
import {bevel, letters, light} from './brushes.js';

/** Flat colours: white to tint (and to glow), dark, glass. */
export function flats(atlas) {
  let b = atlas.place('white', 64, 64);
  atlas.g.fillStyle = '#f4f4f4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('dark', 64, 64);
  atlas.g.fillStyle = '#1a1612';
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('glass', 128, 128);
  const grad = atlas.g.createLinearGradient(b[0], b[1], b[0] + 128, b[1] + 128);
  grad.addColorStop(0, '#9ab8c4');
  grad.addColorStop(0.45, '#3a5468');
  grad.addColorStop(1, '#1a2634');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  strokes(atlas, b, 6, 60, 6, -0.8, ['#dff0f4'], 0.35);
  atlas.mask(b, false);
  atlas.done();
}

/** Precast concrete to tint: smooth, pores, shutter seams, grime below. */
export function concrete(atlas) {
  const b = atlas.place('conc', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#dad8d2';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 260, 4, 24, ['#e6e4de', '#cbc8c0', '#d4d0c8', '#efede8'], 0.4);
  speckles(atlas, b, 700, 0.6, 1.8, ['#86827a', '#9c988e'], 0.55);
  streaks(atlas, b, 14, '#7a746a', 0.2);
  atlas.g.fillStyle = 'rgba(80,74,66,0.45)';
  atlas.g.fillRect(x, y, w, 3);
  atlas.g.fillRect(x, y, 3, h);
  light(atlas, b, 0.2, 0.3);
  atlas.mask(b, true);
  atlas.done();
}

/**
 * The side of a stack of slabs on timber spacers: four slabs a tile, each
 * with its dark gap and two spacers showing. The tile stands for 2 m by 1 m.
 */
export function stackSide(atlas) {
  const b = atlas.place('stack', 256, 256);
  const [x, y, w, h] = b;
  const n = 4;
  const L = h / n;
  for (let i = 0; i < n; i++) {
    const y0 = y + i * L;
    // the gap with its timbers
    atlas.g.fillStyle = '#2a2420';
    atlas.g.fillRect(x, y0, w, L * 0.3);
    for (const sx of [0.12, 0.62]) {
      bevel(atlas, x + w * sx, y0 + 2, 34, L * 0.3 - 2, '#8a6038', 3);
    }
    // the slab
    const s = [x, y0 + L * 0.3, w, L * 0.7];
    atlas.g.fillStyle = '#d6d4ce';
    atlas.g.fillRect(...s);
    speckles(atlas, s, 60, 3, 12, ['#e6e4de', '#c4c0b8'], 0.4);
    speckles(atlas, s, 200, 0.6, 1.6, ['#86827a'], 0.5);
    atlas.g.fillStyle = 'rgba(255,255,250,0.55)';
    atlas.g.fillRect(x, y0 + L * 0.3, w, 3);
    atlas.g.fillStyle = 'rgba(40,36,30,0.4)';
    atlas.g.fillRect(x, y0 + L - 3, w, 3);
  }
  atlas.mask(b, true);
  // the timbers keep their colour
  for (let i = 0; i < n; i++) {
    for (const sx of [0.12, 0.62]) {
      atlas.mask([x + w * sx, y + i * L, 34, L * 0.3], false);
    }
  }
  atlas.done();
}

/**
 * The top of a lattice girder slab: rough concrete with three girders of
 * zigzag bars running along, their shadows beside them.
 */
export function latticeTop(atlas) {
  const b = atlas.place('lattice', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#cfccc4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 300, 2, 10, ['#bdb9b0', '#dcd9d2', '#c6c2b8'], 0.5);
  speckles(atlas, b, 600, 0.6, 1.4, ['#7a766e'], 0.5);
  // cross bars of the bottom mesh peeping out
  atlas.g.strokeStyle = 'rgba(120,70,40,0.45)';
  atlas.g.lineWidth = 2;
  for (let i = 8; i < h; i += 22) {
    atlas.g.beginPath();
    atlas.g.moveTo(x, y + i);
    atlas.g.lineTo(x + w, y + i);
    atlas.g.stroke();
  }
  for (const gx of [0.18, 0.5, 0.82]) {
    const cx = x + w * gx;
    // shadow
    atlas.g.fillStyle = 'rgba(40,34,28,0.35)';
    atlas.g.fillRect(cx + 6, y, 16, h);
    atlas.g.lineCap = 'round';
    for (const [col, lw, off] of [
      ['#3a2418', 6, 1],
      ['#a0552c', 4, 0],
      ['#d08a50', 1.5, -1],
    ]) {
      atlas.g.strokeStyle = col;
      atlas.g.lineWidth = lw;
      atlas.g.beginPath();
      for (let k = 0; k <= h; k += 16) {
        atlas.g.lineTo(cx + ((k / 16) % 2 ? 9 : -9) + off, y + k);
      }
      atlas.g.stroke();
      atlas.g.beginPath();
      atlas.g.moveTo(cx + off, y);
      atlas.g.lineTo(cx + off, y + h);
      atlas.g.stroke();
    }
  }
  atlas.mask(b, false);
  atlas.done();
}

/** Concrete pipe or shaft ring outside to tint: the mould seam, a stamp. */
export function pipeSide(atlas) {
  const b = atlas.place('pipeSide', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d4d0c8';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 200, 3, 14, ['#e0ddd6', '#c4c0b6'], 0.4);
  speckles(atlas, b, 500, 0.6, 1.6, ['#86827a'], 0.5);
  atlas.g.fillStyle = 'rgba(60,56,50,0.5)';
  atlas.g.fillRect(x + w * 0.5, y, 2, h);
  // the socket ring at one end
  atlas.g.fillStyle = 'rgba(60,56,50,0.35)';
  atlas.g.fillRect(x, y + h - 14, w, 3);
  atlas.g.fillStyle = 'rgba(255,255,255,0.4)';
  atlas.g.fillRect(x, y + h - 11, w, 2);
  letters(atlas, 'DN 1000', x + w * 0.26, y + h * 0.45, 13, 'rgba(60,60,70,0.7)', 'rgba(0,0,0,0)');
  atlas.mask(b, true);
  atlas.done();
}

/** The end of a pipe: a ring of concrete round a dark hole. */
export function pipeEnd(atlas) {
  const b = atlas.place('pipeEnd', 128, 128);
  const [x, y, w] = b;
  const c = [x + w / 2, y + w / 2];
  atlas.g.fillStyle = '#cfcbc2';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 2, 8, ['#e0ddd6', '#b8b4aa'], 0.5);
  const grad = atlas.g.createRadialGradient(c[0], c[1], 4, c[0], c[1], w * 0.4);
  grad.addColorStop(0, '#0e0c0a');
  grad.addColorStop(0.8, '#2a2622');
  grad.addColorStop(1, '#5a554e');
  atlas.g.fillStyle = grad;
  atlas.g.beginPath();
  atlas.g.arc(c[0], c[1], w * 0.38, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = 'rgba(255,255,250,0.5)';
  atlas.g.lineWidth = 3;
  atlas.g.beginPath();
  atlas.g.arc(c[0], c[1], w * 0.39, Math.PI * 0.9, Math.PI * 1.7);
  atlas.g.stroke();
  atlas.mask(b, false);
  atlas.done();
}

/** Hollow blocks stacked on a pallet, seen from the side: to tint. */
export function blocksSide(atlas) {
  const b = atlas.place('blocks', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#4a4640';
  atlas.g.fillRect(...b);
  const rows = 6;
  const cols = 4;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const bx = x + (i * w) / cols + 2;
      const by = y + (j * h) / rows + 2;
      bevel(atlas, bx, by, w / cols - 4, h / rows - 4, shade('#d6d2ca', 0.9 + atlas.r() * 0.15), 3);
      speckles(atlas, [bx, by, w / cols - 4, h / rows - 4], 30, 0.6, 1.6, ['#7a766e'], 0.6);
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** The top of a block pallet: blocks with their hollows. */
export function blocksTop(atlas) {
  const b = atlas.place('blocksTop', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#4a4640';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 2; i++) {
      const bx = x + (i * w) / 2 + 2;
      const by = y + (j * h) / 4 + 2;
      bevel(atlas, bx, by, w / 2 - 4, h / 4 - 4, '#d4d0c8', 2);
      for (let k = 0; k < 3; k++) {
        atlas.g.fillStyle = '#2e2a26';
        atlas.g.fillRect(bx + 6 + k * 18, by + 7, 12, h / 4 - 18);
      }
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Paving stones on a pallet from the side: thin layers to tint. */
export function paversSide(atlas) {
  const b = atlas.place('pavers', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#3a3632';
  atlas.g.fillRect(...b);
  const rows = 10;
  for (let j = 0; j < rows; j++) {
    let bx = x - (j % 2) * 20;
    while (bx < x + w) {
      const bw = 36 + atlas.r() * 26;
      bevel(atlas, bx + 1, y + (j * h) / rows + 1, bw - 2, h / rows - 3, shade('#d2ccc4', 0.85 + atlas.r() * 0.25), 2);
      bx += bw;
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** The top of a paver pallet: the laying pattern. */
export function paversTop(atlas) {
  const b = atlas.place('paversTop', 128, 128);
  const [x, y] = b;
  atlas.g.fillStyle = '#3a3632';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 4; i++) {
      const vertical = (i + j) % 2;
      bevel(atlas, x + i * 32 + 1, y + j * 16 + 1, vertical ? 14 : 30, 14, shade('#d2ccc4', 0.85 + atlas.r() * 0.25), 2);
      if (vertical) {
        bevel(atlas, x + i * 32 + 17, y + j * 16 + 1, 14, 14, shade('#d2ccc4', 0.85 + atlas.r() * 0.25), 2);
      }
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Kerbstones lying in rows: their rounded noses, to tint. */
export function kerbSide(atlas) {
  const b = atlas.place('kerb', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#2e2a26';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 6; i++) {
      const bx = x + i * (w / 6) + 2;
      const by = y + j * (h / 4) + 3;
      const bw = w / 6 - 4;
      const bh = h / 4 - 5;
      atlas.g.fillStyle = shade('#d6d2ca', 0.85 + atlas.r() * 0.2);
      atlas.g.beginPath();
      atlas.g.moveTo(bx, by + bh);
      atlas.g.lineTo(bx, by + 6);
      atlas.g.quadraticCurveTo(bx, by, bx + 8, by);
      atlas.g.lineTo(bx + bw, by);
      atlas.g.lineTo(bx + bw, by + bh);
      atlas.g.fill();
      atlas.g.fillStyle = 'rgba(255,255,250,0.5)';
      atlas.g.fillRect(bx + 4, by + 1, bw - 4, 3);
    }
  }
  atlas.mask(b, true);
  atlas.done();
}

/**
 * The gap between stacked lattice girder slabs: dark, the zigzag of the
 * girders across it. The tile stands for 2 m along.
 */
export function latticeGap(atlas) {
  const b = atlas.place('latticeGap', 256, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1e1a16';
  atlas.g.fillRect(...b);
  atlas.g.lineCap = 'round';
  for (const [col, lw] of [
    ['#3a2418', 6],
    ['#a8602e', 3.5],
    ['#d89058', 1.2],
  ]) {
    atlas.g.strokeStyle = col;
    atlas.g.lineWidth = lw;
    atlas.g.beginPath();
    for (let k = 0; k <= w; k += 16) {
      atlas.g.lineTo(x + k, (k / 16) % 2 ? y + 8 : y + h - 8);
    }
    atlas.g.stroke();
    atlas.g.beginPath();
    atlas.g.moveTo(x, y + 8);
    atlas.g.lineTo(x + w, y + 8);
    atlas.g.stroke();
  }
  atlas.mask(b, false);
  atlas.done();
}

/** The edge of a double wall: two skins of concrete, the girders between. */
export function doubleWall(atlas) {
  const b = atlas.place('dwall', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#1e1a16';
  atlas.g.fillRect(...b);
  for (const sx of [0, w * 0.72]) {
    bevel(atlas, x + sx, y, w * 0.28, h, '#d4d0c8', 3);
  }
  atlas.g.strokeStyle = '#a8602e';
  atlas.g.lineWidth = 3;
  atlas.g.beginPath();
  for (let k = 0; k <= h; k += 14) {
    atlas.g.lineTo((k / 14) % 2 ? x + w * 0.3 : x + w * 0.7, y + k);
  }
  atlas.g.stroke();
  atlas.mask(b, false);
  atlas.done();
}

/** The weight display by the weighbridge: red digits on black. */
export function display(atlas) {
  const b = atlas.place('display', 256, 64);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#2a2a2e', 5);
  atlas.g.fillStyle = '#100808';
  atlas.g.fillRect(x + 8, y + 8, w - 16, h - 16);
  atlas.g.font = 'bold 40px monospace';
  atlas.g.textAlign = 'center';
  atlas.g.textBaseline = 'middle';
  atlas.g.fillStyle = '#ff3a20';
  atlas.g.fillText('24.380 kg', x + w / 2, y + h / 2 + 2);
  atlas.mask(b, false);
  atlas.done();
}

/** Paper sacks of cement stacked on a pallet: grey bags, a red band. */
export function sacks(atlas) {
  const b = atlas.place('sacks', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#4a443c';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 5; j++) {
    const n = j % 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const bw = w / n - 6;
      const bx = x + 3 + i * (w / n);
      const by = y + j * (h / 5) + 2;
      const bh = h / 5 - 4;
      atlas.g.fillStyle = shade('#c4bcae', 0.92 + atlas.r() * 0.12);
      atlas.g.beginPath();
      atlas.g.moveTo(bx + 6, by);
      atlas.g.lineTo(bx + bw - 6, by);
      atlas.g.quadraticCurveTo(bx + bw, by + bh / 2, bx + bw - 6, by + bh);
      atlas.g.lineTo(bx + 6, by + bh);
      atlas.g.quadraticCurveTo(bx, by + bh / 2, bx + 6, by);
      atlas.g.fill();
      atlas.g.fillStyle = '#b82a1c';
      atlas.g.fillRect(bx + bw * 0.3, by + 3, bw * 0.4, bh - 6);
      atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
      atlas.g.fillRect(bx + 6, by + 1, bw - 12, 2);
    }
  }
  light(atlas, b, 0.2, 0.3);
  atlas.mask(b, false);
  atlas.done();
}
