import {speckles} from '../brushes.js';
import {bevel, grime, rivets, streaks} from './brushes.js';
import {KR_BLUE} from './style.js';

/** Precast concrete to tint: pores, a panel joint, lifting anchors, splash. */
export function concrete(atlas) {
  const b = atlas.place('conc', 256, 256, true);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#dedad2';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 240, 4, 24, ['#e8e6e0', '#cfcbc2', '#d6d2c8', '#f2f0ea'], 0.4);
  speckles(atlas, b, 600, 0.6, 1.8, ['#8a8680', '#a09c94'], 0.55);
  streaks(atlas, b, 16, '#6a645a', 0.22);
  atlas.g.fillStyle = 'rgba(70,64,58,0.65)';
  atlas.g.fillRect(x, y, w, 3);
  atlas.g.fillRect(x, y, 3, h);
  atlas.g.fillStyle = 'rgba(255,255,255,0.4)';
  atlas.g.fillRect(x + 3, y + 3, w - 3, 2);
  grime(atlas, b, 'rgba(90,80,64,0)', 'rgba(90,80,64,0.35)', 0.7);
  atlas.done();
}

/** The plinth of a hall: a precast panel, its joint, splash and moss at the foot. */
export function plinth(atlas) {
  const b = atlas.place('plinth', 256, 256, true);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e2ded4';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 260, 5, 26, ['#ebe8e0', '#d2cec4', '#dad6cc', '#f4f2ec'], 0.38);
  speckles(atlas, b, 700, 0.6, 1.8, ['#8a8680', '#9e9a92'], 0.5);
  // the joint between panels and the drip edge on top
  bevel(atlas, x, y, w, 10, '#c8c4ba', 3);
  atlas.g.fillStyle = 'rgba(60,56,50,0.7)';
  atlas.g.fillRect(x + w - 4, y, 4, h);
  streaks(atlas, [x, y + 10, w, h], 10, '#5a564e', 0.2, 4);
  // splash, dirt and a little moss along the foot
  grime(atlas, b, 'rgba(110,96,70,0)', 'rgba(96,82,58,0.55)', 0.72);
  speckles(atlas, [x, y + h - 26, w, 26], 30, 3, 10, ['#5a6a34', '#6a7a3a', '#4a4030'], 0.35);
  atlas.done();
}

/** Pale trapezoid cladding to tint: ribs, a sheet lap, grime from the eaves. */
export function cladding(atlas) {
  const b = atlas.place('clad', 256, 256, true);
  const [x, y, w, h] = b;
  for (let i = 0; i < w; i += 16) {
    const grad = atlas.g.createLinearGradient(x + i, 0, x + i + 16, 0);
    grad.addColorStop(0, '#d2d2ce');
    grad.addColorStop(0.15, '#ffffff');
    grad.addColorStop(0.35, '#f0f0ec');
    grad.addColorStop(0.6, '#e2e2de');
    grad.addColorStop(0.72, '#a4a4a0');
    grad.addColorStop(1, '#dadad6');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i, y, 16, h);
  }
  speckles(atlas, b, 70, 4, 18, ['#c8c8c0', '#ffffff'], 0.16);
  streaks(atlas, b, 22, '#6a6a64', 0.22, 4);
  streaks(atlas, b, 5, '#9a5a2a', 0.3, 3);
  // rain off the fascia: long dark tracks from the very top
  for (let i = 0; i < 9; i++) {
    const sx = x + atlas.r() * w;
    const len = h * (0.3 + atlas.r() * 0.6);
    const grad = atlas.g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, 'rgba(70,66,58,0.35)');
    grad.addColorStop(1, 'rgba(70,66,58,0)');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(sx, y, 3 + atlas.r() * 6, len);
  }
  // fixings in two rows
  for (const yy of [y + 8, y + h * 0.5]) {
    for (let i = 0; i < w; i += 16) {
      atlas.g.fillStyle = 'rgba(40,40,40,0.55)';
      atlas.g.fillRect(x + i + 11, yy, 2, 2);
    }
  }
  grime(atlas, b, 'rgba(80,80,76,0.12)', 'rgba(80,80,76,0)', 0);
  atlas.done();
}

