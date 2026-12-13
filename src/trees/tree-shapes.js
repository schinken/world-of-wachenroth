/**
 * @fileoverview The shapes of trees, bushes and ground cover, one unit high:
 * twisted trunks with flared roots wrapped in painted bark, and crowns of
 * alpha-tested leaf cards whose normals bulge out like a ball so they shade
 * softly. Far away each plant becomes cards with baked pictures of it.
 */

import * as THREE from 'three';
import {atlasTexture, barkUV, cellUV, mipmapsOf, rng} from './tree-textures.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * An empty list of vertices to grow a shape in.
 * @return {!Object}
 */
function newShape() {
  return {pos: [], nor: [], uv: [], col: [], sway: [], face: [], idx: []};
}

/**
 * Adds a vertex and tells its number.
 * @param {!Object} m
 * @param {!THREE.Vector3} p
 * @param {!THREE.Vector3} n
 * @param {number} u
 * @param {number} v
 * @param {number} ao Light reaching it, 0..1.
 * @param {number} sway How much the wind moves it.
 * @param {!THREE.Vector3=} face The plane of a leaf card, to fade it out
 *     when seen edge-on; none for solid parts.
 * @return {number}
 */
function vert(m, p, n, u, v, ao, sway, face = ZERO) {
  m.face.push(face.x, face.y, face.z);
  m.pos.push(p.x, p.y, p.z);
  m.nor.push(n.x, n.y, n.z);
  m.uv.push(u, v);
  m.col.push(ao, ao, ao);
  m.sway.push(sway);
  return m.pos.length / 3 - 1;
}

/**
 * Turns a grown shape into a geometry.
 * @param {!Object} m
 * @return {!THREE.BufferGeometry}
 */
function geometryOf(m) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  geo.setAttribute('sway', new THREE.Float32BufferAttribute(m.sway, 1));
  geo.setAttribute('face', new THREE.Float32BufferAttribute(m.face, 3));
  geo.setIndex(m.idx);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * A tube of bark along a line of points: trunks, branches, roots and logs.
 * @param {!Object} m
 * @param {!Array<!THREE.Vector3>} pts
 * @param {!Array<number>} rads Radius at each point.
 * @param {!Object} o sides, bark, twist (per ring), lobes, lobeDepth,
 *     lobeRings, span (share of the bark strip used), v0 (where on the strip
 *     to start), ao0, ao1, sway0, sway1.
 */
function tube(m, pts, rads, o) {
  const [u0, b0, u1, b1] = barkUV(o.bark);
  const n = pts.length;
  let total = 0;
  for (let i = 1; i < n; i++) {
    total += pts[i].distanceTo(pts[i - 1]);
  }
  // repeat the strip round thick trunks so the bark keeps its proportions
  const mean = rads.reduce((a, b) => a + b, 0) / n;
  const reps = o.reps || Math.max(1, Math.round((TAU * mean * (o.span || 1) * 1024) / total / 128));
  const sides = Math.ceil(o.sides / reps) * reps;
  let len = 0;
  let side = null;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const t = pts[Math.min(i + 1, n - 1)]
      .clone()
      .sub(pts[Math.max(i - 1, 0)])
      .normalize();
    // carry the frame along the line so the bark does not spin
    side = side
      ? side.sub(t.clone().multiplyScalar(side.dot(t))).normalize()
      : new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.9 ? v3(1, 0, 0) : UP).normalize();
    const bin = new THREE.Vector3().crossVectors(t, side);
    if (i) {
      len += p.distanceTo(pts[i - 1]);
    }
    const f = len / total;
    const v = b0 + (b1 - b0) * ((o.v0 || 0) + f * (o.span || 1));
    const ring = [];
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * TAU + (o.twist || 0) * i;
      const dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(bin, Math.sin(a));
      let rad = rads[i];
      if (o.lobes && i < o.lobeRings) {
        const k = 1 - i / o.lobeRings;
        rad *= 1 + o.lobeDepth * k * k * Math.max(0, Math.cos(a * o.lobes)) ** 2;
      }
      const ao = (o.ao0 ?? 0.55) + ((o.ao1 ?? 1) - (o.ao0 ?? 0.55)) * f;
      const sway = (o.sway0 || 0) + ((o.sway1 || 0) - (o.sway0 || 0)) * f;
      const at = p.clone().addScaledVector(dir, rad);
      const u = (s * reps) / sides;
      const whole = Math.floor(u + 1e-6);
      const right = vert(m, at, dir, s === sides ? u1 : u0 + (u1 - u0) * (u - whole), v, ao, sway);
      // where the strip starts over, the quad before needs its own corner
      const seam = s > 0 && s < sides && Math.abs(u - whole) < 1e-6;
      const left = seam ? vert(m, at, dir, u1, v, ao, sway) : right;
      ring.push([left, right]);
    }
    rings.push(ring);
  }
  for (let i = 1; i < n; i++) {
    for (let s = 0; s < sides; s++) {
      const a = rings[i - 1][s][1];
      const b = rings[i - 1][s + 1][0];
      const c = rings[i][s][1];
      const d = rings[i][s + 1][0];
      m.idx.push(a, b, d, a, d, c);
    }
  }
}

/**
 * A strip of leaf cards along a spine; two spine points make one plain card.
 * The picture's bottom sits at the first point.
 * @param {!Object} m
 * @param {!Array<!THREE.Vector3>} spine
 * @param {!THREE.Vector3} half Half the width, sideways.
 * @param {string} cell
 * @param {!Object} o center (normals point away from it), normal (a fixed
 *     normal instead), lift (adds to the normal upwards), ao (light at the
 *     bottom and top, by height y0..y1), sway (bottom, top), flip.
 */
function ribbon(m, spine, half, cell, o) {
  const [u0, v0, u1, v1] = cellUV(cell);
  const [ua, ub] = o.flip ? [u1, u0] : [u0, u1];
  const n = spine.length;
  const rows = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const along = spine[Math.min(i + 1, n - 1)].clone().sub(spine[Math.max(i - 1, 0)]);
    const face = o.solid ? ZERO : new THREE.Vector3().crossVectors(along, half).normalize();
    const row = [];
    for (const [k, u] of [
      [-1, ua],
      [1, ub],
    ]) {
      const p = spine[i].clone().addScaledVector(half, k * (o.widths ? o.widths[i] : 1));
      let nor;
      if (o.normal) {
        nor = o.normal.clone();
      } else {
        nor = p.clone().sub(o.center).normalize();
      }
      nor.addScaledVector(UP, o.lift || 0).normalize();
      const [a0, a1, y0, y1] = o.ao || [0.6, 1, 0, 1];
      const ao = a0 + (a1 - a0) * Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0)));
      const [s0, s1] = o.sway || [1, 1];
      row.push(vert(m, p, nor, u, v0 + (v1 - v0) * f, ao, s0 + (s1 - s0) * f, face));
    }
    rows.push(row);
  }
  for (let i = 1; i < n; i++) {
    const [a, b] = rows[i - 1];
    const [c, d] = rows[i];
    m.idx.push(a, b, d, a, d, c);
  }
}

