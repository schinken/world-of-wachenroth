/**
 * @fileoverview Tools to build the actors: smooth tubes ("lofts") and flat
 * cut-outs ("slabs") glued into one skinned mesh per model, and a small set of
 * brushes to hand-paint their textures on a canvas.
 */

import * as THREE from 'three';

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);

/**
 * Seeded random numbers between 0 and 1.
 * @param {number} seed
 * @return {function(): number}
 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------- geometry

/**
 * An empty model under construction.
 * @param {number} size Texture size in pixels, for the tiles.
 * @param {number=} detail Share of the drawn segments round each tube; below
 *     0.5 every other ring is left out as well.
 * @return {!Object}
 */
export function kit(size, detail = 1) {
  return {size, detail, bones: [], names: new Map(), pos: [], nrm: [], uv: [], skin: [], weight: [], index: []};
}

/**
 * How many segments go round a tube at a level of detail: even, so the front
 * and back keep a corner each, and never fewer than four.
 * @param {number} seg As drawn at full detail.
 * @param {number} detail
 * @return {number}
 */
function segments(seg, detail) {
  if (detail >= 1) {
    return seg;
  }
  return Math.max(4, 2 * Math.round((seg * detail) / 2));
}

/**
 * Adds a bone.
 * @param {!Object} k
 * @param {string} name
 * @param {?string} parent
 * @param {!Array<number>} at Where it sits in the rest pose, model space.
 */
export function bone(k, name, parent, at) {
  k.names.set(name, k.bones.length);
  k.bones.push({name, parent: parent === null ? -1 : k.names.get(parent), at});
}

/**
 * A matrix that stands a part built along +y at a point, pointing its +y
 * along dir and turning it about that axis.
 * @param {!Array<number>} at
 * @param {!Array<number>=} dir
 * @param {number=} spin
 * @param {number=} scale
 * @return {!THREE.Matrix4}
 */
export function aim(at, dir = [0, 1, 0], spin = 0, scale = 1) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, new V3(...dir).normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
  return new THREE.Matrix4().compose(new V3(...at), q, new V3(scale, scale, scale));
}

/**
 * Where a corner of a part lands in the texture.
 * @param {!Object} k
 * @param {!Array<number>} tile x, y, w, h in canvas pixels.
 * @param {number} u 0..1 across.
 * @param {number} v 0..1 up.
 */
function pushUv(k, tile, u, v) {
  // stay a little inside the tile so neighbours do not bleed in
  u = 0.02 + u * 0.96;
  v = 0.02 + v * 0.96;
  k.uv.push((tile[0] + u * tile[2]) / k.size, 1 - (tile[1] + (1 - v) * tile[3]) / k.size);
}

/**
 * Which bones move a corner: one bone, or two blended.
 * @param {!Object} k
 * @param {string} a
 * @param {string=} b
 * @param {number=} w Weight of b.
 */
function pushSkin(k, a, b, w = 0) {
  const ia = k.names.get(a);
  const ib = b ? k.names.get(b) : 0;
  if (ia === undefined || ib === undefined) {
    throw new Error(`no bone ${a} ${b}`);
  }
  k.skin.push(ia, ib, 0, 0);
  k.weight.push(1 - w, w, 0, 0);
}

/**
 * Adds a list of corners with their triangles, computing smooth normals where
 * corners share a place (`same` maps a corner to the one it doubles).
 * @param {!Object} k
 * @param {!Array<!THREE.Vector3>} pts
 * @param {!Array<number>} tris Local corner indices.
 * @param {!Array<number>} same
 * @param {?THREE.Matrix4} matrix
 */
function pushMesh(k, pts, tris, same, matrix) {
  const acc = pts.map(() => new V3());
  const e1 = new V3();
  const e2 = new V3();
  for (let i = 0; i < tris.length; i += 3) {
    const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
    e1.subVectors(pts[b], pts[a]);
    e2.subVectors(pts[c], pts[a]);
    const n = e1.cross(e2);
    acc[same[a]].add(n);
    acc[same[b]].add(n);
    acc[same[c]].add(n);
  }
  const normalMatrix = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
  const base = k.pos.length / 3;
  pts.forEach((p, i) => {
    const n = acc[same[i]].clone().normalize();
    if (matrix) {
      p.applyMatrix4(matrix);
      n.applyMatrix3(normalMatrix).normalize();
    }
    k.pos.push(p.x, p.y, p.z);
    k.nrm.push(n.x, n.y, n.z);
  });
  for (const i of tris) {
    k.index.push(base + i);
  }
}

