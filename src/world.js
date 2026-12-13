/**
 * @fileoverview The land of Wachenroth in 3D: hills, painted ground, houses,
 * trees, palisades and water, and what blocks the way.
 *
 * Map coordinates are metres, x east and y south. In the scene x stays x,
 * the map's y becomes z, and the scene's y is the height.
 */

import * as THREE from 'three';
import {MAP} from '../map.js';
import {lumpy, tone} from './mesh.js';
import {cellKey, clamp, hash, rng} from './world-math.js';
import * as paint from './paint.js';
import {GROUND_MAIN, GROUND_PARS, SKY_FRAGMENT, SKY_VERTEX, TERRAIN_PARS, TERRAIN_VERTEX, WATER_FRAGMENT, WATER_VERTEX} from './shaders.js';
import {H, W, signedDistance, toSegment} from './world/geometry.js';
import {HEIGHTS, NX, NY, PONDS, RIVERS, STEP, X0, Y0, groundAt} from './world/heights.js';
import {CENTRE, paintGround, splatMaps} from './world/surface.js';

export {cellKey, clamp, hash, rng, tone, H, W, groundAt, PONDS, RIVERS};
export {POI, buildingAt, pip} from './world/geometry.js';
export {ISLAND} from './world/heights.js';
export {PX, ground, onGround, soil} from './world/surface.js';
export {
  DOORS,
  TRUNKS,
  blocked,
  clampToWalls,
  fileDoor,
  fileHouse,
  fileTrunk,
  freeSpot,
  inHouse,
  inWater,
  indoors,
  nearDoor,
  nearHouse,
  pushOut,
  unfileTrunk,
} from './world/collision.js';

// The ground's heights for the shaders: the terrain and the water's depth.
const HEIGHT_TEX = new THREE.DataTexture(HEIGHTS, NX + 1, NY + 1, THREE.RedFormat, THREE.FloatType);
HEIGHT_TEX.needsUpdate = true;
const GRID = {
  tHeight: {value: HEIGHT_TEX},
  grid: {value: new THREE.Vector3(X0, Y0, STEP)},
  gridSize: {value: new THREE.Vector2(NX, NY)},
};

// ------------------------------------------------------------------ terrain

/**
 * How far each ground vertex lies below or above the land around it, in
 * metres: hollows and gullies get painted darker, ridges lighter.
 * @return {!Float32Array}
 */
function hollows() {
  const w = NX + 1;
  const h = NY + 1;
  const r = Math.round(20 / STEP);
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let sum = 0;
      for (let o = -r; o <= r; o++) {
        sum += HEIGHTS[j * w + clamp(i + o, 0, w - 1)];
      }
      tmp[j * w + i] = sum / (2 * r + 1);
    }
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let sum = 0;
      for (let o = -r; o <= r; o++) {
        sum += tmp[clamp(j + o, 0, h - 1) * w + i];
      }
      out[j * w + i] = HEIGHTS[j * w + i] - sum / (2 * r + 1);
    }
  }
  return out;
}

/**
 * The normal and the hollow of every grid point as a mipmapped picture, so
 * the light stays as soft as the finest grid on coarse levels of detail.
 * @return {!THREE.DataTexture}
 */
function shading() {
  const hollow = hollows();
  const px = new Uint8Array(HEIGHTS.length * 4);
  const at = (i, j) => HEIGHTS[clamp(j, 0, NY) * (NX + 1) + clamp(i, 0, NX)];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * STEP);
      const dy = (at(i, j + 1) - at(i, j - 1)) / (2 * STEP);
      const len = Math.hypot(dx, 1, dy);
      px[k * 4] = (-dx / len) * 127.5 + 127.5;
      px[k * 4 + 1] = (1 / len) * 127.5 + 127.5;
      px[k * 4 + 2] = (-dy / len) * 127.5 + 127.5;
      px[k * 4 + 3] = clamp(hollow[k] * 0.35, -1, 1) * 127.5 + 127.5;
    }
  }
  const t = new THREE.DataTexture(px, NX + 1, NY + 1);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// The terrain quadtree: a node is PATCH x PATCH cells of its level; level L
