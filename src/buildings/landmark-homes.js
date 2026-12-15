/**
 * @fileoverview Flo's house (hq), the house no14 and the Rathaus, modelled
 * after the real ones: sizes, roof faces and gardens from the state survey
 * and aerial photos (as Grand Theft Wachenroth measured them), facades from
 * photos; painted and built chunky like the rest of the Horde village.
 *
 * Each landmark is built in a frame of its own: u along its front, v to the
 * back, z up from the street in front. Walls and roofs use the landmark
 * atlas (landmark-homes-textures.js); trim, Horde touches and the insides
 * use the house atlas, so they match the other houses.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {clampToWalls, fileDoor, fileHouse, groundAt, pip, rng} from '../world.js';
import {landmarkMaterials} from './building-material.js';
import {M, frameOf} from './homes/frame.js';
import {floHouse} from './homes/hq.js';
import {N14, no14} from './homes/no14.js';
import {TH} from './homes/townhall-plan.js';
import {rathaus} from './homes/townhall.js';
import {list, meshOf, withTiles} from './house-mesh.js';
import {POIat} from './houses.js';
import {furnish} from './interiors.js';
import {paintHomes} from './landmark-homes-textures.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['hq', 'no14', 'townhall'];

/**
 * The ground in front of every door, as circles [x, y, r], to be kept free
 * of trees and props.
 */
export const DOORS = [];

// Within NEAR metres the trim shows, within INSIDE the rooms; HYST keeps
// them from flipping at the edge.
const NEAR = 130;
const INSIDE = 45;
const HYST = 10;

/** The landmarks as built: meshes to show and hide, walk-in data. */
export const HOMES = [];

// The garage of no14, claimed with it.
let GARAGE = null;

const eye = new THREE.Vector3(0, -999, 0);

/**
 * The lists a landmark is built into: low (ground floor) and up (the rest)
 * on the landmark atlas, the same on the house atlas (t...), small things
 * (det, tDet), and the paving round it.
 * @return {!Object}
 */
const kit = () => ({doors: DOORS, low: list(), up: list(), tLow: list(), tUp: list(), det: list(), tDet: list(), ground: list()});

/**
 * Whether a line passes through an outline: a point along it every half
 * metre lies inside.
 * @param {!Array<number>} line Flat x, y.
 * @param {!Array<number>} p Outline, flat x, y.
 * @return {boolean}
 */