/** A ribbon of square windows in blue frames, the sill below. */
export function ribbon(atlas) {
  const b = atlas.place('ribbon', 256, 128, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#eeeeea';
  atlas.g.fillRect(...b);
  const n = 4;
  const pw = w / n;
  for (let i = 0; i < n; i++) {
    const px = x + i * pw;
    bevel(atlas, px + 4, y + 14, pw - 8, h - 34, KR_BLUE, 4);
    const grad = atlas.g.createLinearGradient(px, y + 20, px + pw, y + h - 24);
    grad.addColorStop(0, '#9ab8cc');
    grad.addColorStop(0.45, '#40566c');
    grad.addColorStop(1, '#22303e');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px + 11, y + 21, pw - 22, h - 48);
    // a glint and the mullion
    atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
    atlas.g.beginPath();
    atlas.g.moveTo(px + 14, y + 24);
    atlas.g.lineTo(px + 30, y + 24);
    atlas.g.lineTo(px + 14, y + 50);
    atlas.g.fill();
    atlas.g.fillStyle = KR_BLUE;
    atlas.g.fillRect(px + pw / 2 - 2, y + 21, 4, h - 48);
  }
  bevel(atlas, x, y + h - 18, w, 10, '#c8c6c0', 3);
  streaks(atlas, [x, y + h - 10, w, 10], 8, '#5a5650', 0.25, 3);
  atlas.done();
}

/** A roller gate in its frame: grey slats, hazard posts, a plate for its number. */
export function gate(atlas) {
  const b = atlas.place('gate', 256, 256, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#4a4c50';
  atlas.g.fillRect(...b);
  for (let k = 0; k < h - 30; k += 10) {
    const grad = atlas.g.createLinearGradient(0, y + 26 + k, 0, y + 36 + k);
    grad.addColorStop(0, '#d2d4d6');
    grad.addColorStop(0.5, '#aeb2b6');
    grad.addColorStop(1, '#7a7e84');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + 18, y + 26 + k, w - 36, 9);
  }
  // the box the gate rolls into, the guide posts striped in warning yellow
  bevel(atlas, x, y, w, 26, '#8a8e94', 4);
  for (const px of [x, x + w - 18]) {
    for (let k = 0; k < h; k += 24) {
      atlas.g.fillStyle = (k / 24) % 2 ? '#1a1a1a' : '#f2c414';
      atlas.g.fillRect(px, y + 26 + k, 18, 12);
      atlas.g.fillStyle = (k / 24) % 2 ? '#f2c414' : '#1a1a1a';
      atlas.g.fillRect(px, y + 38 + k, 18, 12);
    }
  }
  streaks(atlas, [x + 18, y + 26, w - 36, h - 26], 14, '#6a4a30', 0.3, 4);
  grime(atlas, [x, y, w, h], 'rgba(80,66,48,0)', 'rgba(80,66,48,0.5)', 0.8);
  // a small window strip
  atlas.g.fillStyle = '#2c3a48';
  for (let i = 0; i < 4; i++) {
    atlas.g.fillRect(x + 34 + i * 50, y + 110, 34, 10);
  }
  atlas.done();
}

/** A louvred vent in a frame, dark slats lit on top, a little rust. */
export function louvre(atlas) {
  const b = atlas.place('louvre', 256, 128, false);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#7a7e86', 6);
  for (let k = 10; k < h - 10; k += 12) {
    const grad = atlas.g.createLinearGradient(0, y + k, 0, y + k + 12);
    grad.addColorStop(0, '#d0d4d8');
    grad.addColorStop(0.4, '#8a8e94');
    grad.addColorStop(1, '#2a2c30');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + 10, y + k, w - 20, 12);
  }
  streaks(atlas, [x, y + h - 20, w, 20], 8, '#8a4a20', 0.4, 3);
  atlas.done();
}

