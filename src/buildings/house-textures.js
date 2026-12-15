/**
 * @fileoverview Hand-painted textures for the houses, drawn on canvases in
 * code: timber frames over plaster, windows, doors, planks, logs, stone,
 * stitched hides, thatch, iron, bone and banners.
 *
 * Two atlases of 2048 px: WALLS for the wall bays and THINGS for roofs, wood
 * and trim. The alpha channel is a mask: 1 where the vertex colour tints the
 * paint (plaster, hide, cloth), 0.5 where the paint keeps its own colour
 * (timber, glass, iron). See tintedMaterial() in building-material.js.
 */

import {rng} from '../world-math.js';
import {TAU, dabs, shade} from './paint/brushes.js';
import {bay} from './paint/houses/bays.js';
import {crack, strokes} from './paint/houses/brushes.js';
import {stones} from './paint/houses/masonry.js';
import {hidePiece, scales, shingles, thatch} from './paint/houses/roof.js';
import {banner, litPane, shield, sign} from './paint/houses/signs.js';
import {boards, grain, rivets, strap, timber, woodTile} from './paint/houses/timber.js';
import {atlasTexture, createAtlas, tintedPixels} from './texture-atlas.js';

/**
 * Paints the THINGS atlas: hides, thatch, shingles, wood, iron, stone,
 * bone, banners, shields, floors and furs.
 * @return {!Object}
 */
