/**
 * @fileoverview The houses of Wachenroth as a Horde village: Franconian
 * timber frames, adobe and log walls on stone plinths, stitched hide roofs on
 * ribs with spiked crests, painted windows and studded doors, banners,
 * shields, torches and tusks. A few houses can be walked into.
 *
 * Each wall is cut into bays, one storey high, and each bay is painted from
 * a tile of the WALLS atlas. Walls reach up under the roof, so gables come
 * out of the same bays. Everything else uses the THINGS atlas. Both atlases
 * share one texture and material.
 *
 * Houses are merged into chunks with four levels of detail by distance from
 * the hero: small things close by, walls, roofs and trim near, merged roof
 * patches far, and merged bays very far (see CHUNKS).
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {HOUR, buildingAt, clampToWalls, fileHouse, pip, rng} from '../world.js';
import {CHIMNEYS} from './house-details.js';
import {building} from './house-geometry.js';
import {flicker, tintedMaterial} from './building-material.js';
import {list, meshOf, withTiles} from './house-mesh.js';
import {roofZ} from './house-roofs.js';
import {fileRoads} from './house-site.js';
import {paintAtlases} from './house-textures.js';
import {furnish} from './interiors.js';

// Points of interest whose house you can walk into.
const ENTER = ['townhall', 'butcher', 'bakery', 'inn', 'hq', 'church', 'adler'];
/** Houses you can walk into, with their roof groups to hide. */
export const OPEN = [];

// Houses are merged into chunks of SUPER metres, each cut into sub chunks of
// SUB metres. Far away a chunk is one coarse mesh, beyond VFAR a coarser
// one. Within NEAR metres its sub chunks show full walls and roofs, and
// within DETAIL metres also the small things: clutter, window frames,
// rafter ends, torches. HYST keeps a chunk from flipping at the edge.
const SUPER = 120;
const SUB = 60;
const NEAR = 130;
const VFAR = 330;
const DETAIL = 45;
const HYST = 15;
// Beyond this the sun's shadow map has little room left; chunks this far
// cast no shadows.
const SHADOW = 100;
// Insides show only this close to their house.
const INSIDE = 45;

/** Chunks: {far, vfar: meshes, box, close, wide, subs: [{mid, detail: meshes, box}]}. */
export const CHUNKS = [];

/**
 * The lists of a sub chunk.
 * @return {!Object}
 */
const subLists = () => ({
  mid: list(),
  cast: list(),
  detail: list(),
  shadeless: list(),
  both: list(),
  wall: list(),
  far: list(),
  vfar: list(),
  box: [Infinity, Infinity, -Infinity, -Infinity],
});

/**
 * Where a building's parts go: big pieces and lit panes (w, lit) to every
 * distance, the bays of the walls (wall) near and far, roof patches (c) and
 * beams, posts and trim (t) near, small things (d) only close by, and among
 * them flames and things under the eaves (g, n) without shadows.
 * @param {!Object} C Lists: mid, cast, both, wall, detail, shadeless.
 * @return {!Object}
 */
const target = C => ({w: C.both, wall: C.wall, c: C.cast, t: C.mid, g: C.shadeless, d: C.detail, n: C.shadeless, lit: C.both});

/**
 * Grows a box [x0, y0, x1, y1] round a building, with room to spare.
 * @param {!Array<number>} box
 * @param {!Object} b
 */
function grow(box, b) {
  box[0] = Math.min(box[0], b.x0 - 5);
  box[1] = Math.min(box[1], b.y0 - 5);
  box[2] = Math.max(box[2], b.x1 + 5);
  box[3] = Math.max(box[3], b.y1 + 5);
}

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

/**
 * A mesh whose shadow comes only from its first lists, the walls and roof
 * patches, and not from the beams, posts and trim after them.
 * ponytail: needs Object3D.onBeforeShadow (three r163+); without it the
 * whole mesh casts, which only costs triangles.
 * @param {!THREE.Material} mat
 * @param {!Array<!Object>} casting
 * @param {!Array<!Object>} rest
 * @return {!THREE.Object3D}
 */
