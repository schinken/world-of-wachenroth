import * as THREE from 'three';
import {bag, corner, put} from './atlas-geometry.js';

const TAU = Math.PI * 2;

// Join adjacent rings with two triangles per side.
function connectRings(b, n, sides, ring, c, tile, glow) {
  for (let i = 0; i + 1 < n; i++) {
    for (let k = 0; k < sides; k++) {
      const q = [ring(i, k), ring(i, k + 1), ring(i + 1, k + 1), ring(i + 1, k)];
      for (const j of [0, 2, 1, 0, 3, 2]) {
        corner(b, q[j][0], q[j][1], q[j][2], q[j][3], c, tile, glow);
      }
    }
  }
}

// Each atlas specifies the length of a tile repeat and the tiles meant to
// show a single picture. The caller picks the detail level before building.
export function createAtlasShapes(REP, PICTURES) {
  function box(b, m, w, h, d, tile, c, glow, {alignGrain, omitBottom}) {
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const pic = PICTURES.includes(tile);
    const rep = REP[tile];
    // each face: normal, then the axes its u and v run along, and their sizes
    const faces = [
      [[1, 0, 0], [0, 0, -1], [0, -1, 0], d, h],
      [[-1, 0, 0], [0, 0, 1], [0, -1, 0], d, h],
      [[0, 1, 0], [1, 0, 0], [0, 0, 1], w, d],
      [[0, -1, 0], [1, 0, 0], [0, 0, -1], w, d],
      [[0, 0, 1], [1, 0, 0], [0, -1, 0], w, h],
      [[0, 0, -1], [-1, 0, 0], [0, -1, 0], w, h],
    ];
    const half = [w / 2, h / 2, d / 2];
    for (const [nn, uu, vv, du, dv] of faces) {
      if (omitBottom && nn[1] < 0) continue;
      const n = new THREE.Vector3(...nn).applyMatrix3(nm).normalize();
      const pts = [];
      for (const [su, sv] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = new THREE.Vector3(
          nn[0] * half[0] + uu[0] * su * half[0] + vv[0] * sv * half[0],
          nn[1] * half[1] + uu[1] * su * half[1] + vv[1] * sv * half[1] + h / 2,
          nn[2] * half[2] + uu[2] * su * half[2] + vv[2] * sv * half[2],
        ).applyMatrix4(m);
        let u = (su + 1) / 2;
        let v = (sv + 1) / 2;
        if (!pic) {
          u *= du / rep;
          v *= dv / rep;
          if (alignGrain && du > dv) {
            [u, v] = [v, u];
          }
        }
        pts.push([p, u, v]);
      }
      for (const k of [0, 1, 2, 0, 2, 3]) {
        corner(b, pts[k][0], n, pts[k][1], pts[k][2], c, tile, glow);
      }
    }
  }

  // Carry a ring along a path. Caps can use a separate tile.
  function tube(b, path, radii, sides, tile, c, cap, glow, {repeatAlongPath, skipBuriedCaps, mirrorStartCap}) {
    const pts = path.map(p => new THREE.Vector3(...p));
    const n = pts.length;
    const tan = pts.map((p, i) =>
      pts[Math.min(i + 1, n - 1)]
        .clone()
        .sub(pts[Math.max(i - 1, 0)])
        .normalize(),
    );
    // frames that turn as little as possible from one ring to the next
    const ref = Math.abs(tan[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const nor = [new THREE.Vector3().crossVectors(tan[0], ref).normalize()];
    for (let i = 1; i < n; i++) {
      const q = nor[i - 1].clone().sub(tan[i].clone().multiplyScalar(nor[i - 1].dot(tan[i])));
      nor.push(q.lengthSq() > 1e-9 ? q.normalize() : nor[i - 1].clone());
    }
    const dist = [0];
    for (let i = 1; i < n; i++) {
      dist.push(dist[i - 1] + pts[i].distanceTo(pts[i - 1]));
    }
    const total = dist[n - 1] || 1;
    const pic = !repeatAlongPath && PICTURES.includes(tile);
    const big = Math.max(...radii);
    const around = pic ? 1 : Math.max(1, Math.round((TAU * big) / REP[tile]));
    const ring = (i, k) => {
      const a = (k / sides) * TAU;
      const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
      const dir = nor[i]
        .clone()
        .multiplyScalar(Math.cos(a))
        .add(bi.multiplyScalar(Math.sin(a)));
      const i0 = Math.max(i - 1, 0);
      const i1 = Math.min(i + 1, n - 1);
      const slope = (radii[i1] - radii[i0]) / (dist[i1] - dist[i0] || 1);
      const normal = dir.clone().sub(tan[i].clone().multiplyScalar(slope)).normalize();
      return [
        pts[i].clone().add(dir.multiplyScalar(radii[i])),
        normal,
        (k / sides) * around,
        pic ? 1 - dist[i] / total : -dist[i] / REP[tile],
      ];
    };
    connectRings(b, n, sides, ring, c, tile, glow);
    if (cap === null) {
      return;
    }
    for (const [i, s] of [
      [0, -1],
      [n - 1, 1],
    ]) {
      // Props rooted in the ground can skip buried ends.
      if (radii[i] < 0.001 || (skipBuriedCaps && pts[i].y < -0.05)) {
        continue;
      }
      const normal = tan[i].clone().multiplyScalar(s);
      const bi = new THREE.Vector3().crossVectors(tan[i], nor[i]);
      const capPic = PICTURES.includes(cap);
      const f = capPic ? 0.5 : radii[i] / REP[cap];
      for (let k = 0; k < sides; k++) {
        const tri = [null, k, k + 1].map(kk => {
          if (kk === null) {
            return [pts[i], capPic ? 0.5 : 0, capPic ? 0.5 : 0];
          }
          const a = (kk / sides) * TAU;
          const p = pts[i]
            .clone()
            .add(nor[i].clone().multiplyScalar(Math.cos(a) * radii[i]))
            .add(bi.clone().multiplyScalar(Math.sin(a) * radii[i]));
          return [p, (capPic ? 0.5 : 0) + Math.cos(a) * f, (capPic ? 0.5 : 0) + Math.sin(a) * f * (mirrorStartCap ? s : 1)];
        });
        const order = s > 0 ? [0, 1, 2] : [0, 2, 1];
        for (const j of order) {
          corner(b, tri[j][0], normal, tri[j][1], tri[j][2], c, cap, glow);
        }
      }
    }
  }

  // Revolve a profile of [radius, height] pairs around the vertical axis.
  function lathe(b, m, profile, sides, tile, c, cap, glow, capBottom = null) {
    const part = bag();
    const n = profile.length;
    const pic = PICTURES.includes(tile);
    const big = Math.max(...profile.map(([r]) => r));
    const around = pic ? 1 : Math.max(1, Math.round((TAU * big) / REP[tile]));
    const dist = [0];
    for (let i = 1; i < n; i++) {
      dist.push(dist[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    }
    const total = dist[n - 1] || 1;
    const norm = profile.map((_, i) => {
      const a = profile[Math.max(i - 1, 0)];
      const e = profile[Math.min(i + 1, n - 1)];
      const len = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
      return [(e[1] - a[1]) / len, -(e[0] - a[0]) / len];
    });
    const vert = (i, k) => {
      const a = (k / sides) * TAU;
      const [r, y] = profile[i];
      const [nr, ny] = norm[i];
      return [
        new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
        new THREE.Vector3(Math.cos(a) * nr, ny, Math.sin(a) * nr),
        (k / sides) * around,
        pic ? 1 - dist[i] / total : -dist[i] / REP[tile],
      ];
    };
    connectRings(part, n, sides, vert, c, tile, glow);
    for (const [i, t, s] of [
      [n - 1, cap, 1],
      [0, capBottom, -1],
    ]) {
      if (t === null) {
        continue;
      }
      const [r, y] = profile[i];
      const capPic = PICTURES.includes(t);
      const up = new THREE.Vector3(0, s, 0);
      const uvOf = (x, z) => (capPic ? [0.5 + x / (2 * r), 0.5 + z / (2 * r)] : [x / REP[t], z / REP[t]]);
      for (let k = 0; k < sides; k++) {
        const a0 = (k / sides) * TAU;
        const a1 = ((k + 1) / sides) * TAU;
        const pts = [
          [0, 0],
          [Math.cos(a1) * r, Math.sin(a1) * r],
          [Math.cos(a0) * r, Math.sin(a0) * r],
        ];
        for (const [x, z] of s > 0 ? pts : [pts[0], pts[2], pts[1]]) {
          const [u, v] = uvOf(x, z);
          corner(part, new THREE.Vector3(x, y, z), up, u, v, c, t, glow);
        }
      }
    }
    put(b, part, m);
  }

  return {box, tube, lathe};
}

// Texture each triangle from the side it faces most directly.
export function projectFaces(b, geo, m, rep, tile, c, glow) {
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  geo = geo.toNonIndexed();
  const p = geo.attributes.position;
  const nn = geo.attributes.normal;
  const pv = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(p, i);
    const e1 = new THREE.Vector3().fromBufferAttribute(p, i + 1).sub(a);
    const e2 = new THREE.Vector3().fromBufferAttribute(p, i + 2).sub(a);
    const f = e1.cross(e2);
    const ax = Math.abs(f.x) > Math.abs(f.y) && Math.abs(f.x) > Math.abs(f.z) ? 0 : Math.abs(f.y) > Math.abs(f.z) ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      pv.fromBufferAttribute(p, i + k);
      nv.fromBufferAttribute(nn, i + k);
      const u = ax === 0 ? pv.z : pv.x;
      const v = ax === 1 ? pv.z : -pv.y;
      corner(b, pv, nv, u / rep, v / rep, c, tile, glow);
    }
  }
}
