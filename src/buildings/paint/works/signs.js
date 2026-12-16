import {TAU, speckles} from '../brushes.js';
import {bevel, letters, rivets} from './brushes.js';
import {KR_BLUE, KR_RED, SCRIPT, WORD} from './style.js';

/**
 * Röckelein's KR: a blue K-block and a red R beside it, parted by a white
 * seam, drawn into a box of w by h (the emblem is about 1.48 by 1).
 * @param {!Object} atlas
 * @param {number} x
 * @param {number} y
 * @param {number} w
 * @param {number} h
 */
function emblem(atlas, x, y, w, h) {
  const {g} = atlas;
  const X = u => x + (u / 600) * w;
  const Y = v => y + (v / 405) * h;
  g.fillStyle = KR_BLUE;
  g.beginPath();
  for (const [u, v] of [
    [0, 0],
    [318, 0],
    [172, 202],
    [328, 405],
    [0, 405],
  ]) {
    g.lineTo(X(u), Y(v));
  }
  g.fill();
  g.fillStyle = KR_RED;
  g.beginPath();
  g.moveTo(X(336), Y(0));
  g.lineTo(X(480), Y(0));
  g.bezierCurveTo(X(560), Y(0), X(600), Y(50), X(600), Y(112));
  g.bezierCurveTo(X(600), Y(170), X(565), Y(212), X(508), Y(232));
  g.lineTo(X(600), Y(405));
  g.lineTo(X(346), Y(405));
  g.lineTo(X(192), Y(202));
  g.closePath();
  g.fill();
  // painted light: a soft sheen over the top
  const sheen = g.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  g.fillStyle = sheen;
  g.fillRect(x, y, w, h);
}

/**
 * RÖCKELEIN in its heavy condensed blue letters.
 * @param {!Object} atlas
 * @param {number} x Middle.
 * @param {number} y Middle.
 * @param {number} size
 * @param {number} maxW
 * @param {string=} fill
 */
function wordmark(atlas, x, y, size, maxW, fill = KR_BLUE) {
  letters(atlas, 'RÖCKELEIN', x, y, size, fill, null, maxW, WORD);
}

/** The emblem alone on a white enamel plate with a riveted rim. */
export function plateKR(atlas) {
  const [x, y, w, h] = atlas.place('kr', 256, 192, false);
  bevel(atlas, x, y, w, h, '#f4f4f0', 6);
  emblem(atlas, x + 22, y + 20, w - 44, h - 40);
  rivets(atlas, x + 10, y + 10, x + w - 10, y + 10, 7, 3.5);
  rivets(atlas, x + 10, y + h - 10, x + w - 10, y + h - 10, 7, 3.5);
  atlas.done();
}

/** The emblem over the word, as on the tower and the trucks. */
export function plateKRWord(atlas) {
  const [x, y, w, h] = atlas.place('krWord', 512, 448, false);
  bevel(atlas, x, y, w, h, '#f6f6f2', 8);
  emblem(atlas, x + 66, y + 34, w - 132, (w - 132) / 1.48);
  wordmark(atlas, x + w / 2, y + h - 74, 104, w - 70);
  atlas.g.strokeStyle = 'rgba(40,40,50,0.4)';
  atlas.g.lineWidth = 3;
  atlas.g.strokeRect(x + 12, y + 12, w - 24, h - 24);
  rivets(atlas, x + 16, y + 16, x + w - 16, y + 16, 12, 5);
  rivets(atlas, x + 16, y + h - 16, x + w - 16, y + h - 16, 12, 5);
  atlas.done();
}

/**
 * A long sign: the emblem, then lines of lettering.
 * @param {!Object} atlas
 * @param {string} name
 * @param {number} w
 * @param {number} h
 * @param {string} big
 * @param {string} small
 */
export function longSign(atlas, name, w, h, big, small) {
  const [x, y] = atlas.place(name, w, h, false);
  bevel(atlas, x, y, w, h, '#f6f6f2', 6);
  const eh = h - 28;
  emblem(atlas, x + 16, y + 14, eh * 1.48, eh);
  const tx = x + 16 + eh * 1.48 + (w - eh * 1.48 - 32) / 2 + 8;
  const tw = w - eh * 1.48 - 56;
  if (small) {
    wordmark(atlas, tx, y + h * 0.38, h * 0.56, tw);
    letters(atlas, small, tx, y + h * 0.8, h * 0.22, '#1a2a4a', null, tw, WORD);
  } else {
    wordmark(atlas, tx, y + h / 2 + 2, h * 0.8, tw);
  }
  atlas.g.fillStyle = KR_BLUE;
  atlas.g.fillRect(x, y + h - 6, w, 6);
  atlas.done();
}

