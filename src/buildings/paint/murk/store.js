import {TAU, bevel, speckles} from '../brushes.js';
import {glass, grain, rivets, streaks, strokes} from './brushes.js';
import {logoDisc} from './signs.js';
import {FRAME} from './style.js';

/**
 * One precast panel of the store, 5 m by 2.5 m: pale concrete to tint, a
 * chamfered joint along the foot and the right edge, pores, rain streaks.
 */
export function panel(atlas) {
  const b = atlas.place('panel', 256, 128);
  const [x, y, w, h] = b;
  const fill = atlas.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#eeece6');
  fill.addColorStop(1, '#dedad2');
  atlas.g.fillStyle = fill;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 70, 6, 22, ['#f6f4ee', '#d6d2c8', '#e4e0d8'], 0.3);
  strokes(atlas, b, 60, 16, 4, 0.2, ['#faf8f2', '#d0ccc2'], 0.25);
  speckles(atlas, b, 260, 0.6, 1.6, ['#a8a49a', '#c4c0b6'], 0.5);
  streaks(atlas, [x, y, w, h], 9, '#a09a8e', 0.18);
  // joints: dark groove with a lit lip
  atlas.g.fillStyle = 'rgba(70,66,60,0.75)';
  atlas.g.fillRect(x, y + h - 4, w, 4);
  atlas.g.fillRect(x + w - 4, y, 4, h);
  atlas.g.fillStyle = 'rgba(255,255,250,0.7)';
  atlas.g.fillRect(x, y, w, 2);
  atlas.g.fillRect(x, y, 2, h);
  atlas.mask(b, true);
  atlas.done();
}

/** The lowest panel: the same, with splashes of dirt and moss at its foot. */
export function panelFoot(atlas) {
  const b = atlas.place('panelFoot', 256, 128);
  const [x, y, w, h] = b;
  const fill = atlas.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#eeece6');
  fill.addColorStop(0.6, '#dcd8ce');
  fill.addColorStop(1, '#b8b2a4');
  atlas.g.fillStyle = fill;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 70, 6, 22, ['#f6f4ee', '#d6d2c8', '#e4e0d8'], 0.3);
  speckles(atlas, b, 260, 0.6, 1.6, ['#a8a49a', '#c4c0b6'], 0.5);
  speckles(atlas, [x, y + h - 34, w, 34], 50, 3, 12, ['#7a7a5a', '#8a8a62', '#6a6a4a', '#9a8a6a'], 0.35);
  strokes(atlas, [x, y + h - 40, w, 36], 60, 8, 2, -Math.PI / 2, ['#6a7a4a', '#8a8060'], 0.35);
  atlas.g.fillStyle = 'rgba(70,66,60,0.75)';
  atlas.g.fillRect(x, y + h - 4, w, 4);
  atlas.g.fillRect(x + w - 4, y, 4, h);
  atlas.g.fillStyle = 'rgba(255,255,250,0.7)';
  atlas.g.fillRect(x, y, w, 2);
  atlas.g.fillRect(x, y, 2, h);
  atlas.mask(b, true);
  atlas.done();
}

/**
 * The top of the wall: a teal-painted board cornice with brass rivets
 * between white trims, 0.7 m high.
 */
export function cornice(atlas) {
  const b = atlas.place('cornice', 512, 64);
  const [x, y, w, h] = b;
  grain(atlas, [x, y + 8, w, h - 16], FRAME);
  atlas.g.fillStyle = '#f2f0ea';
  atlas.g.fillRect(x, y, w, 8);
  atlas.g.fillRect(x, y + h - 8, w, 8);
  atlas.g.fillStyle = 'rgba(0,0,0,0.3)';
  atlas.g.fillRect(x, y + h - 10, w, 2);
  for (let i = 0; i < 4; i++) {
    atlas.g.fillStyle = 'rgba(0,0,0,0.35)';
    atlas.g.fillRect(x + i * 128 + 126, y + 8, 3, h - 16);
  }
  rivets(atlas, x + 10, y + h / 2, x + w - 10, y + h / 2, 16, 3.2, '#b8862c');
  atlas.mask(b, false);
  atlas.done();
}

/** Teal standing-seam metal for the hoods of the oriels and the porches. */
export function capTeal(atlas) {
  const b = atlas.place('cap', 128, 128);
  const [x, y, , h] = b;
  atlas.g.fillStyle = '#e8eeee';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 8; i++) {
    const px = x + i * 16;
    const grad = atlas.g.createLinearGradient(px, 0, px + 16, 0);
    grad.addColorStop(0, '#f8ffff');
    grad.addColorStop(0.15, '#dfe9ea');
    grad.addColorStop(0.85, '#c6d2d4');
    grad.addColorStop(1, '#8a9a9c');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(px, y, 16, h);
  }
  streaks(atlas, b, 6, '#6a7a7a', 0.2);
  atlas.mask(b, true);
  atlas.done();
}

