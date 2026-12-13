/**
 * @fileoverview Machines: Röckelein's concrete mixers and dumper, steam
 * tractors with wagons, the fire brigade's pump wagon, a drinks lorry, a
 * digger and the dwarf cars parked about the village; a few of them drive
 * slowly along the roads, keeping to the right, puffing smoke, and stop for
 * the hero.
 *
 * Every machine is one instance of one batched mesh for its body plus one
 * per wheel (and drum), so all of them together are a single draw call.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {smokeSprite} from '../props/prop-textures.js';
import {LODS as PROP_LODS, standAt} from '../props/props.js';
import {NPCS} from '../quests.js';
import {CAR_COLORS, geometryOf, material, model, partBag} from './vehicle-models.js';
import {HOUR, POI, blocked, fileTrunk, freeSpot, hash, rng, unfileTrunk} from '../world.js';

const TAU = Math.PI * 2;
// Beyond this the machines are not drawn; beyond NEAR they are coarse.
const FAR = 200;
const NEAR = 55;
// The roads each driver keeps to.
const TOWN_ROADS = ['residential', 'living_street', 'unclassified', 'tertiary', 'secondary'];
const FIELD_ROADS = ['track', 'unclassified', 'tertiary', 'secondary'];
const ROADS_DRIVEN = [...new Set([...TOWN_ROADS, ...FIELD_ROADS])];

// Every machine: its model, where it is, and its instances in the batch.
export const VEHICLES = [];
let BATCH = null;
// Geometry ids by model or part name: [full, far].
const GEOS = new Map();
// Built models by name.
const MODELS = new Map();
// Whoever else the drivers stop for: anything with x and y, e.g. villagers
// walking about (ambient.js may push them here). The hero is always one.
export const BLOCKERS = [];
// Circles taken by parked machines and quest givers: x, y, r.
const TAKEN = [];
let clock = 0;

// ------------------------------------------------------------- the batch

/**
 * A built model, by name.
 * @param {string} name
 * @return {!Object}
 */
function spec(name) {
  if (!MODELS.has(name)) {
    MODELS.set(name, model(name, false));
  }
  return MODELS.get(name);
}

/**
 * The full and far geometries of a model or part.
 * @param {string} name
 * @param {boolean} part
 * @return {!Array<!THREE.BufferGeometry>}
 */
function geometries(name, part) {
  if (part) {
    return [geometryOf(partBag(name, false), false), geometryOf(partBag(name, true), false)];
  }
  return [geometryOf(spec(name).body, true), geometryOf(model(name, true).body, true)];
}

/**
 * Puts every geometry the machines need into one batched mesh.
 * @param {!Array<string>} names Models in use.
 */
function makeBatch(names) {
  const list = [];
  const keys = new Set();
  for (const n of names) {
    list.push([n, geometries(n, false)]);
    for (const p of spec(n).parts) {
      keys.add(p.key);
    }
  }
  for (const k of keys) {
    list.push([k, geometries(k, true)]);
  }
  let verts = 0;
  for (const [, gs] of list) {
    verts += gs[0].attributes.position.count + gs[1].attributes.position.count;
  }
  const instances = VEHICLES.reduce((s, v) => s + 1 + v.m.parts.length, 0);
  BATCH = new THREE.BatchedMesh(instances, verts, 0, material());
  BATCH.sortObjects = false;
  BATCH.castShadow = true;
  BATCH.receiveShadow = true;
  BATCH.frustumCulled = false;
  BATCH.onBeforeRender = function (renderer, scene, camera, geometry, mat, g) {
    lods(camera);
    THREE.BatchedMesh.prototype.onBeforeRender.call(this, renderer, scene, camera, geometry, mat, g);
  };
  for (const [n, gs] of list) {
    GEOS.set(
      n,
      gs.map(g => BATCH.addGeometry(g)),
    );
  }
}

/**
 * Gives every machine its instances.
 */
function addInstances() {
  for (const [i, v] of VEHICLES.entries()) {
    v.body = BATCH.addInstance(GEOS.get(v.name)[0]);
    v.ids = v.m.parts.map(p => BATCH.addInstance(GEOS.get(p.key)[0]));
    v.beam = i;
    pose(v);
  }
}

/**
 * Shows a machine in its full or far version, or hides it.
 * @param {!Object} v
 * @param {number} state 0 full, 1 far, 2 hidden.
 */
function setLod(v, state) {
  v.lod = state;
  const show = state < 2;
  BATCH.setVisibleAt(v.body, show);
  v.ids.forEach(id => BATCH.setVisibleAt(id, show));
  if (!show) {
    return;
  }
  BATCH.setGeometryIdAt(v.body, GEOS.get(v.name)[state]);
  v.m.parts.forEach((p, i) => BATCH.setGeometryIdAt(v.ids[i], GEOS.get(p.key)[state]));
}

const eye = new THREE.Vector3();

/**
 * Picks for each machine the version its distance from the camera calls
 * for, with a margin either way so nothing flickers at the limit.
 * @param {!THREE.Camera} camera
 */
function lods(camera) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  for (const v of VEHICLES) {
    const d = Math.hypot(v.x - eye.x, v.y - eye.z);
    const state = d > FAR * (v.lod === 2 ? 0.95 : 1.05) ? 2 : d > NEAR * (v.lod > 0 ? 0.95 : 1.05) ? 1 : 0;
    if (state !== v.lod) {
      setLod(v, state);
    }
  }
}

// ------------------------------------------------------------- posing

