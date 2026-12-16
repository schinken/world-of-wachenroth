/**
 * @fileoverview The painted atlas of the village landmarks: Röckelein's
 * iron, concrete and heaps, the market's goods and signs, the
 * kindergarten's shingles and windows, the hall's hides and timbers.
 *
 * One canvas of 2048 px. Like the house atlas, the alpha channel is a mask:
 * 1 where the vertex colour tints the paint, 0.5 where it keeps its own
 * colour (see tintedMaterial() in building-material.js).
 */

import {rng} from '../world-math.js';
import {bricks, goods, paving, shelf, woods} from './paint/village/goods.js';
import {blocks, cog, gravel, heap, pallet, pipeEnd, slab, truss} from './paint/village/industry.js';
import {
  bandWindows,
  belt,
  concrete,
  corrugated,
  flats,
  gate,
  hazard,
  ironBand,
  ironPlates,
  roofSheet,
  skylight,
  yardConcrete,
} from './paint/village/materials.js';
import {hide, shingles, slates} from './paint/village/roof.js';
import {banner, board, kigaSign, logoR} from './paint/village/signs.js';
import {glassDoor, hallWindow, plasterTile, shopDoor, shopWindow, stones, timberBay, whiteWindow} from './paint/village/walls.js';
import {createAtlas, finishAtlas} from './texture-atlas.js';

const random = rng(77);

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintVillage() {
  const atlas = createAtlas('village atlas', random);
  // big ones first
  board(atlas, 'signShop', 1024, 128, 'EDEKA CLAUDIA', '#f2d23e', '#1f4fa8', '#f8f0c0', false);
  board(atlas, 'signWorks', 1024, 128, 'RÖCKELEIN BAUSTOFFWERK', '#2a58a8', '#ffffff', '#0a1a3a', false);
  board(atlas, 'signHall', 1024, 128, 'EBRACHTALHALLE', '#8a5a32', '#f4d27a', '#2a1408', true);
  kigaSign(atlas);
  board(atlas, 'signDepot', 512, 128, 'RÖCKELEIN WERKSHOF', '#2a58a8', '#ffffff', '#0a1a3a', false);
  board(atlas, 'signMM', 512, 128, 'MeinMarkt24', '#1f4fa8', '#f2d23e', '#0a1a3a', false);
  shopWindow(atlas);
  logoR(atlas);
  for (const f of [
    concrete,
    yardConcrete,
    corrugated,
    roofSheet,
    gate,
    ironPlates,
    heap,
    gravel,
    slab,
    blocks,
    plasterTile,
    glassDoor,
    shopDoor,
    shingles,
    slates,
    hide,
    paving,
    shelf,
  ]) {
    f(atlas);
  }
  whiteWindow(atlas, 'winWhite', false);
  whiteWindow(atlas, 'winKids', true);
  timberBay(atlas, 'fach', false);
  timberBay(atlas, 'fachWin', true);
  for (const f of [
    skylight,
    bandWindows,
    hallWindow,
    stones,
    truss,
    woods,
    goods,
    pipeEnd,
    cog,
    bricks,
    ironBand,
    hazard,
    belt,
    pallet,
    flats,
  ]) {
    f(atlas);
  }
  banner(atlas, 'bannerR', 'R');
  banner(atlas, 'bannerShop', 'cart');
  banner(atlas, 'bannerHall', 'sun');
  return finishAtlas(atlas);
}
