import {MAP} from '../../../map.js';
import {groundAt, pip} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, lin, poly, rod, uvIn} from '../house-mesh.js';
import {bar, local} from '../village-kit.js';
import {boxOn, edgeOf, face, groundOf, lightOf, quadBox, wp} from './geometry.js';
import {BLUE, CONC, IRON} from './palette.js';

/**
 * A precast hall's walls round an outline: concrete pillars every 6 m or
 * so, a plinth of concrete panels, pale cladding above with a ribbon of
 * windows, roller gates with numbers and lamps towards the yards, the blue
 * fascia at the top following the roof, downpipes.
 * @param {!Object} p The plant site.
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {function(number, number): number} top Wall top at a map point.
 * @param {!Array<number>} cuts Frame and v-values where the top bends.
 * @param {{big: boolean, wallHex: string, plinth: number, ribbon: ?number, gates: boolean, keepDoor: function(!Array<number>, !Array<number>), gateNo: number}} o
 * @return {number} The next gate number.
 */
export function hallWalls(p, q, base, top, cuts, o) {
  const clad = lin(o.wallHex);
  const conc = lin(CONC);
  let no = o.gateNo;
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.3) {
      continue;
    }
    const topS = s => top(E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s);
    const nb = Math.max(1, Math.round(E.len / 6));
    const bw = E.len / nb;
    // where the top bends: the bays split there
    const bends = bendsOn(E, cuts);
    // gates on long walls that look onto open ground
    const gates = new Set();
    if (o.gates && E.len > 12 && bw > 4.5 && openBefore(E)) {
      for (let k = 1; k < nb - 1; k += 3) {
        gates.add(k);
      }
    }
    const gh = Math.min(4.6, (o.ribbon || topS(E.len / 2)) - base - 1.2);
    for (let k = 0; k < nb; k++) {
      const a = k * bw;
      const b = (k + 1) * bw;
      const cols = [a, ...bends.filter(s => s > a + 0.05 && s < b - 0.05), b];
      const gate = gates.has(k) && gh > 2.6;
      for (let c = 0; c + 1 < cols.length; c++) {
        const s0 = cols[c];
        const s1 = cols[c + 1];
        const t0 = topS(s0);
        const t1 = topS(s1);
        const u0 = (s0 - a) / bw;
        const u1 = (s1 - a) / bw;
        // zones: plinth, cladding in rows, the ribbon of windows
        const zp = base + o.plinth;
        const zones = [];
        if (!gate) {
          zones.push([Math.min(groundOf(E, s0), groundOf(E, s1)) - 0.3, zp, 'plinth']);
        }
        let z = gate ? base + gh : zp;
        const rib = o.ribbon && o.ribbon + 1.2 < Math.min(t0, t1) - 0.6 ? o.ribbon : null;
        if (rib && z < rib) {
          rows(zones, z, rib);
          zones.push([rib, rib + 1.2, 'ribbon']);
          z = rib + 1.2;
        }
        rows(zones, z, Math.max(t0, t1));
        for (const [lo, hi, tile] of zones) {
          const h0 = Math.min(hi, t0);
          const h1 = Math.min(hi, t1);
          if (lo >= Math.max(h0, h1) - 0.02) {
            continue;
          }
          const span = tile === 'plinth' ? zp - base : hi - lo;
          const T = zz => Math.max(0, Math.min(1, tile === 'plinth' ? (zz - base) / span : (zz - lo) / Math.max(span, 3)));
          const f0 = tile === 'plinth' ? groundOf(E, s0) - 0.3 : lo;
          const f1 = tile === 'plinth' ? groundOf(E, s1) - 0.3 : lo;
          face(
            p.main,
            E,
            s0,
            s1,
            [f0, Math.max(f0, h0), f1, Math.max(f1, h1)],
            0,
            tile,
            tile === 'ribbon' ? WHITE : tile === 'plinth' ? conc : clad,
            [1 - u1, 1 - u0, T(f0), T(h0), T(f1), T(h1)],
          );
        }
      }
      if (gate) {
        no = gateIn(p, E, a + 0.35, b - 0.35, base, gh, no, o.keepDoor);
      } else if (o.big && E.len > 12) {
        // here and there a door, or a vent high up
        const mid = (a + b) / 2;
        if (k % 5 === 3 && bw > 3.5) {
          wallDoor(p, E, mid, base, o.keepDoor);
        } else if (k % 4 === 2 && o.ribbon && o.ribbon - 1.8 > base + o.plinth) {
          const zv = o.ribbon - 1.7;
          face(p.main, E, mid - 1, mid + 1, [zv, zv + 1, zv, zv + 1], 0.05, 'louvre', WHITE, [0, 1, 0, 1, 0, 1]);
        }
      }
    }
    // a pipe runs along the long walls that look onto the yards, on brackets
    if (o.big && gates.size && o.ribbon) {
      const zp = o.ribbon + 1.5;
      rod(p.detail, wp(E, 0.8, 0.6, zp), wp(E, E.len - 0.8, 0.6, zp), 0.3, 0.3, 6, 'iron', lin('#7a8696'));
      for (let k = 1; k < nb; k++) {
        bar(p.detail, wp(E, k * bw + 0.45, 0.25, zp - 0.2), wp(E, k * bw + 0.45, 0.6, zp - 0.2), 0.08, 'iron', lin(IRON));
        rod(p.detail, wp(E, k * bw + 0.45, 0.6, zp - 0.2), wp(E, k * bw + 0.45, 0.6, zp + 0.2), 0.38, 0.38, 6, 'brass');
      }
    }
    // pillars between the bays, a heavier one at the corner
    for (let k = 0; k < nb; k++) {
      const s = k * bw;
      const g = groundOf(E, s) - 0.3;
      const t = topS(s) - 0.5;
      if (k === 0) {
        const c = wp(E, -0.05, 0.12, (g + t) / 2);
        quadBox(
          p.main,
          c,
          [E.d[0] * 0.42, 0, E.d[1] * 0.42],
          [0, (t - g) / 2, 0],
          [E.n[0] * 0.42, 0, E.n[1] * 0.42],
          'pillar',
          conc,
          'conc',
        );
        continue;
      }
      boxOn(p.main, E, s, 0.3, 0.32, g, t, 'pillar', conc, 'conc');
      // a downpipe by every third pillar of the long walls
      if (o.big && k % 3 === 1 && !gates.has(k) && !gates.has(k - 1)) {
        const ps = s + 0.55;
        const pt = topS(ps) - 0.7;
        rod(p.detail, wp(E, ps, 0.16, groundOf(E, ps) + 0.25), wp(E, ps, 0.16, pt), 0.16, 0.16, 6, 'iron', lin('#6a7488'));
        rod(
          p.detail,
          wp(E, ps, 0.16, groundOf(E, ps) + 0.25),
          wp(E, ps, 0.45, groundOf(E, ps) + 0.05),
          0.16,
          0.16,
          6,
          'iron',
          lin('#6a7488'),
        );
      }
    }
    // the blue fascia along the top
    const ss = [0, ...bends, E.len + 0.38];
    for (let c = 0; c + 1 < ss.length; c++) {
      const s0 = ss[c];
      const s1 = ss[c + 1];
      const n = Math.max(1, Math.round((s1 - s0) / 6));
      for (let k = 0; k < n; k++) {
        const a = s0 + ((s1 - s0) * k) / n;
        const b = s0 + ((s1 - s0) * (k + 1)) / n;
        const ta = topS(Math.min(a, E.len));
        const tb = topS(Math.min(b, E.len));
        face(p.main, E, a, b, [ta - 0.8, ta + 0.12, tb - 0.8, tb + 0.12], 0.38, 'fascia', WHITE, [0, Math.min(1, (b - a) / 6), 0, 1, 0, 1]);
        poly(
          p.main,
          [wp(E, a, 0.38, ta + 0.12), wp(E, b, 0.38, tb + 0.12), wp(E, b, -0.1, tb + 0.12), wp(E, a, -0.1, ta + 0.12)],
          [uvIn('white', 0, 0), uvIn('white', 1, 0), uvIn('white', 1, 1), uvIn('white', 0, 1)],
          lin('#e8ecf4'),
          1,
        );
        poly(
          p.main,
          [wp(E, a, 0.38, ta - 0.8), wp(E, b, 0.38, tb - 0.8), wp(E, b, 0, tb - 0.8), wp(E, a, 0, ta - 0.8)],
          [uvIn('dark', 0, 0), uvIn('dark', 1, 0), uvIn('dark', 1, 1), uvIn('dark', 0, 1)],
          WHITE,
          0.6,
        );
      }
    }
  }
  return no;
}

