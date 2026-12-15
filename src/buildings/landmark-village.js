/**
 * @fileoverview Edeka, Röckelein, the Kindergarten and the Ebrachtalhalle,
 * modelled after the real ones (LoD2 roofs and the aerial photo of the
 * Bayerische Vermessungsverwaltung, CC BY 4.0) in the painted style of the
 * Horde village:
 *
 * - "Edeka Claudia", now MeinMarkt24: a three storey house on Reumannswinder
 *   Straße with the shop below, a yellow sign with blue letters, an awning
 *   over crates of fruit and a paved car park. You can walk in.
 * - Röckelein Baustoffwerk and Werkshof: see village-works.js.
 * - Kita Villa Kunterbunt: a yellow bungalow with brown shingled gables, a
 *   bright sign, a bug hotel, a picket fence and a playground.
 * - Ebrachtalhalle: a big hall with a red hide roof, a skylight along the
 *   ridge and a foyer towards Schulstraße.
 */

import * as THREE from 'three';
import {MAP} from '../../map.js';
import {clampToWalls, pip, rng} from '../world.js';
import {landmarkMaterials} from './building-material.js';
import {list, meshOf, withTiles} from './house-mesh.js';
import {POIat} from './houses.js';
import {paveSplat} from './village-kit.js';
import {paintVillage} from './village-paint.js';
import {MOVERS, STEAM, WORKS, animateWorks, buildWorks} from './village-works.js';
import {buildHall} from './village/hall.js';
import {buildKiga} from './village/kindergarten.js';
import {buildShop} from './village/shop.js';
import {grow, keepDoor, own} from './village/site.js';

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['shop', 'works', 'depot', 'kindergarten', 'hall'];

// Points inside the other buildings of each site, which are claimed too.
const SHOP_MORE = [
  [1030.2, 700.8],
  [1014, 702.6],
  [1012.5, 706.4],
];

const KIGA_MORE = [
  [1424, 760.9],
  [1413.4, 759.3],
  [1417, 741],
];

/**
 * Every building with one of the points in it.
 * @param {!Array<!Array<number>>} pts
 * @return {!Array<!Object>}
 */
function buildingsAt(pts) {
  const out = [];
  for (const [x, y] of pts) {
    for (const b of MAP.buildings) {
      if (pip(x, y, b.p) && !out.includes(b)) {
        out.push(b);
      }
    }
  }
  return out;
}

const OWN = {shop: null, kiga: null, hall: null, shopSheds: [], kigaSheds: []};

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {
  OWN.shop = POIat('shop');
  // the point of the Kita lies by its shed: take the house itself
  OWN.kiga = buildingsAt([[1442, 754]])[0] || POIat('kindergarten');
  OWN.hall = POIat('hall');
  OWN.shopSheds = buildingsAt(SHOP_MORE);
  OWN.kigaSheds = buildingsAt(KIGA_MORE);
  const more = [...OWN.shopSheds, ...OWN.kigaSheds, ...buildingsAt(WORKS.map(w => w.at))];
  for (const b of [OWN.shop, OWN.kiga, OWN.hall, ...more]) {
    if (b) {
      b.claimed = true;
    }
  }
}

// Small things show within this many metres of a site, shadows a bit
// further; HYST keeps them from flipping at the edge.
const DETAIL = 110;
const SHADOW = 160;
const HYST = 15;

/** The sites: lists while building, meshes after. */
const SITES = [];

/**
 * A new site with its lists: main (always), detail (close by), ground
 * (cover on the land), up (the floors above a shop you walk into) and inner
 * (its inside).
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
    box: [Infinity, Infinity, -Infinity, -Infinity],
    close: false,
  };
  SITES.push(s);
  return s;
}

/** The shop you can walk into: its building, site and floor heights. */
let SHOP = null;

