// Shared map data and geometry queries in metres, with y increasing south.
import {MAP} from '../../map.js';
import {clamp} from '../world-math.js';

export const W = MAP.w;
export const H = MAP.h;
export const POI = MAP.pois;
export const WATER = MAP.areas.filter(a => a.k === 'water');

/**
 * Whether a point lies inside a polygon given as flat x, y pairs.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p
 * @return {boolean}
 */
export function pip(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Distance from a point to the outline of a polygon, negative inside.
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p
 * @return {number}
 */
export function signedDistance(x, y, p) {
  let best = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const dx = p[i] - p[j];
    const dy = p[i + 1] - p[j + 1];
    const t = clamp(((x - p[j]) * dx + (y - p[j + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - p[j] - dx * t, y - p[j + 1] - dy * t));
  }
  return pip(x, y, p) ? -best : best;
}

/**
 * A segment's nearest point to x, y as [distance, t along the segment].
 * @param {number} x
 * @param {number} y
 * @param {!Array<number>} p Flat list holding the segment at index i.
 * @param {number} i
 * @return {!Array<number>}
 */
export function toSegment(x, y, p, i) {
  const dx = p[i + 2] - p[i];
  const dy = p[i + 3] - p[i + 1];
  const t = clamp(((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [Math.hypot(x - p[i] - dx * t, y - p[i + 1] - dy * t), t];
}

/**
 * The building nearest to a point, or the one it stands in.
 * @param {number} x
 * @param {number} y
 * @return {?Object}
 */
export function buildingAt(x, y) {
  let best = null;
  let bd = 25;
  for (const b of MAP.buildings) {
    if (pip(x, y, b.p)) {
      return b;
    }
    let cx = 0;
    let cy = 0;
    const n = b.p.length / 2;
    for (let i = 0; i < b.p.length; i += 2) {
      cx += b.p[i] / n;
      cy += b.p[i + 1] / n;
    }
    const d = Math.hypot(cx - x, cy - y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}
