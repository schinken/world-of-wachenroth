/**
 * @fileoverview Hand-painted looking ground textures, drawn on canvases at
 * load time: grass, dirt, cracked rock, rock strata, crop rows, forest floor
 * and red earth. Every picture tiles seamlessly.
 */

import * as THREE from 'three';
import {hash, rng} from './world-math.js';

const TAU = Math.PI * 2;
// Pixels across one tile.
const N = 1024;

/**
 * A blank square canvas.
 * @param {number} n
 * @return {!Array} [canvas, context]
 */
function sheet(n = N) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')];
}

/**
 * Calls draw at x, y and at every copy shifted by one tile that still
 * reaches into the tile, so shapes on the border wrap around.
 * @param {number} x
 * @param {number} y
 * @param {number} reach How far the shape reaches from x, y.
 * @param {function(number, number)} draw
 * @param {number=} n
 */
function tiled(x, y, reach, draw, n = N) {
  for (const ox of [-n, 0, n]) {
    if (x + ox + reach < 0 || x + ox - reach > n) {
      continue;
    }
    for (const oy of [-n, 0, n]) {
      if (y + oy + reach >= 0 && y + oy - reach <= n) {
        draw(x + ox, y + oy);
      }
    }
  }
}

/**
 * Tileable value noise with octaves, in [0, 1].
 * @param {number} n Pixels across.
 * @param {number} cells Lattice cells across for the first octave.
 * @param {number} octaves
 * @param {number} seed
 * @return {!Float32Array}
 */
export function tileNoise(n, cells, octaves, seed) {
  const out = new Float32Array(n * n);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const c = cells << o;
    const s = seed * 131 + o * 17;
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * c;
      const j = Math.floor(fy);
      const v = (fy - j) * (fy - j) * (3 - 2 * (fy - j));
      const j0 = (j % c) + s * 977;
      const j1 = ((j + 1) % c) + s * 977;
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * c;
        const i = Math.floor(fx);
        const u = (fx - i) * (fx - i) * (3 - 2 * (fx - i));
        const i0 = i % c;
        const i1 = (i + 1) % c;
        const a = hash(i0, j0);
        const b = hash(i1, j0);
        const d = hash(i0, j1);
        const e = hash(i1, j1);
        out[y * n + x] += amp * (a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v);
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) {
    out[i] /= total;
  }
  return out;
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = t => t * t * (3 - 2 * t);

/**
 * Parses a colour into 0..255 channels.
 * @param {string} hex
 * @return {!Array<number>}
 */
function rgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
}

/**
 * Fills a canvas with a mottled mix of two colours, stretched up from a
 * smaller noise picture.
 * @param {!CanvasRenderingContext2D} g
 * @param {string} c0
 * @param {string} c1
 * @param {number} cells
 * @param {number} seed
 * @param {number=} contrast
 */
function mottle(g, c0, c1, cells, seed, contrast = 1.6) {
  const m = 256;
  const f = tileNoise(m, cells, 4, seed);
  const [s, gs] = sheet(m);
  const img = gs.createImageData(m, m);
  const a = rgb(c0);
  const b = rgb(c1);
  for (let i = 0; i < m * m; i++) {
    const t = Math.min(1, Math.max(0, (f[i] - 0.5) * contrast + 0.5));
    for (let k = 0; k < 3; k++) {
      img.data[i * 4 + k] = a[k] + (b[k] - a[k]) * t;
    }
    img.data[i * 4 + 3] = 255;
  }
  gs.putImageData(img, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.drawImage(s, 0, 0, N, N);
}

/**
 * Soft round spots of colour.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} count
 * @param {number} r0
 * @param {number} r1
 * @param {!Array<string>} colors rgb() strings without alpha, like '20,30,10'.
 * @param {number} alpha
 */
function blots(g, r, count, r0, r1, colors, alpha) {
  for (let i = 0; i < count; i++) {
    const rad = r0 + r() * (r1 - r0);
    const col = colors[(r() * colors.length) | 0];
    tiled(r() * N, r() * N, rad, (x, y) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${col},${alpha})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    });
  }
}