const mBody = new THREE.Matrix4();
const mPart = new THREE.Matrix4();
const mTmp = new THREE.Matrix4();
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();
const vTmp = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

/**
 * Sets the matrices of a machine's body and parts from its place, heading,
 * the ground under its wheels, and how far its wheels have rolled.
 * @param {!Object} v
 */
function pose(v) {
  const c = Math.cos(v.a);
  const s = Math.sin(v.a);
  const fx = (v.m.len / 2.6) * c;
  const fy = (v.m.len / 2.6) * s;
  const sx = (-v.m.wid / 2.6) * s;
  const sy = (v.m.wid / 2.6) * c;
  const ground = (x, y) => (v.flat ? 0 : standAt(x, y));
  const hf = ground(v.x + fx, v.y + fy);
  const hb = ground(v.x - fx, v.y - fy);
  const hr = ground(v.x + sx, v.y + sy);
  const hl = ground(v.x - sx, v.y - sy);
  const pitch = Math.atan2(hf - hb, (2 * v.m.len) / 2.6);
  const roll = -Math.atan2(hr - hl, (2 * v.m.wid) / 2.6);
  // a steam engine shakes a little as it chugs
  const chug = v.speed > 0.1 ? Math.sin(v.dist * 5) * 0.012 : 0;
  eTmp.set(roll, -v.a, pitch + chug * 0.3, 'YZX');
  qTmp.setFromEuler(eTmp);
  vTmp.set(v.x, (hf + hb + hr + hl) / 4 + chug, v.y);
  mBody.compose(vTmp, qTmp, ONE);
  BATCH.setMatrixAt(v.body, mBody);
  if (beams) {
    // lit while the fire burns: driving, ridden or kept warm
    const lit = (v.route || v.warm) && v.m.stacks.length ? 1 : 0;
    beams.setMatrixAt(
      v.beam,
      mPart
        .copy(mBody)
        .multiply(mTmp.makeTranslation(v.m.len / 2 - 0.4 + BEAM / 2, 0.15, 0))
        .scale(vTmp.setScalar(lit)),
    );
    beams.instanceMatrix.needsUpdate = true;
  }
  v.m.parts.forEach((p, i) => {
    const spin = p.spin === 'road' ? v.dist * p.rate : clock * p.rate;
    mPart.copy(mBody).multiply(mTmp.makeTranslation(p.at[0], p.at[1], p.at[2]));
    if (p.lean) {
      mPart.multiply(mTmp.makeRotationZ(p.lean));
    }
    const turn = p.turn + (p.steer ? -v.steer : 0);
    if (turn) {
      mPart.multiply(mTmp.makeRotationY(turn));
    }
    mPart.multiply(mTmp.makeRotationZ(spin));
    BATCH.setMatrixAt(v.ids[i], mPart);
  });
}

// ---------------------------------------------------------- head lights

// How far a machine's lamps shine ahead, in metres.
const BEAM = 9;
let beams = null;

/**
 * The light of every machine's head lamps: a faint pool on the ground
 * ahead of it, seen by night.
 * ponytail: a flat picture that tilts with the machine, so it cuts into
 * steep ground and shows through a wall the machine noses up to.
 * @return {!THREE.InstancedMesh}
 */
function beamMesh() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  // half an oval: brightest at the lamps (left), dark at the other edges
  g.fillRect(0, 0, 64, 64);
  g.scale(2, 1);
  const glow = g.createRadialGradient(0, 32, 0, 0, 32, 31);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(1, '#000');
  g.fillStyle = glow;
  g.fillRect(0, 0, 32, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false});
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(BEAM, BEAM * 0.6).rotateX(-Math.PI / 2), mat, VEHICLES.length);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------- parking

/**
 * The circles along a machine's body.
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading.
 * @param {!Object} m
 * @return {!Array<!Array<number>>}
 */
function circles(x, y, a, m) {
  const r = m.wid / 2;
  const n = Math.max(2, Math.ceil(m.len / m.wid) + 1);
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = -m.len / 2 + r + ((m.len - 2 * r) * k) / (n - 1);
    out.push([x + Math.cos(a) * t, y + Math.sin(a) * t, r]);
  }
  return out;
}

/**
 * Whether a machine fits there: no house, trunk, pond, door, prop, quest
 * giver or other machine in the way.
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @param {!Object} m
 * @return {boolean}
 */
function fits(x, y, a, m) {
  for (const [cx, cy, r] of circles(x, y, a, m)) {
    if (blocked(cx, cy, r)) {
      return false;
    }
    if (TAKEN.some(([tx, ty, tr]) => Math.hypot(tx - cx, ty - cy) < tr + r)) {
      return false;
    }
    // clear of the lanes the drivers keep to, of props and fences
    if (near(LANES, cx, cy, r) || near(PROPS, cx, cy, r) || near(FENCES, cx, cy, r)) {
      return false;
    }
  }
  return true;
}

// Props a machine may stand on.
const LOOSE = ['pebbles', 'mushrooms', 'spot'];

// What a parked machine keeps clear of, by cells of 16 m: segments x0, y0,
// x1, y1 and how far each reaches out. Palisades and hedges (bushy), the
// lanes of the roads the drivers use, and the props.
const FENCES = new Map();
const LANES = new Map();
const PROPS = new Map();
for (const [lines, pad] of [
  [MAP.fences, 0.3],
  [MAP.hedges, 1.3],
]) {
  for (const line of lines) {
    for (let i = 2; i < line.length; i += 2) {
      file(FENCES, [...line.slice(i - 2, i + 2), pad]);
    }
  }
}

