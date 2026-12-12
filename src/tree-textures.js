/**
 * @fileoverview The painted texture atlas for trees, bushes, ground cover and
 * palisades: bark in four kinds, leaf clumps, fir skirts, steppe pads, twigs,
 * ferns, grass, flowers, cut wood and rope. Everything is drawn on one canvas
 * in code, so trees need one material only.
 */

import * as THREE from 'three';

const TAU = Math.PI * 2;
export const SIZE = 2048;
const CELL = 512;

// Where each picture sits in the atlas, in cells of 512 px: column, row and,
// for small pictures, the quarter of the cell (0 top left .. 3 bottom right).
// The top left 1024 px square holds the bark.
export const CELLS = {
  leaf: [2, 0],
  lime: [3, 0],
  autumn: [2, 1],
  fir: [3, 1],
  steppe: [0, 2],
  palm: [1, 2],
  fern: [2, 2],
  grass: [3, 2],
  bush: [0, 3],
  flowers: [1, 3],
  wood: [2, 3, 0],
  rope: [2, 3, 1],
  mushroom: [2, 3, 2],
  lily: [2, 3, 3],
  bigleaf: [3, 3, 0],
  reed: [3, 3, 1],
  thorn: [3, 3, 2],
  hay: [3, 3, 3],
};

// Bark strips, 128 px wide and 1024 px high, from the left.
export const BARKS = {oak: 0, pine: 1, pale: 2, log: 3, palm: 4};
const STRIP = 128;

/**
 * The pixel square of a cell: left, top, side.
 * @param {string} name
 * @return {!Array<number>}
 */
function box(name) {
  const [c, r, q] = CELLS[name];
  if (q === undefined) {
    return [c * CELL, r * CELL, CELL];
  }
  const h = CELL / 2;
  return [c * CELL + (q % 2) * h, r * CELL + (q >> 1) * h, h];
}

/**
 * The atlas rectangle of a cell as u0, v0 (bottom left), u1, v1 (top right).
 * @param {string} name
 * @return {!Array<number>}
 */
export function cellUV(name) {
  const [x, y, side] = box(name);
  const pad = 3 / SIZE;
  return [x / SIZE + pad, 1 - (y + side) / SIZE + pad, (x + side) / SIZE - pad, 1 - y / SIZE - pad];
}

/**
 * Paints into a cell as if it were 512 px square and alone.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} name
 * @param {function(!CanvasRenderingContext2D)} paint
 */
function inCell(g, name, paint) {
  const [x, y, side] = box(name);
  g.save();
  g.translate(x, y);
  g.scale(side / CELL, side / CELL);
  g.beginPath();
  g.rect(4, 4, CELL - 8, CELL - 8);
  g.clip();
  paint(g);
  g.restore();
}

/**
 * The atlas rectangle of a bark strip as u0, v0, u1, v1.
 * @param {string} name
 * @return {!Array<number>}
 */
export function barkUV(name) {
  const c = BARKS[name];
  return [(c * STRIP) / SIZE, 0.5 + 2 / SIZE, ((c + 1) * STRIP) / SIZE, 1 - 2 / SIZE];
}

/**
 * A seeded random number generator (mulberry32).
 * @param {number} seed
 * @return {function(): number}
 */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A colour between two hex colours, a little varied.
 * @param {string} a
 * @param {string} b
 * @param {number} t
 * @param {number=} jitter
 * @param {function(): number=} r
 * @return {string}
 */
function mix(a, b, t, jitter = 0, r = Math.random) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  const c = ca.lerp(cb, Math.min(1, Math.max(0, t)));
  const j = 1 + (r() - 0.5) * jitter;
  return `rgb(${Math.min(255, c.r * 255 * j) | 0},${Math.min(255, c.g * 255 * j) | 0},${Math.min(255, c.b * 255 * j) | 0})`;
}

/**
 * A colour from a ramp of hex colours, t from 0 (first) to 1 (last).
 * @param {!Array<string>} ramp
 * @param {number} t
 * @param {number} jitter
 * @param {function(): number} r
 * @return {string}
 */
function ramp(ramp, t, jitter, r) {
  const x = Math.min(0.999, Math.max(0, t)) * (ramp.length - 1);
  const i = Math.floor(x);
  return mix(ramp[i], ramp[i + 1], x - i, jitter, r);
}

/**
 * One pointed leaf.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} len
 * @param {number} wid
 * @param {number} ang
 * @param {string} fill
 * @param {string=} rib
 */
function leaf(g, x, y, len, wid, ang, fill, rib) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(-len * 0.1, 0);
  g.quadraticCurveTo(len * 0.4, -wid, len, 0);
  g.quadraticCurveTo(len * 0.4, wid, -len * 0.1, 0);
  g.fillStyle = fill;
  g.fill();
  if (rib) {
    g.strokeStyle = rib;
    g.lineWidth = Math.max(1, wid * 0.18);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.8, 0);
    g.stroke();
  }
  g.restore();
}

/**
 * A rounded mass of leaves in a cell: several bulging lobes, each painted
 * dark at the bottom and bright where the light falls from above.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<string>} pal Ramp from shadow to highlight.
 * @param {!Object} o lobes, spread, size (leaf length), squash, seed.
 */
