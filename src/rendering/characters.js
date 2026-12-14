import {animate, lod} from '../actors.js';
import {distance} from '../game/combat.js';
import {standAt} from '../props/props.js';
import {ride} from '../vehicles/vehicles.js';

// The hero's distance determines visibility. The camera's distance determines
// how much detail to draw for a visible beast, critter or villager.
export function updateVisibility({model, x, y}, distanceToHero, camera) {
  const visible = distanceToHero < 150;
  model.root.visible = visible;
  if (visible) {
    lod(model, Math.hypot(x - camera.position.x, y - camera.position.z));
  }
  return visible;
}

export function drawGroundActor({model, x, y, face}, dt, speed) {
  model.root.position.set(x, standAt(x, y), y);
  model.root.rotation.y = face;
  animate(model, dt, speed);
}

export function drawBeast(beast, distanceToHero, camera, dt) {
  const {model, dead} = beast;
  if (beast.asleep) {
    model.root.visible = false;
    return;
  }
  if (dead) {
    model.fallen = Math.min(1, model.fallen + dt * 3);
  }
  if (beast.out || !updateVisibility(beast, distanceToHero, camera)) {
    return;
  }
  // After ten seconds only bodies with loot remain visible until respawn.
  model.root.visible = !dead || beast.deadFor < 10 || !!beast.loot;
  drawGroundActor(beast, dt, beast.speed);
}

export function drawVillagers(npcs, player, camera, dt) {
  for (const npc of npcs) {
    const d = distance(player, npc);
    if (!updateVisibility(npc, d, camera)) {
      continue;
    }
    if (d < 12) {
      // Turn along the shorter arc, even across the ±π boundary.
      const target = Math.atan2(player.x - npc.x, player.y - npc.y);
      const delta = target - npc.face;
      npc.face += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 4);
    }
    drawGroundActor(npc, dt, 0);
  }
}

export function drawHero(player, dt) {
  const {model, x, y, mount, face, speed, lift} = player;
  const {position, rotation} = model.root;
  if (mount) {
    position.copy(ride(mount, x, y, Math.PI / 2 - face, speed));
    // The seated pose in actors.js puts the hips 0.45 m above the feet.
    position.y -= 0.45;
  } else {
    position.set(x, standAt(x, y) + lift, y);
  }
  rotation.y = face;
  animate(model, dt, mount ? 0 : speed);
}
