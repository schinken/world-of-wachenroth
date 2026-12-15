import * as THREE from 'three';
import {fileTrunk, groundAt} from '../../world.js';
import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, list, poly, quadT, rod, uvIn} from '../house-mesh.js';
import {TAU, bar, block, extent, flat, frame, groundRange, mapAt, sign} from '../village-kit.js';
import {angleOf, band, centre, edgeOf, face, facingEdge, groundOf, longestDir, outline, signOn, wp, xyOf} from './geometry.js';
import {BLUE, CONC, CREAM, IRON, YELLOW} from './palette.js';
import {stack} from './roofs.js';
import {farShell, lamp} from './walls.js';

/**
 * The mixing tower: a bay below where the mixers load, cream cladding
 * between blue iron corners, ribbons of windows, riveted bands, the KR over
 * RÖCKELEIN high up towards the village and the fields, a catwalk, a winch
 * house on the roof with the steaming stack and a red light, and a great
 * brass cog that turns on its east face.
 * @param {!Object} p
 * @param {!Object} b
 * @param {function(): number} r
 * @param {!Object} ctx
 */
export function tower(p, b, r, ctx) {
  const q = outline(b.p);
  const [, hi] = groundRange(q);
  const z = hi + b.h;
  const bay = hi + 4.6;
  const cream = lin(CREAM);
  farShell(p.inner, q, hi, () => z, CREAM, 'tclad');
  flat(p.inner, q, z - 0.15, 'gravel', '#a8a090', r, 12, 0.95);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    if (E.len < 0.5) {
      continue;
    }
    // the loading bay: the mixers drive in from north and south
    const open = Math.abs(E.n[1]) > 0.7 && E.len > 5;
    if (open) {
      face(
        p.main,
        E,
        0.4,
        E.len - 0.4,
        [groundOf(E, 0.4) - 0.2, bay, groundOf(E, E.len - 0.4) - 0.2, bay],
        -0.4,
        'gate',
        WHITE,
        [0, 1, 0, 1, 0, 1],
      );
      band(p.main, E, 0, E.len, bay - 0.7, bay, 0.05, 'hazard', WHITE, 2.2);
    } else {
      band(p.main, E, 0, E.len, hi - 0.3, bay, 0, 'plinth', lin(CONC), 4);
    }
    // the body in storeys: cladding, a ribbon every second storey
    let k = 0;
    for (let zz = bay; zz < z - 0.1; zz += 3.4, k++) {
      const top = Math.min(z, zz + 3.4);
      const n = Math.max(1, Math.round(E.len / 4.5));
      for (let c = 0; c < n; c++) {
        const a = (E.len * c) / n;
        const bb = (E.len * (c + 1)) / n;
        if (k % 2 === 1 && top - zz > 2) {
          face(p.main, E, a, bb, [zz, zz + 1.6, zz, zz + 1.6], 0, 'tclad', cream, [0, 1, 0, 0.36, 0, 0.36]);
          face(p.main, E, a, bb, [zz + 1.6, zz + 2.8, zz + 1.6, zz + 2.8], 0, 'ribbon', WHITE, [0, 1, 0, 1, 0, 1]);
          face(p.main, E, a, bb, [zz + 2.8, top, zz + 2.8, top], 0, 'tclad', cream, [0, 1, 0.6, 0.72, 0.6, 0.72]);
        } else {
          face(p.main, E, a, bb, [zz, top, zz, top], 0, 'tclad', cream, [0, 1, 0, (top - zz) / 7, 0, (top - zz) / 7]);
        }
      }
      band(p.detail, E, -0.1, E.len + 0.1, zz - 0.22, zz + 0.22, 0.1, 'ironBand', WHITE, 4);
    }
    face(p.main, E, -0.2, E.len + 0.45, [z - 1, z + 0.3, z - 1, z + 0.3], 0.45, 'fascia', WHITE, [0, 1, 0, 1, 0, 1]);
    band(p.main, E, 0, E.len, z - 0.2, z + 0.3, -0.25, 'ironBand', WHITE, 4);
  }
  for (const [x, y] of q) {
    bar(p.main, [x, hi - 0.3, y], [x, z + 0.3, y], 0.5, 'iron', lin(BLUE));
  }
  flat(p.main, q, z - 0.15, 'gravel', '#a8a090', r, 4, 0.95);
  const F = frame(...centre(q), longestDir(q));
  const [u0, v0, u1, v1] = extent(F, q);
  // the KR over RÖCKELEIN towards the village and the fields
  for (const toward of [
    [1440, 1150],
    [1491, 1320],
  ]) {
    const E = facingEdge(q, toward);
    const pw = Math.min(7.6, E.len + 0.4);
    signOn(p.main, E, E.len / 2, z - 4.4, pw, pw / 1.14, 'krWord');
    sign(p.inner, wp(E, E.len / 2, 0.5, z - 4.4), E.n, pw, pw / 1.14, 'krWord', 0.14);
  }
  // the catwalk round the top with a yellow rail
  const [cx, cy] = centre(q);
  const out = pt => {
    const dd = Math.hypot(pt[0] - cx, pt[1] - cy);
    return [pt[0] + ((pt[0] - cx) / dd) * 1.1, pt[1] + ((pt[1] - cy) / dd) * 1.1];
  };
  const zc = z - 8.2;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const [ax, ay] = out(A);
    const [bx, by] = out(B);
    quadT(p.main, [A[0], zc, A[1]], [B[0], zc, B[1]], [bx, zc, by], [ax, zc, ay], 'grate', WHITE, 0.9);
    bar(p.detail, [ax, zc + 1.1, ay], [bx, zc + 1.1, by], 0.08, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc + 0.55, ay], [bx, zc + 0.55, by], 0.06, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc, ay], [ax, zc + 1.1, ay], 0.08, 'iron', lin(YELLOW));
    bar(p.detail, [ax, zc - 0.1, ay], [A[0], zc - 0.9, A[1]], 0.1, 'iron', lin(IRON));
    // the roof rail
    bar(p.detail, [A[0], z + 1.3, A[1]], [B[0], z + 1.3, B[1]], 0.07, 'iron', lin(YELLOW));
    bar(p.detail, [A[0], z + 0.3, A[1]], [A[0], z + 1.3, A[1]], 0.07, 'iron', lin(YELLOW));
  }
  // the winch house on the roof, its stack and the red light
  const [wx, wy] = mapAt(F, (u0 + u1) / 2 + 0.6, (v0 + v1) / 2);
  block(p.main, wx, wy, z - 0.1, 2.2, 1.3, 1.8, angleOf(F), 'iron', lin('#b8bcc4'), 'iron');
  block(p.main, wx, wy, z + 2.5, 2.4, 0.15, 2.0, angleOf(F), 'iron', lin(BLUE), 'roofFc');
  const [sx, sy] = mapAt(F, u0 + 1.2, v0 + 1.2);
  stack(p, sx, sy, z - 0.1, 5);
  rod(p.main, [wx, z + 2.8, wy], [wx, z + 6.5, wy], 0.12, 0.06, 4, 'iron', lin(IRON));
  drum(p.main, [wx, z + 6.5, wy], 0.22, 0.22, 0.3, 6, 'glow', lin('#ff3020'), null);
  rod(p.main, [wx, z + 6.45, wy], [wx, z + 6.85, wy], 0.5, 0.5, 6, 'glow', lin('#ff3020'), GLOW);
  // floodlights on the corners
  for (const [x, y] of [q[0], q[Math.floor(q.length / 2)]]) {
    const [ox, oy] = out([x, y]);
    const g = [ox - x, oy - y];
    lamp(p.detail, [x, z - 1.3, y], [g[0] / 1.1, g[1] / 1.1]);
  }
  // the great cog on the east face, turning; a little one beside it
  const E = facingEdge(q, [1560, 1240]);
  const c = wp(E, 2.9, 0.55, hi + 8.6);
  cogMover(p, c, [E.n[0], 0, E.n[1]], 2.4, 0.35);
  const c2 = wp(E, 3.4, 0.5, hi + 12.3);
  cogMover(p, c2, [E.n[0], 0, E.n[1]], 1.25, -0.67);
  rod(p.main, wp(E, 2.9, 0, hi + 8.6), wp(E, 2.9, 0.5, hi + 8.6), 1.2, 1.2, 8, 'iron', lin(IRON));
  rod(p.main, wp(E, 3.4, 0, hi + 12.3), wp(E, 3.4, 0.45, hi + 12.3), 0.8, 0.8, 8, 'iron', lin(IRON));
  // gauges by the cog
  for (const [s, zz] of [
    [0.8, hi + 5.6],
    [1.6, hi + 5.6],
  ]) {
    face(p.detail, E, s - 0.35, s + 0.35, [zz - 0.35, zz + 0.35, zz - 0.35, zz + 0.35], 0.08, 'gauge', WHITE, [0, 1, 0, 1, 0, 1]);
  }
  // a steel stair zigzags up the east face to the catwalk
  stairs(p, E, 6.1, E.len - 0.3, hi, zc);
  // pipes up the north-east corner, flanged in brass, into the top storey
  for (const [s, t] of [
    [0.35, 0.34],
    [0.95, 0.26],
  ]) {
    const foot = wp(E, s, 0.35, hi - 0.2);
    const head = wp(E, s, 0.35, z - 2);
    rod(p.main, foot, head, t, t, 6, 'iron', lin('#8a8e96'));
    rod(p.main, head, wp(E, s, -0.1, z - 2), t, t, 6, 'iron', lin('#8a8e96'));
    for (let zz = hi + 1.5; zz < z - 2.5; zz += 3) {
      rod(p.detail, wp(E, s, 0.35, zz), wp(E, s, 0.35, zz + 0.16), t + 0.12, t + 0.12, 6, 'brass');
    }
  }
  // a hoist beam over the south edge, its chain and hook
  const S = facingEdge(q, [1491, 1320]);
  const hb0 = wp(S, S.len / 2, -2.5, z + 2.9);
  const hb1 = wp(S, S.len / 2, 2.2, z + 2.9);
  bar(p.main, hb0, hb1, 0.4, 'iron', lin(YELLOW));
  bar(p.main, wp(S, S.len / 2, -2.5, z), hb0, 0.3, 'iron', lin(IRON));
  rod(p.main, wp(S, S.len / 2, 1.9, z + 2.75), wp(S, S.len / 2, 1.9, z - 3.6), 0.07, 0.07, 3, 'dark');
  block(p.main, ...xyOf(wp(S, S.len / 2, 1.9, 0)), z - 4.1, 0.22, 0.25, 0.15, 0, 'hazard', WHITE, 'iron');
  rod(p.main, wp(S, S.len / 2, 1.9, z - 4.1), wp(S, S.len / 2, 1.9, z - 4.6), 0.14, 0.06, 6, 'brass');
  ctx.own(b, z + 3);
}