// spaces its vertices 2^L grid cells apart. Level L is drawn out to LOD0 * 2^L
// metres from the camera and morphs into level L + 1 from MORPH of that on.
const PATCH = 16;
const LEVELS = 8;
const LOD0 = 200;
const MORPH = 0.67;
const NODES = 4096;
// The highest and lowest ground of every node, per level: [min, max] pairs.
const SPAN = [];
const TERRAIN = {mesh: null, node: null, frustum: new THREE.Frustum(), box: new THREE.Box3(), m: new THREE.Matrix4()};

/** Fills SPAN from HEIGHTS, the finest level first. */
function spans() {
  let n = 2 ** (LEVELS - 1);
  let fine = new Float32Array(n * n * 2);
  for (let iy = 0; iy < n; iy++) {
    for (let ix = 0; ix < n; ix++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let j = iy * PATCH; j <= Math.min(NY, (iy + 1) * PATCH); j++) {
        for (let i = ix * PATCH; i <= Math.min(NX, (ix + 1) * PATCH); i++) {
          const h = HEIGHTS[j * (NX + 1) + i];
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
      fine.set([lo, hi], (iy * n + ix) * 2);
    }
  }
  SPAN.push(fine);
  for (; n > 1; n /= 2) {
    const coarse = new Float32Array((n / 2) ** 2 * 2);
    for (let iy = 0; iy < n / 2; iy++) {
      for (let ix = 0; ix < n / 2; ix++) {
        const kids = [0, 1, n, n + 1].map(o => (2 * iy * n + 2 * ix + o) * 2);
        coarse[(iy * (n / 2) + ix) * 2] = Math.min(...kids.map(k => fine[k]));
        coarse[(iy * (n / 2) + ix) * 2 + 1] = Math.max(...kids.map(k => fine[k + 1]));
      }
    }
    SPAN.push(coarse);
    fine = coarse;
  }
}

/**
 * Picks the nodes to draw for a camera (CDLOD): a node splits while the next
 * finer level's range reaches it; nodes outside the view are skipped.
 * @param {number} level
 * @param {number} ix Node column at that level.
 * @param {number} iy Node row at that level.
 * @param {!THREE.Vector3} eye
 * @param {!Array<number>} out Flat list of grid x, grid y, scale, level.
 */
function pick(level, ix, iy, eye, out) {
  const cells = PATCH << level;
  const gx = ix * cells;
  const gy = iy * cells;
  if (gx >= NX || gy >= NY || out.length >= NODES * 4) {
    return;
  }
  const x0 = X0 + gx * STEP;
  const y0 = Y0 + gy * STEP;
  const x1 = Math.min(X0 + NX * STEP, x0 + cells * STEP);
  const y1 = Math.min(Y0 + NY * STEP, y0 + cells * STEP);
  const n = 2 ** (LEVELS - 1 - level);
  const span = SPAN[level];
  const {box, frustum} = TERRAIN;
  box.min.set(x0, span[(iy * n + ix) * 2], y0);
  box.max.set(x1, span[(iy * n + ix) * 2 + 1], y1);
  if (!frustum.intersectsBox(box)) {
    return;
  }
  const d = Math.hypot(eye.x - clamp(eye.x, x0, x1), eye.z - clamp(eye.z, y0, y1));
  if (level > 0 && d < LOD0 * 2 ** (level - 1)) {
    for (let k = 0; k < 4; k++) {
      pick(level - 1, ix * 2 + (k & 1), iy * 2 + (k >> 1), eye, out);
    }
    return;
  }
  out.push(gx, gy, 1 << level, level);
}

/**
 * Chooses the terrain nodes for the camera.
 * @param {!THREE.Camera} camera
 */
function lod(camera) {
  const {mesh, node, frustum, m} = TERRAIN;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const out = [];
  pick(LEVELS - 1, 0, 0, camera.position, out);
  node.array.set(out);
  node.clearUpdateRanges();
  node.addUpdateRange(0, out.length);
  node.needsUpdate = true;
  mesh.geometry.instanceCount = out.length / 4;
}

/**
 * The hills: one small patch of grid drawn for every node of the quadtree,
 * lifted by the heights in the vertex shader and splatted with painted tiles.
 * @return {!THREE.Mesh}
 */
function terrain() {
  spans();
  const pos = [];
  for (let j = 0; j <= PATCH; j++) {
    for (let i = 0; i <= PATCH; i++) {
      pos.push(i, 0, j);
    }
  }
  const index = [];
  for (let j = 0; j < PATCH; j++) {
    for (let i = 0; i < PATCH; i++) {
      const k = j * (PATCH + 1) + i;
      // the same diagonal as groundAt
      index.push(k, k + PATCH + 1, k + 1, k + 1, k + PATCH + 1, k + PATCH + 2);
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  TERRAIN.node = new THREE.InstancedBufferAttribute(new Float32Array(NODES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('node', TERRAIN.node);
  geo.instanceCount = 0;
  const [splatA, splatB, tint] = splatMaps();
  const uniforms = {
    ...GRID,
    tShade: {value: shading()},
    lodRange: {value: new THREE.Vector2(LOD0, MORPH)},
    tGrass: {value: paint.grass()},
    tDirt: {value: paint.dirt()},
    tRockTop: {value: paint.rockTop()},
    tRockSide: {value: paint.rockSide()},
    tCrop: {value: paint.crops()},
    tForest: {value: paint.forest()},
    tRed: {value: paint.redEarth()},
    tCobble: {value: paint.cobbles()},
    tNoise: {value: NOISE},
    centre: {value: new THREE.Vector2(...CENTRE)},
    tSplatA: {value: splatA},
    tSplatB: {value: splatB},
    tTint: {value: tint},
    tLamps: {value: LAMP_TEX},
    lamplight: HOUR.lamps,
    mapSize: {value: new THREE.Vector2(W, H)},
  };
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${TERRAIN_PARS}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', TERRAIN_VERTEX)
      .replace('#include <begin_vertex>', 'vec3 transformed = terrainPoint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GROUND_PARS}\nvoid main() {`)
      .replace('#include <map_fragment>', `vec3 terrainNormal;\n${GROUND_MAIN}`)
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize(mat3(viewMatrix) * terrainNormal);',
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  // the nodes are culled one by one in lod()
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  TERRAIN.mesh = mesh;
  return mesh;
}

// -------------------------------------------------------------------- water

// Where the sun stands, or by night the moon; main.js moves it by the clock.
export const SUN = new THREE.Vector3(-0.62, 0.55, 0.56).normalize();
// What the sky and the water share of the hour: the colour of the sun's
// disc, of the sky's top and of the glow at the horizon, how bright the
// stars are, how bright everything is that the lamps of the scene do not
// light (clouds, water, smoke), and how much the lanterns are lit.
export const HOUR = {
  disc: new THREE.Color('#fff0c8'),
  top: new THREE.Color('#2a63b8'),
  glow: new THREE.Color('#f0cf96'),
  stars: {value: 0},
  shade: new THREE.Color(1, 1, 1),
  lamps: {value: 0},
};

// The pools of light under lanterns and fires, painted on a picture of the
// whole map; the ground's shader adds it by night.
// ponytail: lights the ground only, not walls or people; real lights for
// the nearest lanterns if that is missed.
const LAMP_PX = 0.5;
const LAMPS = document.createElement('canvas');
LAMPS.width = Math.ceil(MAP.w * LAMP_PX);
LAMPS.height = Math.ceil(MAP.h * LAMP_PX);
const LAMP_G = LAMPS.getContext('2d');
LAMP_G.fillRect(0, 0, LAMPS.width, LAMPS.height);
LAMP_G.globalCompositeOperation = 'lighter';
// read as it is painted, not as sRGB: the light fades evenly to its rim
const LAMP_TEX = new THREE.CanvasTexture(LAMPS);
// north stays north: the shader reads it by map coordinates, like the splat maps
LAMP_TEX.flipY = false;
LAMP_TEX.generateMipmaps = false;
LAMP_TEX.minFilter = THREE.LinearFilter;

/**
 * Lets a lantern or a fire shine on the ground around it by night.
 * @param {number} x
 * @param {number} y
 * @param {string} colour Of its light.
 * @param {number=} r How far it shines, in metres.
 */
export function lampAt(x, y, colour, r = 10) {
  const glow = LAMP_G.createRadialGradient(x * LAMP_PX, y * LAMP_PX, 0, x * LAMP_PX, y * LAMP_PX, r * LAMP_PX);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, '#000');
  LAMP_G.fillStyle = glow;
  LAMP_G.fillRect((x - r) * LAMP_PX, (y - r) * LAMP_PX, 2 * r * LAMP_PX, 2 * r * LAMP_PX);
  LAMP_TEX.needsUpdate = true;
}
const NOISE = paint.noiseTexture();
const WATER_MAT = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: {value: 0},
      ripples: {value: null},
      sunDir: {value: null},
      sunColor: {value: null},
      skyColor: {value: null},
      deep: {value: new THREE.Color('#163f5e')},
      shallow: {value: new THREE.Color('#2f7482')},
    },
  ]),

  vertexShader: WATER_VERTEX,
  fragmentShader: WATER_FRAGMENT,
  transparent: true,
  fog: true,
});
WATER_MAT.uniforms.ripples.value = paint.rippleTexture();
WATER_MAT.uniforms.sunDir.value = SUN;
WATER_MAT.uniforms.sunColor.value = HOUR.disc;
WATER_MAT.uniforms.shade = {value: HOUR.shade};
Object.assign(WATER_MAT.uniforms, GRID);