function foliage(g, pal, o) {
  const r = rng(o.seed);
  const cx = CELL / 2;
  const cy = CELL / 2;
  const squash = o.squash || 1;
  const lobes = [[0, 0.04, 0.3]];
  for (let i = 0; i < o.lobes; i++) {
    const a = (i / o.lobes) * TAU + r() * 0.6;
    const d = o.spread * (0.75 + r() * 0.25);
    lobes.push([Math.cos(a) * d, Math.sin(a) * d * squash, 0.12 + r() * 0.08]);
  }
  // dark leaves fill each lobe, brighter ones gather towards its top
  const passes = 5;
  for (let p = 0; p < passes; p++) {
    for (const [lx, ly, lr] of lobes) {
      const R = lr * CELL;
      const n = ((o.density || 1) * R * R) / (p === 0 ? 70 : 110);
      for (let k = 0; k < n; k++) {
        const a = r() * TAU;
        const d = Math.sqrt(r()) * R;
        let x = Math.cos(a) * d;
        let y = Math.sin(a) * d * squash;
        // light from the top left
        const lit = (-y / R) * 0.75 - (x / R) * 0.3 + (r() - 0.5) * 0.5;
        if (p > 0 && lit < p * 0.28 - 0.55) {
          continue;
        }
        x += cx + lx * CELL;
        y += cy + ly * CELL;
        // keep clear of the cell's edge, so no leaf is cut straight
        if (Math.hypot(x - cx, y - cy) > 232 - o.size) {
          continue;
        }
        const t = p / (passes - 1);
        const len = o.size * (0.75 + r() * 0.5) * (1 - t * 0.2);
        const ang = Math.atan2(y - cy - ly * CELL, x - cx - lx * CELL) + (r() - 0.5) * 1.6;
        const fill = ramp(pal, 0.22 + t * 0.72 + r() * 0.1, 0.16, r);
        leaf(g, x, y, len, len * (o.wide || 0.42), ang, fill, p > 1 && r() < 0.4 ? ramp(pal, t + 0.25, 0, r) : '');
      }
    }
  }
  if (o.fruit) {
    for (let k = 0; k < o.fruit; k++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * CELL * 0.34;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      g.fillStyle = o.fruitColor;
      g.beginPath();
      g.arc(x, y, 5 + r() * 4, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.arc(x - 2, y - 2, 2, 0, TAU);
      g.fill();
    }
  }
}

/**
 * One fir bough seen from above: a twig from the bottom middle to the top
 * with side twigs, all thick with needles, lit on its left.
 * @param {!CanvasRenderingContext2D} g
 */
function firBough(g) {
  const r = rng(41);
  const pal = ['#0e2e24', '#163f2e', '#1f5636', '#2c6c40', '#478a4e', '#86b86a'];
  const twigs = [];
  // the main twig, then side twigs that slant towards the tip
  twigs.push([256, 500, 256, 24, 1]);
  for (let k = 0; k < 9; k++) {
    const t = 0.12 + k * 0.09;
    const y = 500 - t * 476;
    const len = 210 * Math.sin(Math.min(1, (1 - t) * 1.5 + 0.15) * Math.PI * 0.5) * (1 - t * 0.5);
    for (const side of [-1, 1]) {
      twigs.push([256, y, 256 + side * len * 0.85, y - len * 0.55 + r() * 20, 0.6]);
    }
  }
  g.lineCap = 'round';
  for (let pass = 0; pass < 4; pass++) {
    for (const [x0, y0, x1, y1, w] of twigs) {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.ceil(len / 7);
      const dir = Math.atan2(y1 - y0, x1 - x0);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 8;
        const reach = (pass === 0 ? 40 : 32) * w * (1 - t * 0.45) + 10;
        const n = pass === 0 ? 9 : 6;
        for (let k = 0; k < n; k++) {
          const side = r() < 0.5 ? -1 : 1;
          const ang = dir + side * (0.6 + r() * 0.7);
          // the left and upper needles catch the light
          const lit = pass === 0 ? r() * 0.2 : 0.25 + pass * 0.18 + (Math.cos(ang) < 0 ? 0.15 : -0.1) + r() * 0.2;
          if (pass > 1 && r() < 0.45) {
            continue;
          }
          const l = reach * (0.55 + r() * 0.45);
          g.strokeStyle = ramp(pal, lit, 0.14, r);
          g.lineWidth = 2 + r() * 1.6;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l);
          g.stroke();
        }
      }
      if (pass === 1) {
        g.strokeStyle = '#4a2a18';
        g.lineWidth = 5 * w;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    }
  }
}

/**
 * One big jungle leaf, stem at the bottom middle and tip at the top: a
 * broad paddle with a pale midrib, side veins and a torn edge.
 * @param {!CanvasRenderingContext2D} g
 */
