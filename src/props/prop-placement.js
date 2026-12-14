import {MAP} from '../../map.js';
import {NPCS} from '../data/npcs.js';
import {H, POI, W, blocked, clamp, fileTrunk, freeSpot, groundAt, hash, pip, rng} from '../world.js';
import {banner, onSpot, place} from './prop-batch.js';
import {BRIDGES, bridge, dock, findBridges} from './prop-bridges.js';
import {TAU, at, bag, beam, put, tint} from './prop-kit.js';
import {
  MAIN_WAYS,
  OPEN_LAND,
  VILLAGE_WAYS,
  WAYS,
  along,
  built,
  claim,
  facing,
  free,
  inArea,
  nearestRoad,
  pointsIn,
  reserveNpcSpots,
  roadGap,
  survey,
} from './prop-land.js';
import {signpost} from './prop-market.js';
import {T} from './prop-textures.js';
import {dress} from './prop-village-placement.js';

// ------------------------------------------------------------ placement

/**
 * Where the main roads leave the village: a point and the way out.
 * @return {!Array<!Array<number>>} x, y, ux, uy, half road width.
 */
function entrances() {
  const out = [];
  for (const road of MAP.roads.filter(rd => MAIN_WAYS.includes(rd.t))) {
    const pts = [];
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const len = Math.hypot(road.p[i + 2] - road.p[i], road.p[i + 3] - road.p[i + 1]);
      for (let s = 0; s < len; s += 4) {
        const x = road.p[i] + ((road.p[i + 2] - road.p[i]) * s) / len;
        const y = road.p[i + 1] + ((road.p[i + 3] - road.p[i + 1]) * s) / len;
        pts.push([x, y, built(x, y)]);
      }
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      if (a[2] === b[2]) {
        continue;
      }
      const [inner, outer] = a[2] ? [a, b] : [b, a];
      const len = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) || 1;
      if (out.some(e => Math.hypot(e[0] - outer[0], e[1] - outer[1]) < 70)) {
        continue;
      }
      out.push([outer[0], outer[1], (outer[0] - inner[0]) / len, (outer[1] - inner[1]) / len, road.w / 2]);
    }
  }
  return out;
}

/**
 * Guards every way into the village: a watchtower beside the road, spiked
 * barricades either side, torches and a skull on a stake.
 */
function gates() {
  let k = 0;
  for (const [x, y, ux, uy, hw] of entrances()) {
    const nx = -uy;
    const ny = ux;
    k++;
    for (const side of k % 2 ? [1, -1] : [-1, 1]) {
      const tx = x + nx * side * (hw + 5) + ux * 3;
      const ty = y + ny * side * (hw + 5) + uy * 3;
      if (!free(tx, ty, 3, 0.5)) {
        continue;
      }
      place('watchtower', k % 2, tx, ty, facing(-nx * side, -ny * side));
      claim(tx, ty, 3);
      for (const [lx, ly] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const a = facing(-nx * side, -ny * side);
        // the legs, turned like the tower
        const px = lx * Math.cos(a) + ly * Math.sin(a);
        const py = -lx * Math.sin(a) + ly * Math.cos(a);
        fileTrunk(tx + px * 1.9, ty + py * 1.9, 0.3);
      }
      break;
    }
    for (const side of [-1, 1]) {
      const len = 6 + (k % 3);
      const off = hw + 1.6 + len / 2;
      const bx = x + nx * side * off;
      const by = y + ny * side * off;
      let fits = true;
      for (let s = -len / 2; s <= len / 2; s += 1.5) {
        fits = fits && free(bx + nx * s, by + ny * s, 1, 0.3);
      }
      if (fits) {
        place('barricade', k % 3, bx, by, along(nx, ny) + (side > 0 ? 0.08 : -0.08));
        for (let s = -len / 2; s <= len / 2; s += 1.2) {
          claim(bx + nx * s, by + ny * s, 1, true);
        }
      }
      const fx = x + nx * side * (hw + 0.9) - ux;
      const fy = y + ny * side * (hw + 0.9) - uy;
      if (free(fx, fy, 0.3, 0.2)) {
        place(k % 4 === 3 ? 'tiki' : 'torch', k % 3, fx, fy, facing(ux, uy));
        claim(fx, fy, 0.3, true);
      }
    }
    // a pair of great tusks arching over the road
    const tx0 = x + nx * (hw + 1.2);
    const ty0 = y + ny * (hw + 1.2);
    const tx1 = x - nx * (hw + 1.2);
    const ty1 = y - ny * (hw + 1.2);
    if (free(tx0, ty0, 0.4, 0.2) && free(tx1, ty1, 0.4, 0.2)) {
      const gap = 2 * hw + 2.4;
      const v = clamp(Math.round((gap - 3.2) / 2), 0, 5);
      const k2 = gap / (3.2 + v * 2);
      place('tusks', v, x, y, along(nx, ny), [k2, 1, 1]);
      fileTrunk(tx0, ty0, 0.4);
      fileTrunk(tx1, ty1, 0.4);
    }
    // rows of spikes further out along the road
    for (const side of [-1, 1]) {
      const len = 8;
      const off = hw + 2.5;
      const rx = x + ux * 6 + nx * side * off;
      const ry = y + uy * 6 + ny * side * off;
      let fits = true;
      for (let s = -len / 2; s <= len / 2; s += 1.5) {
        fits = fits && free(rx + ux * s, ry + uy * s, 0.5, 0.3);
      }
      if (fits) {
        place('spikeRow', 1, rx, ry, along(ux, uy));
        for (let s = -len / 2; s <= len / 2; s += 0.8) {
          claim(rx + ux * s, ry + uy * s, 0.4, true);
        }
      }
    }
    const sx = x - nx * (hw + 2.5) - ux * 5;
    const sy = y - ny * (hw + 2.5) - uy * 5;
    if (free(sx, sy, 0.5, 0.3)) {
      place('skullPole', k % 3, sx, sy, facing(ux, uy));
      claim(sx, sy, 0.4, true);
    }
  }
}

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

