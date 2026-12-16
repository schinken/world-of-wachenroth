/**
 * @fileoverview The painted atlas of Röckelein's works: the KR emblem and
 * the blue lettering, precast concrete and pale cladding, blue fascias,
 * roller gates with their numbers, corrugated fibre-cement and membrane
 * roofs with moss and rust, wired glass, the cream cladding of the mixing
 * tower, riveted blue iron and brass in the goblin way, and the offices'
 * plaster, ribbon windows, louvres and red tiles.
 *
 * One canvas of 2048 px. The alpha channel is a mask as in the house atlas:
 * 1 where the vertex colour tints the paint, 0.5 where the paint keeps its
 * own colour (see tintedMaterial() in building-material.js).
 */

import {rng} from '../world-math.js';
import {
  belt,
  brass,
  cog,
  dark,
  flats,
  gauge,
  girder,
  grating,
  hazard,
  heap,
  ironBand,
  ironPlates,
  yardConcrete,
} from './paint/works/metal.js';
import {blocksWall, bronze, entrance, frontBay, officeBay, paving, plaster} from './paint/works/offices.js';
import {clayTiles, glazing, roofFibre, roofGravel, roofLight, roofMembrane} from './paint/works/roof.js';
import {banner, longSign, numbers, plateKR, plateKRWord, safety, scriptSign} from './paint/works/signs.js';
import {cladding, concrete, door, fascia, gate, louvre, pillar, plinth, ribbon, towerClad} from './paint/works/walls.js';
import {createAtlas, finishAtlas} from './texture-atlas.js';

export {KR_BLUE, KR_RED} from './paint/works/style.js';

const random = rng(91);

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintWorks() {
  const atlas = createAtlas('works atlas', random);
  // big ones first
  longSign(atlas, 'signWorks', 1024, 160, '', 'BAUSTOFFWERK');
  scriptSign(atlas);
  longSign(atlas, 'signDepot', 768, 128, '', 'WERKSHOF');
  numbers(atlas);
  fascia(atlas);
  roofFibre(atlas);
  plateKRWord(atlas);
  towerClad(atlas);
  girder(atlas);
  for (const f of [
    concrete,
    plinth,
    cladding,
    ribbon,
    gate,
    pillar,
    roofMembrane,
    glazing,
    roofGravel,
    clayTiles,
    ironPlates,
    cog,
    officeBay,
    frontBay,
    entrance,
    paving,
    heap,
    yardConcrete,
  ]) {
    f(atlas);
  }
  plateKR(atlas);
  banner(atlas);
  for (const f of [
    door,
    louvre,
    blocksWall,
    belt,
    ironBand,
    hazard,
    roofLight,
    brass,
    gauge,
    grating,
    plaster,
    bronze,
    safety,
    dark,
    flats,
  ]) {
    f(atlas);
  }
  return finishAtlas(atlas);
}
