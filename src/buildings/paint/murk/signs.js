import {TAU, shadeHex as shade, speckles} from '../brushes.js';
import {letters, rivets, strokes} from './brushes.js';
import {FRAME, SLAB, TEAL} from './style.js';

/**
 * The round Murk logo: a teal disc with a white script M.
 * @param {!Object} atlas
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 */
export function logoDisc(atlas, cx, cy, r) {
  const {g} = atlas;
  g.fillStyle = TEAL;
  g.beginPath();
  g.arc(cx, cy, r, 0, TAU);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = r * 0.16;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // a flowing M: up, down, up, down with a curl
  g.beginPath();
  g.moveTo(cx - r * 0.62, cy + r * 0.5);
  g.bezierCurveTo(cx - r * 0.55, cy - r * 0.1, cx - r * 0.45, cy - r * 0.55, cx - r * 0.3, cy - r * 0.5);
  g.bezierCurveTo(cx - r * 0.15, cy - r * 0.4, cx - r * 0.2, cy + r * 0.2, cx - r * 0.1, cy + r * 0.45);
  g.bezierCurveTo(cx, cy - r * 0.2, cx + r * 0.1, cy - r * 0.55, cx + r * 0.25, cy - r * 0.5);
  g.bezierCurveTo(cx + r * 0.4, cy - r * 0.4, cx + r * 0.3, cy + r * 0.3, cx + r * 0.4, cy + r * 0.45);
  g.bezierCurveTo(cx + r * 0.48, cy + r * 0.55, cx + r * 0.62, cy + r * 0.4, cx + r * 0.68, cy + r * 0.25);
  g.stroke();
  g.lineWidth = r * 0.07;
  g.beginPath();
  g.moveTo(cx - r * 0.62, cy + r * 0.5);
  g.bezierCurveTo(cx - r * 0.9, cy + r * 0.2, cx - r * 0.75, cy - r * 0.7, cx - r * 0.3, cy - r * 0.5);
  g.stroke();
}

/** The logo alone, for discs and banners: kept in its colours. */
export function logoTile(atlas) {
  const b = atlas.place('logo', 256, 256);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = shade(FRAME, 0.7);
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 124, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + w / 2, 114, 0, TAU);
  atlas.g.fill();
  logoDisc(atlas, x + w / 2, y + w / 2, 106);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * Two people of the shop's family sign: a grown-up and a child, as the cut
 * figures beside the real letters.
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} y Foot.
 * @param {number} h
 * @param {string} color
 * @param {boolean} flip
 */