/**
 * A square leaf card around a centre, turned to face a direction.
 * @param {!Object} m
 * @param {!THREE.Vector3} c
 * @param {!THREE.Vector3} facing
 * @param {number} size Half the side.
 * @param {number} spin Turn within its plane.
 * @param {string} cell
 * @param {!Object} o As for ribbon, and aspect (height against width).
 */
function card(m, c, facing, size, spin, cell, o) {
  const f = facing.clone().normalize();
  // keep the painted light on top: the card's up is the world's up, flattened
  let up = UP.clone().addScaledVector(f, -f.dot(UP));
  if (up.lengthSq() < 1e-4) {
    up = v3(0, 0, 1);
  }
  up.normalize();
  const side = new THREE.Vector3().crossVectors(up, f).normalize();
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const u = up
    .clone()
    .multiplyScalar(cs)
    .addScaledVector(side, sn)
    .multiplyScalar(size * (o.aspect || 1));
  const s = side.clone().multiplyScalar(cs).addScaledVector(up, -sn).multiplyScalar(size);
  ribbon(m, [c.clone().sub(u), c.clone().add(u)], s, cell, o);
}

/**
 * Points spread evenly over a ball (a Fibonacci spiral), a little shaken.
 * @param {number} n
 * @param {function(): number} r
 * @return {!Array<!THREE.Vector3>}
 */
function ballPoints(n, r) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const rad = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + r() * 0.5;
    out.push(v3(Math.cos(a) * rad, y, Math.sin(a) * rad));
  }
  return out;
}

/**
 * A clump of leaf cards on the skin of a ball.
 * @param {!Object} m
 * @param {!THREE.Vector3} c Centre of the clump.
 * @param {number} rad
 * @param {number} cards
 * @param {string} cell
 * @param {!THREE.Vector3} crown Centre of the whole crown, for the normals.
 * @param {!Array<number>} ao
 * @param {function(): number} r
 * @param {number=} squash Height of the ball against its width.
 */
function clump(m, c, rad, cards, cell, crown, ao, r, squash = 0.85) {
  for (const d of ballPoints(cards, r)) {
    const at = c.clone().add(v3(d.x * rad * 0.6, d.y * rad * 0.5 * squash, d.z * rad * 0.6));
    const facing = d.clone().add(v3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5));
    card(m, at, facing, rad * (0.7 + r() * 0.2), (r() - 0.5) * 1.2, cell, {center: crown, lift: 1.1, ao, sway: [1, 1]});
  }
}

/**
 * A broadleaf tree, oak or lime, as in the old forests: a short, fat,
 * leaning trunk on flared roots that splits low into thick limbs, under a
 * wide, ragged crown of a few big leaf masses.
 * @param {string} cell Leaves.
 * @param {number} seed
 * @param {number=} tall Above 1 the crown grows taller and narrower.
 * @return {!THREE.BufferGeometry}
 */
function broadleaf(cell, seed, tall = 1) {
  const r = rng(seed);
  const m = newShape();
  const fork = 0.26 + r() * 0.06;
  const lean = v3(r() - 0.5, 0, r() - 0.5)
    .normalize()
    .multiplyScalar(0.06);
  const trunk = [];
  const rads = [];
  const rings = 3;
  for (let i = 0; i < rings; i++) {
    const f = i / (rings - 1);
    trunk.push(v3(lean.x * f + Math.sin(f * 4 + seed) * 0.01, -0.06 + f * (fork + 0.06), lean.z * f + Math.cos(f * 3 + seed) * 0.01));
    rads.push(0.068 * (1.3 - f * 0.4));
  }
  tube(m, trunk, rads, {
    sides: 8,
    reps: 2,
    bark: 'oak',
    twist: 0.25,
    lobes: 4,
    lobeDepth: 1.4,
    lobeRings: 2,
    ao0: 0.65,
    ao1: 0.9,
    span: 0.6,
    sway1: 0.03,
  });
  const base = trunk[rings - 1];
  roots(m, trunk[1].clone().multiplyScalar(0.4), rads[0], 5, 'oak', r);
  const crown = v3(lean.x * 2, 0.64 * tall, lean.z * 2);
  const ao = [0.6, 1.08, crown.y - 0.3 * tall, crown.y + 0.32 * tall];
  // round the trunk off between the limbs
  tube(m, [base, base.clone().add(v3(0, 0.12, 0))], [rads[rings - 1], rads[rings - 1] * 0.25], {
    sides: 5,
    bark: 'oak',
    v0: 0.6,
    span: 0.06,
    ao0: 0.9,
    ao1: 0.7,
  });
  // thick limbs fork from the trunk and each carries a leaf mass
  const limbs = 4;
  const ends = [];
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + r() * 0.9;
    const d = 0.26 + r() * 0.1;
    ends.push(v3(crown.x + Math.cos(a) * d, (0.48 + r() * 0.16) * tall, crown.z + Math.sin(a) * d));
  }
  for (const e of ends) {
    const s = trunk[1].clone().lerp(base, 0.5);
    const mid = base
      .clone()
      .lerp(e, 0.4)
      .add(v3(0, 0.04, 0));
    tube(m, [s, base.clone().lerp(e, 0.1), mid, e], [rads[1] * 0.7, rads[2] * 0.78, 0.034, 0.005], {
      sides: 5,
      bark: 'oak',
      v0: 0.3,
      span: 0.5,
      ao0: 0.82,
      ao1: 0.75,
      sway0: 0.03,
      sway1: 0.3,
    });
  }
  clump(m, crown.clone().add(v3(0, 0.12 * tall, 0)), 0.32, 10, cell, crown, ao, r, tall);
  for (const e of ends) {
    clump(m, e.clone().add(v3(0, 0.04, 0)), 0.25 + r() * 0.08, 7, cell, crown, ao, r, tall);
  }
  return geometryOf(m);
}

/**
 * Roots that grip the ground round a trunk: each leaves the trunk a little
 * above the ground, arches out and dives in. Three-sided, the flat side
 * down.
 * @param {!Object} m
 * @param {!THREE.Vector3} from Where on the trunk they start.
 * @param {number} rad Trunk radius at the ground.
 * @param {number} n
 * @param {string} bark
 * @param {function(): number} r
 */
function roots(m, from, rad, n, bark, r) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const reach = rad * (2.2 + r() * 1.2);
    const pts = [
      v3(from.x, from.y * 1.6, from.z).addScaledVector(out, rad * 0.5),
      v3(from.x, from.y * 0.4, from.z).addScaledVector(out, rad * 1.1),
      v3(from.x, -0.04, from.z).addScaledVector(out, reach),
    ];
    tube(m, pts, [rad * 0.45, rad * 0.3, rad * 0.06], {sides: 3, reps: 1, bark, v0: r() * 0.4, span: 0.2, ao0: 0.62, ao1: 0.75});
  }
}