/**
 * The far shell of a building's walls: one face an edge, the blue band on
 * top.
 * @param {!Object} m Far mesh list.
 * @param {!Array<!Array<number>>} q
 * @param {number} base
 * @param {function(number, number): number} top
 * @param {string} hex
 * @param {string=} tile
 */
export function farShell(m, q, base, top, hex, tile = 'clad') {
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    const ta = top(...E.A);
    const tb = top(...E.B);
    const g = Math.min(groundOf(E, 0), groundOf(E, E.len)) - 0.3;
    face(m, E, 0, E.len, [g, ta - 0.8, g, tb - 0.8], 0, tile, lin(hex), [0, 1, 0, 1, 0, 1]);
    face(m, E, 0, E.len, [ta - 0.8, ta + 0.1, tb - 0.8, tb + 0.1], 0.2, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
  }
}

/**
 * Cuts a span of wall into rows of at most 3.2 m of cladding.
 * @param {!Array} zones
 * @param {number} z0
 * @param {number} z1
 */
function rows(zones, z0, z1) {
  const n = Math.max(1, Math.ceil((z1 - z0) / 3.2));
  for (let k = 0; k < n; k++) {
    zones.push([z0 + ((z1 - z0) * k) / n, z0 + ((z1 - z0) * (k + 1)) / n, 'clad']);
  }
}