function family(atlas, x, y, h, color, flip) {
  const {g} = atlas;
  g.save();
  g.translate(x, y);
  if (flip) {
    g.scale(-1, 1);
  }
  g.fillStyle = color;
  const person = (px, ph, skirt) => {
    const u = ph / 8;
    g.beginPath();
    g.arc(px, -ph + u, u * 0.9, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(px - u * 1.1, -ph + u * 2.2);
    g.lineTo(px + u * 1.1, -ph + u * 2.2);
    g.lineTo(px + (skirt ? u * 1.8 : u * 0.9), -u * 3);
    g.lineTo(px - (skirt ? u * 1.8 : u * 0.9), -u * 3);
    g.fill();
    g.fillRect(px - u * 0.8, -u * 3, u * 0.6, u * 3);
    g.fillRect(px + u * 0.2, -u * 3, u * 0.6, u * 3);
  };
  person(0, h, true);
  person(h * 0.32, h * 0.62, false);
  g.restore();
}

/**
 * The lettering on the front: MURK in big teal slab letters with the cut
 * figures of a family at both ends and the line below, on the pale panels
 * of the wall, 10 m by 2.5 m.
 */
export function murkSign(atlas) {
  const b = atlas.place('signMurk', 1024, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#e8e6e0';
  atlas.g.fillRect(...b);
  speckles(atlas, b, 120, 8, 26, ['#f2f0ea', '#dcd8d0'], 0.3);
  speckles(atlas, b, 400, 0.6, 1.6, ['#a8a49a'], 0.4);
  atlas.g.fillStyle = 'rgba(70,66,60,0.6)';
  atlas.g.fillRect(x + w / 2 - 2, y, 4, h);
  atlas.mask(b, true);
  // the letters stand out from the wall: a shadow, a dark side, a face
  atlas.g.font = `bold 176px ${SLAB}`;
  atlas.g.textAlign = 'center';
  atlas.g.textBaseline = 'alphabetic';
  const tx = x + w / 2;
  const ty = y + 172;
  const tw = atlas.g.measureText('MURK').width;
  atlas.g.save();
  atlas.g.translate(tx, ty);
  atlas.g.scale(Math.min(1, 640 / tw), 1);
  atlas.g.fillStyle = 'rgba(40,40,40,0.3)';
  atlas.g.fillText('MURK', 10, 12);
  atlas.g.fillStyle = TEAL;
  for (let k = 7; k > 0; k--) {
    atlas.g.fillText('MURK', k, k);
  }
  // brushed steel letters as on the real wall, their sides in teal
  const face = atlas.g.createLinearGradient(0, -150, 0, 0);
  face.addColorStop(0, '#f4f6f8');
  face.addColorStop(0.5, '#b8c2c6');
  face.addColorStop(1, '#8a969c');
  atlas.g.fillStyle = face;
  atlas.g.fillText('MURK', 0, 0);
  atlas.g.restore();
  atlas.mask([x + 170, y + 10, w - 340, 180], false);
  family(atlas, x + 120, y + 182, 150, '#2c3438', false);
  family(atlas, x + w - 120, y + 182, 150, '#2c3438', true);
  atlas.mask([x + 40, y + 20, 140, 170], false);
  atlas.mask([x + w - 180, y + 20, 140, 170], false);
  letters(atlas, 'BEKLEIDUNGSHAUS FÜR DIE GANZE FAMILIE', tx, y + 222, 30, '#4a5458', null, 700, SLAB, 700);
  atlas.mask([x + 150, y + 200, w - 300, 44], false);
  atlas.done();
}

/**
 * The poster in its frame of tubes: "Wir lieben Trachten!" with a couple
 * in Dirndl and Lederhosen, the Murk logo on top. 3 m by 6 m.
 */
export function poster(atlas) {
  const b = atlas.place('poster', 256, 512);
  const [x, y, w, h] = b;
  const sky = atlas.g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#f6f4ee');
  sky.addColorStop(0.55, '#e6efe4');
  sky.addColorStop(1, '#8ab070');
  atlas.g.fillStyle = sky;
  atlas.g.fillRect(...b);
  // meadow and hills behind
  atlas.g.fillStyle = '#9ac080';
  atlas.g.beginPath();
  atlas.g.moveTo(x, y + h * 0.7);
  atlas.g.quadraticCurveTo(x + w * 0.4, y + h * 0.58, x + w, y + h * 0.66);
  atlas.g.lineTo(x + w, y + h);
  atlas.g.lineTo(x, y + h);
  atlas.g.fill();
  logoDisc(atlas, x + 40, y + 40, 24);
  letters(atlas, 'MURK', x + 120, y + 42, 40, TEAL, null, 140, SLAB, 700);
  letters(atlas, 'WIR LIEBEN', x + w / 2, y + 100, 30, '#3a3a3a', null, 220, SLAB, 700);
  letters(atlas, 'TRACHTEN!', x + w / 2, y + 136, 36, '#3a3a3a', null, 230, SLAB, 700);
  // the couple: a woman in a Dirndl, a man in Lederhosen
  const g = atlas.g;
  const skin = '#e0b088';
  const fy = y + h - 30;
  // her
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x + 86, fy - 270, 20, 0, TAU);
  g.fill();
  g.fillStyle = '#8a5a2a';
  g.beginPath();
  g.arc(x + 86, fy - 276, 21, Math.PI, TAU);
  g.fill();
  g.fillRect(x + 66, fy - 276, 10, 40);
  g.fillStyle = '#f8f4ec';
  g.fillRect(x + 66, fy - 248, 40, 40);
  g.fillStyle = '#2a5a3a';
  g.fillRect(x + 70, fy - 226, 32, 34);
  g.fillStyle = '#b83a3a';
  g.beginPath();
  g.moveTo(x + 66, fy - 192);
  g.lineTo(x + 106, fy - 192);
  g.lineTo(x + 124, fy - 80);
  g.lineTo(x + 48, fy - 80);
  g.fill();
  g.fillStyle = '#e8e0cc';
  g.beginPath();
  g.moveTo(x + 76, fy - 192);
  g.lineTo(x + 98, fy - 192);
  g.lineTo(x + 104, fy - 90);
  g.lineTo(x + 70, fy - 90);
  g.fill();
  g.fillStyle = skin;
  g.fillRect(x + 72, fy - 80, 9, 66);
  g.fillRect(x + 92, fy - 80, 9, 66);
  g.fillStyle = '#3a2a1a';
  g.fillRect(x + 70, fy - 16, 14, 10);
  g.fillRect(x + 90, fy - 16, 14, 10);
  // him
  g.fillStyle = skin;
  g.beginPath();
  g.arc(x + 168, fy - 290, 21, 0, TAU);
  g.fill();
  g.fillStyle = '#4a3020';
  g.beginPath();
  g.arc(x + 168, fy - 296, 22, Math.PI, TAU);
  g.fill();
  g.fillStyle = '#f2eee6';
  g.fillRect(x + 146, fy - 266, 46, 80);
  g.fillStyle = '#2a4a2a';
  g.fillRect(x + 146, fy - 262, 14, 76);
  g.fillRect(x + 178, fy - 262, 14, 76);
  g.fillStyle = '#6a4222';
  g.fillRect(x + 146, fy - 186, 46, 52);
  g.fillRect(x + 160, fy - 220, 6, 40);
  g.fillRect(x + 172, fy - 220, 6, 40);
  g.fillStyle = skin;
  g.fillRect(x + 150, fy - 134, 12, 40);
  g.fillRect(x + 176, fy - 134, 12, 40);
  g.fillStyle = '#e8dcc4';
  g.fillRect(x + 149, fy - 96, 14, 80);
  g.fillRect(x + 175, fy - 96, 14, 80);
  g.fillStyle = '#3a2a1a';
  g.fillRect(x + 146, fy - 16, 20, 10);
  g.fillRect(x + 172, fy - 16, 20, 10);
  // arm in arm
  g.strokeStyle = '#f2eee6';
  g.lineWidth = 12;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 148, fy - 254);
  g.lineTo(x + 108, fy - 220);
  g.stroke();
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A banner of teal cloth with the logo, white trims and a ragged foot,
 * hung from the cornice.
 */
export function bannerTile(atlas) {
  const b = atlas.place('banner', 128, 384);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = TEAL;
  atlas.g.fillRect(...b);
  strokes(atlas, b, 70, 60, 3, Math.PI / 2, [shade(TEAL, 0.8), shade(TEAL, 1.2)], 0.4);
  const fold = atlas.g.createLinearGradient(x, 0, x + w, 0);
  fold.addColorStop(0, 'rgba(0,0,0,0.3)');
  fold.addColorStop(0.3, 'rgba(255,255,255,0.08)');
  fold.addColorStop(0.7, 'rgba(0,0,0,0.05)');
  fold.addColorStop(1, 'rgba(0,0,0,0.3)');
  atlas.g.fillStyle = fold;
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#f2efe6';
  atlas.g.fillRect(x + 8, y, 8, h);
  atlas.g.fillRect(x + w - 16, y, 8, h);
  atlas.g.fillStyle = '#c8a040';
  atlas.g.fillRect(x, y, w, 18);
  rivets(atlas, x + 10, y + 9, x + w - 10, y + 9, 5, 3, '#8a6a20');
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + 130, 50, 0, TAU);
  atlas.g.fill();
  logoDisc(atlas, x + w / 2, y + 130, 44);
  letters(atlas, 'MURK', x + w / 2, y + 220, 32, '#f8f6f0', shade(FRAME, 0.6), 110, SLAB, 700);
  atlas.g.fillStyle = '#c8a040';
  atlas.g.beginPath();
  atlas.g.moveTo(x + w / 2, y + 260);
  atlas.g.lineTo(x + w / 2 + 12, y + 280);
  atlas.g.lineTo(x + w / 2, y + 300);
  atlas.g.lineTo(x + w / 2 - 12, y + 280);
  atlas.g.fill();
  atlas.mask(b, false);
  atlas.done();
}

