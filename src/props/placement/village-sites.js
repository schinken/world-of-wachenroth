import {MAP} from '../../../map.js';
import {POI, fileTrunk, pip} from '../../world.js';
import {place} from '../prop-batch.js';
import {TAU} from '../prop-kit.js';
import {along, built, claim, facing, free, inArea, nearestRoad} from '../prop-land.js';

/**
 * Market stalls and a well on the square between church and town hall.
 */
export function market() {
  const [mx, my] = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];
  const spots = [];
  for (let ring = 0; ring < 22; ring++) {
    for (let k = 0; k < Math.max(1, ring * 4); k++) {
      const a = (k / Math.max(1, ring * 4)) * TAU;
      spots.push([mx + Math.cos(a) * ring * 2.5, my + Math.sin(a) * ring * 2.5]);
    }
  }
  let stalls = 0;
  let wells = 0;
  let lines = 0;
  for (const [x, y] of spots) {
    if (stalls < 5 && free(x, y, 3, 0.4)) {
      const t = nearestRoad(x, y);
      place('stall', stalls % 4, x, y, facing(t[0] - x, t[1] - y));
      claim(x, y, 3);
      fileTrunk(x, y, 1.6);
      stalls++;
      continue;
    }
    const t = nearestRoad(x, y);
    const len = Math.hypot(t[0] - x, t[1] - y) || 1;
    // along the road: the line runs parallel to it
    const [ax, ay] = [-(t[1] - y) / len, (t[0] - x) / len];
    if (
      lines < 2 &&
      stalls >= 2 &&
      free(x, y, 1, 0.3) &&
      free(x + ax * 6, y + ay * 6, 0.5, 0.3) &&
      free(x - ax * 6, y - ay * 6, 0.5, 0.3)
    ) {
      place('bannerLine', 1, x, y, along(ax, ay));
      for (let s = -6; s <= 6; s += 2) {
        claim(x + ax * s, y + ay * s, 0.6);
      }
      fileTrunk(x + ax * 6, y + ay * 6, 0.2);
      fileTrunk(x - ax * 6, y - ay * 6, 0.2);
      lines++;
      continue;
    }
    if (wells < 1 && stalls >= 2 && free(x, y, 1.4, 0.5)) {
      place('well', 0, x, y, 0.3);
      claim(x, y, 1.4, true);
      wells++;
    }
  }
}

/**
 * A carved totem near each quest giver, clear of where they, their banner
 * and their brazier stand.
 * @param {!Array<!Array<number>>} givers
 */
export function totems(givers) {
  givers.forEach(([x, y], i) => {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + 1.2;
      const tx = x + Math.cos(a) * 5;
      const ty = y + Math.sin(a) * 5;
      if (free(tx, ty, 0.8, 0.5)) {
        place('totem', i % 3, tx, ty, facing(x - tx, y - ty));
        claim(tx, ty, 0.8, true);
        return;
      }
    }
  });
}

/**
 * Barrels, crates, sacks and hay by the houses, carts by the barns.
 * @param {function(): number} r
 */
export function yards(r) {
  for (const b of MAP.buildings) {
    if (r() > 0.75) {
      continue;
    }
    const i = 2 * Math.floor((r() * b.p.length) / 2);
    const j = (i + 2) % b.p.length;
    const ex = b.p[j] - b.p[i];
    const ey = b.p[j + 1] - b.p[i + 1];
    const len = Math.hypot(ex, ey);
    if (len < 3) {
      continue;
    }
    let nx = -ey / len;
    let ny = ex / len;
    const mx = (b.p[i] + b.p[j]) / 2 + (ex / len) * (r() - 0.5) * (len - 2);
    const my = (b.p[i + 1] + b.p[j + 1]) / 2 + (ey / len) * (r() - 0.5) * (len - 2);
    if (pip(mx + nx, my + ny, b.p)) {
      nx = -nx;
      ny = -ny;
    }
    const barn = b.k === 'y' || b.k === 'd';
    const pick = r();
    if (barn && pick < 0.3) {
      const x = mx + nx * 3.5;
      const y = my + ny * 3.5;
      if (free(x, y, 2, 0.5)) {
        place('cart', Math.floor(r() * 4), x, y, along(ex, ey) + (r() - 0.5) * 0.4);
        claim(x, y, 2, true);
      }
      continue;
    }
    if (barn && pick < 0.6) {
      const x = mx + nx * 2.8;
      const y = my + ny * 2.8;
      if (free(x, y, 1.6, 0.5)) {
        place(r() < 0.5 ? 'haystack' : 'bale', Math.floor(r() * 2), x, y, r() * TAU, 0.8 + r() * 0.3);
        claim(x, y, 1.6, true);
      }
      continue;
    }
    const x = mx + nx * 1.6;
    const y = my + ny * 1.6;
    if (free(x, y, 1, 0.3)) {
      const what = r();
      if (what < 0.05) {
        place('weaponRack', Math.floor(r() * 2), x, y, along(ex, ey));
      } else if (what < 0.17) {
        place('woodpile', Math.floor(r() * 3), x, y, along(ex, ey));
      } else if (what < 0.55) {
        place('pile', Math.floor(r() * 6), x, y, r() * TAU, 0.9 + r() * 0.2);
      } else if (what < 0.75) {
        place('sacks', Math.floor(r() * 3), x, y, r() * TAU);
      } else if (what < 0.9) {
        place('barrel', Math.floor(r() * 2), x, y, r() * TAU);
      } else {
        place('crate', Math.floor(r() * 2), x, y, r() * TAU);
      }
      claim(x, y, 1, what < 0.55);
    }
  }
  // a few wells in the village
  let wells = 0;
  for (let k = 0; k < 400 && wells < 4; k++) {
    const x = 1150 + r() * 700;
    const y = 650 + r() * 600;
    if (built(x, y) && free(x, y, 1.5, 1.5)) {
      place('well', 0, x, y, r() * TAU);
      claim(x, y, 1.5, true);
      wells++;
    }
  }
}

/**
 * Rows of gravestones and purple lamps on the cemetery.
 * @param {function(): number} r
 */
export function cemetery(r) {
  for (const a of MAP.areas.filter(ar => ar.k === 'cem')) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < a.p.length; i += 2) {
      x0 = Math.min(x0, a.p[i]);
      x1 = Math.max(x1, a.p[i]);
      y0 = Math.min(y0, a.p[i + 1]);
      y1 = Math.max(y1, a.p[i + 1]);
    }
    for (let y = y0 + 2; y < y1; y += 3.2) {
      for (let x = x0 + 2; x < x1; x += 2.2) {
        const px = x + (r() - 0.5) * 0.6;
        const py = y + (r() - 0.5) * 0.4;
        if (!pip(px, py, a.p) || r() < 0.55 || !free(px, py, 0.7, 0.4)) {
          continue;
        }
        place('grave', Math.floor(r() * 3), px, py, (r() - 0.5) * 0.3, 0.9 + r() * 0.3, null, 0.25);
        claim(px, py, 0.7);
        fileTrunk(px, py, 0.3);
      }
    }
    for (let k = 0; k < 40; k++) {
      const p = inArea(a, r);
      if (p && free(p[0], p[1], 0.5, 0.3)) {
        place('lanternPost', 2, p[0], p[1], r() * TAU);
        claim(p[0], p[1], 0.5);
        fileTrunk(p[0], p[1], 0.18);
      }
    }
  }
}
