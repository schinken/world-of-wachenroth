// Paint the minimap and generate the terrain's material masks and tint.
import * as THREE from 'three';
import {MAP} from '../../map.js';
import {tone} from '../mesh.js';
import {clamp, hash, rng} from '../world-math.js';
import {H, W, WATER, pip, toSegment} from './geometry.js';
import {NX, NY, STEP, X0, Y0} from './heights.js';

const TAU = Math.PI * 2;

const TEX_W = 3072;
// Pixels of the ground picture per metre.
export const PX = TEX_W / (NX * STEP);
export const ground = document.createElement('canvas');
ground.width = TEX_W;
ground.height = Math.round(NY * STEP * PX);
/**
 * Where a point of the map lies in the ground picture.
 * @param {number} x
 * @param {number} y
 * @return {!Array<number>}
 */
export const onGround = (x, y) => [(x - X0) * PX, (y - Y0) * PX];

/**
 * An outline as a canvas path.
 * @param {!Array<number>} p
 * @return {!Path2D}
 */
function outline(p) {
  const q = new Path2D();
  for (let i = 0; i < p.length; i += 2) {
    q[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  q.closePath();
  return q;
}

/**
 * Dabs of paint: many soft round spots of a few colours.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Array<number>} box x, y, w, h
 * @param {number} n
 * @param {number} r0 Smallest radius.
 * @param {number} r1 Largest radius.
 * @param {!Array<string>} colors
 * @param {number} alpha
 */
function dabs(g, r, box, n, r0, r1, colors, alpha) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(r() * colors.length) | 0];
    g.beginPath();
    g.arc(box[0] + r() * box[2], box[1] + r() * box[3], r0 + r() * (r1 - r0), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * Paints one area of land use on the map picture.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(): number} r
 * @param {!Object} a
 * @param {number} index
 */
function paintArea(g, r, a, index) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < a.p.length; i += 2) {
    x0 = Math.min(x0, a.p[i]);
    x1 = Math.max(x1, a.p[i]);
    y0 = Math.min(y0, a.p[i + 1]);
    y1 = Math.max(y1, a.p[i + 1]);
  }
  const box = [x0, y0, x1 - x0, y1 - y0];
  const n = clamp((box[2] * box[3]) / 60, 30, 9000);
  const path = outline(a.p);
  g.save();
  g.clip(path);
  switch (a.k) {
    case 'water':
      g.fillStyle = '#2d6a8c';
      g.fill(path);
      break;
    case 'forest':
      g.fillStyle = '#3c6526';
      g.fill(path);
      dabs(g, r, box, n * 1.5, 1.5, 6, ['#2c4f1e', '#4a7a2c', '#35591f', '#5a6a2c', '#6a5a32'], 0.45);
      break;
    case 'meadow':
    case 'orchard':
    case 'scrub':
      g.fillStyle = '#6c9c38';
      g.fill(path);
      dabs(g, r, box, n, 2, 8, ['#5e8e30', '#7cab42', '#86a844', '#5a8a3a'], 0.35);
      break;
    case 'farm': {
      const crops = ['#c4a24c', '#a9ae46', '#8fa63e', '#a8784a', '#c9b45a'];
      const base = crops[index % crops.length];
      g.fillStyle = base;
      g.fill(path);
      g.translate(x0 + box[2] / 2, y0 + box[3] / 2);
      g.rotate(hash(index, 7) * Math.PI);
      const span = Math.hypot(box[2], box[3]);
      g.fillStyle = tone(base, 0.8).getStyle();
      for (let s = -span; s < span; s += 5) {
        g.fillRect(-span, s, span * 2, 2.2);
      }
      break;
    }
    case 'pitch':
      g.fillStyle = '#4f9e34';
      g.fill(path);
      break;
    case 'ind':
    case 'com':
    case 'dump':
    case 'yard':
    case 'park':
      g.fillStyle = '#8d7a58';
      g.fill(path);
      break;
    default:
      g.fillStyle = '#6a963a';
      g.fill(path);
  }
  g.restore();
}

