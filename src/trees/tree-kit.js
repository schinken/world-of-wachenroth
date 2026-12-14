// Geometry primitives shared by the plant and timber builders.
import * as THREE from 'three';
import {barkUV, cellUV} from './tree-textures.js';

export const TAU = Math.PI * 2;
export const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * An empty list of vertices to grow a shape in.
 * @return {!Object}
 */
export function newShape() {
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
export function geometryOf(m) {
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
export function tube(m, pts, rads, o) {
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
export function ribbon(m, spine, half, cell, o) {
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
export function card(m, c, facing, size, spin, cell, o) {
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
export function ballPoints(n, r) {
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
 * A flat disc of a picture, for the cut top of a stump or log.
 * @param {!Object} m
 * @param {!THREE.Vector3} c
 * @param {!THREE.Vector3} n Which way it faces.
 * @param {number} rad
 * @param {number} sides
 * @param {string} cell
 */
export function disc(m, c, n, rad, sides, cell) {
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
export function point(m, base, rad, h, sides, tilt) {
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
