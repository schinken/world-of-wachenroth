// Where the village props stand, from shop signs to hay bales.
import {MAP} from '../../map.js';
import {POI, fileTrunk, pip} from '../world.js';

const TAU = Math.PI * 2;
// The shops: their place on the map and the index of their name.
const SHOPS = [
  ['butcher', 0],
  ['bakery', 1],
  ['inn', 2],
  ['adler', 3],
  ['shop', 4],
  ['maras', 5],
  ['club', 6],
];

// Use the same road, collision and placement helpers as the rest of the
// props. Keep the door index local to this pass through the village.
export function dress(r, {along, built, claim, facing, free, nearestRoad, place, pointsIn}) {
  // Ground kept clear in front of each door, by cells of 16 m: x, y, r.
  const DOORWAYS = new Map();
  const CELL = 16;
  // The square between the church and the town hall.
  const SQUARE = [(POI.church[0] + POI.townhall[0]) / 2, (POI.church[1] + POI.townhall[1]) / 2];
  const VILLAGE_WAYS = ['residential', 'living_street', 'tertiary', 'secondary', 'unclassified'];
  const MAIN_WAYS = ['secondary', 'tertiary'];
  const TRACKS = ['track', 'unclassified', 'tertiary', 'secondary'];

  /**
   * Whether a circle touches the ground in front of a door.
   * @param {number} x
   * @param {number} y
   * @param {number} r
   * @return {boolean}
   */
  function doorway(x, y, r) {
    const list = DOORWAYS.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)) || [];
    return list.some(([dx, dy, dr]) => Math.hypot(dx - x, dy - y) < dr + r);
  }

  /**
   * Whether circles of radius r fit along a line: free and clear of doors.
   * @param {number} x Middle.
   * @param {number} y
   * @param {!Array<number>} u Unit direction of the line.
   * @param {number} half Half its length.
   * @param {number} r
   * @param {number} gap Room to keep from roads.
   * @return {boolean}
   */
  function fits(x, y, u, half, r, gap) {
    const n = Math.max(1, Math.ceil(half / Math.max(r, 0.4)));
    for (let k = -n; k <= n; k++) {
      const px = x + (u[0] * half * k) / n;
      const py = y + (u[1] * half * k) / n;
      if (!free(px, py, r, gap) || doorway(px, py, r)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Takes the ground along a line; solid ground also blocks the hero.
   * @param {number} x
   * @param {number} y
   * @param {!Array<number>} u
   * @param {number} half
   * @param {number} r
   * @param {boolean} solid
   */
  function take(x, y, u, half, r, solid) {
    const n = Math.max(1, Math.ceil(half / Math.max(r, 0.4)));
    for (let k = -n; k <= n; k++) {
      const px = x + (u[0] * half * k) / n;
      const py = y + (u[1] * half * k) / n;
      claim(px, py, r);
      if (solid) {
        fileTrunk(px, py, r * 0.8);
      }
    }
  }

  /**
   * Stands a prop if it fits, and takes its ground.
   * @param {string} name
   * @param {number} v
   * @param {number} x
   * @param {number} y
   * @param {number} turn
   * @param {!Object} o Its footprint: r, half (along its local x, or z if
   *     z is set), gap, solid, scale.
   * @return {boolean}
   */
  function stand(name, v, x, y, turn, o) {
    const u = o.z ? [Math.sin(turn), Math.cos(turn)] : [Math.cos(turn), -Math.sin(turn)];
    const half = o.half || 0;
    const gap = o.gap ?? 0.3;
    if (!fits(x, y, u, half, o.r, gap)) {
      return false;
    }
    place(name, v, x, y, turn, o.scale || 1);
    take(x, y, u, half, o.r, !!o.solid);
    return true;
  }

  /**
   * The walls of a building with their outward normals.
   * @param {!Object} b
   * @return {!Array<!Object>} A, dir, nrm, len per wall.
   */
  function wallsOf(b) {
    const n = b.p.length / 2;
    const out = [];
    for (let i = 0; i < n; i++) {
      const A = [b.p[2 * i], b.p[2 * i + 1]];
      const j = (i + 1) % n;
      const len = Math.hypot(b.p[2 * j] - A[0], b.p[2 * j + 1] - A[1]);
      if (len < 0.5) {
        continue;
      }
      const dir = [(b.p[2 * j] - A[0]) / len, (b.p[2 * j + 1] - A[1]) / len];
      let nrm = [dir[1], -dir[0]];
      if (pip(A[0] + dir[0] * len * 0.5 + nrm[0] * 0.3, A[1] + dir[1] * len * 0.5 + nrm[1] * 0.3, b.p)) {
        nrm = [-nrm[0], -nrm[1]];
      }
      out.push({A, dir, nrm, len});
    }
    return out;
  }

  /**
   * A point by a wall: s along it, out from it.
   * @param {!Object} w
   * @param {number} s
   * @param {number} out
   * @return {!Array<number>}
   */
  const by = (w, s, out) => [w.A[0] + w.dir[0] * s + w.nrm[0] * out, w.A[1] + w.dir[1] * s + w.nrm[1] * out];

  /** Files the ground in front of every door. */
  function fileDoors() {
    for (const b of MAP.buildings) {
      const D = b.door;
      if (!D) {
        continue;
      }
      const sm = (D.s0 + D.s1) / 2;
      const hw = (D.s1 - D.s0) / 2;
      for (const out of [0.4, 1.4, 2.4]) {
        const [x, y] = by(D, sm, out);
        // filed in every cell it might reach, with room for what asks
        for (let i = Math.floor((x - 5) / CELL); i <= Math.floor((x + 5) / CELL); i++) {
          for (let j = Math.floor((y - 5) / CELL); j <= Math.floor((y + 5) / CELL); j++) {
            const k = i * 4096 + j;
            DOORWAYS.set(k, [...(DOORWAYS.get(k) || []), [x, y, hw + 0.9]]);
          }
        }
      }
    }
  }

  /**
   * Flower boxes under the windows, a bench or flowers by the door, a
   * letterbox at the road.
   * @param {function(): number} r
   */
  function fronts(r) {
    for (const b of MAP.buildings) {
      const D = b.door;
      if (!D || !'hd'.includes(b.k)) {
        continue;
      }
      const sm = (D.s0 + D.s1) / 2;
      const hw = (D.s1 - D.s0) / 2;
      const out = facing(D.nrm[0], D.nrm[1]);
      for (const side of [-1, 1]) {
        const roll = r();
        const s = sm + side * (hw + 1.7 + r() * 1.5);
        if (s < 0.8 || s > D.len - 0.8) {
          continue;
        }
        if (roll < 0.4) {
          const [x, y] = by(D, s, 0.42);
          stand('flowerBox', r() < 0.7 ? 0 : 1, x, y, out, {r: 0.25, half: 0.5, gap: 0.1});
        } else if (roll < 0.6) {
          const [x, y] = by(D, sm + side * (hw + 1.9), 0.55);
          stand('bench', r() < 0.75 ? 0 : 1, x, y, out, {r: 0.35, half: 0.7, gap: 0.2, solid: true});
        } else if (roll < 0.8) {
          const [x, y] = by(D, s, 0.5);
          stand('flowerBox', 2, x, y, r() * TAU, {r: 0.45, gap: 0.1});
        } else if (roll < 0.9) {
          const [x, y] = by(D, s, 0.9);
          stand(r() < 0.5 ? 'appleCrates' : 'barrelStack', 1, x, y, out + Math.PI / 2, {r: 0.6, half: 0.4, gap: 0.1, solid: true});
        }
      }
      if (r() < 0.3) {
        // walk out from the door to the road, a letterbox to one side
        for (let d = 2.5; d < 14; d += 0.5) {
          const [x, y] = by(D, sm + 1.6, d);
          const t = nearestRoad(x, y);
          if (Math.hypot(t[0] - x, t[1] - y) > 4.6) {
            continue;
          }
          stand('mailbox', r() < 0.5 ? 0 : 1, x, y, facing(t[0] - x, t[1] - y), {r: 0.3, gap: 0.3});
          break;
        }
      }
    }
  }

  /**
   * A sign with its name in front of each shop and inn.
   */
  function shopSigns() {
    for (const [poi, v] of SHOPS) {
      const [px, py] = POI[poi];
      let best = null;
      let bd = 35;
      for (const b of MAP.buildings) {
        if (!b.door) {
          continue;
        }
        const D = b.door;
        const sm = (D.s0 + D.s1) / 2;
        const [dx, dy] = by(D, sm, 0);
        const d = pip(px, py, b.p) ? 0 : Math.hypot(dx - px, dy - py);
        if (d < bd) {
          bd = d;
          best = D;
        }
      }
      const tries = [];
      if (best) {
        const sm = (best.s0 + best.s1) / 2;
        const hw = (best.s1 - best.s0) / 2;
        for (const out of [1.1, 1.8, 2.6]) {
          for (const side of [-1, 1]) {
            // the arm reaches away from the door
            tries.push([...by(best, sm + side * (hw + 1.0), out), facing(best.nrm[0], best.nrm[1]) + (side > 0 ? Math.PI : 0)]);
          }
        }
      }
      // else by the road in front of the shop, a little to either side
      const t = nearestRoad(px, py);
      const len = Math.hypot(t[0] - px, t[1] - py) || 1;
      const [ux, uy] = [(t[0] - px) / len, (t[1] - py) / len];
      for (let d = len - 3; d > 0; d -= 1) {
        for (const side of [0, 2, -2, 4, -4, 6, -6]) {
          tries.push([px + ux * d - uy * side, py + uy * d + ux * side, facing(ux, uy)]);
        }
      }
      for (const [x, y, turn] of tries) {
        // the post, and the board at the end of the arm
        const ax = x + Math.cos(turn) * 0.9;
        const ay = y - Math.sin(turn) * 0.9;
        if (free(x, y, 0.3, 0.2) && !doorway(x, y, 0.3) && !doorway(ax, ay, 0.2)) {
          place('shopSign', v, x, y, turn);
          claim(x, y, 0.4);
          claim(ax, ay, 0.4);
          fileTrunk(x, y, 0.15);
          break;
        }
      }
    }
  }

  /**
   * A coach waiting at the road in front of each inn.
   */
  function coaches() {
    ['inn', 'adler', 'maras'].forEach((poi, i) => {
      const [px, py] = POI[poi];
      const t = nearestRoad(px, py);
      const len = Math.hypot(t[0] - px, t[1] - py) || 1;
      const [ux, uy] = [(t[0] - px) / len, (t[1] - py) / len];
      for (let d = len - 2; d > 2; d -= 0.5) {
        for (const side of [5, -5, 8, -8, 11, -11]) {
          const x = px + ux * d - uy * side;
          const y = py + uy * d + ux * side;
          if (stand('carriage', i % 2, x, y, facing(-uy, ux), {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.4})) {
            return;
          }
        }
      }
    });
  }

  // What may stand behind and beside a house, by weight: name, variants,
  // out from the wall, footprint, how it turns ('wall' with the wall, 'out'
  // facing out, 'any').
  const BACK = [
    ['ladder', 1, 0.05, {r: 0.4}, 'out', 8],
    ['firewood', 2, 0.9, {r: 0.7, solid: true}, 'out', 14],
    ['laundry', 2, 4.5, {r: 0.4}, 'out', 9],
    ['wheelbarrow', 2, 2.0, {r: 0.7, solid: true}, 'any', 7],
    ['handcart', 4, 2.4, {r: 1.0, solid: true}, 'any', 6],
    ['doghouse', 1, 1.4, {r: 0.7, solid: true}, 'any', 5],
    ['coop', 1, 2.5, {r: 1.0, solid: true}, 'any', 5],
    ['outhouse', 1, 2.5, {r: 0.8, solid: true}, 'any', 3],
    ['beehives', 1, 3.0, {r: 0.9, half: 0.6, solid: true}, 'out', 4],
    ['pumpkins', 2, 2.5, {r: 0.9}, 'any', 7],
    ['anvil', 1, 1.6, {r: 0.6, solid: true}, 'any', 3],
    ['grindstone', 1, 1.6, {r: 0.6, solid: true}, 'any', 2],
    ['barrelStack', 2, 1.3, {r: 0.6, half: 0.6, solid: true}, 'out', 5],
    ['crateStack', 2, 1.3, {r: 0.6, half: 0.5, solid: true}, 'out', 5],
    ['grain', 2, 1.6, {r: 0.9}, 'any', 3],
    ['appleCrates', 2, 1.4, {r: 0.7, solid: true}, 'any', 5],
    ['picnic', 1, 3.5, {r: 1.0, half: 0.5, solid: true}, 'out', 3],
    ['bench', 2, 0.6, {r: 0.35, half: 0.7, solid: true}, 'out', 4],
  ];
  // And by a barn.
  const FARM = [
    ['wagon', 3, 4.5, {r: 1.3, half: 2.2, z: true, solid: true}, 'along', 10],
    ['roundBale', 3, 2.2, {r: 1.0, half: 0.6, solid: true}, 'any', 10],
    ['baleStack', 2, 1.6, {r: 0.8, half: 1.0, solid: true}, 'out', 8],
    ['feeder', 1, 2.5, {r: 0.7, half: 1.1, solid: true}, 'wall', 5],
    ['trough', 2, 2.0, {r: 0.5, half: 0.8, solid: true}, 'wall', 5],
    ['pump', 1, 1.0, {r: 0.6, solid: true}, 'out', 3],
    ['grain', 2, 1.6, {r: 0.9}, 'any', 5],
    ['brokenCart', 1, 3.5, {r: 1.8, solid: true}, 'any', 3],
    ['handcart', 4, 2.4, {r: 1.0, solid: true}, 'any', 5],
    ['ladder', 1, 0.05, {r: 0.4}, 'out', 8],
    ['firewood', 2, 0.9, {r: 0.7, solid: true}, 'out', 6],
    ['barrelStack', 2, 1.3, {r: 0.6, half: 0.6, solid: true}, 'out', 5],
    ['crateStack', 2, 1.3, {r: 0.6, half: 0.5, solid: true}, 'out', 4],
    ['wheelbarrow', 2, 2.0, {r: 0.7, solid: true}, 'any', 5],
    ['coop', 1, 2.5, {r: 1.0, solid: true}, 'any', 3],
  ];
  // And at the edges of the fields, by the tracks.
  const EDGE = [
    ['roundBale', 3, 0, {r: 1.0, half: 0.6, solid: true}, '', 8],
    ['haystack', 2, 0, {r: 1.5, solid: true}, '', 4],
    ['baleStack', 2, 0, {r: 0.8, half: 1.0, solid: true}, '', 3],
    ['handcart', 4, 0, {r: 1.0, solid: true}, '', 2],
    ['wagon', 3, 0, {r: 1.3, half: 2.2, z: true, solid: true}, '', 2],
    ['woodpile', 3, 0, {r: 1.2, solid: true}, '', 2],
    ['feeder', 1, 0, {r: 0.7, half: 1.1, solid: true}, '', 2],
    ['trough', 2, 0, {r: 0.5, half: 0.8, solid: true}, '', 1],
    ['beehives', 1, 0, {r: 0.9, half: 0.6, solid: true}, '', 1],
  ];
  // Room the long ones need along their local x.
  const HALF = [
    ['firewood', 1.4],
    ['laundry', 2.2],
    ['wagon', 2.2],
  ];

  /**
   * One pick from a weighted table.
   * @param {!Array<!Array>} table
   * @param {function(): number} r
   * @return {!Array}
   */
  function pick(table, r) {
    let w = r() * table.reduce((s, t) => s + t[5], 0);
    for (const t of table) {
      w -= t[5];
      if (w <= 0) {
        return t;
      }
    }
    return table[0];
  }

  /**
   * The things of daily life behind and beside the houses and by the barns.
   * @param {function(): number} r
   */
  function yards(r) {
    for (const b of MAP.buildings) {
      if (b.claimed || !'hdy'.includes(b.k)) {
        continue;
      }
      const table = b.k === 'y' ? FARM : BACK;
      const D = b.door;
      for (const w of wallsOf(b)) {
        // the front wall belongs to the door
        if (
          w.len < 3 ||
          (D &&
            Math.abs(w.nrm[0] - D.nrm[0]) < 0.2 &&
            Math.abs(w.nrm[1] - D.nrm[1]) < 0.2 &&
            Math.hypot(...by(w, 0, 0).map((v, i) => v - D.A[i])) < D.len + 1)
        ) {
          continue;
        }
        for (let k = Math.floor(w.len / 6); k >= 0; k--) {
          if (r() < 0.65) {
            backyard(w, table, r);
          }
        }
      }
    }
  }

  /**
   * How a thing by a wall turns: 'any' way, its x along the 'wall', its z
   * 'along' the wall, or its front facing out.
   * @param {string} how
   * @param {!Object} w
   * @param {function(): number} r
   * @return {number}
   */
  function turnBy(how, w, r) {
    switch (how) {
      case 'any':
        return r() * TAU;
      case 'wall':
        return along(w.dir[0], w.dir[1]);
      case 'along':
        return facing(w.dir[0], w.dir[1]) + (r() < 0.5 ? Math.PI : 0);
    }
    return facing(w.nrm[0], w.nrm[1]);
  }

  /**
   * One thing by a wall, if it fits.
   * @param {!Object} w
   * @param {!Array<!Array>} table
   * @param {function(): number} r
   */
  function backyard(w, table, r) {
    const [name, n, out, foot, how] = pick(table, r);
    const s = 1 + r() * (w.len - 2);
    const [x, y] = by(w, s, out);
    const turn = turnBy(how, w, r);
    const half = (HALF.find(([k]) => k === name) || [0, foot.half || 0])[1];
    const v = Math.floor(r() * n);
    if (name === 'ladder') {
      // check the foot, stand it at the wall
      const [fx, fy] = by(w, s, 0.7);
      if (fits(fx, fy, w.dir, 0.2, 0.35, 0.3)) {
        place('ladder', 0, x, y, turn);
        claim(fx, fy, 0.5);
      }
      return;
    }
    stand(name, v, x, y, turn, {...foot, half});
  }

  /**
   * The square: a maypole in the middle, benches round it, a wagon of
   * apples, barrels and crates by the stalls, a pump, flowers and lamps.
   * @param {function(): number} r
   */
  function square(r) {
    const [mx, my] = SQUARE;
    const spots = [];
    for (let ring = 0; ring < 18; ring++) {
      for (let k = 0; k < Math.max(1, ring * 6); k++) {
        const a = (k / Math.max(1, ring * 6)) * TAU + ring;
        spots.push([mx + Math.cos(a) * ring * 1.6, my + Math.sin(a) * ring * 1.6]);
      }
    }
    let pole = null;
    for (const [x, y] of spots) {
      if (free(x, y, 1.2, 1) && !doorway(x, y, 1.2)) {
        place('maypole', 0, x, y, 0.3);
        claim(x, y, 1.6);
        fileTrunk(x, y, 0.7);
        pole = [x, y];
        break;
      }
    }
    if (pole) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.5;
        const x = pole[0] + Math.cos(a) * 3.2;
        const y = pole[1] + Math.sin(a) * 3.2;
        stand('bench', 0, x, y, facing(pole[0] - x, pole[1] - y), {r: 0.35, half: 0.75, gap: 0.3, solid: true});
      }
    }
    const wants = [
      ['carriage', 0, {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.5}],
      ['wagon', 1, {r: 1.3, half: 2.2, z: true, solid: true, gap: 0.5}],
      ['pump', 0, {r: 0.7, solid: true, gap: 0.4}],
      ['barrelStack', 0, {r: 0.6, half: 0.7, solid: true}],
      ['barrelStack', 1, {r: 0.6, half: 0.8, solid: true}],
      ['crateStack', 1, {r: 0.6, half: 0.9, solid: true}],
      ['crateStack', 0, {r: 0.6, half: 0.5, solid: true}],
      ['appleCrates', 1, {r: 0.7, solid: true}],
      ['handcart', 2, {r: 1.0, solid: true}],
      ['picnic', 0, {r: 1.0, half: 0.6, solid: true}],
      ['flowerBox', 2, {r: 0.45}],
      ['flowerBox', 2, {r: 0.45}],
      ['flowerBox', 1, {r: 0.45}],
      ['grain', 1, {r: 0.9}],
      ['streetLamp', 1, {r: 0.4}],
      ['streetLamp', 1, {r: 0.4}],
      ['streetLamp', 1, {r: 0.4}],
    ];
    let i = 0;
    for (const [x, y] of spots.slice(30)) {
      if (i >= wants.length) {
        break;
      }
      const [name, v, foot] = wants[i];
      const t = nearestRoad(x, y);
      const turn = foot.z ? facing(y - t[1], t[0] - x) : facing(t[0] - x, t[1] - y) + (r() - 0.5) * 0.6;
      if (stand(name, v, x, y, turn, foot)) {
        i++;
      }
    }
  }

  /**
   * Along the village streets: benches, barrels and crates, carts, flowers.
   * @param {function(): number} r
   */
  function streets(r) {
    const goods = [
      ['bench', 2, {r: 0.35, half: 0.75, solid: true}, 4],
      ['barrelStack', 2, {r: 0.6, half: 0.7, solid: true}, 3],
      ['crateStack', 2, {r: 0.6, half: 0.7, solid: true}, 3],
      ['handcart', 4, {r: 1.0, solid: true}, 3],
      ['flowerBox', 3, {r: 0.45}, 4],
      ['appleCrates', 2, {r: 0.7, solid: true}, 2],
      ['wagon', 3, {r: 1.3, half: 2.2, z: true, solid: true}, 1],
      ['milestone', 1, {r: 0.3}, 0],
    ].map(([n, v, f, w]) => [n, v, 0, f, '', w]);
    for (const road of MAP.roads.filter(rd => VILLAGE_WAYS.includes(rd.t))) {
      let next = 6 + r() * 10;
      let walked = 0;
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const dx = road.p[i + 2] - road.p[i];
        const dy = road.p[i + 3] - road.p[i + 1];
        const len = Math.hypot(dx, dy);
        while (next < walked + len) {
          const s = next - walked;
          next += 8 + r() * 10;
          const side = r() < 0.5 ? 1 : -1;
          const nx = (-dy / len) * side;
          const ny = (dx / len) * side;
          const [name, n, , foot] = pick(goods, r);
          const off = road.w / 2 + 0.5 + foot.r + (name === 'wagon' ? 0.8 : 0);
          const x = road.p[i] + (dx * s) / len + nx * off;
          const y = road.p[i + 1] + (dy * s) / len + ny * off;
          if (!built(x, y)) {
            continue;
          }
          const turn = name === 'bench' ? facing(-nx, -ny) : foot.z ? facing(dx, dy) : along(dx, dy) + (r() - 0.5) * 0.5;
          stand(name, Math.floor(r() * n), x, y, turn, {...foot, gap: 0.3});
        }
        walked += len;
      }
    }
  }

  /**
   * The fields and meadows: scarecrows, round bales and haystacks, hives.
   * @param {function(): number} r
   */
  function fields(r) {
    const crows = [];
    for (const [x, y] of pointsIn(['farm'], 300, r)) {
      if (crows.length > 40 || built(x, y) || crows.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 70)) {
        continue;
      }
      if (stand('scarecrow', crows.length % 2, x, y, r() * TAU, {r: 0.6, gap: 3, solid: true})) {
        crows.push([x, y]);
      }
    }
    for (const [cx, cy] of pointsIn(['meadow', 'farm'], 160, r)) {
      if (built(cx, cy) || Math.hypot(cx - SQUARE[0], cy - SQUARE[1]) > 1100) {
        continue;
      }
      const n = 2 + Math.floor(r() * 4);
      const hay = r() < 0.3;
      for (let k = 0; k < n; k++) {
        const x = cx + (r() - 0.5) * 16;
        const y = cy + (r() - 0.5) * 16;
        if (hay) {
          stand('haystack', Math.floor(r() * 2), x, y, r() * TAU, {r: 1.5, gap: 2, solid: true, scale: 0.8 + r() * 0.3});
        } else {
          stand('roundBale', r() < 0.75 ? 0 : 2, x, y, r() * TAU, {r: 0.9, half: 0.3, gap: 2, solid: true});
        }
      }
    }
    for (const [x, y] of pointsIn(['orchard', 'meadow'], 14, r)) {
      if (Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 800) {
        stand('beehives', 0, x, y, r() * TAU, {r: 0.9, half: 0.6, gap: 2, solid: true});
      }
    }
  }

  /**
   * By the ways out of the village: wayside crosses and shrines at the
   * crossings and here and there along the tracks, milestones along the
   * main roads, dry stone walls.
   * @param {function(): number} r
   */
  function wayside(r) {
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
    const holy = [];
    const room = (x, y, d) => !holy.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < d);
    let k = 0;
    for (const [p, ways] of links) {
      const x = n[2 * p];
      const y = n[2 * p + 1];
      if (ways.length < 3 || built(x, y) || !room(x, y, 140) || Math.hypot(x - SQUARE[0], y - SQUARE[1]) > 1100) {
        continue;
      }
      ways.sort((a, b) => a - b);
      let best = 0;
      let mid = 0;
      for (let j = 0; j < ways.length; j++) {
        const a = ways[j];
        const b = j + 1 < ways.length ? ways[j + 1] : ways[0] + TAU;
        if (b - a > best) {
          best = b - a;
          mid = (a + b) / 2;
        }
      }
      for (const d of [6, 7.5, 9]) {
        const sx = x + Math.cos(mid) * d;
        const sy = y + Math.sin(mid) * d;
        if (stand(k % 2 ? 'marterl' : 'wayCross', 0, sx, sy, facing(x - sx, y - sy), {r: 0.6, gap: 0.6, solid: true})) {
          holy.push([sx, sy]);
          k++;
          break;
        }
      }
    }
    for (const road of MAP.roads.filter(rd => TRACKS.includes(rd.t))) {
      let walked = 0;
      let shrine = 120 + r() * 200;
      let stone = 150 + r() * 200;
      let wall = 40 + r() * 80;
      let edge = 20 + r() * 60;
      const main = MAIN_WAYS.includes(road.t);
      for (let i = 0; i + 3 < road.p.length; i += 2) {
        const dx = road.p[i + 2] - road.p[i];
        const dy = road.p[i + 3] - road.p[i + 1];
        const len = Math.hypot(dx, dy);
        const spot = (s, side, off) => [
          road.p[i] + (dx * s) / len - (dy / len) * side * off,
          road.p[i + 1] + (dy * s) / len + (dx / len) * side * off,
        ];
        for (let s = 0; s < len; s += 2) {
          walked += 2;
          const side = r() < 0.5 ? 1 : -1;
          if (walked > shrine) {
            shrine = walked + 220 + r() * 300;
            const [x, y] = spot(s, side, road.w / 2 + 2);
            if (!built(x, y) && room(x, y, 120) && Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 1200) {
              if (stand(r() < 0.5 ? 'marterl' : 'wayCross', 0, x, y, facing(dy * side, -dx * side), {r: 0.6, gap: 0.5, solid: true})) {
                holy.push([x, y]);
              }
            }
          }
          if (main && walked > stone) {
            stone = walked + 300 + r() * 150;
            const [x, y] = spot(s, side, road.w / 2 + 1);
            if (!built(x, y)) {
              stand('milestone', 0, x, y, facing(dy * side, -dx * side), {r: 0.35, gap: 0.3});
            }
          }
          if (!main && walked > edge) {
            edge = walked + 40 + r() * 90;
            const [name, n, , foot] = pick(EDGE, r);
            const [x, y] = spot(s, side, road.w / 2 + 1.5 + foot.r);
            if (!built(x, y) && Math.hypot(x - SQUARE[0], y - SQUARE[1]) < 1100) {
              stand(name, Math.floor(r() * n), x, y, (foot.z ? facing(dx, dy) : along(dx, dy)) + (r() - 0.5) * 0.3, {...foot, gap: 0.5});
            }
          }
          if (!main && walked > wall) {
            wall = walked + 50 + r() * 120;
            const [x, y] = spot(s, side, road.w / 2 + 1.6);
            const d = Math.hypot(x - SQUARE[0], y - SQUARE[1]);
            if (!built(x, y) && d < 800 && d > 250) {
              stand('stoneWall', Math.floor(r() * 2), x, y, along(dx, dy) + (r() - 0.5) * 0.1, {r: 0.45, half: 2.5, gap: 0.5, solid: true});
            }
          }
        }
      }
    }
  }

  /**
   * By the pond: a bench looking out over the water, barrels, crates and a
   * hand cart.
   * @param {function(): number} r
   */
  function pond(r) {
    const [px, py] = POI.pond;
    const wants = [
      ['bench', 1, {r: 0.4, half: 0.8, solid: true}],
      ['barrelStack', 1, {r: 0.6, half: 0.8, solid: true}],
      ['crateStack', 0, {r: 0.6, half: 0.5, solid: true}],
      ['handcart', 3, {r: 1.0, solid: true}],
      ['bench', 0, {r: 0.35, half: 0.75, solid: true}],
    ];
    let i = 0;
    for (let d = 10; d < 40 && i < wants.length; d += 2.5) {
      for (let k = 0; k < 16 && i < wants.length; k++) {
        const a = (k / 16) * TAU + d;
        const x = px + Math.cos(a) * d;
        const y = py + Math.sin(a) * d;
        const [name, v, foot] = wants[i];
        if (stand(name, v, x, y, facing(px - x, py - y) + (name === 'bench' ? 0 : r() * 0.6), {...foot, gap: 0.6})) {
          i++;
        }
      }
    }
  }

  fileDoors();
  shopSigns();
  coaches();
  square(r);
  fronts(r);
  pond(r);
  yards(r);
  streets(r);
  fields(r);
  wayside(r);
}
