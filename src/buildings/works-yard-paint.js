/**
 * @fileoverview The painted atlases of Röckelein's yards: precast concrete,
 * stacks of slabs and blocks, foil, rusty moulds, formwork, painted iron,
 * tyres, signs; and a second, see-through atlas of what lies on the ground
 * (tyre tracks, puddles, cement dust, oil, spilt gravel, painted lines).
 *
 * Like the village atlas, the alpha channel of the first is a mask: 1 where
 * the vertex colour tints the paint, 0.5 where it keeps its own colour (see
 * tintedMaterial() in building-material.js). The ground atlas has real alpha.
 */

import * as THREE from 'three';
import {rng} from '../world-math.js';
import {
  blocksSide,
  blocksTop,
  concrete,
  display,
  doubleWall,
  flats,
  kerbSide,
  latticeGap,
  latticeTop,
  paversSide,
  paversTop,
  pipeEnd,
  pipeSide,
  sacks,
  stackSide,
} from './paint/yard/concrete.js';
import {
  barrel,
  barrelTop,
  cable,
  cableEnd,
  formBack,
  formFace,
  grille,
  heapTile,
  hub,
  ibc,
  mixerDrum,
  plastic,
  rubble,
  sandGround,
  tyre,
  yardConcrete,
} from './paint/yard/goods.js';
import {paintGround} from './paint/yard/ground.js';
import {
  checker,
  corrugated,
  foil,
  foilTop,
  hazard,
  iron,
  meshMat,
  palletSide,
  planks,
  rebar,
  redWhite,
  rust,
  steel,
  timber,
} from './paint/yard/materials.js';
import {board, hutDoor, hutWindow, safetyBoard, speedSign, warnSign} from './paint/yard/signs.js';
import {createAtlas, finishAtlas} from './texture-atlas.js';

const random = rng(53);

/**
 * A soft white puff for steam and dust.
 * @return {!THREE.CanvasTexture}
 */
export function puff() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Paints both atlases.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, ground: {map: !THREE.CanvasTexture, tile: !Object<string, !Array<number>>}}}
 */
export function paintYard() {
  const atlas = createAtlas('yard atlas', random);
  board(atlas, 'signGate', 512, 128, ['RÖCKELEIN', 'WERKSEINFAHRT'], '#2a58a8', '#ffffff', '#1a2a4a');
  board(atlas, 'signWaage', 256, 128, ['FAHRZEUG-', 'WAAGE'], '#f4f4f0', '#1a1a1a', '#2a58a8');
  board(atlas, 'signParents', 256, 128, ['BETRETEN VERBOTEN!', 'Eltern haften für', 'ihre Kinder'], '#f2c618', '#1a1a1a', '#1a1a1a');
  board(atlas, 'signSmoke', 256, 128, ['RAUCHER-', 'ECKE'], '#f4f4f0', '#2a6a2a', '#5a3a22');
  board(atlas, 'signStock', 256, 128, ['LAGER', 'FERTIGTEILE'], '#2a58a8', '#ffffff', '#1a2a4a');
  for (const f of [
    concrete,
    stackSide,
    latticeTop,
    pipeSide,
    blocksSide,
    paversSide,
    foil,
    rust,
    steel,
    corrugated,
    formFace,
    formBack,
    ibc,
    planks,
    checker,
    hutWindow,
    safetyBoard,
    heapTile,
    sandGround,
    yardConcrete,
    mixerDrum,
    meshMat,
  ]) {
    f(atlas);
  }
  for (const f of [
    pipeEnd,
    blocksTop,
    paversTop,
    kerbSide,
    foilTop,
    palletSide,
    timber,
    iron,
    rebar,
    hazard,
    redWhite,
    barrel,
    barrelTop,
    cableEnd,
    cable,
    rubble,
    tyre,
    hub,
    grille,
    plastic,
    hutDoor,
    warnSign,
    speedSign,
    flats,
    latticeGap,
    doubleWall,
    display,
    sacks,
  ]) {
    f(atlas);
  }
  const {map, tile} = finishAtlas(atlas);
  return {map, tile, ground: paintGround(random)};
}
