import {H, POI, W, blocked, fileTrunk, groundAt} from '../../world.js';
import {place} from '../prop-batch.js';
import {TAU} from '../prop-kit.js';
import {OPEN_LAND, WAYS, built, claim, facing, free, nearestRoad, pointsIn, roadGap} from '../prop-land.js';

export const ROOST = [];

/**
 * The open land: boulders, rock spires, bones of great beasts, brambles,
 * stumps, toadstools in the woods, pebbles everywhere, red boulders on the
 * mountains round about.
 * @param {function(): number} r
 */
export function wilds(r) {
  for (const [x, y] of pointsIn(OPEN_LAND, 40, r)) {
    const h = 6 + r() * 9;
    if (!built(x, y) && free(x, y, h * 0.25, 8)) {
      place('spire', Math.floor(r() * 6), x, y, r() * TAU, [h, h, h]);
      claim(x, y, h * 0.25, true);
    }
  }
  for (const [x, y] of pointsIn(OPEN_LAND, 14, r)) {
    const s = 1.3 + r() * 0.8;
    if (!built(x, y) && free(x, y, 5 * s, 5)) {
      place('skeleton', Math.floor(r() * 3), x, y, r() * TAU, s);
      claim(x, y, 5 * s);
      fileTrunk(x, y + 0, 0.4);
    }
  }
  for (const [x, y] of pointsIn([...OPEN_LAND, 'forest'], 60, r)) {
    const s = 1.1 + r() * 0.9;
    if (free(x, y, 2 * s, 2)) {
      place('bramble', Math.floor(r() * 4), x, y, r() * TAU, s);
      claim(x, y, 2 * s);
      fileTrunk(x, y, 0.8 * s);
    }
  }
  for (const [x, y] of pointsIn(['forest'], 260, r)) {
    if (free(x, y, 0.8, 0.5)) {
      place('mushrooms', Math.floor(r() * 4), x, y, r() * TAU, 0.8 + r() * 0.8);
      claim(x, y, 0.8);
    }
  }
  for (const [x, y] of pointsIn([...OPEN_LAND, 'forest'], 260, r)) {
    if (free(x, y, 1.5, 1)) {
      place('stump', Math.floor(r() * 6), x, y, r() * TAU, 0.8 + r() * 0.4);
      claim(x, y, 1.5);
    }
  }
  for (const [x, y] of pointsIn(OPEN_LAND, 140, r)) {
    if (free(x, y, 1, 1)) {
      place('bones', Math.floor(r() * 4), x, y, r() * TAU);
      claim(x, y, 1);
    }
  }
  for (let k = 0; k < 900; k++) {
    const x = r() * W;
    const y = r() * H;
    const s = 0.4 + r() ** 3 * 2.5;
    if (free(x, y, s, 0.5)) {
      place(s > 1 ? 'boulder' : 'rock', Math.floor(r() * 6), x, y, r() * TAU, [s * (1 + r() * 0.5), s, s], groundAt(x, y) - s * 0.25, 0.3);
      claim(x, y, s, s > 0.9);
    }
  }
  // pebbles along the roads and over the land
  for (const road of WAYS) {
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      for (let s = r() * 14; s < len; s += 14 + r() * 14) {
        const side = r() < 0.5 ? 1 : -1;
        const x = road.p[i] + (dx * s) / len - (dy / len) * side * (road.w / 2 + 0.3 + r());
        const y = road.p[i + 1] + (dy * s) / len + (dx / len) * side * (road.w / 2 + 0.3 + r());
        if (blocked(x, y, 0.6)) {
          continue;
        }
        const v = Math.floor(r() * 8);
        const turn = r() * TAU;
        // not on the next way at a junction; drawn first, so the rest stay put
        if (roadGap(x, y) > 0) {
          place('pebbles', v, x, y, turn);
        }
      }
    }
  }
  for (let k = 0; k < 700; k++) {
    const x = r() * W;
    const y = r() * H;
    if (free(x, y, 0.7, 0.3)) {
      place('pebbles', Math.floor(r() * 8), x, y, r() * TAU, 1 + r());
    }
  }
  // big red boulders and spires on the mountains round about
  for (let k = 0; k < 700; k++) {
    const side = Math.floor(r() * 4);
    const d = 15 + r() * 320;
    const t = r();
    const x = side === 0 ? -d : side === 1 ? W + d : t * W;
    const y = side === 2 ? -d : side === 3 ? H + d : t * H;
    const s = 3 + r() * 9;
    // none on a way running out to the hills; drawn first, so the rest stay put
    if (k % 14 === 0) {
      const h = 14 + r() * 22;
      const [v, turn] = [Math.floor(r() * 6), r() * TAU];
      if (roadGap(x, y) > h * 0.25) {
        place('spire', v, x, y, turn, [h, h, h], groundAt(x, y) - 1);
      }
      continue;
    }
    const [v, turn, size] = [Math.floor(r() * 6), r() * TAU, [s * (1 + r() * 0.6), s * (0.8 + r() * 0.8), s]];
    if (roadGap(x, y) > s) {
      place('rock', v, x, y, turn, size, groundAt(x, y) - s * 0.3, 0.3);
    }
  }
}

/**
 * A roost tower for flying beasts at the edge of the village.
 */
export function roostTower() {
  const [x0, y0] = POI.farmyard;
  for (let ring = 4; ring < 40; ring++) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const x = x0 + Math.cos(a) * ring * 6;
      const y = y0 + Math.sin(a) * ring * 6;
      if (!built(x, y) && free(x, y, 5, 2)) {
        const t = nearestRoad(x, y);
        place('roost', 0, x, y, facing(t[0] - x, t[1] - y));
        claim(x, y, 5);
        for (const [lx, ly] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const ang = facing(t[0] - x, t[1] - y);
          fileTrunk(x + (lx * Math.cos(ang) + ly * Math.sin(ang)) * 2.6, y + (-lx * Math.sin(ang) + ly * Math.cos(ang)) * 2.6, 0.35);
        }
        ROOST.push(x, y);
        return;
      }
    }
  }
}