/**
 * Builds the claimed buildings, inside and out, and files them for
 * collisions with fileHouse(). Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  const atlas = paintVillage();
  const {mat, groundMat} = landmarkMaterials(atlas.map);
  withTiles({main: atlas.tile}, () => {
    const r = rng(31);
    SHOP = buildShop(site('shop'), r, OWN.shop, OWN.shopSheds);
    buildKiga(site('kindergarten'), r, OWN.kiga, OWN.kigaSheds);
    buildHall(site('hall'), r, OWN.hall);
    const works = site('works');
    // the plant paints with its own atlas: it sets plant.mat and plant.groundMat
    const plant = site('plant');
    const yards = buildWorks(works, {own: (b, top) => own(works, b, top), grow: (...a) => grow(works, ...a), keepDoor, plant, r});
    paveSplat(scene, yards);
  });
  const group = new THREE.Group();
  const tris = {};
  const meshOr = (m, material, shadows) => meshOf([m], material, shadows) || new THREE.Group();
  for (const s of SITES) {
    const m = s.mat || mat;
    s.mainMesh = meshOr(s.main, m, true);
    s.detailMesh = meshOr(s.detail, m, true);
    s.groundMesh = meshOr(s.ground, s.groundMat || groundMat, false);
    s.upMesh = meshOr(s.up, m, true);
    s.innerMesh = meshOr(s.inner, m, false);
    s.detailMesh.visible = s.innerMesh.visible = false;
    group.add(s.mainMesh, s.detailMesh, s.groundMesh, s.upMesh, s.innerMesh);
    tris[s.name] = [s.main, s.detail, s.ground, s.up, s.inner].map(m => m.n / 3);
  }
  for (const M of MOVERS) {
    M.mesh = meshOf([M.m], M.mat || mat) || new THREE.Group();
    group.add(M.mesh);
  }
  steam = steamPuffs();
  group.add(steam);
  scene.add(group);
  console.log(`village: ${Math.round(performance.now() - t0)} ms, triangles main/detail/ground/up/inner ${JSON.stringify(tris)}`);
}

/**
 * How far a point is from a box.
 * @param {!Array<number>} box
 * @param {number} x
 * @param {number} y
 * @return {number}
 */
const away = (box, x, y) => Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

/** Whether the hero is in the shop. */
let inShop = false;
let steam = null;
let clock = 0;
let last = performance.now();

/**
 * Steam from the stacks of the works: soft white puffs that rise, swell and
 * fade, one Points for all.
 * @return {!THREE.Points}
 */
function steamPuffs() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(250,250,250,0.7)');
  grad.addColorStop(0.6, 'rgba(230,230,235,0.3)');
  grad.addColorStop(1, 'rgba(220,220,225,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const per = 8;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEAM.length * per * 3), 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 3.2, transparent: true, depthWrite: false, opacity: 0.75}),
  );
  points.frustumCulled = false;
  points.userData.per = per;
  return points;
}

/**
 * Called every frame with the hero's position: small things show close by,
 * the floors above the shop lift while the hero is inside.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {
  const now = performance.now();
  clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const s of SITES) {
    const d = away(s.box, x, y);
    s.close = d < DETAIL + (s.close ? HYST : 0);
    s.detailMesh.visible = s.close;
    s.mainMesh.castShadow = d < SHADOW;
    s.detailMesh.castShadow = d < 60;
  }
  const works = SITES.find(s => s.name === 'works');
  animateWorks(clock, x, y);
  if (steam) {
    const pos = steam.geometry.attributes.position;
    const per = steam.userData.per;
    const near = works.close;
    STEAM.forEach(([cx, cy, cz], c) => {
      for (let k = 0; k < per; k++) {
        const i = c * per + k;
        if (!near) {
          pos.setXYZ(i, 0, -999, 0);
          continue;
        }
        const t = (clock * 0.3 + k / per + c * 0.37) % 1;
        pos.setXYZ(i, cx + t * 2.5 + Math.sin(t * 6 + c) * 0.4, cy + t * 7, cz + t * 1.2);
      }
    });
    pos.needsUpdate = true;
  }
  if (!SHOP) {
    return;
  }
  const b = SHOP.b;
  inShop = x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && pip(x, y, b.p);
  SHOP.s.upMesh.visible = !inShop;
  SHOP.s.innerMesh.visible = away([b.x0, b.y0, b.x1, b.y1], x, y) < 40;
}

/**
 * Keeps the camera inside the shop while the hero is in it, in front of
 * its walls.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {
  if (SHOP) {
    clampToWalls(head, pos, SHOP.b, inShop ? SHOP.floor1 : SHOP.b.top);
  }
}