/**
 * Where along an edge the roof's spans bend: the edge crosses a line v = c.
 * @param {!Object} E
 * @param {{F: !Object, vs: !Array<number>}} cuts
 * @return {!Array<number>} Distances along the edge, sorted.
 */
function bendsOn(E, cuts) {
  if (!cuts) {
    return [];
  }
  const va = local(cuts.F, ...E.A)[1];
  const vb = local(cuts.F, ...E.B)[1];
  const out = [];
  for (const c of cuts.vs) {
    if ((va - c) * (vb - c) < 0) {
      out.push(((c - va) / (vb - va)) * E.len);
    }
  }
  return out.sort((a, b) => a - b);
}

/**
 * Whether open ground lies before an edge: no other building 8 m out.
 * @param {!Object} E
 * @return {boolean}
 */
function openBefore(E) {
  for (const f of [0.3, 0.5, 0.7]) {
    const x = E.A[0] + E.d[0] * E.len * f + E.n[0] * 8;
    const y = E.A[1] + E.d[1] * E.len * f + E.n[1] * 8;
    if (MAP.buildings.some(b => pip(x, y, b.p))) {
      return false;
    }
  }
  return true;
}

/**
 * A roller gate set into a wall: the gate in its reveal, a lintel, its
 * number on a blue plate, a lamp, two yellow bollards.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s0
 * @param {number} s1
 * @param {number} base
 * @param {number} gh
 * @param {number} no
 * @param {function(!Array<number>, !Array<number>)} keepDoor
 * @return {number} The next number.
 */
