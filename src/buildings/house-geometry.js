import {clamp, groundAt} from '../world.js';
import {clutter, doorway, landmark, trimmings} from './house-details.js';
import {TAU, WHITE, beam, box, curve, lin, norm2, pole, rod, spike} from './house-mesh.js';
import {at, roof, roofFrame, roofZ, slope} from './house-roofs.js';
import {otherAt, outline, roadDist, wallSegments} from './house-site.js';
import {HIDES, pick, styleOf} from './house-style.js';
import {plinth, walls} from './house-walls.js';
import {inset} from './interiors.js';

// ------------------------------------------------------------------ houses

/**
 * Builds one building into the lists.
 * @param {!Object} L
 * @param {!Object} b
 * @param {function(): number} r
 */
export function building(L, b, r) {
  let q = outline(b.p);
  if (q.length < 3) {
    return;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const [x, y] of q) {
    const g = groundAt(x, y);
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  const H = styleOf(b, r);
  H.d = L.up.d;
  // small things in the shade of the eaves cast no shadow of their own
  H.dn = L.up.n;
  H.lit = L.low.lit;
  H.far = L.far;
  H.vfar = L.vfar;
  H.cast = L.up.c;
  const base = hi + (b.k === 'o' ? 0 : 0.35);
  const top = Math.max(base + 2.4, hi + b.h);
  const n = b.k === 't' ? Math.round((top - base) / 3.5) : clamp(Math.round((top - base) / 3), 1, 4);
  const F = {base, n, sh: (top - base) / n};
  if (n < 2) {
    H.jetty = 0;
  }
  if (q.length > 8) {
    H.jetty = 0;
  }
  let R = roofFrame(b, q, top, r);
  if (b.k === 's') {
    // silos become round towers of white clay
    q = ellipse(R, 12);
    R = roofFrame(b, q, top, r);
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = R.rad * 1.4 + 1;
    R.o = 0.4;
    H.round = true;
    H.wins = 'w---';
    H.bayW = 1.2;
    H.bands = r() < 0.5;
  }
  if (b.k === 'd' && b.a < 22 && q.length <= 5 && r() < 0.25) {
    b.look = 'watch';
    watchtower(L, b, R, lo, r);
    return;
  }
  if (b.k === 'o' && b.a < 45 && q.length <= 6 && r() < 0.6) {
    // small open shelters become tents of pale hide, with a totem in front
    q = ellipse(R, 10);
    R = roofFrame(b, q, top, r);
    Object.assign(H, {hut: true, roof: 'hide', hides: pick([HIDES.w, HIDES.l, HIDES.w], r), tent: true});
    b.look = 'tent';
    H.hide = pick(H.hides, r);
    R.type = 'cone';
    R.o = 0.5;
    R.e = R.top = lo + 0.1;
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = clamp(R.rad * 2.4, 4, 9);
    b.top = R.e + R.rise + 1.5;
    roof(L.up.t, b, q, R, H, r);
    const [x, y] = q[(r() * q.length) | 0];
    const out = norm2(x - R.cx, y - R.cy);
    totem(H.d, x + out[0] * 1.6, y + out[1] * 1.6, r);
    return;
  }
  if (!b.enter && 'hdy'.includes(b.k) && b.a < 70 && q.length <= 6 && r() < 0.45) {
    q = hut(b, R, H, r);
    b.look = 'hut';
    R = roofFrame(b, q, top, r);
    R.type = 'cone';
    R.o = 0.8;
    R.e = top - 0.2;
    R.ru = (R.u1 - R.u0) / 2;
    R.rv = (R.v1 - R.v0) / 2;
    R.rad = Math.max(R.ru, R.rv);
    R.rise = clamp(R.rad * 1.6, 3, 7);
  }
  b.top = R.e + R.rise + 1.5;
  // the outline under the eaves, for keeping the camera out from under them
  b.eave = inset(q, -R.o).flat();
  // the street side: the long wall nearest a road
  let front = -1;
  let best = Infinity;
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (len < (b.enter ? 4 : H.hut ? 1 : 2.6)) {
      continue;
    }
    const nx = (B[1] - A[1]) / len;
    const ny = -(B[0] - A[0]) / len;
    const mx = (A[0] + B[0]) / 2 + nx * 4;
    const my = (A[1] + B[1]) / 2 + ny * 4;
    // a door must not open against the next building
    const shut = [1.2, 2.6].some(out => otherAt(b, (A[0] + B[0]) / 2 + nx * out, (A[1] + B[1]) / 2 + ny * out));
    const d = roadDist(mx, my) - len * 0.15 + (shut ? 1000 : 0);
    if (d < best) {
      best = d;
      front = i;
    }
  }
  if (b.k === 'o') {
    shelter(L, b, q, R, H, F);
  } else {
    walls(L, b, q, R, H, F, front, r);
    plinth(L.low.t, b, q, lo, base, H, b.enter ? b.door : null);
  }
  roof(L.up.t, b, q, R, H, r);
  doorway(L, b, H, F, r);
  trimmings(L, b, q, R, H, F, r);
  if (b.enter || b.k === 't' || b.k === 's' || b.k === 'c') {
    landmark(L, b, q, R, H, F, r);
  }
  if (b.k !== 'o' && !b.enter) {
    clutter(H.d, b, q, r);
  }
  if (b.enter) {
    b.walls = wallSegments(q, b.door);
    b.open = true;
    b.R = R;
    b.F = F;
    b.q = q;
  }
}

