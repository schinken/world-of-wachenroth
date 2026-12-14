import * as THREE from 'three';
import {CELL, GRID, PAD, atlas} from './vehicle-textures.js';
import {geometryOf as atlasGeometry} from '../rendering/atlas-geometry.js';

let MATERIAL = null;

/**
 * The one material of all machines: the atlas, repeated per tile in the
 * shader, tinted by the corner colours, glowing where a corner says so,
 * darker near the ground.
 * @return {!THREE.Material}
 */
export function material() {
  if (MATERIAL) {
    return MATERIAL;
  }
  const tex = new THREE.CanvasTexture(atlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  MATERIAL = new THREE.MeshLambertMaterial({map: tex, vertexColors: true, side: THREE.DoubleSide});
  MATERIAL.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 tileGlow;\nflat varying vec2 vTile;\nvoid main() {\nvTile = tileGlow.xy;')
      .replace(
        '#include <beginnormal_vertex>',
        'vColor.rgb *= 0.6 + 0.4 * clamp(tileGlow.z / 0.9, 0.0, 1.0);\n#include <beginnormal_vertex>',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'flat varying vec2 vTile;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `float tileNo = floor(vTile.x + 0.5);
        vec2 cellXY = vec2(mod(tileNo, ${GRID}.0), floor(tileNo / ${GRID}.0));
        vec2 dx = dFdx(vMapUv) * ${CELL - 2 * PAD}.0;
        vec2 dy = dFdy(vMapUv) * ${CELL - 2 * PAD}.0;
        float lod = clamp(0.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.0, 4.0);
        vec2 st = (cellXY * ${CELL}.0 + ${PAD}.0 + fract(vMapUv) * ${CELL - 2 * PAD}.0) / ${GRID * CELL}.0;
        diffuseColor *= textureLod(map, st, lod);`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vTile.y;');
  };
  return MATERIAL;
}

/**
 * Turns a bag into a geometry for the material.
 * @param {!Object} b
 * @param {boolean} shadeFeet Darken corners near y 0.
 * @return {!THREE.BufferGeometry}
 */
export function geometryOf(b, shadeFeet) {
  return atlasGeometry(b, shadeFeet ? (x, y) => y : () => 9);
}
