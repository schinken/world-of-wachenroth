import {bevel, speckles, streaks, strokes} from '../brushes.js';
import {rivets} from './brushes.js';

/** Flat colours to tint, and dark. */
export function flats(atlas) {
  let b = atlas.place('white', 64, 64);
  atlas.g.fillStyle = '#f4f4f4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 3, 8, ['#e8e8e8', '#ffffff'], 0.5);
  atlas.mask(b, true);
  atlas.done();
  b = atlas.place('dark', 64, 64);
  atlas.g.fillStyle = '#16120e';
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  atlas.done();
  b = atlas.place('glass', 64, 64);
  const grad = atlas.g.createLinearGradient(b[0], b[1], b[0] + 64, b[1] + 64);
  grad.addColorStop(0, '#5a7a8c');
  grad.addColorStop(1, '#1c2a38');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  atlas.mask(b, false);
  atlas.done();
}

/** Precast concrete: a light grey to tint, pores, seams and rain streaks. */
export function concrete(atlas) {
  const b = atlas.place('conc', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#dcdad4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 260, 4, 22, ['#e8e6e0', '#cfccc4', '#d6d2ca', '#f0eee8'], 0.4);
  speckles(atlas, b, 500, 0.6, 1.8, ['#8a8680', '#a09c94'], 0.6);
  streaks(atlas, b, 18, '#7a746a', 0.25);
  // panel joints and lifting anchors
  atlas.g.fillStyle = 'rgba(70,64,58,0.7)';
  atlas.g.fillRect(x, y, w, 3);
  atlas.g.fillRect(x, y, 3, h);
  atlas.g.fillStyle = 'rgba(255,255,255,0.4)';
  atlas.g.fillRect(x + 3, y + 3, w - 3, 2);
  const grime = atlas.g.createLinearGradient(0, y + h * 0.7, 0, y + h);
  grime.addColorStop(0, 'rgba(90,80,64,0)');
  grime.addColorStop(1, 'rgba(90,80,64,0.35)');
  atlas.g.fillStyle = grime;
  atlas.g.fillRect(...b);
  atlas.mask(b, true);
  atlas.done();
}

/** The concrete of a yard to tint: smooth, joints on two edges, cracks, oil. */
export function yardConcrete(atlas) {
  const b = atlas.place('yardConc', 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d8d6d0';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 220, 6, 30, ['#e2e0da', '#cecbc4', '#d4d2cc'], 0.35);
  speckles(atlas, b, 600, 0.6, 1.6, ['#9a968e', '#b0aca4'], 0.5);
  speckles(atlas, b, 3, 10, 26, ['#5a5650'], 0.12);
  atlas.g.fillStyle = 'rgba(90,86,80,0.55)';
  atlas.g.fillRect(x, y, w, 2);
  atlas.g.fillRect(x, y, 2, h);
  for (let i = 0; i < 2; i++) {
    const cx = x + atlas.r() * w;
    const cy = y + atlas.r() * h;
    atlas.g.strokeStyle = 'rgba(100,96,90,0.5)';
    atlas.g.lineWidth = 1.2;
    atlas.g.beginPath();
    atlas.g.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      atlas.g.lineTo(cx + (atlas.r() - 0.5) * 60 + k * 8, cy + (atlas.r() - 0.5) * 60);
    }
    atlas.g.stroke();
  }
  atlas.mask(b, true);
  atlas.done();
}

/** Corrugated iron sheets to tint, riveted at top and bottom, rust running. */
export function corrugated(atlas) {
  const b = atlas.place('corr', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = atlas.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#b8b8b8');
    grad.addColorStop(0.35, '#f4f4f4');
    grad.addColorStop(0.6, '#d8d8d8');
    grad.addColorStop(1, '#8c8c8c');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i, y, 16, h);
  }
  speckles(atlas, b, 120, 3, 14, ['#c8c8c8', '#ffffff'], 0.18);
  atlas.mask(b, true);
  streaks(atlas, b, 14, '#8a4a20', 0.45);
  for (const yy of [y + 12, y + h - 12]) {
    atlas.g.fillStyle = 'rgba(40,40,44,0.5)';
    atlas.g.fillRect(x, yy - 6, w, 12);
    rivets(atlas, x + 8, yy, x + w - 8, yy, 9, 4);
  }
  atlas.done();
}

