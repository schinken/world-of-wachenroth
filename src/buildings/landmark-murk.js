/**
 * @fileoverview Murk: the Bekleidungshaus, the Tankautomat and the
 * Waschstraße on Anton-Murk-Straße, modelled after the real ones in the
 * painted style of the village.
 *
 * Sources: the outline and the LoD2 heights (roof 10.1 m over the shop
 * floor, the annex 0.9 m lower, both porches 4.2 m), the 20 cm surface
 * model and the 20 cm aerial photo of the Bayerische Vermessungsverwaltung
 * (www.geodaten.bayern.de, CC BY 4.0) for the oriels, the rooflights, the
 * glass lantern, the rows of the car park, the canopy, the kiosk and the car
 * wash; the photos on murk.de for the colours, the lettering and the ELO
 * canopy.
 *
 * Everything is laid out in one frame along the front of the store: u runs
 * along the front towards the east-north-east, v out of it towards the car
 * park and the road (see murk/site.js).
 *
 * - The store: pale precast panels on a stone plinth under a teal cornice,
 *   V-shaped oriels in teal frames full of Dirndl, Lederhosen, tabards and
 *   gowns, MURK in teal letters with the family, the poster "Wir lieben
 *   Trachten!", two glass porches with gables, the café BACK in the annex
 *   with red parasols. You walk in through either porch: racks, mannequins,
 *   tables of folded clothes, changing booths, mirrors, the till, the café.
 * - The Tankautomat of ELO: the green canopy with the red stripe, two white
 *   columns, goblin pumps of riveted brass with glowing dials, the card
 *   machine, the price pylon in gold and silver, four chargers.
 * - The Waschstraße: a hall open at both ends that you can walk through, a
 *   gantry with three turning brushes riding back and forth, spray.
 * - The car park: red pavers in the bays, asphalt lanes, kerbed strips of
 *   grass with young trees and lamps, a shelter for handcarts.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {landmarkMaterials} from './building-material.js';
import {list, meshOf, withTiles} from './house-mesh.js';
import {POIat} from './houses.js';
import {paintMurk} from './murk-paint.js';
import {clampToWalls, pip, rng} from '../world.js';
import {away} from './murk/site.js';
import {buildStore} from './murk/store.js';
import {buildFuel} from './murk/fuel.js';
import {buildWash, runWash} from './murk/wash.js';
import {buildPark} from './murk/park.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['murk', 'fuel', 'carwash'];

// Other buildings of the site, by a point inside: the kiosk of the filling
// station and the shelter for handcarts on the car park.
const KIOSK_AT = [1906.6, 885.6];
const SHELTER_AT = [1921.2, 836];

// Small things show within this many metres of a site; HYST keeps them from
// flipping at the edge. The inside shows within INSIDE metres.
const DETAIL = 100;
const SHADOW = 160;
const HYST = 12;
const INSIDE = 45;

const OWN = {store: null, fuel: null, wash: null, kiosk: null, shelter: null};

/**
 * The building with a point in it.
 * @param {!Array<number>} p
 * @return {?Object}
 */
const buildingAt = p => MAP.buildings.find(b => pip(p[0], p[1], b.p)) || null;

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  OWN.store = POIat('murk');
  OWN.fuel = POIat('fuel');
  OWN.wash = POIat('carwash');
  OWN.kiosk = buildingAt(KIOSK_AT);
  OWN.shelter = buildingAt(SHELTER_AT);
  for (const b of Object.values(OWN)) {
    if (b) {
      b.claimed = true;
    }
  }
}

// ------------------------------------------------------------------ sites

/** The sites: lists while building, meshes after. */
const SITES = [];

/**
 * A new site with its lists: main (always), detail (close by), ground
 * (cover on the land), up (roofs lifted while the hero is inside), inner
 * and floor (the inside).
 * @param {string} name
 * @return {!Object}
 */
function site(name) {
  const s = {
    name,
    main: list(),
    detail: list(),
    ground: list(),
    up: list(),
    inner: list(),
    floor: list(),
    box: [Infinity, Infinity, -Infinity, -Infinity],
    close: false,
  };
  SITES.push(s);
  return s;
}

