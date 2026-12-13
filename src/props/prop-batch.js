import * as THREE from 'three';
import {groundAt, hash, lampAt} from '../world.js';
import {SMOKE, fireBag, fireMesh, flame, putFire, smokeMesh} from './prop-effects.js';
import {TAU, at, bag, put, withDetail} from './prop-kit.js';
import {KINDS, template} from './prop-templates.js';
import {CELL, GRID, PAD, atlas} from './prop-textures.js';
import {VILLAGE_CLUTTER} from './prop-village.js';

// ------------------------------------------------------------- material

let propMaterial = null;

/**
 * The one material of all props: the atlas, repeated per tile in the
 * shader, tinted by the corner colours, glowing where a corner says so.
 * @return {!THREE.Material}
 */
export function material() {
  if (propMaterial) {
    return propMaterial;
  }
  const tex = new THREE.CanvasTexture(atlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  propMaterial = new THREE.MeshLambertMaterial({map: tex, vertexColors: true, side: THREE.DoubleSide});
  propMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 tileGlow;\nflat varying vec2 vTile;\nvoid main() {\nvTile = tileGlow.xy;')
      // darker near the ground, so things sit in the grass: z is the height
      // over the ground in the prop's own space, times its scale
      .replace(
        '#include <beginnormal_vertex>',
        `float propScale = 1.0;
        #ifdef USE_BATCHING
        propScale = length(batchingMatrix[1].xyz);
        #endif
        vColor.rgb *= 0.55 + 0.45 * clamp(tileGlow.z * propScale / 1.4, 0.0, 1.0);
        #include <beginnormal_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'flat varying vec2 vTile;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `float tileNo = floor(vTile.x + 0.5);
        vec2 cellXY = vec2(mod(tileNo, ${GRID}.0), floor(tileNo / ${GRID}.0));
        vec2 dx = dFdx(vMapUv) * ${CELL - 2 * PAD}.0;
        vec2 dy = dFdy(vMapUv) * ${CELL - 2 * PAD}.0;
        float lod = clamp(0.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.0, 4.0);
        vec2 st = (cellXY * ${CELL}.0 + ${PAD}.0 + fract(vMapUv) * ${CELL - 2 * PAD}.0) / ${GRID * CELL}.0;
        diffuseColor *= textureLod(map, st, lod);`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTile.y;');
  };
  return propMaterial;
}

/**
 * Turns every triangle whose corners run the wrong way round for its
 * normals, so lighting does not flip on two-sided faces.
 * @param {!Object} b
 */
function windings(b) {
  const p = b.pos;
  const swap = (list, i, n) => {
    for (let k = 0; k < n; k++) {
      const a = (i + 1) * n + k;
      const c = (i + 2) * n + k;
      [list[a], list[c]] = [list[c], list[a]];
    }
  };
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9;
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const n = b.nor;
    const dot = nx * (n[i] + n[i + 3] + n[i + 6]) + ny * (n[i + 1] + n[i + 4] + n[i + 7]) + nz * (n[i + 2] + n[i + 5] + n[i + 8]);
    if (dot < 0) {
      swap(b.pos, 3 * t, 3);
      swap(b.nor, 3 * t, 3);
      swap(b.col, 3 * t, 3);
      swap(b.uv, 3 * t, 2);
      swap(b.tile, 3 * t, 2);
    }
  }
}

/**
 * Turns a bag into a geometry for the props material.
 * @param {!Object} b
 * @param {?function(number, number, number): number} height Height over the
 *     ground of a corner, for darkening near the ground, or null for none.
 * @return {!THREE.BufferGeometry}
 */
function geometryOf(b, height) {
  windings(b);
  const n = b.pos.length / 3;
  const tile = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    tile[3 * i] = b.tile[2 * i];
    tile[3 * i + 1] = b.tile[2 * i + 1];
    tile[3 * i + 2] = height ? height(b.pos[3 * i], b.pos[3 * i + 1], b.pos[3 * i + 2]) : 99;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  geo.setAttribute('tileGlow', new THREE.BufferAttribute(tile, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Turns a bag into a mesh with the props material, unshaded by the ground.
 * @param {!Object} b
 * @return {!THREE.Mesh}
 */
function meshOf(b) {
  const mesh = new THREE.Mesh(geometryOf(b, null), material());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ----------------------------------------------------------- instances
// Every prop is an instance of its template in one batched mesh. Pieces
// built on the spot (bridges, the dock, signposts, fence rails) are merged
// per patch of land. Each instance swaps to its far version, and small ones
// hide, by their distance from the camera.

// Where each prop stands: name, variant, matrix.
const INSTANCES = [];
const PATCH = 64;
const PATCHES = new Map();
// Flames of every fire, in world space.
const FIRES = fireBag();
// How far off, in metres, small clutter is still drawn.
const CLUTTER = [
  ['pebbles', 70],
  ['mushrooms', 90],
  ['bones', 90],
  ['crate', 130],
  ['barrel', 130],
  ['sacks', 130],
  ['bale', 150],
  ['stump', 150],
  ['grave', 150],
  ['fencePost', 180],
  ...VILLAGE_CLUTTER,
];
// Ground below a prop's origin, in its own space: rocks are sunk a little.
const SUNK = [
  ['rock', 0.25],
  ['boulder', 0.25],
];

/**
 * Builds a piece on the spot, in world space, in both versions, into the
 * bags of the patch of land it stands in.
 * @param {number} x
 * @param {number} y
 * @param {number} far Up to where it is drawn: pieces in a patch hide together.
 * @param {function(!Object)} build Adds the piece to a bag.
 */
export function onSpot(x, y, far, build) {
  const k = `${far}:${Math.floor(x / PATCH)},${Math.floor(y / PATCH)}`;
  if (!PATCHES.has(k)) {
    PATCHES.set(k, {b: bag(), low: bag(), far});
  }
  const p = PATCHES.get(k);
  build(p.b);
  withDetail(true, () => build(p.low));
}

/**
 * Stands a prop on the map.
 * @param {string} name
 * @param {number} v Variant.
 * @param {number} x
 * @param {number} y
 * @param {number=} turn
 * @param {number|!Array<number>=} s Scale.
 * @param {?number=} z Height, or null for the ground.
 * @param {number=} tilt Random lean.
 */
export function place(name, v, x, y, turn = 0, s = 1, z = null, tilt = 0) {
  const t = template(name, v);
  STATS[name] = (STATS[name] || 0) + t.b.pos.length / 9;
  (SPOTS[name] = SPOTS[name] || []).push([x, y]);
  const lean = tilt ? [(hash(x * 10, y * 10) - 0.5) * tilt, (hash(y * 10, x * 10) - 0.5) * tilt] : [0, 0];
  const m = at(x, z === null ? groundAt(x, y) : z, y, turn, s, lean[0], lean[1]);
  INSTANCES.push([name, v, m]);
  if (BATCH) {
    addInstance(name, v, m);
  }
  if (t.f.pos.length) {
    putFire(FIRES, t.f, m);
    lampAt(x, y, '#ff8a3a', 8);
  }
  if (name === 'streetLamp' || name === 'lanternPost') {
    // the cemetery's lamps burn purple and low: they stand close together
    lampAt(x, y, ...(name === 'lanternPost' && v === 2 ? ['#5a3090', 6] : ['#ffc060']));
  }
  if (name === 'campfire') {
    SMOKE.push([x, m.elements[13] + 1.2, y]);
  }
}

// The batched mesh of every prop, once built.
let BATCH = null;
// Geometry ids of each template, full and far: "name:variant" to [full, low].
const GEOS = new Map();
// Each instance's level of detail: name, id, centre, radius, limits, state
// (0 full, 1 far version, 2 hidden). Exported for tools/lod-diff.sh.
export const LODS = [];
const lastEye = new THREE.Vector3(Infinity, 0, 0);
const eye = new THREE.Vector3();

/**
 * A brazier on three legs with a fire in its bowl.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group} With userData.flame to flicker.
 */
export function brazier(x, y) {
  place('brazier', 0, x, y);
  const f = fireBag();
  flame(f, 0, 0, 0, 0.95, 1.1);
  const fire = fireMesh(f);
  // the fire's foot sits in the bowl, so scaling it keeps it there
  fire.position.y = 1.25;
  const group = new THREE.Group();
  group.add(fire);
  group.userData.flame = fire;
  group.userData.prop = true;
  group.position.set(x, groundAt(x, y), y);
  return group;
}

/**
 * A fire by itself, to put anywhere: two flames that flicker.
 * @param {number} w
 * @param {number} h
 * @return {!THREE.Mesh}
 */
export function fire(w, h) {
  const f = fireBag();
  flame(f, 0, 0, 0, w, h);
  flame(f, w * 0.3, 0, w * 0.2, w * 0.6, h * 0.7);
  return fireMesh(f);
}

/**
 * A tall war banner on a T-shaped pole. It joins the batched props, so the
 * group it returns is empty.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  place('banner', 0, x, y, hash(Math.round(x), Math.round(y)) * TAU, 1, groundAt(x, y) - 0.1);
  const group = new THREE.Group();
  group.userData.prop = true;
  return group;
}

/**
 * The geometry ids of a template, adding it to the batch the first time.
 * @param {string} name
 * @param {number} v
 * @return {!Array<number>} Full and far.
 */
function geometryIds(name, v) {
  const key = `${name}:${v}`;
  if (!GEOS.has(key)) {
    const sunk = (SUNK.find(([n]) => n === name) || [0, 0])[1];
    const height = (x, y) => y - sunk;
    const full = BATCH.addGeometry(geometryOf(template(name, v).b, height));
    const low = template(name, v, true).b;
    GEOS.set(key, [full, low.pos.length ? BATCH.addGeometry(geometryOf(low, height)) : full]);
  }
  return GEOS.get(key);
}

/**
 * Adds an instance to the batch and to the level-of-detail list.
 * @param {string} name
 * @param {number} full Geometry id.
 * @param {number} low Geometry id of the far version.
 * @param {!THREE.Matrix4} m
 * @param {?number} near Up to where it is drawn in full, or null to go by size.
 * @param {?number} far Up to where it is drawn at all, or null to go by size.
 */
function track(name, full, low, m, near, far) {
  const id = BATCH.addInstance(full);
  BATCH.setMatrixAt(id, m);
  const s = BATCH.getBoundingSphereAt(full, new THREE.Sphere()).applyMatrix4(m);
  const r = s.radius;
  near = near ?? Math.max(40, 30 * r);
  // ponytail: one limit per prop by its size; small clutter gets a fixed one
  far = Math.min(far ?? Math.max(180, 250 * r), 1500);
  LODS.push({name, id, x: s.center.x, y: s.center.y, z: s.center.z, r, near, far, full, low, state: 0});
}

/**
 * Adds one prop to the batch.
 * @param {string} name
 * @param {number} v
 * @param {!THREE.Matrix4} m
 */
function addInstance(name, v, m) {
  const [full, low] = geometryIds(name, v);
  const clutter = CLUTTER.find(([n]) => n === name);
  track(name, full, low, m, null, clutter ? clutter[1] : null);
}

/**
 * Swaps each prop to the version its distance from the camera calls for,
 * with a margin either way so nothing flickers at the limit.
 * @param {!THREE.Camera} camera
 */
function update(camera) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  if (eye.distanceToSquared(lastEye) < 0.25) {
    return;
  }
  lastEye.copy(eye);
  for (const l of LODS) {
    const d = Math.max(0, Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z) - l.r);
    const gone = d > l.far * (l.state === 2 ? 0.95 : 1.05);
    const state = gone ? 2 : d > l.near * (l.state > 0 ? 0.95 : 1.05) ? 1 : 0;
    if (state === l.state) {
      continue;
    }
    if (state === 2) {
      BATCH.setVisibleAt(l.id, false);
    } else {
      BATCH.setVisibleAt(l.id, !l.hidden);
      BATCH.setGeometryIdAt(l.id, state ? l.low : l.full);
    }
    l.state = state;
  }
}

/**
 * Shows or hides every prop of a kind: the maypole, gone while it is stolen.
 * @param {string} name
 * @param {boolean} on
 */
export function show(name, on) {
  for (const l of LODS) {
    if (l.name === name) {
      l.hidden = !on;
      BATCH.setVisibleAt(l.id, on && l.state !== 2);
    }
  }
}

/**
 * Puts every prop into one batched mesh, the flames into one mesh and the
 * smoke into another.
 * @param {!THREE.Group} group
 */
function finish(group) {
  const kinds = new Set([...INSTANCES.map(([n, v]) => `${n}:${v}`), 'banner:0', 'brazier:0']);
  const height = (x, y, z) => y - groundAt(x, z);
  const spots = [...PATCHES.values()].map(p => [geometryOf(p.b, height), p.low.pos.length ? geometryOf(p.low, height) : null, p.far]);
  let verts = 0;
  for (const k of kinds) {
    const [name, v] = k.split(':');
    verts += template(name, +v).b.pos.length / 3 + template(name, +v, true).b.pos.length / 3;
  }
  for (const [full, low] of spots) {
    verts += full.attributes.position.count + (low ? low.attributes.position.count : 0);
  }
  // room for the banners and braziers main.js adds later
  // ponytail: without WEBGL_multi_draw (some browsers) three draws each
  // visible instance in its own call; merge per patch if that ever shows
  BATCH = new THREE.BatchedMesh(INSTANCES.length + spots.length + 64, verts, 0, material());
  BATCH.sortObjects = false;
  BATCH.frustumCulled = false;
  BATCH.castShadow = true;
  BATCH.receiveShadow = true;
  BATCH.onBeforeRender = function (renderer, scene, camera, geometry, mat, g) {
    update(camera);
    THREE.BatchedMesh.prototype.onBeforeRender.call(this, renderer, scene, camera, geometry, mat, g);
  };
  BATCH.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, mat, g) {
    update(camera);
    THREE.BatchedMesh.prototype.onBeforeShadow.call(this, renderer, object, camera, shadowCamera, geometry, mat, g);
  };
  for (const k of kinds) {
    const [name, v] = k.split(':');
    geometryIds(name, +v);
  }
  for (const [name, v, m] of INSTANCES) {
    addInstance(name, v, m);
  }
  const one = new THREE.Matrix4();
  for (const [full, low, far] of spots) {
    const f = BATCH.addGeometry(full);
    track('spot', f, low ? BATCH.addGeometry(low) : f, one, 60, far);
  }
  group.add(BATCH);
  if (FIRES.pos.length) {
    group.add(fireMesh(FIRES));
  }
  if (SMOKE.length) {
    group.add(smokeMesh(SMOKE));
  }
}

export const STATS = {};

// Where each kind of prop stands, for finding them again.
export const SPOTS = {};

/**
 * Every prop in a row on flat ground, for the preview page.
 * @param {!THREE.Scene} scene
 * @param {boolean=} low Show the far versions.
 * @return {!Array<!Array>} Name and x of each.
 */
export function lineup(scene, low = false) {
  const b = bag();
  const f = fireBag();
  const out = [];
  let x = 0;
  for (const [name, n] of KINDS) {
    const t = template(name, 0, low);
    const k = name === 'spire' ? 10 : 1;
    const size =
      Math.max(
        2,
        ...template(name, 0)
          .b.pos.filter((_, i) => i % 3 === 0)
          .map(Math.abs),
      ) * k;
    x += size + 1;
    const m = at(x, 0, 0, 0, k);
    put(b, t.b, m);
    putFire(f, t.f, m);
    out.push([name, x, n, t.b.pos.length / 9]);
    if (name === 'campfire') {
      SMOKE.push([x, 1.2, 0]);
    }
    x += size + 1;
  }
  scene.add(meshOf(b), fireMesh(f), smokeMesh(SMOKE));
  return out;
}

export function addBatch(scene) {
  const group = new THREE.Group();
  finish(group);
  scene.add(group);
  STATS.meshes = group.children.length;
  STATS.tris = BATCH.geometry.attributes.position.count / 3;
}