function bigLeaf(g) {
  const r = rng(77);
  const outline = w => {
    g.beginPath();
    g.moveTo(256, 500);
    g.bezierCurveTo(256 - w, 380, 256 - w * 1.05, 120, 256, 14);
    g.bezierCurveTo(256 + w * 1.05, 120, 256 + w, 380, 256, 500);
  };
  const grd = g.createLinearGradient(80, 0, 430, 0);
  grd.addColorStop(0, '#2e6a1e');
  grd.addColorStop(0.48, '#5aa02c');
  grd.addColorStop(0.52, '#4a8c26');
  grd.addColorStop(1, '#2a5a1a');
  outline(230);
  g.fillStyle = grd;
  g.fill();
  // light on the upper half, side veins, a torn notch or two
  g.save();
  outline(230);
  g.clip();
  const shine = g.createLinearGradient(0, 40, 0, 480);
  shine.addColorStop(0, 'rgba(220,240,120,0.45)');
  shine.addColorStop(1, 'rgba(0,30,0,0.35)');
  g.fillStyle = shine;
  g.fillRect(0, 0, CELL, CELL);
  for (let k = 0; k < 16; k++) {
    const y = 470 - k * 28;
    for (const side of [-1, 1]) {
      g.strokeStyle = 'rgba(200,230,120,0.5)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(256, y);
      g.quadraticCurveTo(256 + side * 90, y - 30, 256 + side * 240, y - 70);
      g.stroke();
    }
  }
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 3; k++) {
    const y = 120 + r() * 300;
    const side = k % 2 ? 1 : -1;
    g.beginPath();
    g.moveTo(256 + side * 30, y);
    g.lineTo(256 + side * 260, y - 40);
    g.lineTo(256 + side * 260, y - 12);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#c8dc8a';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(256, 505);
  g.lineTo(256, 30);
  g.stroke();
}

/**
 * A fern frond standing up from the bottom middle of a cell, its leaflets
 * getting smaller to the tip.
 * @param {!CanvasRenderingContext2D} g
 */
function fern(g) {
  const r = rng(91);
  const pal = ['#2a5a1e', '#3a7a24', '#5aa034', '#7cc040', '#b8e070'];
  const steps = 26;
  const pts = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    pts.push([CELL / 2 + Math.sin(t * 2.2) * 30 * t, CELL - 12 - t * (CELL - 40)]);
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let s = 2; s < steps; s++) {
      const t = s / steps;
      const [x, y] = pts[s];
      const len = 150 * Math.sin(Math.min(1, (1 - t) * 1.4) * Math.PI * 0.5) * (0.55 + 0.45 * (1 - t)) + 14;
      for (const side of [-1, 1]) {
        const ang = side > 0 ? -0.35 - t * 0.4 : Math.PI + 0.35 + t * 0.4;
        const lit = side < 0 ? 0.65 : 0.45;
        leaf(
          g,
          x,
          y,
          len,
          14 + (1 - t) * 8,
          ang + (r() - 0.5) * 0.15,
          ramp(pal, pass * 0.3 + lit * 0.4 + r() * 0.1, 0.1, r),
          pass === 2 ? ramp(pal, 0.95, 0, r) : '',
        );
      }
    }
  }
  g.strokeStyle = '#3e6a1e';
  g.lineWidth = 4;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

/**
 * A tuft of grass blades, optionally with flowers on top.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<string>} pal
 * @param {number} seed
 * @param {?Array<string>=} blooms Flower colours.
 * @param {boolean=} seeds Ears of seed on the tallest blades.
 */
function grass(g, pal, seed, blooms, seeds) {
  const r = rng(seed);
  const n = 120;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const bx = CELL / 2 + (r() - 0.5) * 220;
    const by = CELL - 6;
    const h = (0.45 + r() * 0.5) * (CELL - 40) * (1 - Math.abs(bx - CELL / 2) / 400);
    const lean = (bx - CELL / 2) * 0.9 + (r() - 0.5) * 120;
    const w = 6 + r() * 5;
    const grd = g.createLinearGradient(0, by, 0, by - h);
    grd.addColorStop(0, ramp(pal, 0.25 + 0.1 * t, 0.1, r));
    grd.addColorStop(0.6, ramp(pal, 0.45 + t * 0.3, 0.12, r));
    grd.addColorStop(1, ramp(pal, 0.7 + t * 0.3, 0.12, r));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(bx - w / 2, by);
    g.quadraticCurveTo(bx + lean * 0.3, by - h * 0.6, bx + lean, by - h);
    g.quadraticCurveTo(bx + lean * 0.3 + w * 0.3, by - h * 0.55, bx + w / 2, by);
    g.fill();
    if (seeds && i % 6 === 0) {
      // an ear of seeds, like wheat
      const ang = Math.atan2(-h, lean) + Math.PI / 2;
      for (let k = 0; k < 7; k++) {
        const t = 1 - k * 0.035;
        const ex = bx + lean * t;
        const ey = by - h * t - 18;
        leaf(g, ex, ey, 22, 9, ang - Math.PI / 2 + (k % 2 ? 0.5 : -0.5) - Math.PI, ramp(pal, 0.8 + (k % 2) * 0.15, 0.1, r));
      }
    }
  }
  if (!blooms) {
    return;
  }
  for (let i = 0; i < 22; i++) {
    const x = CELL / 2 + (r() - 0.5) * 300;
    const y = 70 + r() * 200;
    const c = blooms[i % blooms.length];
    g.strokeStyle = '#4c7a26';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (CELL / 2 - x) * 0.3, CELL - 6);
    g.stroke();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + r();
      leaf(g, x, y, 15, 9, a, c);
    }
    g.fillStyle = '#f0c030';
    g.beginPath();
    g.arc(x, y, 4.5, 0, TAU);
    g.fill();
  }
}