/**
 * Files a segment in the cells it runs through.
 * @param {!Map<number, !Array>} grid
 * @param {!Array<number>} seg x0, y0, x1, y1, reach.
 */
function file(grid, seg) {
  for (let cx = Math.floor(Math.min(seg[0], seg[2]) / 16); cx <= Math.floor(Math.max(seg[0], seg[2]) / 16); cx++) {
    for (let cy = Math.floor(Math.min(seg[1], seg[3]) / 16); cy <= Math.floor(Math.max(seg[1], seg[3]) / 16); cy++) {
      const k = cx * 4096 + cy;
      if (!grid.has(k)) {
        grid.set(k, []);
      }
      grid.get(k).push(seg);
    }
  }
}

/**
 * Whether a circle touches any segment of a grid, with its reach.
 * @param {!Map<number, !Array>} grid
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @return {boolean}
 */
function near(grid, x, y, r) {
  // ponytail: no segment reaches out more than 4 m
  const reach = r + 4;
  for (let cx = Math.floor((x - reach) / 16); cx <= Math.floor((x + reach) / 16); cx++) {
    for (let cy = Math.floor((y - reach) / 16); cy <= Math.floor((y + reach) / 16); cy++) {
      for (const [x0, y0, x1, y1, pad] of grid.get(cx * 4096 + cy) || []) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x0 + dx * t - x, y0 + dy * t - y) < r + pad) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Files the lanes and the props, once the props stand.
 */
function fileObstacles() {
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    if (ROADS_DRIVEN.includes(MAP.roads[road].t)) {
      file(LANES, [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1], laneOffset(w) + 1.8]);
    }
  }
  for (const l of PROP_LODS) {
    if (l.r < 6 && !LOOSE.includes(l.name)) {
      file(PROPS, [l.x, l.z, l.x, l.z, l.r * 0.7]);
    }
  }
}

/**
 * A new machine.
 * @param {string} name
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading: 0 east, PI/2 south.
 * @return {!Object}
 */
function make(name, x, y, a) {
  const puff = hash(Math.round(x), Math.round(y));
  const v = {name, m: spec(name), x, y, a, dist: 0, steer: 0, speed: 0, lod: 0, body: -1, ids: [], puff, warm: puff < 0.4};
  VEHICLES.push(v);
  return v;
}

/**
 * The points of growing rings around a point, nearest first.
 * @param {number} x
 * @param {number} y
 * @param {number} reach
 * @param {number} step
 * @return {!Array<!Array<number>>}
 */
function around(x, y, reach, step) {
  const out = [];
  for (let ring = 0; ring * step <= reach; ring++) {
    const n = Math.max(1, ring * 6);
    for (let k = 0; k < n; k++) {
      out.push([x + Math.cos((k / n) * TAU) * ring * step, y + Math.sin((k / n) * TAU) * ring * step]);
    }
  }
  return out;
}

/**
 * Parks a machine at the first spot that fits near a point, trying a few
 * headings; files it for collisions.
 * @param {string} name
 * @param {number} x
 * @param {number} y
 * @param {number} a Preferred heading.
 * @param {number=} reach How far from the point it may stand.
 * @return {?Object} The machine, or null if nothing fits.
 */
function park(name, x, y, a, reach = 14) {
  const m = spec(name);
  const spots = around(x, y, reach, 1.2);
  // the heading asked for (or turned round) anywhere in reach first
  for (const turns of [
    [0, Math.PI],
    [0.4, -0.4, Math.PI / 2, -Math.PI / 2],
  ]) {
    for (const [px, py] of spots) {
      for (const da of turns) {
        if (fits(px, py, a + da, m)) {
          return settle(make(name, px, py, a + da));
        }
      }
    }
  }
  return null;
}

/**
 * Files a parked machine for collisions and marks its ground taken; again
 * when its rider gets off.
 * @param {!Object} v
 * @return {!Object}
 */
function settle(v) {
  v.speed = 0;
  v.rings = circles(v.x, v.y, v.a, v.m).map(([cx, cy, r]) => {
    TAKEN.push([cx, cy, r + 0.4]);
    return fileTrunk(cx, cy, r * 0.85);
  });
  return v;
}

export const canRide = v => !!v?.m.seat && !v.route && !v.rider;

// Local and remote riders share the same seats and collision map.
export function takeSeat(v, rider) {
  if (!canRide(v)) {
    return false;
  }
  v.rider = rider;
  v.rings.forEach(unfileTrunk);
  v.warm = true;
  return true;
}

export function leaveSeat(v) {
  v.rider = null;
  settle(v);
}

/**
 * Moves a machine under its rider.
 * @param {!Object} v
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading.
 * @param {number} speed
 * @return {!THREE.Vector3} Where the rider sits; copy it.
 */
export function ride(v, x, y, a, speed) {
  // backwards rolls the wheels back
  v.dist += (x - v.x) * Math.cos(a) + (y - v.y) * Math.sin(a);
  Object.assign(v, {x, y, a, speed});
  pose(v);
  return vTmp.fromArray(v.m.seat).applyMatrix4(mBody);
}

/**
 * Parks a tractor with its wagon behind it.
 * @param {string} kind Which tractor.
 * @param {string} load
 * @param {number} x
 * @param {number} y
 * @param {number} a
 * @return {boolean}
 */
