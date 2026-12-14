import {fileTrunk, rng} from '../../world.js';
import {banner, place} from '../prop-batch.js';
import {TAU} from '../prop-kit.js';
import {OPEN_LAND, along, built, claim, facing, free, pointsIn} from '../prop-land.js';

export const CAMPS = [];
export let BOAR_CAMP = null;

/**
 * Spots for camps in the open land near the village.
 * @param {number} n
 * @param {number} r Radius a camp needs.
 * @param {function(): number} rand
 * @return {!Array<!Array<number>>}
 */
function campSpots(n, r, rand) {
  const out = [];
  for (const [x, y] of pointsIn(OPEN_LAND, 600, rand)) {
    if (out.length >= n) {
      break;
    }
    if (Math.hypot(x - 1450, y - 950) > 900 || out.some(([ox, oy]) => Math.hypot(ox - x, oy - y) < 220)) {
      continue;
    }
    if (free(x, y, r, 6) && !built(x, y)) {
      out.push([x, y]);
    }
  }
  return out;
}

/**
 * A Horde camp: a campfire with seats, tents round it, a drum, a weapon
 * rack, dummies, a totem, torches, a banner and stores.
 * @param {number} cx
 * @param {number} cy
 * @param {number} seed
 */
function camp(cx, cy, seed) {
  const r = rng(seed);
  place('campfire', 1 + (seed % 2), cx, cy, r() * TAU);
  claim(cx, cy, 3.4);
  fileTrunk(cx, cy, 1.1);
  const a0 = r() * TAU;
  const tents = 3;
  for (let k = 0; k < tents; k++) {
    const a = a0 + (k / tents) * TAU + (r() - 0.5) * 0.4;
    const d = 8.5 + r() * 1.5;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const hutHere = k === 0 && seed % 2 === 0;
    if (free(x, y, hutHere ? 3.3 : 2.8, 1)) {
      place(hutHere ? 'hut' : 'tepee', k % 3, x, y, facing(cx - x, cy - y));
      claim(x, y, hutHere ? 3.3 : 2.8, true);
    }
  }
  const extras = [
    ['drum', 0, 1.1, 5.2],
    ['weaponRack', seed % 2, 1.4, 6],
    ['dummy', 0, 0.5, 12],
    ['dummy', 1, 0.5, 13],
    ['totem', seed % 3, 0.7, 6.5],
    ['pile', seed % 6, 1.2, 6.5],
    ['pile', (seed + 3) % 6, 1.2, 12],
    ['woodpile', seed % 3, 1.3, 7],
    ['torch', 0, 0.3, 4.6],
    ['torch', 1, 0.3, 4.6],
    ['bale', 0, 0.8, 11],
    ['pavilion', seed % 3, 3.2, 10],
    ['pavilion', (seed + 1) % 3, 3.2, 11],
  ];
  for (const [name, v, rad, d] of extras) {
    for (let tries = 0; tries < 6; tries++) {
      const a = r() * TAU;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (free(x, y, rad, 1)) {
        place(name, v, x, y, name === 'dummy' || name === 'weaponRack' ? facing(cx - x, cy - y) : r() * TAU);
        claim(x, y, rad, rad > 0.4 && name !== 'pavilion');
        if (name === 'pavilion') {
          fileTrunk(x, y, 0.15);
        }
        break;
      }
    }
  }
  // hide walls round the back of the camp, tusks at its way in
  for (let k = 0; k < 6; k++) {
    const a = a0 + Math.PI * 0.35 + (k / 6) * Math.PI * 1.3;
    const x = cx + Math.cos(a) * 15;
    const y = cy + Math.sin(a) * 15;
    let fits = true;
    for (let s = -3; s <= 3; s += 1.5) {
      fits = fits && free(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.6, 0.5);
    }
    if (fits) {
      place('hideWall', 0, x, y, along(-Math.sin(a), Math.cos(a)));
      for (let s = -3.2; s <= 3.2; s += 0.8) {
        claim(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.4, true);
      }
    }
  }
  const ae = a0 - Math.PI * 0.35;
  const [ex, ey] = [cx + Math.cos(ae) * 14, cy + Math.sin(ae) * 14];
  if (free(ex, ey, 2.6, 0.5)) {
    place('tusks', 1, ex, ey, along(-Math.sin(ae), Math.cos(ae)));
    claim(ex, ey, 2.6);
    fileTrunk(ex - Math.sin(ae) * 2.3, ey + Math.cos(ae) * 2.3, 0.35);
    fileTrunk(ex + Math.sin(ae) * 2.3, ey - Math.cos(ae) * 2.3, 0.35);
  }
  const ab = a0 + Math.PI;
  const [lx, ly] = [cx + Math.cos(ab) * 5.5, cy + Math.sin(ab) * 5.5];
  if (free(lx, ly, 1, 0.5)) {
    place('bannerLine', 0, lx, ly, along(-Math.sin(ab), Math.cos(ab)));
    claim(lx, ly, 1);
    fileTrunk(lx - Math.sin(ab) * 4, ly + Math.cos(ab) * 4, 0.2);
    fileTrunk(lx + Math.sin(ab) * 4, ly - Math.cos(ab) * 4, 0.2);
  }
  const a = r() * TAU;
  const [bx, by] = [cx + Math.cos(a) * 4, cy + Math.sin(a) * 4];
  if (free(bx, by, 0.4, 1)) {
    banner(bx, by);
    claim(bx, by, 0.4, true);
  }
}