const SMALL_WAYS = ['track', 'path', 'footway', 'steps', 'cycleway'];
const WATERWAYS = ['river', 'stream', 'drain', 'ditch'];

/**
 * Paints the map picture for the minimap: grass, land use, trodden earth
 * round the houses, dirt roads, rivers and the red rock of the mountains.
 */
export function paintGround() {
  const g = ground.getContext('2d');
  g.setTransform(PX, 0, 0, PX, -X0 * PX, -Y0 * PX);
  const r = rng(7);
  const all = [X0, Y0, NX * STEP, NY * STEP];
  g.fillStyle = '#5b8a33';
  g.fillRect(...all);
  dabs(g, r, all, 12000, 3, 14, ['#4f7d2a', '#6a9a3a', '#5d8a30', '#7a9a40', '#4a7032'], 0.22);
  MAP.areas.forEach((a, i) => paintArea(g, r, a, i));
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(92,72,46,0.6)';
  g.fillStyle = 'rgba(92,72,46,0.7)';
  for (const b of MAP.buildings) {
    const p = outline(b.p);
    g.stroke(p);
    g.fill(p);
  }
  g.lineCap = 'round';
  for (const road of MAP.roads) {
    if (WATERWAYS.includes(road.t)) {
      stroke(g, road.p, '#24597a', road.w + 1.5);
      stroke(g, road.p, '#3a82ac', road.w * 0.6);
    } else if (road.t === 'rail') {
      stroke(g, road.p, '#5d5650', 4);
    } else if (SMALL_WAYS.includes(road.t)) {
      stroke(g, road.p, '#735434', road.w * 0.9);
    } else if (paved(road, road.p[0], road.p[1], []) > 0.5) {
      // cobbles
      stroke(g, road.p, '#6a5e4c', road.w + 2);
      stroke(g, road.p, '#a89c86', road.w);
    } else {
      stroke(g, road.p, '#6a4e30', road.w + 2);
      stroke(g, road.p, '#a8865a', road.w);
    }
  }
  g.fillStyle = '#b4aa96';
  g.fill(outline(SQUARE));
  g.save();
  const rim = new Path2D();
  rim.rect(...all);
  rim.rect(0, 0, W, H);
  g.clip(rim, 'evenodd');
  g.fillStyle = '#a4683f';
  g.fillRect(...all);
  dabs(g, r, all, 5000, 4, 22, ['#8e5534', '#b9784a', '#7a4a30', '#c48a58', '#94603a'], 0.4);
  g.restore();
}

/**
 * Strokes an open line.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Array<number>} p
 * @param {string} color
 * @param {number} width
 */
