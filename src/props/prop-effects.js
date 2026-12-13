import * as THREE from 'three';
import {H, HOUR, W, hash} from '../world.js';
import {flameSprite, smokeSprite} from './prop-textures.js';

// ----------------------------------------------------------------- fire

/**
 * An empty bag of flames: corners, texture coordinates and the foot of the
 * flame each corner belongs to, with a random phase.
 * @return {!Object}
 */
export const fireBag = () => ({pos: [], uv: [], foot: []});

/**
 * Adds a flame: three crossed quads that flicker in the shader.
 * @param {!Object} f
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} w
 * @param {number} h
 */
export function flame(f, x, y, z, w, h) {
  const phase = hash(Math.round(x * 10), Math.round(z * 10)) * 100;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const dx = (Math.cos(a) * w) / 2;
    const dz = (Math.sin(a) * w) / 2;
    const q = [
      [x - dx, y, z - dz, 0, 1],
      [x + dx, y, z + dz, 1, 1],
      [x + dx, y + h, z + dz, 1, 0],
      [x - dx, y + h, z - dz, 0, 0],
    ];
    for (const j of [0, 1, 2, 0, 2, 3]) {
      f.pos.push(q[j][0], q[j][1], q[j][2]);
      f.uv.push(q[j][3], q[j][4]);
      f.foot.push(x, y, z, phase + k);
    }
  }
}

let fireMaterial = null;

/**
 * The material of all flames: additive, flickering by time.
 * @return {!THREE.Material}
 */
function fireMat() {
  if (fireMaterial) {
    return fireMaterial;
  }
  const tex = new THREE.CanvasTexture(flameSprite());
  tex.colorSpace = THREE.SRGBColorSpace;
  const time = {value: 0};
  fireMaterial = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  fireMaterial.userData.time = time;
  fireMaterial.onBeforeCompile = shader => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec4 foot;\nuniform float time;\nvoid main() {').replace(
      '#include <begin_vertex>',
      `vec3 rel = position - foot.xyz;
        // a calm fire: it breathes, it does not shoot up
        float t = time * 5.0 + foot.w;
        float flick = 0.92 + 0.1 * sin(t) * sin(t * 1.7 + 1.3);
        rel.y *= flick;
        rel.xz *= 1.05 - 0.1 * flick;
        rel.x += sin(t * 0.7) * 0.06 * rel.y;
        rel.z += cos(t * 0.6) * 0.05 * rel.y;
        vec3 transformed = foot.xyz + rel;`,
    );
  };
  return fireMaterial;
}

/**
 * Turns a bag of flames into a mesh.
 * @param {!Object} f
 * @return {!THREE.Mesh}
 */
export function fireMesh(f) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
  geo.setAttribute('foot', new THREE.Float32BufferAttribute(f.foot, 4));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, fireMat());
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => {
    fireMaterial.userData.time.value = performance.now() / 1000;
  };
  return mesh;
}

/**
 * Copies a bag of flames through a matrix.
 * @param {!Object} dst
 * @param {!Object} src
 * @param {!THREE.Matrix4} m
 */
export function putFire(dst, src, m) {
  const p = new THREE.Vector3();
  for (let i = 0; i < src.pos.length; i += 3) {
    p.set(src.pos[i], src.pos[i + 1], src.pos[i + 2]).applyMatrix4(m);
    dst.pos.push(p.x, p.y, p.z);
  }
  for (let i = 0; i < src.foot.length; i += 4) {
    p.set(src.foot[i], src.foot[i + 1], src.foot[i + 2]).applyMatrix4(m);
    dst.foot.push(p.x, p.y, p.z, src.foot[i + 3]);
  }
  dst.uv.push(...src.uv);
}

// ---------------------------------------------------------------- smoke

let smokeMaterial = null;

/**
 * Puffs of smoke rising from a fire: one quad per puff, turned to the
 * camera and lifted, grown and faded in the shader.
 * @param {!Array<!Array<number>>} feet x, y, z of each fire.
 * @return {!THREE.Mesh}
 */
export function smokeMesh(feet) {
  if (!smokeMaterial) {
    const tex = new THREE.CanvasTexture(smokeSprite());
    tex.colorSpace = THREE.SRGBColorSpace;
    smokeMaterial = new THREE.ShaderMaterial({
      uniforms: {map: {value: tex}, time: {value: 0}, shade: {value: HOUR.shade}},
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 foot;
        uniform float time;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          float t = fract(time * 0.12 + foot.w);
          vec3 c = foot.xyz + vec3(sin(t * 5.0 + foot.w * 9.0) * 0.6 + t * 1.5, t * 9.0, cos(t * 4.0) * 0.5);
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += (uv - 0.5) * (0.8 + t * 3.5);
          vUv = uv;
          vFade = smoothstep(0.0, 0.1, t) * (1.0 - t);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D map;
        uniform vec3 shade;
        varying vec2 vUv;
        varying float vFade;
        void main() {
          vec4 c = texture2D(map, vUv);
          gl_FragColor = vec4(c.rgb * 1.05 * shade, c.a * vFade * 0.8);
        }`,
    });
  }
  const pos = [];
  const uv = [];
  const foot = [];
  for (const [x, y, z] of feet) {
    for (let k = 0; k < 7; k++) {
      const phase = k / 7 + hash(Math.round(x), Math.round(z)) * 0.1;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        pos.push(x, y, z);
        uv.push(u, v);
        foot.push(x, y, z, phase);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('foot', new THREE.Float32BufferAttribute(foot, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(W / 2, 0, H / 2), Math.hypot(W, H));
  const mesh = new THREE.Mesh(geo, smokeMaterial);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => {
    smokeMaterial.uniforms.time.value = performance.now() / 1000;
  };
  return mesh;
}

// Where campfires burn, for the smoke.
export const SMOKE = [];
