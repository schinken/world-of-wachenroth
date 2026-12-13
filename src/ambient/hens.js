import {animate, lod, makeCritter} from '../actors.js';
import {standAt} from '../props/props.js';
import {POI, freeSpot, pushOut} from '../world.js';
import {SHOW, TAU, rand} from './common.js';

export const hens = [];

/**
 * Michi's hens peck about by his house in the Schulstraße; Berta, the
 * bold one, wanders further.
 * @param {!THREE.Scene} scene
 */
export function addHens(scene) {
  const [px, py] = POI.schul22;
  const [hx, hy] = freeSpot(px, py, 1.5);
  for (let i = 0; i < 6; i++) {
    const model = makeCritter('hen');
    scene.add(model.root);
    const r = i === 0 ? 25 : 6;
    const [x, y] = freeSpot(hx + rand() * 4 - 2, hy + rand() * 4 - 2, 0.3);
    hens.push({model, x, y, hx, hy, r, gx: x, gy: y, wait: rand() * 4, flee: 0, face: rand() * TAU, speed: 0, dist: Infinity});
  }
}

/**
 * Hens wander about their yard, peck, and flap off from the hero.
 * @param {number} dt
 * @param {!Object} me
 * @param {!THREE.Camera} camera
 */
export function moveHens(dt, me, camera) {
  for (const h of hens) {
    h.dist = Math.hypot(h.x - me.x, h.y - me.y);
    const show = h.dist < SHOW;
    h.model.root.visible = show;
    if (!show) {
      continue;
    }
    h.speed = 0;
    if (h.dist < 2.5 && h.flee <= 0) {
      const a = Math.atan2(h.x - me.x, h.y - me.y) + rand() - 0.5;
      [h.gx, h.gy] = [h.x + Math.sin(a) * 4, h.y + Math.cos(a) * 4];
      h.flee = 1.2;
    }
    const pace = h.flee > 0 ? 2.3 : 0.6;
    h.flee -= dt;
    if (h.flee <= 0 && (h.wait -= dt) > 0) {
      // peck where she stands
    } else if (Math.hypot(h.gx - h.x, h.gy - h.y) < 0.2) {
      const a = rand() * TAU;
      const d = rand() * h.r;
      [h.gx, h.gy] = [h.hx + Math.cos(a) * d, h.hy + Math.sin(a) * d];
      h.wait = 1 + rand() * 5;
    } else {
      const dx = h.gx - h.x;
      const dy = h.gy - h.y;
      const d = Math.hypot(dx, dy);
      const s = Math.min(d, pace * dt);
      [h.x, h.y] = pushOut(h.x + (dx / d) * s, h.y + (dy / d) * s, 0.2);
      h.face = Math.atan2(dx, dy);
      h.speed = pace;
      if (s < pace * dt * 0.5) {
        // walked into something: pick another spot
        [h.gx, h.gy] = [h.x, h.y];
      }
    }
    lod(h.model, Math.hypot(h.x - camera.position.x, h.y - camera.position.z));
    h.model.root.position.set(h.x, standAt(h.x, h.y), h.y);
    h.model.root.rotation.y = h.face;
    animate(h.model, dt, h.speed);
  }
}