function stroke(g, p, color, width) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) {
    g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

// ---------------------------------------------------------------- splatting

// The splat maps cover the map, about 1.2 m to the pixel.
const SW = 2048;
const SH = Math.round((SW * H) / W);

/**
 * Loads a picture.
 * @param {string} src
 * @return {!Promise<!HTMLImageElement>}
 */
function picture(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

// What grows on the fields, five kinds read off an aerial photo, 2 m to the
// pixel; and the paved or bare yards of the village, 1 m to the pixel.
const FIELDS = await Promise.all(MAP.fields.map(picture));
const YARDS = await picture(MAP.yards);

/**
 * A mask: white where a see-through picture is opaque.
 * @param {!HTMLImageElement} img
 * @param {string=} color
 * @return {!HTMLCanvasElement}
 */
function solid(img, color = '#fff') {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Draws one layer of the splat map in white on black and reads it back.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(!CanvasRenderingContext2D)} draw Draws in map metres.
 * @return {!Uint8Array} One byte per pixel.
 */
function layer(g, draw) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.fillStyle = '#000';
  g.fillRect(0, 0, SW, SH);
  g.setTransform(SW / W, 0, 0, SH / H, 0, 0);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  const d = g.getImageData(0, 0, SW, SH).data;
  const out = new Uint8Array(SW * SH);
  for (let i = 0; i < out.length; i++) {
    out[i] = d[i * 4];
  }
  return out;
}

/**
 * Blurs a layer with a box of 2r + 1 pixels, across and down. (Canvas
 * filters crash the GPU of the headless test browser.)
 * @param {!Uint8Array} px
 * @param {number} r
 * @return {!Uint8Array}
 */
function soften(px, r) {
  const size = 2 * r + 1;
  const horizontal = new Float32Array(px.length);
  for (let y = 0; y < SH; y++) {
    const row = y * SW;
    let sum = 0;
    for (let x = -r; x <= r; x++) {
      sum += px[row + clamp(x, 0, SW - 1)];
    }
    for (let x = 0; x < SW; x++) {
      horizontal[row + x] = sum / size;
      sum += px[row + Math.min(SW - 1, x + r + 1)] - px[row + Math.max(0, x - r)];
    }
  }
  // Keep the sum for each column so the vertical pass can read whole rows.
  const sums = new Float64Array(SW);
  for (let y = -r; y <= r; y++) {
    const row = clamp(y, 0, SH - 1) * SW;
    for (let x = 0; x < SW; x++) {
      sums[x] += horizontal[row + x];
    }
  }
  for (let y = 0; y < SH; y++) {
    const row = y * SW;
    const add = Math.min(SH - 1, y + r + 1) * SW;
    const remove = Math.max(0, y - r) * SW;
    for (let x = 0; x < SW; x++) {
      px[row + x] = sums[x] / size;
      sums[x] += horizontal[add + x] - horizontal[remove + x];
    }
  }
  return px;
}

/**
 * Strokes every road of some types.
 * @param {!CanvasRenderingContext2D} g
 * @param {function(!Object): boolean} which
 * @param {function(!Object): number} width
 */
function roads(g, which, width) {
  for (const road of MAP.roads.filter(which)) {
    stroke(g, road.p, g.strokeStyle, width(road));
  }
}

// The middle of the village, between the church and the Rathaus.
export const CENTRE = [1480, 992];
// The town square in front of the church and the Rathaus, as paved in the
// aerial photo: the church's forecourt, the junction, the yard north of the
// Rathaus and the wide pavement east along the Hauptstraße.
const SQUARE = [
  1410, 996, 1452, 994, 1478, 994, 1487, 985, 1488, 967, 1521, 966, 1522, 987, 1580, 985, 1580, 997, 1530, 999, 1505, 1002, 1490, 1005,
  1470, 1009, 1410, 1009,
];
// How far out from the centre lanes are still cobbled, in metres: fully
// up to the first, earth beyond the second.
const COBBLED = [200, 320];

/**
 * Turns the ways so that ways meeting end to end run the same way, so the
 * side of the road does not flip where one way ends and the next begins.
 * @param {!Array<!Object>} ways
 * @return {!Array<!Array<number>>} The point lists, some reversed.
 */
function orient(ways) {
  const key = (p, i) => `${Math.round(p[i])},${Math.round(p[i + 1])}`;
  const ends = new Map();
  ways.forEach((w, n) => {
    for (const k of [key(w.p, 0), key(w.p, w.p.length - 2)]) {
      ends.set(k, [...(ends.get(k) || []), n]);
    }
  });
  const pts = ways.map(() => null);
  const reverse = p => p.flatMap((_, i) => (i % 2 ? [] : [p[p.length - 2 - i], p[p.length - 1 - i]]));
  ways.forEach((w, first) => {
    if (pts[first]) {
      return;
    }
    pts[first] = w.p;
    const todo = [first];
    while (todo.length) {
      const p = pts[todo.pop()];
      // a way leaving where this one ends should start there; one arriving
      // where this one starts should end there
      for (const [at, startHere] of [
        [key(p, p.length - 2), true],
        [key(p, 0), false],
      ]) {
        for (const n of ends.get(at) || []) {
          if (pts[n]) {
            continue;
          }
          const q = ways[n].p;
          pts[n] = (key(q, 0) === at) === startHere ? q : reverse(q);
          todo.push(n);
        }
      }
    }
  });
  return pts;
}

/**
 * Where the ways cross the rivers and streams: the bridges.
 * @return {!Array<!Array<number>>}
 */
function crossings() {
  const out = [];
  const rivers = MAP.roads.filter(r => r.t === 'river' || r.t === 'stream');
  for (const r of MAP.roads.filter(r => !WATERWAYS.includes(r.t) && r.t !== 'rail')) {
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const [ax, ay, bx, by] = r.p.slice(i, i + 4);
      for (const w of rivers) {
        for (let j = 0; j + 3 < w.p.length; j += 2) {
          const [cx, cy, dx, dy] = w.p.slice(j, j + 4);
          const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
          if (!den) {
            continue;
          }
          const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
          const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
            out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
          }
        }
      }
    }
  }
  return out;
}

