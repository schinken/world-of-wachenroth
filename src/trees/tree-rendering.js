// Full meshes, cards and distant billboards follow the camera.
import * as THREE from 'three';
import {FADE, bakeImpostors, cardShape, impostorMaterials, plantMaterial, shapeOf} from './tree-shapes.js';
import {cellKey, groundAt, hash} from '../world.js';

/**
 * Within this distance of the camera a plant stands as its full shape;
 * beyond it, as cards with its pictures.
 * @param {string} kind
 * @return {number}
 */
function ring(kind) {
  switch (kind) {
    case 'bush':
    case 'shrub':
    case 'drybush':
    case 'palisade':
      return 45;
    case 'stump':
    case 'log':
      return 50;
  }
  return 70;
}

/**
 * How far away the cards of a kind are drawn: 0 for kinds without cards,
 * which end at their ring. Trees go on as billboards beyond.
 * @param {string} kind
 * @return {number}
 */
function cardReach(kind) {
  switch (kind) {
    case 'stump':
    case 'log':
      return 0;
    case 'bush':
    case 'shrub':
    case 'drybush':
      return 200;
    case 'palisade':
      return 260;
  }
  return 200;
}

/**
 * Whether a kind goes on as a billboard beyond its cards, to the horizon.
 * @param {string} kind
 * @return {boolean}
 */
function lasts(kind) {
  return cardReach(kind) > 0 && !['bush', 'shrub', 'drybush', 'palisade'].includes(kind);
}

// Plants are filed in cells of this size, to find those round the camera.
const CELL = 32;
// Billboards stand in chunks of this size, so those out of view are skipped.
const FAR_CHUNK = 1000;
// The plants round the camera are refilled when it has moved this far.
const STEP = 6;

const SHAPES = new Map();
// A ball round a plant, to test against the view.
const BALL = new THREE.Sphere();
const MATS = new Map();
// The camera's x and z, for the shaders, set before each frame.
const EYE = {value: new THREE.Vector2(1e9, 1e9)};

/**
 * One shared material per mode and reach.
 * @param {string} mode
 * @param {number} reach
 * @return {!THREE.Material}
 */
export function material(mode, reach) {
  const key = `${mode} ${reach}`;
  if (!MATS.has(key)) {
    MATS.set(key, plantMaterial(mode, reach, EYE));
  }
  return MATS.get(key);
}

/**
 * The full shape of a kind, built once.
 * @param {string} kind
 * @return {!THREE.BufferGeometry}
 */
export function shape(kind) {
  if (!SHAPES.has(kind)) {
    SHAPES.set(kind, shapeOf(kind));
  }
  return SHAPES.get(kind);
}

/**
 * The placement of each plant: a matrix and a tint per plant.
 * @param {!Array<!Array<number>>} list
 * @param {!THREE.Vector3=} o Origin the matrices are relative to.
 * @return {!Object} mats (16 per plant) and cols (3 per plant).
 */
function placements(list, o = new THREE.Vector3()) {
  const mats = new Float32Array(list.length * 16);
  const cols = new Float32Array(list.length * 3);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  list.forEach(([x, y, z, w, h, turn, tr, tg, tb], i) => {
    // a slight lean, the same in every ring the plant shows in
    const [hx, hy] = [Math.round(x * 10), Math.round(y * 10)];
    e.set((hash(hx, hy) - 0.5) * 0.06, turn, (hash(hy, hx) - 0.5) * 0.06);
    m4.compose(p.set(x - o.x, z - o.y, y - o.z), q.setFromEuler(e), s.set(w, h, w));
    m4.toArray(mats, i * 16);
    cols.set([tr, tg, tb], i * 3);
  });
  return {mats, cols};
}

/**
 * Plants round the camera in one mesh, refilled with those within hi of it,
 * per plant. With a ring, the set holds full plants: those that cross the
 * ring turn into cards or back over FADE seconds, the time of the turn and
 * the side kept per plant and handed to the shader (attribute fade), and to
 * the cards too, through link.
 * @param {!THREE.Group} group
 * @param {!THREE.BufferGeometry} geo
 * @param {!THREE.Material} mat
 * @param {!Array<!Array<number>>} list
 * @param {!Float32Array} hi
 * @param {number=} ring
 * @return {!Object}
 */