function parkTrain(kind, load, x, y, a) {
  const t = spec(kind);
  const w = spec(`trailer:${load}`);
  const gap = -t.hook[0] + w.bar;
  for (const [px, py] of around(x, y, 15, 1.5)) {
    for (const aa of [a, a + Math.PI, a + Math.PI / 2, a - Math.PI / 2]) {
      const wx = px - Math.cos(aa) * gap;
      const wy = py - Math.sin(aa) * gap;
      if (fits(px, py, aa, t) && fits(wx, wy, aa, w)) {
        settle(make(kind, px, py, aa));
        settle(make(`trailer:${load}`, wx, wy, aa));
        return true;
      }
    }
  }
  return false;
}

// --------------------------------------------------------------- roads

// Junctions: per node, the roads that leave it: [to, road, width].
const LINKS = [];
const N = MAP.nodes;
for (let i = 0; i < N.length / 2; i++) {
  LINKS.push([]);
}
for (let e = 0; e < MAP.edges.length; e += 4) {
  const [a, b, road, w] = MAP.edges.slice(e, e + 4);
  LINKS[a].push([b, road, w]);
  LINKS[b].push([a, road, w]);
}

const CORES = new Map();

/**
 * The junctions of the given kinds of road that lie on a loop: what is left
 * after pruning every dead end, again and again. Drivers keep to these, so
 * they never have to turn round.
 * @param {!Array<string>} kinds
 * @return {!Set<number>}
 */
function core(kinds) {
  const key = kinds.join();
  if (CORES.has(key)) {
    return CORES.get(key);
  }
  const ways = LINKS.map((list, i) => new Set(list.filter(([to, r]) => to !== i && kinds.includes(MAP.roads[r].t)).map(([to]) => to)));
  const left = new Set(ways.keys());
  const loose = [...left].filter(i => ways[i].size < 2);
  while (loose.length) {
    const i = loose.pop();
    if (!left.delete(i)) {
      continue;
    }
    for (const j of ways[i]) {
      ways[j].delete(i);
      if (ways[j].size < 2) {
        loose.push(j);
      }
    }
  }
  CORES.set(key, left);
  return left;
}

/**
 * The node nearest to a point on a loop of the given kinds of road.
 * @param {number} x
 * @param {number} y
 * @param {!Array<string>} kinds
 * @return {number}
 */
function nearNode(x, y, kinds) {
  let best = -1;
  let bd = Infinity;
  for (const i of core(kinds)) {
    const d = Math.hypot(N[2 * i] - x, N[2 * i + 1] - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/**
 * Parks dwarf cars along the kerbs of the village streets, nose in the
 * direction of traffic on that side.
 * @param {function(): number} r
 * @param {number} count
 * @param {!Array<number>} box x0, y0, x1, y1 of where to look.
 */
function lineKerbs(r, count, box) {
  const segs = [];
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    const [x0, y0, x1, y1] = [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1]];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const inBox = x0 > box[0] && x0 < box[2] && y0 > box[1] && y0 < box[3];
    if (inBox && len > 10 && ['residential', 'living_street', 'unclassified', 'tertiary'].includes(MAP.roads[road].t)) {
      segs.push([a, b, x0, y0, x1, y1, len, w]);
    }
  }
  let placed = 0;
  for (let tries = 0; tries < count * 12 && placed < count && segs.length; tries++) {
    const [a, b, x0, y0, x1, y1, len, w] = segs[(r() * segs.length) | 0];
    const flip = r() < 0.5;
    const t = 0.2 + r() * 0.6;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const side = flip ? -1 : 1;
    const name = `buggy:${(r() * CAR_COLORS.length) | 0}`;
    const m = spec(name);
    // on the verge, clear of the lane the drivers keep to
    const off = Math.max(w / 2 + 1.05, laneOffset(w) + m.wid + 0.7);
    const x = x0 + (x1 - x0) * t - uy * off * side;
    const y = y0 + (y1 - y0) * t + ux * off * side;
    // away from junctions, where cars turn
    const nearJunction = [a, b].some(n => LINKS[n].length > 2 && Math.hypot(N[2 * n] - x, N[2 * n + 1] - y) < 12);
    const heading = Math.atan2(uy, ux) + (flip ? Math.PI : 0);
    if (nearJunction || !fits(x, y, heading, m)) {
      continue;
    }
    settle(make(name, x, y, heading));
    placed++;
  }
}

/**
 * Parks dwarf cars on the drives of houses near a point: beside the house,
 * between it and its street, nose to the street.
 * @param {function(): number} r
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {number} count
 */
function drives(r, x, y, radius, count) {
  const houses = MAP.buildings.filter(b => {
    if (b.k !== 'h') {
      return false;
    }
    const [cx, cy] = centre(b.p);
    return Math.hypot(cx - x, cy - y) < radius;
  });
  let placed = 0;
  for (let i = 0; i < houses.length * 3 && placed < count; i++) {
    const [cx, cy] = centre(houses[(r() * houses.length) | 0].p);
    const [qx, qy, w] = nearestRoad(cx, cy, TOWN_ROADS);
    const far = Math.hypot(cx - qx, cy - qy);
    if (far < 6 || far > 22) {
      continue;
    }
    const ux = (cx - qx) / far;
    const uy = (cy - qy) / far;
    const name = `buggy:${(r() * CAR_COLORS.length) | 0}`;
    const m = spec(name);
    // beside the house, where a drive runs
    const side = (r() < 0.5 ? -1 : 1) * (3 + r() * 2);
    const heading = Math.atan2(-uy, -ux);
    for (let along = w / 2 + m.len / 2 + 0.8; along < far + 4; along += 0.5) {
      const px = qx + ux * along - uy * side;
      const py = qy + uy * along + ux * side;
      if (fits(px, py, heading, m)) {
        settle(make(name, px, py, heading));
        placed++;
        break;
      }
    }
  }
}

/**
 * The middle of a polygon's corners.
 * @param {!Array<number>} p
 * @return {!Array<number>}
 */
function centre(p) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    y += p[i + 1];
  }
  return [(2 * x) / p.length, (2 * y) / p.length];
}