/**
 * Draws a path three times, shifted by the strip width, so the strip tiles
 * around a trunk without a seam.
 * @param {number} w
 * @param {function(number)} draw Gets the shift.
 */
function wrapped(w, draw) {
  for (const s of [-w, 0, w]) {
    draw(s);
  }
}

/**
 * A strip of bark: ridges and dark furrows running up the trunk, cracks,
 * knots and speckles, painted with strong light and shadow.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} name
 * @param {!Object} o base, dark, light, ridges, wave, seed, plates.
 */
function bark(g, name, o) {
  const r = rng(o.seed);
  const x0 = BARKS[name] * STRIP;
  const w = STRIP;
  const h = 1024;
  g.save();
  g.beginPath();
  g.rect(x0, 0, w, h);
  g.clip();
  g.fillStyle = o.base;
  g.fillRect(x0, 0, w, h);
  // soft colour drift
  for (let i = 0; i < 40; i++) {
    const y = r() * h;
    const x = r() * w;
    const rad = 40 + r() * 90;
    wrapped(w, s => {
      const grd = g.createRadialGradient(x0 + x + s, y, 0, x0 + x + s, y, rad);
      grd.addColorStop(0, r() < 0.5 ? o.warm || o.light : o.dark);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.18;
      g.fillStyle = grd;
      g.fillRect(x0 + x + s - rad, y - rad, rad * 2, rad * 2);
    });
  }
  g.globalAlpha = 1;
  if (o.rings) {
    rings(g, x0, w, h, o, r);
  } else if (o.plates) {
    plates(g, x0, w, h, o, r);
  } else {
    ridges(g, x0, w, h, o, r);
  }
  // knots
  for (let i = 0; i < (o.knots ?? 2); i++) {
    const x = r() * w;
    const y = 80 + r() * (h - 160);
    const rx = 9 + r() * 10;
    const ry = rx * (1.3 + r() * 0.6);
    wrapped(w, s => {
      g.fillStyle = o.dark;
      g.beginPath();
      g.ellipse(x0 + x + s, y, rx + 5, ry + 8, 0, 0, TAU);
      g.fill();
      g.fillStyle = o.light;
      g.beginPath();
      g.ellipse(x0 + x + s - 2, y - 2, rx, ry, 0, 0, TAU);
      g.fill();
      g.fillStyle = o.dark;
      g.beginPath();
      g.ellipse(x0 + x + s, y + 1, rx * 0.45, ry * 0.5, 0, 0, TAU);
      g.fill();
    });
  }
  // speckles
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,210,0.08)';
    g.fillRect(x0 + r() * w, r() * h, 2 + r() * 3, 2 + r() * 3);
  }
  g.restore();
}

/**
 * Long ridges with furrows between them, like oak bark.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x0
 * @param {number} w
 * @param {number} h
 * @param {!Object} o
 * @param {function(): number} r
 */
function ridges(g, x0, w, h, o, r) {
  const n = o.ridges;
  const gap = w / n;
  // furrows wander up the trunk
  const lines = [];
  for (let i = 0; i < n; i++) {
    const pts = [];
    let drift = 0;
    for (let y = -40; y <= h + 40; y += 20) {
      drift = drift * 0.8 + (r() - 0.5) * o.wave;
      pts.push([(i + 0.5) * gap + drift + Math.sin(y / 110 + i * 2) * o.wave * 0.6, y]);
    }
    lines.push(pts);
  }
  const trace = (pts, s, off) => {
    g.beginPath();
    pts.forEach(([x, y], k) => (k ? g.lineTo(x0 + x + s + off, y) : g.moveTo(x0 + x + s + off, y)));
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // the plates between the furrows, lit from the left
  for (let i = 0; i < n; i++) {
    const a = lines[i];
    const b = lines[(i + 1) % n];
    const mid = a.map(([x, y], k) => [(x + b[k][0] + (i === n - 1 ? w : 0)) / 2, y]);
    const body = mix(o.base, o.light, 0.15 + r() * 0.3, 0.12, r);
    const shine = mix(o.light, '#fff0d0', 0.15, 0.1, r);
    wrapped(w, s => {
      g.strokeStyle = body;
      g.lineWidth = gap * 0.75;
      trace(mid, s, 0);
      g.stroke();
      g.strokeStyle = shine;
      g.globalAlpha = 0.75;
      g.lineWidth = gap * 0.16;
      trace(mid, s, -gap * 0.2);
      g.stroke();
      g.globalAlpha = 1;
    });
  }
  // the furrows, and short ones linking them into long plates
  for (let i = 0; i < n; i++) {
    wrapped(w, s => {
      g.strokeStyle = o.dark;
      g.lineWidth = gap * 0.2;
      trace(lines[i], s, 0);
      g.stroke();
    });
  }
  for (let i = 0; i < o.cracks; i++) {
    const k = (r() * n) | 0;
    const j = (r() * (lines[k].length - 4)) | 0;
    const [ax, ay] = lines[k][j];
    const [bx, by] = lines[(k + 1) % n][j + 2 + ((r() * 2) | 0)];
    wrapped(w, s => {
      g.strokeStyle = o.dark;
      g.lineWidth = 2 + r() * 3;
      g.beginPath();
      g.moveTo(x0 + ax + s, ay);
      g.lineTo(x0 + bx + (k === n - 1 ? w : 0) + s, by);
      g.stroke();
    });
  }
}

/**
 * Rings of old leaf bases stacked up the trunk, like a palm.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x0
 * @param {number} w
 * @param {number} h
 * @param {!Object} o
 * @param {function(): number} r
 */
function rings(g, x0, w, h, o, r) {
  const n = 16;
  const band = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * band;
    const grd = g.createLinearGradient(0, y, 0, y + band);
    grd.addColorStop(0, o.light);
    grd.addColorStop(0.55, o.base);
    grd.addColorStop(1, o.dark);
    g.fillStyle = grd;
    g.fillRect(x0, y, w, band);
    // the frayed lip of each ring, scales pointing up
    for (let k = 0; k < 6; k++) {
      const x = ((k + (i % 2) * 0.5) / 6) * w;
      wrapped(w, s => {
        g.fillStyle = mix(o.base, o.light, 0.4 + r() * 0.4, 0.1, r);
        g.beginPath();
        g.moveTo(x0 + x + s - w / 12, y + band * 0.9);
        g.lineTo(x0 + x + s, y + band * 0.35);
        g.lineTo(x0 + x + s + w / 12, y + band * 0.9);
        g.fill();
        g.strokeStyle = o.dark;
        g.lineWidth = 2;
        g.stroke();
      });
    }
    for (let k = 0; k < 20; k++) {
      g.strokeStyle = 'rgba(40,24,12,0.35)';
      g.lineWidth = 1.5;
      const x = x0 + r() * w;
      g.beginPath();
      g.moveTo(x, y + r() * band * 0.5);
      g.lineTo(x + (r() - 0.5) * 6, y + band * (0.5 + r() * 0.4));
      g.stroke();
    }
  }
}

