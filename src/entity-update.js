// Step each entity and pass the result straight to its model. Keep the live
// arrays since joining or leaving a server replaces their contents.
import {advanceBeast} from './game/beasts.js';
import {distance} from './game/combat.js';
import {advanceCritter} from './game/critters.js';
import {advanceGatherable} from './game/gathering.js';
import {advanceRunner} from './game/runners.js';
import {followBeast} from './multiplayer/interpolation.js';
import {drawBeast, drawGroundActor, updateVisibility} from './rendering/characters.js';
import {drawRunner, updateItemModel} from './rendering/gatherable-models.js';

export function createEntityUpdates(player, {mobs, critters, items}, {camera, beastEvents, blocked, escaped}) {
  function moveBeasts(dt, online) {
    for (const beast of mobs) {
      const range = online ? followBeast(beast, player, dt) : advanceBeast(beast, player, dt, beastEvents);
      drawBeast(beast, range, camera, dt);
    }
  }

  // Visibility and detail depend on the position before the step.
  function moveCritters(dt) {
    for (const critter of critters) {
      const range = distance(player, critter);
      if (updateVisibility(critter, range, camera)) {
        advanceCritter(critter, player, dt, range);
        drawGroundActor(critter, dt, critter.speed);
      }
    }
  }

  // Hens and the sow move locally even online, before gathering spots respawn.
  function moveRunners(dt) {
    for (const item of items) {
      if (!item.runner) continue;
      const result = advanceRunner(item, player, dt, blocked);
      if (result === 'inactive') continue;
      if (result === 'escaped') escaped();
      drawRunner(item, dt);
    }
  }

  function updateGatherables(dt, now) {
    for (const item of items) {
      const visible = advanceGatherable(item, player.log, dt);
      updateItemModel(item, visible, now);
    }
  }

  return {moveBeasts, moveCritters, moveRunners, updateGatherables};
}
