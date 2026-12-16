import {TAU, shadeHex as shade, speckles, streaks, strokes} from '../brushes.js';
import {bevel, grain, letters, light, rivets} from './brushes.js';

/** White shrink foil round a pallet, wrinkled, with Röckelein's blue band. */
export function foil(atlas) {
  const b = atlas.place('foil', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#eeeeec';
  atlas.g.fillRect(...b);
  // the blocks showing through
  atlas.g.fillStyle = 'rgba(150,150,145,0.25)';
  for (let j = 0; j < 5; j++) {
    atlas.g.fillRect(x, y + (j * h) / 5, w, 3);
  }
  strokes(atlas, b, 70, 40, 3, Math.PI / 2, ['#ffffff', '#c8c8c6', '#dcdcda'], 0.5);
  strokes(atlas, b, 30, 50, 2, 0.2, ['#ffffff', '#bcbcba'], 0.35);
  atlas.g.fillStyle = '#2a5ab0';
  atlas.g.fillRect(x, y + h * 0.42, w, h * 0.13);
  letters(atlas, 'RÖCKELEIN', x + w / 2, y + h * 0.485, 24, '#ffffff', '#0a1a3a', w - 20);
  light(atlas, b, 0.3, 0.2);
  atlas.mask(b, false);
  atlas.done();
}

/** Foil over the top of a pallet: folds to the corners. */
export function foilTop(atlas) {
  const b = atlas.place('foilTop', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f2f2f0';
  atlas.g.fillRect(...b);
  atlas.g.strokeStyle = 'rgba(170,170,165,0.6)';
  atlas.g.lineWidth = 2;
  for (const [cx, cy] of [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ]) {
    for (let k = 0; k < 3; k++) {
      atlas.g.beginPath();
      atlas.g.moveTo(cx, cy);
      atlas.g.lineTo(x + w / 2 + (atlas.r() - 0.5) * 50, y + h / 2 + (atlas.r() - 0.5) * 50);
      atlas.g.stroke();
    }
  }
  atlas.mask(b, false);
  atlas.done();
}

/** A pallet from the side: boards over three blocks. */
export function palletSide(atlas) {
  const b = atlas.place('pallet', 128, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#16120e';
  atlas.g.fillRect(...b);
  grain(atlas, [x, y, w, h * 0.3], '#b08a5a');
  grain(atlas, [x, y + h * 0.75, w, h * 0.25], '#9a7448');
  for (const k of [0, 0.42, 0.82]) {
    bevel(atlas, x + w * k, y + h * 0.3, w * 0.18, h * 0.45, '#a07a4c', 3);
  }
  atlas.mask(b, false);
  atlas.done();
}

/** Boards, for pallet tops, formwork boards and benches. */
export function planks(atlas) {
  const b = atlas.place('planks', 256, 256);
  const [x, y, w, h] = b;
  const n = 8;
  for (let j = 0; j < n; j++) {
    grain(atlas, [x, y + (j * h) / n, w, h / n], shade('#b48c5c', 0.85 + atlas.r() * 0.25));
    atlas.g.fillStyle = 'rgba(20,14,8,0.6)';
    atlas.g.fillRect(x, y + ((j + 1) * h) / n - 3, w, 3);
    atlas.g.fillStyle = 'rgba(30,30,34,0.8)';
    for (const nx of [0.08, 0.92]) {
      atlas.g.beginPath();
      atlas.g.arc(x + w * nx, y + ((j + 0.5) * h) / n, 2.5, 0, TAU);
      atlas.g.fill();
    }
  }
  atlas.mask(b, false);
  atlas.done();
}

/** Squared timber, dark and weathered, also for the backs of signs. */
export function timber(atlas) {
  const b = atlas.place('woodDark', 128, 128);
  grain(atlas, b, '#6a4a2e');
  light(atlas, b, 0.15, 0.3);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A rusty steel mould plate: dark steel gone orange in blotches, a grid of
 * welded stiffeners, bolts along the top, old oil.
 */
export function rust(atlas) {
  const b = atlas.place('rust', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#5e4a3e';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 90, 8, 34, ['#8a4e2a', '#9a5a30', '#6a5448', '#a8643a'], 0.45);
  speckles(atlas, b, 500, 0.6, 2.2, ['#c87a44', '#3a2a22', '#7a6a60'], 0.5);
  // stiffeners: two across, three up, lit on top and left
  for (const k of [0.36, 0.72]) {
    const yy = y + h * k;
    atlas.g.fillStyle = 'rgba(24,16,12,0.55)';
    atlas.g.fillRect(x, yy + 4, w, 8);
    bevel(atlas, x, yy - 5, w, 10, '#7a5238', 3);
  }
  for (const k of [0.2, 0.5, 0.8]) {
    const xx = x + w * k;
    atlas.g.fillStyle = 'rgba(24,16,12,0.5)';
    atlas.g.fillRect(xx + 5, y, 7, h);
    bevel(atlas, xx - 5, y, 10, h, '#80583c', 3);
  }
  bevel(atlas, x, y, w, 14, '#6a4a36', 4);
  rivets(atlas, x + 10, y + 7, x + w - 10, y + 7, 9, 3);
  streaks(atlas, b, 24, '#a85a2a', 0.35);
  speckles(atlas, [x, y + h * 0.5, w, h * 0.5], 5, 12, 30, ['#2a2420'], 0.2);
  light(atlas, b, 0.15, 0.35);
  atlas.mask(b, false);
  atlas.done();
}

/** Painted steel to tint, scratched to bare iron and rust at the edges. */
export function steel(atlas) {
  const b = atlas.place('steel', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e8e4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 120, 4, 20, ['#f4f4f0', '#d4d4d0'], 0.35);
  atlas.g.fillStyle = 'rgba(0,0,0,0.25)';
  atlas.g.fillRect(x, y, w, 4);
  atlas.g.fillRect(x, y + h - 4, w, 4);
  atlas.mask(b, true);
  // scratches and rust keep their colour
  const keep = (bx, by, bw, bh) => {
    atlas.g.fillRect(bx, by, bw, bh);
    atlas.mask([bx - 1, by - 1, bw + 2, bh + 2], false);
  };
  for (let i = 0; i < 26; i++) {
    atlas.g.fillStyle = atlas.r() < 0.5 ? '#6a3a20' : '#4a4a4c';
    const edge = atlas.r() < 0.6;
    keep(x + atlas.r() * w, edge ? y + h - 10 - atlas.r() * 18 : y + atlas.r() * h, 3 + atlas.r() * 14, 2 + atlas.r() * 4);
  }
  atlas.done();
}

/** Corrugated sheet to tint, for containers, skips and lean-to roofs. */
export function corrugated(atlas) {
  const b = atlas.place('corr', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = atlas.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#a8a8a8');
    grad.addColorStop(0.35, '#f4f4f4');
    grad.addColorStop(0.6, '#d4d4d4');
    grad.addColorStop(1, '#8a8a8a');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i, y, 16, h);
  }
  speckles(atlas, b, 80, 3, 14, ['#c8c8c8', '#ffffff'], 0.18);
  light(atlas, b, 0.15, 0.3);
  atlas.mask(b, true);
  streaks(atlas, b, 16, '#7a3a18', 0.5);
  atlas.done();
}

/** Dark wrought iron for chains, hooks, frames and rails. */
export function iron(atlas) {
  const b = atlas.place('iron', 128, 128);
  atlas.g.fillStyle = '#3c3a3a';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 2, 10, ['#4c4a4a', '#2a2828', '#5a3a2a'], 0.5);
  strokes(atlas, b, 20, 30, 2, 0, ['#7a7878'], 0.4);
  atlas.mask(b, false);
  atlas.done();
}

/** Ribbed reinforcing bar, rusty. */
export function rebar(atlas) {
  const b = atlas.place('rebar', 64, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#7a3e1e';
  atlas.g.fillRect(...b);
  for (let k = 0; k < h; k += 8) {
    atlas.g.fillStyle = '#4a2410';
    atlas.g.fillRect(x, y + k, w, 3);
    atlas.g.fillStyle = '#b06a3a';
    atlas.g.fillRect(x, y + k + 3, w, 2);
  }
  atlas.mask(b, false);
  atlas.done();
}

/** A mat of welded mesh lying on others: rusty bars in a grid. */
export function meshMat(atlas) {
  const b = atlas.place('mat', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#3a2a20';
  atlas.g.fillRect(...b);
  for (let layer = 0; layer < 3; layer++) {
    const o = layer * 7;
    atlas.g.globalAlpha = 0.5 + layer * 0.25;
    for (let k = 0; k < w; k += 21) {
      atlas.g.fillStyle = '#5a2c14';
      atlas.g.fillRect(x + k + o + 2, y, 4, h);
      atlas.g.fillStyle = '#a05a2e';
      atlas.g.fillRect(x + k + o, y, 3, h);
    }
    for (let k = 0; k < h; k += 21) {
      atlas.g.fillStyle = '#5a2c14';
      atlas.g.fillRect(x, y + k + o + 2, w, 4);
      atlas.g.fillStyle = '#b8703e';
      atlas.g.fillRect(x, y + k + o, w, 3);
    }
  }
  atlas.g.globalAlpha = 1;
  atlas.mask(b, false);
  atlas.done();
}

/** Checker plate of the weighbridge, worn bright where wheels run. */
export function checker(atlas) {
  const b = atlas.place('checker', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#6a6c70';
  atlas.g.fillRect(...b);
  for (let j = 0; j < h; j += 16) {
    for (let i = 0; i < w; i += 16) {
      const a = ((i + j) / 16) % 2 ? 0.6 : -0.6;
      atlas.g.save();
      atlas.g.translate(x + i + 8, y + j + 8);
      atlas.g.rotate(a);
      atlas.g.fillStyle = 'rgba(30,30,34,0.6)';
      atlas.g.fillRect(-6, -1, 12, 4);
      atlas.g.fillStyle = 'rgba(220,220,225,0.6)';
      atlas.g.fillRect(-6, -2, 12, 2);
      atlas.g.restore();
    }
  }
  for (const wx of [0.22, 0.78]) {
    const grad = atlas.g.createLinearGradient(x + w * wx - 30, 0, x + w * wx + 30, 0);
    grad.addColorStop(0, 'rgba(200,200,205,0)');
    grad.addColorStop(0.5, 'rgba(200,200,205,0.35)');
    grad.addColorStop(1, 'rgba(200,200,205,0)');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + w * wx - 30, y, 60, h);
  }
  speckles(atlas, b, 30, 4, 16, ['#8a7a5a', '#5a4a3a'], 0.3);
  atlas.g.fillStyle = '#e8c020';
  atlas.g.fillRect(x, y, 10, h);
  atlas.g.fillRect(x + w - 10, y, 10, h);
  atlas.mask(b, false);
  atlas.done();
}

/** Black and yellow hazard stripes. */
export function hazard(atlas) {
  const b = atlas.place('hazard', 128, 32);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8b818';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#1a1a1a';
  for (let i = -h; i < w; i += 24) {
    atlas.g.beginPath();
    atlas.g.moveTo(x + i, y + h);
    atlas.g.lineTo(x + i + 12, y + h);
    atlas.g.lineTo(x + i + 12 + h, y);
    atlas.g.lineTo(x + i + h, y);
    atlas.g.fill();
  }
  light(atlas, b, 0.2, 0.3);
  atlas.mask(b, false);
  atlas.done();
}

/** Red and white stripes of a barrier boom or a post. */
export function redWhite(atlas) {
  const b = atlas.place('redWhite', 128, 32);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f2f0ea';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#c8281c';
  for (let i = 0; i < w; i += 32) {
    atlas.g.fillRect(x + i, y, 16, h);
  }
  light(atlas, b, 0.3, 0.3);
  atlas.mask(b, false);
  atlas.done();
}
