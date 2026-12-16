/**
 * @fileoverview The painted atlas of Murk: the Bekleidungshaus with its pale
 * precast panels, teal oriel windows full of Dirndl, Lederhosen and tabards,
 * the MURK lettering and the glass porches; the ELO Tankautomat and the
 * Waschstraße; the paving of the car park; and the shop floor inside, with
 * racks of clothes, folded stacks, curtains, mirrors and signs.
 *
 * One canvas of 2048 px. As in the other atlases the alpha channel is a mask:
 * 1 where the vertex colour tints the paint, 0.5 where it keeps its own
 * colour (see tintedMaterial() in building-material.js).
 */

import {rng} from '../world-math.js';
import {canopyUnder, eloFascia, eloLogo, placard, priceBoard, pumpFront, tankautomat} from './paint/murk/fuel.js';
import {asphalt, bark, dome, grassTile, leaves, mulch, parasol, pavers, roofFlat} from './paint/murk/grounds.js';
import {
  counterFront,
  curtain,
  deptSign,
  floorTile,
  folded,
  innerWall,
  mirror,
  rackClothes,
  rackTop,
  shoeShelf,
  wallShelf,
} from './paint/murk/interior.js';
import {cloth, crate, flats, glow, hangSign, leather, mail, rugTile, stones, woods} from './paint/murk/materials.js';
import {backSign, bannerTile, logoTile, murkSign, poster} from './paint/murk/signs.js';
import {capTeal, cornice, glassRoof, orielFace, panel, panelFoot, porchGlass} from './paint/murk/store.js';
import {brushTile, hazard, rollDoor, washMenu, washSign, washTiles, washWall} from './paint/murk/wash.js';
import {createAtlas, finishAtlas} from './texture-atlas.js';

export {TEAL, FRAME, ELO_GREEN, ELO_RED} from './paint/murk/style.js';

/**
 * Paints the atlas and returns it with its tiles.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintMurk() {
  const atlas = createAtlas('murk atlas', rng(91), {clipMask: true});
  // the tall and wide ones first
  murkSign(atlas);
  for (const [name, kind] of [
    ['orielDirndl', 'dirndl'],
    ['orielLeder', 'leder'],
    ['orielTabard', 'tabard'],
    ['orielGown', 'gown'],
  ]) {
    orielFace(atlas, name, kind);
  }
  poster(atlas);
  cornice(atlas);
  washSign(atlas);
  bannerTile(atlas);
  priceBoard(atlas);
  for (const f of [
    logoTile,
    backSign,
    roofFlat,
    asphalt,
    grassTile,
    wallShelf,
    innerWall,
    floorTile,
    pumpFront,
    tankautomat,
    washMenu,
    curtain,
    mirror,
  ]) {
    f(atlas);
  }
  pavers(atlas, 'paveRed', '#a39e96', false);
  // the bays are grey pavers, as in the photo
  pavers(atlas, 'paveBay', '#a39e96', true);
  pavers(atlas, 'paveGrey', '#b8b4ac', false);
  porchGlass(atlas, 'porch', false);
  porchGlass(atlas, 'porchDoor', true);
  panel(atlas);
  panelFoot(atlas);
  eloFascia(atlas);
  eloLogo(atlas);
  counterFront(atlas);
  rackClothes(atlas, 'rackMixed', ['#c83a3a', '#2a4a8a', '#e8e0d0', '#3a7a4a', '#d8a030', '#7a4a8a', '#2a2a2a'], false);
  rackClothes(atlas, 'rackDress', ['#b8283a', '#f0e8e0', '#3a5aa8', '#e890a8', '#2a6a5a', '#1a1a1a'], true);
  rackClothes(atlas, 'rackTracht', ['#2a5a3a', '#b83a3a', '#6a4222', '#f2ece0', '#3a5a9a'], true);
  rackClothes(atlas, 'rackMen', ['#2a2c34', '#3a4a6a', '#5a5a5a', '#e8e4dc', '#6a5a4a', '#1a2a4a'], true);
  folded(atlas);
  for (const [name, text] of [
    ['deptDamen', 'DAMEN'],
    ['deptHerren', 'HERREN'],
    ['deptKinder', 'KINDER'],
    ['deptTracht', 'TRACHTEN'],
    ['deptBraut', 'BRAUTMODE'],
    ['deptKasse', 'KASSE'],
    ['deptUmkleide', 'UMKLEIDE'],
    ['deptCafe', 'CAFÉ BACK'],
    ['deptSchuhe', 'SCHUHE'],
    ['deptSchneider', 'SCHNEIDEREI'],
  ]) {
    deptSign(atlas, name, text);
  }
  for (const f of [
    shoeShelf,
    washWall,
    hangSign,
    rackTop,
    rugTile,
    crate,
    placard,
    capTeal,
    glassRoof,
    canopyUnder,
    brushTile,
    washTiles,
    rollDoor,
    parasol,
    mulch,
    leaves,
    cloth,
    leather,
    mail,
    hazard,
    dome,
    bark,
    glow,
    stones,
    woods,
    flats,
  ]) {
    f(atlas);
  }
  return finishAtlas(atlas);
}