/**
 * Adds a smooth tube through rings. Each ring: `at` its centre, `r` its
 * radius or [side, front, back], `sq` how square it is (2 round, 4 boxy),
 * `bone` and optionally `to` and `w` to blend into a second bone. The
 * texture wraps around it: u 0.5 is the front, v runs from the first ring
 * (0) to the last (1).
 * @param {!Object} k
 * @param {!Array<!Object>} rings
 * @param {!Object} o seg, front [x,y,z], tile, flip, sq, cap [start, end],
 *     dome, shape(p, u, v, ring), matrix, bone
 */
export function loft(k, rings, o) {
  const seg = segments(o.seg || 10, k.detail);
  // far away, every other ring of a long tube goes (the ends stay)
  const kept = rings.map((r, i) => i).filter(i => k.detail >= 0.5 || rings.length < 4 || i % 2 === 0 || i === rings.length - 1);
  rings = kept.map(i => rings[i]);
  const front = new V3(...(o.front || [0, 0, 1]));
  const pts = rings.map(r => new V3(...r.at));
  const n = rings.length;
  const len = [0];
  for (let i = 1; i < n; i++) {
    len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const total = len[n - 1] || 1;
  const out = [];
  const same = [];
  const tris = [];
  const cap = o.cap || [true, true];
  const tangents = [];
  rings.forEach((ring, i) => {
    const t = pts[Math.min(i + 1, n - 1)]
      .clone()
      .sub(pts[Math.max(i - 1, 0)])
      .normalize();
    tangents.push(t);
    const a = front.clone().addScaledVector(t, -front.dot(t)).normalize();
    const b = new V3().crossVectors(t, a);
    const r = typeof ring.r === 'number' ? [ring.r, ring.r, ring.r] : ring.r;
    const [rs, rf, rb = rf] = r;
    const e = 2 / (ring.sq || o.sq || 2);
    const v = len[i] / total;
    for (let j = 0; j <= seg; j++) {
      const u = j / seg;
      const th = Math.PI + u * Math.PI * 2;
      const c = Math.sign(Math.cos(th)) * Math.abs(Math.cos(th)) ** e;
      const s = Math.sign(Math.sin(th)) * Math.abs(Math.sin(th)) ** e;
      const p = pts[i]
        .clone()
        .addScaledVector(a, c * (c > 0 ? rf : rb))
        .addScaledVector(b, s * rs);
      if (o.shape) {
        o.shape(p, u, v, kept[i], j);
      }
      same.push(j === seg ? i * (seg + 1) : out.length);
      out.push(p);
      pushUv(k, o.tile, o.flip ? 1 - u : u, v);
      pushSkin(k, ring.bone || o.bone, ring.to, ring.w);
    }
  });
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + 1;
      const c = a + seg + 2;
      const d = a + seg + 1;
      tris.push(a, b, c, a, c, d);
    }
  }
  for (const end of [0, 1]) {
    if (!cap[end]) {
      continue;
    }
    const i = end ? n - 1 : 0;
    const ring = rings[i];
    const r = typeof ring.r === 'number' ? ring.r : (ring.r[0] + ring.r[1]) / 2;
    const p = pts[i].clone().addScaledVector(tangents[i], (end ? 1 : -1) * r * (o.dome ?? 0.4));
    const centre = out.length;
    same.push(centre);
    out.push(p);
    pushUv(k, o.tile, 0.5, end);
    pushSkin(k, ring.bone || o.bone, ring.to, ring.w);
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      if (end === 1) {
        tris.push(centre, a, a + 1);
      } else {
        tris.push(centre, a + 1, a);
      }
    }
  }
  pushMesh(k, out, tris, same, o.matrix || null);
}

/**
 * Adds a flat cut-out: an outline in the xy plane, given a thickness in z.
 * Texture is mapped flat across the outline.
 * @param {!Object} k
 * @param {!Array<!Array<number>>} outline Corners counter-clockwise.
 * @param {number} depth
 * @param {!Object} o tile, bone, matrix, bulge (how much the middle swells)
 */
