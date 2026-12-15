import {MAP} from '../../../map.js';
import {fileTrunk, groundAt, pip} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, quadT, rod} from '../house-mesh.js';
import {TAU, bar, block, heap, sign} from '../village-kit.js';
import {BUNKER, FENCE} from './layout.js';
import {BLUE, CONC, IRON, YELLOW} from './palette.js';
import {lamp} from './walls.js';

/**
 * The bunker of aggregates by the belt: bays between concrete walls topped
 * with iron, each heaped with another sand or gravel, a number on each wall.
 * @param {!Object} p
 * @param {function(): number} r
 */
export function bunker(p, r) {
  const {x, y, w, d, n, colors} = BUNKER;
  const a = (6 * Math.PI) / 180;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
  for (let k = 0; k <= n; k++) {
    const [px, py] = P(k * w, d / 2);
    block(p.main, px, py, groundAt(px, py) - 0.3, 0.3, 1.6, d / 2, a, 'conc', lin(CONC));
    block(p.detail, px, py, groundAt(px, py) + 2.9, 0.34, 0.08, d / 2 + 0.04, a, 'ironBand', WHITE, 'iron');
    fileTrunk(px, py, 0.4);
  }
  const [bx, by] = P((n * w) / 2, d + 0.3);
  block(p.main, bx, by, groundAt(bx, by) - 0.3, (n * w) / 2 + 0.3, 1.6, 0.3, a, 'conc', lin(CONC));
  for (let k = 0; k < n; k++) {
    const [hx, hy] = P(k * w + w / 2, d * 0.55);
    heap(p.main, hx, hy, w * 0.62, 3.4, colors[k], r, 1.15, a + Math.PI / 2);
    fileTrunk(hx, hy, w * 0.4);
    // the bay's number on the back wall
    const [nx, ny] = P(k * w + w / 2, d - 0.02);
    const z = groundAt(nx, ny) + 2.3;
    quadT(
      p.detail,
      [nx - c * 0.3, z, ny - sn * 0.3],
      [nx + c * 0.3, z, ny + sn * 0.3],
      [nx + c * 0.3, z + 0.6, ny + sn * 0.3],
      [nx - c * 0.3, z + 0.6, ny - sn * 0.3],
      'digits',
      WHITE,
      1,
      [(k + 1) / 10, 0, (k + 2) / 10, 1],
    );
  }
}

/**
 * A floodlight mast: a riveted iron pole on a concrete foot, a ring at the
 * top with four glowing lamps, a ladder.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 */
export function mast(p, x, y) {
  const g = groundAt(x, y);
  const h = 16;
  block(p.main, x, y, g - 0.2, 0.7, 0.45, 0.7, 0.3, 'conc', lin(CONC));
  rod(p.main, [x, g, y], [x, g + h, y], 0.6, 0.32, 8, 'iron', lin('#6a6e78'));
  for (const f of [0.2, 0.5, 0.8]) {
    rod(p.detail, [x, g + h * f, y], [x, g + h * f + 0.2, y], 0.62 - f * 0.25, 0.62 - f * 0.25, 8, 'brass');
  }
  drum(p.main, [x, g + h - 0.1, y], 1.3, 1.3, 0.15, 8, 'iron', lin(IRON), 'grate');
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    const c = [x + Math.cos(a) * 1.1, g + h + 0.5, y + Math.sin(a) * 1.1];
    const o = [Math.cos(a), Math.sin(a)];
    block(p.main, c[0], c[2], c[1] - 0.35, 0.35, 0.3, 0.35, a, 'iron', lin('#3a3c44'), 'iron');
    quadT(
      p.main,
      [c[0] + o[0] * 0.37 - o[1] * 0.3, c[1] - 0.3, c[2] + o[1] * 0.37 + o[0] * 0.3],
      [c[0] + o[0] * 0.37 + o[1] * 0.3, c[1] - 0.3, c[2] + o[1] * 0.37 - o[0] * 0.3],
      [c[0] + o[0] * 0.37 + o[1] * 0.3, c[1] + 0.2, c[2] + o[1] * 0.37 - o[0] * 0.3],
      [c[0] + o[0] * 0.37 - o[1] * 0.3, c[1] + 0.2, c[2] + o[1] * 0.37 + o[0] * 0.3],
      'glow',
      lin('#fff0c8'),
      GLOW,
    );
  }
  for (let z = g + 2.5; z < g + h - 0.5; z += 0.5) {
    bar(p.detail, [x + 0.35, z, y - 0.2], [x + 0.35, z, y + 0.2], 0.04, 'iron', lin(YELLOW));
  }
  fileTrunk(x, y, 0.8);
}

