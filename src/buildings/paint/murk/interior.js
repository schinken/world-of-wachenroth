import {TAU, bevel, shadeHex as shade, speckles, tone} from '../brushes.js';
import {grain, letters, rivets} from './brushes.js';
import {logoDisc} from './signs.js';
import {FRAME, SLAB, TEAL} from './style.js';

/**
 * Clothes on a rail, seen from the side: shirts, dresses and coats in many
 * colours, close together, soft folds, hems of different lengths, the
 * hangers on top. 2 m by 1.1 m.
 * @param {!Object} atlas
 * @param {string} name
 * @param {!Array<string>} colors
 * @param {boolean} long Long dresses and coats rather than shirts.
 */
export function rackClothes(atlas, name, colors, long) {
  const b = atlas.place(name, 256, 128);
  const [x, y, w, h] = b;
  const back = atlas.g.createLinearGradient(0, y, 0, y + h);
  back.addColorStop(0, '#5a4a3e');
  back.addColorStop(1, '#2a221c');
  atlas.g.fillStyle = back;
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#d0d4d8';
  atlas.g.fillRect(x, y + 4, w, 4);
  let px = x - 6;
  while (px < x + w) {
    const cw = 16 + atlas.r() * 12;
    const c = colors[(atlas.r() * colors.length) | 0];
    const len = (long ? 0.8 : 0.55) * h + atlas.r() * 0.18 * h;
    const top = y + 9;
    const g2 = atlas.g.createLinearGradient(px, 0, px + cw, 0);
    g2.addColorStop(0, shade(c, 0.55));
    g2.addColorStop(0.35, shade(c, 1.15));
    g2.addColorStop(0.7, shade(c, 0.95));
    g2.addColorStop(1, shade(c, 0.6));
    atlas.g.fillStyle = g2;
    atlas.g.beginPath();
    atlas.g.moveTo(px + 3, top + 6);
    atlas.g.quadraticCurveTo(px + cw / 2, top - 3, px + cw - 3, top + 6);
    atlas.g.lineTo(px + cw + 2, top + len);
    atlas.g.quadraticCurveTo(px + cw / 2, top + len + 4, px - 2, top + len);
    atlas.g.closePath();
    atlas.g.fill();
    // a pattern now and then: stripes, checks or flowers
    const k = atlas.r();
    if (k < 0.15) {
      atlas.g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let yy = top + 10; yy < top + len; yy += 7) {
        atlas.g.fillRect(px + 2, yy, cw - 3, 2);
      }
    } else if (k < 0.25) {
      speckles(atlas, [px + 2, top + 8, cw - 4, len - 10], 6, 1.5, 3, ['#f8f0d0', '#f0c030', '#ffffff'], 0.8);
    }
    // folds
    atlas.g.strokeStyle = shade(c, 0.6, 0.6);
    atlas.g.lineWidth = 1.5;
    atlas.g.beginPath();
    atlas.g.moveTo(px + cw * 0.6, top + 12);
    atlas.g.lineTo(px + cw * 0.55, top + len - 4);
    atlas.g.stroke();
    // the hanger hook
    atlas.g.strokeStyle = '#d8c090';
    atlas.g.lineWidth = 2;
    atlas.g.beginPath();
    atlas.g.arc(px + cw / 2, y + 6, 3.5, Math.PI, 2 * Math.PI);
    atlas.g.stroke();
    px += cw * 0.62;
  }
  atlas.mask(b, false);
  atlas.done();
}