/**
 * One tapered, slightly bent blade of grass from its root upwards.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} len
 * @param {number} w Half the width at the root.
 * @param {number} ang Lean, 0 is straight up the picture.
 * @param {number} bend
 */
function blade(g, x, y, len, w, ang, bend) {
  const dx = Math.sin(ang) * len;
  const dy = -Math.cos(ang) * len;
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x + dx * 0.5 + bend - w * 0.4, y + dy * 0.5, x + dx + bend, y + dy);
  g.quadraticCurveTo(x + dx * 0.5 + bend + w * 0.4, y + dy * 0.5, x + w, y);
  g.fill();
}

/**
 * Clumps of grass blades, painted dark first and light last.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} count
 * @param {!Array<string>} layers Colours from the shadow to the highlight.
 * @param {number} size Blade length in pixels.
 */
function clumps(g, r, count, layers, size) {
  const tufts = [];
  for (let i = 0; i < count; i++) {
    tufts.push([r() * N, r() * N, 0.6 + r() * 0.8, (r() - 0.5) * 0.5]);
  }
  layers.forEach((color, layer) => {
    g.fillStyle = color;
    const rr = rng(99 + layer);
    for (const [cx, cy, s, lean] of tufts) {
      const blades = 4 + ((rr() * 5) | 0);
      for (let b = 0; b < blades; b++) {
        const len = size * s * (0.6 + rr() * 0.6) * (1 - layer * 0.12);
        const x = cx + (rr() - 0.5) * size * 0.7;
        const y = cy + (rr() - 0.5) * size * 0.3 - layer * size * 0.08;
        const ang = lean + (rr() - 0.5) * 1.1;
        const w = size * 0.07 * (1 - layer * 0.15);
        const bend = (rr() - 0.5) * size * 0.3;
        tiled(x, y, len + w + Math.abs(bend), (px, py) => blade(g, px, py, len, w, ang, bend));
      }
    }
  });
}

/**
 * Little stones with a lit top and a shadow underneath.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} count
 * @param {number} r0
 * @param {number} r1
 * @param {!Array<string>} colors
 */
function pebbles(g, r, count, r0, r1, colors) {
  for (let i = 0; i < count; i++) {
    const rad = r0 + r() * (r1 - r0);
    const squash = 0.55 + r() * 0.4;
    const rot = r() * Math.PI;
    const base = new THREE.Color(colors[(r() * colors.length) | 0]);
    const lit = base.clone().lerp(new THREE.Color('#fff4dc'), 0.35).getStyle();
    const dark = base.clone().multiplyScalar(0.55).getStyle();
    tiled(r() * N, r() * N, rad * 1.6, (x, y) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.globalAlpha = 0.45;
      g.fillStyle = '#20140a';
      g.beginPath();
      g.ellipse(rad * 0.25, rad * 0.3, rad * 1.1, rad * squash * 1.1, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = dark;
      g.beginPath();
      g.ellipse(0, 0, rad, rad * squash, 0, 0, TAU);
      g.fill();
      g.fillStyle = base.getStyle();
      g.beginPath();
      g.ellipse(-rad * 0.1, -rad * 0.12, rad * 0.85, rad * squash * 0.8, 0, 0, TAU);
      g.fill();
      g.fillStyle = lit;
      g.beginPath();
      g.ellipse(-rad * 0.3, -rad * 0.3 * squash, rad * 0.4, rad * squash * 0.3, 0, 0, TAU);
      g.fill();
      g.restore();
    });
  }
}

/**
 * Tiny dots of grit.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} count
 * @param {!Array<string>} colors
 * @param {number} size
 */
function grit(g, r, count, colors, size) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    const s = size * (0.5 + r());
    g.fillRect(r() * N, r() * N, s, s);
  }
}