/**
 * How cobbled a way is at a point, 0 to 1: the main roads everywhere, lanes
 * and footpaths in the middle of the village, every way near a bridge.
 * @param {!Object} road
 * @param {number} x
 * @param {number} y
 * @param {!Array<!Array<number>>} bridges
 * @return {number}
 */
function paved(road, x, y, bridges) {
  const d = Math.hypot(x - CENTRE[0], y - CENTRE[1]);
  const town = clamp((COBBLED[1] - d) / (COBBLED[1] - COBBLED[0]), 0, 1);
  const bridge = Math.max(0, ...bridges.map(b => 1 - Math.hypot(x - b[0], y - b[1]) / 22));
  let pave = 0;
  if (road.t === 'secondary' || road.t === 'tertiary') {
    // kerbstones only in the village
    pave = 0.8 + 0.2 * town;
  } else if (road.t === 'track') {
    pave = 0;
  } else if (SMALL_WAYS.includes(road.t)) {
    pave = clamp((COBBLED[0] - 40 - d) / 60, 0, 0.9);
  } else if (road.t === 'service') {
    pave = town * 0.8;
  } else {
    pave = town;
  }
  return Math.max(pave, clamp(bridge * 1.5, 0, 0.85));
}

/**
 * The splat map's knowledge of the ways, pixel by pixel from the nearest
 * way: which side of its middle and how far (128 in the middle, 1 and 255 at
 * the edges and beyond), and what it is made of (0 a farm track, 128 bare
 * earth, 255 cobbles). Across a way the side runs straight, so the texture
 * filter keeps ruts and kerbs sharp on narrow ways.
 * @return {!Object} {across, kind}
 */
function wayField() {
  const across = new Uint8Array(SW * SH).fill(128);
  const kind = new Uint8Array(SW * SH).fill(128);
  const best = new Float32Array(SW * SH).fill(Infinity);
  const ways = MAP.roads.filter(r => !WATERWAYS.includes(r.t) && r.t !== 'rail');
  const bridges = crossings();
  const mx = W / SW;
  const my = H / SH;
  orient(ways).forEach((p, n) => {
    const road = ways[n];
    const half = (SMALL_WAYS.includes(road.t) ? road.w * 0.9 + 0.4 : road.w + 1.2) / 2;
    const reach = half + 4;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const i0 = Math.max(0, Math.floor((Math.min(p[i], p[i + 2]) - reach) / mx));
      const i1 = Math.min(SW - 1, Math.ceil((Math.max(p[i], p[i + 2]) + reach) / mx));
      const j0 = Math.max(0, Math.floor((Math.min(p[i + 1], p[i + 3]) - reach) / my));
      const j1 = Math.min(SH - 1, Math.ceil((Math.max(p[i + 1], p[i + 3]) + reach) / my));
      for (let j = j0; j <= j1; j++) {
        for (let ii = i0; ii <= i1; ii++) {
          const x = (ii + 0.5) * mx;
          const y = (j + 0.5) * my;
          const k = j * SW + ii;
          const [d] = toSegment(x, y, p, i);
          if (d > reach || d >= best[k]) {
            continue;
          }
          best[k] = d;
          const cross = (p[i + 2] - p[i]) * (y - p[i + 1]) - (p[i + 3] - p[i + 1]) * (x - p[i]);
          across[k] = 128 + Math.round(127 * Math.min(1, d / half) * (cross < 0 ? -1 : 1));
          const pave = paved(road, x, y, bridges);
          kind[k] = road.t === 'track' && pave < 0.05 ? 0 : 128 + Math.round(127 * pave);
        }
      }
    }
  });
  return {across, kind};
}