/**
 * A fir: a straight red trunk carrying tiers of drooping boughs, long below
 * and short at the top.
 * @param {number} seed
 * @param {number=} slim Under 1 the boughs are shorter.
 * @return {!THREE.BufferGeometry}
 */
function fir(seed, slim = 1) {
  const r = rng(seed);
  const m = newShape();
  tube(m, [v3(0, -0.05, 0), v3(0, 0.3, 0), v3(0, 0.97, 0)], [0.045, 0.032, 0.006], {
    sides: 6,
    reps: 1,
    bark: 'pine',
    lobes: 3,
    lobeDepth: 0.9,
    lobeRings: 1,
    ao0: 0.45,
    ao1: 0.9,
  });
  roots(m, v3(0, 0.05, 0), 0.055, 4, 'pine', r);
  const tiers = 6;
  const around = 7;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 0.26 + t * 0.66;
    const R = (0.42 * (1 - t) + 0.1) * slim * (0.9 + r() * 0.2);
    const ao = [0.55 + t * 0.25, 1.05, y - R, y + 0.02];
    for (let k = 0; k < around; k++) {
      const a = ((k + (i % 2) * 0.5) / around) * TAU + (r() - 0.5) * 0.5;
      const out = v3(Math.cos(a), 0, Math.sin(a));
      const side = v3(-out.z, 0, out.x);
      // out a little upwards, then hanging down at the tip
      const lift = 0.1 + r() * 0.08;
      const p0 = v3(0, y, 0);
      const p1 = v3(0, y + R * lift, 0).addScaledVector(out, R * 0.5);
      const p2 = v3(0, y - R * (0.38 + r() * 0.12), 0).addScaledVector(out, R);
      // the bough is a little tilted, so its top faces the sky
      const half = side
        .clone()
        .multiplyScalar(R * 0.68)
        .add(v3(0, -R * 0.08, 0));
      ribbon(m, [p0, p1, p2], half, 'fir', {
        normal: out.clone().multiplyScalar(0.6),
        lift: 0.9,
        ao,
        sway: [0.05, 0.6],
        widths: [0.45, 1, 0.9],
      });
    }
  }
  return geometryOf(m);
}

/**
 * A steppe tree of the dry plains: a twisting trunk forking into limbs that
 * reach out sideways, carrying flat, layered umbrellas of leaves.
 * @param {string} cell
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function steppe(cell, seed) {
  const r = rng(seed);
  const m = newShape();
  const bend = v3(r() - 0.5, 0, r() - 0.5)
    .normalize()
    .multiplyScalar(0.12);
  const fork = v3(bend.x, 0.36, bend.z);
  tube(m, [v3(0, -0.05, 0), v3(bend.x * 0.1, 0.1, bend.z * 0.1), v3(bend.x * 0.6, 0.24, bend.z * 0.6), fork], [0.065, 0.045, 0.04, 0.034], {
    sides: 6,
    reps: 1,
    bark: 'pale',
    twist: 0.35,
    lobes: 3,
    lobeDepth: 1.5,
    lobeRings: 2,
    ao0: 0.55,
    ao1: 0.85,
  });
  // three umbrellas at different heights
  const roofs = [];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.7;
    const d = i === 0 ? 0.08 : 0.26 + r() * 0.1;
    roofs.push([
      v3(fork.x + Math.cos(a) * d, i === 0 ? 0.82 : 0.62 + r() * 0.1, fork.z + Math.sin(a) * d),
      i === 0 ? 0.34 : 0.27 + r() * 0.06,
    ]);
  }
  for (const [c] of roofs) {
    const mid = fork
      .clone()
      .lerp(c, 0.5)
      .add(v3(0, -0.02, 0));
    tube(m, [fork.clone().add(v3(0, -0.06, 0)), mid, c.clone().add(v3(0, -0.03, 0))], [0.03, 0.02, 0.008], {
      sides: 4,
      bark: 'pale',
      twist: 0.3,
      v0: 0.2,
      span: 0.4,
      ao0: 0.7,
      ao1: 0.75,
      sway1: 0.3,
    });
  }
  for (const [c, R] of roofs) {
    const ao = [0.5, 1.05, c.y - 0.08, c.y + 0.04];
    const tops = 2;
    for (let i = 0; i < tops; i++) {
      const a = (i / tops) * TAU + r();
      const at = c.clone().add(v3(Math.cos(a) * R * 0.2, 0.02, Math.sin(a) * R * 0.2));
      card(m, at, v3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), R * 0.85, r() * TAU, cell, {
        normal: UP,
        lift: 0,
        ao: [1, 1, 0, 1],
        sway: [1, 1],
        aspect: 2,
      });
    }
    // a ragged rim hanging all round, so the umbrella reads from the side
    const rim = 6;
    for (let k = 0; k < rim; k++) {
      const b = (k / rim) * TAU + r() * 0.4;
      const out = v3(Math.cos(b), 0, Math.sin(b));
      const half = v3(-out.z, 0, out.x).multiplyScalar(R * 0.7);
      const inner = c
        .clone()
        .addScaledVector(out, R * 0.3)
        .add(v3(0, 0.09, 0));
      const outer = c
        .clone()
        .addScaledVector(out, R * (1 + r() * 0.15))
        .add(v3(0, -0.09, 0));
      ribbon(m, [outer, inner], half, cell, {normal: out.clone().multiplyScalar(0.5), lift: 0.9, ao, sway: [1, 1]});
    }
  }
  return geometryOf(m);
}

/**
 * A dead, gnarled tree: a grey, twisted trunk tapering into bare limbs that
 * fork twice and end in points.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function dead(seed) {
  const r = rng(seed);
  const m = newShape();
  /**
   * Grows one limb and, unless it is the last, two more from its end.
   * @param {!THREE.Vector3} from
   * @param {!THREE.Vector3} dir
   * @param {number} len
   * @param {number} rad
   * @param {number} depth
   */
  function limb(from, dir, len, rad, depth) {
    const bend = v3(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(len * 0.35);
    const mid = from
      .clone()
      .addScaledVector(dir, len * 0.5)
      .add(bend);
    const end = from.clone().addScaledVector(dir, len).add(bend.clone().multiplyScalar(0.5));
    const last = depth >= 2;
    // the twigs at the ends are straight
    const pts = last ? [from, end] : [from, mid, end];
    const rads = last ? [rad, rad * 0.08] : [rad, rad * 0.75, rad * 0.55];
    tube(m, pts, rads, {
      sides: [5, 4, 3][depth],
      reps: 1,
      bark: 'pale',
      twist: 0.3,
      v0: r() * 0.5,
      span: len * 1.2,
      ao0: 0.7,
      ao1: 0.95,
      sway0: depth * 0.05,
      sway1: depth * 0.1,
    });
    if (last) {
      return;
    }
    for (const s of [-1, 1]) {
      const d = dir
        .clone()
        .applyAxisAngle(UP, s * (0.6 + r() * 0.6))
        .add(v3(0, 0.1 + r() * 0.2, 0));
      d.addScaledVector(dir.clone().cross(UP).normalize(), s * 0.4).normalize();
      limb(end, d, len * (0.55 + r() * 0.15), rad * 0.55, depth + 1);
    }
  }
  const lean = v3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.15);
  const trunk = [];
  const rads = [];
  for (let i = 0; i < 3; i++) {
    const f = i / 2;
    trunk.push(v3(lean.x * f + Math.sin(f * 4 + seed) * 0.03, -0.05 + f * 0.5, lean.z * f + Math.cos(f * 3 + seed) * 0.03));
    rads.push(0.055 * (1.25 - f * 0.55));
  }
  tube(m, trunk, rads, {sides: 6, reps: 1, bark: 'pale', twist: 0.5, lobes: 3, lobeDepth: 1.4, lobeRings: 1, ao0: 0.55, ao1: 0.9});
  roots(m, trunk[1].clone().multiplyScalar(0.3), rads[0], 4, 'pale', r);
  const top = trunk[2];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.7;
    const dir = v3(Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1).normalize();
    limb(top.clone().add(v3(0, -0.04, 0)), dir, 0.24 + r() * 0.06, rads[2] * 0.75, 0);
  }
  return geometryOf(m);
}

