import {TAU} from '../brushes.js';
import {strokes} from './brushes.js';
import {boards, rivets} from './timber.js';

/**
 * A cloth banner with a painted sign, the cloth tinted, the sign kept.
 * @param {!Object} s
 * @param {string} name
 * @param {string} sign 'skull', 'axes' or 'claws'.
 */
export function banner(s, name, sign) {
  const [x, y, w, h] = s.place(name, 256, 512);
  const {g, r} = s;
  g.fillStyle = '#e8d8c8';
  g.fillRect(x, y, w, h);
  strokes(s, [x, y, w, h], 400, 60, 3, Math.PI / 2, ['#f4ecdc', '#c8b8a4', '#d8c8b4'], 0.4);
  // folds
  for (let k = 0; k < 4; k++) {
    const fx = x + ((k + 0.5) / 4) * w + (r() - 0.5) * 20;
    const fold = g.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(60,30,20,0.35)');
    fold.addColorStop(1, 'rgba(255,255,255,0.12)');
    g.fillStyle = fold;
    g.fillRect(fx - 26, y, 52, h);
  }
  s.maskPath(true, c => c.rect(x, y, w, h));
  // a dark border band
  g.strokeStyle = '#1c1210';
  g.lineWidth = 14;
  g.strokeRect(x + 18, y + 18, w - 36, h - 36);
  s.mk.strokeStyle = '#000';
  s.mk.lineWidth = 14;
  s.mk.strokeRect(x + 18, y + 18, w - 36, h - 36);
  const cx = x + w / 2;
  const cy = y + h * 0.42;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ink = (path, fill) => {
    g.fillStyle = fill;
    g.strokeStyle = '#140c0a';
    g.lineWidth = 6;
    g.beginPath();
    path(g);
    g.fill();
    g.stroke();
    s.mk.fillStyle = '#000';
    s.mk.beginPath();
    path(s.mk);
    s.mk.fill();
  };
  switch (sign) {
    case 'skull':
      // a boar skull with two tusks
      ink(c => {
        c.moveTo(cx - 60, cy - 50);
        c.quadraticCurveTo(cx, cy - 110, cx + 60, cy - 50);
        c.lineTo(cx + 40, cy + 40);
        c.quadraticCurveTo(cx, cy + 80, cx - 40, cy + 40);
        c.closePath();
      }, '#e8dcc0');
      ink(c => {
        c.ellipse(cx - 26, cy - 20, 15, 11, 0.3, 0, TAU);
        c.moveTo(cx + 41, cy - 20);
        c.ellipse(cx + 26, cy - 20, 15, 11, -0.3, 0, TAU);
      }, '#140c0a');
      for (const sgn of [-1, 1]) {
        ink(c => {
          c.moveTo(cx + sgn * 30, cy + 40);
          c.quadraticCurveTo(cx + sgn * 90, cy + 40, cx + sgn * 80, cy - 30);
          c.quadraticCurveTo(cx + sgn * 70, cy + 20, cx + sgn * 26, cy + 26);
          c.closePath();
        }, '#f4ecd8');
      }
      break;
    case 'axes':
      for (const sgn of [-1, 1]) {
        ink(c => {
          c.moveTo(cx - sgn * 80, cy + 110);
          c.lineTo(cx - sgn * 70, cy + 120);
          c.lineTo(cx + sgn * 70, cy - 90);
          c.lineTo(cx + sgn * 60, cy - 100);
          c.closePath();
        }, '#6a4424');
        ink(c => {
          c.moveTo(cx + sgn * 50, cy - 90);
          c.quadraticCurveTo(cx + sgn * 120, cy - 110, cx + sgn * 110, cy - 30);
          c.quadraticCurveTo(cx + sgn * 90, cy - 50, cx + sgn * 75, cy - 50);
          c.closePath();
        }, '#c8c4c0');
      }
      break;
    case 'claws':
      for (let k = -1; k <= 1; k++) {
        ink(c => {
          c.moveTo(cx + k * 44 - 20, cy - 100);
          c.quadraticCurveTo(cx + k * 44 + 30, cy - 10, cx + k * 44 - 4, cy + 110);
          c.quadraticCurveTo(cx + k * 44 + 6, cy - 10, cx + k * 44 - 20, cy - 100);
          c.closePath();
        }, '#1a1210');
      }
      break;
  }
  s.done();
}

/**
 * A round shield of planks with an iron rim and boss, painted on the front.
 * @param {!Object} s
 * @param {string} name
 * @param {number} style
 */
