import {createAtlas, finishAtlas} from '../../texture-atlas.js';
import {TAU, speckles, strokes} from '../brushes.js';

const D = 1024;

/**
 * Paints the see-through ground atlas: tracks, puddles, dust, oil, spills,
 * painted lines and cracks.
 * @param {function(): number} random
 * @return {{map: !THREE.CanvasTexture, tile: !Object<string, !Array<number>>}}
 */
export function paintGround(random) {
  const atlas = createAtlas('yard atlas', random, {size: D, transparent: true});
  const g = atlas.g;
  // tyre tracks along the tile: two bands of tread
  let b = atlas.place('tracks', 256, 512);
  for (const tx of [0.17, 0.83]) {
    const cx = b[0] + b[2] * tx;
    const grad = g.createLinearGradient(cx - 34, 0, cx + 34, 0);
    grad.addColorStop(0, 'rgba(84,70,50,0)');
    grad.addColorStop(0.2, 'rgba(84,70,50,0.55)');
    grad.addColorStop(0.8, 'rgba(84,70,50,0.55)');
    grad.addColorStop(1, 'rgba(84,70,50,0)');
    g.fillStyle = grad;
    g.fillRect(cx - 34, b[1], 68, b[3]);
    for (let k = 0; k < b[3]; k += 16) {
      g.fillStyle = 'rgba(46,36,24,0.65)';
      g.beginPath();
      g.moveTo(cx - 26, b[1] + k);
      g.lineTo(cx, b[1] + k + 7);
      g.lineTo(cx + 26, b[1] + k);
      g.lineTo(cx + 26, b[1] + k + 6);
      g.lineTo(cx, b[1] + k + 13);
      g.lineTo(cx - 26, b[1] + k + 6);
      g.fill();
    }
    // the ridges pushed up beside the rut
    for (const e of [-36, 34]) {
      g.fillStyle = 'rgba(240,232,214,0.35)';
      g.fillRect(cx + e, b[1], 3, b[3]);
    }
  }
  atlas.done();
  // two puddles: grey sky in them, a dark wet rim
  for (const name of ['puddle', 'puddle2']) {
    b = atlas.place(name, 256, 256);
    const [x, y, w, h] = b;
    const blobs = Array.from({length: 7}, () => [
      x + w * (0.3 + atlas.r() * 0.4),
      y + h * (0.3 + atlas.r() * 0.4),
      w * (0.12 + atlas.r() * 0.14),
    ]);
    for (const [bx, by, br] of blobs) {
      const rim = g.createRadialGradient(bx, by, br * 0.6, bx, by, br * 1.45);
      rim.addColorStop(0, 'rgba(60,52,40,0.55)');
      rim.addColorStop(1, 'rgba(60,52,40,0)');
      g.fillStyle = rim;
      g.beginPath();
      g.arc(bx, by, br * 1.45, 0, TAU);
      g.fill();
    }
    for (const [bx, by, br] of blobs) {
      const water = g.createLinearGradient(x, y, x + w, y + h);
      water.addColorStop(0, 'rgba(190,206,214,0.95)');
      water.addColorStop(0.5, 'rgba(120,138,150,0.95)');
      water.addColorStop(1, 'rgba(160,176,186,0.95)');
      g.fillStyle = water;
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    strokes(atlas, b, 8, 30, 3, -0.5, ['rgba(255,255,255,0.8)'], 0.5);
    atlas.done();
  }
  // cement dust, pale and soft
  b = atlas.place('dust', 256, 256);
  for (let i = 0; i < 24; i++) {
    const bx = b[0] + b[2] * (0.25 + atlas.r() * 0.5);
    const by = b[1] + b[3] * (0.25 + atlas.r() * 0.5);
    const br = 20 + atlas.r() * 60;
    const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
    grad.addColorStop(0, 'rgba(236,234,228,0.35)');
    grad.addColorStop(1, 'rgba(236,234,228,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  atlas.done();
  // oil: dark, with a rainbow sheen
  b = atlas.place('oil', 128, 128);
  for (let i = 0; i < 8; i++) {
    const bx = b[0] + 64 + (atlas.r() - 0.5) * 50;
    const by = b[1] + 64 + (atlas.r() - 0.5) * 50;
    const br = 10 + atlas.r() * 22;
    const grad = g.createRadialGradient(bx, by, 1, bx, by, br);
    grad.addColorStop(0, 'rgba(30,26,22,0.42)');
    grad.addColorStop(0.7, 'rgba(60,40,70,0.35)');
    grad.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  atlas.done();
  // spilt gravel and a slurry of concrete
  b = atlas.place('spill', 256, 256);
  for (let i = 0; i < 700; i++) {
    const a = atlas.r() * TAU;
    const d = Math.pow(atlas.r(), 0.7) * 120;
    const bx = b[0] + 128 + Math.cos(a) * d;
    const by = b[1] + 128 + Math.sin(a) * d * 0.7;
    g.fillStyle = ['rgba(120,114,104,0.9)', 'rgba(200,196,186,0.9)', 'rgba(90,84,74,0.9)', 'rgba(170,150,120,0.9)'][i % 4];
    g.beginPath();
    g.ellipse(bx, by, 1.5 + atlas.r() * 3, 1 + atlas.r() * 2.5, atlas.r() * 3, 0, TAU);
    g.fill();
  }
  atlas.done();
  b = atlas.place('slurry', 256, 256);
  for (let i = 0; i < 14; i++) {
    const bx = b[0] + b[2] * (0.25 + atlas.r() * 0.5);
    const by = b[1] + b[3] * (0.25 + atlas.r() * 0.5);
    const br = 14 + atlas.r() * 40;
    g.fillStyle = 'rgba(168,166,160,0.85)';
    g.beginPath();
    g.ellipse(bx, by, br, br * (0.5 + atlas.r() * 0.5), atlas.r() * 3, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(110,108,100,0.6)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(b[0] + 128 + (atlas.r() - 0.5) * 80, b[1] + 128 + (atlas.r() - 0.5) * 80, 10 + atlas.r() * 20, 0, 4);
    g.stroke();
  }
  atlas.done();
  // a worn yellow line, along the tile
  b = atlas.place('lineY', 64, 256);
  g.fillStyle = 'rgba(232,192,32,0.9)';
  g.fillRect(b[0] + 16, b[1], 32, b[3]);
  g.globalCompositeOperation = 'destination-out';
  speckles(atlas, b, 60, 2, 9, ['#000'], 0.6);
  g.globalCompositeOperation = 'source-over';
  atlas.done();
  // cracks in concrete with weeds
  b = atlas.place('cracks', 256, 256);
  g.strokeStyle = 'rgba(50,44,36,0.7)';
  g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    let px = b[0] + 20 + atlas.r() * 60;
    let py = b[1] + 20 + atlas.r() * 200;
    g.beginPath();
    g.moveTo(px, py);
    for (let k = 0; k < 10; k++) {
      px += 12 + atlas.r() * 10;
      py += (atlas.r() - 0.5) * 30;
      g.lineTo(px, py);
    }
    g.stroke();
    speckles(atlas, [px - 10, py - 10, 20, 20], 6, 2, 5, ['rgba(90,120,50,0.9)'], 0.8);
  }
  atlas.done();
  // wet sand washed out of a heap
  b = atlas.place('sand', 256, 256);
  for (let i = 0; i < 30; i++) {
    const bx = b[0] + b[2] * (0.2 + atlas.r() * 0.6);
    const by = b[1] + b[3] * (0.2 + atlas.r() * 0.6);
    const br = 18 + atlas.r() * 50;
    const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
    grad.addColorStop(0, 'rgba(196,170,120,0.5)');
    grad.addColorStop(1, 'rgba(196,170,120,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  atlas.done();
  return finishAtlas(atlas);
}