/**
 * Scaly plates with dark gaps, like pine bark.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x0
 * @param {number} w
 * @param {number} h
 * @param {!Object} o
 * @param {function(): number} r
 */
function plates(g, x0, w, h, o, r) {
  g.fillStyle = o.dark;
  g.fillRect(x0, 0, w, h);
  const cols = 4;
  const pw = w / cols;
  for (let c = 0; c < cols; c++) {
    let y = -r() * 60;
    while (y < h) {
      const ph = 22 + r() * 30;
      const x = c * pw + (r() - 0.5) * 8;
      const pts = [
        [x + 3 + r() * 6, y + 4 + r() * 6],
        [x + pw - 3 - r() * 6, y + 3 + r() * 6],
        [x + pw - 2 - r() * 4, y + ph - 4 - r() * 8],
        [x + 2 + r() * 4, y + ph - 3 - r() * 8],
      ];
      const fill = mix(o.base, o.light, r() * 0.6, 0.18, r);
      wrapped(w, s => {
        g.fillStyle = fill;
        g.beginPath();
        pts.forEach(([px, py], k) => (k ? g.lineTo(x0 + px + s, py) : g.moveTo(x0 + px + s, py)));
        g.closePath();
        g.fill();
        // lit top edge and a dark lower lip
        g.strokeStyle = mix(o.light, '#fff0d0', 0.3, 0.1, r);
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x0 + pts[0][0] + s, pts[0][1] + 2);
        g.lineTo(x0 + pts[1][0] + s, pts[1][1] + 2);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x0 + pts[3][0] + s, pts[3][1] - 3);
        g.lineTo(x0 + pts[2][0] + s, pts[2][1] - 3);
        g.stroke();
      });
      y += ph;
    }
  }
}

/**
 * Freshly cut wood for the sharpened log tips, grain running to the point.
 * @param {!CanvasRenderingContext2D} g
 */
function wood(g) {
  const r = rng(13);
  g.fillStyle = '#c99c64';
  g.fillRect(0, 0, CELL, CELL);
  for (let i = 0; i < 90; i++) {
    const x = r() * CELL;
    g.strokeStyle = r() < 0.5 ? 'rgba(110,66,30,0.55)' : 'rgba(255,228,180,0.4)';
    g.lineWidth = 2 + r() * 5;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 40, 160, x + (r() - 0.5) * 40, 340, x + (r() - 0.5) * 30, CELL);
    g.stroke();
  }
  // axe cuts
  for (let i = 0; i < 12; i++) {
    g.fillStyle = 'rgba(96,56,26,0.5)';
    g.beginPath();
    g.ellipse(r() * CELL, r() * CELL, 50 + r() * 40, 12, (r() - 0.5) * 0.4, 0, TAU);
    g.fill();
  }
  // weathered dark tip at the top
  const grd = g.createLinearGradient(0, 0, 0, 160);
  grd.addColorStop(0, 'rgba(60,36,18,0.7)');
  grd.addColorStop(1, 'rgba(60,36,18,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, CELL, 160);
}

/**
 * Rope of twisted strands, running across.
 * @param {!CanvasRenderingContext2D} g
 */