/**
 * Market stalls and a well on the square between church and town hall.
 */
function market() {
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
function totems(givers) {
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
 * Lantern posts along the village streets.
 * @param {function(): number} r
 */
function lanterns(r) {
  for (const road of MAP.roads.filter(rd => VILLAGE_WAYS.includes(rd.t))) {
    let side = 1;
    let next = 10 + r() * 20;
    let walked = 0;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      while (next < walked + len) {
        const s = next - walked;
        next += 22 + r() * 12;
        const nx = -dy / len;
        const ny = dx / len;
        const x = road.p[i] + (dx * s) / len + nx * side * (road.w / 2 + 1.1);
        const y = road.p[i + 1] + (dy * s) / len + ny * side * (road.w / 2 + 1.1);
        side = -side;
        if (built(x, y) && free(x, y, 0.4, 0.3)) {
          place('streetLamp', (i / 2) % 2, x, y, along(nx * side, ny * side), 1, null, 0.04);
          claim(x, y, 0.4);
          fileTrunk(x, y, 0.15);
        }
      }
      walked += len;
    }
  }
}

/**
 * A signpost at every junction of three or more roads.
 */
function signposts() {
  const n = MAP.nodes;
  const links = new Map();
  for (let i = 0; i + 3 < MAP.edges.length; i += 4) {
    const [a, b] = [MAP.edges[i], MAP.edges[i + 1]];
    for (const [p, q] of [
      [a, b],
      [b, a],
    ]) {
      if (!links.has(p)) {
        links.set(p, []);
      }
      links.get(p).push(Math.atan2(n[2 * q + 1] - n[2 * p + 1], n[2 * q] - n[2 * p]));
    }
  }
  const placed = [];
  for (const [p, ways] of links) {
    const x = n[2 * p];
    const y = n[2 * p + 1];
    if (ways.length < 3 || placed.some(q => Math.hypot(q[0] - x, q[1] - y) < 60)) {
      continue;
    }
    ways.sort((a, b) => a - b);
    // stand in the widest corner between two roads
    let best = 0;
    let mid = 0;
    for (let k = 0; k < ways.length; k++) {
      const a = ways[k];
      const b = k + 1 < ways.length ? ways[k + 1] : ways[0] + TAU;
      if (b - a > best) {
        best = b - a;
        mid = (a + b) / 2;
      }
    }
    for (const d of [5, 6.5, 8]) {
      const sx = x + Math.cos(mid) * d;
      const sy = y + Math.sin(mid) * d;
      if (free(sx, sy, 0.5, 0.4)) {
        placed.push([x, y]);
        // the boards point down the roads: build this one on the spot
        onSpot(sx, sy, 400, c => {
          const b = bag();
          signpost(b, ways, p);
          put(c, b, at(sx, groundAt(sx, sy), sy));
        });
        claim(sx, sy, 0.5);
        fileTrunk(sx, sy, 0.18);
        break;
      }
    }
  }
}

/**
 * Stretches of crooked fence posts with sagging ropes along the tracks
 * outside the village.
 * @param {function(): number} r
 */
function fences(r) {
  for (const road of MAP.roads.filter(rd => ['track', 'unclassified', 'tertiary'].includes(rd.t))) {
    let prev = null;
    let walked = 0;
    let on = r() < 0.5;
    let stretch = 30 + r() * 60;
    const side = r() < 0.5 ? 1 : -1;
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const dx = road.p[i + 2] - road.p[i];
      const dy = road.p[i + 3] - road.p[i + 1];
      const len = Math.hypot(dx, dy);
      for (let s = 0; s < len; s += 3) {
        walked += 3;
        if (walked > stretch) {
          walked = 0;
          on = !on;
          stretch = 30 + r() * 80;
          prev = null;
        }
        const nx = -dy / len;
        const ny = dx / len;
        const x = road.p[i] + (dx * s) / len + nx * side * (road.w / 2 + 1.3);
        const y = road.p[i + 1] + (dy * s) / len + ny * side * (road.w / 2 + 1.3);
        if (!on || built(x, y) || Math.hypot(x - 1450, y - 950) > 750 || !free(x, y, 0.2, 0.6)) {
          prev = null;
          continue;
        }
        const g = groundAt(x, y);
        if (!prev && r() < 0.15 && free(x + nx * side * 0.5, y + ny * side * 0.5, 0.3, 0.6)) {
          // a lantern on a post where the fence starts
          place('lanternPost', 0, x + nx * side * 0.5, y + ny * side * 0.5, along(-nx * side, -ny * side));
          fileTrunk(x + nx * side * 0.5, y + ny * side * 0.5, 0.15);
        }
        place('fencePost', Math.floor(r() * 4), x, y, r() * TAU);
        claim(x, y, 0.2);
        fileTrunk(x, y, 0.15, true);
        const gap = prev ? Math.hypot(prev[0] - x, prev[2] - y) : 9;
        if (gap < 4.5 && hash(Math.round(x), Math.round(y)) < 0.07) {
          // a gate or a stile in place of the rails
          const [mx, my] = [(prev[0] + x) / 2, (prev[2] + y) / 2];
          place('gate', Math.floor(hash(Math.round(y), Math.round(x)) * 3), mx, my, along(x - prev[0], y - prev[2]), [gap / 3, 1, 1]);
        } else if (gap < 4.5) {
          for (const h of [0.45, 0.95]) {
            const [p0, p1, c] = [prev[1] + h + (r() - 0.5) * 0.08, g + h + (r() - 0.5) * 0.08, tint('#ffffff', 0.85 + r() * 0.25)];
            const [px, pz] = [prev[0], prev[2]];
            // the rails hide with the fence posts
            onSpot(x, y, 180, b => beam(b, [px, p0, pz], [x, p1, y], 0.1, 0.17, T.PALE, c));
          }
        }
        prev = [x, g, y];
      }
    }
  }
}