/**
 * Turns a small house into a round hut inside its outline: an ellipse of
 * clay or log walls for a cone of hides on crossed ribs.
 * @param {!Object} b
 * @param {!Object} R Its roof frame.
 * @param {!Object} H Its style, changed to a hut's.
 * @param {function(): number} r
 * @return {!Array<!Array<number>>} The new outline.
 */
function hut(b, R, H, r) {
  H.hut = true;
  H.ground = H.upper = H.gable = pick(['adobe', 'adobe', 'planks', 'logs'], r);
  H.roof = r() < 0.75 ? 'hide' : 'thatch';
  H.hides = pick([HIDES.r, HIDES.o, HIDES.l, HIDES.w, HIDES.d], r);
  H.hide = pick(H.hides, r);
  H.jetty = 0;
  H.bayW = 1.4;
  H.post = 'log';
  H.bands = false;
  H.wins = 'w--';
  return ellipse(R, 10);
}

/**
 * The ellipse inside the box of a roof frame, as an outline.
 * @param {!Object} R
 * @param {number} n Corners.
 * @return {!Array<!Array<number>>}
 */
function ellipse(R, n) {
  const ru = (R.u1 - R.u0) / 2;
  const rv = (R.v1 - R.v0) / 2;
  const q = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    q.push(at(R, R.um + Math.cos(a) * ru, R.vm + Math.sin(a) * rv, 0).filter((_, i) => i !== 1));
  }
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % n];
    area += ax * by - bx * ay;
  }
  return area < 0 ? q.reverse() : q;
}

/**
 * A watchtower on four thick stilts with cross braces and a ladder, a
 * platform with a spiked rim and a flared roof of red hide.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Object} R Roof frame of the outline.
 * @param {number} lo Lowest ground.
 * @param {function(): number} r
 */