/** A corrugated roof of fibre cement to tint, its ribs running down. */
export function roofSheet(atlas) {
  const b = atlas.place('roofSheet', 256, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 21) {
    const grad = atlas.g.createLinearGradient(x + i, 0, x + i + 21, 0);
    grad.addColorStop(0, '#9c9c98');
    grad.addColorStop(0.4, '#e6e6e0');
    grad.addColorStop(1, '#a4a49e');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i, y, 21, h);
  }
  speckles(atlas, b, 90, 4, 20, ['#7a7a6a', '#8a8c70', '#c8c8c0'], 0.2);
  speckles(atlas, [x, y + h * 0.75, w, h * 0.25], 40, 4, 12, ['#5a6a3a', '#6a7a40'], 0.25);
  // overlap of the sheets
  atlas.g.fillStyle = 'rgba(30,30,30,0.35)';
  atlas.g.fillRect(x, y + h - 6, w, 6);
  atlas.mask(b, true);
  atlas.done();
}

/** A glazed skylight strip with iron glazing bars. */
export function skylight(atlas) {
  const b = atlas.place('skylight', 128, 256);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#d8e8e8');
  grad.addColorStop(0.5, '#90aab0');
  grad.addColorStop(1, '#b8ccc8');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 6, 20, ['#f0f8f8', '#6a8088'], 0.25);
  atlas.g.fillStyle = '#3a3c42';
  for (let i = 0; i <= w; i += 32) {
    atlas.g.fillRect(x + i - 3, y, 6, h);
  }
  atlas.g.fillRect(x, y, w, 6);
  atlas.g.fillRect(x, y + h - 6, w, 6);
  atlas.mask(b, false);
  atlas.done();
}

/** A ribbon of small iron-framed windows. */
export function bandWindows(atlas) {
  const b = atlas.place('bandWin', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#2c2e34';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      const px = x + 10 + i * 61;
      const py = y + 12 + j * 54;
      const grad = atlas.g.createLinearGradient(px, py, px + 52, py + 48);
      grad.addColorStop(0, '#9ab4c0');
      grad.addColorStop(1, '#2a3c4c');
      atlas.g.fillStyle = grad;
      atlas.g.fillRect(px, py, 52, 46);
      atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
      atlas.g.beginPath();
      atlas.g.moveTo(px + 6, py + 40);
      atlas.g.lineTo(px + 22, py + 4);
      atlas.g.lineTo(px + 30, py + 4);
      atlas.g.lineTo(px + 14, py + 40);
      atlas.g.fill();
    }
  }
  rivets(atlas, x + 6, y + 6, x + w - 6, y + 6, 8, 3);
  rivets(atlas, x + 6, y + h - 6, x + w - 6, y + h - 6, 8, 3);
  atlas.mask(b, false);
  atlas.done();
}

