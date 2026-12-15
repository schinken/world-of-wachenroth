// Houses and landmarks share the tint shader and the same flame brightness.
import * as THREE from 'three';

/** Shade that makes a face glow by itself, like a lit window. */
export const GLOW = 2;
/** Shade that makes a face glow and flicker, like a flame. */
export const FLICKER = 3;
/** How bright the flames burn this frame. */
export const flicker = {value: 1};

/**
 * The material for the atlas: the vertex colour tints where the alpha mask
 * says so, and its alpha darkens like painted shadow. An alpha of GLOW or
 * more makes the face shine by itself, FLICKER also by the flicker.
 * @param {!THREE.Texture} map
 * @return {!THREE.MeshLambertMaterial}
 */
export function tintedMaterial(map) {
  const mat = new THREE.MeshLambertMaterial({map, vertexColors: true, side: THREE.DoubleSide});
  mat.onBeforeCompile = shader => {
    shader.uniforms.flicker = flicker;
    shader.fragmentShader =
      'uniform float flicker;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `float tintMask = clamp(sampledDiffuseColor.a * 2.0 - 1.0, 0.0, 1.0);
        vec3 painted = sampledDiffuseColor.rgb * diffuse * mix(vec3(1.0), vColor.rgb, tintMask);
        float glow = step(${GLOW - 0.5}, vColor.a);
        vec3 shine = painted * glow * mix(1.0, flicker, step(${FLICKER - 0.5}, vColor.a));
        diffuseColor.rgb = painted * vColor.a * (1.0 - glow);
        diffuseColor.a = 1.0;`,
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += shine;');
  };
  return mat;
}

// Paving and floors share the building atlas. Offset only those faces to
// avoid flicker where they meet the terrain or another floor.
export function landmarkMaterials(map, {groundUnits = -4} = {}) {
  const mat = tintedMaterial(map);
  const groundMat = tintedMaterial(map);
  groundMat.polygonOffset = true;
  groundMat.polygonOffsetFactor = -2;
  groundMat.polygonOffsetUnits = groundUnits;
  return {mat, groundMat};
}