function shadowFirst(mat, casting, rest) {
  const mesh = meshOf([...casting, ...rest], mat) || new THREE.Group();
  if (!mesh.isMesh) {
    return mesh;
  }
  const n = casting.reduce((sum, m) => sum + m.n, 0);
  const range = mesh.geometry.drawRange;
  mesh.onBeforeShadow = () => (range.count = n);
  mesh.onAfterShadow = () => (range.count = Infinity);
  return mesh;
}

let smoke = null;
let light = null;

/**
 * Builds all houses into the scene, in chunks with a level of detail for
 * every distance.
 * @param {!THREE.Scene} scene
 * @return {!Object} Tiles and material for the landmark trim and interiors.
 */
export function build(scene) {
  const {tile, map} = paintAtlases();
  const mat = tintedMaterial(map);
  withTiles({main: tile}, () => buildChunks(scene, mat));
  return {tile, mat};
}

function buildChunks(scene, mat) {
  const meshOr = (lists, shadows = true) => meshOf(lists, mat, shadows) || new THREE.Group();
  fileRoads();
  for (const poi of ENTER) {
    const b = POIat(poi);
    if (b && !b.claimed) {
      b.enter = poi;
    }
  }
  const r = rng(11);
  const supers = new Map();
  const opens = [];
  const group = new THREE.Group();
  for (const b of MAP.buildings) {
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    if (b.claimed) {
      continue; // a landmark builds this one itself
    }
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    const k = Math.floor(cx / SUPER) * 1000 + Math.floor(cy / SUPER);
    if (!supers.has(k)) {
      supers.set(k, {subs: new Map(), ups: [], box: [Infinity, Infinity, -Infinity, -Infinity]});
    }
    const S = supers.get(k);
    const j = Math.floor(cx / SUB) * 1000 + Math.floor(cy / SUB);
    if (!S.subs.has(j)) {
      S.subs.set(j, subLists());
    }
    const C = S.subs.get(j);
    const low = target(C);
    // the floors above of a house you can walk into hide while you are in
    const up = b.enter ? {mid: list(), cast: list(), both: list(), wall: list(), detail: list(), shadeless: list()} : null;
    const L = {low, up: up ? target(up) : low, far: C.far, vfar: C.vfar};
    building(L, b, r);
    fileHouse(b);
    grow(S.box, b);
    grow(C.box, b);
    if (up) {
      S.ups.push(up);
      opens.push({b, up, S});
    }
  }
  for (const S of supers.values()) {
    const subs = [...S.subs.values()];
    const chunk = {
      far: meshOr([...subs.flatMap(C => [C.far, C.wall, C.both]), ...S.ups.flatMap(up => [up.wall, up.both])], false),
      vfar: meshOr([...subs.flatMap(C => [C.vfar, C.both]), ...S.ups.map(up => up.both)], false),
      box: S.box,
      close: false,
      wide: false,
      subs: [],
    };
    chunk.far.name = 'far';
    chunk.vfar.name = 'vfar';
    group.add(chunk.far, chunk.vfar);
    for (const C of subs) {
      const sub = {
        mid: shadowFirst(mat, [C.wall, C.both, C.cast], [C.mid]),
        detail: shadowFirst(mat, [C.detail], [C.shadeless]),
        box: C.box,
        close: false,
      };
      sub.mid.visible = sub.detail.visible = false;
      sub.mid.name = 'mid';
      sub.detail.name = 'detail';
      group.add(sub.mid, sub.detail);
      chunk.subs.push(sub);
    }
    CHUNKS.push(chunk);
    S.chunk = chunk;
  }
  for (const {b, up, S} of opens) {
    const inner = list();
    furnish(target({mid: inner, cast: inner, both: inner, wall: inner, detail: inner, shadeless: inner}), b, r);
    const o = {
      b,
      chunk: S.chunk,
      up: meshOr([up.mid, up.cast, up.wall, up.both, up.detail, up.shadeless]),
      inner: meshOr([inner]),
      hit: false,
    };
    o.up.visible = o.inner.visible = false;
    o.up.name = 'up';
    o.inner.name = 'inner';
    group.add(o.up, o.inner);
    OPEN.push(o);
  }
  scene.add(group);
  smoke = smokePuffs();
  scene.add(smoke);
  light = new THREE.PointLight('#ffa040', 0, 14, 1.5);
  scene.add(light);
  // learn where the camera is, to lift the roof when it slips into a house
  smoke.onBeforeRender = (renderer, scene, camera) => eye.copy(camera.position);
  const tris = {};
  group.traverse(o => o.isMesh && (tris[o.name] = (tris[o.name] || 0) + o.geometry.attributes.position.count / 3));
  console.log(`houses: ${CHUNKS.length} chunks, triangles ${JSON.stringify(tris)}`);
}