/** The top of a rack seen from above: the rail and the shoulders on it. */
export function rackTop(atlas) {
  const b = atlas.place('rackTop', 256, 32);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#3a2c22';
  atlas.g.fillRect(...b);
  const cols = ['#c83a3a', '#2a4a8a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#2a2c34', '#e890a8'];
  for (let px = x; px < x + w; px += 7) {
    const c = cols[(atlas.r() * cols.length) | 0];
    atlas.g.fillStyle = shade(c, 0.85 + atlas.r() * 0.3);
    atlas.g.beginPath();
    atlas.g.ellipse(px + 4, y + h / 2, 4, h / 2 - 1, 0, 0, Math.PI * 2);
    atlas.g.fill();
  }
  atlas.g.fillStyle = '#e0e4e8';
  atlas.g.fillRect(x, y + h / 2 - 1.5, w, 3);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Folded clothes in stacks on a table or shelf: jeans, knits and shirts.
 * 1.6 m by 0.4 m.
 */
export function folded(atlas) {
  const b = atlas.place('folded', 256, 64);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e2d6';
  atlas.g.fillRect(...b);
  const cols = ['#2a4a8a', '#3a5a9a', '#1a2a5a', '#c83a3a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#5a5a5a'];
  for (let px = x + 2; px < x + w - 20; px += 32) {
    const c = cols[(atlas.r() * cols.length) | 0];
    for (let k = 0; k < 6; k++) {
      const py = y + h - 4 - (k + 1) * 9;
      bevel(atlas, px + (atlas.r() - 0.5) * 3, py, 28, 9, tone(c, 0.85 + atlas.r() * 0.3), 2);
    }
  }
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Wall shelving behind the racks: boxes of shoes, folded shirts, hats and
 * boots on wooden boards. 2.6 m by 2.6 m.
 */
export function wallShelf(atlas) {
  const b = atlas.place('wallShelf', 256, 256);
  const [x, y, w] = b;
  grain(atlas, b, '#6a4a2c');
  const cols = ['#2a4a8a', '#c83a3a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#5a5a5a', '#2a6a7a', '#8a5a3a'];
  for (let row = 0; row < 4; row++) {
    const sy = y + 12 + row * 60;
    atlas.g.fillStyle = '#2a1c12';
    atlas.g.fillRect(x + 8, sy, w - 16, 46);
    for (let px = x + 12; px < x + w - 34;) {
      const c = cols[(atlas.r() * cols.length) | 0];
      if (row === 0) {
        // hats
        atlas.g.fillStyle = shade(c, 0.9);
        atlas.g.fillRect(px, sy + 36, 34, 6);
        atlas.g.fillRect(px + 7, sy + 18, 20, 20);
        atlas.g.fillStyle = '#c8a040';
        atlas.g.fillRect(px + 7, sy + 30, 20, 3);
        px += 40;
        continue;
      }
      if (row === 3) {
        // boots and shoe boxes
        if (atlas.r() < 0.5) {
          atlas.g.fillStyle = shade('#5a3a22', 0.8 + atlas.r() * 0.4);
          atlas.g.fillRect(px + 4, sy + 10, 12, 34);
          atlas.g.fillRect(px + 4, sy + 36, 22, 8);
          px += 30;
        } else {
          bevel(atlas, px, sy + 22, 30, 22, tone(c, 0.9), 2);
          px += 34;
        }
        continue;
      }
      for (let k = 0; k < 5; k++) {
        const cy = sy + 44 - (k + 1) * 8;
        atlas.g.fillStyle = tone(c, 0.8 + atlas.r() * 0.35);
        atlas.g.beginPath();
        atlas.g.roundRect(px, cy, 40, 8, 3);
        atlas.g.fill();
        atlas.g.fillStyle = 'rgba(255,255,255,0.25)';
        atlas.g.fillRect(px + 2, cy + 1, 36, 2);
        atlas.g.fillStyle = 'rgba(0,0,0,0.3)';
        atlas.g.fillRect(px + 19, cy + 2, 2, 5);
      }
      px += 44;
    }
    bevel(atlas, x + 4, sy + 44, w - 8, 10, '#8a6a42', 3);
  }
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Shelves of shoes and boots in pairs: brown, black, red, white, with a
 * price card under each pair. 2.4 m by 1.7 m.
 */
export function shoeShelf(atlas) {
  const b = atlas.place('shoeShelf', 256, 192);
  const [x, y, w] = b;
  grain(atlas, b, '#6a4a2c');
  const cols = ['#5a3a22', '#2a2422', '#8a5a32', '#b8282a', '#f0ece4', '#3a5a8a', '#c89850'];
  for (let row = 0; row < 4; row++) {
    const sy = y + 8 + row * 46;
    atlas.g.fillStyle = '#2a1c12';
    atlas.g.fillRect(x + 6, sy, w - 12, 36);
    for (let px = x + 10; px < x + w - 40; px += 40) {
      const c = cols[(atlas.r() * cols.length) | 0];
      const boot = atlas.r() < 0.4;
      for (const dx of [0, 15]) {
        atlas.g.fillStyle = tone(c, 0.9 + atlas.r() * 0.2);
        if (boot) {
          atlas.g.fillRect(px + dx, sy + 6, 9, 28);
          atlas.g.fillRect(px + dx, sy + 26, 15, 8);
        } else {
          atlas.g.beginPath();
          atlas.g.roundRect(px + dx, sy + 22, 14, 12, [6, 6, 2, 2]);
          atlas.g.fill();
        }
        atlas.g.fillStyle = 'rgba(255,255,255,0.3)';
        atlas.g.fillRect(px + dx + 2, sy + (boot ? 8 : 24), 3, 4);
      }
      atlas.g.fillStyle = '#f4ecd8';
      atlas.g.fillRect(px + 8, sy + 36, 14, 5);
    }
    bevel(atlas, x + 4, sy + 36, w - 8, 8, '#8a6a42', 2);
  }
  atlas.mask(b, false);
  atlas.done();
}

/** Inside walls: warm plaster above a dark wooden wainscot, 2.6 m tall. */
export function innerWall(atlas) {
  const b = atlas.place('innerWall', 256, 256);
  const [x, y, w, h] = b;
  const fill = atlas.g.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, '#f2e8d6');
  fill.addColorStop(1, '#e0d0b4');
  atlas.g.fillStyle = fill;
  atlas.g.fillRect(...b);
  speckles(atlas, b, 60, 6, 18, ['#f8f0e2', '#dccab0'], 0.3);
  atlas.mask(b, true);
  grain(atlas, [x, y + h - 80, w, 80], '#5a3a22');
  for (let i = 0; i < 4; i++) {
    bevel(atlas, x + 6 + i * 64, y + h - 72, 52, 60, '#6a4628', 3);
  }
  bevel(atlas, x, y + h - 86, w, 10, '#3a2414', 3);
  atlas.mask([x, y + h - 86, w, 86], false);
  atlas.done();
}

/** Stone tiles of the shop floor, warm and polished. */
export function floorTile(atlas) {
  const b = atlas.place('floor', 256, 256);
  const [x, y] = b;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      bevel(atlas, x + i * 64, y + j * 64, 64, 64, tone((i + j) % 2 ? '#d8c8a8' : '#c8b08a', 0.92 + atlas.r() * 0.12), 3);
    }
  }
  speckles(atlas, b, 40, 8, 24, ['#ffffff'], 0.08);
  atlas.mask(b, false);
  atlas.done();
}

