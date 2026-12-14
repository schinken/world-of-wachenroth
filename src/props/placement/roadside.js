import {MAP} from '../../../map.js';
import {clamp, fileTrunk, groundAt, hash} from '../../world.js';
import {onSpot, place} from '../prop-batch.js';
import {TAU, at, bag, beam, put, tint} from '../prop-kit.js';
import {MAIN_WAYS, VILLAGE_WAYS, along, built, claim, facing, free} from '../prop-land.js';
import {signpost} from '../prop-market.js';
import {T} from '../prop-textures.js';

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
export function gates() {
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
 * Lantern posts along the village streets.
 * @param {function(): number} r
 */
export function lanterns(r) {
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
export function signposts() {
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
export function fences(r) {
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
