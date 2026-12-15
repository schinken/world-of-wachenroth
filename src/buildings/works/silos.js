import {fileTrunk, groundAt} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, quadT, rod} from '../house-mesh.js';
import {TAU, bar, block, sign} from '../village-kit.js';
import {SILOS} from './layout.js';
import {CONC, IRON, SILO, YELLOW} from './palette.js';

/**
 * A slim blue silo on a frame of riveted legs: a cone below with a gauge
 * and a valve wheel, riveted bands round the body, a cone lid with a yellow
 * rail and a dust filter, a caged ladder up the west side, a red light on
 * the higher one.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 * @param {function(): number} r
 */
export function silo(p, x, y, rad, h, r) {
  const g = groundAt(x, y);
  rod(p.inner, [x, g + 3, y], [x, g + h - 2, y], rad * 2, rad * 2, 8, 'iron', lin(SILO));
  rod(p.inner, [x, g + h - 2, y], [x, g + h, y], rad * 2, 0.8, 8, 'iron', lin('#244a90'));
  const legs = 6.5;
  for (const a of [0.8, 2.4, 3.9, 5.5]) {
    const lx = x + Math.cos(a) * rad * 0.9;
    const ly = y + Math.sin(a) * rad * 0.9;
    bar(p.main, [lx, g - 0.2, ly], [lx, g + legs + 0.6, ly], 0.38, 'iron', lin(IRON));
    block(p.detail, lx, ly, g - 0.1, 0.4, 0.15, 0.4, a, 'conc', lin(CONC));
  }
  drum(p.main, [x, g + legs - 0.1, y], rad + 0.15, rad + 0.15, 0.5, 12, 'ironBand', WHITE);
  rod(p.main, [x, g + legs - 3, y], [x, g + legs + 0.6, y], 0.7, rad * 2, 12, 'iron', lin('#2a5aa8'));
  drumStack(p.main, [x, g + legs + 0.6, y], rad, h - legs - 2.6, SILO);
  for (let z = g + legs + 2.5; z < g + h - 2.5; z += 4.5) {
    drum(p.detail, [x, z, y], rad + 0.07, rad + 0.07, 0.4, 12, 'ironBand', WHITE, null, 3);
  }
  rod(p.main, [x, g + h - 2, y], [x, g + h - 0.5, y], rad * 2, 0.9, 12, 'iron', lin('#244a90'));
  // the dust filter on top, its brass vent
  block(p.main, x, y, g + h - 0.9, 0.55, 0.5, 0.55, 0.3, 'iron', lin('#9aa0aa'), 'grate');
  rod(p.main, [x, g + h + 0.1, y], [x, g + h + 0.9, y], 0.32, 0.22, 6, 'brass');
  // a yellow rail round the lid
  for (let k = 0; k < 10; k++) {
    const a0 = (k / 10) * TAU;
    const a1 = ((k + 1) / 10) * TAU;
    const R = rad * 0.8;
    bar(
      p.detail,
      [x + Math.cos(a0) * R, g + h - 0.2, y + Math.sin(a0) * R],
      [x + Math.cos(a1) * R, g + h - 0.2, y + Math.sin(a1) * R],
      0.06,
      'iron',
      lin(YELLOW),
    );
    bar(
      p.detail,
      [x + Math.cos(a0) * R, g + h - 1.15, y + Math.sin(a0) * R],
      [x + Math.cos(a0) * R, g + h - 0.2, y + Math.sin(a0) * R],
      0.06,
      'iron',
      lin(YELLOW),
    );
  }
  // the ladder with its cage, up the west side
  const lx = x - rad - 0.4;
  for (const dy of [-0.3, 0.3]) {
    bar(p.detail, [lx, g + legs, y + dy], [lx, g + h - 1.5, y + dy], 0.06, 'iron', lin(YELLOW));
  }
  for (let z = g + legs + 0.3; z < g + h - 1.5; z += 0.6) {
    bar(p.detail, [lx, z, y - 0.3], [lx, z, y + 0.3], 0.04, 'iron', lin(YELLOW));
  }
  for (let z = g + legs + 2.5; z < g + h - 1.5; z += 1.5) {
    for (let k = 0; k < 6; k++) {
      const a0 = Math.PI / 2 + (k / 6) * Math.PI;
      const a1 = Math.PI / 2 + ((k + 1) / 6) * Math.PI;
      bar(
        p.detail,
        [lx + Math.cos(a0) * 0.45 - 0.1, z, y + Math.sin(a0) * 0.45],
        [lx + Math.cos(a1) * 0.45 - 0.1, z, y + Math.sin(a1) * 0.45],
        0.05,
        'iron',
        lin(YELLOW),
      );
    }
  }
  // a gauge and a valve wheel at the cone
  const gz = g + legs - 1.2;
  quadT(
    p.detail,
    [x + rad * 0.55, gz - 0.3, y - 0.3],
    [x + rad * 0.55, gz - 0.3, y + 0.3],
    [x + rad * 0.55, gz + 0.3, y + 0.3],
    [x + rad * 0.55, gz + 0.3, y - 0.3],
    'gauge',
  );
  wheel(p.detail, [x - rad * 0.4, gz - 1.6, y + 0.6], 0.4);
  if (h > 30.5) {
    rod(p.main, [x, g + h + 0.9, y], [x, g + h + 1.3, y], 0.4, 0.4, 6, 'glow', lin('#ff3020'), GLOW);
  } else {
    // the emblem towards the village
    const n = [-0.94, -0.34];
    sign(p.main, [x + n[0] * (rad + 0.25), g + h - 6, y + n[1] * (rad + 0.25)], n, 2.6, 1.95, 'kr', 0.12);
  }
  fileTrunk(x, y, rad);
}

