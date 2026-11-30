/**
 * @fileoverview The shapes of trees, bushes and ground cover, one unit high:
 * twisted trunks with flared roots wrapped in painted bark, and crowns of
 * alpha-tested leaf cards whose normals bulge out like a ball so they shade
 * softly. Each shape comes near (detailed) and far (a few cards).
 */

import * as THREE from 'three';
import {atlasTexture, barkUV, cellUV, rng} from './tree-textures.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * An empty list of vertices to grow a shape in.
 * @return {!Object}
 */
function newShape() {
  return {pos: [], nor: [], uv: [], col: [], sway: [], idx: []};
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
 * @return {number}
 */
function vert(m, p, n, u, v, ao, sway) {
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
  const sides = o.sides;
  let total = 0;
  for (let i = 1; i < n; i++) {
    total += pts[i].distanceTo(pts[i - 1]);
  }
  let len = 0;
  let side = null;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const t = pts[Math.min(i + 1, n - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    // carry the frame along the line so the bark does not spin
    side = side ? side.sub(t.clone().multiplyScalar(side.dot(t))).normalize() : new THREE.Vector3().crossVectors(t, Math.abs(t.y) > 0.9 ? v3(1, 0, 0) : UP).normalize();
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
      ring.push(vert(m, p.clone().addScaledVector(dir, rad), dir, u0 + ((u1 - u0) * s) / sides, v, ao, sway));
    }
    rings.push(ring);
  }
  for (let i = 1; i < n; i++) {
    for (let s = 0; s < sides; s++) {
      const a = rings[i - 1][s];
      const b = rings[i - 1][s + 1];
      const c = rings[i][s];
      const d = rings[i][s + 1];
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
      row.push(vert(m, p, nor, u, v0 + (v1 - v0) * f, ao, s0 + (s1 - s0) * f));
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
  const u = up.clone().multiplyScalar(cs).addScaledVector(side, sn).multiplyScalar(size * (o.aspect || 1));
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
    const at = c.clone().add(v3(d.x * rad * 0.55, d.y * rad * 0.5 * squash, d.z * rad * 0.55));
    const facing = d.clone().add(v3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.9));
    card(m, at, facing, rad * (0.62 + r() * 0.18), (r() - 0.5) * 0.8, cell, {center: crown, lift: 1.1, ao, sway: [1, 1]});
  }
}

/**
 * A broadleaf tree, oak or lime: a fat twisted trunk on flared roots, three
 * or four limbs and a crown of leaf clumps.
 * @param {string} cell Leaves.
 * @param {number} seed
 * @param {boolean} far
 * @param {number=} tall Above 1 the crown grows taller and narrower.
 * @return {!THREE.BufferGeometry}
 */
function broadleaf(cell, seed, far, tall = 1) {
  const r = rng(seed);
  const m = newShape();
  const top = 0.38 + r() * 0.06;
  const lean = v3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.08);
  const trunk = [];
  const rads = [];
  const rings = far ? 3 : 6;
  for (let i = 0; i < rings; i++) {
    const f = i / (rings - 1);
    trunk.push(v3(lean.x * f * f + Math.sin(f * 4 + seed) * 0.012, -0.06 + f * (top + 0.06), lean.z * f * f + Math.cos(f * 3 + seed) * 0.012));
    rads.push(0.075 * (1.35 - f * 0.55));
  }
  tube(m, trunk, rads, {sides: far ? 5 : 9, bark: 'oak', twist: far ? 0 : 0.16, lobes: 5, lobeDepth: far ? 0.6 : 1.3, lobeRings: far ? 1 : 3, ao0: 0.6, ao1: 0.85, sway1: 0.05});
  const crown = v3(lean.x, 0.66 * tall, lean.z);
  const rad = 0.3;
  const ao = [0.62, 1.08, crown.y - rad * tall, crown.y + rad * tall];
  const limbs = far ? 0 : 3 + (r() < 0.5 ? 1 : 0);
  const ends = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + r() * 0.8;
    ends.push(v3(lean.x + Math.cos(a) * 0.27, (0.55 + r() * 0.12) * tall, lean.z + Math.sin(a) * 0.27));
  }
  for (let i = 0; i < limbs; i++) {
    const s = trunk[rings - 1];
    const e = ends[i];
    const mid = s.clone().lerp(e, 0.5).add(v3(0, 0.03, 0));
    tube(m, [s.clone().add(v3(0, -0.03, 0)), mid, e], [0.04, 0.026, 0.012], {sides: 5, bark: 'oak', v0: 0.3, span: 0.4, ao0: 0.6, ao1: 0.75, sway0: 0.05, sway1: 0.4});
  }
  if (far) {
    // three crossed cards and one on top
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + r() * 0.3;
      card(m, crown, v3(Math.cos(a), 0, Math.sin(a)), rad * 1.15, 0, cell, {center: crown.clone().add(v3(0, -0.4, 0)), lift: 0.2, ao, sway: [0.5, 0.5]});
    }
    card(m, crown.clone().add(v3(0, rad * 0.2, 0)), v3(0, 1, 0.3), rad * 1.0, 0, cell, {center: crown, lift: 0.5, ao, sway: [0.5, 0.5]});
    return geometryOf(m);
  }
  clump(m, crown.clone().add(v3(0, 0.04, 0)), rad * 1.05, 9, cell, crown, ao, r, tall);
  for (const e of ends) {
    clump(m, e.clone().add(v3(0, 0.03, 0)), rad * 0.72, 5, cell, crown, ao, r, tall);
  }
  return geometryOf(m);
}