/**
 * The building of a point of interest.
 * @param {string} name
 * @return {?Object}
 */
export function POIat(name) {
  const p = MAP.pois[name];
  return p ? buildingAt(p[0], p[1]) : null;
}

/**
 * Smoke from the chimneys: soft puffs that rise, grow and fade.
 * @return {!THREE.Points}
 */
function smokePuffs() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235,230,220,0.55)');
  grad.addColorStop(0.6, 'rgba(200,195,190,0.25)');
  grad.addColorStop(1, 'rgba(180,180,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const per = 6;
  const pos = new Float32Array(CHIMNEYS.length * per * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 2.2, transparent: true, depthWrite: false, opacity: 0.8});
  // smoke is as bright as the hour
  mat.color = HOUR.shade;
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.userData.per = per;
  return points;
}

const eye = new THREE.Vector3(0, -999, 0);
let clock = 0;
let last = performance.now();

/**
 * Called every frame with where the hero is: lifts the roof off the house
 * they are in, lets the torches flicker and the chimneys smoke.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const c of CHUNKS) {
    const d = away(c.box, x, y);
    c.close = d < NEAR + (c.close ? HYST : 0);
    c.wide = d > VFAR - (c.wide ? HYST : 0);
    c.far.visible = !c.close && !c.wide;
    c.vfar.visible = c.wide;
    for (const sub of c.subs) {
      const d = away(sub.box, x, y);
      sub.close = c.close && d < DETAIL + (sub.close ? HYST : 0);
      sub.mid.castShadow = d < SHADOW;
      sub.mid.visible = c.close;
      sub.detail.visible = sub.close;
    }
  }
  let inside = null;
  for (const o of OPEN) {
    const b = o.b;
    o.hit =
      (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p)) ||
      (eye.x > b.x0 && eye.x < b.x1 && eye.z > b.y0 && eye.z < b.y1 && eye.y < roofZ(b.R, eye.x, eye.z) + 0.4 && pip(eye.x, eye.z, b.p));
    o.up.visible = o.chunk.close && !o.hit;
    o.inner.visible = away([b.x0, b.y0, b.x1, b.y1], x, y) < INSIDE;
    // under its roof the inside lies in shade anyway
    o.inner.castShadow = o.hit;
    if (o.hit) {
      inside = b;
    }
  }
  if (light) {
    light.intensity = inside ? 30 * (0.9 + Math.random() * 0.2) : 0;
    if (inside) {
      light.position.set(inside.hearth[0], inside.hearth[1] + 1.5, inside.hearth[2]);
    }
  }
  flicker.value = 0.85 + Math.random() * 0.2;
  if (smoke) {
    // puffs only near the hero, the rest wait
    const pos = smoke.geometry.attributes.position;
    const per = smoke.userData.per;
    for (let c = 0; c < CHIMNEYS.length; c++) {
      const [cx, cy, cz] = CHIMNEYS[c];
      const near = Math.abs(cx - x) < 200 && Math.abs(cz - y) < 200;
      for (let k = 0; k < per; k++) {
        const i = c * per + k;
        if (!near) {
          pos.setXYZ(i, 0, -999, 0);
          continue;
        }
        const t = (clock * 0.25 + k / per + c * 0.37) % 1;
        pos.setXYZ(i, cx + t * 1.5 + Math.sin(t * 6 + c) * 0.3, cy + t * 5, cz + t * 0.8);
      }
    }
    pos.needsUpdate = true;
  }
}

/**
 * Pulls the camera in front of the walls of the houses you can walk into,
 * which the camera otherwise passes through. Only the ground floor counts
 * while the hero is inside, as the floors above are hidden then.
 * @param {!THREE.Vector3} head Where the camera looks at.
 * @param {!THREE.Vector3} pos The camera, moved in place.
 */
export function clampCamera(head, pos) {
  for (const {b, hit} of OPEN) {
    if (b.F) {
      clampToWalls(head, pos, b, hit ? b.F.base + b.F.sh : b.top);
    }
  }
}