/**
 * A cog that turns: a brass wheel facing along an axis, built round its hub.
 * @param {!Object} p
 * @param {!Array<number>} c Hub, scene point.
 * @param {!Array<number>} axis Unit, the way it faces.
 * @param {number} rad
 * @param {number} speed Radians a second.
 */
function cogMover(p, c, axis, rad, speed) {
  const m = list();
  const ax = new THREE.Vector3(...axis);
  const s = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 1, 0)).normalize();
  const u = new THREE.Vector3().crossVectors(s, ax).normalize();
  const n = 20;
  const P = (a, rr, off) => [
    s.x * Math.cos(a) * rr + u.x * Math.sin(a) * rr + ax.x * off,
    s.y * Math.cos(a) * rr + u.y * Math.sin(a) * rr + ax.y * off,
    s.z * Math.cos(a) * rr + u.z * Math.sin(a) * rr + ax.z * off,
  ];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    // the face, mapped onto the painted cog
    poly(
      m,
      [P(0, 0, 0.2), P(a0, rad, 0.2), P(a1, rad, 0.2)],
      [
        uvIn('cog', 0.5, 0.5),
        uvIn('cog', 0.5 + Math.cos(a0) * 0.41, 0.5 + Math.sin(a0) * 0.41),
        uvIn('cog', 0.5 + Math.cos(a1) * 0.41, 0.5 + Math.sin(a1) * 0.41),
      ],
      WHITE,
      1,
    );
    // the rim and a tooth on every other step
    quadT(m, P(a0, rad, -0.2), P(a1, rad, -0.2), P(a1, rad, 0.2), P(a0, rad, 0.2), 'brass', WHITE, 0.8);
    if (k % 2 === 0) {
      const t0 = a0 + 0.05;
      const t1 = a1 - 0.05;
      const R = rad + 0.32;
      quadT(m, P(t0, R, 0.2), P(t1, R, 0.2), P(t1, rad, 0.2), P(t0, rad, 0.2), 'brass', WHITE, 1);
      quadT(m, P(t0, R, -0.2), P(t1, R, -0.2), P(t1, R, 0.2), P(t0, R, 0.2), 'brass', WHITE, 0.9);
      quadT(m, P(t0, rad, -0.2), P(t0, R, -0.2), P(t0, R, 0.2), P(t0, rad, 0.2), 'brass', WHITE, 0.7);
      quadT(m, P(t1, R, -0.2), P(t1, rad, -0.2), P(t1, rad, 0.2), P(t1, R, 0.2), 'brass', WHITE, 0.7);
    }
  }
  p.movers.push({kind: 'spin', m, at: c, axis: ax, speed});
}