/**
 * A fir: a straight red trunk in tiers of drooping bough skirts.
 * @param {number} seed
 * @param {boolean} far
 * @param {number=} slim Under 1 the tiers are narrower.
 * @return {!THREE.BufferGeometry}
 */
function fir(seed, far, slim = 1) {
  const r = rng(seed);
  const m = newShape();
  tube(m, [v3(0, -0.05, 0), v3(0, 0.3, 0), v3(0, 0.95, 0)], [0.05, 0.035, 0.008], {sides: far ? 4 : 7, bark: 'pine', lobes: 4, lobeDepth: 0.9, lobeRings: 1, ao0: 0.45, ao1: 0.9});
  const tiers = far ? 3 : 7;
  const around = far ? 4 : 6;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 0.28 + t * 0.62 + (far ? 0.03 : 0);
    const R = (0.4 * (1 - t) + 0.1) * slim * (far ? 1.1 : 1);
    const drop = R * 1.05 + 0.03;
    for (let k = 0; k < around; k++) {
      const a = ((k + (i % 2) * 0.5) / around) * TAU + (r() - 0.5) * 0.4;
      const out = v3(Math.cos(a), 0, Math.sin(a));
      const top = v3(0, y + 0.02, 0).addScaledVector(out, -0.02);
      const hem = v3(0, y - drop, 0).addScaledVector(out, R * (0.9 + r() * 0.2));
      const half = v3(-out.z, 0, out.x).multiplyScalar(((TAU * R) / around) * 0.85);
      const ao = [0.5 + t * 0.2, 1.05, y - drop, y];
      // the hem at the picture's bottom, the trunk end at its top
      ribbon(m, [hem, top.clone().lerp(hem, 0.45).add(v3(0, drop * 0.12, 0)), top], half, 'fir', {
        normal: out.clone().multiplyScalar(0.8),
        lift: 0.75,
        ao,
        sway: [0.6 * (1 - t * 0.5), 0.1],
        widths: [1, 0.75, 0.25],
      });
    }
  }
  // the tip
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI * 0.5;
    ribbon(m, [v3(0, 0.82, 0), v3(0, 1.02, 0)], v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.09 * slim), 'fir', {normal: v3(Math.cos(a), 0.3, Math.sin(a)), lift: 0.6, ao: [0.8, 1.05, 0.82, 1], sway: [0.2, 0.4]});
  }
  return geometryOf(m);
}

