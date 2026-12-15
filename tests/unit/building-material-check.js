import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DoubleSide, Texture} from 'three';
import {flicker, landmarkMaterials} from '../../src/buildings/building-material.js';

test('landmark floors share the atlas and flame lighting with walls but have their own depth offset', () => {
  const map = new Texture();
  const {mat, groundMat} = landmarkMaterials(map);
  for (const material of [mat, groundMat]) {
    assert.equal(material.map, map);
    assert.equal(material.vertexColors, true);
    assert.equal(material.side, DoubleSide);
    const shader = {uniforms: {}, fragmentShader: '#include <color_fragment>\n#include <emissivemap_fragment>'};
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.flicker, flicker);
    assert.match(shader.fragmentShader, /tintMask/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance/);
  }
  assert.equal(mat.polygonOffset, false);
  assert.equal(groundMat.polygonOffset, true);
  assert.equal(groundMat.polygonOffsetFactor, -2);
  assert.equal(groundMat.polygonOffsetUnits, -4);
  const homes = landmarkMaterials(map, {groundUnits: -2});
  assert.equal(homes.groundMat.polygonOffsetUnits, -2);
  assert.equal(groundMat.polygonOffsetUnits, -4);
});