/** "Kaspar Röckelein" in blue script, as over the door of the head office. */
export function scriptSign(atlas) {
  const [x, y, w, h] = atlas.place('script', 1024, 176, false);
  atlas.g.fillStyle = '#ecece6';
  atlas.g.fillRect(x, y, w, h);
  speckles(atlas, [x, y, w, h], 80, 6, 30, ['#f4f4ee', '#e0e0d8'], 0.4);
  // letters of light-edged blue, standing a little off the wall
  atlas.g.save();
  atlas.g.font = `italic 700 ${h * 0.7}px ${SCRIPT}`;
  atlas.g.textAlign = 'center';
  atlas.g.textBaseline = 'middle';
  const tw = atlas.g.measureText('Kaspar Röckelein').width;
  atlas.g.translate(x + w / 2, y + h * 0.55);
  atlas.g.scale(Math.min(1, (w - 40) / tw), 1);
  atlas.g.fillStyle = 'rgba(0,0,0,0.3)';
  atlas.g.fillText('Kaspar Röckelein', 5, 6);
  atlas.g.lineWidth = 7;
  atlas.g.strokeStyle = '#a8c4ec';
  atlas.g.strokeText('Kaspar Röckelein', 0, 0);
  const grad = atlas.g.createLinearGradient(0, -h * 0.3, 0, h * 0.3);
  grad.addColorStop(0, '#4a7ad0');
  grad.addColorStop(1, '#1c3a80');
  atlas.g.fillStyle = grad;
  atlas.g.fillText('Kaspar Röckelein', 0, 0);
  atlas.g.restore();
  atlas.done();
}

/** A tall banner for the flagpoles: blue hem, the emblem, the word running down. */
export function banner(atlas) {
  const [x, y, w, h] = atlas.place('flag', 128, 384, false);
  atlas.g.fillStyle = '#f6f6f2';
  atlas.g.fillRect(x, y, w, h);
  atlas.g.fillStyle = KR_BLUE;
  atlas.g.fillRect(x, y, w, 16);
  atlas.g.fillRect(x, y + h - 24, w, 24);
  emblem(atlas, x + 14, y + 30, w - 28, (w - 28) / 1.48);
  atlas.g.save();
  atlas.g.translate(x + w / 2, y + 250);
  atlas.g.rotate(Math.PI / 2);
  wordmark(atlas, 0, 0, 58, 200);
  atlas.g.restore();
  // folds
  for (let i = 0; i < 3; i++) {
    const grad = atlas.g.createLinearGradient(x + i * 43, 0, x + i * 43 + 43, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    grad.addColorStop(1, 'rgba(0,0,0,0.08)');
    atlas.g.fillStyle = grad;
    atlas.g.fillRect(x + i * 43, y, 43, h);
  }
  atlas.done();
}

/** Bay numbers: ten white digits on blue enamel, side by side. */
export function numbers(atlas) {
  const [x, y] = atlas.place('digits', 640, 64, false);
  for (let i = 0; i < 10; i++) {
    bevel(atlas, x + i * 64 + 2, y + 2, 60, 60, KR_BLUE, 3);
    letters(atlas, String(i), x + i * 64 + 32, y + 34, 50, '#ffffff', null, 50, WORD);
  }
  atlas.done();
}

/** Safety plates: a yellow warning triangle and a blue round order. */
export function safety(atlas) {
  let [x, y, w, h] = atlas.place('warn', 128, 128, false);
  atlas.g.fillStyle = '#f4f2ea';
  atlas.g.fillRect(x, y, w, h);
  atlas.g.fillStyle = '#1a1a1a';
  atlas.g.beginPath();
  atlas.g.moveTo(x + 64, y + 10);
  atlas.g.lineTo(x + 120, y + 112);
  atlas.g.lineTo(x + 8, y + 112);
  atlas.g.fill();
  atlas.g.fillStyle = '#f2c414';
  atlas.g.beginPath();
  atlas.g.moveTo(x + 64, y + 26);
  atlas.g.lineTo(x + 106, y + 104);
  atlas.g.lineTo(x + 22, y + 104);
  atlas.g.fill();
  letters(atlas, '!', x + 64, y + 76, 52, '#1a1a1a', null, 60, WORD);
  atlas.done();
  [x, y, w, h] = atlas.place('order', 128, 128, false);
  atlas.g.fillStyle = '#f4f2ea';
  atlas.g.fillRect(x, y, w, h);
  atlas.g.fillStyle = '#1e5ab4';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 64, 56, 0, TAU);
  atlas.g.fill();
  // a hard hat
  atlas.g.fillStyle = '#ffffff';
  atlas.g.beginPath();
  atlas.g.arc(x + 64, y + 74, 30, Math.PI, 0);
  atlas.g.fill();
  atlas.g.fillRect(x + 26, y + 72, 76, 8);
  atlas.done();
}
