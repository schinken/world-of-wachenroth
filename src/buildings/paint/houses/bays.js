import {TAU} from '../brushes.js';
import {crack} from './brushes.js';
import {stones, tribalBand} from './masonry.js';
import {hidePiece} from './roof.js';
import {boards, curved, logWall, plankWall, strap, timber} from './timber.js';
import {plaster, windowAt} from './windows.js';

const BAY_W = 256;

const BAY_H = 512;

const BEAM = 42;

/**
 * Paints one bay of wall, one storey high: the timber frame of its kind
 * over plaster, or boards, logs or stone.
 * @param {!Object} s
 * @param {string} kind
 */
export function bay(s, kind) {
  const [x, y, w, h] = s.place(kind, BAY_W, BAY_H);
  const {r} = s;
  const xr = x + w;
  const yb = y + h;
  const sill = yb - BEAM / 2;
  // window sill height and lintel
  const wy0 = y + 150;
  const wy1 = y + 330;
  const frame = () => {
    timber(s, x, y, x, yb, BEAM);
    timber(s, xr, y, xr, yb, BEAM);
    timber(s, x, y + 6, xr, y + 6, BEAM);
  };
  switch (kind) {
    case 'plain':
      plaster(s, [x, y, w, h]);
      timber(s, x, y + h * 0.48, xr, y + h * 0.48, BEAM * 0.85);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'brace':
      plaster(s, [x, y, w, h]);
      timber(s, x, y + h * 0.48, xr, y + h * 0.48, BEAM * 0.85);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'cross':
      plaster(s, [x, y, w, h]);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      timber(s, xr - 8, sill, x + 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'mann':
      // a post with knee braces and foot braces: the Franconian "Mann"
      plaster(s, [x, y, w, h]);
      timber(s, x + w / 2, y, x + w / 2, yb, BEAM);
      for (const side of [-1, 1]) {
        timber(s, x + w / 2, y + 130, x + w / 2 + side * 120, y + 10, BEAM * 0.9);
        timber(s, x + w / 2, sill - 130, x + w / 2 + side * 120, sill - 4, BEAM * 0.9);
      }
      timber(s, x, y + h * 0.5, xr, y + h * 0.5, BEAM * 0.85);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'curved':
      plaster(s, [x, y, w, h]);
      curved(s, [x + 10, sill - 6, x + w * 0.15, y + h * 0.45, xr - 10, y + 16], BEAM * 0.9);
      curved(s, [xr - 10, sill - 6, xr - w * 0.15, y + h * 0.45, x + 10, y + 16], BEAM * 0.9);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'winRed':
    case 'winWood':
    case 'winShut':
    case 'winCross': {
      plaster(s, [x, y, w, h]);
      timber(s, x, wy0 - 30, xr, wy0 - 30, BEAM * 0.8);
      timber(s, x, wy1 + 34, xr, wy1 + 34, BEAM * 0.8);
      if (kind === 'winCross') {
        timber(s, x + 10, sill - 10, xr - 10, wy1 + 46, BEAM * 0.7);
        timber(s, xr - 10, sill - 10, x + 10, wy1 + 46, BEAM * 0.7);
      } else {
        timber(s, x + w / 2, wy1 + 34, x + w / 2, sill, BEAM * 0.7);
      }
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      const shut = kind === 'winRed' ? '#8a2a1c' : kind === 'winCross' ? '#3a4a3a' : '#7a5230';
      windowAt(s, x + w / 2, wy0, 104, wy1 - wy0, shut, kind === 'winShut' ? '#6a4a2a' : undefined);
      break;
    }
    case 'door':
    case 'doorHide':
    case 'doorStone':
    case 'doorLogs':
    case 'doorPlanks':
    case 'doorAdobe': {
      switch (kind) {
        case 'doorStone':
          stones(s, [x, y, w, h], 64);
          break;
        case 'doorLogs':
          logWall(s, [x, y, w, h]);
          break;
        case 'doorPlanks':
          plankWall(s, [x, y, w, h]);
          break;
        default:
          plaster(s, [x, y, w, h], kind === 'doorAdobe' ? 1.5 : 1);
      }
      const dw = 150;
      const dx = x + (w - dw) / 2;
      const dy = y + 120;
      if (kind === 'door' || kind === 'doorHide') {
        frame();
      }
      if (kind !== 'doorHide' && kind !== 'doorAdobe') {
        boards(s, [dx, dy, dw, yb - dy], 30, '#7a4e2a');
        strap(s, dx, dy + 70, dx + dw, dy + 70, 20);
        strap(s, dx, yb - 80, dx + dw, yb - 80, 20);
        // a big iron ring
        s.g.strokeStyle = '#1a1818';
        s.g.lineWidth = 7;
        s.g.beginPath();
        s.g.arc(dx + dw - 34, dy + 200, 16, 0, TAU);
        s.g.stroke();
        s.g.strokeStyle = '#6a6466';
        s.g.lineWidth = 3;
        s.g.beginPath();
        s.g.arc(dx + dw - 35, dy + 199, 16, Math.PI, TAU * 0.9);
        s.g.stroke();
        s.maskPath(false, c => c.rect(dx, dy, dw, yb - dy));
      } else {
        // a dark doorway behind a hanging hide
        s.g.fillStyle = '#140c06';
        s.g.fillRect(dx, dy, dw, yb - dy);
        s.maskPath(false, c => c.rect(dx, dy, dw, yb - dy));
        hidePiece(s, [dx + 8, dy + 4, dw - 40, yb - dy - 30], '#a07048', false);
        s.maskPath(true, c => c.rect(dx + 8, dy + 4, dw - 40, yb - dy - 30));
      }
      timber(s, dx - 10, dy - 6, dx - 10, yb, 26);
      timber(s, dx + dw + 10, dy - 6, dx + dw + 10, yb, 26);
      timber(s, dx - 30, dy - 10, dx + dw + 30, dy - 10, BEAM * 1.1);
      // a little threshold of stone shows below
      s.g.fillStyle = 'rgba(0,0,0,0.4)';
      s.g.fillRect(dx, dy + 8, dw, 10);
      break;
    }
    case 'barn':
      // one leaf of a big barn door, all of the bay
      boards(s, [x, y, w, h], 42, '#7a5432');
      timber(s, x + 10, y + 40, xr - 10, y + 40, 30, '#6a4428');
      timber(s, x + 10, yb - 40, xr - 10, yb - 40, 30, '#6a4428');
      timber(s, x + 20, yb - 50, xr - 20, y + 50, 26, '#6a4428');
      strap(s, x, y + 90, x + w * 0.7, y + 90, 16);
      strap(s, x, yb - 90, x + w * 0.7, yb - 90, 16);
      timber(s, x, y, x, yb, BEAM * 1.3);
      timber(s, x, y + 6, xr, y + 6, BEAM * 1.3);
      s.g.fillStyle = 'rgba(0,0,0,0.5)';
      s.g.fillRect(xr - 4, y, 4, h);
      break;
    case 'attic':
      plaster(s, [x, y, w, h], 0.4);
      timber(s, x + 8, sill, xr - 8, y + 12, BEAM);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      break;
    case 'atticWin':
      plaster(s, [x, y, w, h], 0.4);
      timber(s, x, y + 140, xr, y + 140, BEAM * 0.8);
      timber(s, x, y + 330, xr, y + 330, BEAM * 0.8);
      frame();
      timber(s, x - 4, sill, xr + 4, sill, BEAM);
      windowAt(s, x + w / 2, y + 180, 80, 110, null, r() < 2 ? '#5a3a20' : undefined);
      break;
    case 'adobe':
    case 'adobeWin':
      plaster(s, [x, y, w, h], 1.5);
      for (let i = 0; i < 3; i++) {
        crack(s, x + r() * w, y + r() * h, 60, r() * TAU, 'rgba(90,60,30,0.6)');
      }
      tribalBand(s, x, y + h - 150, w, 46);
      if (kind === 'adobeWin') {
        // a deep square hole with a log lintel and a rolled-up hide
        s.g.fillStyle = '#1a100a';
        s.g.fillRect(x + 70, wy0, w - 140, wy1 - wy0 - 40);
        s.maskPath(false, c => c.rect(x + 70, wy0, w - 140, wy1 - wy0 - 40));
        s.g.fillStyle = 'rgba(0,0,0,0.3)';
        s.g.fillRect(x + 70, wy0, w - 140, 20);
        timber(s, x + 40, wy0 - 14, xr - 40, wy0 - 14, 30, '#5a3a20');
        timber(s, x + 50, wy1 - 32, xr - 50, wy1 - 32, 18, '#6a4424');
        hidePiece(s, [x + 64, wy0 + 2, w - 128, 30], '#b08050', false);
        s.maskPath(true, c => c.rect(x + 64, wy0 + 2, w - 128, 30));
      }
      break;
    case 'planks':
    case 'planksWin':
      plankWall(s, [x, y, w, h]);
      if (kind === 'planksWin') {
        windowAt(s, x + w / 2, wy0 + 20, 90, 110, null, '#6a4a2a');
      }
      break;
    case 'logs':
    case 'logsWin':
      logWall(s, [x, y, w, h]);
      if (kind === 'logsWin') {
        windowAt(s, x + w / 2, wy0 + 20, 90, 120, '#6a4a2a');
      }
      break;
    case 'stone':
    case 'stoneWin':
    case 'stoneSlit':
      stones(s, [x, y, w, h], 64);
      if (kind === 'stoneWin') {
        windowAt(s, x + w / 2, wy0 + 10, 96, 130, '#7a3020');
      }
      if (kind === 'stoneSlit') {
        // an arched slit
        s.g.fillStyle = '#140c08';
        s.g.beginPath();
        s.g.moveTo(x + w / 2 - 26, wy1);
        s.g.lineTo(x + w / 2 - 26, wy0 + 40);
        s.g.arc(x + w / 2, wy0 + 40, 26, Math.PI, TAU);
        s.g.lineTo(x + w / 2 + 26, wy1);
        s.g.fill();
        s.maskPath(false, c => c.rect(x + w / 2 - 28, wy0 + 10, 56, wy1 - wy0));
        timber(s, x + w / 2 - 50, wy1 + 6, x + w / 2 + 50, wy1 + 6, 18, '#6a4424');
      }
      break;
  }
  s.done();
}