/**
 * A face of an oriel: teal frames, a display window below with a figure in
 * the shop's goods, white transoms and two tiers of panes above. 1.35 m by
 * 7 m.
 * @param {!Object} atlas
 * @param {string} name
 * @param {string} kind 'dirndl', 'leder', 'tabard' or 'gown'.
 */
export function orielFace(atlas, name, kind) {
  const b = atlas.place(name, 160, 832);
  const [x, y, w, h] = b;
  const px = h / 7;
  atlas.g.fillStyle = FRAME;
  atlas.g.fillRect(...b);
  bevel(atlas, x, y, w, h, FRAME, 6);
  const pane = (y0, y1, warmth) => {
    glass(atlas, x + 14, y + y0, w - 28, y1 - y0, warmth);
  };
  // the display: 0.3 m to 2.7 m above the foot
  const dTop = h - 2.7 * px;
  const dBot = h - 0.3 * px;
  atlas.g.fillStyle = '#2a1e18';
  atlas.g.fillRect(x + 14, y + dTop, w - 28, dBot - dTop);
  const spot = atlas.g.createRadialGradient(x + w / 2, y + dTop + 20, 4, x + w / 2, y + dTop + 120, 180);
  spot.addColorStop(0, 'rgba(255,220,160,0.85)');
  spot.addColorStop(1, 'rgba(120,70,40,0.15)');
  atlas.g.fillStyle = spot;
  atlas.g.fillRect(x + 14, y + dTop, w - 28, dBot - dTop);
  // the floor of the display
  atlas.g.fillStyle = '#5a3a22';
  atlas.g.fillRect(x + 14, y + dBot - 22, w - 28, 22);
  figure(atlas, kind, x + w / 2, y + dBot - 18, (dBot - dTop) * 0.9);
  atlas.g.fillStyle = 'rgba(255,255,255,0.14)';
  atlas.g.beginPath();
  atlas.g.moveTo(x + 20, y + dBot);
  atlas.g.lineTo(x + 70, y + dTop);
  atlas.g.lineTo(x + 96, y + dTop);
  atlas.g.lineTo(x + 46, y + dBot);
  atlas.g.fill();
  // white transoms and the panes above
  const band = z => bevel(atlas, x + 4, y + h - z * px - 12, w - 8, 24, '#f4f2ec', 4);
  pane(h - 5.0 * px, h - 2.95 * px, 0.35);
  pane(h - 6.75 * px, h - 5.25 * px, 0.25);
  band(2.82);
  band(5.12);
  band(6.86);
  // a mullion down the upper panes
  bevel(atlas, x + w / 2 - 5, y + h - 6.75 * px, 10, 1.8 * px, FRAME, 3);
  // a cloth hanging in the middle pane
  const hy = y + h - 5.0 * px + 8;
  atlas.g.fillStyle = ['#c83a3a', '#2a6a3a', '#2a4a9a', '#e8e0d0'][['dirndl', 'leder', 'tabard', 'gown'].indexOf(kind)];
  atlas.g.beginPath();
  atlas.g.moveTo(x + 32, hy);
  atlas.g.lineTo(x + w - 32, hy);
  atlas.g.lineTo(x + w - 36, hy + 150);
  atlas.g.lineTo(x + w / 2, hy + 132);
  atlas.g.lineTo(x + 36, hy + 150);
  atlas.g.fill();
  atlas.g.fillStyle = 'rgba(255,230,160,0.6)';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, hy + 60, 14, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#c8a040';
  atlas.g.fillRect(x + 28, hy - 4, w - 56, 6);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A figure in the shop window: a wooden mannequin in a Dirndl, Lederhosen,
 * a tabard over mail, or a white gown, standing on its foot at x, y.
 * @param {!Object} atlas
 * @param {string} kind
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} h
 */