/**
 * A steppe tree of the dry plains: a thin crooked trunk forking into limbs
 * under one wide, flat umbrella of leaves.
 * @param {string} cell
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function steppe(cell, seed, far) {
  const r = rng(seed);
  const m = newShape();
  const bend = v3(r() - 0.5, 0, r() - 0.5).normalize().multiplyScalar(0.1);
  const fork = v3(bend.x, 0.4, bend.z);
  tube(m, [v3(0, -0.05, 0), v3(bend.x * 0.1, 0.12, bend.z * 0.1), v3(bend.x * 0.7, 0.28, bend.z * 0.7), fork], [0.045, 0.032, 0.028, 0.024], {sides: far ? 4 : 7, bark: 'pale', twist: 0.3, lobes: 3, lobeDepth: 1.4, lobeRings: 2, ao0: 0.5, ao1: 0.85});
  const roof = v3(bend.x * 0.5, 0.78, bend.z * 0.5);
  const R = 0.5;
  {
    for (let i = 0; i < (far ? 2 : 4); i++) {
      const a = (i / 4) * TAU + r() * 0.8;
      const end = roof.clone().add(v3(Math.cos(a) * R * 0.55, -0.06 - r() * 0.04, Math.sin(a) * R * 0.55));
      const mid = fork.clone().lerp(end, 0.5).add(v3(0, 0.05, 0));
      tube(m, [fork.clone().add(v3(0, -0.02, 0)), mid, end], [0.022, 0.014, 0.007], {sides: far ? 3 : 4, bark: 'pale', v0: 0.2, span: 0.4, ao0: 0.6, ao1: 0.7, sway1: 0.3});
    }
  }
  const ao = [0.5, 1.05, roof.y - 0.1, roof.y + 0.05];
  // the flat top, in overlapping cards
  const tops = far ? 3 : 6;
  for (let i = 0; i < tops; i++) {
    const a = (i / tops) * TAU + r() * 0.5;
    const d = i === 0 ? 0 : R * 0.45;
    const c = roof.clone().add(v3(Math.cos(a) * d, 0.02 + r() * 0.03, Math.sin(a) * d));
    card(m, c, v3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2), R * 0.6, r() * TAU, cell, {normal: UP, lift: 0, ao: [1, 1, 0, 1], sway: [1, 1], aspect: 2});
  }
  // a hanging rim all round, so the roof reads from the side
  const rim = far ? 4 : 9;
  for (let k = 0; k < rim; k++) {
    const b = (k / rim) * TAU + r() * 0.3;
    const out = v3(Math.cos(b), 0, Math.sin(b));
    const half = v3(-out.z, 0, out.x).multiplyScalar(R * 0.5);
    const inner = roof.clone().addScaledVector(out, R * 0.35).add(v3(0, 0.07, 0));
    const outer = roof.clone().addScaledVector(out, R * (0.95 + r() * 0.15)).add(v3(0, -0.06 - r() * 0.04, 0));
    ribbon(m, [outer, inner], half, cell, {normal: out.clone().multiplyScalar(0.6), lift: 0.8, ao, sway: [1, 1]});
  }
  return geometryOf(m);
}

/**
 * A dead, gnarled tree: grey twisted trunk, bare limbs and twigs.
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function dead(seed, far) {
  const r = rng(seed);
  const m = newShape();
  const trunk = [];
  const rads = [];
  for (let i = 0; i < 5; i++) {
    const f = i / 4;
    trunk.push(v3(Math.sin(f * 3 + seed) * 0.04, -0.05 + f * 0.6, Math.cos(f * 2.5 + seed) * 0.04));
    rads.push(0.06 * (1.3 - f * 0.75));
  }
  tube(m, trunk, rads, {sides: far ? 4 : 8, bark: 'pale', twist: 0.35, lobes: 4, lobeDepth: 1.4, lobeRings: 2, ao0: 0.45, ao1: 0.85});
  const limbs = far ? 2 : 5;
  for (let i = 0; i < limbs; i++) {
    const from = trunk[2 + (i % 3)];
    const a = (i / limbs) * TAU + r() * 0.6;
    const d = 0.18 + r() * 0.15;
    const end = v3(from.x + Math.cos(a) * d, from.y + 0.18 + r() * 0.25, from.z + Math.sin(a) * d);
    const mid = from.clone().lerp(end, 0.5).add(v3((r() - 0.5) * 0.08, -0.02, (r() - 0.5) * 0.08));
    tube(m, [from, mid, end], [0.03, 0.018, 0.006], {sides: far ? 3 : 5, bark: 'pale', twist: 0.3, v0: 0.4, span: 0.3, ao0: 0.7, ao1: 0.9, sway1: 0.1});
    card(m, end.clone().add(v3(0, 0.08, 0)), v3(Math.cos(a + 1.5), 0, Math.sin(a + 1.5)), 0.14, (r() - 0.5) * 0.6, 'twigs', {center: v3(0, 0.5, 0), lift: 0.3, ao: [0.8, 1, 0, 1], sway: [0.1, 0.3]});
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
  const c = v3(0, 0.5, 0);
  for (const d of ballPoints(8, r)) {
    const at = c.clone().add(v3(d.x * 0.28, Math.max(-0.1, d.y * 0.22), d.z * 0.28));
    card(m, at, d.clone().add(v3(r() - 0.5, r() * 0.3, r() - 0.5)), 0.38, (r() - 0.5) * 0.6, cell, {center: v3(0, 0.2, 0), lift: 0.3, ao: [0.5, 1.05, 0.1, 0.9], sway: [0.2, 0.4]});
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
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const lift = 0.7 + r() * 0.4;
    const spine = [v3(0, 0, 0), out.clone().multiplyScalar(0.3).add(v3(0, 0.45 * lift, 0)), out.clone().multiplyScalar(0.62).add(v3(0, 0.5 * lift, 0)), out.clone().multiplyScalar(0.85).add(v3(0, 0.3 * lift, 0))];
    ribbon(m, spine, v3(-out.z, 0, out.x).multiplyScalar(0.22), 'fern', {normal: v3(0, 1, 0), lift: 0, ao: [0.45, 1.05, 0, 0.5], sway: [0, 0.5], widths: [0.6, 1, 0.9, 0.7]});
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
    const p = c.clone().addScaledVector(side, Math.cos(a) * rad).addScaledVector(bin, Math.sin(a) * rad);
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
    m.idx.push(vert(m, p0, n, u0 + (u1 - u0) * 0.1, v0, 0.85, 0), vert(m, p1, n, u1 - (u1 - u0) * 0.1, v0, 0.85, 0), vert(m, tip, n, um, v1, 1, 0));
  }
}

/**
 * A palm: a long trunk curving over, ringed bark and big hanging fronds.
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function palm(seed, far) {
  const r = rng(seed);
  const m = newShape();
  const pts = [];
  const rads = [];
  const n = far ? 4 : 8;
  const lean = 0.25 + r() * 0.15;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(lean * f * f, -0.04 + f * 0.86, 0));
    rads.push(0.035 * (1.25 - f * 0.45));
  }
  tube(m, pts, rads, {sides: far ? 4 : 7, bark: 'pine', lobes: 4, lobeDepth: 0.9, lobeRings: 1, ao0: 0.6, ao1: 0.9, sway1: 0.15});
  const top = pts[n - 1];
  const fronds = far ? 5 : 9;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + r() * 0.4;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const up = 0.08 + r() * 0.1;
    const len = 0.42 + r() * 0.12;
    const spine = [top.clone(), top.clone().addScaledVector(out, len * 0.35).add(v3(0, up, 0)), top.clone().addScaledVector(out, len * 0.7).add(v3(0, up * 0.6, 0)), top.clone().addScaledVector(out, len).add(v3(0, -0.12, 0))];
    ribbon(m, far ? [spine[0], spine[2], spine[3]] : spine, v3(-out.z, 0, out.x).multiplyScalar(0.16), 'palm', {
      normal: out.clone().multiplyScalar(0.4),
      lift: 1,
      ao: [0.6, 1.05, top.y - 0.1, top.y + 0.1],
      sway: [0.2, 1],
      widths: far ? [0.4, 1, 0.5] : [0.4, 1, 0.9, 0.5],
    });
  }
  return geometryOf(m);
}

/**
 * A giant bramble: thick thorny vines curling up out of the ground.
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function bramble(seed, far) {
  const r = rng(seed);
  const m = newShape();
  const vines = far ? 3 : 5;
  for (let i = 0; i < vines; i++) {
    const a = (i / vines) * TAU + r() * 0.8;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const side = v3(-out.z, 0, out.x);
    const reach = 0.25 + r() * 0.25;
    const tall = 0.6 + r() * 0.4;
    // up and out, then curling back over like a hook
    const hook = [[0, 0], [0.12, 0.35], [0.22, 0.7], [0.42, 0.95], [0.66, 0.92], [0.76, 0.72], [0.68, 0.56], [0.56, 0.62]];
    const curve = new THREE.CatmullRomCurve3(hook.map(([o, u], k) => out.clone().multiplyScalar(0.04 + o * reach * 1.4).add(v3(0, u * tall, 0)).addScaledVector(side, Math.sin(k + i) * 0.05)));
    const n = far ? 6 : 12;
    const pts = curve.getPoints(n - 1);
    const rads = pts.map((p, k) => 0.05 * (1 - (k / (n - 1)) * 0.85));
    tube(m, pts, rads, {sides: far ? 3 : 5, bark: 'pale', twist: 0.4, ao0: 0.5, ao1: 0.9, v0: r() * 0.3, span: 0.6});
    if (far) {
      continue;
    }
    for (let k = 1; k < n - 1; k += 2) {
      const facing = out.clone().applyAxisAngle(UP, k * 1.3);
      card(m, pts[k], facing, 0.07, k * 0.9, 'thorn', {center: v3(0, 0, 0), lift: 0.4, ao: [0.8, 1, 0, 1], sway: [0, 0]});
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
  tube(m, [v3(0, -0.1, 0), v3(0, 0.2, 0), v3(0.02, 0.5, 0)], [0.36, 0.3, 0.28], {sides: 10, bark: 'oak', twist: 0.2, lobes: 5, lobeDepth: 1.1, lobeRings: 2, ao0: 0.5, ao1: 0.95, span: 0.3});
  disc(m, v3(0.02, 0.5, 0), v3(0.15, 1, 0).normalize(), 0.28, 10, 'wood');
  return geometryOf(m);
}

/**
 * A fallen log, one unit long, lying along x.
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function fallen(seed, far) {
  const m = newShape();
  const n = far ? 2 : 5;
  const pts = [];
  const rads = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(f - 0.5, 0.06 + Math.sin(f * Math.PI) * 0.015, Math.sin(f * 4 + seed) * 0.02));
    rads.push(0.085 * (1.1 - f * 0.25));
  }
  tube(m, pts, rads, {sides: far ? 5 : 8, bark: 'oak', twist: 0.1, ao0: 0.7, ao1: 0.8});
  disc(m, pts[0], v3(-1, 0, 0), rads[0] * 0.95, far ? 5 : 8, 'wood');
  disc(m, pts[n - 1], v3(1, 0, 0), rads[n - 1] * 0.95, far ? 5 : 8, 'wood');
  if (!far) {
    // a broken-off limb
    tube(m, [pts[2].clone().add(v3(0, 0.05, 0)), pts[2].clone().add(v3(0.1, 0.2, 0.06))], [0.03, 0.01], {sides: 4, bark: 'oak', span: 0.2});
  }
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
    ribbon(m, [v3(0, 0, 0), v3(0, 1, 0)], v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.5), cell, {normal: UP, lift: 0, ao: [0.6, 1.05, 0, 1], sway: [0, sway]});
  }
  return geometryOf(m);
}

/**
 * Lily pads lying on the water.
 * @return {!THREE.BufferGeometry}
 */
