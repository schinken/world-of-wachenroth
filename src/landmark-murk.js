/**
 * @fileoverview Murk: the Bekleidungshaus, the Tankautomat and the Waschstraße, modelled after the real ones.
 */

// The points of interest whose buildings this file builds itself.
export const CLAIMS = ['murk', 'fuel', 'carwash'];

/**
 * Marks the claimed buildings before houses.js builds the rest: it skips any
 * building with `claimed` set. Called before houses.build().
 */
export function claim() {}

/**
 * Builds the claimed buildings and their grounds, and files them for
 * collisions with fileHouse() and the doors with fileDoor(). Called after
 * houses.build().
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