/**
 * The nearest point on a road of the given kinds.
 * @param {number} x
 * @param {number} y
 * @param {!Array<string>} kinds
 * @return {!Array<number>} x, y and the road's width.
 */
function nearestRoad(x, y, kinds) {
  let best = [x, y, 0];
  let bd = Infinity;
  for (let e = 0; e < MAP.edges.length; e += 4) {
    const [a, b, road, w] = MAP.edges.slice(e, e + 4);
    if (!kinds.includes(MAP.roads[road].t)) {
      continue;
    }
    const [x0, y0, x1, y1] = [N[2 * a], N[2 * a + 1], N[2 * b], N[2 * b + 1]];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    const d = Math.hypot(px - x, py - y);
    if (d < bd) {
      bd = d;
      best = [px, py, w];
    }
  }
  return best;
}

// --------------------------------------------------------------- driving

/**
 * Sets a machine driving along the roads of the given kinds, wandering
 * from junction to junction but drawn back home when it strays too far.
 * @param {!Object} v
 * @param {!Array<string>} kinds
 * @param {number} top Top speed in m/s.
 * @param {number} roam How far from home it may wander.
 */
function drive(v, kinds, top, roam) {
  const n = nearNode(v.x, v.y, kinds);
  v.route = {kinds, top, roam, home: [v.x, v.y], last: -1, node: n, pts: [], seed: hash(n, 7) * 1000, wait: 0};
  extend(v);
  const [[x0, y0], [x1, y1]] = v.route.pts;
  v.x = x0;
  v.y = y0;
  v.a = Math.atan2(y1 - y0, x1 - x0);
}

/**
 * Sets a machine driving to and fro along a line of points, on the right
 * of it each way, turning in a wide loop and waiting a while at either end,
 * as the mixer does between the works and the depot.
 * @param {!Object} v
 * @param {!Array<!Array<number>>} line
 * @param {number} top
 * @param {number} wait Seconds at either end.
 */
function shuttle(v, line, top, wait) {
  const out = turnAround(lane(line, 1.6), wait);
  const back = turnAround(lane([...line].reverse(), 1.6), wait);
  v.route = {top, loop: [...out, ...back], pts: [], i: 0, wait: 0};
  v.x = out[0][0];
  v.y = out[0][1];
  v.a = Math.atan2(out[1][1] - out[0][1], out[1][0] - out[0][0]);
  extend(v);
}

/**
 * A lane: the points of a line moved to its right by off.
 * @param {!Array<!Array<number>>} line
 * @param {number} off
 * @return {!Array<!Array<number>>}
 */
function lane(line, off) {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / len) * off, p[1] + ((b[0] - a[0]) / len) * off];
  });
}

/**
 * A lane with a turning loop added at its end, so the driver comes round
 * onto the other lane facing back: it swings out right, round a half
 * circle wide enough for its lock, and in again. The last point of the
 * lane says to wait.
 * @param {!Array<!Array<number>>} pts
 * @param {number} wait
 * @return {!Array<!Array<number>>}
 */
function turnAround(pts, wait) {
  const [x1, y1] = pts[pts.length - 1];
  const [x0, y0] = pts[pts.length - 2];
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  // left of the way it goes
  const lx = uy;
  const ly = -ux;
  const out = pts.slice(0, -1);
  out.push([x1, y1, wait]);
  const R = 8;
  const cx = x1 + ux * (R + 4) + lx * 1.6;
  const cy = y1 + uy * (R + 4) + ly * 1.6;
  for (let k = 0; k <= 8; k++) {
    const phi = -Math.PI / 2 + (k / 8) * Math.PI;
    out.push([cx + R * (Math.cos(phi) * ux + Math.sin(phi) * lx), cy + R * (Math.cos(phi) * uy + Math.sin(phi) * ly)]);
  }
  return out;
}

/**
 * How far right of a road's middle its drivers keep.
 * @param {number} w The road's width.
 * @return {number}
 */
const laneOffset = w => Math.min(Math.max(w / 4, 1.1), 2);

/**
 * Adds the next stretch to a machine's path when what is left runs short.
 * @param {!Object} v
 */