function lily() {
  const m = newShape();
  card(m, v3(0, 0.02, 0), UP, 0.5, 0, 'lily', {normal: UP, lift: 0, ao: [1, 1, 0, 1], sway: [0.3, 0.3]});
  return geometryOf(m);
}

/**
 * One palisade section, in metres: five sharpened logs of uneven height
 * standing along x, two rails behind them and rope lashings.
 * @param {number} seed
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
function palisade(seed, far) {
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
    tube(m, [v3(x, -0.4, 0), v3(x + lean.x * 0.5, h * 0.5, lean.z * 0.5), top], [rad, rad * 0.97, rad * 0.93], {sides: far ? 4 : 7, bark: i % 3 ? 'log' : 'oak', twist: 0.2, v0: r() * 0.4, span: 0.55, ao0: 0.55, ao1: 1});
    point(m, top, rad * 0.93, 0.38 + r() * 0.15, far ? 4 : 7, v3((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06));
    if (i % 2 === 0) {
      bands.push([x, rad]);
    }
  }
  // rails on the inner side
  for (const y of [0.55, 1.3]) {
    tube(m, [v3(-len / 2 - 0.05, y, -0.19), v3(len / 2 + 0.05, y + (r() - 0.5) * 0.06, -0.19)], [0.065, 0.06], {sides: far ? 3 : 5, bark: 'log', v0: r() * 0.5, span: 0.25, ao0: 0.75, ao1: 0.75});
  }
  if (far) {
    return geometryOf(m);
  }
  // rope bands lashing every other log to the rails
  for (const [x, rad] of bands) {
    for (const y of [0.55, 1.3]) {
      const pts = [];
      for (let k = 0; k <= 5; k++) {
        const a = (k / 5) * TAU;
        pts.push(v3(x + Math.cos(a) * (rad + 0.025), y + Math.sin(a * 2) * 0.02, -0.09 + Math.sin(a) * 0.27));
      }
      ropeTube(m, pts, 0.028);
    }
  }
  return geometryOf(m);
}

/**
 * A rope along points: a thin tube with the rope picture.
 * @param {!Object} m
 * @param {!Array<!THREE.Vector3>} pts
 * @param {number} rad
 */
