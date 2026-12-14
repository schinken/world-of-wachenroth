import * as THREE from 'three';
import {clouds} from '../paint.js';
import {SKY_FRAGMENT, SKY_VERTEX} from '../shaders.js';
import {HOUR, SUN} from './lighting.js';
import {HORIZON, NOISE, TIME} from './uniforms.js';

const SKY_UNIFORMS = {
  top: {value: HOUR.top},
  horizon: HORIZON,
  glow: {value: HOUR.glow},
  sunDir: {value: SUN},
  sunColor: {value: HOUR.disc},
  stars: HOUR.stars,
  shade: {value: HOUR.shade},
  time: TIME,
  tNoise: {value: NOISE},
  tClouds: {value: clouds()},
};

/**
 * A painted dome of sky: deep blue above, a warm haze at the horizon, the
 * glow of the sun and drifting clouds. The shader paints by direction, so a
 * box around the camera, inside the far plane, does as well as a sphere.
 * @param {!THREE.Color} haze The colour of the fog, for the horizon.
 * @return {!THREE.Mesh}
 */
export function sky(haze) {
  HORIZON.value = haze;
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
