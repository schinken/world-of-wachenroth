/**
 * @fileoverview Edeka, Röckelein, the Kindergarten and the Ebrachtalhalle, modelled after the real ones.
 */

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['shop', 'works', 'depot', 'kindergarten', 'hall'];

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {}

/**
 * Builds the claimed buildings, inside and out, and files them for
 * collisions with fileHouse(). Called after houses.build().
 * @param {!THREE.Scene} scene
 */
export function build(scene) {}

/**
 * Called every frame with the hero's position.
 * @param {number} x
 * @param {number} y
 */
export function update(x, y) {}

/**
 * Keeps the camera inside a claimed building the hero has walked into.
 * @param {!THREE.Vector3} head
 * @param {!THREE.Vector3} pos
 */
export function clampCamera(head, pos) {}