// The water grid: one vertex every WS metres. The depth is measured per pixel,
// so the grid only carries the level and the flow.
const WS = 6;

/**
 * The water of the ponds and rivers as one mesh: a coarse grid with the
 * water's level and flow. The shader measures the depth on the ground.
 * @return {!THREE.Mesh}
 */
function water() {
  // key -> [level, flow x, flow y, distance to the water's middle]
  const wet = new Map();
  const key = (i, j) => (j + 1000) * 4096 + i + 1000;
  const mark = (x, y, v) => {
    const k = key(Math.round(x / WS), Math.round(y / WS));
    const old = wet.get(k);
    if (!old || v[3] < old[3]) {
      wet.set(k, v);
    }
  };
  for (const r of RIVERS) {
    const reach = r.w / 2 + (r.w > 4 ? 6 : 5) + WS * 0.75;
    const speed = r.w > 4 ? 0.9 : 0.6;
    for (let s = 0; s + 3 < r.pts.length; s += 2) {
      const [ax, ay, bx, by] = [r.pts[s], r.pts[s + 1], r.pts[s + 2], r.pts[s + 3]];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const fx = ((bx - ax) / len) * r.flow * speed;
      const fy = ((by - ay) / len) * r.flow * speed;
      for (let y = Math.floor((Math.min(ay, by) - reach) / WS); y <= Math.ceil((Math.max(ay, by) + reach) / WS); y++) {
        for (let x = Math.floor((Math.min(ax, bx) - reach) / WS); x <= Math.ceil((Math.max(ax, bx) + reach) / WS); x++) {
          const [d, t] = toSegment(x * WS, y * WS, r.pts, s);
          if (d < reach) {
            mark(x * WS, y * WS, [r.level[s / 2] + (r.level[s / 2 + 1] - r.level[s / 2]) * t, fx, fy, d]);
          }
        }
      }
    }
  }
  for (const pond of PONDS) {
    const xs = pond.p.filter((_, i) => i % 2 === 0);
    const ys = pond.p.filter((_, i) => i % 2 === 1);
    const m = 6 + WS;
    for (let y = Math.floor((Math.min(...ys) - m) / WS); y <= Math.ceil((Math.max(...ys) + m) / WS); y++) {
      for (let x = Math.floor((Math.min(...xs) - m) / WS); x <= Math.ceil((Math.max(...xs) + m) / WS); x++) {
        if (signedDistance(x * WS, y * WS, pond.p) < 5 + WS * 0.75) {
          mark(x * WS, y * WS, [pond.level, 0, 0, -1]);
        }
      }
    }
  }
  const pos = [];
  const flow = [];
  const dry = [];
  const at = new Map();
  const vertex = k => {
    if (!at.has(k)) {
      const v = wet.get(k);
      const x = ((k % 4096) - 1000) * WS;
      const y = (Math.floor(k / 4096) - 1000) * WS;
      at.set(k, pos.length / 3);
      pos.push(x, v[0], y);
      dry.push(groundAt(x, y) - v[0]);
      flow.push(v[1], v[2]);
    }
    return at.get(k);
  };
  const index = [];
  for (const k of wet.keys()) {
    const quad = [k, k + 1, k + 4096, k + 4097];
    if (!quad.every(q => wet.has(q))) {
      continue;
    }
    const v = quad.map(vertex);
    // the banks rise fast: a cell well above the water on every corner is dry
    if (v.every(i => dry[i] > 1.5)) {
      continue;
    }
    index.push(v[0], v[2], v[1], v[1], v[2], v[3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, WATER_MAT);
  mesh.renderOrder = 1;
  return mesh;
}

// ---------------------------------------------------------------------- sky

const SKY_UNIFORMS = {
  top: {value: HOUR.top},
  horizon: {value: null},
  glow: {value: HOUR.glow},
  sunDir: {value: SUN},
  sunColor: {value: HOUR.disc},
  stars: HOUR.stars,
  shade: {value: HOUR.shade},
  time: {value: 0},
  tNoise: {value: NOISE},
  tClouds: {value: paint.clouds()},
};

/**
 * A painted dome of sky: deep blue above, a warm haze at the horizon, the
 * glow of the sun and drifting clouds. The shader paints by direction, so a
 * box around the camera, inside the far plane, does as well as a sphere.
 * @param {!THREE.Color} haze The colour of the fog, for the horizon.
 * @return {!THREE.Mesh}
 */
export function sky(haze) {
  SKY_UNIFORMS.horizon.value = WATER_MAT.uniforms.skyColor.value = haze;
  const dome = new THREE.Mesh(
    new THREE.BoxGeometry(2000, 2000, 2000),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: SKY_UNIFORMS,
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    }),
  );
  // counted with the land by tools/count.js
  dome.userData.part = 'world';
  return dome;
}