function extend(v) {
  const rt = v.route;
  if (rt.loop) {
    while (rt.pts.length < 12) {
      rt.pts.push(rt.loop[rt.i]);
      rt.i = (rt.i + 1) % rt.loop.length;
    }
    return;
  }
  while (rt.pts.length < 10) {
    const from = rt.node;
    const loop = core(rt.kinds);
    const roads = LINKS[from].filter(([to, road]) => to !== rt.last && loop.has(to) && rt.kinds.includes(MAP.roads[road].t));
    // no hairpins where there is another way on
    const smooth = roads.filter(([to]) => rt.last < 0 || turnAt(rt.last, from, to) < 1.9);
    const options = smooth.length ? smooth : roads;
    let pick = null;
    if (!options.length) {
      // a dead end: turn round
      pick = LINKS[from].find(([to]) => to === rt.last);
    } else {
      const [hx, hy] = rt.home;
      const away = Math.hypot(N[2 * from] - hx, N[2 * from + 1] - hy) > rt.roam;
      const score = ([to]) => (away ? Math.hypot(N[2 * to] - hx, N[2 * to + 1] - hy) : hash(to + rt.seed, from) * 100);
      pick = options.reduce((p, q) => (score(q) < score(p) ? q : p));
    }
    if (!pick) {
      return;
    }
    rt.seed++;
    const [to, , w] = pick;
    const off = laneOffset(w);
    const [x0, y0, x1, y1] = [N[2 * from], N[2 * from + 1], N[2 * to], N[2 * to + 1]];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    // the lane's start and end, held back from the junctions a little so
    // the driver can round the corner
    const hold = Math.min(len / 3, 3);
    rt.pts.push([x0 - uy * off + ux * hold, y0 + ux * off + uy * hold]);
    rt.pts.push([x1 - uy * off - ux * hold, y1 + ux * off - uy * hold]);
    rt.last = from;
    rt.node = to;
  }
}

/**
 * How sharply a road turns at a junction: 0 straight on, PI back.
 * @param {number} a The node coming from.
 * @param {number} b The junction.
 * @param {number} c The node going to.
 * @return {number}
 */
function turnAt(a, b, c) {
  const d = Math.atan2(N[2 * c + 1] - N[2 * b + 1], N[2 * c] - N[2 * b]) - Math.atan2(N[2 * b + 1] - N[2 * a + 1], N[2 * b] - N[2 * a]);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
}

/**
 * How far ahead of a machine someone or something stands in its way.
 * @param {!Object} v
 * @return {number} Distance to it, or Infinity.
 */
function obstacle(v, me) {
  const c = Math.cos(v.a);
  const s = Math.sin(v.a);
  const reach = v.m.len / 2 + 3 + v.speed * 1.2;
  let best = Infinity;
  v.blocker = null;
  const test = (x, y, r, who) => {
    const dx = x - v.x;
    const dy = y - v.y;
    const along = dx * c + dy * s;
    const side = -dx * s + dy * c;
    // the lane ahead, bent the way it steers
    const bend = (along * along * Math.tan(v.steer)) / (2 * v.m.len * 0.6);
    const gap = along - v.m.len / 2 - r;
    if (along > 0 && along < reach + r && Math.abs(side - bend) < v.m.wid / 2 + r + 0.4 && gap < best) {
      best = gap;
      v.blocker = who;
    }
  };
  if (me) {
    test(me.x, me.y, 0.6, null);
  }
  for (const o of BLOCKERS) {
    test(o.x, o.y, 0.5, null);
  }
  for (const o of VEHICLES) {
    // two drivers waiting for each other: the one built first goes
    if (o === v || o === v.tow || !o.route || (o.blocker === v && VEHICLES.indexOf(o) > VEHICLES.indexOf(v))) {
      continue;
    }
    for (const w of o.tow ? [o, o.tow] : [o]) {
      if (Math.hypot(w.x - v.x, w.y - v.y) < reach + w.m.len) {
        for (const [x, y, r] of circles(w.x, w.y, w.a, w.m)) {
          test(x, y, r, o);
        }
      }
    }
  }
  return best;
}

/**
 * Moves a driving machine on: steers for a point ahead on its path, slows
 * for bends and stops for whoever is in the way.
 * @param {!Object} v
 * @param {number} dt
 */
function step(v, dt, me) {
  const rt = v.route;
  // drop the points it has passed; some say to wait there
  while (rt.pts.length > 1) {
    const [px, py] = rt.pts[0];
    const [qx, qy] = rt.pts[1];
    const dx = qx - px;
    const dy = qy - py;
    const t = ((v.x - px) * dx + (v.y - py) * dy) / (dx * dx + dy * dy || 1);
    if (t <= 0 && Math.hypot(px - v.x, py - v.y) > 1.2) {
      break;
    }
    if (rt.pts[0][2]) {
      rt.wait = rt.pts[0][2];
    }
    rt.pts.shift();
  }
  extend(v);
  // the point to steer for, a little way along the path
  const look = 3 + v.speed * 0.5;
  let [tx, ty] = rt.pts[0];
  let left = look;
  let [ax, ay] = [v.x, v.y];
  for (const [px, py] of rt.pts) {
    const d = Math.hypot(px - ax, py - ay);
    if (d >= left) {
      tx = ax + ((px - ax) / d) * left;
      ty = ay + ((py - ay) / d) * left;
      break;
    }
    left -= d;
    [ax, ay] = [px, py];
    [tx, ty] = [px, py];
  }
  const base = v.m.len * 0.6;
  let alpha = Math.atan2(ty - v.y, tx - v.x) - v.a;
  alpha = Math.atan2(Math.sin(alpha), Math.cos(alpha));
  const want = Math.max(-0.6, Math.min(0.6, Math.atan2(2 * base * Math.sin(alpha), look)));
  v.steer += Math.max(-dt * 1.2, Math.min(dt * 1.2, want - v.steer));
  // speed: slower in bends, stopping short of anyone in the way
  // creep round a point that is far off to the side
  let target = rt.top * (1 - 0.6 * Math.min(1, Math.abs(v.steer) / 0.5)) * Math.max(0.25, Math.cos(alpha));
  if (rt.wait > 0) {
    rt.wait -= dt;
    target = 0;
  }
  const gap = obstacle(v, me);
  if (gap < Infinity) {
    target = Math.min(target, Math.max(0, (gap - 1) * 0.8));
  }
  v.speed += Math.max(-6 * dt, Math.min(1.5 * dt, target - v.speed));
  const ds = v.speed * dt;
  v.a += (ds * Math.tan(v.steer)) / base;
  v.x += Math.cos(v.a) * ds;
  v.y += Math.sin(v.a) * ds;
  v.dist += ds;
  if (v.tow) {
    tow(v, v.tow, ds);
  }
}

