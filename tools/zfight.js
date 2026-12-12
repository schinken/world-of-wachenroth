// Finds faces that z-fight: two triangles of the building meshes facing the
// same way, overlapping, and closer than `GAP` metres apart. Run in the game
// page: node tools/shot.js --js "$(cat tools/zfight.js)" --out shots/z.png
// Pass globalThis.ZF = {x, y, r} to look only around a point.
const GAP = 0.03;
const {x: cx, y: cy, r: cr} = globalThis.ZF || {x: 1505, y: 986, r: 40};
const tris = [];
for (const top of wow.scene.children) {
  if (top.userData.part !== 'houses' && top.userData.part !== 'landmarks') {
    continue;
  }
  top.updateMatrixWorld(true);
  top.traverseVisible(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) {
      return;
    }
    const p = o.geometry.attributes.position;
    const uvs = o.geometry.attributes.uv;
    const idx = o.geometry.index;
    const n = idx ? idx.count : p.count;
    const m = o.matrixWorld.elements;
    const v = i => {
      const k = idx ? idx.getX(i) : i;
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    };
    for (let i = 0; i < n; i += 3) {
      const a = v(i);
      if (Math.hypot(a[0] - cx, a[2] - cy) > cr) {
        continue;
      }
      const b = v(i + 1);
      const c = v(i + 2);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const len = Math.hypot(...nn);
      if (len < 1e-4) {
        continue;
      }
      const nrm = nn.map(q => q / len);
      const k0 = idx ? idx.getX(i) : i;
      const uv = uvs ? [uvs.getX(k0), uvs.getY(k0)].map(q => Math.round(q * 200) / 200).join(',') : '';
      const k1 = idx ? idx.getX(i + 1) : i + 1;
      const k2 = idx ? idx.getX(i + 2) : i + 2;
      const uvc = uvs ? [k0, k1, k2].map(q => [uvs.getX(q), uvs.getY(q)]) : null;
      tris.push({
        uv,
        uvc,
        a,
        b,
        c,
        nrm,
        d: nrm[0] * a[0] + nrm[1] * a[1] + nrm[2] * a[2],
        mesh: (o.parent && o.parent.name ? o.parent.name + '/' : '') + (o.name || o.uuid.slice(0, 6)),
        mat: o.material.uuid ? o.material.uuid.slice(0, 6) : '?',
        area: len / 2,
      });
    }
  });
}
// a triangle's centre lies inside the other, both face the same way, planes close
const inside = (t, q) => {
  const [a, b, c] = [t.a, t.b, t.c];
  const ax =
    Math.abs(t.nrm[0]) > Math.abs(t.nrm[2])
      ? Math.abs(t.nrm[0]) > Math.abs(t.nrm[1])
        ? 0
        : 1
      : Math.abs(t.nrm[2]) > Math.abs(t.nrm[1])
        ? 2
        : 1;
  const [i, j] = [0, 1, 2].filter(k => k !== ax);
  const s = (p1, p2, p3) => (p1[i] - p3[i]) * (p2[j] - p3[j]) - (p2[i] - p3[i]) * (p1[j] - p3[j]);
  const d1 = s(q, a, b);
  const d2 = s(q, b, c);
  const d3 = s(q, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
const hits = [];
for (let k = 0; k < tris.length; k++) {
  const t = tris[k];
  const cen = [0, 1, 2].map(q => (t.a[q] + t.b[q] + t.c[q]) / 3);
  for (let l = 0; l < tris.length; l++) {
    const q = tris[l];
    if (l === k || q.area < t.area || t.nrm[0] * q.nrm[0] + t.nrm[1] * q.nrm[1] + t.nrm[2] * q.nrm[2] < 0.99) {
      continue;
    }
    const gap = Math.abs(q.nrm[0] * cen[0] + q.nrm[1] * cen[1] + q.nrm[2] * cen[2] - q.d);
    const uvMid = r => (r.uvc ? [0, 1].map(j => (r.uvc[0][j] + r.uvc[1][j] + r.uvc[2][j]) / 3) : [0, 0]);
    const sameLook = Math.hypot(uvMid(t)[0] - uvMid(q)[0], uvMid(t)[1] - uvMid(q)[1]) < 0.002 && t.mat === q.mat;
    if (gap < GAP && !sameLook && inside(q, cen)) {
      hits.push({
        at: cen.map(v => Math.round(v * 10) / 10),
        gap: Math.round(gap * 1000) / 1000,
        meshes: [t.mesh, q.mesh],
        area: Math.round(t.area * 100) / 100,
        n: t.nrm.map(v => Math.round(v * 100) / 100),
        uv: [t.uv, q.uv],
        qa: Math.round(q.area * 100) / 100,
        ys: [t.a[1], t.b[1], t.c[1], q.a[1], q.b[1], q.c[1]].map(v => Math.round(v * 100) / 100),
        qv: [q.a, q.b, q.c].map(p => p.map(v => Math.round(v * 100) / 100)),
        quv: q.uvc,
        tuv: t.uvc,
      });
      break;
    }
  }
}
const by = {};
for (const h of hits) {
  const k = h.meshes.join(' vs ') + ' gap ' + h.gap;
  by[k] = (by[k] || 0) + 1;
}
return {
  zero: hits.filter(h => h.gap < 0.005).slice(0, 5),
  thin: hits.filter(h => h.gap >= 0.005 && h.gap < 0.025).slice(0, 30),
  triangles: tris.length,
  fighting: hits.length,
  by: Object.entries(by)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15),
  sample: hits.slice(0, 6),
};
