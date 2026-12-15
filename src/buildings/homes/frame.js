// The frames: a corner, and the direction of u on the map; v turns a right
// angle from it towards the back. Read off the map outlines.
const FRAMES = {
  townhall: {o: [1492, 991.1], u: [21.5, -0.8]},
  hq: {o: [1735.8, 475], u: [10.9, 0.7]},
  no14: {o: [1795.5, 514.6], u: [9.3, 4.2]},
};

/**
 * A landmark's frame.
 * @param {string} name
 * @param {number} z Height of the street in front.
 * @return {!Object}
 */
export function frameOf(name, z) {
  const {o, u} = FRAMES[name];
  const l = Math.hypot(u[0], u[1]);
  const ux = u[0] / l;
  const uy = u[1] / l;
  return {ox: o[0], oy: o[1], ux, uy, vx: uy, vy: -ux, z};
}

/**
 * A point of a frame in the scene.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @param {number} z Above the street.
 * @return {!Array<number>}
 */
export const P = (F, u, v, z) => [F.ox + u * F.ux + v * F.vx, F.z + z, F.oy + u * F.uy + v * F.vy];

/**
 * A point of a frame on the map.
 * @param {!Object} F
 * @param {number} u
 * @param {number} v
 * @return {!Array<number>}
 */
export const M = (F, u, v) => [F.ox + u * F.ux + v * F.vx, F.oy + u * F.uy + v * F.vy];

/**
 * A level direction of a frame in the scene.
 * @param {!Object} F
 * @param {number} du
 * @param {number} dv
 * @return {!Array<number>}
 */
export const D = (F, du, dv) => [du * F.ux + dv * F.vx, 0, du * F.uy + dv * F.vy];

/**
 * A level direction of a frame on the map.
 * @param {!Object} F
 * @param {number} du
 * @param {number} dv
 * @return {!Array<number>}
 */
export const D2 = (F, du, dv) => [du * F.ux + dv * F.vx, du * F.uy + dv * F.vy];

/**
 * The twist that squares a four-sided upright rod with a frame's walls.
 * @param {!Object} F
 * @return {number}
 */
export const squareTo = F => Math.atan2(F.ux, -F.uy);
