// Deterministic helpers shared by world generation, meshes and textures.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const cellKey = (ix, iy) => (ix + 64) * 1024 + iy + 64;

/**
 * A repeatable random number in [0, 1) for a pair of integers.
 * @param {number} i
 * @param {number} j
 * @return {number}
 */
export function hash(i, j) {
  let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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