function paintThings() {
  const s = createAtlas('atlas', rng(5), {column: 64, clipMask: true});
  const hides = [
    ['hide0', '#e0c8a8', 'plain'],
    ['hide1', '#d8bc98', 'spots'],
    ['hide2', '#e4cca8', 'stripes'],
    ['hide3', '#d0b490', 'plain'],
    ['hide4', '#dcc4a0', 'fur'],
    ['hide5', '#e8d4b4', 'plain'],
    ['hide6', '#d4b892', 'spots'],
    ['hide7', '#e0c4a0', 'plain'],
  ];
  for (const [name, base, pattern] of hides) {
    const rect = s.place(name, 256, 256);
    hidePiece(s, rect, base, name < 'hide4' ? true : 'half', pattern);
    s.done();
  }
  let rect = s.place('thatch', 512, 512);
  thatch(s, rect);
  s.done();
  rect = s.place('shingles', 512, 512);
  shingles(s, rect);
  s.done();
  rect = s.place('scales', 512, 512);
  scales(s, rect);
  s.done();
  rect = s.place('rock', 512, 512);
  stones(s, rect, 64);
  s.done();
  rect = s.place('floor', 512, 512);
  boards(s, rect, 64, '#8a6038');
  rivets(s, rect[0], rect[1] + 20, rect[0] + 512, rect[1] + 20, 16, 3);
  s.done();
  woodTile(s, 'wood', '#5a361c');
  woodTile(s, 'woodDark', '#3e2412');
  woodTile(s, 'woodLight', '#8a6440');
  woodTile(s, 'log', '#6a4a30', 'log');
  woodTile(s, 'bleached', '#a89a86');
  woodTile(s, 'logDark', '#4a3420', 'log');
  woodTile(s, 'logRope', '#6a4a30', 'rope');
  woodTile(s, 'postIron', '#3e2412', 'banded');
  // iron plate with rivets
  rect = s.place('iron', 256, 256);
  {
    const [x, y, w, h] = rect;
    const fill = s.g.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, '#5a5658');
    fill.addColorStop(1, '#2a2628');
    s.g.fillStyle = fill;
    s.g.fillRect(x, y, w, h);
    dabs(s, rect, 120, 2, 10, ['#6a3a1c', '#4a2a18', '#7a7470'], 0.35);
    strokes(s, rect, 60, 30, 2, 0, ['#8a8684', '#1a1818'], 0.3);
    rivets(s, x + 16, y + 16, x + w - 16, y + 16, 7, 6);
    rivets(s, x + 16, y + h - 16, x + w - 16, y + h - 16, 7, 6);
  }
  s.done();
  // bone
  rect = s.place('bone', 128, 256);
  {
    const [x, y, w, h] = rect;
    const fill = s.g.createLinearGradient(x, 0, x + w, 0);
    fill.addColorStop(0, '#a89878');
    fill.addColorStop(0.4, '#f4ecd8');
    fill.addColorStop(1, '#c8b898');
    s.g.fillStyle = fill;
    s.g.fillRect(x, y, w, h);
    strokes(s, rect, 60, 40, 2, Math.PI / 2, ['#d8c8a8', '#fffaf0'], 0.4);
    for (let i = 0; i < 4; i++) {
      crack(s, x + s.r() * w, y + s.r() * h, 30, Math.PI / 2, 'rgba(120,100,70,0.6)');
    }
  }
  s.done();
  // fur rug, tinted
  rect = s.place('fur', 256, 256);
  hidePiece(s, rect, '#d8c0a0', false, 'fur');
  s.done();
  // a woven rug with a zigzag border, the field tinted
  rect = s.place('rug', 512, 256);
  {
    const [x, y, w, h] = rect;
    s.g.fillStyle = '#e0d0b8';
    s.g.fillRect(x, y, w, h);
    strokes(s, rect, 600, 10, 3, 0, ['#f0e4d0', '#c8b8a0'], 0.4);
    s.maskPath(true, c => c.rect(x, y, w, h));
    s.g.fillStyle = '#2a1a12';
    s.g.fillRect(x, y, w, 34);
    s.g.fillRect(x, y + h - 34, w, 34);
    s.g.fillStyle = '#e8c070';
    for (let k = 0; k < w; k += 32) {
      for (const yy of [y + 34, y + h - 34]) {
        s.g.beginPath();
        s.g.moveTo(x + k, yy);
        s.g.lineTo(x + k + 16, yy + (yy > y + h / 2 ? -22 : 22));
        s.g.lineTo(x + k + 32, yy);
        s.g.fill();
      }
    }
    s.g.fillStyle = '#2a1a12';
    for (let k = 0; k < 5; k++) {
      const cx = x + 64 + k * 96;
      s.g.beginPath();
      s.g.moveTo(cx, y + 80);
      s.g.lineTo(cx + 30, y + h / 2);
      s.g.lineTo(cx, y + h - 80);
      s.g.lineTo(cx - 30, y + h / 2);
      s.g.fill();
    }
    s.maskPath(false, c => {
      c.rect(x, y, w, 56);
      c.rect(x, y + h - 56, w, 56);
    });
  }
  s.done();
  // a crate: boards in a frame with iron corners
  rect = s.place('crate', 256, 256);
  {
    const [x, y, w, h] = rect;
    s.g.save();
    s.g.translate(x, y);
    for (let k = 0; k < 4; k++) {
      s.g.save();
      s.g.translate(0, k * 64);
      grain(s, 256, 64, shade('#a07848', 0.9 + s.r() * 0.2), 1);
      s.g.restore();
    }
    s.g.restore();
    timber(s, x + 16, y + h - 16, x + w - 16, y + 16, 30, '#7a5430', false);
    for (const [ax, ay, bx, by] of [
      [x, y + 14, x + w, y + 14],
      [x, y + h - 14, x + w, y + h - 14],
      [x + 14, y, x + 14, y + h],
      [x + w - 14, y, x + w - 14, y + h],
    ]) {
      timber(s, ax, ay, bx, by, 28, '#6a4628', false);
    }
    for (const [cx, cy] of [
      [x, y],
      [x + w - 34, y],
      [x, y + h - 34],
      [x + w - 34, y + h - 34],
    ]) {
      s.g.fillStyle = '#3a3638';
      s.g.fillRect(cx, cy, 34, 34);
      rivets(s, cx + 17, cy + 17, cx + 17, cy + 17, 1, 5);
    }
  }
  s.done();
  // barrel staves with iron hoops
  rect = s.place('barrel', 256, 256);
  {
    const [x, y, w, h] = rect;
    boards(s, rect, 32, '#8a5a32');
    for (const hy of [y + 30, y + h - 40]) {
      strap(s, x, hy, x + w, hy, 22);
    }
  }
  s.done();
  rect = s.place('barrelTop', 128, 128);
  boards(s, rect, 26, '#9a6a3c');
  s.g.strokeStyle = '#2a2628';
  s.g.lineWidth = 10;
  s.g.beginPath();
  s.g.arc(rect[0] + 64, rect[1] + 64, 58, 0, TAU);
  s.g.stroke();
  s.done();
  banner(s, 'bannerSkull', 'skull');
  banner(s, 'bannerAxes', 'axes');
  banner(s, 'bannerClaws', 'claws');
  shield(s, 'shield0', 0);
  shield(s, 'shield1', 1);
  rect = s.place('flowers', 128, 64);
  s.g.fillStyle = '#3a5a20';
  s.g.fillRect(...rect);
  dabs(s, rect, 40, 3, 7, ['#2a4a18', '#5a8a30', '#4a7028'], 0.9);
  dabs(s, rect, 26, 3, 5, ['#e02818', '#f04030', '#ffd040', '#f0f0e0', '#c02060'], 1);
  s.done();
  litPane(s, 'litPane', true);
  litPane(s, 'litHole', false);
  sign(s, 'signMug', 'mug');
  sign(s, 'signMeat', 'meat');
  sign(s, 'signBread', 'bread');
  // plain dark for insides of chimneys, doorways and such
  rect = s.place('dark', 64, 64);
  s.g.fillStyle = '#120c08';
  s.g.fillRect(...rect);
  s.done();
  // plain white for flat painted bits
  rect = s.place('white', 64, 64);
  s.g.fillStyle = '#f0e8dc';
  s.g.fillRect(...rect);
  s.mk.fillStyle = '#fff';
  s.mk.fillRect(...rect);
  s.done();
  return s;
}