/**
 * A round bush of leaf cards, one unit high.
 * @param {string} cell
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function bush(cell, seed) {
  const r = rng(seed);
  const m = newShape();
  const c = v3(0, 0.48, 0);
  for (const d of ballPoints(13, r)) {
    if (d.y < -0.6) {
      continue;
    }
    const at = c.clone().add(v3(d.x * 0.3, d.y * 0.24, d.z * 0.3));
    card(m, at, d.clone().add(v3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.5)), 0.3, (r() - 0.5) * 1.2, cell, {
      center: v3(0, 0.25, 0),
      lift: 0.4,
      ao: [0.5, 1.05, 0.1, 0.9],
      sway: [0.2, 0.4],
    });
  }
  return geometryOf(m);
}

/**
 * A jungle plant: big paddle leaves arching out of the ground.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function jungle(seed) {
  const r = rng(seed);
  const m = newShape();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.6;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const tall = i % 2 ? 0.8 : 0.55;
    const reach = 0.55 + r() * 0.3;
    const at = (f, h) =>
      out
        .clone()
        .multiplyScalar(reach * f)
        .add(v3(0, tall * h, 0));
    const spine = [at(0.05, 0.25), at(0.35, 0.85), at(0.7, 1), at(1, 0.7)];
    // a bare stalk up to the leaf
    tube(m, [v3(0, 0, 0), spine[0]], [0.012, 0.01], {sides: 3, reps: 1, bark: 'pale', span: 0.1, ao0: 0.5, ao1: 0.7});
    // the leaf faces up and out, a little cupped
    ribbon(m, spine, v3(-out.z, 0, out.x).multiplyScalar(0.2), 'bigleaf', {
      normal: out.clone().multiplyScalar(0.4),
      lift: 1,
      ao: [0.45, 1.05, 0, 0.9],
      sway: [0, 0.6],
      widths: [0.1, 0.9, 1, 0.45],
    });
  }
  return geometryOf(m);
}

/**
 * A fern: arching fronds round a centre.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function fern(seed) {
  const r = rng(seed);
  const m = newShape();
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const lift = 0.7 + r() * 0.4;
    const spine = [
      v3(0, 0, 0),
      out
        .clone()
        .multiplyScalar(0.45)
        .add(v3(0, 0.45 * lift, 0)),
      out
        .clone()
        .multiplyScalar(0.9)
        .add(v3(0, 0.22 * lift, 0)),
    ];
    ribbon(m, spine, v3(-out.z, 0, out.x).multiplyScalar(0.24), 'fern', {
      normal: v3(0, 1, 0),
      lift: 0,
      ao: [0.45, 1.05, 0, 0.5],
      sway: [0, 0.5],
      widths: [0.6, 1, 0.7],
    });
  }
  return geometryOf(m);
}

/**
 * A flat disc of a picture, for the cut top of a stump or log.
 * @param {!Object} m
 * @param {!THREE.Vector3} c
 * @param {!THREE.Vector3} n Which way it faces.
 * @param {number} rad
 * @param {number} sides
 * @param {string} cell
 */
function disc(m, c, n, rad, sides, cell) {
  const [u0, v0, u1, v1] = cellUV(cell);
  const side = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : UP).normalize();
  const bin = new THREE.Vector3().crossVectors(n, side);
  const mid = vert(m, c, n, (u0 + u1) / 2, (v0 + v1) / 2, 1, 0);
  const ring = [];
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const p = c
      .clone()
      .addScaledVector(side, Math.cos(a) * rad)
      .addScaledVector(bin, Math.sin(a) * rad);
    ring.push(vert(m, p, n, u0 + (u1 - u0) * (0.5 + Math.cos(a) * 0.5), v0 + (v1 - v0) * (0.5 + Math.sin(a) * 0.5), 0.9, 0));
  }
  for (let s = 0; s < sides; s++) {
    m.idx.push(mid, ring[s], ring[(s + 1) % sides]);
  }
}

/**
 * A sharpened point on top of a log: a cone of cut wood.
 * @param {!Object} m
 * @param {!THREE.Vector3} base
 * @param {number} rad
 * @param {number} h
 * @param {number} sides
 * @param {!THREE.Vector3} tilt Where the point leans to.
 */
function point(m, base, rad, h, sides, tilt) {
  const [u0, v0, u1, v1] = cellUV('wood');
  const tip = base.clone().add(v3(tilt.x, h, tilt.z));
  for (let s = 0; s < sides; s++) {
    const a0 = (s / sides) * TAU;
    const a1 = ((s + 1) / sides) * TAU;
    const p0 = base.clone().add(v3(Math.cos(a0) * rad, 0, Math.sin(a0) * rad));
    const p1 = base.clone().add(v3(Math.cos(a1) * rad, 0, Math.sin(a1) * rad));
    const n = v3(Math.cos((a0 + a1) / 2), 0.6, Math.sin((a0 + a1) / 2)).normalize();
    const um = u0 + (u1 - u0) * (s % 2 ? 0.25 : 0.75);
    m.idx.push(
      vert(m, p0, n, u0 + (u1 - u0) * 0.1, v0, 0.85, 0),
      vert(m, p1, n, u1 - (u1 - u0) * 0.1, v0, 0.85, 0),
      vert(m, tip, n, um, v1, 1, 0),
    );
  }
}