export function slab(k, outline, depth, o) {
  if (THREE.ShapeUtils.isClockWise(outline.map(p => new THREE.Vector2(...p)))) {
    outline = outline.slice().reverse();
  }
  const xs = outline.map(p => p[0]);
  const ys = outline.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const reach = Math.max(x1 - x0, y1 - y0) / 2 || 1;
  const faces = THREE.ShapeUtils.triangulateShape(
    outline.map(p => new THREE.Vector2(...p)),
    [],
  );
  const m = outline.length;
  const pts = [];
  const same = [];
  const tris = [];
  for (const side of [1, -1]) {
    for (const [x, y] of outline) {
      same.push(pts.length);
      const swell = o.bulge ? o.bulge * (1 - Math.min(1, Math.hypot(x - cx, y - cy) / reach)) : 0;
      pts.push(new V3(x, y, side * (depth / 2 + swell)));
      pushUv(k, o.tile, (x - x0) / (x1 - x0 || 1), (y - y0) / (y1 - y0 || 1));
      pushSkin(k, o.bone);
    }
  }
  for (let [a, b, c] of faces) {
    const [pa, pb, pc] = [outline[a], outline[b], outline[c]];
    if ((pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]) < 0) {
      [b, c] = [c, b];
    }
    tris.push(a, b, c, m + a, m + c, m + b);
  }
  // sides get their own corners so the edge stays crisp
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const base = pts.length;
    for (const [idx, z] of [
      [i, 1],
      [j, 1],
      [j, -1],
      [i, -1],
    ]) {
      same.push(pts.length);
      pts.push(new V3(outline[idx][0], outline[idx][1], (z * depth) / 2));
      pushUv(k, o.tile, (outline[idx][0] - x0) / (x1 - x0 || 1), (outline[idx][1] - y0) / (y1 - y0 || 1));
      pushSkin(k, o.bone);
    }
    tris.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }
  pushMesh(k, pts, tris, same, o.matrix || null);
}

/**
 * Adds a cone: a spike, tusk, horn or claw.
 * @param {!Object} k
 * @param {!Array<number>} at Base.
 * @param {!Array<number>} dir
 * @param {number} len
 * @param {number} r Radius at the base.
 * @param {!Object} o tile, bone, seg, bend (sideways curve at the tip, [x,z])
 */
export function horn(k, at, dir, len, r, o) {
  const bend = o.bend || [0, 0];
  const rings = [0, 0.35, 0.7, 1].map(t => ({
    at: [bend[0] * t * t * len, t * len, bend[1] * t * t * len],
    r: Math.max(0.002, r * (1 - t) ** 0.9),
  }));
  loft(k, rings, {seg: o.seg || 6, tile: o.tile, bone: o.bone, cap: [true, false], matrix: aim(at, dir, o.spin || 0)});
}

/**
 * Turns the built parts into a geometry and a list of bones to copy.
 * @param {!Object} k
 * @return {!Object} geo and bone specs
 */
export function finish(k) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(k.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(k.uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(k.skin, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(k.weight, 4));
  geo.setIndex(k.index);
  return {geo, bones: k.bones};
}

/**
 * Makes one skinned mesh with its own bones from a finished model.
 * @param {!Object} built from finish()
 * @param {!THREE.Material} material
 * @param {number} radius Of the sphere that holds the model in any pose.
 * @return {!Object} mesh and bones by name
 */
export function skinned(built, material, radius) {
  const bones = built.bones.map(b => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    return bone;
  });
  const by = {};
  built.bones.forEach((b, i) => {
    const bone = bones[i];
    by[b.name] = bone;
    if (b.parent < 0) {
      bone.position.set(...b.at);
      return;
    }
    const p = built.bones[b.parent].at;
    bone.position.set(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]);
    bones[b.parent].add(bone);
  });
  const mesh = new THREE.SkinnedMesh(built.geo, material);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new V3(0, radius * 0.5, 0), radius);
  for (const b of bones) {
    b.userData.rest = b.position.clone();
  }
  return {mesh, bones: by};
}

// ------------------------------------------------------------- painting

/**
 * A canvas to paint a texture on.
 * @param {number} size
 * @return {!CanvasRenderingContext2D}
 */
export function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d');
}

/**
 * The finished texture of a painted canvas.
 * @param {!CanvasRenderingContext2D} g
 * @return {!THREE.CanvasTexture}
 */
