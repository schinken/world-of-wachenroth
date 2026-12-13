// Shared anatomy and fur painting for four-legged beasts and critters.
import {bone, loft, mottle, strokes} from '../actor-kit.js';
import {mix, side} from './rig.js';

/**
 * The bones of anything on four legs.
 * @param {!Object} k
 * @param {!Object} j Joint positions; legs for the left side (+x).
 */
export function quadBones(k, j) {
  bone(k, 'root', null, [0, 0, 0]);
  bone(k, 'body', 'root', j.body);
  bone(k, 'front', 'body', j.front);
  bone(k, 'back', 'body', j.back);
  bone(k, 'neck', 'front', j.neck);
  bone(k, 'head', 'neck', j.head);
  bone(k, 'jaw', 'head', j.jaw);
  bone(k, 'tail', 'back', j.tail);
  bone(k, 'tail2', 'tail', j.tail2);
  for (const [leg, parent, at] of [
    ['F', 'front', j.fl],
    ['B', 'back', j.bl],
  ]) {
    for (const [sd, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      bone(k, 'upper' + leg + sd, parent, side(at.hip, s));
      bone(k, 'lower' + leg + sd, 'upper' + leg + sd, side(at.knee, s));
      bone(k, 'foot' + leg + sd, 'lower' + leg + sd, side(at.ankle, s));
    }
  }
}

/**
 * Four legs from hoof or paw up to the hip.
 * @param {!Object} k
 * @param {!Object} j
 * @param {!Array<number>} tile
 * @param {!Array<number>} radii foot, ankle, knee, upper, hip
 * @param {number=} paw How far the foot reaches forward.
 */
export function quadLegs(k, j, tile, radii, paw = 0) {
  for (const [leg, parent, at] of [
    ['F', 'front', j.fl],
    ['B', 'back', j.bl],
  ]) {
    for (const [sd, s] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const hp = side(at.hip, s);
      const kn = side(at.knee, s);
      const an = side(at.ankle, s);
      const [rf, ra, rk, ru, rh] = radii;
      loft(
        k,
        [
          {at: [an[0], 0.0, an[2] + paw], r: rf, bone: 'foot' + leg + sd},
          {at: [an[0], 0.04, an[2] + paw * 0.6], r: rf * 1.05, bone: 'foot' + leg + sd},
          {at: an, r: ra, bone: 'lower' + leg + sd, to: 'foot' + leg + sd, w: 0.5},
          {at: kn, r: rk, bone: 'lower' + leg + sd, to: 'upper' + leg + sd, w: 0.4},
          {at: mix(kn, hp, 0.5), r: ru, bone: 'upper' + leg + sd},
          {at: hp, r: rh, bone: 'upper' + leg + sd, to: parent, w: 0.3},
          {at: [hp[0] * 0.5, hp[1] + rh * 0.8, hp[2]], r: rh, bone: parent},
        ],
        {seg: 8, tile, flip: s < 0, cap: [true, false], dome: 0.2},
      );
    }
  }
}

/**
 * Paints fur on a tile wrapped around a body lying along z: the middle
 * column is the back, the edges the belly; fur runs down the tile.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} r
 * @param {!Array<string>} back Dark to light, for the back.
 * @param {!Array<string>} belly For the belly.
 * @param {!Array<string>} hairs Stroke colours.
 * @param {function(): number} rand
 * @param {number=} density
 */
export function furTile(g, r, back, belly, hairs, rand, density = 1) {
  const grad = g.createLinearGradient(r[0], 0, r[0] + r[2], 0);
  grad.addColorStop(0, belly[0]);
  grad.addColorStop(0.2, belly[1]);
  grad.addColorStop(0.38, back[1]);
  grad.addColorStop(0.5, back[0]);
  grad.addColorStop(0.62, back[1]);
  grad.addColorStop(0.8, belly[1]);
  grad.addColorStop(1, belly[0]);
  g.fillStyle = grad;
  g.fillRect(r[0], r[1], r[2], r[3]);
  mottle(g, r, [belly[1], back[0]], 40 * density, r[2] * 0.12, 0.1, rand);
  g.globalAlpha = 0.55;
  strokes(g, r, hairs, Math.round(r[2] * r[3] * 0.02 * density), 12, 1.6, 0, 0.5, rand);
  g.globalAlpha = 1;
}