/**
 * A steel stair against a wall, zigzagging up in flights of half a storey
 * between landings: grating treads, yellow rails, dark stringers and posts.
 * @param {!Object} p
 * @param {!Object} E The wall.
 * @param {number} s0 Where the flights start along it.
 * @param {number} s1 Where they turn.
 * @param {number} g The ground.
 * @param {number} top Where they end.
 */
function stairs(p, E, s0, s1, g, top) {
  const n = Math.max(1, Math.round((top - g) / 1.7));
  const rise = (top - g) / n;
  const yellow = lin(YELLOW);
  const dark = lin(IRON);
  const lw = 0.7;
  for (let k = 0; k < n; k++) {
    const up = k % 2 === 0;
    const a = up ? s0 + lw : s1 - lw;
    const b = up ? s1 - lw : s0 + lw;
    const za = g + k * rise;
    const zb = za + rise;
    // the flight, its treads as a sloping grating
    quadT(p.detail, wp(E, a, 0.35, za), wp(E, b, 0.35, zb), wp(E, b, 1.45, zb), wp(E, a, 1.45, za), 'grate', WHITE, 0.9);
    quadT(
      p.main,
      wp(E, a, 0.3, za - 0.15),
      wp(E, b, 0.3, zb - 0.15),
      wp(E, b, 1.5, zb - 0.15),
      wp(E, a, 1.5, za - 0.15),
      'iron',
      dark,
      0.6,
      [0, 0, 1, 0.2],
    );
    bar(p.main, wp(E, a, 1.5, za - 0.1), wp(E, b, 1.5, zb - 0.1), 0.1, 'iron', dark);
    bar(p.detail, wp(E, a, 1.5, za + 1), wp(E, b, 1.5, zb + 1), 0.07, 'iron', yellow);
    bar(p.detail, wp(E, a, 1.5, za + 0.5), wp(E, b, 1.5, zb + 0.5), 0.05, 'iron', yellow);
    // the landing at its head, on a post
    const land = up ? [s1 - lw, s1] : [s0, s0 + lw];
    quadT(p.main, wp(E, land[0], 0.3, zb), wp(E, land[1], 0.3, zb), wp(E, land[1], 1.5, zb), wp(E, land[0], 1.5, zb), 'grate', WHITE, 0.9);
    const ps = up ? s1 : s0;
    const [px, , py] = wp(E, ps, 1.5, 0);
    bar(p.main, [px, groundAt(px, py) - 0.2, py], [px, zb + 1.05, py], 0.12, 'iron', dark);
    bar(p.detail, wp(E, land[0], 1.5, zb + 1), wp(E, land[1], 1.5, zb + 1), 0.07, 'iron', yellow);
    bar(p.detail, wp(E, ps, 0.3, zb + 1), wp(E, ps, 1.5, zb + 1), 0.07, 'iron', yellow);
  }
  const [fx, , fy] = wp(E, (s0 + s1) / 2, 0.9, 0);
  fileTrunk(fx, fy, 1);
}