function ringSet(group, geo, mat, list, hi, ring = 0) {
  const {mats, cols} = placements(list);
  const cells = new Map();
  list.forEach(([x, y], i) => {
    const k = cellKey(Math.floor(x / CELL), Math.floor(y / CELL));
    cells.has(k) || cells.set(k, []);
    cells.get(k).push(i);
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  mesh.visible = false;
  group.add(mesh);
  const set = {mesh, list, mats, cols, cells, hi, reach: hi.reduce((a, b) => Math.max(a, b), 0), ring, extra: null, link: null, shown: []};
  if (ring) {
    // long ago, into cards
    set.extra = new Float32Array(list.length * 2).map((v, i) => (i % 2 ? 0 : -1e9));
    geo.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2));
  }
  return set;
}

/**
 * Refills a ring set with the plants round a point.
 * @param {!Object} set From ringSet.
 * @param {number} cx
 * @param {number} cy
 * @param {number} now Seconds, as the shaders count them.
 */
function refill(set, cx, cy, now) {
  const {list, cells, hi, reach, ring, extra} = set;
  const before = new Set(set.shown);
  const shown = [];
  for (let j = Math.floor((cy - reach) / CELL); j <= Math.floor((cy + reach) / CELL); j++) {
    for (let i = Math.floor((cx - reach) / CELL); i <= Math.floor((cx + reach) / CELL); i++) {
      for (const k of cells.get(cellKey(i, j)) || []) {
        const d = Math.hypot(list[k][0] - cx, list[k][1] - cy);
        if (d >= hi[k]) {
          continue;
        }
        if (ring) {
          before.delete(k);
          turn(set, k, d < ring, now);
          // gone into cards a while ago
          if (!extra[k * 2 + 1] && now - extra[k * 2] >= FADE) {
            continue;
          }
        }
        shown.push(k);
      }
    }
  }
  // full plants left far behind at a jump turn into cards at once
  if (ring) {
    for (const k of before) {
      turn(set, k, false, -1e9);
    }
  }
  set.shown = shown;
}

/**
 * Puts the plants of a ring set into its mesh; with a view, only those in
 * it.
 * @param {!Object} set
 * @param {?THREE.Frustum} view
 */