export function texture(g) {
  const t = new THREE.CanvasTexture(g.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Fills a tile with a vertical gradient, light at the top.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r x, y, w, h
 * @param {!Array<string>} stops Colours from top to bottom.
 */
export function fill(g, r, stops) {
  const grad = g.createLinearGradient(0, r[1], 0, r[1] + r[3]);
  stops.forEach((c, i) => grad.addColorStop(i / Math.max(1, stops.length - 1), c));
  g.fillStyle = grad;
  g.fillRect(r[0], r[1], r[2], r[3]);
}

/**
 * Fills a tile with a horizontal gradient: the front (middle) lit, the back
 * (edges) darker.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {string} edge
 * @param {number} alpha
 */
export function roundShade(g, r, edge, alpha) {
  const grad = g.createLinearGradient(r[0], 0, r[0] + r[2], 0);
  grad.addColorStop(0, edge);
  grad.addColorStop(0.3, 'rgba(0,0,0,0)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0)');
  grad.addColorStop(1, edge);
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(r[0], r[1], r[2], r[3]);
  g.globalAlpha = 1;
}

/**
 * Soft round blots of colour: a painterly, mottled surface.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {!Array<string>} colors
 * @param {number} count
 * @param {number} size Largest radius in pixels.
 * @param {number} alpha
 * @param {function(): number} rand
 */
export function mottle(g, r, colors, count, size, alpha, rand) {
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  for (let i = 0; i < count; i++) {
    const x = r[0] + rand() * r[2];
    const y = r[1] + rand() * r[3];
    const s = size * (0.3 + rand() * 0.7);
    const grad = g.createRadialGradient(x, y, 0, x, y, s);
    grad.addColorStop(0, colors[Math.floor(rand() * colors.length)]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.restore();
}

/**
 * Short brush strokes: fur, hair, grain.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {!Array<string>} colors
 * @param {number} count
 * @param {number} len
 * @param {number} width
 * @param {number} angle Direction in radians, 0 is down the tile.
 * @param {number} jitter
 * @param {function(): number} rand
 */
export function strokes(g, r, colors, count, len, width, angle, jitter, rand) {
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = r[0] + rand() * r[2];
    const y = r[1] + rand() * r[3];
    const a = angle + (rand() - 0.5) * jitter;
    const l = len * (0.5 + rand() * 0.7);
    g.strokeStyle = colors[Math.floor(rand() * colors.length)];
    g.lineWidth = width * (0.6 + rand() * 0.8);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.sin(a) * l * 0.5 + (rand() - 0.5) * width * 2,
      y + Math.cos(a) * l * 0.5,
      x + Math.sin(a) * l,
      y + Math.cos(a) * l,
    );
    g.stroke();
  }
  g.restore();
}

/**
 * A soft lit or shaded ellipse: a muscle, a bulge, a highlight.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {string} color
 * @param {number} alpha
 * @param {number=} turn
 */
export function blob(g, x, y, rx, ry, color, alpha, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(1, ry / rx);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * A painted line, as a crease, seam or scar.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<!Array<number>>} pts
 * @param {string} color
 * @param {number} width
 * @param {number=} alpha
 */
export function line(g, pts, color, width, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(...pts[0]);
  for (const p of pts.slice(1)) {
    g.lineTo(...p);
  }
  g.stroke();
  g.restore();
}

/**
 * A stitched seam: short dashes.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {string} color
 * @param {number} step
 */
export function stitches(g, x0, y0, x1, y1, color, step) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
  g.save();
  g.strokeStyle = color;
  g.lineWidth = step * 0.28;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.25) / n;
    const t2 = (i + 0.6) / n;
    g.beginPath();
    g.moveTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    g.lineTo(x0 + (x1 - x0) * t2, y0 + (y1 - y0) * t2);
    g.stroke();
  }
  g.restore();
}

/**
 * A rivet or stud with a highlight.
 * @param {!CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {string} color
 */
export function rivet(g, x, y, r, color) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  g.arc(x + r * 0.25, y + r * 0.3, r * 1.1, 0, Math.PI * 2);
  g.fill();
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, '#fffbe8');
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, '#1a1410');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/**
 * Darkens the top and bottom edges of a tile, like a soft shadow where parts
 * meet.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {number} top Share of the height darkened at the top.
 * @param {number} bottom
 * @param {number} alpha
 */
export function edges(g, r, top, bottom, alpha) {
  const grad = g.createLinearGradient(0, r[1], 0, r[1] + r[3]);
  grad.addColorStop(0, `rgba(10,5,0,${alpha})`);
  grad.addColorStop(Math.max(0.001, top), 'rgba(10,5,0,0)');
  grad.addColorStop(Math.min(0.999, 1 - bottom), 'rgba(10,5,0,0)');
  grad.addColorStop(1, `rgba(10,5,0,${alpha})`);
  g.fillStyle = grad;
  g.fillRect(r[0], r[1], r[2], r[3]);
}