function rope(g) {
  const r = rng(14);
  g.fillStyle = '#5e4628';
  g.fillRect(0, 0, CELL, CELL);
  for (let x = -CELL; x < CELL * 1.5; x += 48) {
    g.fillStyle = r() < 0.5 ? '#b8995e' : '#a2834e';
    g.beginPath();
    g.moveTo(x, CELL);
    g.lineTo(x + 34, CELL);
    g.lineTo(x + 34 + 260, 0);
    g.lineTo(x + 260, 0);
    g.fill();
    g.strokeStyle = 'rgba(255,240,200,0.4)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x + 8, CELL);
    g.lineTo(x + 8 + 260, 0);
    g.stroke();
  }
}

/**
 * A cluster of toadstools: red caps with white spots on pale stems.
 * @param {!CanvasRenderingContext2D} g
 */
function mushrooms(g) {
  const r = rng(15);
  const caps = [
    [250, 470, 120, '#c8281e'],
    [140, 490, 80, '#d8461e'],
    [370, 495, 70, '#b8241c'],
    [320, 500, 45, '#e0a040'],
  ];
  for (const [x, ground, s, color] of caps) {
    const top = ground - s * 1.9;
    // stem
    g.fillStyle = '#efe4c8';
    g.beginPath();
    g.moveTo(x - s * 0.22, ground);
    g.quadraticCurveTo(x - s * 0.12, top + s * 0.8, x - s * 0.16, top + s * 0.4);
    g.lineTo(x + s * 0.16, top + s * 0.4);
    g.quadraticCurveTo(x + s * 0.12, top + s * 0.8, x + s * 0.22, ground);
    g.fill();
    g.fillStyle = 'rgba(120,90,60,0.35)';
    g.fillRect(x + s * 0.02, top + s * 0.5, s * 0.16, ground - top - s * 0.5);
    // cap
    g.fillStyle = '#5a1810';
    g.beginPath();
    g.ellipse(x, top + s * 0.45, s * 0.62, s * 0.18, 0, 0, TAU);
    g.fill();
    const grd = g.createRadialGradient(x - s * 0.2, top, s * 0.05, x, top + s * 0.3, s * 0.7);
    grd.addColorStop(0, '#ff8a5a');
    grd.addColorStop(0.5, color);
    grd.addColorStop(1, '#6a140e');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x - s * 0.62, top + s * 0.45);
    g.bezierCurveTo(x - s * 0.6, top - s * 0.25, x + s * 0.6, top - s * 0.25, x + s * 0.62, top + s * 0.45);
    g.closePath();
    g.fill();
    for (let k = 0; k < 6; k++) {
      g.fillStyle = '#fff6e8';
      g.beginPath();
      g.ellipse(x + (r() - 0.5) * s * 0.9, top + r() * s * 0.35, s * (0.05 + r() * 0.05), s * 0.04, 0, 0, TAU);
      g.fill();
    }
  }
}

/**
 * Lily pads seen from above, one with a flower.
 * @param {!CanvasRenderingContext2D} g
 */
function lilies(g) {
  const r = rng(16);
  const pads = [
    [190, 200, 120],
    [350, 300, 95],
    [180, 390, 80],
    [380, 120, 60],
  ];
  for (const [x, y, s] of pads) {
    const a = r() * TAU;
    g.fillStyle = '#2a5a22';
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, s, a + 0.25, a + TAU - 0.25);
    g.closePath();
    g.fill();
    const grd = g.createRadialGradient(x - s * 0.3, y - s * 0.3, 0, x, y, s);
    grd.addColorStop(0, '#8ac850');
    grd.addColorStop(1, '#3e7a2a');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, s * 0.92, a + 0.3, a + TAU - 0.3);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(30,60,20,0.5)';
    g.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      const b = a + 0.5 + (k / 7) * (TAU - 1);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(b) * s * 0.85, y + Math.sin(b) * s * 0.85);
      g.stroke();
    }
  }
  for (let k = 0; k < 10; k++) {
    const b = (k / 10) * TAU;
    leaf(g, 190, 200, 60, 26, b, k % 2 ? '#f8e0ee' : '#f2b4d0');
  }
  g.fillStyle = '#f6d040';
  g.beginPath();
  g.arc(190, 200, 14, 0, TAU);
  g.fill();
}

/**
 * Reeds with brown cattails.
 * @param {!CanvasRenderingContext2D} g
 */
function reeds(g) {
  const r = rng(17);
  for (let i = 0; i < 36; i++) {
    const x = 256 + (r() - 0.5) * 300;
    const h = 260 + r() * 230;
    const lean = (x - 256) * 0.5 + (r() - 0.5) * 80;
    g.strokeStyle = mix('#3e6a24', '#a8c060', r(), 0.1, r);
    g.lineWidth = 5 + r() * 4;
    g.beginPath();
    g.moveTo(x, CELL - 4);
    g.quadraticCurveTo(x + lean * 0.2, CELL - h * 0.6, x + lean, CELL - h);
    g.stroke();
    if (i % 4 === 0) {
      g.fillStyle = '#6a3e1e';
      g.beginPath();
      g.ellipse(x + lean * 0.75, CELL - h * 0.8, 9, 34, lean * 0.002, 0, TAU);
      g.fill();
    }
  }
}

/**
 * Curved thorns for brambles.
 * @param {!CanvasRenderingContext2D} g
 */
