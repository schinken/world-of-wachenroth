import {clamp} from '../../world.js';
import {WHITE, beam, lin} from '../house-mesh.js';
import {D, P} from './frame.js';
import {cap, face, quadH} from './geometry.js';
import {wallShade} from './walls.js';

/**
 * The height of a face's plane over a point, from three of its corners.
 * @param {!Array<number>} q Corners u, v, z, flat.
 * @return {function(number, number): number}
 */
function planeOf(q) {
  // the three corners that span the face best
  let best = [0, 3, 6];
  let size = 0;
  for (let i = 3; i < q.length; i += 3) {
    for (let j = i + 3; j < q.length; j += 3) {
      const s = Math.abs((q[i] - q[0]) * (q[j + 1] - q[1]) - (q[i + 1] - q[1]) * (q[j] - q[0]));
      if (s > size) {
        size = s;
        best = [0, i, j];
      }
    }
  }
  const [a, b, c] = best.map(k => q.slice(k, k + 3));
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  return (u, v) => a[2] - (n[0] * (u - a[0]) + n[1] * (v - a[1])) / n[2];
}

/**
 * A roof modelled face by face: slopes of slate over the eaves and verges,
 * thick edges, solar panels lying on them, the walls of the gables, caps on
 * the ridges. Corners as u, v, z in the frame, z above the street.
 * @param {!Object} K
 * @param {!Object} F
 * @param {!Object} spec eaves, slopes [[corners, ...panels]], gables
 *     [[du, dv, corners]], ridges [[u, v, z, u, v, z]], outline [[u, v]].
 * @param {!Array<number>} slate Tint of the slates.
 * @param {!Array<number>} wall Tint of the gables.
 */
export function roofByFaces(K, F, spec, slate, wall) {
  const m = K.up;
  const ol = spec.outline;
  // whether a point lies on the outline, and the outward normal there
  const onEdge = (u, v) => {
    for (let i = 0; i < ol.length; i++) {
      const [au, av] = ol[i];
      const [bu, bv] = ol[(i + 1) % ol.length];
      const len = Math.hypot(bu - au, bv - av);
      const t = ((u - au) * (bu - au) + (v - av) * (bv - av)) / (len * len);
      const d = Math.abs((u - au) * (bv - av) - (v - av) * (bu - au)) / len;
      if (t > -0.01 && t < 1.01 && d < 0.08) {
        return [(bv - av) / len, -(bu - au) / len];
      }
    }
    return null;
  };
  const shade = p => 0.8 + 0.2 * clamp((p[1] - F.z - spec.eaves) / 5, 0, 1);
  for (const [q, ...panels] of spec.slopes) {
    const z = planeOf(q);
    const pts = [];
    for (let i = 0; i < q.length; i += 3) {
      pts.push(P(F, q[i], q[i + 1], q[i + 2]));
    }
    // which way the face falls: down its slope, on the map
    const gu = z(1, 0) - z(0, 0);
    const gv = z(0, 1) - z(0, 0);
    const gl = Math.hypot(gu, gv) || 1;
    const fall = [-gu / gl, -gv / gl];
    const look = [...D(F, fall[0] * 0.5, fall[1] * 0.5)];
    look[1] = 1;
    face(m, pts, look, 'roofSlate', 1.6, 1.6, slate, shade, P(F, 0, 0, spec.eaves));
    // overhangs past the eaves and the verges, with a thick edge
    const n = q.length / 3;
    for (let i = 0; i < n; i++) {
      const a = q.slice(i * 3, i * 3 + 3);
      const b = q.slice(((i + 1) % n) * 3, ((i + 1) % n) * 3 + 3);
      const na = onEdge(a[0], a[1]);
      const nb = onEdge(b[0], b[1]);
      if (!na || !nb || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) {
        continue;
      }
      const eave = Math.abs(a[2] - spec.eaves) < 0.05 && Math.abs(b[2] - spec.eaves) < 0.05;
      // the edge's own outward normal, square to it on the map
      const el = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let o = [(b[1] - a[1]) / el, -(a[0] - b[0]) / el];
      if (o[0] * na[0] + o[1] * na[1] < 0) {
        o = [-o[0], -o[1]];
      }
      const over = eave ? 0.55 : 0.35;
      const a2 = [a[0] + o[0] * over, a[1] + o[1] * over];
      const b2 = [b[0] + o[0] * over, b[1] + o[1] * over];
      const strip = [P(F, ...a2, z(...a2)), P(F, ...b2, z(...b2)), P(F, b[0], b[1], b[2]), P(F, a[0], a[1], a[2])];
      face(m, strip, look, 'roofSlate', 1.6, 1.6, slate, 0.72, P(F, 0, 0, spec.eaves));
      const lo = strip.slice(0, 2).map(p => [p[0], p[1] - 0.22, p[2]]);
      quadH(m, lo[0], lo[1], strip[1], strip[0], 'beam', WHITE, 0.75, [0, 0, Math.min(1, el / 3), 1]);
      if (!eave) {
        // a barge board under the verge
        beam(K.tUp, [lo[0][0], lo[0][1] - 0.02, lo[0][2]], [lo[1][0], lo[1][1] - 0.02, lo[1][2]], 0.2, 'woodDark');
      }
    }
    for (const [u0, v0, u1, v1] of panels) {
      const c = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ].map(([u, v]) => P(F, u, v, z(u, v) + 0.12));
      face(K.up, c, look, 'solar', 1.05, 1.7);
      // the frame's thickness at the foot
      const foot = c.map(p => [p[0], p[1] - 0.1, p[2]]);
      for (let k = 0; k < 4; k++) {
        quadH(K.up, foot[k], foot[(k + 1) % 4], c[(k + 1) % 4], c[k], 'beam', lin('#90949a'), 0.7, [0, 0, 1, 0.2]);
      }
    }
  }
  for (const [du, dv, q] of spec.gables) {
    const pts = [];
    for (let i = 0; i < q.length; i += 3) {
      pts.push(P(F, q[i], q[i + 1], q[i + 2]));
    }
    face(m, pts, D(F, du, dv), 'plaster', 2, 2, wall, wallShade(F.z, F.z + 99), P(F, 0, 0, spec.eaves));
  }
  for (const r of spec.ridges) {
    cap(
      m,
      P(F, r[0], r[1], r[2] + 0.04),
      P(F, r[3], r[4], r[5] + 0.04),
      0.2,
      'roofSlate',
      slate.map(c => c * 0.7),
    );
  }
}
