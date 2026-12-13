import * as THREE from 'three';
import {smokeSprite} from '../props/prop-textures.js';
import {standAt} from '../props/props.js';
import {HOUR} from '../world.js';
import {VEHICLES, make, spec} from './fleet.js';
import {geometryOf, material, model, partBag} from './vehicle-models.js';

// Beyond this the machines are not drawn; beyond NEAR they are coarse.
const FAR = 200;
const NEAR = 55;

let BATCH = null;
// Geometry ids by model or part name: [full, far].
const GEOS = new Map();

let clock = 0;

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
export function drawSmoke(dt) {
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

export function buildModels(scene) {
  makeBatch([...new Set(VEHICLES.map(v => v.name))]);
  beams = beamMesh();
  addInstances();
  smoke = smokeMesh();
  scene.add(BATCH, smoke, beams);
}

export function beginFrame(dt) {
  clock += dt;
  if (beams) {
    beams.visible = HOUR.lamps.value > 0;
    beams.material.color.setRGB(1, 0.8, 0.5).multiplyScalar(0.25 * HOUR.lamps.value);
  }
}

export function drawVehicle(v, dt) {
  if (v.lod === 2) {
    return;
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