/** Red velvet curtain of a changing booth. */
export function curtain(atlas) {
  const b = atlas.place('curtain', 128, 256);
  const [x, y, w, h] = b;
  for (let i = 0; i < 8; i++) {
    const g2 = atlas.g.createLinearGradient(x + i * 16, 0, x + i * 16 + 16, 0);
    g2.addColorStop(0, '#5a0e14');
    g2.addColorStop(0.5, '#b8283a');
    g2.addColorStop(1, '#5a0e14');
    atlas.g.fillStyle = g2;
    atlas.g.fillRect(x + i * 16, y, 16, h);
  }
  atlas.g.fillStyle = '#d8b040';
  atlas.g.fillRect(x, y + h - 10, w, 6);
  for (let i = 0; i < 8; i++) {
    atlas.g.beginPath();
    atlas.g.arc(x + i * 16 + 8, y + 6, 4, 0, TAU);
    atlas.g.fill();
  }
  atlas.mask(b, false);
  atlas.done();
}

/** A tall mirror in a carved gilt frame. */
export function mirror(atlas) {
  const b = atlas.place('mirror', 128, 256);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#b8862c', 8);
  rivets(atlas, x + 6, y + 6, x + w - 6, y + 6, 6, 2.6, '#f4d27a');
  const g2 = atlas.g.createLinearGradient(x, y, x + w, y + h);
  g2.addColorStop(0, '#e8f0f4');
  g2.addColorStop(0.4, '#9ab0bc');
  g2.addColorStop(0.7, '#c8d8e0');
  g2.addColorStop(1, '#6a808c');
  atlas.g.fillStyle = g2;
  atlas.g.beginPath();
  atlas.g.roundRect(x + 14, y + 14, w - 28, h - 28, [40, 40, 4, 4]);
  atlas.g.fill();
  atlas.g.fillStyle = 'rgba(255,255,255,0.4)';
  atlas.g.beginPath();
  atlas.g.moveTo(x + 24, y + h - 40);
  atlas.g.lineTo(x + 60, y + 40);
  atlas.g.lineTo(x + 76, y + 40);
  atlas.g.lineTo(x + 40, y + h - 40);
  atlas.g.fill();
  atlas.mask(b, false);
  atlas.done();
}

/** The front of the counter: carved wood with the logo. */
export function counterFront(atlas) {
  const b = atlas.place('counter', 256, 128);
  const [x, y, w, h] = b;
  grain(atlas, b, '#6a4226');
  for (let i = 0; i < 4; i++) {
    bevel(atlas, x + 8 + i * 62, y + 14, 54, h - 28, '#7a5030', 4);
  }
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + h / 2, 34, 0, TAU);
  atlas.g.fill();
  logoDisc(atlas, x + w / 2, y + h / 2, 30);
  bevel(atlas, x, y, w, 10, '#c8a040', 3);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Hanging boards over the departments.
 * @param {!Object} atlas
 * @param {string} name
 * @param {string} text
 */
export function deptSign(atlas, name, text) {
  const b = atlas.place(name, 256, 64);
  const [x, y, w, h] = b;
  bevel(atlas, x, y, w, h, '#3a2414', 4);
  bevel(atlas, x + 6, y + 6, w - 12, h - 12, TEAL, 3);
  letters(atlas, text, x + w / 2, y + h / 2 + 2, 30, '#ffffff', shade(FRAME, 0.5), w - 30, SLAB, 700);
  atlas.mask(b, false);
  atlas.done();
}
