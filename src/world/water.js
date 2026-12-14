import * as THREE from 'three';
import {rippleTexture} from '../paint.js';
import {WATER_FRAGMENT, WATER_VERTEX} from '../shaders.js';
import {signedDistance, toSegment} from './geometry.js';
import {PONDS, RIVERS, groundAt} from './heights.js';
import {HOUR, SUN} from './lighting.js';
import {GRID, HORIZON, TIME} from './uniforms.js';

const WATER_MAT = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      ripples: {value: null},
      sunDir: {value: null},
      sunColor: {value: null},
      deep: {value: new THREE.Color('#163f5e')},
      shallow: {value: new THREE.Color('#2f7482')},
    },
  ]),

  vertexShader: WATER_VERTEX,
  fragmentShader: WATER_FRAGMENT,
  transparent: true,
  fog: true,
});
WATER_MAT.uniforms.ripples.value = rippleTexture();
WATER_MAT.uniforms.sunDir.value = SUN;
WATER_MAT.uniforms.sunColor.value = HOUR.disc;
WATER_MAT.uniforms.shade = {value: HOUR.shade};
Object.assign(WATER_MAT.uniforms, GRID, {time: TIME, skyColor: HORIZON});

// The water grid: one vertex every WS metres. The depth is measured per pixel,
// so the grid only carries the level and the flow.
const WS = 6;

/**
 * The water of the ponds and rivers as one mesh: a coarse grid with the
 * water's level and flow. The shader measures the depth on the ground.
 * @return {!THREE.Mesh}
 */
export function water() {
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