/**
 * A palm: a long trunk curving over, ringed bark and big hanging fronds.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function palm(seed) {
  const r = rng(seed);
  const m = newShape();
  const pts = [];
  const rads = [];
  const n = 5;
  const lean = 0.25 + r() * 0.15;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(lean * f * f, -0.04 + f * 0.86, 0));
    rads.push(0.035 * (1.25 - f * 0.45));
  }
  tube(m, pts, rads, {sides: 5, reps: 1, bark: 'palm', ao0: 0.6, ao1: 0.9, sway1: 0.15});
  const top = pts[n - 1];
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + r() * 0.4;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    // the young fronds stand up, the old ones hang low
    const up = i % 3 === 0 ? 0.16 : 0.04 + r() * 0.08;
    const len = 0.42 + r() * 0.14;
    const at = (f, h) =>
      top
        .clone()
        .addScaledVector(out, len * f)
        .add(v3(0, h, 0));
    ribbon(m, [top.clone(), at(0.35, up), at(0.75, up * 0.4), at(1, -0.24)], v3(-out.z, 0, out.x).multiplyScalar(0.18), 'palm', {
      normal: out.clone().multiplyScalar(0.4),
      lift: 1,
      ao: [0.6, 1.05, top.y - 0.15, top.y + 0.1],
      sway: [0.2, 1],
      widths: [0.3, 0.95, 0.85, 0.45],
    });
  }
  return geometryOf(m);
}

/**
 * A giant bramble: thick thorny vines curling up out of the ground.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function bramble(seed) {
  const r = rng(seed);
  const m = newShape();
  const vines = 6;
  for (let i = 0; i < vines; i++) {
    const a = (i / vines) * TAU + r() * 0.8;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    const reach = 0.25 + r() * 0.25;
    const tall = 0.6 + r() * 0.4;
    // up and out, then curling back over like a hook
    const hook = [
      [0, 0],
      [0.12, 0.35],
      [0.22, 0.7],
      [0.42, 0.95],
      [0.66, 0.92],
      [0.76, 0.72],
      [0.68, 0.56],
      [0.56, 0.62],
    ];
    const curve = new THREE.CatmullRomCurve3(
      hook.map(([o, u], k) =>
        out
          .clone()
          .multiplyScalar(0.12 + o * reach * 1.4)
          .add(v3(0, u * tall, 0))
          .addScaledVector(side, Math.sin(k + i) * 0.05),
      ),
    );
    const n = 8;
    const pts = curve.getPoints(n - 1);
    const rads = pts.map((p, k) => 0.065 * (1 - (k / (n - 1)) * 0.88));
    tube(m, pts, rads, {sides: 4, reps: 1, bark: 'pale', twist: 0.4, ao0: 0.5, ao1: 0.9, v0: r() * 0.3, span: 0.6});
    for (let k = 1; k < n - 1; k += 2) {
      const facing = out.clone().applyAxisAngle(UP, k * 1.3);
      card(m, pts[k], facing, 0.13, k * 0.9, 'thorn', {center: v3(0, 0, 0), lift: 0.4, ao: [0.8, 1, 0, 1], sway: [0, 0]});
    }
  }
  return geometryOf(m);
}

/**
 * A tree stump with roots and a cut top.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function stump(seed) {
  const m = newShape();
  tube(m, [v3(0, -0.1, 0), v3(0, 0.2, 0), v3(0.02, 0.5, 0)], [0.36, 0.3, 0.28], {
    sides: 8,
    reps: 2,
    bark: 'oak',
    twist: 0.2,
    lobes: 4,
    lobeDepth: 1.1,
    lobeRings: 2,
    ao0: 0.5,
    ao1: 0.95,
    span: 0.3,
  });
  disc(m, v3(0.02, 0.5, 0), v3(0.15, 1, 0).normalize(), 0.28, 8, 'wood');
  return geometryOf(m);
}

/**
 * A fallen log, one unit long, lying along x.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function fallen(seed) {
  const m = newShape();
  const n = 3;
  const pts = [];
  const rads = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(f - 0.5, 0.06 + Math.sin(f * Math.PI) * 0.015, Math.sin(f * 4 + seed) * 0.02));
    rads.push(0.085 * (1.1 - f * 0.25));
  }
  tube(m, pts, rads, {sides: 6, bark: 'oak', twist: 0.1, ao0: 0.7, ao1: 0.8});
  disc(m, pts[0], v3(-1, 0, 0), rads[0] * 0.95, 6, 'wood');
  disc(m, pts[n - 1], v3(1, 0, 0), rads[n - 1] * 0.95, 6, 'wood');
  // a broken-off limb
  tube(m, [pts[1].clone().add(v3(0, 0.05, 0)), pts[1].clone().add(v3(0.1, 0.2, 0.06))], [0.03, 0.01], {
    sides: 3,
    reps: 1,
    bark: 'oak',
    span: 0.2,
  });
  return geometryOf(m);
}

/**
 * Crossed cards of one picture standing on the ground.
 * @param {string} cell
 * @param {number} cards
 * @param {number} sway Of the top.
 * @return {!THREE.BufferGeometry}
 */
function crossed(cell, cards, sway) {
  const m = newShape();
  for (let i = 0; i < cards; i++) {
    const a = (i / cards) * Math.PI + 0.3;
    ribbon(m, [v3(0, 0, 0), v3(0, 1, 0)], v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.5), cell, {
      normal: UP,
      lift: 0,
      ao: [0.6, 1.05, 0, 1],
      sway: [0, sway],
    });
  }
  return geometryOf(m);
}

/**
 * Lily pads lying on the water.
 * @return {!THREE.BufferGeometry}
 */
function lily() {
  const m = newShape();
  card(m, v3(0, 0.02, 0), UP, 0.5, 0, 'lily', {normal: UP, lift: 0, ao: [1, 1, 0, 1], sway: [0.3, 0.3], solid: true});
  return geometryOf(m);
}

/**
 * One palisade section, in metres: five sharpened logs of uneven height
 * standing along x, two rails behind them and rope bands.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
function palisade(seed) {
  const r = rng(seed);
  const m = newShape();
  const logs = 5;
  const len = 1.5;
  const bands = [];
  for (let i = 0; i < logs; i++) {
    const x = -len / 2 + ((i + 0.5) / logs) * len + (r() - 0.5) * 0.04;
    const rad = 0.13 + r() * 0.03;
    const h = 1.6 + r() * 0.5 + (i % 2) * 0.15;
    const lean = v3((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08);
    const top = v3(x + lean.x, h, lean.z);
    tube(m, [v3(x, -0.4, 0), top], [rad, rad * 0.93], {
      sides: 6,
      reps: 2,
      bark: 'log',
      twist: 0.2,
      v0: r() * 0.4,
      span: 0.55,
      ao0: 0.55,
      ao1: 1,
    });
    point(m, top, rad * 0.93, 0.38 + r() * 0.15, 6, v3((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06));
    if (i % 2 === 0) {
      bands.push([x + lean.x * 0.4, rad, lean.z * 0.4]);
    }
  }
  // rails on the inner side
  for (const y of [0.55, 1.3]) {
    tube(m, [v3(-len / 2 - 0.05, y, -0.19), v3(len / 2 + 0.05, y + (r() - 0.5) * 0.06, -0.19)], [0.065, 0.06], {
      sides: 4,
      bark: 'log',
      v0: r() * 0.5,
      span: 0.25,
      ao0: 0.75,
      ao1: 0.75,
    });
  }
  // rope bands round every other log, where the rails run
  for (const [x, rad, z] of bands) {
    for (const y of [0.55, 1.3]) {
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * TAU;
        const out = (rad + 0.025) / Math.cos(Math.PI / 6);
        pts.push(v3(x + Math.cos(a) * out, y + Math.sin(a) * 0.03, z + Math.sin(a) * out));
      }
      ribbon(m, pts, v3(0, 0.04, 0), 'rope', {center: v3(x, y, z), ao: [0.8, 0.8, 0, 1], sway: [0, 0], solid: true});
    }
  }
  return geometryOf(m);
}

// Every kind of plant. Plain data, read by shapeOf.
export const KINDS = [
  'oak',
  'oak2',
  'lime',
  'autumn',
  'apple',
  'fir',
  'fir2',
  'steppe',
  'steppe2',
  'dead',
  'palm',
  'bramble',
  'bush',
  'shrub',
  'drybush',
  'stump',
  'log',
  'fern',
  'jungle',
  'grass',
  'flowers',
  'hay',
  'mushroom',
  'reed',
  'lily',
  'palisade',
];

/**
 * Builds the shape of a kind of plant.
 * @param {string} kind
 * @return {!THREE.BufferGeometry}
 */