/**
 * Wavy dark cracks.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {number} count
 * @param {number} len
 * @param {string} color
 * @param {number} width
 */
function cracks(g, r, count, len, color, width) {
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    const pts = [[r() * N, r() * N]];
    let a = r() * TAU;
    const steps = 3 + ((r() * 6) | 0);
    for (let s = 0; s < steps; s++) {
      a += (r() - 0.5) * 1.4;
      const [px, py] = pts[pts.length - 1];
      pts.push([px + (Math.cos(a) * len) / steps, py + (Math.sin(a) * len) / steps]);
    }
    g.lineWidth = width * (0.6 + r() * 0.8);
    tiled(pts[0][0], pts[0][1], len, (x, y) => {
      g.beginPath();
      for (const [k, [px, py]] of pts.entries()) {
        g[k ? 'lineTo' : 'moveTo'](px - pts[0][0] + x, py - pts[0][1] + y);
      }
      g.stroke();
    });
  }
}

/**
 * Cells of a tileable Voronoi pattern: for every pixel the distance to the
 * nearest and second nearest seed, and which seed is nearest.
 * @param {number} cells Seeds across.
 * @param {number} seed
 * @return {!Object} {f1, f2, id, dx, dy} Distances in pixels, offset to the
 *     nearest seed.
 */
function voronoi(cells, seed) {
  const f1 = new Float32Array(N * N);
  const f2 = new Float32Array(N * N);
  const id = new Uint32Array(N * N);
  const dx = new Float32Array(N * N);
  const dy = new Float32Array(N * N);
  const size = N / cells;
  const pts = [];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      pts.push([(i + 0.15 + hash(i + seed, j) * 0.7) * size, (j + 0.15 + hash(j + seed, i + 77) * 0.7) * size]);
    }
  }
  for (let y = 0; y < N; y++) {
    const cj = Math.floor(y / size);
    for (let x = 0; x < N; x++) {
      const ci = Math.floor(x / size);
      let a = 1e9;
      let b = 1e9;
      let best = 0;
      let bx = 0;
      let by = 0;
      for (let oj = -1; oj <= 1; oj++) {
        for (let oi = -1; oi <= 1; oi++) {
          const i = ci + oi;
          const j = cj + oj;
          const wi = ((i % cells) + cells) % cells;
          const wj = ((j % cells) + cells) % cells;
          const p = pts[wj * cells + wi];
          const px = p[0] + (i - wi) * size;
          const py = p[1] + (j - wj) * size;
          const d = Math.hypot(x - px, y - py);
          if (d < a) {
            b = a;
            a = d;
            best = wj * cells + wi;
            bx = px - x;
            by = py - y;
          } else if (d < b) {
            b = d;
          }
        }
      }
      const k = y * N + x;
      f1[k] = a;
      f2[k] = b;
      id[k] = best;
      dx[k] = bx;
      dy[k] = by;
    }
  }
  return {f1, f2, id, dx, dy};
}

/**
 * Makes a repeating texture of a canvas.
 * @param {!HTMLCanvasElement} c
 * @return {!THREE.Texture}
 */
function repeat(c) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Painted grass: a mottled green, dark hollows and clumps of blades with
 * sunlit tips.
 * @return {!THREE.Texture}
 */
export function grass() {
  const [c, g] = sheet();
  const r = rng(11);
  mottle(g, '#3b5619', '#61762a', 5, 1);
  blots(g, r, 260, 30, 90, ['40,56,18', '130,140,50', '80,96,30'], 0.35);
  clumps(g, r, 2600, ['#2c4214', '#3e561b', '#546d24', '#6f8a30', '#94a948'], 34);
  grit(g, r, 500, ['#c8d070', '#e6dc8a', '#8fb04a'], 3);
  return repeat(c);
}