/**
 * The control cabin of the batching plant by the tower: windows all round,
 * a KR plate, an aerial.
 * @param {!Object} p
 * @param {!Object} b
 * @param {!Object} ctx
 */
export function cabin(p, b, ctx) {
  const q = outline(b.p);
  const [lo, hi] = groundRange(q);
  const z = hi + Math.max(2.8, b.h || 2.8);
  for (let i = 0; i < q.length; i++) {
    const E = edgeOf(q, i);
    band(p.main, E, 0, E.len, lo - 0.3, hi + 1.1, 0, 'plinth', lin(CONC), 3);
    band(p.main, E, 0, E.len, hi + 1.1, z - 0.5, 0, 'ribbon', WHITE, 2.2);
    face(p.main, E, -0.1, E.len + 0.3, [z - 0.5, z + 0.15, z - 0.5, z + 0.15], 0.3, 'fascia', WHITE, [0, 0.5, 0, 1, 0, 1]);
  }
  flat(p.main, q, z, 'iron', '#9a9ca2', () => 0.5, 3, 0.9);
  const E = facingEdge(q, [1470, 1245]);
  signOn(p.main, E, E.len / 2, z - 1.3, 1.2, 0.9, 'kr');
  const [cx, cy] = centre(q);
  rod(p.detail, [cx, z, cy], [cx, z + 3, cy], 0.06, 0.03, 4, 'iron', lin(IRON));
  ctx.own(b, z);
}