/**
 * The boar-men's camp in the boar meadow: spiky huts, thorny walls,
 * brambles, a fire, bones and skulls on stakes.
 * @return {?Array<number>} Its centre.
 */
function boarCamp() {
  const [x0, y0] = [1250, 1330];
  let c = null;
  for (let ring = 0; ring < 30 && !c; ring++) {
    for (let k = 0; k < 12 && !c; k++) {
      const a = (k / 12) * TAU;
      const x = x0 + Math.cos(a) * ring * 5;
      const y = y0 + Math.sin(a) * ring * 5;
      if (free(x, y, 6, 3)) {
        c = [x, y];
      }
    }
  }
  if (!c) {
    return null;
  }
  const [cx, cy] = c;
  const r = rng(5);
  place('campfire', 0, cx, cy, r() * TAU);
  claim(cx, cy, 3);
  fileTrunk(cx, cy, 1.1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    const x = cx + Math.cos(a) * 7.5;
    const y = cy + Math.sin(a) * 7.5;
    if (free(x, y, 2.8, 1)) {
      place('spikyHut', k, x, y, facing(cx - x, cy - y));
      claim(x, y, 2.8, true);
    }
  }
  // a ring of thorn walls with gaps
  for (let k = 0; k < 9; k++) {
    if (k % 3 === 1) {
      continue;
    }
    const a = (k / 9) * TAU;
    const x = cx + Math.cos(a) * 14;
    const y = cy + Math.sin(a) * 14;
    if (free(x, y, 2.5, 0.5)) {
      place('thornWall', k % 3, x, y, along(-Math.sin(a), Math.cos(a)));
      for (let s = -3; s <= 3; s += 1.5) {
        claim(x - Math.sin(a) * s, y + Math.cos(a) * s, 0.7, true);
      }
    }
  }
  for (const [name, v, rad, d] of [
    ['skullPole', 0, 0.4, 4],
    ['skullPole', 1, 0.4, 11],
    ['skullPole', 2, 0.4, 12],
    ['bones', 0, 0.8, 5],
    ['bones', 2, 0.8, 9],
    ['pile', 1, 1.2, 5],
    ['bramble', 1, 1.8, 18],
    ['bramble', 2, 1.8, 19],
    ['bramble', 3, 1.8, 17],
    ['sacks', 2, 0.8, 6],
  ]) {
    for (let tries = 0; tries < 8; tries++) {
      const a = r() * TAU;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d;
      if (free(x, y, rad, 0.5)) {
        place(name, v, x, y, facing(cx - x, cy - y));
        claim(x, y, rad, name !== 'bones' && name !== 'sacks');
        break;
      }
    }
  }
  return c;
}

export function placeCamps(r) {
  BOAR_CAMP = boarCamp();
  for (const [x, y] of campSpots(5, 7, r)) {
    camp(x, y, CAMPS.length + 3);
    CAMPS.push([x, y]);
  }
}