function watchtower(L, b, R, lo, r) {
  const m = L.low.t;
  const hu = Math.max(1.4, (R.u1 - R.u0) / 2);
  const hv = Math.max(1.4, (R.v1 - R.v0) / 2);
  const deck = lo + 5.5 + r() * 1.5;
  const legs = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const foot = ([a, c]) => at(R, R.um + a * (hu + 0.3), R.vm + c * (hv + 0.3), 0);
  const head = ([a, c]) => at(R, R.um + a * hu * 0.85, R.vm + c * hv * 0.85, deck + 3);
  b.walls = [];
  for (const leg of legs) {
    const f = foot(leg);
    f[1] = groundAt(f[0], f[2]) - 0.3;
    pole(L.low.w, f, head(leg), 0.4, 'logRope');
    b.walls.push(f[0], f[2], f[0], f[2]);
  }
  // cross braces between the legs, two tiers
  for (let i = 0; i < 4; i++) {
    const a = legs[i];
    const c = legs[(i + 1) % 4];
    for (const [z0, z1] of [
      [lo + 0.6, deck - 0.3],
      [deck - 0.3, lo + 0.6],
    ]) {
      const pa = at(
        R,
        R.um + a[0] * (hu + 0.3 - 0.3 * ((z0 - lo) / (deck - lo))),
        R.vm + a[1] * (hv + 0.3 - 0.3 * ((z0 - lo) / (deck - lo))),
        z0,
      );
      const pc = at(
        R,
        R.um + c[0] * (hu + 0.3 - 0.3 * ((z1 - lo) / (deck - lo))),
        R.vm + c[1] * (hv + 0.3 - 0.3 * ((z1 - lo) / (deck - lo))),
        z1,
      );
      pole(m, pa, pc, 0.16, 'log');
    }
  }
  // the platform with a rim of stakes
  const ex = [R.ux * (hu + 0.7), 0, R.uy * (hu + 0.7)];
  const ez = [-R.uy * (hv + 0.7), 0, R.ux * (hv + 0.7)];
  const mid = at(R, R.um, R.vm, deck);
  box(L.low.w, mid, ex, [0, 0.15, 0], ez, 'floor', WHITE, 'floor');
  const rim = legs.map(([a, c]) => at(R, R.um + a * (hu + 0.6), R.vm + c * (hv + 0.6), deck + 0.15));
  for (let i = 0; i < 4; i++) {
    const a = rim[i];
    const c = rim[(i + 1) % 4];
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    beam(m, [a[0], deck + 0.9, a[2]], [c[0], deck + 0.9, c[2]], 0.14, 'woodDark');
    for (let s = 0; s < len; s += 0.45) {
      const p = [a[0] + ((c[0] - a[0]) * s) / len, deck, a[2] + ((c[2] - a[2]) * s) / len];
      const out = norm2(p[0] - mid[0], p[2] - mid[2]);
      const t = [p[0] + out[0] * 0.2, deck + 1.2 + ((s * 3.7) % 0.35), p[2] + out[1] * 0.2];
      // a sharpened stake, one long point
      const tip = [t[0] + out[0] * 0.06, t[1] + 0.3, t[2] + out[1] * 0.06];
      rod(m, p, tip, 0.14, 0, 4, 'wood');
    }
  }
  // a ladder up one side
  const la = foot([-1, -1]);
  const lb = foot([1, -1]);
  const lm = [(la[0] + lb[0]) / 2, 0, (la[2] + lb[2]) / 2];
  const out = norm2(lm[0] - mid[0], lm[2] - mid[2]);
  const side = norm2(lb[0] - la[0], lb[2] - la[2]);
  const g = groundAt(lm[0] + out[0] * 1.2, lm[2] + out[1] * 1.2);
  for (const s of [-0.3, 0.3]) {
    pole(
      L.low.d,
      [lm[0] + out[0] * 1.2 + side[0] * s, g - 0.2, lm[2] + out[1] * 1.2 + side[1] * s],
      [lm[0] + out[0] * 0.3 + side[0] * s, deck + 0.8, lm[2] + out[1] * 0.3 + side[1] * s],
      0.08,
      'wood',
    );
  }
  for (let z = g + 0.3; z < deck; z += 0.4) {
    const f = (z - g + 0.2) / (deck + 1 - g);
    const o = 1.2 - 0.9 * f;
    beam(
      L.low.d,
      [lm[0] + out[0] * o - side[0] * 0.3, z, lm[2] + out[1] * o - side[1] * 0.3],
      [lm[0] + out[0] * o + side[0] * 0.3, z, lm[2] + out[1] * o + side[1] * 0.3],
      0.06,
      'woodLight',
    );
  }
  // a flared roof of red hide on the legs
  const H = {roof: 'hide', hides: HIDES.r, hide: pick(HIDES.r, r), ribTile: 'log', d: L.low.d, far: L.far, vfar: L.vfar, horns: false};
  const eave = legs.map(([a, c]) => at(R, R.um + a * (hu + 1.4), R.vm + c * (hv + 1.4), deck + 2.7));
  const tip = at(R, R.um, R.vm, deck + 5.2);
  const knee = legs.map(([a, c]) => at(R, R.um + a * (hu * 0.5), R.vm + c * (hv * 0.5), deck + 4));
  for (let i = 0; i < 4; i++) {
    slope(m, eave[i], eave[(i + 1) % 4], knee[(i + 1) % 4], knee[i], H, r, true);
    slope(m, knee[i], knee[(i + 1) % 4], tip, tip, H, r, false);
  }
  spike(m, [tip[0], tip[1] - 0.3, tip[2]], [0, 1, 0], 1.6, 0.25);
  for (const e of eave) {
    curve(
      m,
      [e[0], e[1] - 0.1, e[2]],
      [e[0] + (e[0] - mid[0]) * 0.25, e[1] + 0.2, e[2] + (e[2] - mid[2]) * 0.25],
      [e[0] + (e[0] - mid[0]) * 0.2, e[1] + 1.1, e[2] + (e[2] - mid[2]) * 0.2],
      0.2,
      'bone',
      4,
    );
  }
  b.open = true;
  b.top = deck + 5;
}