/** The store you can walk into: its building, site, heights and floor outline. */
let STORE = null;

/** The car wash you can walk through: its building, gantry and spray. */
let WASH = null;

// ------------------------------------------------------------------ build

/** How long building took and the triangles of each site's lists. */
export const STATS = {};

/**
 * Builds the claimed buildings, inside and out, the car park, and files
 * them for collisions. Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintMurk();
  const {mat, groundMat} = landmarkMaterials(atlas.map);
  withTiles({main: atlas.tile}, () => {
    // Keep the build order stable because all four sites share the same random sequence.
    const r = rng(43);
    STORE = buildStore(site('store'), r, OWN.store);
    const fuelPaving = buildFuel(site('fuel'), r, OWN.fuel, OWN.kiosk);
    WASH = buildWash(site('wash'), r, OWN.wash, mat);
    buildPark(site('park'), r, OWN.shelter, [fuelPaving, WASH?.paving].filter(Boolean));
  });
  const group = new THREE.Group();
  const tris = {};
  const meshOr = (m, material, shadows) => meshOf([m], material, shadows) || new THREE.Group();
  for (const s of SITES) {
    s.mainMesh = meshOr(s.main, mat, true);
    s.detailMesh = meshOr(s.detail, mat, true);
    s.groundMesh = meshOr(s.ground, groundMat, false);
    s.upMesh = meshOr(s.up, mat, true);
    s.innerMesh = meshOr(s.inner, mat, false);
    s.floorMesh = meshOr(s.floor, groundMat, false);
    s.detailMesh.visible = s.innerMesh.visible = s.floorMesh.visible = false;
    // named, so tools/zfight.js can say which pieces meet
    for (const k of ['main', 'detail', 'ground', 'up', 'inner', 'floor']) {
      s[`${k}Mesh`].name = `${s.name}.${k}`;
    }
    group.add(s.mainMesh, s.detailMesh, s.groundMesh, s.upMesh, s.innerMesh, s.floorMesh);
    tris[s.name] = [s.main, s.detail, s.ground, s.up, s.inner, s.floor].map(m => m.n / 3);
  }

  if (WASH) {
    group.add(WASH.gantry, WASH.spray);
  }
  scene.add(group);
  STATS.ms = Math.round(performance.now() - t0);
  STATS.tris = tris;
  console.log(`murk: ${STATS.ms} ms, triangles main/detail/ground/up/inner/floor ${JSON.stringify(tris)}`);
}

let clock = 0;
let last = performance.now();

/**
 * Called every frame with the hero's position: small things show close by,
 * the roofs lift while the hero is inside, the car wash runs.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  clock += dt;
  last = now;
  for (const s of SITES) {
    const d = away(s.box, x, y);
    s.close = d < DETAIL + (s.close ? HYST : 0);
    s.detailMesh.visible = s.close;
    s.mainMesh.castShadow = d < SHADOW;
    s.detailMesh.castShadow = d < 60;
    s.innerMesh.visible = s.floorMesh.visible = d < INSIDE;
  }
  for (const W of [STORE, WASH]) {
    if (W) {
      W.inside = pip(x, y, W.floor);
      W.s.upMesh.visible = !W.inside;
    }
  }
  if (WASH) {
    runWash(WASH, x, y, dt, clock);
  }
}

/**
 * Keeps the camera inside the store or the car wash while the hero is in
 * it: in front of the walls, under the roof.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  for (const W of [STORE, WASH]) {
    if (!W || !clampToWalls(head, pos, W.b, W.b.top)) {
      continue;
    }
    const roof = W.ceiling ? W.ceiling(pos.x, pos.z) : Infinity;
    if (W.inside && pos.y > roof) {
      const k = (roof - head.y) / Math.max(0.01, pos.y - head.y);
      pos.lerpVectors(head, pos, Math.max(0.05, Math.min(1, k)));
    }
  }
}
