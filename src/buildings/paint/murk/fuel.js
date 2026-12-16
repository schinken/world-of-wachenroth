import {TAU, bevel} from '../brushes.js';
import {letters, rivets, strokes} from './brushes.js';
import {ELO_GREEN, ELO_RED, SLAB} from './style.js';

/**
 * The fascia of the canopy: ELO green with the red stripe and brass bolts,
 * 3 m by 0.9 m.
 */
export function eloFascia(atlas) {
  const b = atlas.place('eloFascia', 256, 64);
  const [x, y, w, h] = b;
  const g2 = atlas.g.createLinearGradient(0, y, 0, y + h);
  g2.addColorStop(0, '#5ac060');
  g2.addColorStop(0.6, ELO_GREEN);
  g2.addColorStop(1, '#1e6a28');
  atlas.g.fillStyle = g2;
  atlas.g.fillRect(...b);
  strokes(atlas, b, 30, 30, 2, 0, ['#4ab050', '#1e7a2a'], 0.3);
  atlas.g.fillStyle = ELO_RED;
  atlas.g.fillRect(x, y + h - 20, w, 10);
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.fillRect(x, y + h - 10, w, 10);
  rivets(atlas, x + 8, y + 7, x + w - 8, y + 7, 8, 2.6, '#c8a040');
  atlas.mask(b, false);
  atlas.done();
}

/** The ELO plate: the olive and gold lozenge with the white name. */
export function eloLogo(atlas) {
  const b = atlas.place('eloLogo', 256, 128);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f4f2ec';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = '#8a8a1a';
  atlas.g.beginPath();
  atlas.g.roundRect(x + 30, y + 14, w - 60, h - 28, 26);
  atlas.g.fill();
  const g2 = atlas.g.createLinearGradient(0, y + 20, 0, y + h - 20);
  g2.addColorStop(0, '#d8c040');
  g2.addColorStop(1, '#9a8a18');
  atlas.g.fillStyle = g2;
  atlas.g.beginPath();
  atlas.g.roundRect(x + 36, y + 20, w - 72, h - 40, 22);
  atlas.g.fill();
  letters(atlas, 'ELO', x + w / 2, y + h / 2 + 4, 66, '#ffffff', '#4a4a08', 170, SLAB, 700);
  atlas.g.fillStyle = ELO_RED;
  atlas.g.fillRect(x + w - 40, y + h / 2 - 4, 40, 8);
  atlas.g.fillRect(x, y + h / 2 - 4, 40, 8);
  atlas.mask(b, false);
  atlas.done();
}

/** The underside of the canopy: dark panels with round lights. */
export function canopyUnder(atlas) {
  const b = atlas.place('canopyUnder', 128, 128);
  const [x, y, w] = b;
  atlas.g.fillStyle = '#3a3634';
  atlas.g.fillRect(...b);
  for (let i = 0; i < 4; i++) {
    atlas.g.fillStyle = 'rgba(0,0,0,0.4)';
    atlas.g.fillRect(x, y + i * 32, w, 2);
  }
  atlas.mask(b, false);
  atlas.done();
}

/**
 * A fuel pump as a goblin would build it: a brass-riveted steel cabinet,
 * the ELO panel, a glowing dial and price window, two nozzles in holsters.
 * 1.1 m by 2.2 m.
 */
export function pumpFront(atlas) {
  const b = atlas.place('pump', 128, 256);
  const [x, y, w, h] = b;
  const steel = atlas.g.createLinearGradient(x, 0, x + w, 0);
  steel.addColorStop(0, '#8a9096');
  steel.addColorStop(0.3, '#d8dde0');
  steel.addColorStop(0.7, '#b8bec2');
  steel.addColorStop(1, '#6a7076');
  atlas.g.fillStyle = steel;
  atlas.g.fillRect(...b);
  rivets(atlas, x + 6, y + 6, x + 6, y + h - 6, 14, 2.4, '#b8862c');
  rivets(atlas, x + w - 6, y + 6, x + w - 6, y + h - 6, 14, 2.4, '#b8862c');
  // the display with glowing amber digits
  bevel(atlas, x + 16, y + 20, w - 32, 56, '#1a1a1a', 3);
  atlas.g.fillStyle = '#ffb02a';
  atlas.g.font = `bold 18px monospace`;
  atlas.g.textAlign = 'right';
  atlas.g.textBaseline = 'middle';
  atlas.g.fillText('42,17 €', x + w - 22, y + 36);
  atlas.g.fillText('1,739', x + w - 22, y + 60);
  // a brass dial
  atlas.g.fillStyle = '#c8a040';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + 108, 20, 0, TAU);
  atlas.g.fill();
  atlas.g.fillStyle = '#f8f0d0';
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + 108, 15, 0, TAU);
  atlas.g.fill();
  atlas.g.strokeStyle = '#c8282a';
  atlas.g.lineWidth = 3;
  atlas.g.beginPath();
  atlas.g.moveTo(x + w / 2, y + 108);
  atlas.g.lineTo(x + w / 2 + 10, y + 100);
  atlas.g.stroke();
  // the green panel with the name
  atlas.g.fillStyle = ELO_GREEN;
  atlas.g.fillRect(x + 10, y + 140, w - 20, 90);
  atlas.g.fillStyle = '#ffffff';
  atlas.g.fillRect(x + 22, y + 162, w - 44, 46);
  letters(atlas, 'ELO', x + w / 2, y + 186, 30, ELO_GREEN, null, 80, SLAB, 700);
  atlas.g.fillStyle = ELO_RED;
  atlas.g.fillRect(x + 10, y + 222, w - 20, 8);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * The Tankautomat: the card machine, white with an amber top, a glowing
 * screen, a keypad and a card slot. 0.9 m by 1.8 m.
 */
