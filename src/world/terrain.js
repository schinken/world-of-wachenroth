import * as THREE from 'three';
import * as paint from '../paint.js';
import {GROUND_MAIN, GROUND_PARS, TERRAIN_PARS, TERRAIN_VERTEX} from '../shaders.js';
import {clamp} from '../world-math.js';
import {H, W} from './geometry.js';
import {HEIGHTS, NX, NY, STEP, X0, Y0} from './heights.js';
import {CENTRE, splatMaps} from './surface.js';
import {HOUR, LAMP_TEX} from './lighting.js';
import {GRID, NOISE} from './uniforms.js';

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
export function updateTerrain(camera) {
  if (!TERRAIN.mesh) return;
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
export function terrain() {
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
  // the nodes are culled one by one in updateTerrain()
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  TERRAIN.mesh = mesh;
  return mesh;
}