export function shapeOf(kind) {
  switch (kind) {
    case 'oak':
      return broadleaf('leaf', 5);
    case 'oak2':
      return broadleaf('leaf', 9);
    case 'lime':
      return broadleaf('lime', 7, 1.25);
    case 'autumn':
      return broadleaf('autumn', 6);
    case 'apple':
      return broadleaf('bush', 15, 0.9);
    case 'fir':
      return fir(3);
    case 'fir2':
      return fir(4, 0.75);
    case 'steppe':
      return steppe('steppe', 8);
    case 'steppe2':
      return steppe('steppe', 12);
    case 'dead':
      return dead(10);
    case 'palm':
      return palm(16);
    case 'bramble':
      return bramble(17);
    case 'bush':
      return bush('bush', 11);
    case 'shrub':
      return bush('leaf', 14);
    case 'drybush':
      return bush('autumn', 21);
    case 'stump':
      return stump(18);
    case 'log':
      return fallen(19);
    case 'fern':
      return fern(13);
    case 'jungle':
      return jungle(22);
    case 'grass':
      return crossed('grass', 3, 0.6);
    case 'flowers':
      return crossed('flowers', 3, 0.6);
    case 'hay':
      return crossed('hay', 3, 0.6);
    case 'mushroom':
      return crossed('mushroom', 2, 0);
    case 'reed':
      return crossed('reed', 3, 0.5);
    case 'lily':
      return lily();
    case 'palisade':
      return palisade(20);
  }
  throw new Error(`no plant ${kind}`);
}

let atlas = null;

let small = null;

/**
 * The atlas at half size, for baking: plenty for the far pictures, and a
 * quarter of the upload into the baking context.
 * @return {!THREE.Texture}
 */
function smallAtlas() {
  if (!small) {
    const [top, ...rest] = atlas.mipmaps.slice(1);
    small = new THREE.DataTexture(top.data, top.width, top.height);
    small.mipmaps = [top, ...rest];
    for (const key of ['generateMipmaps', 'minFilter', 'magFilter', 'colorSpace']) {
      small[key] = atlas[key];
    }
    small.needsUpdate = true;
  }
  return small;
}

/**
 * Softer light for plants: both faces of a card share one normal, and the
 * light wraps round.
 * @param {string} frag Fragment shader.
 * @return {string}
 */
function softLight(frag) {
  return frag.replace(
    '#include <lights_lambert_pars_fragment>',
    THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
      'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
      'float dotNL = saturate( dot( geometryNormal, directLight.direction ) * 0.6 + 0.4 );',
    ),
  );
}

// Seconds a full plant takes to dissolve into its cards, or back.
export const FADE = 0.6;
// Width of the band where cards dissolve into billboards, or into nothing.
const BAND = 30;

// How much of a full plant shows, from when it turned and whether into the
// full plant.
const FULL = `float full(vec2 turned) {
  float t = clamp((uTime - turned.x) / ${FADE.toFixed(2)}, 0.0, 1.0);
  return turned.y > 0.5 ? t : 1.0 - t;
}`;

// A fixed noise per pixel, for dissolving one shape into another: where it
// is below the share left of a shape, the pixel stays.
const DITHER = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

/**
 * The material all plants share: the painted atlas, cut out where it is
 * clear, lit on both sides alike and swaying in the wind. Full plants
 * dissolve into their cards and back over FADE seconds, from the time in
 * their attribute fade (when, and whether into the full plant); ground
 * cover shrinks into the ground towards its reach; the bake modes paint the
 * colour or the facing of a plant for its far picture.
 * @param {string} mode 'near', 'cover', 'bake-color' or 'bake-normal'.
 * @param {number=} reach Where ground cover is gone.
 * @return {!THREE.Material}
 */
