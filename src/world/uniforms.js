// Shared shader inputs for the terrain, water and sky.
import * as THREE from 'three';
import {noiseTexture} from '../paint.js';
import {HEIGHTS, NX, NY, STEP, X0, Y0} from './heights.js';

// The ground's heights for the shaders: the terrain and the water's depth.
const HEIGHT_TEX = new THREE.DataTexture(HEIGHTS, NX + 1, NY + 1, THREE.RedFormat, THREE.FloatType);
HEIGHT_TEX.needsUpdate = true;
export const GRID = {
  tHeight: {value: HEIGHT_TEX},
  grid: {value: new THREE.Vector3(X0, Y0, STEP)},
  gridSize: {value: new THREE.Vector2(NX, NY)},
};

export const NOISE = noiseTexture();
// Reflections follow the same horizon colour and clock as the clouds.
export const HORIZON = {value: null};
export const TIME = {value: 0};