function figure(atlas, kind, x, y, h) {
  const {g} = atlas;
  const u = h / 10;
  const skin = '#d8b48a';
  // stand and head
  g.fillStyle = '#3a2a1a';
  g.fillRect(x - u * 1.6, y - u * 0.3, u * 3.2, u * 0.3);
  g.fillRect(x - u * 0.12, y - u * 2, u * 0.24, u * 2);
  g.fillStyle = skin;
  g.beginPath();
  g.ellipse(x, y - u * 9.1, u * 0.62, u * 0.75, 0, 0, TAU);
  g.fill();
  g.fillRect(x - u * 0.2, y - u * 8.5, u * 0.4, u * 0.6);
  const body = (top, bot, wTop, wBot, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - wTop, y - u * top);
    g.lineTo(x + wTop, y - u * top);
    g.lineTo(x + wBot, y - u * bot);
    g.lineTo(x - wBot, y - u * bot);
    g.fill();
  };
  const arms = color => {
    g.strokeStyle = color;
    g.lineWidth = u * 0.55;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - u * 1.0, y - u * 7.6);
    g.lineTo(x - u * 1.4, y - u * 5.2);
    g.moveTo(x + u * 1.0, y - u * 7.6);
    g.lineTo(x + u * 1.3, y - u * 5.0);
    g.stroke();
  };
  switch (kind) {
    case 'dirndl':
      arms('#f4f0e8');
      body(8, 6.4, u * 1.1, u * 0.9, '#f4f0e8');
      body(7.4, 5.6, u * 0.95, u * 0.85, '#2a6a3a');
      body(5.6, 2.2, u * 0.85, u * 2.0, '#c8302a');
      body(5.5, 2.6, u * 0.45, u * 0.95, '#3a6ab0');
      // lacing and flowers
      g.strokeStyle = '#f0d070';
      g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(x - u * 0.4, y - u * (7.2 - k * 0.4));
        g.lineTo(x + u * 0.4, y - u * (7.0 - k * 0.4));
        g.stroke();
      }
      speckles(atlas, [x - u * 1.8, y - u * 4.6, u * 3.6, u * 2.2], 14, 1.5, 3, ['#f8f0d0', '#f0c030'], 0.9);
      break;
    case 'leder':
      arms('#c83a3a');
      body(8, 5.2, u * 1.1, u * 0.95, '#d84a3a');
      // checks on the shirt
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.moveTo(x - u, y - u * (7.6 - k * 0.45));
        g.lineTo(x + u, y - u * (7.6 - k * 0.45));
        g.stroke();
      }
      body(5.4, 3.6, u * 0.95, u * 1.1, '#6a4222');
      // braces, the breast bar with an edelweiss
      g.fillStyle = '#5a3a1c';
      g.fillRect(x - u * 0.7, y - u * 8, u * 0.28, u * 2.8);
      g.fillRect(x + u * 0.42, y - u * 8, u * 0.28, u * 2.8);
      g.fillRect(x - u * 0.7, y - u * 7.0, u * 1.4, u * 0.4);
      g.fillStyle = '#f4f0e0';
      g.beginPath();
      g.arc(x, y - u * 6.8, u * 0.22, 0, TAU);
      g.fill();
      // socks, legs, shoes
      g.fillStyle = '#e8dcc4';
      g.fillRect(x - u * 0.9, y - u * 3.6, u * 0.6, u * 2.6);
      g.fillRect(x + u * 0.3, y - u * 3.6, u * 0.6, u * 2.6);
      g.fillStyle = '#2a1a10';
      g.fillRect(x - u * 1.0, y - u * 1.1, u * 0.8, u * 0.6);
      g.fillRect(x + u * 0.2, y - u * 1.1, u * 0.8, u * 0.6);
      // a green hat with a tuft
      g.fillStyle = '#2a5a2a';
      g.fillRect(x - u * 0.9, y - u * 9.7, u * 1.8, u * 0.3);
      g.fillRect(x - u * 0.55, y - u * 10.3, u * 1.1, u * 0.65);
      g.strokeStyle = '#d8d0b0';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + u * 0.5, y - u * 10.1);
      g.lineTo(x + u * 0.9, y - u * 10.9);
      g.stroke();
      break;
    case 'tabard':
      arms('#8a8e96');
      body(8, 2.8, u * 1.15, u * 1.15, '#8a8e96');
      // mail rings
      g.fillStyle = 'rgba(30,30,40,0.35)';
      for (let j = 0; j < 14; j++) {
        for (let i = 0; i < 6; i++) {
          g.fillRect(x - u + i * u * 0.36 + (j % 2) * 3, y - u * 8 + j * u * 0.38, 3, 3);
        }
      }
      body(7.8, 3.0, u * 0.75, u * 0.75, '#2a4a9a');
      g.fillStyle = '#f0c040';
      g.beginPath();
      g.moveTo(x, y - u * 7.0);
      g.lineTo(x + u * 0.5, y - u * 6.0);
      g.lineTo(x, y - u * 4.8);
      g.lineTo(x - u * 0.5, y - u * 6.0);
      g.fill();
      // pauldrons
      g.fillStyle = '#b8bcc4';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(x + s * u * 1.15, y - u * 7.7, u * 0.7, u * 0.45, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#3a3a40';
      g.fillRect(x - u * 0.9, y - u * 2.8, u * 0.7, u * 2.2);
      g.fillRect(x + u * 0.2, y - u * 2.8, u * 0.7, u * 2.2);
      break;
    default:
      // a white gown with a veil
      arms('#f4f0ec');
      body(8, 5.2, u * 0.95, u * 0.8, '#f8f6f2');
      body(5.2, 0.5, u * 0.8, u * 2.4, '#f0ece6');
      g.strokeStyle = 'rgba(200,190,180,0.8)';
      g.lineWidth = 1.5;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.moveTo(x - u * 0.6 + k * u * 0.3, y - u * 5.2);
        g.lineTo(x - u * 2.2 + k * u * 1.1, y - u * 0.6);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.moveTo(x - u * 0.6, y - u * 9.6);
      g.lineTo(x + u * 0.6, y - u * 9.6);
      g.lineTo(x + u * 1.3, y - u * 5.8);
      g.lineTo(x - u * 1.3, y - u * 5.8);
      g.fill();
      speckles(atlas, [x - u * 0.9, y - u * 6.0, u * 1.8, u * 0.8], 8, 1.5, 3, ['#f0a0b0', '#e8e0f0'], 0.9);
  }
}