export function plantMaterial(mode, reach = 0) {
  atlas ||= atlasTexture();
  const mat = new THREE.MeshLambertMaterial({
    map: mode.startsWith('bake') ? smallAtlas() : atlas,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    vertexColors: true,
    fog: !mode.startsWith('bake'),
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = {
      get value() {
        return performance.now() / 1000;
      },
    };
    shader.uniforms.uNear = {value: reach};
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float sway;
attribute vec3 face;
varying float vEdge;
varying float vKeep;
uniform float uTime;
uniform float uNear;
${mode === 'near' ? `attribute vec2 fade;\n${FULL}` : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vKeep = 1.0;
  ${fadeCode(mode)}
  vEdge = 1.0;
  if (dot(face, face) > 0.0) {
    vec3 fw = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * face);
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vEdge = abs(dot(fw, normalize(cameraPosition - wp.xyz)));
  }
  float ph = root.x * 0.11 + root.z * 0.07;
  transformed.x += sway * 0.012 * sin(uTime * 1.7 + ph);
  transformed.z += sway * 0.010 * sin(uTime * 1.3 + ph * 1.3);
}`,
      );
    shader.fragmentShader = softLight(shader.fragmentShader)
      .replace('#include <common>', '#include <common>\nvarying float vEdge;\nvarying float vKeep;')
      // cards seen edge-on wear away from their edges
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${mode.startsWith('bake') ? '' : 'diffuseColor.a *= smoothstep(0.1, 0.45, vEdge);'}\nif (${DITHER} >= vKeep) discard;`,
      )
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${bakeCode(mode)}`);
  };
  mat.customProgramCacheKey = () => `plant-${mode}`;
  return mat;
}

/**
 * The shader lines that fade plants: full plants dissolve over time and
 * fold away once gone; ground cover shrinks by distance.
 * @param {string} mode
 * @return {string}
 */
function fadeCode(mode) {
  switch (mode) {
    case 'near':
      return `vKeep = full(fade);
  if (vKeep <= 0.0) transformed = vec3(0.0);`;
    case 'cover':
      return 'transformed *= smoothstep(uNear, uNear * 0.75, distance(root.xz, cameraPosition.xz));';
  }
  return '';
}

/**
 * The last shader line for baking: plain colour, or the facing as colour.
 * @param {string} mode
 * @return {string}
 */
function bakeCode(mode) {
  switch (mode) {
    case 'bake-color':
      return 'gl_FragColor = vec4(diffuseColor.rgb, 1.0);';
    case 'bake-normal':
      return 'gl_FragColor = vec4(normal * 0.5 + 0.5, 1.0);';
  }
  return '';
}

// Far pictures: pixels per side of one picture, pictures per atlas row, and
// pictures per kind (front, side, top). ponytail: four sides from two
// pictures, mirrored, so a lopsided plant shows its outline flipped from
// behind; bake all four (or eight) sides if that shows.
const TILE = 256;
const COLS = 8;
const VIEWS = 3;
// The sides are painted from a little above, as plants are mostly seen.
const ELEV = 0.2;

/**
 * Paints each kind from the front, the side and above into two atlases,
 * one of colour and one of facing, in a WebGL context of its own that is
 * thrown away afterwards. Far plants are cards showing these pictures.
 * @param {!Array<string>} kinds
 * @param {function(string): !THREE.BufferGeometry} shape
 * @param {!Array<boolean>} fixed Per kind whether its card keeps facing
 *     ahead instead of turning to the camera, as fences do.
 * @return {!Object} color and normal textures; boxes: per kind the half
 *     width of the pictures, their bottom and top, and the height of the
 *     card seen from above as a share of that; fixed.
 */
export function bakeImpostors(kinds, shape, fixed) {
  const rows = Math.ceil((kinds.length * VIEWS) / COLS);
  const renderer = new THREE.WebGLRenderer({alpha: true});
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera();
  const boxes = kinds.map(kind => boxOf(shape(kind)));
  const out = {boxes, fixed, cols: COLS, rows};
  for (const pass of ['color', 'normal']) {
    // the facing only shades, so half the size does
    const s = pass === 'color' ? 1 : 2;
    const [w, h, tile] = [(COLS * TILE) / s, (rows * TILE) / s, TILE / s];
    const rt = new THREE.WebGLRenderTarget(w, h, {colorSpace: pass === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace});
    rt.scissorTest = true;
    // the colour of the leaves, so edges blend into green, not black
    renderer.setClearColor(pass === 'color' ? '#3d5226' : '#8080ff', 0);
    const mat = plantMaterial(`bake-${pass}`);
    kinds.forEach((kind, k) => {
      const mesh = new THREE.InstancedMesh(shape(kind), mat, 1);
      mesh.frustumCulled = false;
      scene.add(mesh);
      for (let view = 0; view < VIEWS; view++) {
        const t = k * VIEWS + view;
        rt.viewport.set((t % COLS) * tile, Math.floor(t / COLS) * tile, tile, tile);
        rt.scissor.copy(rt.viewport);
        aim(cam, view, boxes[k]);
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, cam);
      }
      scene.remove(mesh);
    });
    const px = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const tex = new THREE.DataTexture(px, w, h);
    tex.mipmaps = mipmapsOf(px, w, h, pass === 'color' ? 1.2 : 1);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = pass === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    out[pass] = tex;
    rt.dispose();
    mat.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/**
 * Points the bake camera at a shape: from the front (looking along -z), the
 * side (along -x), both a little from above, or from above (down -y, with -z
 * up in the picture). The upright card stands from y0 to y1, so the slant
 * squeezes the picture into its height times the cosine.
 * @param {!THREE.OrthographicCamera} cam
 * @param {number} view
 * @param {!Array<number>} box From boxOf.
 */
function aim(cam, view, [half, y0, y1]) {
  const top = view === 2;
  const c = Math.cos(ELEV);
  Object.assign(cam, {left: -half, right: half, bottom: top ? -half : y0 * c, top: top ? half : y1 * c, near: 0.01, far: 20});
  cam.up.set(0, top ? 0 : 1, top ? -1 : 0);
  const out = 10 * c;
  cam.position.set(view === 1 ? out : 0, top ? 10 : 10 * Math.sin(ELEV), view === 0 ? out : 0);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}

/**
 * The box a shape fills, a little grown: how far it reaches out from its
 * upright, its bottom and its top; and where it is widest, as a share of
 * its height, for the card seen from above.
 * @param {!THREE.BufferGeometry} geo
 * @return {!Array<number>}
 */
function boxOf(geo) {
  const p = geo.attributes.position.array;
  let [wide, y0, y1, at] = [0, Infinity, -Infinity, 0];
  for (let i = 0; i < p.length; i += 3) {
    y0 = Math.min(y0, p[i + 1]);
    y1 = Math.max(y1, p[i + 1]);
    if (Math.hypot(p[i], p[i + 2]) > wide) {
      [wide, at] = [Math.hypot(p[i], p[i + 2]), p[i + 1]];
    }
  }
  // seen from a little above, what reaches out to the camera shows lower
  // and what reaches away higher
  const m = (y1 - y0) * 0.03 + wide * Math.tan(ELEV);
  return [wide + m, y0 - m, y1 + m, (at - y0 + m) / (y1 - y0 + 2 * m)];
}

/**
 * The cards of a far plant, a unit in size: one upright that the shader
 * turns to the camera, and for near cards one lying flat, seen from above.
 * @param {boolean} flat With the card seen from above.
 * @return {!THREE.BufferGeometry}
 */
export function cardShape(flat) {
  const pos = [];
  const uv = [];
  const card = [];
  const idx = [];
  for (const top of flat ? [false, true] : [false]) {
    const base = pos.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(u * 2 - 1, top ? 0 : v, top ? 1 - v * 2 : 0);
      uv.push(u, v);
      card.push(top ? 1 : 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // a normal, or three shades it flat; the shader sets its own
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((v, i) => (i % 3 === 2 ? 1 : 0)),
      3,
    ),
  );
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('card', new THREE.Float32BufferAttribute(card, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.3);
  return geo;
}

/**
 * Sizes the far cards to their pictures in a vertex shader. The upright
 * card turns to the camera, round the upright, and shows the two baked sides
 * nearest the view, blended into each other; from behind a side shows
 * mirrored, as its outline is. The flat card shows the top. Cards (imp:
 * kind, when the full plant turned and whether into it, reach) dissolve
 * in as the full plant dissolves out, and out over a band before their
 * reach; billboards (imp: kind, where the cards end) dissolve in over that
 * band. Out of sight they fold away. Shadows come from cards all the way in,
 * for the full plants too.
 * @param {!Object} shader
 * @param {!Object} bake
 * @param {!Object} eye
 * @param {boolean} billboard
 * @param {boolean=} shadow
 */
function cardVertex(shader, bake, eye, billboard, shadow = false) {
  const n = bake.boxes.length;
  shader.uniforms.uBox = {value: bake.boxes.map(b => new THREE.Vector4(...b))};
  shader.uniforms.uFixed = {value: bake.fixed.map(Number)};
  shader.uniforms.uGrid = {value: new THREE.Vector2(bake.cols, bake.rows)};
  shader.uniforms.uEye = eye;
  shader.uniforms.uTime = {
    get value() {
      return performance.now() / 1000;
    },
  };
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute vec4 imp;
attribute float card;
uniform float uTime;
${FULL}
varying vec3 vRight;
varying vec2 vFade;
varying vec2 vUvB;
varying vec2 vMirror;
varying float vBlend;
uniform vec4 uBox[${n}];
uniform float uFixed[${n}];
uniform vec2 uGrid;
uniform vec2 uEye;
// towards the camera, round the upright, in the plant's own frame
// or straight ahead for kinds that keep their card fixed, like fences
// ponytail: inverts the plant's matrix per vertex; pass the inverse per
// plant if vertex work ever shows
vec2 toEye() {
  if (uFixed[int(imp.x + 0.5)] > 0.5) return vec2(0.0, 1.0);
  vec3 eye = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.0)).xyz;
  return normalize(eye.xz + vec2(0.0, 1e-4));
}
// where a picture lies in the atlas: side 0 to 3 round the plant (2 and 3
// the first two mirrored), 4 from above
vec2 tileUv(float kind, float side, vec2 uv) {
  float view = side > 3.5 ? 2.0 : mod(side, 2.0);
  float tile = kind * ${VIEWS}.0 + view;
  uv.x = side > 1.5 && side < 3.5 ? 1.0 - uv.x : uv.x;
  return (vec2(mod(tile, uGrid.x), floor(tile / uGrid.x)) + uv) / uGrid;
}`,
    )
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = card > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(toEye().x, 0.0, toEye().y);')
    .replace(
      '#include <begin_vertex>',
      `vec4 box = uBox[int(imp.x + 0.5)];
bool lying = card > 0.5;
vec2 eye = toEye();
vec3 right = lying ? vec3(1.0, 0.0, 0.0) : vec3(eye.y, 0.0, -eye.x);
// the baked sides nearest the view
float side = atan(eye.x, eye.y) / 1.5707963;
float sideA = mod(floor(side + 0.5), 4.0);
float sideB = mod(floor(side + 0.5) + (fract(side + 0.5) > 0.5 ? 1.0 : -1.0), 4.0);
vBlend = lying ? 0.0 : 0.5 * smoothstep(0.3, 0.5, abs(fract(side + 0.5) - 0.5));
vec3 transformed = lying
  ? vec3(position.x * box.x, mix(box.y, box.z, box.w), position.z * box.x)
  : right * position.x * box.x + vec3(0.0, mix(box.y, box.z, position.y), 0.0);
vMapUv = tileUv(imp.x, lying ? 4.0 : sideA, uv);
vUvB = tileUv(imp.x, lying ? 4.0 : sideB, uv);
vMirror = vec2(sideA > 1.5 && !lying ? -1.0 : 1.0, sideB > 1.5 && !lying ? -1.0 : 1.0);
vRight = normalize(normalMatrix * (mat3(instanceMatrix) * right));
{
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float d = distance(root.xz, uEye);
  vFade = ${billboard ? `vec2(clamp((d - imp.y) / ${BAND.toFixed(1)} + 1.0, 0.0, 1.0), 1.0)` : `vec2(1.0 - full(imp.yz), clamp((imp.w - d) / ${BAND.toFixed(1)}, 0.0, 1.0))`};
  // fixed kinds show no top
  bool hidden = lying && uFixed[int(imp.x + 0.5)] > 0.5;
  if (hidden || ${shadow ? '' : 'vFade.x <= 0.0 ||'} vFade.y <= 0.0) transformed = vec3(0.0);
}`,
    );
}