function gateIn(p, E, s0, s1, base, gh, no, keepDoor) {
  const g0 = groundOf(E, s0) - 0.2;
  const g1 = groundOf(E, s1) - 0.2;
  const zt = base + gh;
  const deep = -0.3;
  face(p.main, E, s0, s1, [g0, zt, g1, zt], deep, 'gate', WHITE, [0, 1, 0, 1, 0, 1]);
  // the reveals and the lintel
  const conc = lin('#c8c2b6');
  for (const s of [s0, s1]) {
    const L = lightOf(E.d) * 0.8;
    const g = groundOf(E, s) - 0.2;
    poly(
      p.main,
      [wp(E, s, 0, g), wp(E, s, deep, g), wp(E, s, deep, zt), wp(E, s, 0, zt)],
      [uvIn('conc', 0, 0), uvIn('conc', 0.2, 0), uvIn('conc', 0.2, 1), uvIn('conc', 0, 1)],
      conc,
      L,
    );
  }
  poly(
    p.main,
    [wp(E, s0, 0, zt), wp(E, s1, 0, zt), wp(E, s1, deep, zt), wp(E, s0, deep, zt)],
    [uvIn('conc', 0, 0), uvIn('conc', 1, 0), uvIn('conc', 1, 0.2), uvIn('conc', 0, 0.2)],
    conc,
    0.6,
  );
  boxOn(p.main, E, (s0 + s1) / 2, (s1 - s0) / 2 + 0.3, 0.2, zt, zt + 0.45, 'conc', lin('#d4cec2'));
  // the number, above the lintel and off it
  const mid = (s0 + s1) / 2;
  const digits = String(no);
  const dw = 0.55;
  for (let k = 0; k < digits.length; k++) {
    const d = Number(digits[k]);
    const sc = mid + ((digits.length - 1) / 2 - k) * dw;
    face(p.detail, E, sc - dw / 2, sc + dw / 2, [zt + 0.6, zt + 1.15, zt + 0.6, zt + 1.15], 0.06, 'digits', WHITE, [
      d / 10,
      (d + 1) / 10,
      0,
      1,
      0,
      1,
    ]);
  }
  lamp(p.detail, wp(E, mid + (digits.length * dw) / 2 + 0.9, 0.05, zt + 1.1), E.n);
  for (const s of [s0 - 0.2, s1 + 0.2]) {
    const [x, , y] = wp(E, s, 0.9, 0);
    const g = groundAt(x, y);
    rod(p.detail, [x, g - 0.1, y], [x, g + 1.1, y], 0.22, 0.22, 6, 'hazard', WHITE);
    rod(p.detail, [x, g + 1.1, y], [x, g + 1.22, y], 0.22, 0.05, 6, 'iron', lin('#2a2a2a'));
  }
  keepDoor([E.A[0] + E.d[0] * mid, E.A[1] + E.d[1] * mid], E.n);
  return no + 1;
}

/**
 * A steel door in a wall: blue, a little roof of iron over it, a warning
 * plate beside it and a lamp.
 * @param {!Object} p
 * @param {!Object} E
 * @param {number} s Middle along the wall.
 * @param {number} base
 * @param {function(!Array<number>, !Array<number>)} keepDoor
 */
function wallDoor(p, E, s, base, keepDoor) {
  const g = groundOf(E, s);
  if (base - g > 0.6) {
    return;
  }
  face(p.main, E, s - 0.6, s + 0.6, [g - 0.1, g + 2.4, g - 0.1, g + 2.4], 0.04, 'door', WHITE, [0, 1, 0, 1, 0, 1]);
  boxOn(p.main, E, s, 0.9, 0.7, g + 2.55, g + 2.7, 'iron', lin(BLUE));
  face(p.detail, E, s + 0.9, s + 1.35, [g + 1.3, g + 1.75, g + 1.3, g + 1.75], 0.05, 'warn', WHITE, [0, 1, 0, 1, 0, 1]);
  face(p.detail, E, s + 0.9, s + 1.35, [g + 1.8, g + 2.25, g + 1.8, g + 2.25], 0.05, 'order', WHITE, [0, 1, 0, 1, 0, 1]);
  lamp(p.detail, wp(E, s, 0.05, g + 3.1), E.n);
  keepDoor([E.A[0] + E.d[0] * s, E.A[1] + E.d[1] * s], E.n);
}

/**
 * A lamp on an iron bracket, the goblin way: a brass hood and glowing glass.
 * @param {!Object} m
 * @param {!Array<number>} p At the wall.
 * @param {!Array<number>} n Outward map normal.
 */
export function lamp(m, p, n) {
  const q = [p[0] + n[0] * 0.8, p[1] - 0.1, p[2] + n[1] * 0.8];
  bar(m, [p[0], p[1] + 0.25, p[2]], [q[0], q[1] + 0.25, q[2]], 0.08, 'dark');
  bar(m, [p[0], p[1] - 0.2, p[2]], [p[0] + n[0] * 0.5, p[1] + 0.25, p[2] + n[1] * 0.5], 0.06, 'dark');
  rod(m, [q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 0.25, q[2]], 0.6, 0.16, 8, 'brass', WHITE);
  rod(m, [q[0], q[1] - 0.36, q[2]], [q[0], q[1] - 0.2, q[2]], 0.34, 0.4, 8, 'glow', lin('#ffd890'), GLOW);
}