function put(set, view) {
  const {mesh, list, mats, cols, shown, extra} = set;
  const m = mesh.instanceMatrix.array;
  const c = mesh.instanceColor.array;
  const attr = extra && mesh.geometry.attributes[set.ring ? 'fade' : 'imp'];
  const size = attr ? attr.itemSize : 0;
  let n = 0;
  for (const k of shown) {
    const [x, y, z, w, h] = list[k];
    BALL.center.set(x, z + h * 0.5, y);
    BALL.radius = Math.max(w, h) * 0.75;
    if (view && !view.intersectsSphere(BALL)) {
      continue;
    }
    m.set(mats.subarray(k * 16, k * 16 + 16), n * 16);
    c.set(cols.subarray(k * 3, k * 3 + 3), n * 3);
    if (attr) {
      attr.array.set(extra.subarray(k * size, k * size + size), n * size);
    }
    n++;
  }
  mesh.count = n;
  mesh.visible = n > 0;
  for (const a of [mesh.instanceMatrix, mesh.instanceColor, attr]) {
    if (a) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/**
 * Turns a full plant into cards or back, if it is not that already: notes
 * when, for its full shape and for its cards.
 * @param {!Object} set
 * @param {number} k
 * @param {boolean} inside
 * @param {number} now
 */
function turn(set, k, inside, now) {
  const {extra, link} = set;
  if (Boolean(extra[k * 2 + 1]) === inside) {
    return;
  }
  extra[k * 2] = now;
  extra[k * 2 + 1] = inside ? 1 : 0;
  if (link) {
    link.data.set([now, inside ? 1 : 0], (link.offset + k) * 4 + 1);
  }
}

/**
 * The plants of every kind, in rings round the camera: full shapes near,
 * cards with baked pictures beyond, and trees as billboards to the horizon,
 * which stand still in big chunks. Full plants and cards turn into each
 * other over a moment; cards dissolve into billboards over a band. The rings
 * are filled a step wider, as the camera may move a step before they are
 * refilled. The cards reach in to the camera, unseen, to cast the shadows
 * of the full plants too.
 * @param {!THREE.Group} group
 * @param {!Map<string, !Array<!Array<number>>>} beds
 * @return {!Array<!Object>} The ring sets, to refill in order.
 */
export function rings(group, beds) {
  const near = new Map();
  for (const [kind, list] of beds) {
    const set = ringSet(group, shape(kind), material('near', 0), list, new Float32Array(list.length).fill(ring(kind) + STEP), ring(kind));
    // the cards cast the shadows of plants that have cards
    set.mesh.castShadow = !cardReach(kind);
    near.set(kind, set);
  }
  const kinds = [...beds.keys()].filter(kind => cardReach(kind) > 0);
  const t0 = performance.now();
  const bake = bakeImpostors(
    kinds,
    shape,
    kinds.map(kind => kind === 'palisade'),
  );
  window.bakeMs = Math.round(performance.now() - t0);
  // the cards, all kinds in one ring: kind, when the full plant turned, and
  // whether into the full plant, and how far they reach
  const all = kinds.flatMap((kind, k) => beds.get(kind).map(it => [it, k, kind]));
  const imp = new Float32Array(all.flatMap(([, k, kind]) => [k, -1e9, 0, cardReach(kind)]));
  let offset = 0;
  for (const kind of kinds) {
    near.get(kind).link = {data: imp, offset};
    offset += beds.get(kind).length;
  }
  const [mat, depth] = impostorMaterials(bake, EYE, false);
  const geo = cardShape(true);
  geo.setAttribute('imp', new THREE.InstancedBufferAttribute(new Float32Array(imp.length), 4));
  const cards = ringSet(
    group,
    geo,
    mat,
    all.map(a => a[0]),
    new Float32Array(all.map(a => cardReach(a[2]) + STEP)),
  );
  cards.extra = imp;
  cards.mesh.customDepthMaterial = depth;
  // the billboards, dissolving in where the cards end
  const [board] = impostorMaterials(bake, EYE, true);
  const far = all.filter(a => lasts(a[2]));
  const chunks = new Map();
  for (const a of far) {
    const key = cellKey(Math.floor(a[0][0] / FAR_CHUNK), Math.floor(a[0][1] / FAR_CHUNK));
    chunks.has(key) || chunks.set(key, []);
    chunks.get(key).push(a);
  }
  for (const items of chunks.values()) {
    const o = centreOf(items[0][0], FAR_CHUNK);
    const {mats, cols} = placements(
      items.map(a => a[0]),
      o,
    );
    const geo = cardShape(false);
    geo.setAttribute(
      'imp',
      new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(([, k, kind]) => [k, cardReach(kind), 0, 0])), 4),
    );
    const mesh = new THREE.InstancedMesh(geo, board, items.length);
    mesh.instanceMatrix.array.set(mats);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
    mesh.position.copy(o);
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return [...near.values(), cards];
}

/**
 * The centre of the chunk a plant stands in, on the ground.
 * @param {!Array<number>} it
 * @param {number} size
 * @return {!THREE.Vector3}
 */
function centreOf(it, size) {
  const x = (Math.floor(it[0] / size) + 0.5) * size;
  const y = (Math.floor(it[1] / size) + 0.5) * size;
  return new THREE.Vector3(x, groundAt(x, y), y);
}

export function followCamera(scene, sets, refillCover) {
  let [lx, ly] = [Infinity, Infinity];
  const full = sets.filter(set => set.ring);
  const cards = sets.filter(set => !set.ring);
  /**
   * Fills the rings round a point.
   * @param {number} x
   * @param {number} z
   */
  function around(x, z) {
    [lx, ly] = [x, z];
    for (const set of sets) {
      refill(set, x, z, performance.now() / 1000);
    }
    for (const set of cards) {
      put(set, null);
    }
    refillCover(x, z);
  }
  const view = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const last = new THREE.Matrix4();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) {
    before.call(this, renderer, sc, camera, ...rest);
    const {x, z} = camera.position;
    EYE.value.set(x, z);
    const moved = Math.hypot(x - lx, z - ly) >= STEP;
    if (moved) {
      around(x, z);
    }
    // full plants only in view; their shadows come from the cards
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (moved || !m4.equals(last)) {
      last.copy(m4);
      view.setFromProjectionMatrix(m4);
      for (const set of full) {
        put(set, set.mesh.castShadow ? null : view);
      }
    }
  };
  return around;
}