/**
 * A carved totem pole: painted blocks with faces, wings and horns on top.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {function(): number} r
 */
function totem(m, x, y, r) {
  const g = groundAt(x, y) - 0.2;
  const a = r() * TAU;
  const d = [Math.cos(a), 0, Math.sin(a)];
  const n = [-Math.sin(a), 0, Math.cos(a)];
  const colours = ['#c84a2a', '#e8d8b0', '#3a8a8a', '#2a2020', '#d8a040'];
  let z = g;
  for (let k = 0; k < 4; k++) {
    const h = 0.6 + r() * 0.3;
    const w = 0.32 - k * 0.02;
    box(
      m,
      [x, z + h / 2, y],
      d.map(v => v * w),
      [0, h / 2, 0],
      n.map(v => v * w),
      'woodLight',
      lin(colours[(k + ((r() * 5) | 0)) % 5]),
      'woodLight',
    );
    // a face: eyes and a mouth in dark wood
    for (const s of [-1, 1]) {
      box(
        m,
        [x + d[0] * s * w * 0.45 + n[0] * w, z + h * 0.65, y + d[2] * s * w * 0.45 + n[2] * w],
        d.map(v => v * 0.07),
        [0, 0.05, 0],
        n.map(v => v * 0.04),
        'dark',
      );
    }
    box(
      m,
      [x + n[0] * w, z + h * 0.3, y + n[2] * w],
      d.map(v => v * w * 0.6),
      [0, 0.04, 0],
      n.map(v => v * 0.04),
      'dark',
    );
    z += h;
  }
  // spread wings and a pair of horns
  for (const s of [-1, 1]) {
    const root = [x + d[0] * s * 0.3, z - 0.3, y + d[2] * s * 0.3];
    const tip = [x + d[0] * s * 1.4, z + 0.3, y + d[2] * s * 1.4];
    box(
      m,
      [(root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2, (root[2] + tip[2]) / 2],
      [(tip[0] - root[0]) / 2, (tip[1] - root[1]) / 2, (tip[2] - root[2]) / 2],
      [0, 0.18, 0],
      n.map(v => v * 0.05),
      'woodLight',
      lin(colours[s > 0 ? 0 : 2]),
    );
    curve(
      m,
      [x + d[0] * s * 0.15, z, y + d[2] * s * 0.15],
      [x + d[0] * s * 0.7, z + 0.2, y + d[2] * s * 0.7],
      [x + d[0] * s * 0.5, z + 0.8, y + d[2] * s * 0.5],
      0.14,
      'bone',
      4,
    );
  }
}

/**
 * Adds the posts of an open shelter, and files them as what blocks.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 */
function shelter(L, b, q, R, H, F) {
  const posts = [];
  for (let i = 0; i < q.length; i++) {
    const A = q[i];
    const B = q[(i + 1) % q.length];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const k = Math.max(1, Math.round(len / 3.5));
    for (let j = 0; j < k; j++) {
      posts.push([A[0] + ((B[0] - A[0]) * j) / k, A[1] + ((B[1] - A[1]) * j) / k]);
    }
  }
  b.walls = [];
  for (const [x, y] of posts) {
    const g = groundAt(x, y);
    pole(L.low.w, [x, g - 0.3, y], [x, roofZ(R, x, y) + 0.1, y], 0.32, H.ribTile);
    b.walls.push(x, y, x, y);
  }
}