function thorns(g) {
  const r = rng(18);
  for (let i = 0; i < 9; i++) {
    const x = 60 + (i % 3) * 170 + r() * 30;
    const y = 120 + Math.floor(i / 3) * 150 + r() * 20;
    const s = 50 + r() * 30;
    g.fillStyle = '#4a3020';
    g.beginPath();
    g.moveTo(x - s * 0.5, y + s * 0.4);
    g.quadraticCurveTo(x - s * 0.1, y - s * 0.2, x + s * 0.7, y - s * 0.9);
    g.quadraticCurveTo(x + s * 0.1, y, x + s * 0.5, y + s * 0.4);
    g.fill();
    g.strokeStyle = '#c8b090';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - s * 0.1, y + s * 0.1);
    g.quadraticCurveTo(x + s * 0.1, y - s * 0.4, x + s * 0.65, y - s * 0.85);
    g.stroke();
  }
}

/**
 * The palm frond: a curved stem with long hanging leaflets, base at the
 * bottom middle, tip at the top.
 * @param {!CanvasRenderingContext2D} g
 */
function palmFrond(g) {
  const r = rng(19);
  const pal = ['#2a5a1c', '#3c7a22', '#5a9a2c', '#86bc3a', '#c0dc66'];
  const steps = 30;
  for (let pass = 0; pass < 2; pass++) {
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const x = 256 + Math.sin(t * 1.4) * 20;
      const y = CELL - 10 - t * (CELL - 30);
      const len = 210 * Math.sin(Math.min(1, (1 - t) * 1.25 + 0.1) * Math.PI * 0.6) + 20;
      for (const side of [-1, 1]) {
        const ang = side > 0 ? 0.35 + t * 0.3 : Math.PI - 0.35 - t * 0.3;
        leaf(
          g,
          x,
          y,
          len,
          13,
          ang + (r() - 0.5) * 0.2,
          ramp(pal, pass * 0.45 + (side > 0 ? 0.25 : 0.4) + r() * 0.15, 0.1, r),
          pass ? ramp(pal, 0.95, 0, r) : '',
        );
      }
    }
  }
  g.strokeStyle = '#6a7a2a';
  g.lineWidth = 7;
  g.beginPath();
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = 256 + Math.sin(t * 1.4) * 20;
    const y = CELL - 10 - t * (CELL - 30);
    s ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
}

/**
 * Paints the whole atlas.
 * @return {!HTMLCanvasElement}
 */
export function paintAtlas() {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d', {willReadFrequently: true});
  bark(g, 'oak', {base: '#b47a44', dark: '#6a3c1e', light: '#f2c27e', warm: '#c8864a', ridges: 5, wave: 5, cracks: 14, knots: 0, seed: 1});
  bark(g, 'pine', {base: '#9a5a3a', dark: '#4a2414', light: '#e09a68', warm: '#b86a40', ridges: 6, wave: 4, cracks: 40, knots: 0, seed: 2});
  bark(g, 'pale', {base: '#a89880', dark: '#4e4034', light: '#e6d8bc', warm: '#b89c7a', ridges: 5, wave: 7, cracks: 16, knots: 0, seed: 3});
  bark(g, 'log', {base: '#b49c7c', dark: '#6a5442', light: '#ecdcbc', warm: '#c4a682', ridges: 3, wave: 4, cracks: 6, knots: 0, seed: 4});
  bark(g, 'palm', {base: '#8a7050', dark: '#3e2e1e', light: '#c8ac82', rings: true, knots: 0, seed: 5});
  inCell(g, 'leaf', g =>
    foliage(g, ['#34481a', '#4a6620', '#668a26', '#8eaa2e', '#c6bc3a', '#f0dc78'], {
      lobes: 11,
      spread: 0.23,
      size: 22,
      seed: 11,
      density: 1.6,
    }),
  );
  inCell(g, 'lime', g =>
    foliage(g, ['#2e5a1c', '#447a22', '#62982a', '#8cba36', '#bcd84a', '#eef08a'], {
      lobes: 10,
      spread: 0.23,
      size: 22,
      seed: 12,
      density: 1.6,
    }),
  );
  inCell(g, 'autumn', g =>
    foliage(g, ['#7a3014', '#a2401a', '#cc5c1e', '#e8862a', '#f6b83c', '#ffe27a'], {
      lobes: 10,
      spread: 0.23,
      size: 22,
      seed: 13,
      density: 1.6,
    }),
  );
  inCell(g, 'steppe', g =>
    foliage(g, ['#3e4418', '#5a6020', '#7a7c28', '#9e9632', '#c4b448', '#e8d880'], {
      lobes: 9,
      spread: 0.2,
      size: 22,
      squash: 0.5,
      wide: 0.5,
      seed: 14,
      density: 1.6,
    }),
  );
  inCell(g, 'bush', g =>
    foliage(g, ['#1e4a1a', '#2a5e1e', '#3c7a24', '#56962c', '#80b63a', '#b6d862'], {
      lobes: 8,
      spread: 0.24,
      size: 30,
      seed: 15,
      fruit: 14,
      fruitColor: '#b8203a',
    }),
  );
  inCell(g, 'fir', firBough);
  inCell(g, 'palm', palmFrond);
  inCell(g, 'fern', fern);
  inCell(g, 'grass', g => grass(g, ['#3a5a18', '#5a8a22', '#82b02e', '#acc844', '#e0e480'], 21));
  inCell(g, 'flowers', g =>
    grass(g, ['#3a5a18', '#5a8a22', '#78a42a', '#9cc23c', '#cede6c'], 22, ['#f4f0e8', '#e8c838', '#c03a6a', '#8a5ad0']),
  );
  inCell(g, 'hay', g => grass(g, ['#8a6a2a', '#a88838', '#c8a848', '#e2c662', '#f8e8a0'], 23, null, true));
  inCell(g, 'wood', wood);
  inCell(g, 'rope', rope);
  inCell(g, 'mushroom', mushrooms);
  inCell(g, 'lily', lilies);
  inCell(g, 'bigleaf', bigLeaf);
  inCell(g, 'reed', reeds);
  inCell(g, 'thorn', thorns);
  return c;
}