/**
 * A valve wheel: a ring of iron with four spokes, lying flat.
 * @param {!Object} m
 * @param {!Array<number>} c
 * @param {number} rad
 */
function wheel(m, c, rad) {
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * TAU;
    const a1 = ((k + 1) / 8) * TAU;
    bar(
      m,
      [c[0] + Math.cos(a0) * rad, c[1], c[2] + Math.sin(a0) * rad],
      [c[0] + Math.cos(a1) * rad, c[1], c[2] + Math.sin(a1) * rad],
      0.07,
      'iron',
      lin('#c81a10'),
    );
  }
  bar(m, [c[0] - rad, c[1], c[2]], [c[0] + rad, c[1], c[2]], 0.05, 'iron', lin('#c81a10'));
  bar(m, [c[0], c[1], c[2] - rad], [c[0], c[1], c[2] + rad], 0.05, 'iron', lin('#c81a10'));
  bar(m, [c[0], c[1] - 1, c[2]], [c[0], c[1], c[2]], 0.08, 'iron', lin(IRON));
}

/**
 * A cement silo standing out of a hall's roof: its body, a cone lid, a
 * filter and rail.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} rad
 * @param {number} h
 */
export function roofSilo(p, x, y, rad, h) {
  const g = groundAt(x, y);
  drumStack(p.main, [x, g + 12.6, y], rad, h - 14, '#c8ccd0');
  for (let z = g + 14; z < g + h - 2; z += 3) {
    drum(p.detail, [x, z, y], rad + 0.06, rad + 0.06, 0.35, 12, 'ironBand', WHITE, null, 3);
  }
  rod(p.main, [x, g + h - 1.4, y], [x, g + h - 0.2, y], rad * 2, 0.8, 12, 'iron', lin('#8a8e96'));
  block(p.main, x, y, g + h - 0.5, 0.5, 0.45, 0.5, 0.2, 'iron', lin('#9aa0aa'), 'grate');
  rod(p.main, [x, g + h + 0.4, y], [x, g + h + 1.1, y], 0.3, 0.2, 6, 'brass');
  p.steam.push([x, g + h + 1.2, y]);
}

/**
 * A stack of riveted drum sections, the tile repeating every few metres.
 * @param {!Object} m
 * @param {!Array<number>} p Foot.
 * @param {number} rad
 * @param {number} h
 * @param {string} hex
 */
function drumStack(m, p, rad, h, hex) {
  const n = Math.max(1, Math.round(h / 3.2));
  for (let k = 0; k < n; k++) {
    drum(m, [p[0], p[1] + (h * k) / n, p[2]], rad, rad, h / n, 12, 'iron', lin(hex), null, 2);
  }
}

/**
 * The screw conveyors from the silos' cones up into the tower: grey tubes
 * with flanges and a brass motor at the head.
 * @param {!Object} p
 */
export function screws(p) {
  for (const [x, y] of SILOS) {
    const g = groundAt(x, y);
    const a = [x, g + 3.6, y + 0.4];
    const b = [x - 1.2, g + 13.6, 1234.2];
    rod(p.main, a, b, 0.5, 0.5, 6, 'iron', lin('#9aa0a8'));
    for (let k = 1; k < 5; k++) {
      const t = k / 5;
      const c = a.map((v, i) => v + (b[i] - v) * t);
      const d = a.map((v, i) => v + (b[i] - v) * (t + 0.02));
      rod(p.detail, c, d, 0.66, 0.66, 6, 'ironBand');
    }
    drum(p.main, [b[0], b[1] - 0.4, b[2] - 0.6], 0.4, 0.4, 0.8, 8, 'brass', WHITE);
  }
}