/**
 * Pulls a wagon behind a tractor: its drawbar's eye stays on the hook, its
 * axles trail behind.
 * @param {!Object} t The tractor.
 * @param {!Object} w The wagon.
 * @param {number} ds How far the tractor went.
 */
function tow(t, w, ds) {
  const hx = t.x + Math.cos(t.a) * t.m.hook[0];
  const hy = t.y + Math.sin(t.a) * t.m.hook[0];
  const a = Math.atan2(hy - w.y, hx - w.x);
  w.a = a;
  w.x = hx - Math.cos(a) * w.m.bar;
  w.y = hy - Math.sin(a) * w.m.bar;
  w.dist += ds;
  w.speed = t.speed;
}

// ------------------------------------------------------------------ smoke

const PUFFS = 96;
let smoke = null;
// Each puff: x, y, z, age, life, size.
const puffs = [];
let nextPuff = 0;

/**
 * The puffs of smoke: quads that face the camera, grow, rise and fade.
 * @return {!THREE.Mesh}
 */
function smokeMesh() {
  const tex = new THREE.CanvasTexture(smokeSprite());
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.ShaderMaterial({
    uniforms: {map: {value: tex}, shade: {value: HOUR.shade}},
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec2 puff;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        mv.xy += (uv - 0.5) * puff.x;
        vUv = uv;
        vFade = puff.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map;
      uniform vec3 shade;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vec4 c = texture2D(map, vUv);
        gl_FragColor = vec4(c.rgb * 0.92 * shade, c.a * vFade);
      }`,
  });
  const geo = new THREE.BufferGeometry();
  const index = [];
  const uv = [];
  for (let i = 0; i < PUFFS; i++) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
    puffs.push([0, -1e4, 0, 1, 1, 1]);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 12), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('puff', new THREE.BufferAttribute(new Float32Array(PUFFS * 8), 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Lets a puff of smoke out of each stack of a machine.
 * @param {!Object} v
 * @param {number} size
 */
function puffOut(v, size) {
  const c = Math.cos(v.a);
  const s = Math.sin(v.a);
  const g = v.flat ? 0 : standAt(v.x, v.y);
  for (const [x, y, z] of v.m.stacks) {
    puffs[nextPuff] = [v.x + c * x - s * z, g + y, v.y + s * x + c * z, 0, 2.4 + Math.random(), size];
    nextPuff = (nextPuff + 1) % PUFFS;
  }
}

/**
 * Moves the puffs on and writes them into the mesh.
 * @param {number} dt
 */
function drawSmoke(dt) {
  const pos = smoke.geometry.attributes.position;
  const pf = smoke.geometry.attributes.puff;
  for (let i = 0; i < PUFFS; i++) {
    const p = puffs[i];
    p[3] += dt;
    const t = Math.min(1, p[3] / p[4]);
    p[0] += dt * 0.5;
    p[1] += dt * (1.6 - t);
    p[2] += dt * 0.2;
    const fade = t >= 1 ? 0 : Math.min(1, t * 8) * (1 - t) * 0.85;
    for (let k = 0; k < 4; k++) {
      pos.setXYZ(4 * i + k, p[0], p[1], p[2]);
      pf.setXY(4 * i + k, p[5] * (0.5 + t * 2.2), fade);
    }
  }
  pos.needsUpdate = true;
  pf.needsUpdate = true;
}

// ------------------------------------------------------------------ build

/**
 * Where the machines stand and which of them drive.
 */
function populate() {
  const r = rng(29);
  fileObstacles();
  // the quest givers' spots stay free
  for (const d of NPCS) {
    const [x, y] = freeSpot(...(d.at || POI[d.poi]), 1.5);
    TAKEN.push([x, y, 4]);
  }
  // Röckelein: a mixer and the dumper at the works, a mixer at the depot,
  // and one mixer going to and fro between them
  const [wx, wy] = POI.works;
  const [dx, dy] = POI.depot;
  const mixer = make('mixer', 0, 0, 0);
  shuttle(
    mixer,
    [
      [wx + 5, wy + 12],
      [wx + 45, wy + 14],
      [dx - 40, dy + 6],
      [dx - 5, dy + 4],
    ],
    3.2,
    8,
  );
  // nothing parks in its way
  const loop = mixer.route.loop;
  loop.forEach(([x0, y0], i) => {
    const [x1, y1] = loop[(i + 1) % loop.length];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
    for (let k = 0; k < n; k++) {
      TAKEN.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 2.6]);
    }
  });
  park('mixer', wx + 12, wy + 2, 0);
  park('dumper', wx + 25, wy + 6, 0.3);
  park('mixer', dx - 8, dy - 6, Math.PI);
  park('trailer:gravel', wx + 40, wy + 2, 0);
  park('dumper', dx - 20, dy + 14, 2.6);
  park('digger', POI.gumbrecht[0] + 6, POI.gumbrecht[1] + 6, 0.5);
  park('lorry', POI.drinks[0], POI.drinks[1] + 8, 0);
  // the brigade's pump wagon in front of the station, nose to the road
  park('fire', POI.firestation[0], POI.firestation[1] + 14, Math.PI / 2);
  parkTrain('tractor:0', 'sacks', POI.warehouse[0] - 8, POI.warehouse[1] + 30, 0);
  parkTrain('tractor:1', 'hay', POI.farmyard[0], POI.farmyard[1], 0);
  parkTrain('tractor:2', 'hay', POI.muehle[0] + 6, POI.muehle[1] + 6, 0);
  park('trailer:empty', POI.farmyard[0] + 12, POI.farmyard[1] + 8, 1);
  // the Bulldog the lads from Höchstadt stole the maypole with, broken down
  // on the meadow where they are stuck (their den in data/spawns.js)
  parkTrain('tractor:1', 'empty', 2182, 1210, 0.3);
  // the Schwallclub's Bulldog, for the Christmas trees after Epiphany
  parkTrain('tractor:0', 'empty', POI.club[0] + 4, POI.club[1] + 12, 0);
  // Bernhard's garage, the filling station and the car wash
  for (const [poi, k, n] of [
    ['garage', 6, 3],
    ['fuel', 2, 2],
    ['carwash', 4, 1],
  ]) {
    for (let i = 0; i < n; i++) {
      park(`buggy:${(k + i * 3) % CAR_COLORS.length}`, POI[poi][0] + (i - 1) * 4, POI[poi][1] + 4, (i * 2.1) % TAU, 16);
    }
  }
  // dwarf cars in Flo's estate and about the village
  drives(r, POI.hq[0], POI.hq[1], 70, 4);
  drives(r, 1500, 900, 220, 6);
  lineKerbs(r, 14, [1250, 700, 1950, 1250]);
  lineKerbs(r, 3, [1680, 430, 1880, 600]);
  // the drivers
  drive(make('buggy:3', 1505, 985, 0), TOWN_ROADS, 5.5, 260);
  drive(make('buggy:0', 1740, 520, 0), TOWN_ROADS, 5, 160);
  drive(make('buggy:5', 1250, 860, 0), TOWN_ROADS, 5, 200);
  const tractor = make('tractor:2', 1600, 1180, 0);
  drive(tractor, FIELD_ROADS, 3.6, 300);
  tractor.tow = make('trailer:hay', tractor.x, tractor.y, tractor.a);
  tow(tractor, tractor.tow, 0);
}

/**
 * Builds everything into the scene. Called after the props.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  populate();
  STATS.placeMs = Math.round(performance.now() - t0);
  makeBatch([...new Set(VEHICLES.map(v => v.name))]);
  beams = beamMesh();
  addInstances();
  smoke = smokeMesh();
  scene.add(BATCH, smoke, beams);
  STATS.ms = Math.round(performance.now() - t0);
  STATS.count = VEHICLES.length;
}

// How long building took and how many machines there are.
export const STATS = {};

/**
 * Called every frame.
 * @param {number} dt Seconds since the last frame.
 * @param {?Object=} me The hero, absent on preview pages.
 */
export function update(dt, me = null) {
  if (!BATCH) {
    return;
  }
  dt = Math.min(dt, 0.1);
  clock += dt;
  if (beams) {
    beams.visible = HOUR.lamps.value > 0;
    beams.material.color.setRGB(1, 0.8, 0.5).multiplyScalar(0.25 * HOUR.lamps.value);
  }
  for (const v of VEHICLES) {
    if (v.route) {
      step(v, dt, me);
    }
    if (v.lod === 2) {
      continue;
    }
    if (v.route || v.m.parts.some(p => p.spin === 'time')) {
      pose(v);
    }
    if (v.tow) {
      pose(v.tow);
    }
    // smoke from the stacks, more while driving
    // only some of the parked ones are kept warm
    v.puff -= dt * (v.speed > 0.2 ? 2.6 : v.route ? 1.2 : v.warm ? 0.4 : 0);
    if (v.puff < 0 && v.m.stacks.length && v.lod === 0) {
      v.puff = 1;
      puffOut(v, v.speed > 0.2 ? 1.2 : 0.8);
    }
  }
  drawSmoke(dt);
}

/**
 * Every machine in a row on flat ground, for the preview page.
 * @param {!THREE.Scene} scene
 * @param {boolean=} low Show the far versions.
 * @return {!Array<!Array>} Name, x and triangles of each.
 */
export function lineup(scene, low = false) {
  const names = [
    'buggy:0',
    'buggy:1',
    'buggy:2',
    'buggy:3',
    'tractor:0',
    'tractor:2',
    'trailer:hay',
    'trailer:sacks',
    'trailer:gravel',
    'mixer',
    'lorry',
    'dumper',
    'digger',
    'fire',
  ];
  const out = [];
  let x = 0;
  for (const n of names) {
    const m = spec(n);
    x += m.len / 2 + 1.5;
    const v = make(n, x, 0, 0);
    v.flat = true;
    const tris = (low ? model(n, true) : m).body.pos.length / 9 + m.parts.reduce((s, p) => s + partBag(p.key, low).pos.length / 9, 0);
    out.push([n, x, Math.round(tris)]);
    x += m.len / 2 + 1.5;
  }
  makeBatch(names);
  addInstances();
  for (const v of VEHICLES) {
    setLod(v, low ? 1 : 0);
  }
  BATCH.onBeforeRender = THREE.BatchedMesh.prototype.onBeforeRender;
  smoke = smokeMesh();
  scene.add(BATCH, smoke);
  return out;
}