/**
 * The sign at the gate on Kaspar-Röckelein-Straße: two blue iron legs, the
 * KR over RÖCKELEIN on top, the works' name below, lit by lamps.
 * @param {!Object} p
 * @param {number} x
 * @param {number} y
 * @param {number} a Which way the board faces, in radians.
 */
export function pylon(p, x, y, a) {
  const g = groundAt(x, y);
  const d = [-Math.sin(a), Math.cos(a)];
  const n = [Math.cos(a), Math.sin(a)];
  for (const k of [-2.1, 2.1]) {
    bar(p.main, [x + d[0] * k, g - 0.3, y + d[1] * k], [x + d[0] * k, g + 9.2, y + d[1] * k], 0.5, 'iron', lin(BLUE));
    block(p.main, x + d[0] * k, y + d[1] * k, g - 0.2, 0.5, 0.4, 0.5, a, 'conc', lin(CONC));
    for (const z of [g + 2, g + 5, g + 8]) {
      rod(p.detail, [x + d[0] * k, z, y + d[1] * k], [x + d[0] * k, z + 0.18, y + d[1] * k], 0.62, 0.62, 4, 'brass', WHITE, 1, Math.PI / 4);
    }
  }
  // back to back, each board a little off the other so they never fight
  for (const k of [1, -1]) {
    const m = [n[0] * k, n[1] * k];
    sign(p.main, [x + m[0] * 0.14, g + 3.0, y + m[1] * 0.14], m, 4.4, 0.69, 'signWorks', 0.2);
    sign(p.main, [x + m[0] * 0.19, g + 6.6, y + m[1] * 0.19], m, 4.2, 3.7, 'krWord', 0.3);
  }
  block(p.main, x, y, g + 8.5, 2.5, 0.12, 0.3, a + Math.PI / 2, 'iron', lin(BLUE), 'iron');
  lamp(p.detail, [x + n[0] * 0.2, g + 8.6, y + n[1] * 0.2], n);
  lamp(p.detail, [x - n[0] * 0.2, g + 8.6, y - n[1] * 0.2], [-n[0], -n[1]]);
  fileTrunk(x + d[0] * 2.1, y + d[1] * 2.1, 0.4);
  fileTrunk(x - d[0] * 2.1, y - d[1] * 2.1, 0.4);
}

/**
 * The fence along the fields: iron posts, rails, barbed wire on outriggers,
 * left out where a building or a track stands.
 * @param {!Object} p
 */
export function fence(p) {
  const grey = lin('#5a5e66');
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const [ax, ay] = FENCE[i];
    const [bx, by] = FENCE[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / 3));
    let last = null;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      const clear = !MAP.buildings.some(b => pip(x, y, b.p)) && !MAP.roads.some(rd => nearLine(rd.p, x, y, rd.w / 2 + 1));
      if (!clear) {
        last = null;
        continue;
      }
      const g = groundAt(x, y);
      const post = [x, g + 2.1, y];
      bar(p.main, [x, g - 0.2, y], post, 0.09, 'iron', grey);
      if (last) {
        for (const z of [0.15, 1.1, 2.05]) {
          bar(p.main, [last[0], last[1] - 2.1 + z, last[2]], [x, g + z, y], 0.045, 'iron', grey);
        }
        bar(p.detail, [last[0], last[1] + 0.35, last[2]], [x, g + 2.45, y], 0.025, 'dark');
      }
      last = post;
    }
  }
}

/**
 * Whether a point lies within a distance of a polyline.
 * @param {!Array<number>} pts Flat.
 * @param {number} x
 * @param {number} y
 * @param {number} dist
 * @return {boolean}
 */
function nearLine(pts, x, y, dist) {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, ay, bx, by] = pts.slice(i, i + 4);
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < dist) {
      return true;
    }
  }
  return false;
}
