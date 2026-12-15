/**
 * @fileoverview Röckelein's yards: what lies, stands and moves between the
 * works buildings (village-works.js builds the buildings and the plant).
 *
 * Laid out after the aerial photo and the surface model of the Bayerische
 * Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0): rows of wall
 * panels, slab stacks and rusty moulds on the north yard, floor slabs under
 * the west crane, beams and a heap of white chippings under the long crane,
 * a grid of block pallets in foil on the depot yard, sand and gravel on the
 * west yard. What Röckelein makes (floor and wall elements, double walls,
 * stairs, pipes and shafts, blocks, paving) is from its own pages; the rest
 * is made up, goblin fashion.
 *
 * Everything goes into a few meshes: per part of the yard a near and a far
 * mesh (a THREE.LOD), one mesh that shows from everywhere, the ground, the
 * see-through marks on it, the turning mixer drum, the swinging chain and
 * the puffs of steam, smoke and dust.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {fileTrunk, groundAt, rng} from '../world.js';
import {landmarkMaterials} from './building-material.js';
import {list, meshOf, withTiles} from './house-mesh.js';
import {cover} from './village-kit.js';
import {paintYard, puff} from './works-yard-paint.js';
import {craneYard, midYard} from './yard/central.js';
import {depotYard, gate} from './yard/depot.js';
import {APRONS, HEAPS, PARTS} from './yard/layout.js';
import {markMesh} from './yard/markings.js';
import {northYard} from './yard/north.js';
import {createPlacement} from './yard/placement.js';
import {pile} from './yard/shapes.js';
import {masts, southYard} from './yard/south.js';
import {westYard} from './yard/west.js';

export {overlap} from './yard/placement.js';

// Only moving parts and particle sources are needed after construction.
let animation = null;
let clock = 0;

/** What could not be placed and why, for tools: x, y, reason. */
export const MISSES = [];

/**
 * Builds the yard dressing into the scene. Called after the landmarks.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintYard();
  const {mat, groundMat} = landmarkMaterials(atlas.map);
  const parts = PARTS.map(b => ({box: b, near: list(), far: list()}));
  const motion = {spin: [], swing: [], puffs: []};
  const ctx = {
    r: rng(97),
    placement: createPlacement(MAP.buildings, parts, MISSES),
    main: list(),
    ground: list(),
    marks: {p: [], u: [], c: []},
    motion,
  };

  // Each builder reserves space and advances the same random sequence.
  withTiles({main: atlas.tile, ground: atlas.ground.tile}, () => {
    for (const q of APRONS) {
      cover(ctx.ground, q, 'yardConc', '#c4c2bc', ctx.r, 4, 0.08);
    }
    for (const [x, y, rad, h, hex, st, a] of HEAPS) {
      pile(ctx.r, ctx.main, x, y, rad, h, hex, st, a);
      fileTrunk(x, y, rad * 0.8);
      ctx.placement.hold(x, y, rad * 0.75);
    }
    westYard(ctx);
    northYard(ctx);
    craneYard(ctx);
    midYard(ctx);
    gate(ctx);
    depotYard(ctx);
    southYard(ctx);
    masts(ctx);
  });

  const group = new THREE.Group();
  group.name = 'worksYard';
  const tris = [];
  for (const P of parts) {
    const [x0, y0, x1, y1] = P.box;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const cz = groundAt(cx, cy);
    const lod = new THREE.LOD();
    lod.position.set(cx, cz, cy);
    for (const [m, d] of [
      [P.near, 0],
      [P.far, Math.hypot(x1 - x0, y1 - y0) / 2 + 70],
    ]) {
      const mesh = meshOf([m], mat) || new THREE.Group();
      mesh.position.set(-cx, -cz, -cy);
      lod.addLevel(mesh, d);
    }
    group.add(lod);
    tris.push([Math.round(P.near.n / 3), Math.round(P.far.n / 3)]);
  }
  const main = meshOf([ctx.main], mat);
  if (main) {
    group.add(main);
  }
  const ground = meshOf([ctx.ground], groundMat, false);
  if (ground) {
    group.add(ground);
  }
  group.add(markMesh(ctx.marks, atlas.ground.map));
  for (const S of [...motion.spin, ...motion.swing]) {
    S.mesh = meshOf([S.m], mat, false) || new THREE.Group();
    S.pivot.add(S.mesh);
    group.add(S.pivot);
  }
  const points = puffPoints(motion.puffs);
  animation = {...motion, points};
  group.add(points);
  scene.add(group);
  console.log(
    `works yard: ${Math.round(performance.now() - t0)} ms, triangles near/far ${JSON.stringify(tris)} main ${ctx.main.n / 3} ground ${ctx.ground.n / 3} marks ${ctx.marks.p.length / 9}`,
  );
}

/**
 * Called every frame: the mixer drum turns, the chain swings, steam, smoke
 * and dust rise.
 * @param {number} dt
 */
export function update(dt) {
  if (!animation) {
    return;
  }
  const {spin, swing, puffs, points} = animation;
  clock += Math.min(dt, 0.1);
  for (const S of spin) {
    S.mesh.rotation.y = clock * S.speed;
  }
  for (const S of swing) {
    S.pivot.rotation.x = Math.sin(clock * S.speed + S.phase) * S.amp;
    S.pivot.rotation.z = Math.sin(clock * S.speed * 0.71 + S.phase * 2) * S.amp * 0.6;
  }

  const pos = points.geometry.attributes.position;
  const per = points.userData.per;
  puffs.forEach((E, c) => {
    for (let k = 0; k < per; k++) {
      const t = (clock * E.rate + k / per + c * 0.37) % 1;
      const wob = Math.sin(t * 7 + c + k) * E.spread;
      pos.setXYZ(c * per + k, E.x + t * E.drift[0] + wob, E.z + t * E.rise, E.y + t * E.drift[1] + Math.cos(t * 5 + k) * E.spread);
    }
  });
  pos.needsUpdate = true;
}

/**
 * The puffs of steam, smoke and dust as one Points.
 * @param {!Array<!Object>} puffs
 * @return {!THREE.Points}
 */
function puffPoints(puffs) {
  const per = 8;
  const geo = new THREE.BufferGeometry();
  const col = [];
  for (const E of puffs) {
    const c = new THREE.Color(E.hex);
    for (let k = 0; k < per; k++) {
      col.push(c.r, c.g, c.b);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(puffs.length * per * 3), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const p = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: puff(), size: 2.4, transparent: true, depthWrite: false, opacity: 0.6, vertexColors: true}),
  );
  p.frustumCulled = false;
  p.userData.per = per;
  return p;
}
