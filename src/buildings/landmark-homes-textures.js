/**
 * @fileoverview Hand-painted textures for the three personal landmarks:
 * the baroque Rathaus (plaster, sandstone frames with aprons, beaver-tail
 * tiles, the arched gable with Wachenroth's arms), the new houses of the
 * estate (slate roofs, big windows, solar panels) and the paving round them.
 *
 * One atlas of 2048 px. As in house-textures.js the alpha channel is a mask:
 * 1 where the vertex colour tints the paint (plaster, slate), 0.5 where the
 * paint keeps its own colour.
 */

import {MAP} from '../../map.js';
import {rng} from '../world-math.js';
import {ashlar, plaster, wood} from './paint/homes/materials.js';
import {garageGate, modernDoor, modernWindow, paving} from './paint/homes/residential.js';
import {beaverTails, dormer, slates, solar} from './paint/homes/roof.js';
import {lettering, notices} from './paint/homes/signs.js';
import {armsBanner, rathausDoor, rathausGable, rathausWindow, villageMap} from './paint/homes/townhall.js';
import {atlasTexture, createAtlas, tintedPixels} from './texture-atlas.js';

/**
 * Paints the atlas and turns it into a texture with the mask in alpha.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvas: !HTMLCanvasElement}}
 */
export function paintHomes() {
  const s = createAtlas('homes atlas', rng(23), {column: 64, clipMask: true});
  armsBanner(s);
  villageMap(s, MAP);
  beaverTails(s);
  slates(s);
  rathausWindow(s, 'thWin', false);
  rathausWindow(s, 'thWinBars', true);
  rathausDoor(s);
  rathausGable(s);
  modernWindow(s, 'modWin', 0.55);
  modernWindow(s, 'modTall', 0.88);
  modernDoor(s);
  garageGate(s);
  let rect = s.place('plaster', 256, 256);
  plaster(s, rect);
  s.done();
  rect = s.place('sand', 256, 256);
  ashlar(s, rect, 42);
  s.done();
  dormer(s);
  solar(s);
  paving(s, 'pavers', '#9a9894', 32, 64, true);
  paving(s, 'cobble', '#b8a88c', 64, 64, false);
  paving(s, 'slabs', '#c4c0b8', 128, 64, true);
  lettering(s, 'thName', 'Rathaus', false);
  lettering(s, 'hqSign', 'Flos Hauptquartier', true);
  notices(s);
  rect = s.place('beam', 128, 64);
  wood(s, rect, '#4a2e1c');
  s.done();
  const canvas = s.g.canvas;
  const map = atlasTexture(tintedPixels(s), canvas.width, canvas.height);
  return {map, tile: s.tiles, canvas};
}