/**
 * Gives clear pixels the colour of the leaves around them, so filtering
 * at the edges blends into green instead of black.
 * @param {!Uint8ClampedArray} px RGBA, not premultiplied.
 */
function bleed(px) {
  const B = 8;
  const n = SIZE / B;
  let sum = new Float32Array(n * n * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const a = px[i + 3];
      const k = (((y / B) | 0) * n + ((x / B) | 0)) * 4;
      sum[k] += px[i] * a;
      sum[k + 1] += px[i + 1] * a;
      sum[k + 2] += px[i + 2] * a;
      sum[k + 3] += a;
    }
  }
  // spread the colour into empty blocks
  for (let pass = 0; pass < 6; pass++) {
    const next = new Float32Array(sum.length);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const k = (y * n + x) * 4;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const yy = Math.min(n - 1, Math.max(0, y + dy));
            const xx = Math.min(n - 1, Math.max(0, x + dx));
            const j = (yy * n + xx) * 4;
            const w = dx || dy ? 1 : 4;
            for (let c = 0; c < 4; c++) {
              next[k + c] += sum[j + c] * w;
            }
          }
        }
      }
    }
    sum = next;
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      if (px[i + 3] > 250) {
        continue;
      }
      const k = (((y / B) | 0) * n + ((x / B) | 0)) * 4;
      const a = sum[k + 3] || 1;
      const t = px[i + 3] / 255;
      for (let c = 0; c < 3; c++) {
        px[i + c] = px[i + c] * t + (sum[k + c] / a) * (1 - t);
      }
    }
  }
}

/**
 * The next smaller picture: colours averaged by their cover, cover boosted a
 * little so leaf cards stay solid far away instead of thinning out.
 * @param {!Uint8Array} src
 * @param {number} w Width of src.
 * @param {number} h Height of src.
 * @param {number} boost
 * @return {!Uint8Array}
 */
function halve(src, w, h, boost) {
  const ow = w / 2;
  const oh = h / 2;
  const out = new Uint8Array(ow * oh * 4);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const o = (y * ow + x) * 4;
      let a = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let pr = 0;
      let pg = 0;
      let pb = 0;
      for (let k = 0; k < 4; k++) {
        const i = ((y * 2 + (k >> 1)) * w + x * 2 + (k & 1)) * 4;
        const cover = src[i + 3];
        a += cover;
        r += src[i] * cover;
        g += src[i + 1] * cover;
        b += src[i + 2] * cover;
        pr += src[i];
        pg += src[i + 1];
        pb += src[i + 2];
      }
      out[o] = a ? r / a : pr / 4;
      out[o + 1] = a ? g / a : pg / 4;
      out[o + 2] = a ? b / a : pb / 4;
      out[o + 3] = Math.min(255, (a / 4) * boost);
    }
  }
  return out;
}

/**
 * A picture with its smaller copies, halved while both sides stay even.
 * @param {!Uint8Array} base RGBA.
 * @param {number} w
 * @param {number} h
 * @param {number} boost See halve.
 * @return {!Array<!Object>} Mipmaps for a DataTexture.
 */
export function mipmapsOf(base, w, h, boost) {
  const mips = [{data: base, width: w, height: h}];
  for (; w % 2 === 0 && h % 2 === 0; w /= 2, h /= 2) {
    mips.push({data: halve(mips.at(-1).data, w, h, boost), width: w / 2, height: h / 2});
  }
  return mips;
}

/**
 * The atlas as a texture, with edge colours bled outwards and mipmaps whose
 * leaves stay solid in the distance.
 * @return {!THREE.Texture}
 */
export function atlasTexture() {
  const c = paintAtlas();
  const px = c.getContext('2d').getImageData(0, 0, SIZE, SIZE).data;
  bleed(px);
  // upside down, as textures are read from the bottom
  const base = new Uint8Array(px.length);
  const row = SIZE * 4;
  for (let y = 0; y < SIZE; y++) {
    base.set(px.subarray(y * row, (y + 1) * row), (SIZE - 1 - y) * row);
  }
  const mipmaps = mipmapsOf(base, SIZE, SIZE, 1.2);
  const tex = new THREE.DataTexture(base, SIZE, SIZE);
  tex.mipmaps = mipmaps;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