/**
 * The glass of the porches: teal mullions over panes, 2.9 m square, or the
 * same with two sliding doors in the middle.
 * @param {!Object} atlas
 * @param {string} name
 * @param {boolean} doors
 */
export function porchGlass(atlas, name, doors) {
  const b = atlas.place(name, 256, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = FRAME;
  atlas.g.fillRect(...b);
  if (doors) {
    glass(atlas, x + 10, y + 10, w - 20, 60, 0.3);
    for (const dx of [10, w / 2 + 3]) {
      glass(atlas, x + dx, y + 78, w / 2 - 13, h - 84, 0.6);
      bevel(atlas, x + dx + (dx > 20 ? 6 : w / 2 - 30), y + 150, 8, 40, '#c8ccd0', 2);
    }
    // the logo on the doors and the opening hours
    logoDisc(atlas, x + w / 4, y + 120, 18);
    logoDisc(atlas, x + (3 * w) / 4, y + 120, 18);
    atlas.g.fillStyle = 'rgba(255,255,255,0.85)';
    atlas.g.fillRect(x + w / 2 + 30, y + 200, 50, 30);
    atlas.g.fillStyle = '#333';
    for (let k = 0; k < 5; k++) {
      atlas.g.fillRect(x + w / 2 + 34, y + 204 + k * 5, 40, 2);
    }
    bevel(atlas, x + w / 2 - 3, y + 72, 6, h - 72, FRAME, 2);
  } else {
    const cols = 3;
    for (let i = 0; i < cols; i++) {
      const cw = (w - 10) / cols;
      glass(atlas, x + 8 + i * cw, y + 10, cw - 8, 76, 0.3);
      glass(atlas, x + 8 + i * cw, y + 94, cw - 8, h - 104, 0.55);
    }
    // plants on the sill inside
    speckles(atlas, [x + 10, y + h - 46, w - 20, 34], 22, 5, 11, ['#3a7a2a', '#5a9a3a', '#2a5a20'], 0.9);
  }
  bevel(atlas, x, y, w, 10, '#f2f2ee', 3);
  bevel(atlas, x, y + 84, w, 10, '#f2f2ee', 3);
  atlas.mask(b, false);
  atlas.done();
}

/** Glass roof panes of the porches, light with the sky, teal ribs. */
export function glassRoof(atlas) {
  const b = atlas.place('glassRoof', 128, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = FRAME;
  atlas.g.fillRect(...b);
  for (let i = 0; i < 2; i++) {
    const g2 = atlas.g.createLinearGradient(x, y, x + w, y + h);
    g2.addColorStop(0, '#cfe6ee');
    g2.addColorStop(0.5, '#7fa8b8');
    g2.addColorStop(1, '#3c6070');
    atlas.g.fillStyle = g2;
    atlas.g.fillRect(x + 6 + i * 62, y + 4, 54, h - 8);
  }
  atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
  atlas.g.fillRect(x + 14, y + 10, 8, h - 20);
  atlas.g.fillRect(x + 76, y + 10, 8, h - 20);
  atlas.mask(b, false);
  atlas.done();
}
