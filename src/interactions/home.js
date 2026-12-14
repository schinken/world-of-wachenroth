import * as sfx from '../audio/sfx.js';
import {beginHome, finishHome} from '../game/casting.js';
import * as hud from '../hud.js';

export function createHomeTravel(player, npcs, {dismount, select, freeSpot}) {
  function start() {
    const {error, remaining} = beginHome(player);
    if (error === 'cooldown') {
      hud.warn(`Noch nicht bereit: ${Math.ceil(remaining / 60)} min`, true);
    } else if (!error) {
      dismount();
    }
  }

  function finish(stone) {
    const inn = npcs.find(n => n.id === 'wirtin');
    finishHome(player, stone, inn, freeSpot);
    select(null);
    sfx.play('quest-take');
    hud.log('Du bist daheim im Grünen Baum.', 'system');
  }

  return {start, finish};
}