/**
 * Paints the WALLS atlas: one tile per kind of bay, plus the plinth.
 * @return {!Object}
 */
function paintWalls() {
  const s = createAtlas('atlas', rng(3), {column: 64, clipMask: true});
  for (const kind of [
    'plain',
    'brace',
    'cross',
    'mann',
    'curved',
    'winRed',
    'winWood',
    'winShut',
    'winCross',
    'door',
    'doorHide',
    'barn',
    'attic',
    'atticWin',
    'adobe',
    'adobeWin',
    'planks',
    'planksWin',
    'logs',
    'logsWin',
    'stone',
    'stoneWin',
    'stoneSlit',
    'doorStone',
    'doorLogs',
    'doorPlanks',
    'doorAdobe',
  ]) {
    bay(s, kind);
  }
  const rect = s.place('plinth', 1024, 256);
  stones(s, rect, 92);
  s.done();
  return s;
}

/**
 * Turns painted surfaces into one texture, stacked top to bottom, the masks
 * going into alpha: 255 where tinted, 128 where not.
 * @param {!Array<!Object>} surfaces
 * @return {!THREE.DataTexture}
 */
function textureOf(surfaces) {
  const {width, height} = surfaces[0].g.canvas;
  const data = new Uint8Array(width * height * 4 * surfaces.length);
  surfaces.forEach((s, k) => {
    const pixels = tintedPixels(s);
    data.set(pixels, k * pixels.length);
  });
  return atlasTexture(data, width, height * surfaces.length);
}

/**
 * Paints both atlases into one texture, walls above things, so all houses
 * share one material.
 * @return {{map: !THREE.DataTexture, tile: !Object<string, !Array<number>>, canvases: !Array<!HTMLCanvasElement>}}
 */
export function paintAtlases() {
  const w = paintWalls();
  const t = paintThings();
  const tile = {};
  [w, t].forEach((s, k) => {
    for (const [name, [x0, y0, x1, y1]] of Object.entries(s.tiles)) {
      if (name in tile) {
        throw new Error(`tile ${name} is in both atlases`);
      }
      tile[name] = [x0, (k + y0) / 2, x1, (k + y1) / 2];
    }
  });
  return {map: textureOf([w, t]), tile, canvases: [w.g.canvas, t.g.canvas]};
}