function crosses(line, p) {
  for (let i = 0; i + 3 < line.length; i += 2) {
    const len = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    for (let d = 0; d <= len; d += 0.5) {
      const t = len ? d / len : 0;
      if (pip(line[i] + (line[i + 2] - line[i]) * t, line[i + 1] + (line[i + 3] - line[i + 1]) * t, p)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Drops the fences and hedges of the map that run through the outlines,
 * and the trees standing in them.
 * @param {!Array<!Array<number>>} outlines Flat x, y each.
 */
function clearMap(outlines) {
  for (const key of ['fences', 'hedges']) {
    MAP[key] = MAP[key].filter(line => !outlines.some(p => crosses(line, p)));
  }
  const t = MAP.trees;
  const keep = [];
  for (let i = 0; i < t.length; i += 3) {
    if (!outlines.some(p => pip(t[i], t[i + 1], p))) {
      keep.push(t[i], t[i + 1], t[i + 2]);
    }
  }
  MAP.trees = keep;
}

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  const flat = (F, uv) => uv.flatMap(([u, v]) => M(F, u, v));
  const clear = [];
  for (const name of CLAIMS) {
    const b = POIat(name);
    if (b) {
      b.claimed = true;
      clear.push(grownBox(b.p, 1));
    }
  }
  const th = frameOf('townhall', 0);
  clear.push(
    flat(th, [
      [-4, -5.5],
      [TH.L + 3, -5.5],
      [TH.L + 3, 0],
      [-4, 0],
    ]),
  );
  const hq = frameOf('hq', 0);
  clear.push(
    flat(hq, [
      [11, 2],
      [19.9, 2],
      [19.9, -13],
      [4, -13],
      [4, 0],
    ]),
  );
  // no14's garage, and its garden replaced by the one measured
  const n14 = frameOf('no14', 0);
  const gb = MAP.buildings.find(b => pip(...M(n14, -4, 1), b.p));
  if (gb) {
    gb.claimed = true;
    GARAGE = gb;
  }
  clear.push(flat(n14, N14.plot));
  clearMap(clear);
  MAP.fences.push(
    ...N14.fences.map(line =>
      flat(
        n14,
        line.reduce((out, v, i) => (i % 2 ? out : [...out, [v, line[i + 1]]]), []),
      ),
    ),
  );
  MAP.hedges.push(
    ...N14.hedges.map(line =>
      flat(n14, [
        [line[0], line[1]],
        [line[2], line[3]],
      ]),
    ),
  );
  for (const [u, v, h] of N14.trees) {
    MAP.trees.push(...M(n14, u, v), h);
  }
}

/**
 * The box round an outline grown by d metres, as an outline.
 * @param {!Array<number>} p Flat x, y.
 * @param {number} d
 * @return {!Array<number>}
 */
function grownBox(p, d) {
  const xs = p.filter((_, i) => i % 2 === 0);
  const ys = p.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs) - d, Math.max(...xs) + d, Math.min(...ys) - d, Math.max(...ys) + d];
  return [x0, y0, x1, y0, x1, y1, x0, y1];
}

/**
 * Turns lists into a mesh, or an empty group.
 * @param {!Array<!Object>} lists
 * @param {!THREE.Material} mat
 * @param {boolean=} shadows
 * @return {!THREE.Object3D}
 */
const meshOr = (lists, mat, shadows = true) => meshOf(lists, mat, shadows) || new THREE.Group();

/**
 * Builds the claimed buildings, inside and out, and files them for
 * collisions with fileHouse(). Called after houses.build().
 * @param {!THREE.Scene} scene
 * @param {!Object} houses The tiles and material returned by houses.build().
 */
export function build(scene, houses) {
  const {tile, map} = paintHomes();
  withTiles({main: houses.tile, homes: tile}, () => buildHomes(scene, map, houses.mat));
  // keep the ground in front of the doors free of trees and props
  for (const [x, y, r] of DOORS) {
    fileDoor(x, y, r);
  }
}

/**
 * Builds the landmarks and collects their doors in DOORS.
 * @param {!THREE.Scene} scene
 * @param {!THREE.Texture} map
 * @param {!THREE.Material} theirs Material of the ordinary houses.
 */
function buildHomes(scene, map, theirs) {
  const {mat: mine, groundMat: flat} = landmarkMaterials(map, {groundUnits: -2});
  const group = new THREE.Group();
  const r = rng(41);
  for (const name of CLAIMS) {
    const b = POIat(name);
    if (!b || !b.claimed) {
      continue;
    }
    const K = kit();
    const H = {name, b, hit: false, walk: false, near: false};
    switch (name) {
      case 'townhall':
        rathaus(b, K);
        H.walk = true;
        break;
      case 'hq':
        floHouse(b, K);
        H.walk = true;
        break;
      case 'no14':
        no14(K);
        if (GARAGE) {
          H.also = GARAGE;
        }
        break;
      default:
        continue;
    }
    if (!b.top) {
      b.top = groundAt(b.p[0], b.p[1]) + 12;
    }
    b.x0 = b.y0 = Infinity;
    b.x1 = b.y1 = -Infinity;
    for (let i = 0; i < b.p.length; i += 2) {
      b.x0 = Math.min(b.x0, b.p[i]);
      b.x1 = Math.max(b.x1, b.p[i]);
      b.y0 = Math.min(b.y0, b.p[i + 1]);
      b.y1 = Math.max(b.y1, b.p[i + 1]);
    }
    if (H.walk) {
      b.enter = name;
      b.open = true;
      const inner = list();
      // furnish() frames the doorway outside in dark timber; set back into
      // the reveal, the frame stays inside and the portal shows
      const door = b.door;
      b.door = {...door, A: [door.A[0] - door.nrm[0] * 0.32, door.A[1] - door.nrm[1] * 0.32]};
      furnish({w: inner, t: inner, g: inner}, b, r);
      b.door = door;
      H.inside = meshOr([inner], theirs);
      H.inside.visible = false;
      group.add(H.inside);
    }
    fileHouse(b);
    H.box = [b.x0 - 6, b.y0 - 6, b.x1 + 6, b.y1 + 6];
    if (H.also) {
      const g = H.also;
      const xs = g.p.filter((_, i) => i % 2 === 0);
      const ys = g.p.filter((_, i) => i % 2 === 1);
      [g.x0, g.x1, g.y0, g.y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      g.top = b.top;
      fileHouse(g);
    }
    // few draw calls: what never hides apart goes into one mesh
    const lift = H.walk ? [] : [K.up];
    const tLift = H.walk ? [] : [K.tUp];
    H.low = meshOr([K.low, K.det, ...lift], mine);
    H.up = meshOr(H.walk ? [K.up] : [], mine);
    H.tLow = meshOr([K.tLow, K.tDet, ...tLift], theirs);
    H.tUp = meshOr(H.walk ? [K.tUp] : [], theirs);
    H.ground = meshOr([K.ground], flat, false);
    for (const k of ['low', 'up', 'tLow', 'tUp', 'ground', 'inside']) {
      if (H[k]) {
        H[k].name = `${name}.${k}`;
        group.add(H[k]);
      }
    }
    HOMES.push(H);
  }
  scene.add(group);
  const tris = {};
  group.traverse(o => o.isMesh && (tris[o.name] = o.geometry.attributes.position.count / 3));
  console.log(`landmark homes: triangles ${JSON.stringify(tris)}`);
}

/**
 * Shows each landmark's parts by distance, and lifts the upper floors off a
 * walk-in house while the hero or the camera is inside. Called every frame.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  for (const H of HOMES) {
    const [x0, y0, x1, y1] = H.box;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    H.near = d < NEAR + (H.near ? HYST : 0);
    const b = H.b;
    H.hit =
      H.walk &&
      ((x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p)) ||
        (eye.x > b.x0 && eye.x < b.x1 && eye.z > b.y0 && eye.z < b.y1 && eye.y < b.eaveZ && pip(eye.x, eye.z, b.p)));
    H.up.visible = !H.hit;
    H.tUp.visible = H.near && !H.hit;
    H.tLow.visible = H.near;
    if (H.inside) {
      H.inside.visible = d < INSIDE;
      H.inside.castShadow = H.hit;
    }
  }
}

/**
 * Keeps the camera inside a claimed building the hero has walked into, and
 * in front of its walls from outside. Called every frame with the camera.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  for (const H of HOMES) {
    if (H.walk) {
      clampToWalls(head, pos, H.b, H.hit ? H.b.F.base + H.b.F.sh : H.b.top);
    }
  }
  // remember where the camera is, to lift the roof when it slips inside
  eye.copy(pos);
}