function ropeTube(m, pts, rad) {
  const [u0, v0, u1, v1] = cellUV('rope');
  const start = m.pos.length / 3;
  tube(m, pts, pts.map(() => rad), {sides: 3, bark: 'log', ao0: 0.8, ao1: 0.8});
  // swap the bark coordinates for the rope picture
  for (let i = start; i < m.pos.length / 3; i++) {
    const k = i - start;
    m.uv[i * 2] = u0 + (u1 - u0) * ((k % 4) / 3);
    m.uv[i * 2 + 1] = v0 + (v1 - v0) * (Math.floor(k / 4) / (pts.length - 1));
  }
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
  'stump',
  'log',
  'fern',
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
 * @param {boolean} far
 * @return {!THREE.BufferGeometry}
 */
export function shapeOf(kind, far) {
  switch (kind) {
    case 'oak':
      return broadleaf('leaf', 5, far);
    case 'oak2':
      return broadleaf('leaf', 9, far);
    case 'lime':
      return broadleaf('lime', 7, far, 1.25);
    case 'autumn':
      return broadleaf('autumn', 6, far);
    case 'apple':
      return broadleaf('bush', 15, far, 0.9);
    case 'fir':
      return fir(3, far);
    case 'fir2':
      return fir(4, far, 0.75);
    case 'steppe':
      return steppe('steppe', 8, far);
    case 'steppe2':
      return steppe('steppe', 12, far);
    case 'dead':
      return dead(10, far);
    case 'palm':
      return palm(16, far);
    case 'bramble':
      return bramble(17, far);
    case 'bush':
      return bush('bush', 11);
    case 'shrub':
      return bush('leaf', 14);
    case 'stump':
      return stump(18);
    case 'log':
      return fallen(19, far);
    case 'fern':
      return fern(13);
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
      return palisade(20, far);
  }
  throw new Error(`no plant ${kind}`);
}

let atlas = null;

/**
 * The material all plants share: the painted atlas, cut out where it is
 * clear, lit on both sides alike and swaying in the wind. Near shapes fold
 * away beyond a distance to the camera and far shapes within it, so they
 * hand over plant by plant; ground cover shrinks into the ground instead.
 * @param {string} mode 'near', 'far' or 'cover'.
 * @param {number} near Distance where near shapes end.
 * @return {!THREE.Material}
 */
export function plantMaterial(mode, near) {
  atlas ||= atlasTexture();
  const mat = new THREE.MeshLambertMaterial({map: atlas, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true});
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = {
      get value() {
        return performance.now() / 1000;
      },
    };
    shader.uniforms.uNear = {value: near};
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float sway;
uniform float uTime;
uniform float uNear;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float d = distance(root.xz, cameraPosition.xz);
  ${foldCode(mode)}
  float ph = root.x * 0.11 + root.z * 0.07;
  transformed.x += sway * 0.012 * sin(uTime * 1.7 + ph);
  transformed.z += sway * 0.010 * sin(uTime * 1.3 + ph * 1.3);
}`
      );
    // both faces of a card share one normal, and light wraps softly round
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace(
        '#include <lights_lambert_pars_fragment>',
        THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
          'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
          'float dotNL = saturate( dot( geometryNormal, directLight.direction ) * 0.6 + 0.4 );'
        )
      );
  };
  mat.customProgramCacheKey = () => `plant-${mode}`;
  return mat;
}

/**
 * The shader line that folds plants away by distance.
 * @param {string} mode
 * @return {string}
 */
function foldCode(mode) {
  switch (mode) {
    case 'near':
      return 'if (d > uNear) transformed = vec3(0.0);';
    case 'far':
      return 'if (d < uNear) transformed = vec3(0.0);';
  }
  return 'transformed *= smoothstep(uNear, uNear * 0.75, d);';
}