/**
 * The material of far plants: cards showing the baked pictures, lit by the
 * baked facing so they shade like the plants they stand for. Each plant
 * shows the pictures of its kind (instance attribute imp.x). Also gives the
 * material for their shadows.
 * @param {!Object} bake From bakeImpostors.
 * @param {!Object} eye A uniform: the camera's x and z.
 * @param {boolean} billboard For billboards, else cards.
 * @return {!Array<!THREE.Material>} The material and its shadow material.
 */
export function impostorMaterials(bake, eye, billboard) {
  // the tint comes per plant, the light is in the picture
  const mat = new THREE.MeshLambertMaterial({map: bake.color, alphaTest: 0.5, side: THREE.DoubleSide});
  // near cards a little sharper than the mipmaps would pick
  const bias = billboard ? '1.0' : '0.7';
  mat.onBeforeCompile = shader => {
    cardVertex(shader, bake, eye, billboard);
    shader.uniforms.uNormals = {value: bake.normal};
    shader.fragmentShader = softLight(shader.fragmentShader)
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uNormals;
varying vec3 vRight;
varying vec2 vFade;
varying vec2 vUvB;
varying vec2 vMirror;
varying float vBlend;`,
      )
      // the two sides blended; cards seen edge-on wear away from their
      // edges; the dissolve is the full plant's turned round, so the two
      // fill each pixel once
      .replace(
        '#include <map_fragment>',
        `vec2 dx = dFdx(vMapUv) * ${bias};
vec2 dy = dFdy(vMapUv) * ${bias};
// blending the two outlines would thin both, so keep what either covers,
// coloured by both
vec4 picA = textureGrad(map, vMapUv, dx, dy);
vec4 picB = textureGrad(map, vUvB, dx, dy);
vec2 cover = vec2(picA.a * (1.0 - vBlend), picB.a * vBlend);
diffuseColor *= vec4((picA.rgb * cover.x + picB.rgb * cover.y) / max(cover.x + cover.y, 1e-4), max(picA.a * min(1.0, 2.0 - 2.0 * vBlend), picB.a * min(1.0, 2.0 * vBlend)));
diffuseColor.a *= smoothstep(0.1, 0.45, abs(dot(normalize(vNormal), normalize(vViewPosition))));
float dither = ${DITHER};
if (1.0 - dither > vFade.x || dither >= vFade.y) discard;`,
      )
      // the baked facing, turned from the card into the view
      .replace(
        '#include <normal_fragment_begin>',
        `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 F = normalize(vNormal);
vec3 R = normalize(vRight);
vec3 bakedA = textureGrad(uNormals, vMapUv, dx, dy).xyz * 2.0 - 1.0;
vec3 bakedB = textureGrad(uNormals, vUvB, dx, dy).xyz * 2.0 - 1.0;
vec3 baked = mix(bakedA * vec3(vMirror.x, 1.0, 1.0), bakedB * vec3(vMirror.y, 1.0, 1.0), vBlend);
vec3 normal = normalize(R * baked.x + cross(F, R) * baked.y + F * baked.z * faceDirection);
vec3 nonPerturbedNormal = normal;`,
      );
  };
  mat.customProgramCacheKey = () => (billboard ? 'plant-billboards' : 'plant-cards');
  const depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: bake.color, alphaTest: 0.5});
  depth.onBeforeCompile = shader => cardVertex(shader, bake, eye, billboard, true);
  depth.customProgramCacheKey = () => (billboard ? 'plant-billboards-depth' : 'plant-cards-depth');
  return [mat, depth];
}