export function shield(s, name, style) {
  const [x, y, w, h] = s.place(name, 256, 256);
  const {g} = s;
  boards(s, [x, y, w, h], 52, '#8a6038');
  const cx = x + w / 2;
  const cy = y + h / 2;
  // painted halves or a ring, tinted
  g.save();
  g.beginPath();
  if (style === 0) {
    g.rect(x, y, w / 2, h);
  } else {
    g.arc(cx, cy, 90, 0, TAU);
    g.arc(cx, cy, 50, 0, TAU, true);
  }
  g.clip();
  g.fillStyle = 'rgba(230,220,210,0.8)';
  g.fillRect(x, y, w, h);
  g.restore();
  s.maskPath(true, c => {
    if (style === 0) {
      c.rect(x, y, w / 2, h);
    } else {
      c.arc(cx, cy, 90, 0, TAU);
      c.arc(cx, cy, 50, 0, TAU, true);
    }
  });
  g.lineWidth = 16;
  g.strokeStyle = '#2a2628';
  g.beginPath();
  g.arc(cx, cy, 118, 0, TAU);
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = '#6a6668';
  g.beginPath();
  g.arc(cx - 2, cy - 2, 120, Math.PI * 0.9, Math.PI * 1.6);
  g.stroke();
  s.mk.lineWidth = 18;
  s.mk.strokeStyle = '#000';
  s.mk.beginPath();
  s.mk.arc(cx, cy, 118, 0, TAU);
  s.mk.stroke();
  const boss = g.createRadialGradient(cx - 8, cy - 8, 2, cx, cy, 30);
  boss.addColorStop(0, '#a8a4a0');
  boss.addColorStop(0.5, '#4a4648');
  boss.addColorStop(1, '#1a1818');
  g.fillStyle = boss;
  g.beginPath();
  g.arc(cx, cy, 30, 0, TAU);
  g.fill();
  s.maskPath(false, c => c.arc(cx, cy, 31, 0, TAU));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    rivets(s, cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, cx + Math.cos(a) * 110, cy + Math.sin(a) * 110, 1, 5);
  }
  s.done();
}

/**
 * A window lit from inside: warm light, brightest low in the middle, and
 * lead bars or the dark edge of a hole.
 * @param {!Object} s
 * @param {string} name
 * @param {boolean} bars
 */
export function litPane(s, name, bars) {
  const [x, y, w, h] = s.place(name, 128, 192);
  const {g} = s;
  const glow = g.createRadialGradient(x + w / 2, y + h * 0.75, 4, x + w / 2, y + h * 0.6, h * 0.75);
  glow.addColorStop(0, '#ffe8a0');
  glow.addColorStop(0.45, '#f0a040');
  glow.addColorStop(1, '#8a3a10');
  g.fillStyle = glow;
  g.fillRect(x, y, w, h);
  // a shadow of something inside
  g.fillStyle = 'rgba(80,30,8,0.45)';
  g.beginPath();
  g.ellipse(x + w * 0.3, y + h * 0.85, w * 0.22, h * 0.3, 0, 0, TAU);
  g.fill();
  if (bars) {
    g.fillStyle = '#3a2410';
    g.fillRect(x + w / 2 - 4, y, 8, h);
    g.fillRect(x, y + h / 3 - 3, w, 7);
    g.fillRect(x, y + (2 * h) / 3 - 3, w, 7);
  }
  g.strokeStyle = 'rgba(40,20,8,0.9)';
  g.lineWidth = 14;
  g.strokeRect(x, y, w, h);
  s.done();
}

/**
 * A shop sign: a board in a dark frame with a painted picture.
 * @param {!Object} s
 * @param {string} name
 * @param {string} icon 'mug', 'meat' or 'bread'.
 */
export function sign(s, name, icon) {
  const [x, y, w, h] = s.place(name, 256, 192);
  const {g} = s;
  boards(s, [x, y, w, h], 64, '#9a6a3c');
  g.strokeStyle = '#2a1a10';
  g.lineWidth = 16;
  g.strokeRect(x + 8, y + 8, w - 16, h - 16);
  rivets(s, x + 14, y + 14, x + w - 14, y + 14, 5, 5);
  rivets(s, x + 14, y + h - 14, x + w - 14, y + h - 14, 5, 5);
  const cx = x + w / 2;
  const cy = y + h / 2;
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#1a100a';
  switch (icon) {
    case 'mug':
      g.fillStyle = '#c8a060';
      g.fillRect(cx - 40, cy - 40, 70, 90);
      g.strokeRect(cx - 40, cy - 40, 70, 90);
      g.beginPath();
      g.arc(cx + 34, cy + 5, 22, -Math.PI / 2, Math.PI / 2);
      g.stroke();
      g.fillStyle = '#f8f4e8';
      g.beginPath();
      g.ellipse(cx - 5, cy - 44, 46, 16, 0, 0, TAU);
      g.fill();
      g.stroke();
      break;
    case 'meat':
      g.fillStyle = '#b84a34';
      g.beginPath();
      g.ellipse(cx - 10, cy, 60, 40, -0.4, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = '#f0e4cc';
      g.beginPath();
      g.ellipse(cx - 10, cy, 30, 18, -0.4, 0, TAU);
      g.fill();
      g.fillRect(cx + 40, cy - 34, 50, 14);
      g.strokeRect(cx + 40, cy - 34, 50, 14);
      break;
    case 'bread':
      g.fillStyle = '#d0904a';
      g.beginPath();
      g.ellipse(cx, cy + 6, 74, 40, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.strokeStyle = '#7a4a20';
      for (const k of [-36, 0, 36]) {
        g.beginPath();
        g.moveTo(cx + k - 14, cy - 14);
        g.lineTo(cx + k + 14, cy + 22);
        g.stroke();
      }
      break;
  }
  s.done();
}
