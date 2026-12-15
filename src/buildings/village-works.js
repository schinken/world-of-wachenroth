/**
 * @fileoverview Röckelein Baustoffwerk and Werkshof on Kaspar-Röckelein-
 * Straße, the concrete works east of the village, as goblin engineering:
 * precast halls of pale cladding between concrete pillars, ribbon windows
 * and the blue fascia, roller gates with their numbers, roofs of fibre
 * cement in several spans with roof lights and ridge lanterns; the cream
 * mixing tower with the blue-red KR, its two slim blue silos and the belt
 * gallery that climbs to it; blue gantry cranes on rows of concrete
 * pillars; the head office with its ribbon windows, the "Kaspar Röckelein"
 * house with the bell in its steel triangle; floodlight masts and the fence.
 *
 * Where things stand, how high and in how many spans comes from the LoD2
 * buildings, the surface model (DOM20) and the aerial photo of the
 * Bayerische Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0);
 * the look from the company's photos and logo and from aerial photos on
 * Wikimedia Commons; what they cannot tell is made up.
 *
 * The plant paints with its own atlas (works-paint.js) into the `plant`
 * site; works-yard.js dresses the yards separately.
 */

import {MAP} from '../../map.js';
import {pip} from '../world.js';
import {landmarkMaterials} from './building-material.js';
import {withTiles} from './house-mesh.js';
import {groundRange, pairs} from './village-kit.js';
import {paintWorks} from './works-paint.js';
import {outline} from './works/geometry.js';
import {bunker, fence, mast, pylon} from './works/grounds.js';
import {hall, plantBlock} from './works/halls.js';
import {BELTS, GANTRIES, MASTS, PLANT, SILOS, WEST_SILOS, WORKS} from './works/layout.js';
import {frontHouse, headOffice, office, shelter} from './works/offices.js';
import {roofSilo, screws, silo} from './works/silos.js';
import {cabin, tower} from './works/tower.js';
import {belt, gantry} from './works/transport.js';

export {WORKS};

/** Crane bridges, trolleys, belts and cogs that move: a list each and how. */
export const MOVERS = [];

/** Where steam rises: scene points. */
export const STEAM = [];

/** The plant's site, kept to show its moving things only close by. */
let PL = null;

// Beyond this many metres from the works the far shells stand in.
const FAR_AT = 330;

/**
 * Builds the works into the sites' lists.
 * @param {!Object} s The village site sharing the plant's bounds.
 * @param {{own: function(!Object, number), grow: function(number, number, number, number), keepDoor: function(!Array<number>, !Array<number>), plant: !Object, r: function(): number}} ctx
 * @return {!Array<!Array<!Array<number>>>} The yards, to pave.
 */
export function buildWorks(s, ctx) {
  const {map, tile} = paintWorks();
  Object.assign(ctx.plant, landmarkMaterials(map));
  return withTiles({main: tile}, () => buildPlant(s, ctx));
}

function buildPlant(s, ctx) {
  const {r, plant: p} = ctx;
  PL = p;
  // Builders put distant shells in p.inner and register moving parts and steam here.
  p.movers = MOVERS;
  p.steam = STEAM;
  let gateNo = 1;
  for (const w of WORKS) {
    const b = MAP.buildings.find(o => pip(w.at[0], w.at[1], o.p) && o.claimed && !o.built);
    if (!b) {
      continue;
    }
    b.built = true;
    switch (w.kind) {
      case 'tower':
        tower(p, b, r, ctx);
        break;
      case 'cabin':
        cabin(p, b, ctx);
        break;
      case 'silohouse':
        plantBlock(p, outline(b.p), 13.2, r, -0.3);
        ctx.own(b, groundRange(outline(b.p))[1] + 20);
        break;
      case 'office':
        office(p, b, w, r, ctx);
        break;
      case 'hq':
        headOffice(p, b, r, ctx);
        break;
      case 'front':
        frontHouse(p, b, r, ctx);
        break;
      case 'open':
        shelter(p, b, r, ctx);
        break;
      default:
        gateNo = hall(p, b, w, r, ctx, gateNo);
    }
  }
  for (const [q, h] of PLANT) {
    plantBlock(p, q, h, r);
  }
  for (const [x, y, rad, h] of SILOS) {
    silo(p, x, y, rad, h, r);
  }
  for (const [x, y, rad, h] of WEST_SILOS) {
    roofSilo(p, x, y, rad, h);
  }
  screws(p);
  for (const B of BELTS) {
    belt(p, B);
  }
  GANTRIES.forEach((G, i) => gantry(p, G, i, r));
  bunker(p, r);
  for (const [x, y] of MASTS) {
    mast(p, x, y);
  }
  pylon(p, 1594, 1126.5, -0.8);
  fence(p);
  for (const M of MOVERS) {
    M.mat = p.mat;
  }
  // one box for both sites: the detail shows when the hero comes near
  p.box = s.box;
  const yard = MAP.areas.find(a => a.k === 'ind' && pip(1385, 1155, a.p));
  return yard ? [pairs(yard.p)] : [];
}

/**
 * Moves the works every frame: crane bridges ride their runways and their
 * trolleys cross, gravel rides the belts, the cogs turn.
 * @param {number} clock Seconds.
 * @param {number} x Hero.
 * @param {number} y Hero.
 */
export function animateWorks(clock, x, y) {
  const near = PL ? PL.close : true;
  let far = false;
  if (PL && PL.mainMesh) {
    const [x0, y0, x1, y1] = PL.box;
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
    far = d > FAR_AT + (PL.far ? -20 : 20);
    PL.far = far;
    PL.mainMesh.visible = !far;
    PL.innerMesh.visible = far;
  }
  for (const M of MOVERS) {
    M.mesh.visible = !far && (near || M.kind === 'ride');
    switch (M.kind) {
      case 'ride':
        M.k = rideAt(M, clock);
        M.mesh.position.set(M.d[0] * M.k, 0, M.d[1] * M.k);
        break;
      case 'trolley': {
        const k = M.bridge.k || 0;
        const c = Math.sin(clock * 0.13 * M.speed + M.phase) * M.reach;
        M.mesh.position.set(M.bridge.d[0] * k + M.a[0] * c, 0, M.bridge.d[1] * k + M.a[1] * c);
        break;
      }
      case 'belt': {
        const k = (clock * M.speed) % M.step;
        M.mesh.position.set(M.dir[0] * k, M.dir[1] * k, M.dir[2] * k);
        break;
      }
      default:
        M.mesh.position.set(...M.at);
        M.mesh.quaternion.setFromAxisAngle(M.axis, clock * M.speed);
    }
  }
}

/**
 * Where a crane bridge stands along its runway: back and forth slowly,
 * resting a moment at each end.
 * @param {!Object} M
 * @param {number} clock
 * @return {number}
 */
const rideAt = (M, clock) => Math.max(-1, Math.min(1, Math.sin(clock * 0.08 * M.speed + M.phase) * 1.3)) * M.reach;
