import * as THREE from 'three';
import {atlasTexture} from './tree-textures.js';

let atlas = null;

let small = null;

/**
 * The atlas at half size, for baking: plenty for the far pictures, and a
 * quarter of the upload into the baking context.
 * @return {!THREE.Texture}
 */
function smallAtlas() {
  if (!small) {
    const [top, ...rest] = atlas.mipmaps.slice(1);
    small = new THREE.DataTexture(top.data, top.width, top.height);
    small.mipmaps = [top, ...rest];
    for (const key of ['generateMipmaps', 'minFilter', 'magFilter', 'colorSpace']) {
      small[key] = atlas[key];
    }
    small.needsUpdate = true;
  }
  return small;
}

/**
 * Softer light for plants: both faces of a card share one normal, and the
 * light wraps round.
 * @param {string} frag Fragment shader.
 * @return {string}
 */
export function softLight(frag) {
  return frag.replace(
    '#include <lights_lambert_pars_fragment>',
    THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
      'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
      'float dotNL = saturate( dot( geometryNormal, directLight.direction ) * 0.6 + 0.4 );',
    ),
  );
}

// Seconds a full plant takes to dissolve into its cards, or back.
export const FADE = 0.6;

// How much of a full plant shows, from when it turned and whether into the
// full plant.
export const FULL = `float full(vec2 turned) {
  float t = clamp((uTime - turned.x) / ${FADE.toFixed(2)}, 0.0, 1.0);
  return turned.y > 0.5 ? t : 1.0 - t;
}`;

// A fixed noise per pixel, for dissolving one shape into another: where it
// is below the share left of a shape, the pixel stays.
export const DITHER = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';

/**
 * The material all plants share: the painted atlas, cut out where it is
 * clear, lit on both sides alike and swaying in the wind. Full plants
 * dissolve into their cards and back over FADE seconds, from the time in
 * their attribute fade (when, and whether into the full plant); ground
 * cover shrinks into the ground towards its reach; the bake modes paint the
 * colour or the facing of a plant for its far picture.
 * @param {string} mode 'near', 'cover', 'bake-color' or 'bake-normal'.
 * @param {number=} reach Where ground cover is gone.
 * @return {!THREE.Material}
 */
export function plantMaterial(mode, reach = 0) {
  atlas ||= atlasTexture();
  const mat = new THREE.MeshLambertMaterial({
    map: mode.startsWith('bake') ? smallAtlas() : atlas,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    vertexColors: true,
    fog: !mode.startsWith('bake'),
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = {
      get value() {
        return performance.now() / 1000;
      },
    };
    shader.uniforms.uNear = {value: reach};
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float sway;
attribute vec3 face;
varying float vEdge;
varying float vKeep;
uniform float uTime;
uniform float uNear;
${mode === 'near' ? `attribute vec2 fade;\n${FULL}` : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vKeep = 1.0;
  ${fadeCode(mode)}
  vEdge = 1.0;
  if (dot(face, face) > 0.0) {
    vec3 fw = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * face);
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vEdge = abs(dot(fw, normalize(cameraPosition - wp.xyz)));
  }
  float ph = root.x * 0.11 + root.z * 0.07;
  transformed.x += sway * 0.012 * sin(uTime * 1.7 + ph);
  transformed.z += sway * 0.010 * sin(uTime * 1.3 + ph * 1.3);
}`,
      );
    shader.fragmentShader = softLight(shader.fragmentShader)
      .replace('#include <common>', '#include <common>\nvarying float vEdge;\nvarying float vKeep;')
      // cards seen edge-on wear away from their edges
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${mode.startsWith('bake') ? '' : 'diffuseColor.a *= smoothstep(0.1, 0.45, vEdge);'}\nif (${DITHER} >= vKeep) discard;`,
      )
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${bakeCode(mode)}`);
  };
  mat.customProgramCacheKey = () => `plant-${mode}`;
  return mat;
}

/**
 * The shader lines that fade plants: full plants dissolve over time and
 * fold away once gone; ground cover shrinks by distance.
 * @param {string} mode
 * @return {string}
 */
function fadeCode(mode) {
  switch (mode) {
    case 'near':
      return `vKeep = full(fade);
  if (vKeep <= 0.0) transformed = vec3(0.0);`;
    case 'cover':
      return 'transformed *= smoothstep(uNear, uNear * 0.75, distance(root.xz, cameraPosition.xz));';
  }
  return '';
}

/**
 * The last shader line for baking: plain colour, or the facing as colour.
 * @param {string} mode
 * @return {string}
 */
function bakeCode(mode) {
  switch (mode) {
    case 'bake-color':
      return 'gl_FragColor = vec4(diffuseColor.rgb, 1.0);';
    case 'bake-normal':
      return 'gl_FragColor = vec4(normal * 0.5 + 0.5, 1.0);';
  }
  return '';
}
