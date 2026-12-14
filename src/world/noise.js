import {hash} from '../world-math.js';

export const smooth = t => t * t * (3 - 2 * t);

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
    // Sample the lattice once per octave, including its wrapped edge.
    const stride = c + 1;
    const values = new Float64Array(stride * stride);
    for (let j = 0; j <= c; j++) {
      for (let i = 0; i <= c; i++) {
        values[j * stride + i] = hash(i % c, (j % c) + s * 977);
      }
    }
    // Both axes use the same cell indices and interpolation weights.
    const cell = new Uint32Array(n);
    const weight = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const f = (i / n) * c;
      cell[i] = Math.floor(f);
      weight[i] = smooth(f - cell[i]);
    }
    for (let y = 0; y < n; y++) {
      const row = cell[y] * stride;
      const v = weight[y];
      for (let x = 0; x < n; x++) {
        const k = row + cell[x];
        const u = weight[x];
        const a = values[k];
        const b = values[k + 1];
        const d = values[k + stride];
        const e = values[k + stride + 1];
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

/**
 * Cells of a tileable Voronoi pattern: for every pixel the distance to the
 * nearest and second nearest seed, and which seed is nearest.
 * @param {number} n Pixels across.
 * @param {number} cells Seeds across.
 * @param {number} seed
 * @return {!Object} {f1, f2, id, dx, dy} Distances in pixels, offset to the
 *     nearest seed.
 */
export function voronoi(n, cells, seed) {
  const f1 = new Float32Array(n * n);
  const f2 = new Float32Array(n * n);
  const id = new Uint32Array(n * n);
  const dx = new Float32Array(n * n);
  const dy = new Float32Array(n * n);
  const size = n / cells;
  // The same nine seeds serve every pixel in a cell. Include a wrapped
  // border so a neighbour across the seam has the right offset and ID.
  const stride = cells + 2;
  const points = [];
  for (let j = -1; j <= cells; j++) {
    for (let i = -1; i <= cells; i++) {
      const col = (i + cells) % cells;
      const row = (j + cells) % cells;
      points.push({
        x: (col + 0.15 + hash(col + seed, row) * 0.7) * size + (i - col) * size,
        y: (row + 0.15 + hash(row + seed, col + 77) * 0.7) * size + (j - row) * size,
        id: row * cells + col,
      });
    }
  }
  for (let y = 0; y < n; y++) {
    const row = Math.floor(y / size) * stride;
    for (let x = 0; x < n; x++) {
      const first = row + Math.floor(x / size);
      let a = Infinity;
      let b = Infinity;
      let best = points[first];
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const p = points[first + j * stride + i];
          const d = (x - p.x) ** 2 + (y - p.y) ** 2;
          if (d < a) {
            b = a;
            a = d;
            best = p;
          } else if (d < b) {
            b = d;
          }
        }
      }
      const k = y * n + x;
      f1[k] = Math.sqrt(a);
      f2[k] = Math.sqrt(b);
      id[k] = best.id;
      dx[k] = best.x - x;
      dy[k] = best.y - y;
    }
  }
  return {f1, f2, id, dx, dy};
}