/**
 * Barrels, crates, sacks and hay by the houses, carts by the barns.
 * @param {function(): number} r
 */
function yards(r) {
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
 * The open land: boulders, rock spires, bones of great beasts, brambles,
 * stumps, toadstools in the woods, pebbles everywhere, red boulders on the
 * mountains round about.
 * @param {function(): number} r
 */
function wilds(r) {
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
function roostTower() {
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

// Where things ended up, for the report and the preview.
export const ROOST = [];
export const CAMPS = [];
export let BOAR_CAMP = null;

/**
 * Rows of gravestones and purple lamps on the cemetery.
 * @param {function(): number} r
 */
function cemetery(r) {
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

export function populate() {
  survey();
  findBridges();
  const givers = NPCS.map(d => freeSpot(...(d.at || POI[d.poi]), 1.5));
  reserveNpcSpots(givers);
  BRIDGES.forEach((d, i) => {
    onSpot(d.x, d.y, 900, b => bridge(b, d, 13 + i));
    claim(d.x, d.y, d.span / 2 + 1);
  });
  dock();
  const r = rng(17);
  totems(givers);
  market();
  gates();
  BOAR_CAMP = boarCamp();
  for (const [x, y] of campSpots(5, 7, r)) {
    camp(x, y, CAMPS.length + 3);
    CAMPS.push([x, y]);
  }
  roostTower();
  signposts();
  lanterns(r);
  dress(rng(23), {along, built, claim, facing, free, nearestRoad, place, pointsIn});
  cemetery(r);
  yards(r);
  fences(r);
  wilds(r);
}