/**
 * Paints the splat maps from the land use: how much dirt, crops, forest
 * floor, yard and river bank lies where, which way the furrows run, and the
 * colour of the grass and the crops.
 * @return {!Array<!THREE.Texture>} [splat A, splat B, tint]
 */
export function splatMaps() {
  const c = document.createElement('canvas');
  c.width = SW;
  c.height = SH;
  const g = c.getContext('2d', {willReadFrequently: true});
  const isWay = r => !WATERWAYS.includes(r.t);
  const dirt = soften(
    layer(g, g => {
      roads(
        g,
        r => isWay(r) && r.t !== 'rail',
        r => (SMALL_WAYS.includes(r.t) ? r.w * 0.9 + 0.4 : r.w + 1.2),
      );
      roads(
        g,
        r => r.t === 'rail',
        () => 3.5,
      );
      g.fill(outline(SQUARE));
    }),
    1,
  );
  const way = wayField();
  const yard = soften(
    layer(g, g => {
      g.drawImage(solid(YARDS), 0, 0, YARDS.width, YARDS.height);
      g.lineWidth = 5;
      for (const b of MAP.buildings) {
        const p = outline(b.p);
        g.stroke(p);
        g.fill(p);
      }
      for (const a of MAP.areas.filter(a => ['dump', 'yard'].includes(a.k))) {
        g.fill(outline(a.p));
      }
    }),
    2,
  );
  const crop = layer(g, g => {
    for (const img of FIELDS) {
      g.drawImage(solid(img), 0, 0, img.width * 2, img.height * 2);
    }
  });
  const kind = layer(g, g => {
    FIELDS.forEach((img, k) => g.drawImage(solid(img, `rgb(${(k + 1) * 40},0,0)`), 0, 0, img.width * 2, img.height * 2));
  });
  const farm = layer(g, g => {
    MAP.areas.forEach((a, i) => {
      g.fillStyle = `rgb(${i + 1},0,0)`;
      g.fill(outline(a.p));
    });
  });
  const forest = layer(g, g => {
    for (const a of MAP.areas.filter(a => a.k === 'forest')) {
      g.fill(outline(a.p));
    }
  });
  const bank = soften(
    layer(g, g => {
      roads(
        g,
        r => r.t === 'river' || r.t === 'stream',
        r => (r.w > 4 ? r.w + 11 : r.w + 7),
      );
      roads(
        g,
        r => r.t === 'ditch' || r.t === 'drain',
        r => r.w + 1.6,
      );
      g.lineWidth = 7;
      for (const a of WATER) {
        g.stroke(outline(a.p));
        g.fill(outline(a.p));
      }
    }),
    2,
  );
  // a field is one crop on one parcel; a strip of grass runs between fields
  const field = i => farm[i] * 8 + Math.round(kind[i] / 40);
  const edge = i => {
    const c = field(i);
    return (
      c !== field(Math.max(0, i - 1)) ||
      c !== field(Math.min(SW * SH - 1, i + 1)) ||
      c !== field(Math.max(0, i - SW)) ||
      c !== field(Math.min(SW * SH - 1, i + SW))
    );
  };
  const a = new Uint8Array(SW * SH * 4);
  const b = new Uint8Array(SW * SH * 4);
  for (let i = 0; i < SW * SH; i++) {
    const k = bank[i] / 255;
    const d = (dirt[i] / 255) * (1 - k);
    const y = (yard[i] / 255) * (1 - k) * (1 - d);
    const f = crop[i] && !edge(i) ? (crop[i] / 255) * (1 - k) * (1 - d) * (1 - y) : 0;
    const w = (forest[i] / 255) * (1 - k) * (1 - d) * (1 - y) * (1 - f);
    a[i * 4] = d * 255;
    a[i * 4 + 1] = f * 255;
    a[i * 4 + 2] = w * 255;
    a[i * 4 + 3] = y * 255;
    b[i * 4] = bank[i];
    b[i * 4 + 2] = way.across[i];
    b[i * 4 + 3] = way.kind[i];
    // furrows run one way per field
    b[i * 4 + 1] = hash(farm[i], Math.round(kind[i] / 40)) * 255;
  }
  // the town square, soft at its edges, in the tint's alpha
  const square = soften(
    layer(g, g => g.fill(outline(SQUARE))),
    1,
  );
  const tint = tintMap(g, square);
  SOIL = {a, b};
  return [data(a), data(b), tint];
}