/** The round sign of the bakery café on the annex: "BACK" on red. */
export function backSign(atlas) {
  const b = atlas.place('signBack', 256, 256);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#e8e6e0';
  atlas.g.fillRect(...b);
  const cx = x + w / 2;
  const cy = y + w / 2;
  atlas.g.fillStyle = '#3a1a10';
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 124, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#9a2a20';
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 116, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = '#f4e6c8';
  atlas.g.lineWidth = 4;
  atlas.g.beginPath();
  atlas.g.arc(cx, cy, 104, 0, TAU);
  atlas.g.stroke();
  letters(atlas, 'BACK', cx, cy + 8, 74, '#f8f0e0', '#4a0a04', 200, SLAB, 700);
  letters(atlas, 'BÄCKEREI · CAFÉ', cx, cy - 58, 20, '#f4e6c8', null, 170, SLAB, 700);
  // a pretzel
  atlas.g.strokeStyle = '#d89048';
  atlas.g.lineWidth = 9;
  atlas.g.beginPath();
  atlas.g.arc(cx - 16, cy + 62, 16, 0.3, TAU - 0.3);
  atlas.g.arc(cx + 16, cy + 62, 16, Math.PI + 0.3, Math.PI - 0.3 + TAU);
  atlas.g.stroke();
  atlas.mask(b, false);
  atlas.done();
}
