import {DARK} from './vehicle-parts.js';
import {T} from './vehicle-textures.js';
import {TAU, WHITE, at, bag, box, isLow, tint, tube} from './vehicle-kit.js';

/**
 * A wheel about the z axis: a tyre band and two painted faces with spokes,
 * a brass hub poking out either side.
 * @param {number} r
 * @param {number} w
 * @param {string} color Paint of spokes and felloe.
 * @param {string} type 'spoke', 'cleat' (a tractor's driving wheel) or
 *     'fly' (a flywheel: thin, no tyre).
 * @return {!Object}
 */
export function wheelBag(r, w, color, type) {
  const b = bag();
  const c = tint(color);
  const sides = r > 0.7 ? 14 : 10;
  const band = type === 'cleat' ? T.CLEATS : type === 'fly' ? T.IRON : T.TREAD;
  tube(
    b,
    [
      [0, 0, -w / 2],
      [0, 0, w / 2],
    ],
    [r, r],
    sides,
    band,
    type === 'fly' ? c : WHITE,
    T.WHEEL,
  );
  // recolour the faces: the band stays as painted, the picture is tinted
  for (let i = 0; i < b.tile.length / 2; i++) {
    if (b.tile[2 * i] === T.WHEEL) {
      b.col.splice(3 * i, 3, ...c);
    }
  }
  if (type === 'cleat' && !isLow()) {
    // the cleats stick out of the band
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      box(b, at(Math.cos(a) * (r - 0.03), Math.sin(a) * (r - 0.03), 0, 0, 1, 0, a - Math.PI / 2), 0.1, 0.09, w * 0.95, T.IRON, DARK);
    }
  }
  const hub = Math.max(0.08, r * 0.2);
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0, 0, (s * w) / 2],
        [0, 0, s * (w / 2 + hub * 0.8)],
      ],
      [hub, hub * 0.55],
      6,
      T.BRASS,
      WHITE,
      T.COG,
    );
  }
  return b;
}

/**
 * A wheel part.
 * @param {number} x
 * @param {number} z
 * @param {number} r
 * @param {number} w
 * @param {string} color
 * @param {string=} type
 * @param {boolean=} steer
 * @return {!Object}
 */
export function wheelPart(x, z, r, w, color, type = 'spoke', steer = false) {
  return {key: `wheel:${r}:${w}:${color}:${type}`, at: [x, r, z], turn: 0, lean: 0, spin: 'road', rate: -1 / r, steer, r};
}