export function tankautomat(atlas) {
  const b = atlas.place('tankAuto', 128, 256);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#ecebe6';
  atlas.g.fillRect(...b);
  bevel(atlas, x, y, w, 40, '#f0a020', 4);
  letters(atlas, 'TANKAUTOMAT', x + w / 2, y + 22, 14, '#2a2a2a', null, 110, SLAB, 700);
  // screen
  bevel(atlas, x + 14, y + 54, w - 28, 62, '#2a2a2e', 4);
  const scr = atlas.g.createLinearGradient(0, y + 60, 0, y + 110);
  scr.addColorStop(0, '#7af0ff');
  scr.addColorStop(1, '#2aa0c0');
  atlas.g.fillStyle = scr;
  atlas.g.fillRect(x + 20, y + 60, w - 40, 50);
  atlas.g.fillStyle = '#0a3a4a';
  atlas.g.font = 'bold 11px monospace';
  atlas.g.textAlign = 'center';
  atlas.g.fillText('KARTE EINFÜHREN', x + w / 2, y + 76);
  atlas.g.fillText('SÄULE WÄHLEN', x + w / 2, y + 94);
  // keypad
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 3; i++) {
      bevel(atlas, x + 30 + i * 24, y + 128 + j * 20, 20, 16, j === 3 && i === 2 ? '#3ab040' : '#c8ccd0', 2);
    }
  }
  // the card slot with a green light
  bevel(atlas, x + 30, y + 214, w - 60, 14, '#2a2a2a', 3);
  atlas.g.fillStyle = '#4af060';
  atlas.g.fillRect(x + w - 42, y + 232, 10, 5);
  atlas.g.fillStyle = ELO_GREEN;
  atlas.g.fillRect(x, y + h - 16, w, 16);
  atlas.mask(b, false);
  atlas.done();
}

/**
 * The price pylon: ELO on top, then the fuels and their prices in gold,
 * silver and copper, as the realm pays. 1.6 m by 4.8 m.
 */
export function priceBoard(atlas) {
  const b = atlas.place('prices', 128, 384);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = ELO_GREEN;
  atlas.g.fillRect(...b);
  bevel(atlas, x, y, w, h, ELO_GREEN, 5);
  atlas.g.fillStyle = '#ffffff';
  atlas.g.fillRect(x + 10, y + 12, w - 20, 70);
  letters(atlas, 'ELO', x + w / 2, y + 48, 46, ELO_GREEN, null, 100, SLAB, 700);
  atlas.g.fillStyle = ELO_RED;
  atlas.g.fillRect(x, y + 88, w, 10);
  const rows = [
    ['SUPER E10', '1g 69s'],
    ['SUPER', '1g 75s'],
    ['DIESEL', '1g 62s'],
    ['ADBLUE', '89s'],
  ];
  rows.forEach(([name, price], i) => {
    const ry = y + 112 + i * 62;
    bevel(atlas, x + 8, ry, w - 16, 54, '#1a1c1a', 3);
    letters(atlas, name, x + w / 2, ry + 14, 14, '#f4f2ec', null, w - 24, SLAB, 700);
    letters(atlas, price, x + w / 2, ry + 38, 24, '#ffc030', null, w - 24, 'monospace', 700);
  });
  letters(atlas, '24 h · KARTE', x + w / 2, y + h - 22, 16, '#ffffff', null, w - 16, SLAB, 700);
  atlas.mask(b, false);
  atlas.done();
}

/** Placards on the island and the fence: "Tanken Sie bequem auf Rechnung". */
export function placard(atlas) {
  const b = atlas.place('placard', 128, 160);
  const [x, y, w, h] = b;
  atlas.g.fillStyle = '#f6f4ee';
  atlas.g.fillRect(...b);
  atlas.g.fillStyle = ELO_RED;
  atlas.g.fillRect(x, y, w, 56);
  letters(atlas, 'TANKEN SIE', x + w / 2, y + 18, 15, '#ffffff', null, w - 10, SLAB, 700);
  letters(atlas, 'BEQUEM AUF', x + w / 2, y + 36, 15, '#ffffff', null, w - 10, SLAB, 700);
  letters(atlas, 'RECHNUNG', x + w / 2, y + 74, 18, ELO_RED, null, w - 10, SLAB, 700);
  atlas.g.fillStyle = ELO_GREEN;
  atlas.g.beginPath();
  atlas.g.arc(x + w / 2, y + 116, 22, 0, TAU);
  atlas.g.fill();
  letters(atlas, '2ct', x + w / 2, y + 117, 16, '#ffffff', null, 40, SLAB, 700);
  atlas.g.fillStyle = ELO_GREEN;
  atlas.g.fillRect(x, y + h - 12, w, 12);
  atlas.mask(b, false);
  atlas.done();
}
