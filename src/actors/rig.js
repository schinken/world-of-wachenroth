// Cache geometry and materials by appearance. Each actor has its own skeleton and pose.
import * as THREE from 'three';
import {bone, skinned} from '../actor-kit.js';

const built = new Map();

// How much of its drawn detail each kind of model keeps (see kit() in
// actor-kit.js): close up, and as the cheap stand-in seen from afar.
export const DETAIL = {
  orc: [0.65, 0.35],
  peon: [0.5, 0.25],
  grunt: [0.45, 0.25],
  human: [0.6, 0.3],
  boar: [0.5, 0.3],
  keiler: [0.55, 0.3],
  wolf: [0.6, 0.3],
  maggot: [0.8, 0.3],
  critter: [0.5, 0.3],
};

/**
 * Builds a model's meshes and paint once and keeps them for the next one of
 * its kind.
 * @param {string} key
 * @param {function(number): !Object} build Returns {geo, bones} at a detail.
 * @param {function(): !THREE.Material} paint
 * @param {!Array<number>} detail Near and far, from DETAIL.
 * @return {!Object} geo, far, bones, material
 */
export function once(key, build, paint, detail) {
  if (!built.has(key)) {
    const made = build(detail[0]);
    made.far = build(detail[1]).geo;
    made.material = paint();
    built.set(key, made);
  }
  return built.get(key);
}

/**
 * A painted material: lit by the sun, with a little of the paint showing
 * even in shadow, as hand-painted textures do.
 * @param {!THREE.Texture} map
 * @return {!THREE.Material}
 */
export function paintMat(map) {
  return new THREE.MeshLambertMaterial({map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18});
}

/**
 * The parts every model has.
 * @param {string} kind orc, human, boar or wolf
 * @param {!Object} made geo, bones, material from once()
 * @param {number} height Where the name plate goes.
 * @param {number} radius Of a sphere around the model.
 * @return {!Object}
 */
export function rig(kind, made, height, radius) {
  const root = new THREE.Group();
  const {mesh, bones} = skinned(made, made.material, radius);
  root.add(mesh);
  return {
    kind,
    root,
    mesh,
    b: bones,
    height,
    near: made.geo,
    far: made.far,
    lazy: 0,
    skipped: 0,
    fallen: 0,
    fall: 0,
    time: Math.random() * 10,
    phase: 0,
    move: 0,
    run: 0,
    hit: 9,
    hitKind: 0,
    look: 0,
    lookTo: 0,
    lookIn: 2,
    graze: 0,
  };
}

/**
 * The bones of anything on two legs.
 * @param {!Object} k
 * @param {!Object} j Where the joints are, for the left side (+x).
 */
export function bipedBones(k, j) {
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'hips', 'root', j.hips);
  bone(k, 'spine', 'hips', j.spine);
  bone(k, 'chest', 'spine', j.chest);
  bone(k, 'neck', 'chest', j.neck);
  bone(k, 'head', 'neck', j.head);
  bone(k, 'loinF', 'hips', [0, j.hips[1], j.hips[2] + j.loin]);
  bone(k, 'loinB', 'hips', [0, j.hips[1], j.hips[2] - j.loin]);
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const m = p => [p[0] * s, p[1], p[2]];
    bone(k, 'shoulder' + side, 'chest', m(j.shoulder));
    bone(k, 'arm' + side, 'shoulder' + side, m(j.arm));
    bone(k, 'fore' + side, 'arm' + side, m(j.elbow));
    bone(k, 'hand' + side, 'fore' + side, m(j.wrist));
    bone(k, 'thigh' + side, 'hips', m(j.hip));
    bone(k, 'shin' + side, 'thigh' + side, m(j.knee));
    bone(k, 'foot' + side, 'shin' + side, m(j.ankle));
  }
}

/**
 * A point part way between two others.
 * @param {!Array<number>} a
 * @param {!Array<number>} b
 * @param {number} t
 * @return {!Array<number>}
 */
export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Mirrors a point to a side: s 1 is the left (+x), -1 the right.
 * @param {!Array<number>} p
 * @param {number} s
 * @return {!Array<number>}
 */
export function side(p, s) {
  return [p[0] * s, p[1], p[2]];
}