/**
 * Picks the terrain's level of detail for the camera and moves the water
 * and the clouds on.
 * @param {number} dt Seconds since the last frame.
 * @param {!THREE.Camera} camera
 */
export function update(dt, camera) {
  if (TERRAIN.mesh) {
    lod(camera);
  }
  WATER_MAT.uniforms.time.value += dt;
  SKY_UNIFORMS.time.value += dt;
}

/**
 * A tall war banner on a pole, to mark where somebody gives out work.
 * @param {number} x
 * @param {number} y
 * @return {!THREE.Group}
 */
export function banner(x, y) {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#4a2f1c', flatShading: true});
  const cloth = new THREE.MeshLambertMaterial({color: '#9c1f1a', flatShading: true, side: THREE.DoubleSide});
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 5), wood);
  pole.position.y = 3;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), wood);
  bar.position.y = 5.6;
  const flag = new THREE.Mesh(lumpy(new THREE.PlaneGeometry(1.4, 2.4, 2, 4), 0.06, 4), cloth);
  flag.position.y = 4.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), new THREE.MeshLambertMaterial({color: '#d8ccb0'}));
  tip.position.y = 6.3;
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 4), tip.material);
    horn.position.set(s * 0.85, 5.75, 0);
    horn.rotation.z = -s * 0.5;
    group.add(horn);
  }
  group.add(pole, bar, flag, tip);
  group.traverse(o => (o.castShadow = true));
  group.position.set(x, groundAt(x, y) - 0.2, y);
  return group;
}

/**
 * Builds the whole land into the scene.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  paintGround();
  // Preview scenes use a plain background and never call sky() to set the reflection.
  WATER_MAT.uniforms.skyColor.value ??= scene.fog?.color ?? HOUR.top;
  const group = new THREE.Group();
  group.add(terrain(), water());
  scene.add(group);
}