// The splat maps' bytes, kept to tell what the ground is made of.
let SOIL = null;

/**
 * What the ground is made of at a point, as painted: 'stone' on cobbled
 * ways, the town square and the paved yards in the middle of the village,
 * else 'earth'.
 * @param {number} x
 * @param {number} y
 * @return {string}
 */
export function soil(x, y) {
  if (!SOIL) {
    return 'earth';
  }
  if (pip(x, y, SQUARE)) {
    return 'stone';
  }
  const i = 4 * (clamp(Math.floor((y / H) * SH), 0, SH - 1) * SW + clamp(Math.floor((x / W) * SW), 0, SW - 1));
  // on a way (dirt) that is mostly cobbled (its kind past half paved)
  const way = SOIL.a[i] > 100 && SOIL.b[i + 3] > 192;
  const yard = SOIL.a[i + 3] > 128 && Math.hypot(x - CENTRE[0], y - CENTRE[1]) < COBBLED[0];
  return way || yard ? 'stone' : 'earth';
}

/**
 * The colour of the grass and the crops: greens of the meadows, golden
 * stubble and the five kinds of field.
 * @param {!CanvasRenderingContext2D} g
 * @param {!Uint8Array} square Goes into the alpha.
 * @return {!THREE.Texture}
 */
function tintMap(g, square) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, SW, SH);
  g.setTransform(SW / W, 0, 0, SH / H, 0, 0);
  const lush = {meadow: '126,136,112', orchard: '120,134,108', pitch: '112,140,104', park: '120,136,112', cem: '118,130,110'};
  for (const a of MAP.areas) {
    if (lush[a.k]) {
      g.fillStyle = `rgb(${lush[a.k]})`;
      g.fill(outline(a.p));
    }
  }
  // stubble, olive, fresh, middle and dark green
  const kinds = ['#cf9a3e', '#7a6c1c', '#4e7a1c', '#3c621a', '#2a4818'];
  FIELDS.forEach((img, k) => g.drawImage(solid(img, kinds[k]), 0, 0, img.width * 2, img.height * 2));
  const px = new Uint8Array(g.getImageData(0, 0, SW, SH).data.buffer);
  for (let i = 0; i < square.length; i++) {
    px[i * 4 + 3] = square[i];
  }
  return data(px);
}

/**
 * A texture of splat data covering the map.
 * @param {!Uint8Array} px
 * @return {!THREE.DataTexture}
 */
function data(px) {
  const t = new THREE.DataTexture(px, SW, SH);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
