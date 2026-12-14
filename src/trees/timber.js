import {rng} from './tree-textures.js';
import {TAU, disc, geometryOf, newShape, point, ribbon, tube, v3} from './tree-kit.js';

/**
 * A tree stump with roots and a cut top.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function stump(seed) {
  const m = newShape();
  tube(m, [v3(0, -0.1, 0), v3(0, 0.2, 0), v3(0.02, 0.5, 0)], [0.36, 0.3, 0.28], {
    sides: 8,
    reps: 2,
    bark: 'oak',
    twist: 0.2,
    lobes: 4,
    lobeDepth: 1.1,
    lobeRings: 2,
    ao0: 0.5,
    ao1: 0.95,
    span: 0.3,
  });
  disc(m, v3(0.02, 0.5, 0), v3(0.15, 1, 0).normalize(), 0.28, 8, 'wood');
  return geometryOf(m);
}

/**
 * A fallen log, one unit long, lying along x.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function fallen(seed) {
  const m = newShape();
  const n = 3;
  const pts = [];
  const rads = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(f - 0.5, 0.06 + Math.sin(f * Math.PI) * 0.015, Math.sin(f * 4 + seed) * 0.02));
    rads.push(0.085 * (1.1 - f * 0.25));
  }
  tube(m, pts, rads, {sides: 6, bark: 'oak', twist: 0.1, ao0: 0.7, ao1: 0.8});
  disc(m, pts[0], v3(-1, 0, 0), rads[0] * 0.95, 6, 'wood');
  disc(m, pts[n - 1], v3(1, 0, 0), rads[n - 1] * 0.95, 6, 'wood');
  // a broken-off limb
  tube(m, [pts[1].clone().add(v3(0, 0.05, 0)), pts[1].clone().add(v3(0.1, 0.2, 0.06))], [0.03, 0.01], {
    sides: 3,
    reps: 1,
    bark: 'oak',
    span: 0.2,
  });
  return geometryOf(m);
}

/**
 * One palisade section, in metres: five sharpened logs of uneven height
 * standing along x, two rails behind them and rope bands.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function palisade(seed) {
  const r = rng(seed);
  const m = newShape();
  const logs = 5;
  const len = 1.5;
  const bands = [];
  for (let i = 0; i < logs; i++) {
    const x = -len / 2 + ((i + 0.5) / logs) * len + (r() - 0.5) * 0.04;
    const rad = 0.13 + r() * 0.03;
    const h = 1.6 + r() * 0.5 + (i % 2) * 0.15;
    const lean = v3((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08);
    const top = v3(x + lean.x, h, lean.z);
    tube(m, [v3(x, -0.4, 0), top], [rad, rad * 0.93], {
      sides: 6,
      reps: 2,
      bark: 'log',
      twist: 0.2,
      v0: r() * 0.4,
      span: 0.55,
      ao0: 0.55,
      ao1: 1,
    });
    point(m, top, rad * 0.93, 0.38 + r() * 0.15, 6, v3((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06));
    if (i % 2 === 0) {
      bands.push([x + lean.x * 0.4, rad, lean.z * 0.4]);
    }
  }
  // rails on the inner side
  for (const y of [0.55, 1.3]) {
    tube(m, [v3(-len / 2 - 0.05, y, -0.19), v3(len / 2 + 0.05, y + (r() - 0.5) * 0.06, -0.19)], [0.065, 0.06], {
      sides: 4,
      bark: 'log',
      v0: r() * 0.5,
      span: 0.25,
      ao0: 0.75,
      ao1: 0.75,
    });
  }
  // rope bands round every other log, where the rails run
  for (const [x, rad, z] of bands) {
    for (const y of [0.55, 1.3]) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * TAU;
        const out = (rad + 0.025) / Math.cos(Math.PI / 6);
        pts.push(v3(x + Math.cos(a) * out, y + Math.sin(a) * 0.03, z + Math.sin(a) * out));
      }
      ribbon(m, pts, v3(0, 0.04, 0), 'rope', {center: v3(x, y, z), ao: [0.8, 0.8, 0, 1], sway: [0, 0], solid: true});
    }
  }
  return geometryOf(m);
}