/** A sectional iron gate to tint, framed in dark riveted iron. */
export function gate(atlas) {
  const b = atlas.place('gate', 256, 256);
  const [x, y, w, h] = b;
  for (let j = 0; j < 8; j++) {
    bevel(atlas, x + 14, y + 14 + j * 29, w - 28, 29, '#d0d0d0', 3);
  }
  speckles(atlas, b, 80, 3, 14, ['#b0b0b0', '#e0e0e0'], 0.2);
  atlas.mask(b, true);
  streaks(atlas, b, 6, '#6a3a1a', 0.3);
  atlas.g.fillStyle = '#2a2a30';
  atlas.g.fillRect(x, y, w, 14);
  atlas.g.fillRect(x, y, 14, h);
  atlas.g.fillRect(x + w - 14, y, 14, h);
  atlas.mask([x, y, w, 14], false);
  atlas.mask([x, y, 14, h], false);
  atlas.mask([x + w - 14, y, 14, h], false);
  rivets(atlas, x + 7, y + 10, x + 7, y + h - 10, 8, 3.5);
  rivets(atlas, x + w - 7, y + 10, x + w - 7, y + h - 10, 8, 3.5);
  // a window row in the gate
  for (let i = 0; i < 4; i++) {
    atlas.g.fillStyle = '#26323c';
    atlas.g.fillRect(x + 26 + i * 54, y + 75, 42, 20);
    atlas.g.fillStyle = 'rgba(160,190,200,0.5)';
    atlas.g.fillRect(x + 28 + i * 54, y + 77, 18, 8);
  }
  atlas.mask([x + 24, y + 73, w - 48, 24], false);
  atlas.done();
}

/** Riveted iron plates to tint: silos, hoppers, machine housings. */
export function ironPlates(atlas) {
  const b = atlas.place('iron', 256, 256);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#d8d8d8';
  atlas.g.fillRect(...b);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const px = x + i * 128 + (j % 2) * 64;
      bevel(atlas, px, y + j * 128, 128, 128, '#d4d4d4', 5);
      bevel(atlas, px - 256, y + j * 128, 128, 128, '#d4d4d4', 5);
    }
  }
  speckles(atlas, b, 160, 3, 18, ['#c0c0c0', '#ececec', '#b4b4b4'], 0.25);
  strokes(atlas, b, 40, 18, 1.5, 0.2, ['#f8f8f8', '#909090'], 0.35);
  atlas.mask(b, true);
  streaks(atlas, b, 10, '#7a3a14', 0.4);
  for (let j = 0; j <= 2; j++) {
    rivets(
      atlas,
      x + 6,
      y + j * 128 - (j === 2 ? 8 : j === 0 ? -8 : 0),
      x + w - 6,
      y + j * 128 - (j === 2 ? 8 : j === 0 ? -8 : 0),
      12,
      3.5,
    );
  }
  atlas.done();
}

/** A broad dark iron band with big rivets. */
export function ironBand(atlas) {
  const b = atlas.place('ironBand', 256, 64);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#76727a');
  grad.addColorStop(0.3, '#4a464e');
  grad.addColorStop(1, '#1c1a20');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 30, 2, 6, ['#7a3a1a', '#5a2a14'], 0.5);
  rivets(atlas, x + 10, y + h / 2, x + w - 10, y + h / 2, 7, 6);
  atlas.mask(b, false);
  atlas.done();
}

/** Yellow and black warning stripes. */
export function hazard(atlas) {
  const b = atlas.place('hazard', 256, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8b818';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#1a1816';
  for (let i = -64; i < w + 64; i += 48) {
    atlas.g.beginPath();
    atlas.g.moveTo(x + i, y + h);
    atlas.g.lineTo(x + i + 24, y + h);
    atlas.g.lineTo(x + i + 24 + h, y);
    atlas.g.lineTo(x + i + h, y);
    atlas.g.fill();
  }
  speckles(atlas, b, 40, 2, 8, ['#5a4a3a', '#8a7a5a'], 0.35);
  atlas.mask(b, false);
  atlas.done();
}

/** A rubber conveyor belt with cleats, gravel on it. */
export function belt(atlas) {
  const b = atlas.place('belt', 256, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#2a2826';
  atlas.g.fillRect(...b);
  for (let i = 0; i < w; i += 22) {
    atlas.g.fillStyle = '#4a4642';
    atlas.g.fillRect(x + i, y + 6, 5, h - 12);
  }
  speckles(atlas, [x, y + 14, w, h - 28], 90, 1.5, 5, ['#c8b48a', '#9a9284', '#d8c8a0'], 0.8);
  atlas.mask(b, false);
  atlas.done();
}
