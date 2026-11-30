// Shows what changes when the rings round the camera are refilled: moves
// their centre a few metres while the camera stays. Use from tools/shot.js:
// --js "(await import('/tools/pop.js')).shift(7)" after a first shot.

/**
 * @param {number} d Metres to move the centre sideways.
 */
export function shift(d) {
  const {x, z} = window.wow.camera.position;
  window.plants.userData.around(x + d, z + d * 0.3);
}