/**
 * Dirt road: packed brown earth, grit, pebbles and dry cracks.
 * @return {!THREE.Texture}
 */
export function dirt() {
  const [c, g] = sheet();
  const r = rng(12);
  mottle(g, '#76503a', '#a07658', 6, 2);
  blots(g, r, 200, 30, 110, ['90,52,30', '176,128,90', '120,76,48'], 0.35);
  cracks(g, r, 40, 140, 'rgba(60,38,20,0.5)', 2.5);
  grit(g, r, 22000, ['#5c3e22', '#6e4c2c', '#b89468', '#c9a77a', '#4a321c'], 2);
  pebbles(g, r, 220, 2.5, 7, ['#8c7468', '#a0866c', '#776056', '#a88e78', '#8a6450']);
  pebbles(g, r, 18, 8, 13, ['#8a7266', '#9c7c66', '#7a6458']);
  return repeat(c);
}

/**
 * Cracked plates of red and ochre rock, as seen from above.
 * @return {!THREE.Texture}
 */
export function rockTop() {
  const [c, g] = sheet();
  const v = voronoi(6, 31);
  const fine = voronoi(16, 32);
  const grain = tileNoise(N, 32, 3, 5);
  const big = tileNoise(N, 4, 3, 6);
  const wx = tileNoise(N, 5, 3, 7);
  const wy = tileNoise(N, 5, 3, 8);
  const palette = ['#b06a3c', '#a45e34', '#bc7646', '#9a5732', '#b4703f', '#a86a44'].map(rgb);
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      // look the plates up a little off: wavy, broken edges instead of straight ones
      const sx = (x + Math.round((wx[k] - 0.5) * 90) + N) % N;
      const sy = (y + Math.round((wy[k] - 0.5) * 90) + N) % N;
      const q = sy * N + sx;
      const p = palette[v.id[q] % palette.length];
      const edge = v.f2[q] - v.f1[q];
      // light from the top left: the plate's far side is lit, its near side shaded
      const len = Math.hypot(v.dx[q], v.dy[q]) || 1;
      const facing = (v.dx[q] + v.dy[q]) / len / 1.41;
      const bevel = Math.max(0, 1 - edge / 26) * facing * 0.4;
      const crack = 0.3 + 0.7 * smooth(clamp01((edge - 1.5) / 3));
      const hair = 0.82 + 0.18 * smooth(clamp01((fine.f2[k] - fine.f1[k] - 0.8) / 2));
      const shade = (0.8 + grain[k] * 0.35 + (big[k] - 0.5) * 0.35 + bevel) * crack * hair;
      for (let ch = 0; ch < 3; ch++) {
        img.data[k * 4 + ch] = Math.min(255, p[ch] * shade);
      }
      img.data[k * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const r = rng(13);
  grit(g, r, 6000, ['#6a3a1e', '#d6a070', '#7a4a2a'], 2);
  pebbles(g, r, 40, 3, 8, ['#9a6a4a', '#7a5a48', '#b08060']);
  return repeat(c);
}

/**
 * Weathered red and ochre rock as on the steppe's hills: soft vertical
 * flutes worn by the rain, lit on one side and shaded on the other, with a
 * few faint layers across.
 * @return {!THREE.Texture}
 */
export function rockSide() {
  const [c, g] = sheet();
  const r = rng(14);
  const warp = tileNoise(N, 6, 3, 9);
  const grain = tileNoise(N, 48, 2, 10);
  const blot = tileNoise(N, 5, 3, 11);
  const hue = tileNoise(N, 3, 2, 12);
  // the flutes: a sum of waves across, of a few widths, bent by the warp
  const waves = [];
  for (let k = 0; k < 7; k++) {
    waves.push([2 + ((r() * 9) | 0) * (k < 3 ? 1 : 3), r() * TAU, 0.5 / (k + 1)]);
  }
  const red = rgb('#a8552e');
  const ochre = rgb('#c98a4c');
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      const u = (x + (warp[k] - 0.5) * 120) / N;
      let ridge = 0;
      let slope = 0;
      for (const [f, ph, a] of waves) {
        ridge += Math.sin(u * TAU * f + ph) * a;
        slope += Math.cos(u * TAU * f + ph) * a * f;
      }
      const lit = Math.max(-1, Math.min(1, slope / 8));
      const band = Math.sin((y / N) * TAU * 5 + warp[k] * 8) * 0.05;
      const t = clamp01(hue[k] * 1.6 - 0.3 + ridge * 0.25);
      let shade = 0.82 + lit * 0.22 + ridge * 0.08 + (grain[k] - 0.5) * 0.18 + (blot[k] - 0.5) * 0.3 + band;
      shade *= ridge < -0.45 ? 0.75 : 1;
      for (let ch = 0; ch < 3; ch++) {
        img.data[k * 4 + ch] = Math.min(255, (red[ch] + (ochre[ch] - red[ch]) * t) * shade);
      }
      img.data[k * 4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  grit(g, r, 4000, ['#6a3018', '#e0a878'], 2);
  return repeat(c);
}

/**
 * Rows of crops on furrowed soil. The colour is the soil and a grey for the
 * plants; the alpha says where plants grow, so they can be tinted per field.
 * @return {!THREE.Texture}
 */
export function crops() {
  const [soil, g] = sheet();
  const r = rng(15);
  mottle(g, '#5e4228', '#7e5c38', 6, 3);
  const rows = 9;
  const gap = N / rows;
  // furrows: a lit ridge and a shaded trough in every row
  for (let i = 0; i < rows; i++) {
    const y = i * gap;
    const grad = g.createLinearGradient(0, y, 0, y + gap);
    grad.addColorStop(0, 'rgba(30,18,8,0.45)');
    grad.addColorStop(0.35, 'rgba(160,120,80,0.25)');
    grad.addColorStop(0.55, 'rgba(190,150,100,0.3)');
    grad.addColorStop(1, 'rgba(30,18,8,0.45)');
    g.fillStyle = grad;
    g.fillRect(0, y, N, gap);
  }
  grit(g, r, 12000, ['#3e2a16', '#9a7650', '#6a4a2c'], 2);
  const [, p] = sheet();
  const tufts = [];
  for (let i = 0; i < rows; i++) {
    for (let x = 0; x < N; x += 6 + r() * 8) {
      tufts.push([x, (i + 0.6) * gap + (r() - 0.5) * gap * 0.3]);
    }
  }
  const layers = ['#5c5c54', '#86867c', '#acaca0', '#d2d2c6'];
  layers.forEach((color, layer) => {
    p.fillStyle = color;
    const rr = rng(40 + layer);
    for (const [cx, cy] of tufts) {
      for (let b = 0; b < 5; b++) {
        const len = gap * (0.4 + rr() * 0.4) * (1 - layer * 0.15);
        const x = cx + (rr() - 0.5) * 14;
        const ang = (rr() - 0.5) * 1.6;
        const bend = (rr() - 0.5) * 8;
        tiled(x, cy, len + 10, (px, py) => blade(p, px, py - layer * 4, len, 4.5 - layer * 0.7, ang, bend));
      }
    }
  });
  // join: soil where nothing grows, the plants' grey where they do
  const a = g.getImageData(0, 0, N, N).data;
  const b = p.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N * 4; k += 4) {
    const t = b[k + 3] / 255;
    for (let ch = 0; ch < 3; ch++) {
      out[k + ch] = a[k + ch] + (b[k + ch] - a[k + ch]) * t;
    }
    out[k + 3] = b[k + 3];
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/**
 * Forest floor: dark earth, moss, fallen leaves, needles and twigs.
 * @return {!THREE.Texture}
 */
export function forest() {
  const [c, g] = sheet();
  const r = rng(16);
  mottle(g, '#2f2a17', '#4d4524', 5, 4);
  blots(g, r, 220, 30, 110, ['50,80,24', '70,100,30', '40,60,20'], 0.5);
  g.lineCap = 'round';
  for (let i = 0; i < 6000; i++) {
    const x = r() * N;
    const y = r() * N;
    const a = r() * Math.PI;
    const len = 6 + r() * 10;
    g.strokeStyle = ['#6a5428', '#806a34', '#4e3e1e', '#9a7a3a'][(r() * 4) | 0];
    g.lineWidth = 1 + r();
    tiled(x, y, len, (px, py) => {
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      g.stroke();
    });
  }
  for (let i = 0; i < 1500; i++) {
    const x = r() * N;
    const y = r() * N;
    const s = 3 + r() * 6;
    const a = r() * Math.PI;
    g.fillStyle = ['#5e4420', '#74522a', '#86662e', '#56381c', '#6e6028', '#4e5222'][(r() * 6) | 0];
    tiled(x, y, s, (px, py) => {
      g.beginPath();
      g.ellipse(px, py, s, s * 0.45, a, 0, TAU);
      g.fill();
    });
  }
  clumps(g, r, 260, ['#24401a', '#3c6224', '#5a8430'], 22);
  pebbles(g, r, 50, 4, 10, ['#6e6a5e', '#5e5a50']);
  return repeat(c);
}

/**
 * Red earth of the steppe: dusty ochre-red soil with a net of dry cracks,
 * pebbles and a few withered tufts.
 * @return {!THREE.Texture}
 */
export function redEarth() {
  const [c, g] = sheet();
  const r = rng(17);
  mottle(g, '#8e4a2a', '#bb7444', 5, 5);
  blots(g, r, 200, 40, 120, ['200,140,90', '120,60,30', '170,100,60'], 0.3);
  const v = voronoi(6, 57);
  const img = g.getImageData(0, 0, N, N);
  for (let k = 0; k < N * N; k++) {
    const edge = v.f2[k] - v.f1[k];
    const f = 0.76 + 0.24 * smooth(clamp01((edge - 1) / 2.5)) + (edge > 3 && edge < 9 ? 0.04 : 0);
    for (let ch = 0; ch < 3; ch++) {
      img.data[k * 4 + ch] *= f;
    }
  }
  g.putImageData(img, 0, 0);
  grit(g, r, 16000, ['#6a3418', '#c88a5a', '#a0603a', '#e0a878'], 2);
  pebbles(g, r, 70, 3, 8, ['#9a6a4a', '#7a5a48', '#b08060', '#8a8070']);
  clumps(g, r, 110, ['#6e5a24', '#9a8434', '#c8b45a'], 26);
  return repeat(c);
}

/**
 * Cobblestones as in the old villages of the Eastern Kingdoms: rounded,
 * irregular stones of grey, beige and brown, lit from the top left, with
 * dark earth in the joints. The alpha is each stone's height, 0 in the
 * joints; low stones are the first to wear away at a road's edge.
 * @return {!THREE.Texture}
 */
export function cobbles() {
  const v = voronoi(11, 91);
  const grain = tileNoise(N, 40, 3, 21);
  const big = tileNoise(N, 3, 3, 22);
  const wx = tileNoise(N, 7, 2, 23);
  const wy = tileNoise(N, 7, 2, 24);
  const palette = ['#9a8c78', '#a8957a', '#8c7f70', '#ab9a7e', '#94826a', '#857d72', '#a08c70', '#8e7a62'].map(rgb);
  const gap = rgb('#5a4330');
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      // look the stones up a little off: knobbly outlines, not straight cuts
      const sx = (x + Math.round((wx[k] - 0.5) * 34) + N) % N;
      const sy = (y + Math.round((wy[k] - 0.5) * 34) + N) % N;
      const q = sy * N + sx;
      const id = v.id[q];
      const p = palette[id % palette.length];
      const rand = hash(id, 5);
      const edge = v.f2[q] - v.f1[q];
      // a domed stone, lit from the top left: bright on that side, falling
      // off into shade towards the joint on the other
      const dome = smooth(clamp01((edge - 6) / 28));
      const radius = v.f1[q] + edge / 2;
      const facing = (v.dx[q] + v.dy[q]) / (radius * 1.41);
      const shade = (0.86 + rand * 0.2 + (grain[k] - 0.5) * 0.2 + (big[k] - 0.5) * 0.16 + facing * 0.24) * (0.7 + 0.3 * dome);
      // the earth in the joints
      const t = smooth(clamp01((edge - 4) / 6));
      for (let ch = 0; ch < 3; ch++) {
        const stone = Math.min(255, p[ch] * shade);
        out[k * 4 + ch] = gap[ch] * (0.8 + grain[k] * 0.4) + (stone - gap[ch] * (0.8 + grain[k] * 0.4)) * t;
      }
      out[k * 4 + 3] = 255 * t * (0.3 + 0.7 * dome) * (0.5 + 0.5 * rand);
    }
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * Four channels of tileable noise at growing sizes, for blending and
 * breaking up repetition in the shaders.
 * @return {!THREE.DataTexture}
 */
export function noiseTexture() {
  const n = 256;
  const ch = [tileNoise(n, 4, 4, 71), tileNoise(n, 8, 4, 72), tileNoise(n, 16, 3, 73), tileNoise(n, 32, 2, 74)];
  const out = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    for (let k = 0; k < 4; k++) {
      out[i * 4 + k] = Math.round(ch[k][i] * 255);
    }
  }
  const t = new THREE.DataTexture(out, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * A tileable map of ripple normals for water.
 * @return {!THREE.DataTexture}
 */
export function rippleTexture() {
  const n = 256;
  const h = tileNoise(n, 8, 4, 81);
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      const k = (y * n + x) * 4;
      const len = Math.hypot(dx * 12, dy * 12, 1);
      out[k] = ((-dx * 12) / len) * 127 + 128;
      out[k + 1] = ((-dy * 12) / len) * 127 + 128;
      out[k + 2] = (1 / len) * 127 + 128;
      out[k + 3] = h[y * n + x] * 255;
    }
  }
  const t = new THREE.DataTexture(out, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Painted cumulus clouds on a see-through tile: heaps of soft round puffs,
 * grey-blue underneath and lit warm-white on top. Alpha is the cover.
 * @return {!THREE.DataTexture}
 */
export function clouds() {
  const [c, g] = sheet();
  const r = rng(18);
  const puffs = [];
  for (let k = 0; k < 11; k++) {
    const cx = r() * N;
    const cy = r() * N;
    const w = 50 + r() * 120;
    const n = 10 + ((r() * 14) | 0);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r());
      puffs.push([cx + Math.cos(a) * d * w, cy + Math.sin(a) * d * w * 0.4, 14 + r() * w * 0.35]);
    }
  }
  // the shaded bellies first, then the lit tops a little up-sun
  const layers = [
    [0, 0, '150,160,190', 0.9],
    [-0.12, -0.18, '220,224,236', 0.85],
    [-0.22, -0.3, '255,250,240', 0.8],
  ];
  for (const [ox, oy, col, alpha] of layers) {
    for (const [x, y, rad] of puffs) {
      const rr = rad * (1 - Math.abs(oy) * 0.6);
      tiled(x + ox * rad, y + oy * rad, rr, (px, py) => {
        const grad = g.createRadialGradient(px, py, 0, px, py, rr);
        grad.addColorStop(0, `rgba(${col},${alpha})`);
        grad.addColorStop(0.6, `rgba(${col},${alpha * 0.7})`);
        grad.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grad;
        g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      });
    }
  }
  const t = new THREE.DataTexture(new Uint8Array(g.getImageData(0, 0, N, N).data.buffer), N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