/** A steel door painted blue, a small window and a kick plate. */
export function door(atlas) {
  const b = atlas.place('door', 128, 256, false);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#d8d6d0';
  atlas.g.fillRect(...b);
  bevel(atlas, x + 14, y + 20, w - 28, h - 20, KR_BLUE, 5);
  atlas.g.fillStyle = '#2a3a4c';
  atlas.g.fillRect(x + 36, y + 46, w - 72, 50);
  atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
  atlas.g.fillRect(x + 40, y + 50, 14, 20);
  bevel(atlas, x + 22, y + h - 40, w - 44, 30, '#9a9ca0', 3);
  atlas.g.fillStyle = '#c8a040';
  atlas.g.fillRect(x + w - 34, y + 140, 12, 6);
  atlas.done();
}

/** A precast column to tint: bevelled edges, a lifting anchor, stains. */
export function pillar(atlas) {
  const b = atlas.place('pillar', 128, 256, true);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#e0dcd2', 8);
  speckles(atlas, b, 120, 3, 12, ['#ebe8e0', '#cfcbc2'], 0.4);
  speckles(atlas, b, 250, 0.6, 1.6, ['#8a8680'], 0.5);
  streaks(atlas, b, 6, '#6a645a', 0.25, 4);
  grime(atlas, b, 'rgba(96,82,58,0)', 'rgba(96,82,58,0.5)', 0.8);
  atlas.done();
}

/** The blue fascia: riveted plates, a light drip edge at the top. */
export function fascia(atlas) {
  const b = atlas.place('fascia', 512, 64, false);
  const [x, y, w, h] = b;
  const grad = atlas.g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#4a74c4');
  grad.addColorStop(0.2, KR_BLUE);
  grad.addColorStop(1, '#1a3470');
  atlas.g.fillStyle = grad;
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#e8eef8';
  atlas.g.fillRect(x, y, w, 5);
  for (let i = 0; i < w; i += 128) {
    atlas.g.fillStyle = 'rgba(10,20,40,0.6)';
    atlas.g.fillRect(x + i, y + 5, 3, h);
    rivets(atlas, x + i + 12, y + 16, x + i + 12, y + h - 12, 3, 3, '#3a5aa0');
  }
  rivets(atlas, x + 30, y + h - 10, x + w - 20, y + h - 10, 16, 2.6, '#3a5aa0');
  streaks(atlas, [x, y + 10, w, h], 6, '#0a1020', 0.3, 3);
  atlas.done();
}

/** The mixing tower's cream cladding: wide panels, dark grooves, rain marks. */
export function towerClad(atlas) {
  const b = atlas.place('tclad', 256, 512, true);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#ece6d6';
  atlas.g.fillRect(...b);
  for (let i = 0; i < w; i += 16) {
    atlas.g.fillStyle = i % 32 ? 'rgba(255,255,255,0.25)' : 'rgba(120,110,90,0.18)';
    atlas.g.fillRect(x + i, y, 8, h);
  }
  // the dark pilaster grooves, as on the photographs of the plant
  for (const gx of [x + 20, x + 148]) {
    atlas.g.fillStyle = '#5a5e6a';
    atlas.g.fillRect(gx, y, 22, h);
    atlas.g.fillStyle = 'rgba(255,255,255,0.25)';
    atlas.g.fillRect(gx, y, 3, h);
    atlas.g.fillStyle = 'rgba(0,0,0,0.4)';
    atlas.g.fillRect(gx + 19, y, 3, h);
  }
  for (const gy of [y + h / 2 - 2, y + h - 4]) {
    atlas.g.fillStyle = 'rgba(80,70,56,0.5)';
    atlas.g.fillRect(x, gy, w, 4);
  }
  streaks(atlas, b, 26, '#7a705a', 0.22, 5);
  speckles(atlas, b, 60, 4, 16, ['#f6f2e6', '#d6ceb8'], 0.25);
  atlas.done();
}
